/**
 * Los gates lanzados desde la interfaz no bloquean las consultas (R-MC-004).
 *
 * `runGate` corre los comandos de los criterios con `spawnSync`: ejecutado en el
 * hilo del servidor, congela toda consulta mientras dura. El servidor lo manda a
 * un `worker_thread`; lo que se afirma aquí es que (C1) otra consulta responde
 * mientras el gate corre, (C2) el resultado y el recibo son los mismos que en
 * proceso y (C3) dos ejecuciones del mismo gate y ticket no se pisan.
 */
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { readReceipts } from "../packages/engine/src/receipts.js";
import { runTicketGateEnProceso } from "../packages/server/src/gates.js";
import { createMissionControl, defaultContext } from "../packages/server/src/server.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "BUGFIX-POS-FILTRO-ORDENES-20260921";
const RAIZ = join(import.meta.dirname, "..");

/** Un criterio que tarda 2 s en pasar: lo que congelaría el hilo con `spawnSync`. */
const DORMIR = 'node -e "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,2000)"';

let lab: string;
let cerrar: (() => Promise<void>) | null = null;

beforeAll(() => {
  // El worker se carga desde el JavaScript compilado.
  execFileSync("npx", ["tsc", "--build", "tsconfig.build.json"], {
    cwd: RAIZ,
    stdio: "pipe",
  });
}, 240_000);

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-gate-hilo-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(
    join(lab, ".valmen", "config.yaml"),
    "name: Laboratorio\ntest-commands:\n  - node\ntest-timeout: 30\n",
    "utf8",
  );
  writeFixtureTicket(lab, {
    id: TICKET,
    workflowStatus: "in_progress",
    criterios: `- [ ] Tarda dos segundos.\n      <!-- test: ${DORMIR} -->`,
  });
});

afterEach(async () => {
  if (cerrar !== null) await cerrar();
  cerrar = null;
  rmSync(lab, { recursive: true, force: true });
});

async function levantar(): Promise<string> {
  const servidor = createMissionControl(defaultContext(lab));
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  cerrar = () => new Promise((resolve) => servidor.close(() => resolve()));
  return `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
}

const ejecutar = (base: string) =>
  fetch(`${base}/api/tickets/${TICKET}/gates/qa-mechanical/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ evaluator: "command" }),
  });

describe("un gate lanzado desde la interfaz", () => {
  it("no bloquea las demás consultas", async () => {
    const base = await levantar();
    // El cliente corre en otro proceso: en el de las pruebas, el servidor y el
    // cliente comparten hilo, y un hilo bloqueado también congelaría la medición.
    const cliente = `
      const base = ${JSON.stringify(base)};
      const gate = fetch(base + "/api/tickets/${TICKET}/gates/qa-mechanical/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluator: "command" }),
      });
      await new Promise((r) => setTimeout(r, 500));
      const inicio = Date.now();
      const lista = await fetch(base + "/api/tickets");
      const tardo = Date.now() - inicio;
      const g = await gate;
      console.log(JSON.stringify({ lista: lista.status, tardo, gate: g.status }));
    `;
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ["--input-type=module", "-e", cliente],
      { cwd: RAIZ },
    );
    const medida = JSON.parse(stdout) as { lista: number; tardo: number; gate: number };
    expect(medida.lista).toBe(200);
    expect(medida.tardo).toBeLessThan(1000);
    expect(medida.gate).toBe(200);
  }, 60_000);

  it("deja el mismo recibo que en proceso", async () => {
    const base = await levantar();
    const respuesta = await ejecutar(base);
    expect(respuesta.status).toBe(200);
    const fuera = (await respuesta.json()) as {
      ok: boolean;
      receipt: { gate: string; outcome: string };
    };
    const recibosFuera = readReceipts({ root: lab, ticketsDir: "tickets" }, TICKET);
    expect(recibosFuera).toHaveLength(1);

    // El mismo ticket, evaluado en proceso en otro laboratorio idéntico.
    const otro = mkdtempSync(join(tmpdir(), "valmen-gate-hilo-"));
    try {
      mkdirSync(join(otro, "tickets"), { recursive: true });
      mkdirSync(join(otro, ".valmen"), { recursive: true });
      writeFileSync(
        join(otro, ".valmen", "config.yaml"),
        "name: Laboratorio\ntest-commands:\n  - node\ntest-timeout: 30\n",
        "utf8",
      );
      writeFixtureTicket(otro, {
        id: TICKET,
        workflowStatus: "in_progress",
        criterios: `- [ ] Tarda dos segundos.\n      <!-- test: ${DORMIR} -->`,
      });
      const paths = { root: otro, ticketsDir: "tickets" };
      const dentro = await runTicketGateEnProceso(paths, TICKET, "qa-mechanical", {
        evaluator: "command",
      });
      const recibosDentro = readReceipts(paths, TICKET);
      expect(fuera.ok).toBe(dentro.ok);
      expect(fuera.receipt.outcome).toBe(dentro.receipt?.outcome);
      expect(recibosFuera[0]?.id).toBe(recibosDentro[0]?.id);
      expect(recibosFuera[0]?.gate).toBe(recibosDentro[0]?.gate);
      expect(recibosFuera[0]?.outcome).toBe(recibosDentro[0]?.outcome);
    } finally {
      rmSync(otro, { recursive: true, force: true });
    }
  }, 60_000);

  it("responde 409 a una segunda petición del mismo ticket y gate", async () => {
    const base = await levantar();
    const primera = ejecutar(base);
    await new Promise((r) => setTimeout(r, 400));

    const segunda = await ejecutar(base);
    expect(segunda.status).toBe(409);
    const cuerpo = (await segunda.json()) as { ok: boolean; error: string };
    expect(cuerpo.ok).toBe(false);
    expect(cuerpo.error).toContain("ya está corriendo");

    expect((await primera).status).toBe(200);
    // Un solo recibo: la segunda no escribió nada.
    expect(readReceipts({ root: lab, ticketsDir: "tickets" }, TICKET)).toHaveLength(1);
  }, 60_000);
});
