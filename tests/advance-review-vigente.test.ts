/**
 * Un REVIEW vigente no se vuelve a correr (BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210).
 *
 * `delegation advance` volvía a correr una compuerta que ya había dado REVIEW sobre el estado
 * actual del ticket: el recibo nuevo salía con el mismo `stateHash`, la regla lo leía como
 * «REVIEW repetido», frenaba y el `stop` terminaba la delegación. Un REVIEW del estado vigente
 * se decide con la regla, sin correr la compuerta; uno de un estado anterior se vuelve a correr.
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

function deps(valores: Record<string, number>): DelegationDeps {
  return {
    runGate: async (gate, ticket) => {
      corridas.push(gate);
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
  lab = mkdtempSync(join(tmpdir(), "valmen-review-vigente-"));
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

describe("un REVIEW del estado vigente se decide sin volver a correr la compuerta", () => {
  it("C1: el REVIEW de analysis se aprueba por la regla y la compuerta no corre otra vez", async () => {
    escribirA("analyzed");
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    const r = await avanzar({});
    expect(r.stderr).not.toContain("REVIEW repetido");
    expect(corridas).not.toContain("analysis");
    const analisis = recibosDe("analysis");
    expect(analisis).toHaveLength(1);
    expect(analisis[0]?.humanDecision?.decision).toBe("approve");
  });

  it("C2: el REVIEW de plan se aprueba y el ticket llega a in_progress", async () => {
    escribirA("planned");
    appendReceipt(PATHS(), A, recibo("plan", 0.72));
    const r = await avanzar({});
    expect(r.exitCode).toBe(0);
    expect(corridas).toEqual([]);
    expect(recibosDe("plan")).toHaveLength(1);
    expect(estado()).toBe("in_progress");
  });
});

describe("lo que no cambia", () => {
  it("C3: un REVIEW de un estado anterior del ticket se vuelve a correr una vez", async () => {
    escribirA("analyzed");
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    writeFileSync(
      RUTA(),
      texto().replace("## Diagnóstico\n", "## Diagnóstico\n\n- Causa nueva tras el REVIEW.\n"),
      "utf8",
    );
    const r = await avanzar({});
    expect(r.exitCode).toBe(0);
    expect(corridas.filter((g) => g === "analysis")).toHaveLength(1);
    expect(recibosDe("analysis")).toHaveLength(2);
  });

  it("C4: con dos REVIEW previos sobre el mismo estado se detiene sin decidir", async () => {
    escribirA("analyzed");
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    appendReceipt(PATHS(), A, recibo("analysis", 0.72));
    const r = await avanzar({});
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("REVIEW repetido");
    expect(corridas).toEqual([]);
    expect(readReceipts(PATHS(), A).every((x) => x.humanDecision === null)).toBe(true);
  });
});
