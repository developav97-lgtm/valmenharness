/**
 * R-QAG-003: `qa-mechanical` reutiliza un `approve` sobre el mismo árbol y los mismos comandos.
 *
 * Lo que protege: cada corrida de la compuerta volvía a ejecutar todos los comandos de los
 * criterios aunque el código no hubiera cambiado, y pasar de un ticket al siguiente repetía el
 * mismo trabajo. Lo que se afirma acá es lo observable: cuántas veces corrió de verdad el
 * comando (una línea por invocación en `.valmen/invocaciones.log`, que no entra en el árbol), lo
 * que guarda el recibo (`reuseKey`, `reusedFrom`, `forced`) y lo que dice la salida.
 */
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import { transition } from "../packages/engine/src/transition.js";
import type { GateReceipt } from "../packages/gate/src/receipt.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "BUGFIX-POS-REUSO-PRUEBA-20261109";
const OTRO = "BUGFIX-POS-REUSO-OTRO-20261109";

let lab: string;
const PATHS = () => ({ root: lab, ticketsDir: "tickets" });

/** Anota la invocación y, según `.valmen/modo`, pasa (ok), falla (falla) o falla del entorno (entorno). */
const sonda = (variante = "") =>
  `node -e "const f=require('fs');f.appendFileSync('.valmen/invocaciones.log','x\\n');` +
  `const m=f.existsSync('.valmen/modo')?f.readFileSync('.valmen/modo','utf8').trim():'ok';` +
  `if(m==='ok')process.exit(0);if(m==='entorno')console.error('ECONNREFUSED');process.exit(1)${variante}"`;
const escribeUnArchivo = `node -e "require('fs').writeFileSync('generado.txt','x')"`;
const preparacion = `node -e "require('fs').appendFileSync('.valmen/preparaciones.log','p\\n')"`;

function git(...argumentos: string[]): void {
  const r = spawnSync("git", argumentos, { cwd: lab, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${argumentos.join(" ")}: ${r.stderr}`);
}

function escribir(ruta: string, contenido: string): void {
  mkdirSync(dirname(join(lab, ruta)), { recursive: true });
  writeFileSync(join(lab, ruta), contenido, "utf8");
}

function ticket(id: string, criterio: string): void {
  writeFixtureTicket(lab, {
    id,
    workflowStatus: "in_progress",
    criterios: `- [ ] La suma funciona.\n      <!-- test: ${criterio} -->`,
    pruebas:
      '- Comando: `node -e "process.exit(0)"`, directorio: la raíz del laboratorio.\n' +
      "- Resultado esperado: sale con 0.",
  });
}

function armar(
  opciones: { conGit?: boolean; criterio?: string; setup?: boolean } = {},
): void {
  const { conGit = true, criterio = sonda(), setup = false } = opciones;
  escribir("src/suma.mjs", "export const suma = (a, b) => a + b;\n");
  escribir(
    ".valmen/config.yaml",
    "name: Laboratorio\ntest-commands:\n  - node\n" +
      (setup
        ? `test-setup:\n  schema: test_x\n  commands:\n    - ${preparacion}\nallowed-schemas:\n  - test_x\n`
        : ""),
  );
  ticket(TICKET, criterio);
  if (!conGit) return;
  git("init", "-q");
  git("config", "user.email", "prueba@valmen.local");
  git("config", "user.name", "Prueba Valmen");
  git("add", ".");
  git("commit", "-qm", "inicial");
}

const correr = (id = TICKET, forceReason?: string) =>
  runGate(PATHS(), {
    gateId: "qa-mechanical",
    ticketId: id,
    ...(forceReason === undefined ? {} : { forceReason }),
  });

const lineas = (ruta: string): number =>
  existsSync(join(lab, ruta))
    ? readFileSync(join(lab, ruta), "utf8")
        .split("\n")
        .filter((l) => l !== "").length
    : 0;
const invocaciones = () => lineas(".valmen/invocaciones.log");

function ultimoRecibo(id = TICKET): GateReceipt {
  const recibos = readReceipts(PATHS(), id).filter((r) => r.gate === "qa-mechanical");
  const ultimo = recibos[recibos.length - 1];
  if (ultimo === undefined) throw new Error("sin recibo de qa-mechanical");
  return ultimo;
}

const modo = (valor: string) => escribir(".valmen/modo", valor);

const tocarElTicket = (id = TICKET) =>
  appendFileSync(join(lab, "tickets", "2026", id, "ticket.md"), "\nNota sin efecto.\n");

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-reuso-"));
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("R-QAG-003: se reutiliza", () => {
  it("tras un approve y un cambio solo en ticket.md, la segunda corrida no ejecuta comandos (C1)", async () => {
    armar();
    expect((await correr()).exitCode).toBe(0);
    expect(invocaciones()).toBe(1);

    tocarElTicket();
    const segunda = await correr();

    expect(segunda.exitCode).toBe(0);
    expect(invocaciones()).toBe(1);
    expect(ultimoRecibo().outcome).toBe("approve");
  });

  it("el recibo cita el recibo de origen en reusedFrom (C2)", async () => {
    armar();
    await correr();
    const origen = ultimoRecibo();
    tocarElTicket();

    await correr();
    const nuevo = ultimoRecibo();

    expect(nuevo.id).not.toBe(origen.id);
    expect(nuevo.reusedFrom).toEqual({
      receiptId: origen.id,
      ticketId: TICKET,
      reuseKey: origen.reuseKey,
      treeHash: origen.testedTree?.hash,
    });
    expect((nuevo.notes ?? []).join("\n")).toContain(origen.id);
  });

  it("la salida dice «reutilizado de <recibo>, árbol <huella>» (C3)", async () => {
    armar();
    await correr();
    const origen = ultimoRecibo();
    tocarElTicket();

    const segunda = await correr();

    expect(segunda.stdout).toContain(
      `reutilizado de ${origen.id}, árbol ${origen.testedTree?.hash.slice(0, 23)}`,
    );
  });

  it("con el recibo reutilizado como último, la entrega a awaiting_user_tests se acepta (C4)", async () => {
    armar();
    await correr();
    tocarElTicket();
    await correr();

    expect(() =>
      transition({
        paths: PATHS(),
        ticketId: TICKET,
        entity: "ticket",
        to: "awaiting_user_tests",
      }),
    ).not.toThrow();
  });

  it("un approve de otro ticket con la misma huella se reutiliza sin ejecutar comandos (C5)", async () => {
    armar();
    await correr();
    ticket(OTRO, sonda());

    const otra = await correr(OTRO);

    expect(otra.exitCode).toBe(0);
    expect(invocaciones()).toBe(1);
    expect(ultimoRecibo(OTRO).reusedFrom?.ticketId).toBe(TICKET);
  });

  it("no ejecuta la preparación del ambiente declarada (C10)", async () => {
    armar({ setup: true });
    await correr();
    expect(lineas(".valmen/preparaciones.log")).toBe(1);
    tocarElTicket();

    await correr();

    expect(lineas(".valmen/preparaciones.log")).toBe(1);
    expect(invocaciones()).toBe(1);
  });
});

describe("R-QAG-003: se vuelve a correr", () => {
  const casos: {
    nombre: string;
    modoPrevio: "ok" | "falla" | "entorno";
    resultadoPrevio: "approve" | "block" | "review";
    cambio: () => void;
    conGit?: boolean;
    /** Invocaciones tras la primera corrida; la del entorno reintenta una vez (R-CAR-002). */
    invocacionesPrevias?: number;
  }[] = [
    {
      nombre: "tras un review por falla del entorno sobre el mismo árbol (C6)",
      invocacionesPrevias: 2,
      modoPrevio: "entorno",
      resultadoPrevio: "review",
      cambio: () => modo("ok"),
    },
    {
      nombre: "tras un block sobre el mismo árbol (C7)",
      modoPrevio: "falla",
      resultadoPrevio: "block",
      cambio: () => modo("ok"),
    },
    {
      nombre: "con un archivo funcional editado después del approve (C8)",
      modoPrevio: "ok",
      resultadoPrevio: "approve",
      cambio: () => escribir("src/suma.mjs", "export const suma = (a, b) => a - b;\n"),
    },
    {
      nombre: "con otro conjunto de comandos sobre el mismo árbol (C9)",
      modoPrevio: "ok",
      resultadoPrevio: "approve",
      cambio: () => ticket(TICKET, sonda("/*otro*/")),
    },
    {
      nombre: "en un proyecto sin git (C15)",
      modoPrevio: "ok",
      resultadoPrevio: "approve",
      cambio: () => undefined,
      conGit: false,
    },
  ];

  it.each(casos)("$nombre", async ({ modoPrevio, resultadoPrevio, cambio, conGit, invocacionesPrevias }) => {
    const previas = invocacionesPrevias ?? 1;
    armar({ conGit: conGit ?? true });
    modo(modoPrevio);
    await correr();
    expect(invocaciones()).toBe(previas);
    expect(ultimoRecibo().outcome).toBe(resultadoPrevio);
    cambio();

    await correr();

    expect(invocaciones()).toBe(previas + 1);
    expect(ultimoRecibo().reusedFrom).toBeUndefined();
  });
});

describe("R-QAG-003: forzado y huella del recibo", () => {
  it("con --force-reason ejecuta los comandos y guarda en forced el recibo que se pudo reutilizar (C11, C12)", async () => {
    armar();
    await correr();
    const origen = ultimoRecibo();
    tocarElTicket();

    await correr(TICKET, "quiero ver los comandos correr");
    const forzado = ultimoRecibo();

    expect(invocaciones()).toBe(2);
    expect(forzado.reusedFrom).toBeUndefined();
    expect(forzado.forced).toEqual({
      reason: "quiero ver los comandos correr",
      receiptId: origen.id,
    });
  });

  it("un recibo que ejecutó comandos sin cambiar el árbol guarda reuseKey (C13)", async () => {
    armar();
    await correr();

    expect(ultimoRecibo().reuseKey).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it("un recibo cuyo árbol cambió mientras corrían los comandos no guarda reuseKey (C14)", async () => {
    armar({ criterio: escribeUnArchivo });
    await correr();

    expect(ultimoRecibo().reuseKey).toBeUndefined();
  });
});
