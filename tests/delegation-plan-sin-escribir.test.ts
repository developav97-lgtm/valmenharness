/**
 * Un plan sin escribir no es una parada (BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215).
 *
 * En la llamada que aprueba el análisis la compuerta plan se sigue pidiendo; si no deja recibo
 * (la revisión previa rechazó el plan: sin escribir o con criterios sin anotar), la llamada
 * termina con un `note` y «escribir o corregir el plan», sin `stop` (E-001, DEL-20261215-001).
 * Con el ticket ya en `planned` al empezar, la misma falla anota `stop`.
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
  type RegistryPaths,
  appendReceipt,
  delegationEvents,
  currentReceipts,
  grantDelegation,
  readReceipts,
  resolveDelegation,
} from "../packages/engine/src/index.js";
import { materializeFeature } from "../packages/engine/src/materialize.js";
import { buildGateState } from "../packages/engine/src/state.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const FEATURE = join(".valmen", "features", "kardex");
const A = "FEATURE-INVENTARIO-MODELO-20260924";
const PALABRAS = "Corre la feature completa y decide tú según tu recomendación";
const RUTA = (): string => join(lab, "tickets", "2026", A, "ticket.md");
const texto = (): string => readFileSync(RUTA(), "utf8");

function escribirA(estado: string): void {
  writeFileSync(
    RUTA(),
    renderFixtureTicket({
      id: A,
      workflowStatus: estado,
      type: "FEATURE",
      module: "INVENTARIO",
      plan: [
        "- Gate de plan y aprobación: pendiente",
        "- Pasos ordenados:",
        "  1. Cambiar `BackEnd/pos/filters.py`.",
        "- Rollback: revertir.",
      ].join("\n"),
    }),
    "utf8",
  );
}

function recibo(gate: string, valor: number): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  return buildReceipt({
    id: `GR-20261210-${A}-${gate}-${readReceipts(PATHS(), A).length + 1}`,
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

/** Las compuertas que `advance` corrió, en orden. */
let corridas: string[];
/** Las compuertas que no dejan recibo, como la revisión previa que rechaza el plan. */
let sinRecibo: Set<string>;

function deps(valores: Record<string, number>): DelegationDeps {
  return {
    runGate: async (gate, ticket) => {
      corridas.push(gate);
      if (sinRecibo.has(gate)) {
        return { stdout: "", stderr: "revisión previa rechazada: criterios sin anotar", exitCode: 1 };
      }
      appendReceipt(PATHS(), ticket, recibo(gate, valores[gate] ?? 0.99));
      return { stdout: "", stderr: "", exitCode: 0 };
    },
    decide: recordHumanDecision,
    ...REAL_GIT,
  };
}

async function avanzar(valores: Record<string, number>) {
  const d = resolveDelegation(lab, undefined);
  return advanceDelegated(PATHS(), d, A, {}, deps(valores));
}

const recibosDe = (gate: string): GateReceipt[] =>
  currentReceipts(readReceipts(PATHS(), A)).filter((r) => r.gate === gate);
const estado = (): string => parseTicket(texto()).fields.workflow_status;

beforeEach(() => {
  corridas = [];
  sinRecibo = new Set();
  lab = mkdtempSync(join(tmpdir(), "valmen-plan-sin-escribir-"));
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
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

const eventos = () => delegationEvents(lab, resolveDelegation(lab, undefined).id);

describe("el plan sin escribir o con criterios sin anotar", () => {
  it("C1: caso DEL-20261215-001, no corre la compuerta plan hasta corregir: note, sin stop", async () => {
    escribirA("analyzed");
    sinRecibo.add("plan");
    const r = await avanzar({});
    expect(r.exitCode).toBe(0);
    expect(corridas).toEqual(["analysis", "plan"]);
    expect(recibosDe("plan")).toHaveLength(0);
    expect(estado()).toBe("planned");
    expect(eventos().filter((e) => e.kind === "stop")).toHaveLength(0);
    expect(eventos().some((e) => e.kind === "note")).toBe(true);
  });

  it("C2: sin stop y la salida pide escribir o corregir el plan", async () => {
    escribirA("analyzed");
    sinRecibo.add("plan");
    const r = await avanzar({});
    expect(r.stdout).toContain("escribir o corregir el plan");
    expect(r.stdout).toContain("criterios sin anotar");
    expect(eventos().filter((e) => e.kind === "stop")).toHaveLength(0);
  });
});

describe("lo que no cambia", () => {
  it("C3: stop real si la falla llega con el ticket ya en planned", async () => {
    escribirA("planned");
    sinRecibo.add("plan");
    const r = await avanzar({});
    expect(r.exitCode).toBe(3);
    expect(eventos().filter((e) => e.kind === "stop")).toHaveLength(1);
    expect(estado()).toBe("planned");
  });

  it("C4: stop real ante un BLOCK del plan escrito, aun recién aprobado el análisis", async () => {
    escribirA("analyzed");
    const r = await avanzar({ plan: 0.05 });
    expect(r.exitCode).toBe(3);
    expect(eventos().filter((e) => e.kind === "stop")).toHaveLength(1);
    expect(estado()).toBe("planned");
  });

  it("C4b: con el plan escrito y la compuerta aprobada llega a in_progress (plan escrito)", async () => {
    escribirA("analyzed");
    const r = await avanzar({});
    expect(r.exitCode).toBe(0);
    expect(estado()).toBe("in_progress");
  });
});
