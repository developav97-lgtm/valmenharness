/**
 * R-CAR-002: el gate reintenta una vez el comando de un criterio que falló por el ambiente.
 *
 * Un tropiezo del entorno (la red de Docker, un host sin resolver, una imagen que no baja)
 * dejaba el criterio en revisión y pedía una corrida manual. Lo que se afirma acá es lo
 * observable: cuántas veces corrió de verdad el comando (una línea por invocación en
 * `invocaciones.log`), qué guarda el resultado en `retry`, qué responde el criterio y qué
 * dice el recibo de `qa-mechanical`.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  classifyEnvironmentFailure,
  evaluateWithCommands,
} from "../packages/gate-command/src/index.js";
import type { Proposition } from "../packages/gate/src/index.js";
import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import type { GateReceipt } from "../packages/gate/src/receipt.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "IMPROVEMENT-GATE-REINTENTO-PRUEBA-20261113";

let lab: string;

/**
 * La sonda anota la invocación y, según el número de invocación, sigue el guion de
 * `plan.txt`: `ok` pasa, `falla` corre la suite y falla una aserción, `entorno` falla por la
 * red de contenedores. Con un solo paso del guion, ese paso vale para todas las invocaciones.
 */
const SONDA = `
const f = require("fs");
f.appendFileSync("invocaciones.log", "x\\n");
const n = f.readFileSync("invocaciones.log", "utf8").split("\\n").filter(Boolean).length;
const plan = f.readFileSync("plan.txt", "utf8").trim().split(",");
const paso = plan[Math.min(n, plan.length) - 1];
if (paso === "ok") { console.log("Test Files  1 passed (1)"); process.exit(0); }
if (paso === "falla") { console.log("Test Files  1 failed (1)"); process.exit(1); }
if (paso === "espera") { setTimeout(() => {}, 10000); } else {
  console.error("failed to set up container networking");
  process.exit(1);
}
`;

function escribir(ruta: string, contenido: string): void {
  mkdirSync(dirname(join(lab, ruta)), { recursive: true });
  writeFileSync(join(lab, ruta), contenido, "utf8");
}

const guion = (plan: string) => escribir("plan.txt", plan);

const invocaciones = (): number =>
  existsSync(join(lab, "invocaciones.log"))
    ? readFileSync(join(lab, "invocaciones.log"), "utf8")
        .split("\n")
        .filter((l) => l !== "").length
    : 0;

const CRITERIO: Proposition = { id: "criterio_01", kind: "noul", instructions: "se cumple" };
const FIJA: Proposition = { id: "fija_01", kind: "noul", instructions: "se cumple" };

function check(propositionId = "criterio_01", extra: { timeoutMs?: number } = {}) {
  return {
    propositionId,
    command: "node",
    args: ["sonda.cjs", "vitest"],
    description: "prueba",
    ...extra,
  };
}

function evaluar(propositionId = "criterio_01", extra: { timeoutMs?: number } = {}) {
  const proposicion = propositionId === "criterio_01" ? CRITERIO : FIJA;
  return evaluateWithCommands([proposicion], [check(propositionId, extra)], { root: lab });
}

const valor = (r: ReturnType<typeof evaluar>): unknown =>
  (r.answers[0] as { value?: number }).value;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-reintento-"));
  escribir("sonda.cjs", SONDA);
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("R-CAR-002: se reintenta una vez", () => {
  it("C1: si falla por la red de contenedores y el segundo intento pasa, el criterio responde 1", () => {
    guion("entorno,ok");
    expect(valor(evaluar())).toBe(1);
  });

  it("C2: el resultado que pasó en el reintento guarda el motivo del primer intento", () => {
    guion("entorno,ok");
    const { results } = evaluar();
    expect(results[0]?.passed).toBe(true);
    expect(results[0]?.environmentFailure).toBeUndefined();
    expect(results[0]?.retry?.firstEnvironmentFailure).toContain("red de contenedores");
    expect(results[0]?.retry?.firstDurationMs).toBeGreaterThanOrEqual(0);
  });

  it("C3: un comando de criterio que falla por el entorno se invoca exactamente dos veces", () => {
    guion("entorno");
    evaluar();
    expect(invocaciones()).toBe(2);
  });

  it("C4: tras fallar por el entorno en los dos intentos, el criterio queda en revisión", () => {
    guion("entorno");
    const r = evaluar();
    expect(valor(r)).toBe(0.5);
    expect(r.results[0]?.environmentFailure).toContain("red de contenedores");
    expect(r.results[0]?.retry).toBeDefined();
  });
});

describe("R-CAR-002: lo que no se reintenta", () => {
  it("C5: tras correr su suite con una aserción fallida, el comando se invoca una sola vez", () => {
    guion("falla");
    const r = evaluar();
    expect(invocaciones()).toBe(1);
    expect(valor(r)).toBe(0);
  });

  it("C9: con un comando que pasa al primer intento, el resultado no trae retry", () => {
    guion("ok");
    const { results } = evaluar();
    expect(invocaciones()).toBe(1);
    expect(results[0]?.retry).toBeUndefined();
  });

  it("C10: un comando de criterio que agota su tiempo se invoca una sola vez", () => {
    guion("espera");
    const r = evaluar("criterio_01", { timeoutMs: 500 });
    expect(invocaciones()).toBe(1);
    expect(valor(r)).toBe(0.5);
  });

  it("C11: un check que no es de criterio con falla del entorno se invoca una sola vez", () => {
    guion("entorno");
    evaluar("fija_01");
    expect(invocaciones()).toBe(1);
  });
});

describe("R-CAR-002: mensajes que se clasifican como falla del entorno", () => {
  const casos = [
    {
      nombre: "C6: la red de contenedores",
      output: "Error response from daemon: failed to set up container networking: network x not found",
    },
    {
      nombre: "C7: un host de base de datos sin resolver",
      output: 'psycopg2.OperationalError: could not translate host name "db" to address',
    },
    {
      nombre: "C8: una imagen inexistente",
      output: "Error response from daemon: pull access denied for valmen/x, repository does not exist",
    },
  ];

  it.each(casos)("$nombre", ({ output }) => {
    const motivo = classifyEnvironmentFailure({
      line: "node sonda.cjs",
      exitCode: 1,
      expectedExitCode: 0,
      output,
    });
    expect(motivo).toContain("el comando no llegó a ejecutar pruebas");
  });
});

describe("R-CAR-002: el recibo de qa-mechanical", () => {
  const paths = () => ({ root: lab, ticketsDir: "tickets" });

  function armar(): void {
    escribir(".valmen/config.yaml", "name: Laboratorio\ntest-commands:\n  - node\n");
    writeFixtureTicket(lab, {
      id: TICKET,
      workflowStatus: "in_progress",
      criterios: "- [ ] La suma funciona.\n      <!-- test: node sonda.cjs vitest -->",
      pruebas:
        '- Comando: `node -e "process.exit(0)"`, directorio: la raíz del laboratorio.\n' +
        "- Resultado esperado: sale con 0.",
    });
  }

  async function correrGate(plan: string): Promise<GateReceipt> {
    armar();
    guion(plan);
    await runGate(paths(), { gateId: "qa-mechanical", ticketId: TICKET });
    const recibos = readReceipts(paths(), TICKET).filter((r) => r.gate === "qa-mechanical");
    const ultimo = recibos[recibos.length - 1];
    if (ultimo === undefined) throw new Error("sin recibo de qa-mechanical");
    return ultimo;
  }

  it("C12: cuando el criterio aprobó en el reintento, el recibo sale approve", async () => {
    expect((await correrGate("entorno,ok")).outcome).toBe("approve");
  });

  it("C13: cuando el criterio aprobó en el reintento, una nota del recibo nombra el reintento", async () => {
    const recibo = await correrGate("entorno,ok");
    expect((recibo.notes ?? []).join("\n")).toContain("reintento");
  });

  it("C14: cuando el criterio falló por el entorno en los dos intentos, el recibo sale review", async () => {
    expect((await correrGate("entorno")).outcome).toBe("review");
  });

  it("C15: cuando el criterio falló por el entorno en los dos intentos, la nota dice que se reintentó una vez", async () => {
    const recibo = await correrGate("entorno");
    expect((recibo.notes ?? []).join("\n")).toContain("se reintentó una vez");
  });
});
