/**
 * R-CMP-003: `gate-decide --decision approve` sobre un REVIEW exige que `--reason` nombre cada
 * proposición que quedó en banda o sin aprobar.
 *
 * El defecto: un motivo genérico («revisado por el orquestador») aprobaba un REVIEW sin decir por
 * qué se aceptaba cada proposición dudosa. La regla vive en una función pura de `@valmen/gate`
 * (`proposicionesSinMotivo`) y la aplica `recordHumanDecision` solo si el llamador la pide, así que
 * Mission Control, el celular y la ceremonia siguen aceptando un motivo libre.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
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
import {
  appendReceipt,
  currentReceipts,
  readReceipts,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { EXIT_INVARIANT, parseTicket } from "../packages/core/src/index.js";
import { USAGE, runGateDecide } from "../packages/cli/src/main.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET_A = "BUGFIX-GATE-MOTIVO-REVIEW-20261101";
const TICKET_B = "BUGFIX-GATE-MOTIVO-BLOCK-20261101";
const ID_A = `GR-20261101-${TICKET_A}-plan-1`;
const ID_B = `GR-20261101-${TICKET_B}-plan-1`;
const MOTIVO_GENERICO = "revisado por el orquestador";

const PROPOSICIONES: Proposition[] = [
  { id: "criterio_04", kind: "noul", instructions: "cubre el criterio 4", weight: 1 },
  {
    id: "corresponde_a_la_investigacion",
    kind: "noul",
    instructions: "corresponde a la investigación",
    weight: 1,
  },
  { id: "alcance", kind: "noul", instructions: "el alcance es el pedido", weight: 1 },
  {
    id: "contexto",
    kind: "noul",
    instructions: "describe el contexto",
    weight: 1,
    verdict: false,
  },
];

function respuestas(criterio04: number): PropositionAnswer[] {
  return [
    { id: "criterio_04", kind: "noul", value: criterio04 },
    { id: "corresponde_a_la_investigacion", kind: "noul", value: 0.62 },
    { id: "alcance", kind: "noul", value: 0.95 },
    { id: "contexto", kind: "noul", value: 0.5 },
  ];
}

let lab: string;

const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-gate-motivo-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

function recibo(id: string, ticket: string, criterio04: number): GateReceipt {
  const answers = respuestas(criterio04);
  return buildReceipt({
    id,
    gate: "plan",
    propositions: PROPOSICIONES,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ticket, revision: "1" },
    decision: decide(PROPOSICIONES, answers, DEFAULT_POLICY),
    state: { ticket },
    answers,
    mechanicalChecks: [],
    model: null,
    usage: { inputTokens: 100, outputTokens: 20, costUsd: 0.00042 },
    latencyMs: 500,
    decidedAt: "2026-11-01T10:00:00Z",
  });
}

/** Ticket A con el recibo de `plan` en REVIEW; devuelve el recibo. */
function laboratorioReview(): GateReceipt {
  writeFixtureTicket(lab, { id: TICKET_A, workflowStatus: "planned", module: "GATE" });
  const r = recibo(ID_A, TICKET_A, 0.85);
  appendReceipt(PATHS(), TICKET_A, r);
  return r;
}

/** Ticket B con el recibo de `plan` en block. */
function laboratorioBlock(): void {
  writeFixtureTicket(lab, { id: TICKET_B, workflowStatus: "planned", module: "GATE" });
  appendReceipt(PATHS(), TICKET_B, recibo(ID_B, TICKET_B, 0.05));
}

function aprobar(reason: string | undefined) {
  return runGateDecide(PATHS(), {
    id: TICKET_A,
    receipt: ID_A,
    decision: "approve",
    actor: "Juan Andrade",
    ...(reason === undefined ? {} : { reason }),
  });
}

/** Las acciones del bloque `Eventos` del ticket. */
function accionesDe(ticket: string): unknown[] {
  const texto = readFileSync(join(lab, "tickets", "2026", ticket, "ticket.md"), "utf8");
  const eventos = (parseTicket(texto).blocks.Eventos ?? []) as Record<string, unknown>[];
  return eventos.map((evento) => evento["action"]);
}

describe("R-CMP-003: gate-decide exige un motivo por proposición en banda", () => {
  it("C1: un motivo genérico sobre un REVIEW con proposiciones en banda sale con EXIT_INVARIANT", () => {
    laboratorioReview();
    expect(aprobar(MOTIVO_GENERICO).exitCode).toBe(EXIT_INVARIANT);
  });

  it("C2: el error nombra criterio_04", () => {
    laboratorioReview();
    expect(aprobar(MOTIVO_GENERICO).stderr).toContain("criterio_04");
  });

  it("C3: el error nombra corresponde_a_la_investigacion", () => {
    laboratorioReview();
    expect(aprobar(MOTIVO_GENERICO).stderr).toContain("corresponde_a_la_investigacion");
  });

  it("C4: tras la negativa, el recibo vigente sigue sin decisión humana", () => {
    laboratorioReview();
    aprobar(MOTIVO_GENERICO);
    const vigente = currentReceipts(readReceipts(PATHS(), TICKET_A))[0];
    expect(vigente?.humanDecision).toBeNull();
  });

  it("C5: tras la negativa, el ticket no tiene ningún evento gate-approved", () => {
    laboratorioReview();
    aprobar(MOTIVO_GENERICO);
    expect(accionesDe(TICKET_A)).not.toContain("gate-approved");
  });

  it("C6: un motivo que nombra las dos proposiciones en banda sale con código 0", () => {
    laboratorioReview();
    const motivo =
      "criterio_04: el paso lo cubre en la prueba C4; corresponde_a_la_investigacion: coincide con el diagnóstico";
    expect(aprobar(motivo).exitCode).toBe(0);
  });

  it("C7: tras C6, el recibo vigente lleva la aprobación con el motivo tal como se pasó", () => {
    laboratorioReview();
    const motivo =
      "criterio_04: el paso lo cubre en la prueba C4; corresponde_a_la_investigacion: coincide con el diagnóstico";
    aprobar(motivo);
    const vigente = currentReceipts(readReceipts(PATHS(), TICKET_A))[0];
    expect(vigente?.humanDecision?.decision).toBe("approve");
    expect(vigente?.humanDecision?.reason).toBe(motivo);
  });

  it("C8: un motivo que nombra solo criterio_04 se niega con EXIT_INVARIANT", () => {
    laboratorioReview();
    expect(aprobar("criterio_04: el paso cubre el caso").exitCode).toBe(EXIT_INVARIANT);
  });

  it("C17: el error del motivo de C8 nombra corresponde_a_la_investigacion", () => {
    laboratorioReview();
    expect(aprobar("criterio_04: el paso cubre el caso").stderr).toContain(
      "corresponde_a_la_investigacion",
    );
  });

  it("C9: criterio_041 en el motivo no da por nombrada a criterio_04", () => {
    const r = laboratorioReview();
    const sin = proposicionesSinMotivo(r, "criterio_041 corresponde_a_la_investigacion");
    expect(sin.map((p) => p.id)).toContain("criterio_04");
  });

  it("C10: la proposición descriptiva contexto no se exige aunque quede en banda", () => {
    const r = laboratorioReview();
    expect(proposicionesSinMotivo(r, "criterio_04 corresponde_a_la_investigacion")).toEqual(
      [],
    );
  });

  it("C11: recordHumanDecision sin la opción acepta el motivo genérico", () => {
    laboratorioReview();
    const r = recordHumanDecision(PATHS(), TICKET_A, ID_A, {
      decision: "approve",
      actor: "Juan Andrade",
      reason: MOTIVO_GENERICO,
    });
    expect(r.ok).toBe(true);
  });

  it("C12: aprobar un recibo block sin --reason sigue pidiendo la frase literal", () => {
    laboratorioBlock();
    const r = runGateDecide(PATHS(), {
      id: TICKET_B,
      receipt: ID_B,
      decision: "approve",
      actor: "Juan Andrade",
    });
    expect(r.exitCode).toBe(EXIT_INVARIANT);
    expect(r.stderr).toContain("exige la frase literal");
  });

  it("C13: rechazar un REVIEW con un motivo genérico sale con código 0", () => {
    laboratorioReview();
    const r = runGateDecide(PATHS(), {
      id: TICKET_A,
      receipt: ID_A,
      decision: "reject",
      actor: "Juan Andrade",
      reason: MOTIVO_GENERICO,
    });
    expect(r.exitCode).toBe(0);
    const vigente = currentReceipts(readReceipts(PATHS(), TICKET_A))[0];
    expect(vigente?.humanDecision?.decision).toBe("reject");
  });

  it("C14: USAGE dice, en la línea de --reason de gate-decide, que se nombra cada proposición en banda", () => {
    const desdeGateDecide = USAGE.slice(USAGE.indexOf("gate-decide --id"));
    const linea = desdeGateDecide.split("\n").find((l) => l.includes("--reason"));
    expect(linea).toContain("nombra cada proposición en banda");
  });
});
