/**
 * La memoria también busca precedentes en los tickets cerrados.
 *
 * Un ticket cerrado trae el diagnóstico y la causa raíz de algo que ya se resolvió, y
 * `buscar_memoria` solo miraba los documentos de decisiones y errores. Estas pruebas fijan
 * el bloque «Tickets parecidos»: qué entra (solo `closed`), con qué peso (identificador y
 * título), qué cita (ruta y línea del diagnóstico) y qué no rompe (un ticket ilegible).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { memoryCommand } from "../packages/cli/src/commands.js";
import {
  choosePaths,
  loadTicketMemory,
  renderTicketHits,
  searchMemory,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { callTool } from "../packages/mcp/src/tools.js";
import {
  type FixtureTicketOptions,
  renderFixtureTicket,
  writeFixtureTicket,
} from "./helpers/fixtures.js";

const CICLO_QA = [
  {
    id: "QA-001",
    date: "2026-09-22",
    build_reference: `commit:${"a".repeat(40)}`,
    environment: "local",
    result: "pending",
    findings: [],
    correction: null,
    po_confirmation: null,
  },
  {
    id: "QA-002",
    date: "2026-09-22",
    build_reference: null,
    environment: null,
    result: "approved",
    findings: [],
    correction: null,
    po_confirmation: "Aprobado",
  },
];

const CIERRE = [
  {
    kind: "ticket-close",
    id: "CLOSE-001",
    date: "2026-10-30",
    technical_summary: "Se corrigió el lookup.",
    functional_summary: "Encuentra por número parcial.",
    qa_status: "approved",
    qa_waiver_reason: null,
    po_confirmation: "Cerrado",
    release_impact: "Ninguno.",
  },
];

/** Un ticket `closed` que valida: QA aprobada con su ciclo y el resultado del PO. */
function escribirCerrado(root: string, options: FixtureTicketOptions): void {
  const texto = renderFixtureTicket({ ...options, qaStatus: "approved" })
    .replace(
      "## Pruebas\n\nPendiente de ejecución.",
      "## Pruebas\n\n- Resultado comunicado por el PO: conforme.",
    )
    .replace(
      /## QA\n\n```json\n\[\]\n```/,
      `## QA\n\n\`\`\`json\n${JSON.stringify(CICLO_QA, null, 2)}\n\`\`\``,
    )
    .replace(
      /## Cierre\n\n```json\n\[\]\n```/,
      `## Cierre\n\n\`\`\`json\n${JSON.stringify(CIERRE, null, 2)}\n\`\`\``,
    );
  const directorio = join(root, "tickets", options.id.slice(-8, -4), options.id);
  mkdirSync(directorio, { recursive: true });
  writeFileSync(join(directorio, "ticket.md"), texto, "utf8");
}

const CERRADO = "BUGFIX-POS-CIERRE-UNO-20261101";
const ABIERTO = "BUGFIX-POS-ABIERTO-DOS-20261102";
const EVENTOS = "BUGFIX-POS-EVENTOS-TRES-20261103";
const GEMELO_A = "BUGFIX-POS-GEMELO-A-20261104";
const GEMELO_B = "BUGFIX-POS-GEMELO-B-20261105";
const ROTO = "BUGFIX-POS-ROTO-20261106";

const DIAG = (palabra: string): string =>
  [
    `- Archivos y flujo investigados: \`BackEnd/pos/filters.py\` falla por ${palabra}.`,
    "- Causa raíz o hipótesis: el lookup descarta coincidencias.",
    "- Riesgos y compatibilidad: ninguno.",
    "- Impactos de sync, migración, Docker o despliegue: ninguno.",
  ].join("\n");

let lab: string;
let paths: RegistryPaths;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-memtk-"));
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(join(lab, ".valmen", "config.yaml"), "name: Lab\n", "utf8");
  escribirCerrado(lab, {
    id: CERRADO,
    workflowStatus: "closed",
    diagnostico: DIAG("zafiro"),
  });
  writeFixtureTicket(lab, {
    id: ABIERTO,
    workflowStatus: "planned",
    diagnostico: DIAG("zafiro"),
  });
  escribirCerrado(lab, {
    id: EVENTOS,
    workflowStatus: "closed",
    title: "Otro asunto distinto",
    diagnostico: DIAG("algo"),
  });
  escribirCerrado(lab, {
    id: GEMELO_A,
    workflowStatus: "closed",
    title: "Gemelo sin la palabra",
    diagnostico: DIAG("cuarzo"),
  });
  escribirCerrado(lab, {
    id: GEMELO_B,
    workflowStatus: "closed",
    title: "Gemelo con cuarzo",
    diagnostico: DIAG("cuarzo"),
  });
  const dirRoto = join(lab, "tickets", "2026", ROTO);
  mkdirSync(dirRoto, { recursive: true });
  writeFileSync(join(dirRoto, "ticket.md"), "esto no es un ticket zafiro\n", "utf8");
  paths = choosePaths(lab);
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

const ids = (consulta: string, opciones: { excluir?: string; limite?: number } = {}) =>
  searchMemory(
    loadTicketMemory(
      paths,
      opciones.excluir === undefined ? {} : { excluir: opciones.excluir },
    ),
    consulta,
    opciones.limite ?? 5,
  ).map((hit) => hit.entry.id);

describe("memoria de tickets", () => {
  it("C1: una palabra del diagnóstico de un cerrado devuelve ese ticket", () => {
    expect(ids("zafiro")).toContain(CERRADO);
  });

  it("C2: un ticket que no está closed no aparece", () => {
    expect(ids("zafiro")).not.toContain(ABIERTO);
  });

  it("C3: cita la ruta del ticket.md y la línea de su ## Diagnóstico", () => {
    const hit = searchMemory(loadTicketMemory(paths), "zafiro", 5).find(
      (h) => h.entry.id === CERRADO,
    );
    const ruta = `tickets/2026/${CERRADO}/ticket.md`;
    expect(hit?.entry.source.path).toBe(ruta);
    const lineas = readFileSync(join(lab, ruta), "utf8").split("\n");
    expect(lineas[(hit?.entry.source.line ?? 0) - 1]).toBe("## Diagnóstico");
    const salida = renderTicketHits(searchMemory(loadTicketMemory(paths), "zafiro", 5));
    expect(salida).toContain(`→ ${ruta}:${hit?.entry.source.line}`);
    expect(salida).toContain("Tickets parecidos — 1 resultado(s)");
  });

  it("C4: un término que solo vive en un bloque JSON no hace aparecer al ticket", () => {
    expect(ids("sobrescribir")).toEqual([]);
  });

  it("C5: con el mismo cuerpo, sale primero el que tiene la palabra en el título", () => {
    expect(ids("cuarzo")).toEqual([GEMELO_B, GEMELO_A]);
  });

  it("C6: el identificador excluido no aparece", () => {
    expect(ids("zafiro", { excluir: CERRADO })).not.toContain(CERRADO);
  });

  it("C7: devuelve como máximo limite resultados", () => {
    expect(ids("cuarzo", { limite: 1 })).toHaveLength(1);
  });

  it("C8: un ticket.md que no parsea no hace fallar la búsqueda", () => {
    expect(() => loadTicketMemory(paths)).not.toThrow();
    expect(ids("zafiro")).toEqual([CERRADO]);
  });

  it("C9: buscar_memoria devuelve el bloque de tickets y respeta excluir", async () => {
    const contexto = { paths, credentialsFile: undefined };
    const r = await callTool(contexto, "buscar_memoria", { consulta: "zafiro" });
    expect(r.isError).toBe(false);
    expect(r.text).toContain("Tickets parecidos");
    expect(r.text).toContain(CERRADO);
    const sin = await callTool(contexto, "buscar_memoria", {
      consulta: "zafiro",
      excluir: CERRADO,
    });
    expect(sin.text).not.toContain(CERRADO);
  });

  it("C10: valmen memory search devuelve el bloque de tickets", () => {
    const r = memoryCommand(paths, { _: "zafiro" }, "search");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Tickets parecidos");
    expect(r.stdout).toContain(CERRADO);
    const sin = memoryCommand(paths, { _: "zafiro", excluir: CERRADO }, "search");
    expect(sin.stdout).not.toContain(CERRADO);
  });
});
