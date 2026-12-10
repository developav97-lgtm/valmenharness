/**
 * La aprobación de un REVIEW sin `--reason` en la corrida delegada
 * (FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129).
 *
 * `delegation advance` y `avanzar_ticket_delegado` usan la regla `decidirAprobacionDeReview`:
 * si dice «aprueba el agente» deciden el recibo y dejan el evento y la entrada de
 * `### Aprobaciones del agente`; si frena o es de una persona, se detienen sin decidir nada.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type DelegationDeps,
  REAL_GIT,
  advanceDelegated,
} from "../packages/cli/src/delegation.js";
import { resolverCompuerta } from "../packages/cli/src/ceremony.js";
import { parseTicket } from "../packages/core/src/index.js";
import {
  DEFAULT_POLICY,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
  buildReceipt,
  decide,
} from "../packages/gate/src/index.js";
import {
  POLITICA_POR_DEFECTO_ID,
  type RegistryPaths,
  appendReceipt,
  crearAutorizacionDeAprobacion,
  decisionesPorRatificar,
  finishDelegation,
  grantDelegation,
  readReceipts,
  resolveDelegation,
  revocarAutorizacionDeAprobacion,
} from "../packages/engine/src/index.js";
import { materializeFeature } from "../packages/engine/src/materialize.js";
import { buildGateState } from "../packages/engine/src/state.js";
import { callTool, type ToolContext } from "../packages/mcp/src/tools.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const FEATURE = join(".valmen", "features", "kardex");
const A = "FEATURE-INVENTARIO-MODELO-20260924";
const PALABRAS = "Corre la feature completa y decide tú según tu recomendación";
const RUTA = (): string => join(lab, "tickets", "2026", A, "ticket.md");
const texto = (): string => readFileSync(RUTA(), "utf8");

function escribirA(estado: string, opciones: { tipo?: string; supuestos?: string } = {}): void {
  let base = renderFixtureTicket({
    id: A,
    workflowStatus: estado,
    type: opciones.tipo ?? "FEATURE",
    module: "INVENTARIO",
    plan: [
      "- Gate de plan y aprobación: pendiente",
      "- Pasos ordenados:",
      "  1. Cambiar `BackEnd/pos/filters.py`.",
      "- Rollback: revertir.",
    ].join("\n"),
  });
  if (opciones.supuestos !== undefined) {
    base = base.replace(
      "## Descripción funcional",
      `### Supuestos y decisiones pendientes\n\n${opciones.supuestos}\n\n## Descripción funcional`,
    );
  }
  writeFileSync(RUTA(), base, "utf8");
}

function recibo(gate: string, valor: number): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  return buildReceipt({
    id: `GR-20261129-${A}-${gate}-${readReceipts(PATHS(), A).length + 1}`,
    gate,
    propositions: proposiciones,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: A, revision: "1" },
    decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
    state: buildGateState(texto()),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: new Date().toISOString(),
  });
}

function deps(valores: Record<string, number>): DelegationDeps {
  return {
    runGate: async (gate, ticket) => {
      appendReceipt(PATHS(), ticket, recibo(gate, valores[gate] ?? 0.99));
      return { stdout: "", stderr: "", exitCode: 0 };
    },
    decide: recordHumanDecision,
    ...REAL_GIT,
  };
}

async function avanzar(valores: Record<string, number>, reason?: string) {
  const d = resolveDelegation(lab, undefined);
  return advanceDelegated(PATHS(), d, A, { reason }, deps(valores));
}

const eventos = (accion: string): number =>
  (texto().match(new RegExp(`"action": "${accion}"`, "g")) ?? []).length;
const sinDecidir = (): boolean => readReceipts(PATHS(), A).every((r) => r.humanDecision === null);

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-autoaprobar-"));
  mkdirSync(join(lab, FEATURE, "spec", "inventario"), { recursive: true });
  writeFileSync(
    join(lab, FEATURE, "feature.md"),
    "---\nschema_version: 2\nid: kardex\ntitle: Kardex de inventario\nstate: decomposed\ncreated: 2026-09-24\nupdated: 2026-09-24\n---\n\n# Kardex de inventario\n",
    "utf8",
  );
  writeFileSync(
    join(lab, FEATURE, "spec", "inventario", "spec.md"),
    "### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento\n\nEl kardex lista entradas y salidas.\n",
    "utf8",
  );
  writeFileSync(
    join(lab, FEATURE, "tickets.yaml"),
    [
      "feature: kardex",
      "sprints:",
      "  - id: S1",
      "    goal: Modelo",
      "    tickets:",
      `      - id: ${A}`,
      "        title: Modelo de datos",
      "        depends_on: []",
      "coverage:",
      "  - requirement: R-INV-001",
      "    covered_by:",
      `      - ${A}`,
      "gaps: []",
      "",
    ].join("\n"),
    "utf8",
  );
  materializeFeature(PATHS(), "kardex");
  grantDelegation({ paths: PATHS(), feature: "kardex", quote: PALABRAS, actor: "Juan" });
  escribirA("intake");
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("la corrida aprueba un REVIEW sin --reason cuando la regla lo permite", () => {
  it("aprueba el review del analisis", async () => {
    const r = await avanzar({ analysis: 0.72 });
    expect(r.exitCode).toBe(0);
    const decidido = readReceipts(PATHS(), A).find((x) => x.gate === "analysis" && x.humanDecision !== null);
    expect(decidido?.humanDecision?.decision).toBe("approve");
    expect(eventos("review-approved")).toBe(1);
  });

  it("aprueba el review del plan", async () => {
    const r = await avanzar({ plan: 0.72 });
    expect(r.exitCode).toBe(0);
    const decidido = readReceipts(PATHS(), A).find((x) => x.gate === "plan" && x.humanDecision !== null);
    expect(decidido?.humanDecision?.decision).toBe("approve");
    expect(texto()).toContain("compuerta plan");
  });

  it("motivo legible en el recibo", async () => {
    await avanzar({ analysis: 0.72 });
    const razon = readReceipts(PATHS(), A).find((x) => x.gate === "analysis" && x.humanDecision !== null)?.humanDecision?.reason;
    expect(razon).toContain("cubre_todos_los_criterios");
    expect(razon).toContain("0,72");
    expect(razon).toContain(PALABRAS);
  });

  it("entrada legible en el ticket con el recibo, lo que quedó en duda, el motivo y la politica", async () => {
    await avanzar({ analysis: 0.72 });
    const id = readReceipts(PATHS(), A).find((x) => x.gate === "analysis")?.id as string;
    const t = texto();
    expect(t).toContain("### Aprobaciones del agente");
    expect(t).toContain(`recibo ${id}`);
    expect(t).toContain("cubre_todos_los_criterios (0,72)");
    expect(t).toMatch(/- motivo: .*0,72/);
    expect(t).toContain(`autorización: ${POLITICA_POR_DEFECTO_ID}`);
  });

  it("sin duplicar el evento ni la entrada al repetir", async () => {
    // El plan queda bajo el piso: la corrida se detiene tras aprobar el análisis.
    const primera = await avanzar({ analysis: 0.72, plan: 0.45 });
    expect(primera.exitCode).toBe(3);
    await avanzar({ analysis: 0.72, plan: 0.45 });
    expect(eventos("review-approved")).toBe(1);
    expect(texto().match(/· compuerta analysis ·/g)).toHaveLength(1);
  });

  it("ratificar: decisionesPorRatificar lista el REVIEW aprobado por la regla", async () => {
    await avanzar({ analysis: 0.72 });
    const pendientes = decisionesPorRatificar(parseTicket(texto()));
    const p = pendientes.find((x) => x.resumen.includes("aprobó el REVIEW"));
    expect(p?.tipo).toBe("aprobacion");
    expect(p?.resumen).toContain("análisis");
  });
});

describe("la corrida se detiene sin decidir el recibo", () => {
  it("proposicion bajo el piso de 0,5", async () => {
    const r = await avanzar({ analysis: 0.45 });
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("--reason");
    expect(r.stderr).toContain("0.45");
    expect(sinDecidir()).toBe(true);
    expect(eventos("review-approved")).toBe(0);
  });

  it("supuesto pendiente citando su pregunta", async () => {
    escribirA("intake", { supuestos: "- S-1: ¿qué columna se agrega a la tabla de órdenes?" });
    const r = await avanzar({ analysis: 0.72 });
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("¿qué columna se agrega a la tabla de órdenes?");
    expect(sinDecidir()).toBe(true);
  });

  it("review repetido sobre el mismo estado", async () => {
    // Dos REVIEW previos: uno solo del estado vigente se decide sin volver a correr la
    // compuerta (BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210, plan paso 3).
    escribirA("analyzed");
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    const r = await avanzar({ analysis: 0.72 });
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("REVIEW repetido");
    expect(sinDecidir()).toBe(true);
  });

  it("un ticket SECURITY es de una persona", async () => {
    escribirA("analyzed", { tipo: "SECURITY" });
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    const mensaje = await resolverCompuerta(
      PATHS(),
      A,
      "analysis",
      undefined,
      deps({ analysis: 0.72 }),
      {
        via: "delegación",
        actor: "Claude Code",
        canal: "delegation",
        descripcion: "por delegación",
        frase: PALABRAS,
        anotar: () => undefined,
        reglaDeReview: true,
      },
    );
    expect(mensaje).toContain("SECURITY");
    expect(sinDecidir()).toBe(true);
  });

  it("con la politica revocada", async () => {
    revocarAutorizacionDeAprobacion({
      root: lab,
      id: POLITICA_POR_DEFECTO_ID,
      actor: "Juan",
      reason: "prueba",
      source: "cli",
      env: {},
    });
    const r = await avanzar({ analysis: 0.72 });
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("revocada");
    expect(sinDecidir()).toBe(true);
  });
});

// Enmienda E-002 (revisión final, POINT-004 a POINT-006): `--reason` no salta el freno de la regla ni
// lo que es de una persona; la regla exige una delegación viva y todo REVIEW aprobado deja su entrada.
describe("E-002: --reason no salta la regla", () => {
  const REASON = "el criterio faltante es de otro ticket";

  it("supuesto pendiente con --reason: se detiene y no decide el recibo", async () => {
    escribirA("intake", { supuestos: "- S-1: ¿qué columna se agrega a la tabla de órdenes?" });
    const r = await avanzar({ analysis: 0.72 }, REASON);
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("¿qué columna se agrega a la tabla de órdenes?");
    expect(r.stderr).not.toContain("repetí con --reason");
    expect(sinDecidir()).toBe(true);
    expect(eventos("review-approved")).toBe(0);
  });

  it("proposición bajo 0,5 con --reason: se detiene y no decide el recibo", async () => {
    const r = await avanzar({ analysis: 0.45 }, REASON);
    expect(r.exitCode).toBe(3);
    expect(r.stderr).not.toContain("repetí con --reason");
    expect(sinDecidir()).toBe(true);
    expect(eventos("review-approved")).toBe(0);
  });

  it("SECURITY con --reason: es de una persona y no decide el recibo", async () => {
    escribirA("analyzed", { tipo: "SECURITY" });
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    const mensaje = await resolverCompuerta(
      PATHS(),
      A,
      "analysis",
      REASON,
      deps({ analysis: 0.72 }),
      {
        via: "delegación",
        actor: "Claude Code",
        canal: "delegation",
        descripcion: "por delegación",
        frase: PALABRAS,
        anotar: () => undefined,
        reglaDeReview: true,
      },
    );
    expect(mensaje).toContain("SECURITY");
    expect(mensaje).not.toContain("repetí con --reason");
    expect(sinDecidir()).toBe(true);
  });

  it("delegación terminada sin --reason: la regla no aprueba y se detiene", async () => {
    const d = resolveDelegation(lab, undefined);
    finishDelegation(PATHS(), d);
    const r = await advanceDelegated(PATHS(), d, A, {}, deps({ analysis: 0.72 }));
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("delegación");
    expect(sinDecidir()).toBe(true);
    expect(eventos("review-approved")).toBe(0);
  });

  it("delegación terminada con --reason: tampoco aprueba", async () => {
    const d = resolveDelegation(lab, undefined);
    finishDelegation(PATHS(), d);
    const r = await advanceDelegated(PATHS(), d, A, { reason: REASON }, deps({ analysis: 0.72 }));
    expect(r.exitCode).toBe(3);
    expect(sinDecidir()).toBe(true);
  });

  it("entrada escrita con --reason: el REVIEW que la regla aprueba deja su entrada con el motivo", async () => {
    const r = await avanzar({ analysis: 0.72 }, REASON);
    expect(r.exitCode).toBe(0);
    expect(eventos("review-approved")).toBe(1);
    const t = texto();
    expect(t).toContain("### Aprobaciones del agente");
    expect(t).toContain("cubre_todos_los_criterios (0,72)");
    expect(t).toContain(REASON);
    const razon = readReceipts(PATHS(), A).find((x) => x.gate === "analysis" && x.humanDecision !== null)
      ?.humanDecision?.reason;
    expect(razon).toContain(REASON);
  });

  it("autorización distinta de la política por defecto: la entrada nombra la que lo cubre", async () => {
    revocarAutorizacionDeAprobacion({
      root: lab,
      id: POLITICA_POR_DEFECTO_ID,
      actor: "Juan",
      reason: "prueba",
      source: "cli",
      env: {},
    });
    const propia = crearAutorizacionDeAprobacion({
      root: lab,
      actor: "Juan",
      quote: "autorizo los FEATURE de inventario",
      types: ["FEATURE"],
      modules: ["inventario"],
      maxRisk: "normal",
      impacts: [],
      stages: ["analysis", "plan"],
      dailyQuota: 5,
      validDays: 30,
      source: "cli",
      env: {},
    });
    const r = await avanzar({ analysis: 0.72 });
    expect(r.exitCode).toBe(0);
    const t = texto();
    expect(t).toContain(`autorización: ${propia.id}`);
    expect(t).not.toContain(`autorización: ${POLITICA_POR_DEFECTO_ID}`);
    const razon = readReceipts(PATHS(), A).find((x) => x.gate === "analysis" && x.humanDecision !== null)
      ?.humanDecision?.reason;
    expect(razon).toContain(propia.id);
    expect(razon).not.toContain(POLITICA_POR_DEFECTO_ID);
  });
});

describe("las herramientas y las skills", () => {
  it("herramienta MCP avanzar_ticket_delegado sin motivo aprueba el REVIEW igual que el CLI", async () => {
    const jev: NonNullable<ToolContext["jev"]> = async (options) => ({
      answers: (options.propositions ?? []).map((p) =>
        p.id === "clasificacion"
          ? { id: p.id, kind: "choice" as const, choice: Object.keys((p as { criteria?: object }).criteria ?? { completa: "" })[0] as string, confidence: 0.9, rationale: "falso" }
          : { id: p.id, kind: "noul" as const, value: 0.72, rationale: "x".repeat(400) },
      ),
      model: { provider: "falso", model: "para-pruebas", resolvedVersion: "falso/para-pruebas@0" },
      usage: { inputTokens: 0, outputTokens: 0, costUsd: 0 },
      latencyMs: 1,
    });
    const r = await callTool({ paths: PATHS(), jev }, "avanzar_ticket_delegado", { id: A });
    // El evaluador falso solo sabe responder las proposiciones del análisis: la corrida puede
    // detenerse en el plan, pero el REVIEW del análisis ya quedó aprobado por la regla.
    expect(r.text).not.toContain("--reason");
    expect(eventos("review-approved")).toBeGreaterThanOrEqual(1);
    expect(readReceipts(PATHS(), A).some((x) => x.gate === "analysis" && x.humanDecision?.decision === "approve")).toBe(true);
  });

  it("skills: corrida-delegada y corrida-orquestada describen la aprobación sin --reason", () => {
    for (const nombre of ["corrida-delegada", "corrida-orquestada"]) {
      for (const base of ["skills", join(".valmen", "skills")]) {
        const skill = readFileSync(join(process.cwd(), base, nombre, "SKILL.md"), "utf8");
        expect(skill.toLowerCase()).toContain("sin `--reason`");
        expect(skill).toContain("aprueba un REVIEW");
      }
    }
  });
});
