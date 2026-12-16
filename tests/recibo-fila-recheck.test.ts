/**
 * La fila de cada comando y la marca de recheck en el recibo (feature mejoras-corrida-pruebas, S1).
 * Sobre `commandResults` y el recibo de `qa-mechanical`:
 *
 * 1. Fila local: un comando del carril ejecutado aquí lleva `laneRow: "heavy"` (C1).
 * 2. Torre y espera agotada: llevan `laneRow: "heavy"` (C2).
 * 3. Un comando fuera del carril no lleva `laneRow` (C3).
 * 4. Con la marca, el recibo guarda `recheckAfterDelivery: true` (C4).
 * 5. Sin la marca, el recibo no la lleva y conserva `receiptVersion` (C5).
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { renderMachineBindings, type MachineTestsBlock } from "../packages/adapter/src/index.js";
import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import { testLanePath } from "../packages/engine/src/test-lane.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "IMPROVEMENT-ENGINE-RECIBO-FILA-LAB-20261215";
const PROYECTO = "lab-fila";

let lab: string;
let home: string;
let duenos: ChildProcess[];

const PATHS = (): { root: string; ticketsDir: string } => ({ root: lab, ticketsDir: "tickets" });
const dormir = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-fila-"));
  home = mkdtempSync(join(tmpdir(), "valmen-fila-home-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  duenos = [];
});

afterEach(() => {
  for (const dueno of duenos) dueno.kill("SIGKILL");
  rmSync(lab, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
});

/** Config del proyecto; `carril` declara `node` como comando del carril; `timeout` en segundos. */
function proyecto(comando: string, opciones: { carril?: boolean; timeout?: number } = {}): void {
  const { carril = true, timeout } = opciones;
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  const lineas = [`name: Lab`, `project-id: ${PROYECTO}`, "test-commands:", "  - node"];
  if (carril) lineas.push("test-lane:", "  - node");
  if (timeout !== undefined) lineas.push(`test-timeout: ${timeout}`);
  writeFileSync(join(lab, ".valmen", "config.yaml"), `${lineas.join("\n")}\n`, "utf8");
  writeFixtureTicket(lab, {
    id: TICKET,
    workflowStatus: "in_progress",
    criterios: `- [ ] El comando corre.\n      <!-- test: ${comando} -->`,
  });
}

function binding(pruebas?: MachineTestsBlock): void {
  mkdirSync(join(home, ".valmen"), { recursive: true });
  writeFileSync(
    join(home, ".valmen", "bindings.local.yaml"),
    renderMachineBindings({
      schemaVersion: "1",
      machineId: "lab",
      managedExecutionCapacity: 1,
      projects: { [PROYECTO]: { root: lab, ...(pruebas === undefined ? {} : { pruebas }) } },
    }),
  );
}

/** Otro proceso toma el candado del cupo, lo mantiene `ms` y lo suelta. */
async function otroDueno(cupo: number, ms: number): Promise<void> {
  const ruta = testLanePath(home, cupo);
  mkdirSync(join(home, ".valmen"), { recursive: true });
  const guion = [
    "const fs = require('fs'); const p = process.argv[1];",
    "fs.writeFileSync(p, JSON.stringify({ pid: process.pid, root: 'otro', invocation: 'otro', since: 'x' }), { flag: 'wx' });",
    `setTimeout(() => { try { fs.unlinkSync(p); } catch {} }, ${ms});`,
  ].join(" ");
  duenos.push(spawn("node", ["-e", guion, ruta], { stdio: "ignore" }));
  for (let i = 0; i < 100 && !existsSync(ruta); i += 1) await dormir(20);
  expect(existsSync(ruta)).toBe(true);
}

const correr = (extra: { recheckAfterDelivery?: boolean } = {}) =>
  runGate(PATHS(), { gateId: "qa-mechanical", ticketId: TICKET, home, ...extra });
const ultimo = () => readReceipts(PATHS(), TICKET).at(-1);
const resultado = () => ultimo()?.commandResults?.[0];
const pasa = 'node -e "process.exit(0)"';

describe("el recibo guarda la fila y la marca de recheck", () => {
  it("fila local: un comando del carril ejecutado aquí lleva laneRow heavy", async () => {
    proyecto(pasa);
    binding();
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneRow).toBe("heavy");
  });

  it("fila torre y espera: en la torre y con la espera agotada lleva laneRow heavy", async () => {
    proyecto(pasa);
    binding({ destino: "torre", cupos: 2 });
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneDestination).toBe("torre");
    expect(resultado()?.laneRow).toBe("heavy");

    proyecto(pasa, { timeout: 1 });
    binding();
    await otroDueno(1, 3000);
    await correr();
    expect(resultado()?.environmentFailure).toContain("carril de pruebas ocupado");
    expect(resultado()?.laneRow).toBe("heavy");
  });

  it("sin fila fuera del carril: un comando fuera del carril no lleva laneRow", async () => {
    proyecto(pasa, { carril: false });
    binding();
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()).not.toHaveProperty("laneRow");
  });

  it("marca de recheck: el recibo emitido con la marca guarda recheckAfterDelivery true", async () => {
    proyecto(pasa);
    // La enmienda del plan de FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215: el recheck solo aplica a un ticket entregado.
    writeFixtureTicket(lab, {
      id: TICKET,
      workflowStatus: "awaiting_user_tests",
      criterios: `- [ ] El comando corre.\n      <!-- test: ${pasa} -->`,
    });
    binding();
    await correr({ recheckAfterDelivery: true });
    expect(ultimo()?.recheckAfterDelivery).toBe(true);
  });

  it("sin marca: el recibo no lleva recheckAfterDelivery y conserva receiptVersion", async () => {
    proyecto(pasa);
    binding();
    await correr();
    const sin = ultimo();
    expect(sin).not.toHaveProperty("recheckAfterDelivery");
    await correr({ recheckAfterDelivery: false });
    const falso = ultimo();
    expect(falso).not.toHaveProperty("recheckAfterDelivery");
    expect(falso?.receiptVersion).toBe(sin?.receiptVersion);
  });
});
