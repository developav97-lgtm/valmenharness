/**
 * La segunda fila del carril: pruebas livianas con prefijos (`test-lane-light`) y cupos propios
 * (`cupos-livianos`) (feature mejoras-corrida-pruebas, sprint S2). Lo que se afirma:
 *
 * 1. Un comando liviano toma `test-lane-light.lock` y no el de la fila pesada (C1).
 * 2. Con `cupos-livianos: 3` el cuarto liviano espera y la fila pesada no se ve afectada (C2).
 * 3. Sin `cupos-livianos` o sin `test-lane-light`, todo igual que hoy (C6).
 * 4. Un prefijo en ambas listas va a la fila pesada (C7).
 * 5. El resultado guarda `laneRow` liviana o pesada (C8).
 * 6. En torre un liviano no toma candado local (C9).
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

const TICKET = "FEATURE-ENGINE-CARRIL-FILA-LIVIANA-LAB-20261215";
const PROYECTO = "lab-liviana";

let lab: string;
let home: string;
let duenos: ChildProcess[];

const PATHS = (): { root: string; ticketsDir: string } => ({ root: lab, ticketsDir: "tickets" });
const dormir = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-liviana-"));
  home = mkdtempSync(join(tmpdir(), "valmen-liviana-home-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  duenos = [];
});

afterEach(() => {
  for (const dueno of duenos) dueno.kill("SIGKILL");
  rmSync(lab, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
});

/** Comando liviano (`node -e`) y pesado (`node -p`): se distinguen por su prefijo. */
const liviano = 'node -e "process.exit(0)"';
const pesado = 'node -p "0"';

function proyecto(
  comando: string,
  carril: { pesada?: string[]; liviana?: string[] },
): void {
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  const lineas = [`name: Lab`, `project-id: ${PROYECTO}`, "test-commands:", "  - node"];
  if (carril.pesada) lineas.push("test-lane:", ...carril.pesada.map((p) => `  - ${p}`));
  if (carril.liviana) lineas.push("test-lane-light:", ...carril.liviana.map((p) => `  - ${p}`));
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

/** Otro proceso toma el candado del cupo de la fila con su pid, lo mantiene `ms` y lo suelta. */
async function otroDueno(cupo: number, ms: number, fila: "heavy" | "light"): Promise<void> {
  const ruta = testLanePath(home, cupo, fila);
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
const ambas = { pesada: ["node -p"], liviana: ["node -e"] };

describe("la fila liviana", () => {
  it("C1: los nombres de candado son distintos por fila y cupo", () => {
    expect(testLanePath(home)).toBe(join(home, ".valmen", "test-lane.lock"));
    expect(testLanePath(home, 1, "light")).toBe(join(home, ".valmen", "test-lane-light.lock"));
    expect(testLanePath(home, 2, "light")).toBe(join(home, ".valmen", "test-lane-light.2.lock"));
  });

  it("C1: un liviano espera el candado test-lane-light.lock y no el de la fila pesada", async () => {
    proyecto(liviano, ambas);
    binding({ cupos: 1, cuposLivianos: 1 });
    await otroDueno(1, 1000, "heavy");
    const libre = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - libre).toBeLessThan(900);

    await otroDueno(1, 1000, "light");
    const espera = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - espera).toBeGreaterThanOrEqual(400);
    expect(resultado()?.laneWaitMs).toBeGreaterThanOrEqual(400);
  });

  it("C2: con cupos-livianos 3 el cuarto liviano espera, y un pesado con cupo 1 espera aparte", async () => {
    proyecto(liviano, ambas);
    binding({ cupos: 1, cuposLivianos: 3 });
    await otroDueno(1, 1500, "light");
    await otroDueno(2, 1500, "light");
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(900);
    expect(resultado()?.laneSlot).toBe(3);

    await otroDueno(3, 1000, "light");
    const espera = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - espera).toBeGreaterThanOrEqual(400);
  });

  it("C2: un pesado espera su propio cupo 1 aunque la fila liviana esté libre", async () => {
    proyecto(pesado, ambas);
    binding({ cupos: 1, cuposLivianos: 3 });
    await otroDueno(1, 1000, "heavy");
    const espera = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - espera).toBeGreaterThanOrEqual(400);
  });

  it("C6: sin cupos-livianos el liviano corre sin candado", async () => {
    proyecto(liviano, ambas);
    binding({ cupos: 1 });
    await otroDueno(1, 1000, "light");
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(900);
    expect(resultado()?.laneRow).toBeUndefined();
  });

  it("C6: sin test-lane-light el liviano corre sin candado aunque haya cupos-livianos", async () => {
    proyecto(liviano, { pesada: ["node -p"] });
    binding({ cuposLivianos: 2 });
    await otroDueno(1, 1000, "light");
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(900);
    expect(resultado()?.laneRow).toBeUndefined();
  });

  it("C6: sin ninguna de las dos listas no hay envoltorio", async () => {
    proyecto(liviano, {});
    binding({ cuposLivianos: 2 });
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneRow).toBeUndefined();
  });

  it("C7: un prefijo en ambas listas va a la fila pesada", async () => {
    proyecto(pesado, { pesada: ["node -p"], liviana: ["node -p"] });
    binding({ cupos: 1, cuposLivianos: 2 });
    await otroDueno(1, 1000, "heavy");
    const espera = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - espera).toBeGreaterThanOrEqual(400);
    expect(resultado()?.laneRow).toBe("heavy");
  });

  it("C8: el resultado guarda laneRow light en un liviano y heavy en un pesado", async () => {
    proyecto(liviano, ambas);
    binding({ cuposLivianos: 2 });
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneRow).toBe("light");
    expect(resultado()?.laneDestination).toBe("local");

    proyecto(pesado, ambas);
    expect((await correr()).exitCode).toBe(0);
    expect(resultado()?.laneRow).toBe("heavy");
  });

  it("C9: en torre un liviano no toma candado local y guarda laneRow light", async () => {
    proyecto(liviano, ambas);
    binding({ destino: "torre", cuposLivianos: 1 });
    await otroDueno(1, 1500, "light");
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(900);
    expect(resultado()?.laneWaitMs).toBe(0);
    expect(resultado()?.laneDestination).toBe("torre");
    expect(resultado()?.laneRow).toBe("light");
  });
});
