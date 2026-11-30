/**
 * El siguiente paso de `valmen resume` ante un REVIEW que la regla de aprobación decide
 * (FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import {
  DEFAULT_POLICY,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
  buildReceipt,
  decide,
} from "../packages/gate/src/index.js";
import { computeNextStep, renderNextStep } from "../packages/engine/src/next-step.js";
import { appendReceipt, currentReceipts, readReceipts } from "../packages/engine/src/receipts.js";
import { buildGateState } from "../packages/engine/src/state.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-CLI-PASO-REVIEW-20261129";
let root: string;
const paths = () => ({ root, ticketsDir: "tickets" });
const ruta = (): string => join(root, "tickets", "2026", ID, "ticket.md");

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-paso-review-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function reciboReview(valor: number): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  const r = buildReceipt({
    id: `GR-20261129-${ID}-analysis-1`,
    gate: "analysis",
    propositions: proposiciones,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ID, revision: "1" },
    decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
    state: buildGateState(readFileSync(ruta(), "utf8")),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: "2026-11-29T14:00:00.000Z",
  });
  appendReceipt(paths(), ID, r);
  return r;
}

function enDelegacion(terminadaAntes = false): void {
  const dir = join(root, ".valmen", "delegations");
  mkdirSync(dir, { recursive: true });
  if (terminadaAntes) {
    // Una delegación anterior que ya terminó y cubría el mismo ticket: no es a la que se apunta.
    const vieja = {
      kind: "grant",
      id: "DEL-20261128-001",
      at: "2026-11-28T10:00:00.000Z",
      actor: "PO",
      quote: "ejecuta el ticket",
      scope: { feature: null, tickets: [ID] },
    };
    const fin = { kind: "finish", at: "2026-11-28T18:00:00.000Z" };
    writeFileSync(
      join(dir, "DEL-20261128-001.jsonl"),
      `${JSON.stringify(vieja)}\n${JSON.stringify(fin)}\n`,
      "utf8",
    );
  }
  const grant = {
    kind: "grant",
    id: "DEL-20261129-001",
    at: "2026-11-29T10:00:00.000Z",
    actor: "PO",
    quote: "ejecuta el ticket",
    scope: { feature: null, tickets: [ID] },
  };
  writeFileSync(join(dir, "DEL-20261129-001.jsonl"), `${JSON.stringify(grant)}\n`, "utf8");
}

function paso(valor: number, supuestos?: string, delegado = true, terminadaAntes = false): string {
  if (delegado) enDelegacion(terminadaAntes);
  writeFixtureTicket(root, { id: ID, workflowStatus: "analyzed", type: "FEATURE", module: "CLI" });
  if (supuestos !== undefined) {
    writeFileSync(
      ruta(),
      readFileSync(ruta(), "utf8").replace(
        "## Descripción funcional",
        `### Supuestos y decisiones pendientes\n\n${supuestos}\n\n## Descripción funcional`,
      ),
      "utf8",
    );
  }
  const r = reciboReview(valor);
  expect(r.outcome).toBe("review");
  const p = computeNextStep(paths(), parseTicket(readFileSync(ruta(), "utf8")), currentReceipts(readReceipts(paths(), ID)));
  return renderNextStep(p).join("\n");
}

describe("el siguiente paso con un REVIEW", () => {
  it("paso aprueba: nombra valmen delegation advance sin --reason cuando la regla aprueba", () => {
    const t = paso(0.72);
    expect(t).toContain(`valmen delegation advance --id ${ID}`);
    expect(t).toContain("sin `--reason`");
  });

  it("paso con --delegation: nombra la delegación viva que cubre el ticket (E-002)", () => {
    const t = paso(0.72, undefined, true, true);
    expect(t).toContain(`valmen delegation advance --id ${ID} --delegation DEL-20261129-001`);
    expect(t).not.toContain("DEL-20261128-001");
  });

  it("paso aprueba: sin delegación vigente sigue nombrando al revisor, no delegation advance", () => {
    const t = paso(0.72, undefined, false);
    expect(t).not.toContain("delegation advance");
    expect(t).toContain(`valmen review-agent --id ${ID}`);
  });

  it("paso frena: es un alto con los motivos de la regla", () => {
    const t = paso(0.72, "- S-1: ¿qué columna se agrega a la tabla de órdenes?");
    expect(t).toContain("el supuesto S-1 sigue sin resolver");
    expect(t).not.toContain("delegation advance");
  });
});
