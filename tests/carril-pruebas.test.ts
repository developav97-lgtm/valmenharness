/**
 * El carril único de pruebas pesadas (R-CAR-001).
 *
 * Dos sesiones que corren a la vez la suite de un proyecto se pisan: el proyecto declara en
 * `test-lane` los prefijos de los comandos pesados y el motor los serializa con un candado de
 * la máquina (`<home>/.valmen/test-lane.lock`). Lo que se afirma acá:
 *
 * 1. Con `test-lane`, un comando del carril espera al dueño y anota cuánto esperó.
 * 2. Sin la clave, o con un comando fuera del carril, no se espera ni se crea el archivo.
 * 3. Un candado huérfano se toma, y el carril se libera aunque el comando falle.
 * 4. Una espera que supera `test-timeout` es una falla del ambiente, sin correr el comando.
 * 5. `valmen test-lane run -- <comando>` usa el mismo carril y devuelve el código del comando.
 */
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { testLaneRunCommand } from "../packages/cli/src/commands.js";
import { parseArgs } from "../packages/cli/src/main.js";
import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import { testLanePath } from "../packages/engine/src/test-lane.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "FEATURE-ENGINE-CARRIL-LAB-20261113";

let lab: string;
let home: string;
let dueno: ChildProcess | null;

const PATHS = (): { root: string; ticketsDir: string } => ({
  root: lab,
  ticketsDir: "tickets",
});
const LOCK = (): string => join(home, ".valmen", "test-lane.lock");
const dormir = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-carril-"));
  home = mkdtempSync(join(tmpdir(), "valmen-carril-home-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  dueno = null;
});

afterEach(() => {
  dueno?.kill("SIGKILL");
  rmSync(lab, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
});

/** Declara la configuración del proyecto de prueba. */
function config(lineas: readonly string[]): void {
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(
    join(lab, ".valmen", "config.yaml"),
    `name: Laboratorio\n${lineas.join("\n")}\n`,
    "utf8",
  );
}

/** Un ticket en `in_progress` con un solo criterio que declara `comando`. */
function ticket(comando: string): void {
  writeFixtureTicket(lab, {
    id: TICKET,
    workflowStatus: "in_progress",
    criterios: `- [ ] El comando corre.\n      <!-- test: ${comando} -->`,
  });
}

/** Otro proceso toma el carril con su pid, lo mantiene `ms` y lo suelta. Espera a que lo tenga. */
async function otroDuenoDelCarril(ms: number): Promise<void> {
  const guion = [
    "const fs = require('fs'); const p = process.argv[1];",
    "fs.mkdirSync(require('path').dirname(p), { recursive: true });",
    "fs.writeFileSync(p, JSON.stringify({ pid: process.pid, root: 'otro', invocation: 'otro', since: new Date().toISOString() }), { flag: 'wx' });",
    `setTimeout(() => { try { fs.unlinkSync(p); } catch {} }, ${ms});`,
  ].join(" ");
  dueno = spawn("node", ["-e", guion, LOCK()], { stdio: "ignore" });
  for (let i = 0; i < 100 && !existsSync(LOCK()); i += 1) await dormir(20);
  expect(existsSync(LOCK())).toBe(true);
}

/** El pid de un proceso que ya no existe. */
function pidMuerto(): number {
  const hijo = spawnSync("node", ["-e", ""]);
  return hijo.pid;
}

const correr = () => runGate(PATHS(), { gateId: "qa-mechanical", ticketId: TICKET, home });
const resultadoDelComando = () => readReceipts(PATHS(), TICKET).at(-1)?.commandResults?.[0];
const pasa = 'node -e "process.exit(0)"';
const falla = 'node -e "process.exit(1)"';

describe("el gate espera al carril (C1, C2, C8)", () => {
  it("un comando del carril espera al otro dueño, lo anota y corre con el carril en <home>/.valmen", async () => {
    config(["test-commands:", "  - node", "test-lane:", "  - node"]);
    // El comando solo pasa si el archivo del carril existe mientras corre: prueba que el carril
    // se tiene durante el comando y que está en `home`, no en el worktree.
    ticket(`node -e "process.exit(require('fs').existsSync('${LOCK()}') ? 0 : 1)"`);
    await otroDuenoDelCarril(1000);
    const antes = Date.now();

    const resultado = await correr();

    expect(resultado.exitCode).toBe(0);
    expect(Date.now() - antes).toBeGreaterThanOrEqual(400);
    expect(resultadoDelComando()?.laneWaitMs).toBeGreaterThanOrEqual(400);
    expect(testLanePath(home)).toBe(LOCK());
    expect(existsSync(join(lab, ".valmen", "test-lane.lock"))).toBe(false);
    expect(existsSync(LOCK())).toBe(false);
  });
});

describe("cuándo no se espera (C3, C4)", () => {
  it.each([
    ["sin la clave test-lane", ["test-commands:", "  - node"]],
    [
      "un comando fuera de los prefijos del carril",
      ["test-commands:", "  - node", "test-lane:", "  - python"],
    ],
  ])(
    "%s: corre sin esperar al carril ocupado y sin crear su archivo",
    async (_caso, lineas) => {
      config(lineas);
      ticket(pasa);
      const sinDueno = !lineas.includes("test-lane:");
      if (!sinDueno) await otroDuenoDelCarril(1500);

      const antes = Date.now();
      const resultado = await correr();

      expect(resultado.exitCode).toBe(0);
      expect(Date.now() - antes).toBeLessThan(1200);
      expect(resultadoDelComando()?.laneWaitMs).toBeUndefined();
      if (sinDueno) expect(existsSync(LOCK())).toBe(false);
    },
  );
});

describe("el carril huérfano y el que se libera (C5, C6, C7)", () => {
  it("un carril cuyo pid ya no existe se toma sin esperar y se anota el pid huérfano", async () => {
    config(["test-commands:", "  - node", "test-lane:", "  - node"]);
    ticket(pasa);
    const muerto = pidMuerto();
    mkdirSync(join(home, ".valmen"), { recursive: true });
    writeFileSync(
      LOCK(),
      JSON.stringify({ pid: muerto, root: "x", invocation: "x", since: "x" }),
    );

    const antes = Date.now();
    const resultado = await correr();

    expect(resultado.exitCode).toBe(0);
    expect(Date.now() - antes).toBeLessThan(1200);
    expect(resultadoDelComando()?.laneOrphanPid).toBe(muerto);
  });

  it("el carril queda libre después de un comando que falla", async () => {
    config(["test-commands:", "  - node", "test-lane:", "  - node"]);
    ticket(falla);

    const resultado = await correr();

    expect(resultado.exitCode).toBe(3);
    expect(existsSync(LOCK())).toBe(false);
  });
});

describe("una espera que supera test-timeout (C11)", () => {
  it("deja el criterio como falla de ambiente y no corre el comando", async () => {
    config(["test-timeout: 1", "test-commands:", "  - node", "test-lane:", "  - node"]);
    const marca = join(lab, "corrio.txt");
    ticket(`node -e "require('fs').writeFileSync('${marca}', 'x')"`);
    await otroDuenoDelCarril(3000);

    await correr();

    expect(resultadoDelComando()?.environmentFailure).toContain(
      "carril de pruebas ocupado",
    );
    expect(existsSync(marca)).toBe(false);
    expect(readReceipts(PATHS(), TICKET).at(-1)?.outcome).not.toBe("approve");
  });
});

describe("valmen test-lane run (C9, C10)", () => {
  it("parseArgs guarda en passthrough todo lo que sigue a --", () => {
    const opciones = parseArgs(["test-lane", "run", "--", "node", "-e", "1", "--raro"]);
    expect(opciones.passthrough).toEqual(["node", "-e", "1", "--raro"]);
  });

  it("devuelve el código de salida del comando y toma el carril aunque falte la clave", () => {
    config([]);
    const resultado = testLaneRunCommand(["node", "-e", "process.exit(7)"], {
      home,
      root: lab,
    });
    expect(resultado.exitCode).toBe(7);
    expect(existsSync(LOCK())).toBe(false);
  });

  it("espera al carril que tiene otro proceso", async () => {
    config([]);
    await otroDuenoDelCarril(1000);
    const antes = Date.now();

    const resultado = testLaneRunCommand(["node", "-e", "process.exit(0)"], {
      home,
      root: lab,
    });

    expect(resultado.exitCode).toBe(0);
    expect(Date.now() - antes).toBeGreaterThanOrEqual(400);
    expect(readFileSync(join(lab, ".valmen", "config.yaml"), "utf8")).not.toContain(
      "test-lane",
    );
  });
});
