/**
 * El carril con N cupos, el salto en torre y las variables VALMEN_PRUEBAS (feature
 * pruebas-por-equipo, sprint S2). Lo que se afirma:
 *
 * 1. Con `cupos: 2` dos comandos corren a la vez y el tercero espera (C1).
 * 2. Con destino `torre` no se toma ni se espera el candado local (C2).
 * 3. Sin bloque `pruebas`, o con un binding ilegible, rige un cupo local con `test-lane.lock` (C3, C9).
 * 4. Un candado huérfano de cualquier cupo se toma sin esperar (C4).
 * 5. El comando del carril recibe VALMEN_PRUEBAS_*; uno fuera del carril, ninguna (C5-C7).
 * 6. `qa-agent` entrega las variables a los comandos de un criterio (C8).
 * 7. `valmen test-lane run` usa los cupos y el destino de la máquina.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { renderMachineBindings, type MachineTestsBlock } from "../packages/adapter/src/index.js";
import { testLaneRunCommand } from "../packages/cli/src/commands.js";
import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import { entornoDeQaAgent } from "../packages/engine/src/qa-agent.js";
import { pruebasDeLaMaquina, testLanePath } from "../packages/engine/src/test-lane.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "FEATURE-ENGINE-CARRIL-CUPOS-LAB-20261215";
const PROYECTO = "lab-cupos";

let lab: string;
let home: string;
let duenos: ChildProcess[];

const PATHS = (): { root: string; ticketsDir: string } => ({ root: lab, ticketsDir: "tickets" });
const dormir = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-cupos-"));
  home = mkdtempSync(join(tmpdir(), "valmen-cupos-home-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  duenos = [];
});

afterEach(() => {
  for (const dueno of duenos) dueno.kill("SIGKILL");
  rmSync(lab, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
});

/** Config del proyecto con su carril; `ticket` con un criterio que declara `comando`. */
function proyecto(comando: string, carril = true): void {
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  const lineas = [`name: Lab`, `project-id: ${PROYECTO}`, "test-commands:", "  - node"];
  if (carril) lineas.push("test-lane:", "  - node");
  writeFileSync(join(lab, ".valmen", "config.yaml"), `${lineas.join("\n")}\n`, "utf8");
  writeFixtureTicket(lab, {
    id: TICKET,
    workflowStatus: "in_progress",
    criterios: `- [ ] El comando corre.\n      <!-- test: ${comando} -->`,
  });
}

/** Declara el bloque `pruebas` del binding de la máquina. */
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

/** Otro proceso toma el candado del cupo con su pid, lo mantiene `ms` y lo suelta. */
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
const sinVariables =
  'node -e "process.exit(Object.keys(process.env).some((k) => k.startsWith(\'VALMEN_PRUEBAS\')) ? 1 : 0)"';

describe("los cupos del carril", () => {
  it("dos cupos: con uno ocupado el segundo se toma sin esperar, y con ambos ocupados el tercero espera", async () => {
    proyecto(pasa);
    binding({ cupos: 2 });
    await otroDueno(1, 1500);
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(1000);
    expect(resultado()?.laneWaitMs).toBeLessThan(400);
    expect(existsSync(testLanePath(home, 2))).toBe(false);

    await otroDueno(2, 1000);
    const espera = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - espera).toBeGreaterThanOrEqual(400);
    expect(resultado()?.laneWaitMs).toBeGreaterThanOrEqual(400);
  });

  it("huérfano: el candado de un cupo con dueño muerto se toma sin esperar", async () => {
    proyecto(pasa);
    binding({ cupos: 2 });
    mkdirSync(join(home, ".valmen"), { recursive: true });
    const muerto = 2 ** 22 + 12345;
    writeFileSync(testLanePath(home, 1), JSON.stringify({ pid: process.pid }));
    writeFileSync(testLanePath(home, 2), JSON.stringify({ pid: muerto }));
    // El cupo 1 lo tiene un vivo (este proceso): el huérfano es el 2.
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(1000);
    expect(resultado()?.laneOrphanPid).toBe(muerto);
  });

  it("sin bloque pruebas: un solo cupo, con el archivo test-lane.lock", async () => {
    proyecto(pasa);
    binding();
    expect(testLanePath(home)).toBe(join(home, ".valmen", "test-lane.lock"));
    expect(testLanePath(home, 2)).toBe(join(home, ".valmen", "test-lane.2.lock"));
    await otroDueno(1, 1000);
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeGreaterThanOrEqual(400);
    expect(existsSync(testLanePath(home, 2))).toBe(false);
  });

  it("ilegible: un binding roto cae al defecto de un cupo local sin fallar", async () => {
    proyecto(pasa);
    mkdirSync(join(home, ".valmen"), { recursive: true });
    writeFileSync(join(home, ".valmen", "bindings.local.yaml"), "esto: [no es: un binding\n");
    expect(pruebasDeLaMaquina(lab, home)).toEqual({ destino: "local", cupos: 1, paralelo: undefined });
    expect((await correr()).exitCode).toBe(0);
  });
});

describe("el destino torre", () => {
  it("torre: no se crea ni se espera el candado local y laneWaitMs es 0", async () => {
    proyecto(pasa);
    binding({ destino: "torre", cupos: 2 });
    await otroDueno(1, 1500);
    await otroDueno(2, 1500);
    const antes = Date.now();
    expect((await correr()).exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(1000);
    expect(resultado()?.laneWaitMs).toBe(0);
  });
});

describe("las variables VALMEN_PRUEBAS", () => {
  it.each([
    ["variables: destino y cupos del binding", { cupos: 2 }, "local", "2"],
    ["variables: destino torre", { destino: "torre" as const }, "torre", "1"],
  ])("%s", async (_caso, pruebas, destino, cupos) => {
    proyecto(
      `node -e "process.exit(process.env.VALMEN_PRUEBAS_DESTINO === '${destino}' && process.env.VALMEN_PRUEBAS_CUPOS === '${cupos}' && process.env.VALMEN_PRUEBAS_PARALELO === undefined ? 0 : 1)"`,
    );
    binding(pruebas);
    expect((await correr()).exitCode).toBe(0);
  });

  it("paralelo: llega al comando cuando el binding lo fija", async () => {
    proyecto(`node -e "process.exit(process.env.VALMEN_PRUEBAS_PARALELO === '4' ? 0 : 1)"`);
    binding({ paralelo: 4 });
    expect((await correr()).exitCode).toBe(0);
  });

  it("fuera del carril: un comando que no es del carril no recibe ninguna variable", async () => {
    proyecto(sinVariables, false);
    binding({ cupos: 2, paralelo: 4 });
    expect((await correr()).exitCode).toBe(0);
  });

  it("qa-agent: el entorno de los comandos suma las variables de la máquina, y sin ellas es el de siempre", () => {
    const vars = { VALMEN_PRUEBAS_DESTINO: "torre", VALMEN_PRUEBAS_PARALELO: "4" };
    const con = entornoDeQaAgent([], { PATH: "/bin", HOME: "/h" }, vars);
    expect(con["VALMEN_PRUEBAS_DESTINO"]).toBe("torre");
    expect(con["VALMEN_PRUEBAS_PARALELO"]).toBe("4");
    const sin = entornoDeQaAgent([], { PATH: "/bin", HOME: "/h" });
    expect(Object.keys(sin).some((k) => k.startsWith("VALMEN_PRUEBAS"))).toBe(false);
  });
});

describe("valmen test-lane run", () => {
  it("torre: corre sin tomar el candado local y con las variables; local: pasa las variables", async () => {
    proyecto(pasa);
    const comando = [
      "node",
      "-e",
      "process.exit(process.env.VALMEN_PRUEBAS_DESTINO === 'torre' ? 7 : 8)",
    ];
    binding({ destino: "torre" });
    await otroDueno(1, 1500);
    const antes = Date.now();
    expect(testLaneRunCommand(comando, { home, root: lab }).exitCode).toBe(7);
    expect(Date.now() - antes).toBeLessThan(1000);

    binding({ cupos: 2 });
    expect(testLaneRunCommand(comando, { home, root: lab }).exitCode).toBe(8);
  });
});
