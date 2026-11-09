/**
 * El E2E propio del ticket: se pide solo si un criterio declara `verify: e2e-ambiente` y no se
 * repite sobre un commit con el mismo código (R-E2N-002, R-E2N-003; C1–C11).
 *
 * El siguiente paso del ticket se prueba en un repositorio git temporal; el de la jornada, sobre
 * el registro temporal de `helpers/ola.ts`.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import {
  calcularOlaDeJornada,
  computeNextStep,
  readJourneys,
  renderNextStep,
  siguientePasoDeJornada,
} from "../packages/engine/src/index.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";
import { crearEntornoOla, crearJornada, enJornada, ticketEn, type EntornoOla } from "./helpers/ola.js";

const ID = "FEATURE-E2E-PROPIO-20261109";
const CON_E2E = [
  "- [ ] C1: Algo que se prueba con un comando",
  "      <!-- verify: manual -->",
  "- [ ] C2: El recorrido completo funciona en el ambiente",
  "      <!-- verify: e2e-ambiente -->",
].join("\n");
const SIN_E2E = [
  "- [ ] C1: Algo que se prueba con un comando",
  "      <!-- verify: manual -->",
].join("\n");

// --- siguiente paso del ticket, sobre un repositorio git -------------------------------------

let root: string;
const git = (...args: string[]): string => {
  const r = spawnSync(
    "git",
    ["-c", "user.email=t@t.t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...args],
    { cwd: root, encoding: "utf8" },
  );
  return (r.stdout ?? "").trim();
};
const confirmar = (mensaje: string): string => {
  git("add", "-A");
  git("commit", "-q", "-m", mensaje);
  return git("rev-parse", "HEAD");
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-e2e-ticket-"));
  git("init", "-q");
  mkdirSync(join(root, "src"));
  mkdirSync(join(root, "tickets"));
  mkdirSync(join(root, ".valmen"));
  writeFileSync(join(root, "src", "a.ts"), "export const a = 1;\n");
  writeFileSync(join(root, "tickets", "t.md"), "uno\n");
  writeFileSync(join(root, ".valmen", "e.json"), "{}\n");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function siguiente(
  estado: string,
  criterios: string,
  evidencia: { kind: string; reference: string | null } | null = null,
): string[] {
  const extra =
    estado === "qa_approved" ? { qaStatus: "approved", pruebas: "Resultado del PO: aprobado." } : {};
  let texto = renderFixtureTicket({ id: ID, workflowStatus: estado, criterios, ...extra });
  if (evidencia !== null) {
    const entrada = [
      {
        id: "EVIDENCE-001",
        date: "2026-11-09",
        kind: evidencia.kind,
        description: "Recorrido de punta a punta",
        reference: evidencia.reference,
        point_id: null,
      },
    ];
    texto = texto.replace(
      "## Evidencia\n\n```json\n[]\n```",
      `## Evidencia\n\n\`\`\`json\n${JSON.stringify(entrada)}\n\`\`\``,
    );
  }
  const paso = computeNextStep({ root, ticketsDir: "tickets" }, parseTicket(texto), []);
  return [...renderNextStep(paso)];
}
const pideE2E = (lineas: string[]): boolean => lineas.join("\n").includes("--kind x-e2e");

describe("siguiente paso del ticket: E2E propio", () => {
  it("C1: en awaiting_user_tests pide su E2E con --kind x-e2e sin cambiar el alto", () => {
    confirmar("base");
    const lineas = siguiente("awaiting_user_tests", CON_E2E);
    expect(pideE2E(lineas)).toBe(true);
    expect(lineas.join("\n")).toContain("las pruebas y el QA son de una persona");
    expect(pideE2E(siguiente("in_qa", CON_E2E))).toBe(true);
  });

  it("C2: nombra por su etiqueta Cn el criterio que declara e2e-ambiente", () => {
    confirmar("base");
    const texto = siguiente("awaiting_user_tests", CON_E2E).join("\n");
    expect(texto).toMatch(/C2 declara `verify: e2e-ambiente`/);
    expect(texto).not.toMatch(/C1 declara/);
  });

  it("C3: en qa_approved el E2E propio va antes de preparar_cierre", () => {
    confirmar("base");
    const texto = siguiente("qa_approved", CON_E2E).join("\n");
    expect(texto.indexOf("--kind x-e2e")).toBeGreaterThan(-1);
    expect(texto.indexOf("--kind x-e2e")).toBeLessThan(texto.indexOf("preparar_cierre"));
    expect(texto).toContain("con el E2E anexado");
  });

  it("C4: sin criterio e2e-ambiente el paso es el de siempre", () => {
    confirmar("base");
    for (const estado of ["awaiting_user_tests", "in_qa", "qa_approved"]) {
      const texto = siguiente(estado, SIN_E2E).join("\n");
      expect(texto).not.toContain("x-e2e");
      expect(texto).not.toContain("con el E2E anexado");
    }
    expect(siguiente("awaiting_user_tests", SIN_E2E).join("\n")).toContain(
      "Entrégale a la persona un resumen",
    );
    expect(siguiente("qa_approved", SIN_E2E).join("\n")).toContain(
      "Registra el intento de cierre (`preparar_cierre`) y el consumo de IA",
    );
  });

  it("C5: una x-e2e con commit:<HEAD> sobre un árbol sin cambios de código no se pide otra vez", () => {
    const sha = confirmar("base");
    expect(pideE2E(siguiente("awaiting_user_tests", CON_E2E, { kind: "x-e2e", reference: `commit:${sha}` }))).toBe(false);
  });

  it("C6: commits posteriores solo de tickets/ y .valmen/ no invalidan la x-e2e", () => {
    const sha = confirmar("base");
    writeFileSync(join(root, "tickets", "t.md"), "dos\n");
    writeFileSync(join(root, ".valmen", "e.json"), '{"a":1}\n');
    confirmar("registro");
    writeFileSync(join(root, "tickets", "nuevo.md"), "sin versionar\n");
    expect(pideE2E(siguiente("qa_approved", CON_E2E, { kind: "x-e2e", reference: `commit:${sha}` }))).toBe(false);
  });

  it("C7: una x-e2e sobre un commit con código distinto se pide otra vez", () => {
    const sha = confirmar("base");
    writeFileSync(join(root, "src", "a.ts"), "export const a = 2;\n");
    confirmar("cambio de código");
    expect(pideE2E(siguiente("awaiting_user_tests", CON_E2E, { kind: "x-e2e", reference: `commit:${sha}` }))).toBe(true);
    // Un archivo nuevo de código sin versionar también cuenta como código distinto.
    const otro = confirmar("nada");
    writeFileSync(join(root, "src", "b.ts"), "export const b = 1;\n");
    expect(pideE2E(siguiente("awaiting_user_tests", CON_E2E, { kind: "x-e2e", reference: `commit:${otro}` }))).toBe(true);
  });

  it("C8: una x-e2e cuya referencia no es commit:<sha> no cuenta como vigente", () => {
    confirmar("base");
    for (const reference of [null, "log:/tmp/e2e.txt", `commit:${"f".repeat(40)}`, "commit:zzz"]) {
      expect(pideE2E(siguiente("awaiting_user_tests", CON_E2E, { kind: "x-e2e", reference }))).toBe(true);
    }
  });
});

// --- siguiente paso de la jornada -------------------------------------------------------------

describe("siguiente paso de la jornada: E2E propio", () => {
  const TICKET = "FEATURE-JOURNEY-PROPIO-20261109";
  let entorno: EntornoOla;
  beforeEach(() => {
    entorno = crearEntornoOla();
  });
  afterEach(() => entorno.limpiar());

  function armar(criterios: string, conEvidencia = false): void {
    ticketEn(entorno.root, TICKET, "awaiting_user_tests");
    const ruta = join(entorno.root, "tickets", "2026", TICKET, "ticket.md");
    let texto = readFileSync(ruta, "utf8");
    texto = texto.replace(
      /(## Criterios de aceptación\n\n)[\s\S]*?(\n\n## )/,
      (_m, a: string, b: string) => `${a}${criterios}${b}`,
    );
    if (conEvidencia) {
      const entrada = [
        {
          id: "EVIDENCE-001",
          date: "2026-11-09",
          kind: "x-e2e",
          description: "Recorrido",
          reference: `commit:${"b".repeat(40)}`,
          point_id: null,
        },
      ];
      texto = texto.replace(
        "## Evidencia\n\n```json\n[]\n```",
        `## Evidencia\n\n\`\`\`json\n${JSON.stringify(entrada)}\n\`\`\``,
      );
    }
    writeFileSync(ruta, texto, "utf8");
    crearJornada(entorno, [enJornada(TICKET, 1)]);
  }
  function pasos() {
    const project = entorno.project();
    const ola = calcularOlaDeJornada({ project, journeyId: "dia", worktrees: [], ahora: () => new Date("2026-11-09T13:00:00.000Z") });
    const journey = readJourneys(project).find((j) => j.journeyId === "dia");
    if (journey === undefined) throw new Error("sin jornada");
    return siguientePasoDeJornada({ project, journey, ola }).pasos;
  }

  it("C9: un ticket entregado que declara e2e-ambiente y no tiene evidencia vigente pide su E2E", () => {
    armar(CON_E2E);
    const paso = pasos().find((p) => p.tipo === "e2e-ticket");
    expect(paso?.tickets).toEqual([TICKET]);
    expect(paso?.texto).toContain("--kind x-e2e");
    expect(paso?.texto).toContain("C2");
    // Con evidencia vigente (sin repositorio git cualquier x-e2e cuenta) no lo pide.
    entorno.limpiar();
    entorno = crearEntornoOla();
    armar(CON_E2E, true);
    expect(pasos().some((p) => p.tipo === "e2e-ticket")).toBe(false);
  });

  it("C10: un ticket entregado sin e2e-ambiente no genera paso e2e-ticket", () => {
    armar(SIN_E2E);
    expect(pasos().some((p) => p.tipo === "e2e-ticket")).toBe(false);
  });

  it("C11: con un e2e-ticket pendiente y la ola agotada no se pide el reporte", () => {
    armar(CON_E2E);
    const tipos = pasos().map((p) => p.tipo);
    expect(tipos).toContain("e2e-ticket");
    expect(tipos).not.toContain("reporte");
  });
});
