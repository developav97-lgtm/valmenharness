/**
 * R-QRU-001/002: `qa-agent` reutiliza el árbol que un `qa-mechanical` aprobado del mismo ticket
 * ya probó, y no corre de nuevo los comandos de los criterios.
 *
 * Usa repositorios git y comandos de verdad. Lo observable es qué comandos quedan en el recibo
 * (la fase `entregado` es la de los criterios) y lo que el recibo cita.
 */
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { calcularArbolProbado } from "../packages/engine/src/arbol-probado.js";
import {
  correrQaAgent,
  crearAutorizacion,
  reproducirReciboQaAgent,
} from "../packages/engine/src/index.js";
import { huellaDeReuso } from "../packages/engine/src/reuso-arbol.js";
import { commandChecksFor, extractCriteriaSpecs } from "../packages/gate/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

// Un interruptor para forzar que el cálculo del árbol falle (D-003).
const falla = vi.hoisted(() => ({ activa: false }));
vi.mock("../packages/engine/src/arbol-probado.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../packages/engine/src/arbol-probado.js")>();
  return {
    ...original,
    calcularArbolProbado: (...args: Parameters<typeof original.calcularArbolProbado>) => {
      if (falla.activa) throw new Error("git no respondió");
      return original.calcularArbolProbado(...args);
    },
  };
});

const AHORA = new Date("2026-10-06T08:00:00.000Z");
const CRITERIO =
  "- [ ] El valor corregido es el esperado.\n      <!-- test: node tests/bug.test.mjs -->";
const CONFIG = [
  "name: Demo",
  "test-commands:",
  "  - node",
  "test-timeout: 20",
  "qa-agent:",
  "  regression-commands:",
  "    - node scripts/regresion.mjs",
  "",
].join("\n");

let root: string;
const paths = () => ({ root, ticketsDir: "tickets" });
const idDe = (tipo: string) => `${tipo}-POS-QAREUSO-20261005`;

const git = (...args: string[]): string =>
  execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], {
    cwd: root,
    encoding: "utf8",
  }).trim();

function escribir(ruta: string, contenido: string): void {
  mkdirSync(dirname(join(root, ruta)), { recursive: true });
  writeFileSync(join(root, ruta), contenido, "utf8");
}

function repo(): { base: string; delivered: string } {
  mkdirSync(root, { recursive: true });
  git("init", "-q", "-b", "main");
  escribir(".valmen/config.yaml", CONFIG);
  escribir("src/valor.txt", "viejo\n");
  escribir("scripts/regresion.mjs", "process.exit(0);\n");
  escribir("BackEnd/pos/filters.py", "class OrderFilter:\n    number = None\n");
  escribir("BackEnd/pos/tests/test_filters.py", "x = 1\n");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  const base = git("rev-parse", "HEAD");
  escribir("src/valor.txt", "nuevo\n");
  escribir(
    "tests/bug.test.mjs",
    'import { readFileSync } from "node:fs";\nprocess.exit(readFileSync("src/valor.txt", "utf8").trim() === "nuevo" ? 0 : 1);\n',
  );
  git("add", "-A");
  git("commit", "-q", "-m", "entrega");
  return { base, delivered: git("rev-parse", "HEAD") };
}

function ticket(tipo: string): void {
  writeFixtureTicket(root, {
    id: idDe(tipo),
    workflowStatus: "awaiting_user_tests",
    type: tipo,
    module: "POS",
    criterios: CRITERIO,
  });
}

const autorizar = () =>
  crearAutorizacion({
    root,
    actor: "Juan Andrade",
    quote: "Autorizo el cierre por agente",
    types: ["BUGFIX", "IMPROVEMENT", "CHORE", "FEATURE"],
    modules: ["pos"],
    maxRisk: "normal",
    dailyQuota: 5,
    validDays: 30,
    source: "cli",
    ahora: AHORA,
    env: {},
  });

/** Anexa un recibo de `qa-mechanical` aprobado al registro del ticket. */
function reciboMecanico(
  ticketId: string,
  extra: Record<string, unknown> = {},
  hash = calcularArbolProbado(paths())!.registro.hash,
): void {
  const ruta = join(root, ".valmen", "receipts", `${ticketId}.jsonl`);
  mkdirSync(dirname(ruta), { recursive: true });
  const recibo = {
    id: `GR-20261005-${ticketId}-qa-mechanical-1`,
    gate: "qa-mechanical",
    subject: { type: "ticket", id: ticketId },
    outcome: "approve",
    humanDecision: null,
    decidedAt: "2026-10-05T10:00:00.000Z",
    testedTree: { hash, head: null, commitTree: null, files: 1 },
    ...extra,
  };
  appendFileSync(ruta, `${JSON.stringify(recibo)}\n`, "utf8");
}

const correr = (tipo: string, base: string, delivered: string) =>
  correrQaAgent({ paths: paths(), ticketId: idDe(tipo), base, delivered, ahora: AHORA });
const fases = (r: ReturnType<typeof correr>) => r.recibo!.commands.map((c) => c.fase);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-qareuso-"));
  falla.activa = false;
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("qa-agent con un qa-mechanical aprobado", () => {
  it("con el mismo árbol no corre los criterios, cita el recibo y corre la regresión", () => {
    const { base, delivered } = repo();
    ticket("IMPROVEMENT");
    autorizar();
    reciboMecanico(idDe("IMPROVEMENT"));
    const r = correr("IMPROVEMENT", base, delivered);
    expect(r.reasons).toEqual([]);
    expect(r.verdict).toBe("approve");
    expect(fases(r)).toEqual(["regresion"]);
    const reuso = r.recibo!.criteriosReutilizados!;
    expect(reuso.receiptId).toBe(`GR-20261005-${idDe("IMPROVEMENT")}-qa-mechanical-1`);
    expect(reuso.ticketId).toBe(idDe("IMPROVEMENT"));
    expect(reuso.treeHash).toBe(calcularArbolProbado(paths())!.registro.hash);
    expect(reproducirReciboQaAgent(r.recibo!).join("\n")).toContain(
      `criterios: reutilizados de ${reuso.receiptId}`,
    );
  });

  it("con un árbol distinto corre igual que hoy", () => {
    const { base, delivered } = repo();
    ticket("IMPROVEMENT");
    autorizar();
    reciboMecanico(idDe("IMPROVEMENT"), {}, "sha256:otro-arbol");
    const r = correr("IMPROVEMENT", base, delivered);
    expect(r.verdict).toBe("approve");
    expect(fases(r)).toEqual(["entregado", "regresion"]);
    expect(r.recibo!.criteriosReutilizados).toBeUndefined();
  });

  it("en un BUGFIX con reutilización su prueba nueva corre contra la base", () => {
    const { base, delivered } = repo();
    ticket("BUGFIX");
    autorizar();
    reciboMecanico(idDe("BUGFIX"));
    const r = correr("BUGFIX", base, delivered);
    expect(r.reasons).toEqual([]);
    expect(r.verdict).toBe("approve");
    expect(fases(r)).toEqual(["regresion", "base"]);
    expect(r.recibo!.resultadoContraBase).toBe("fallo-como-se-esperaba");
    expect(r.recibo!.criteriosReutilizados).toBeDefined();
  });

  it("el recibo de otro ticket con el mismo árbol no se reutiliza", () => {
    const { base, delivered } = repo();
    ticket("IMPROVEMENT");
    autorizar();
    reciboMecanico("IMPROVEMENT-POS-OTRO-20261005");
    const r = correr("IMPROVEMENT", base, delivered);
    expect(fases(r)).toEqual(["entregado", "regresion"]);
    expect(r.recibo!.criteriosReutilizados).toBeUndefined();
  });

  it("con reuseKey y comandos distintos corre todo", () => {
    const { base, delivered } = repo();
    ticket("IMPROVEMENT");
    autorizar();
    reciboMecanico(idDe("IMPROVEMENT"), { reuseKey: "sha256:de-otros-comandos" });
    const r = correr("IMPROVEMENT", base, delivered);
    expect(fases(r)).toEqual(["entregado", "regresion"]);
    expect(r.recibo!.criteriosReutilizados).toBeUndefined();
  });

  it("con reuseKey de los mismos comandos reutiliza y lo guarda en el recibo", () => {
    const { base, delivered } = repo();
    ticket("IMPROVEMENT");
    autorizar();
    const hash = calcularArbolProbado(paths())!.registro.hash;
    const { checks } = commandChecksFor(
      extractCriteriaSpecs(CRITERIO),
      ["node"],
      20_000,
      null,
    );
    const clave = huellaDeReuso(hash, checks, []); // valmen:allow-secret huella de reúso, no una credencial
    reciboMecanico(idDe("IMPROVEMENT"), { reuseKey: clave }, hash);
    const r = correr("IMPROVEMENT", base, delivered);
    expect(fases(r)).toEqual(["regresion"]);
    expect(r.recibo!.criteriosReutilizados!.reuseKey).toBe(clave);
  });

  it("si falla el cálculo del árbol corre todo y deja la razón en el recibo", () => {
    const { base, delivered } = repo();
    ticket("IMPROVEMENT");
    autorizar();
    reciboMecanico(idDe("IMPROVEMENT"));
    falla.activa = true;
    const r = correr("IMPROVEMENT", base, delivered);
    expect(r.verdict).toBe("approve");
    expect(fases(r)).toEqual(["entregado", "regresion"]);
    expect(r.recibo!.criteriosReutilizados).toBeUndefined();
    expect(r.recibo!.reusoOmitido).toContain("git no respondió");
  });

  it("la regresión corre aunque se reutilice el árbol y, si falla, no aprueba", () => {
    const { base, delivered } = repo();
    ticket("IMPROVEMENT");
    autorizar();
    reciboMecanico(idDe("IMPROVEMENT"));
    // El script de regresión del base falla: el del entregado es el mismo archivo.
    const r = correrQaAgent({
      paths: paths(),
      ticketId: idDe("IMPROVEMENT"),
      base,
      delivered,
      ahora: AHORA,
      ejecutar: (programa, args) => ({
        status: args.includes("scripts/regresion.mjs") ? 3 : 0,
        stdout: "",
        stderr: programa,
      }),
    });
    expect(r.verdict).toBe("block");
    expect(fases(r)).toEqual(["regresion"]);
    expect(r.reasons.join(" ")).toContain("la regresión");
  });
});
