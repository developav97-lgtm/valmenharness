/**
 * El recheck de `qa-mechanical` sobre un ticket entregado (feature mejoras-corrida-pruebas, S2).
 *
 * `valmen gate qa-mechanical --recheck` corre los comandos de los criterios en
 * `awaiting_user_tests` sin mover el ticket: en rojo abre un punto y en verde no abre nada.
 *
 * C1 el recibo lleva la marca y el estado no cambia · C2 el rojo abre un punto `high` con la salida
 * y sale con 3 · C3 un rojo repetido sobre el mismo árbol no duplica el punto · C4 el verde no abre
 * nada · C5 sin la bandera todo sigue igual · C6 la bandera en otra compuerta o estado se rechaza.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "FEATURE-GATE-RECHECK-LAB-20261215";

let lab: string;
const PATHS = (): { root: string; ticketsDir: string } => ({ root: lab, ticketsDir: "tickets" });

const pasa = 'node -e "process.exit(0)"';
const falla = 'node -e "console.error(\'SALIDA-DEL-ROJO\'); process.exit(1)"';

function ticket(workflowStatus: string, comando: string): void {
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(
    join(lab, ".valmen", "config.yaml"),
    "name: Lab\ntest-commands:\n  - node\n",
    "utf8",
  );
  writeFixtureTicket(lab, {
    id: TICKET,
    type: "FEATURE",
    module: "GATE",
    workflowStatus,
    criterios: `- [ ] El comando corre.\n      <!-- test: ${comando} -->`,
  });
}

const leer = () =>
  parseTicket(readFileSync(join(lab, "tickets", "2026", TICKET, "ticket.md"), "utf8"));
const puntos = () => leer().blocks.Puntos;
const estado = () => leer().fields.workflow_status;
const recheck = (gateId = "qa-mechanical") =>
  runGate(PATHS(), { gateId, ticketId: TICKET, evaluator: "command", recheckAfterDelivery: true });

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-recheck-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("recheck de qa-mechanical tras la entrega", () => {
  it("C1: escribe un recibo con la marca y el ticket sigue en awaiting_user_tests", async () => {
    ticket("awaiting_user_tests", pasa);
    const r = await recheck();
    expect(r.exitCode).toBe(0);
    expect(readReceipts(PATHS(), TICKET).at(-1)?.recheckAfterDelivery).toBe(true);
    expect(estado()).toBe("awaiting_user_tests");
  });

  it("C2: un recheck en rojo abre un punto high con la salida y sale con 3", async () => {
    ticket("awaiting_user_tests", falla);
    const r = await recheck();
    expect(r.exitCode).toBe(3);
    expect(puntos()).toHaveLength(1);
    const punto = puntos()[0] as Record<string, unknown>;
    expect(punto["status"]).toBe("open");
    expect(punto["severity"]).toBe("high");
    expect(String(punto["actual"])).toContain("SALIDA-DEL-ROJO");
    expect(String(punto["title"])).toContain("Recheck de qa-mechanical en rojo");
    expect(r.stdout).toContain(String(punto["id"]));
    expect(estado()).toBe("awaiting_user_tests");
  });

  it("C3: un segundo recheck en rojo sobre el mismo árbol escribe recibo y no duplica el punto", async () => {
    ticket("awaiting_user_tests", falla);
    await recheck();
    const antes = readReceipts(PATHS(), TICKET).length;
    const r = await recheck();
    expect(r.exitCode).toBe(3);
    expect(readReceipts(PATHS(), TICKET).length).toBe(antes + 1);
    expect(puntos()).toHaveLength(1);
  });

  it("C4: un recheck en verde no abre ningún punto", async () => {
    ticket("awaiting_user_tests", pasa);
    expect((await recheck()).exitCode).toBe(0);
    expect(puntos()).toHaveLength(0);
  });

  it("C5: sin --recheck se rechaza en awaiting_user_tests con el mensaje de hoy", async () => {
    ticket("awaiting_user_tests", pasa);
    const r = await runGate(PATHS(), {
      gateId: "qa-mechanical",
      ticketId: TICKET,
      evaluator: "command",
    });
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toContain("solo aplica a un ticket en");
    expect(r.stderr).toContain("Evaluarlo aquí produciría un veredicto sin significado.");
    expect(readReceipts(PATHS(), TICKET)).toHaveLength(0);
  });

  it("C5: en in_progress la marca no cambia el comportamiento sin bandera", async () => {
    ticket("in_progress", pasa);
    const r = await runGate(PATHS(), {
      gateId: "qa-mechanical",
      ticketId: TICKET,
      evaluator: "command",
    });
    expect(r.exitCode).toBe(0);
    expect(readReceipts(PATHS(), TICKET).at(-1)).not.toHaveProperty("recheckAfterDelivery");
  });

  it("C6: --recheck fuera de awaiting_user_tests o en otra compuerta se rechaza nombrando ambos", async () => {
    ticket("in_progress", pasa);
    const enOtroEstado = await recheck();
    expect(enOtroEstado.exitCode).toBe(3);
    expect(enOtroEstado.stderr).toContain("awaiting_user_tests");
    expect(enOtroEstado.stderr).toContain("qa-mechanical");
    expect(readReceipts(PATHS(), TICKET)).toHaveLength(0);

    ticket("awaiting_user_tests", pasa);
    const otraCompuerta = await recheck("plan");
    expect(otraCompuerta.exitCode).toBe(3);
    expect(otraCompuerta.stderr).toContain("awaiting_user_tests");
    expect(otraCompuerta.stderr).toContain("qa-mechanical");
  });
});
