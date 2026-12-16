/**
 * El recibo con destino, cupo usado y espera del carril (feature pruebas-por-equipo, sprint S3).
 * Lo que se afirma sobre `commandResults` del recibo de `qa-mechanical`:
 *
 * 1. Destino local con cupo tomado: `laneDestination: "local"` y `laneSlot` del cupo tomado (C1, C6).
 * 2. Destino torre: `laneDestination: "torre"`, `laneWaitMs: 0` y sin `laneSlot` (C2).
 * 3. Espera agotada: `laneDestination: "local"`, su `laneWaitMs` y sin `laneSlot` (C3).
 * 4. Un comando fuera del carril no recibe ninguno de los campos nuevos (C4).
 * 5. Un recibo anterior sin los campos nuevos se sigue leyendo (C5).
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { renderMachineBindings, type MachineTestsBlock } from "../packages/adapter/src/index.js";
import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts, receiptsPath } from "../packages/engine/src/receipts.js";
import { testLanePath } from "../packages/engine/src/test-lane.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "FEATURE-ENGINE-RECIBO-LAB-20261215";
const PROYECTO = "lab-recibo";

let lab: string;
let home: string;
let duenos: ChildProcess[];

const PATHS = (): { root: string; ticketsDir: string } => ({ root: lab, ticketsDir: "tickets" });
const dormir = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-recibo-"));
  home = mkdtempSync(join(tmpdir(), "valmen-recibo-home-"));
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

const correr = () => runGate(PATHS(), { gateId: "qa-mechanical", ticketId: TICKET, home });
const resultado = () => readReceipts(PATHS(), TICKET).at(-1)?.commandResults?.[0];
const pasa = 'node -e "process.exit(0)"';

describe("el recibo guarda el destino y el cupo", () => {
  it("C1: destino local con un cupo tomado: laneDestination local y laneSlot del cupo", async () => {
    proyecto(pasa);
    binding();
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneDestination).toBe("local");
    expect(resultado()?.laneSlot).toBe(1);
  });

  it("C2: destino torre: laneDestination torre, laneWaitMs 0 y sin laneSlot", async () => {
    proyecto(pasa);
    binding({ destino: "torre", cupos: 2 });
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneDestination).toBe("torre");
    expect(resultado()?.laneWaitMs).toBe(0);
    expect(resultado()).not.toHaveProperty("laneSlot");
  });

  it("C3: espera agotada: laneDestination local, su laneWaitMs y sin laneSlot", async () => {
    proyecto(pasa, { timeout: 1 });
    binding();
    await otroDueno(1, 3000);
    await correr();
    const dato = resultado();
    expect(dato?.environmentFailure).toContain("carril de pruebas ocupado");
    expect(dato?.laneDestination).toBe("local");
    expect(dato?.laneWaitMs).toBeGreaterThanOrEqual(900);
    expect(dato).not.toHaveProperty("laneSlot");
  });

  it("C4: un comando fuera del carril no recibe ninguno de los campos nuevos", async () => {
    proyecto(pasa, { carril: false });
    binding();
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()).not.toHaveProperty("laneDestination");
    expect(resultado()).not.toHaveProperty("laneSlot");
  });

  it("C5: un recibo anterior sin los campos nuevos se sigue leyendo", async () => {
    proyecto(pasa);
    binding();
    await correr();
    const ruta = receiptsPath(PATHS(), TICKET);
    const recibo = readReceipts(PATHS(), TICKET).at(-1)!;
    const viejo = {
      ...recibo,
      id: `${recibo.id}-viejo`,
      commandResults: recibo.commandResults?.map(
        ({ laneDestination: _d, laneSlot: _s, ...resto }) => resto,
      ),
    };
    writeFileSync(ruta, `${JSON.stringify(viejo)}\n`, "utf8");
    const leido = readReceipts(PATHS(), TICKET);
    expect(leido).toHaveLength(1);
    expect(leido[0]?.commandResults?.[0]).not.toHaveProperty("laneDestination");
    expect(leido[0]?.commandResults?.[0]?.laneWaitMs).toBeDefined();
  });

  it("C6: con dos cupos y el primero ocupado, el comando queda con laneSlot 2", async () => {
    proyecto(pasa);
    binding({ cupos: 2 });
    await otroDueno(1, 2000);
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneDestination).toBe("local");
    expect(resultado()?.laneSlot).toBe(2);
  });
});
