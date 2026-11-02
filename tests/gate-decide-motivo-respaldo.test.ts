/**
 * `gate-decide` pide motivo solo para las proposiciones que causaron el REVIEW.
 *
 * En IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101 (recibo `plan-1`), el REVIEW lo
 * causaron criterio_05 y criterio_09; criterio_02, 04, 07, 11 y 12 seguían `inBand` pero su banda
 * la había resuelto un chequeo de código (notas del recibo). Aun así `gate-decide` exigió nombrarlas
 * y el mensaje mostró `criterio_02=0.8599999999999999`, el valor crudo en vez de la etiqueta.
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_POLICY,
  buildReceipt,
  decide,
  proposicionesSinMotivo,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
} from "../packages/gate/src/index.js";
import { appendReceipt, type RegistryPaths } from "../packages/engine/src/index.js";
import { EXIT_INVARIANT } from "../packages/core/src/index.js";
import { runGateDecide } from "../packages/cli/src/main.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "BUGFIX-GATE-MOTIVO-RESPALDO-20261101";
const ID = `GR-20261101-${TICKET}-plan-1`;

const PROPOSICIONES: Proposition[] = [
  { id: "criterio_02", kind: "noul", instructions: "cubre el criterio 2" },
  { id: "criterio_05", kind: "noul", instructions: "cubre el criterio 5" },
];

/** criterio_02 en banda pero respaldada por código; criterio_05 en banda sin respaldo. */
function recibo(): GateReceipt {
  const answers: PropositionAnswer[] = [
    { id: "criterio_02", kind: "noul", value: 0.8599999999999999 },
    { id: "criterio_05", kind: "noul", value: 0.7549999999999999 },
  ];
  return buildReceipt({
    id: ID,
    gate: "plan",
    propositions: PROPOSICIONES,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: TICKET, revision: "1" },
    decision: decide(PROPOSICIONES, answers, DEFAULT_POLICY, undefined, undefined, [
      { propositionId: "criterio_02", checkId: "paso_y_prueba_C2" },
    ]),
    state: { ticket: TICKET },
    answers,
    mechanicalChecks: [],
    model: null,
    usage: { inputTokens: 100, outputTokens: 20, costUsd: 0.00042 },
    latencyMs: 500,
    decidedAt: "2026-11-01T10:00:00Z",
  });
}

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-gate-motivo-respaldo-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  writeFixtureTicket(lab, { id: TICKET, workflowStatus: "planned", module: "GATE" });
  appendReceipt(PATHS(), TICKET, recibo());
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

const aprobar = (reason: string) =>
  runGateDecide(PATHS(), {
    id: TICKET,
    receipt: ID,
    decision: "approve",
    actor: "Juan Andrade",
    reason,
  });

describe("gate-decide y la banda resuelta por código", () => {
  it("el recibo queda en REVIEW solo por criterio_05", () => {
    const r = recibo();
    expect(r.outcome).toBe("review");
    expect(r.reason).toContain("criterio_05");
    expect(r.reason).not.toContain("criterio_02");
  });

  it("no exige motivo para la proposición cuya banda resolvió un chequeo de código", () => {
    expect(
      proposicionesSinMotivo(recibo(), "criterio_05 tiene su prueba en el plan"),
    ).toEqual([]);
    const r = aprobar("criterio_05 tiene su prueba en el plan");
    expect(r.exitCode, r.stderr).toBe(0);
  });

  it("regresión: sigue exigiendo la proposición que causó el REVIEW, con su etiqueta", () => {
    const r = aprobar("revisado");
    expect(r.exitCode).toBe(EXIT_INVARIANT);
    expect(r.stderr).toContain("criterio_05=0.75");
    expect(r.stderr).not.toContain("0.7549999999999999");
    expect(r.stderr).not.toContain("criterio_02");
  });
});
