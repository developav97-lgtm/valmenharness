/**
 * `aprobarPlanesElegiblesDeJornada` aprueba el plan donde vive el ticket: en su worktree si existe
 * (IMPROVEMENT-ENGINE-INTEGRACION-WORKTREE-REGISTRO-20261210, H3).
 *
 * Todo corre en repositorios git temporales.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import {
  DEFAULT_POLICY,
  buildReceipt,
  decide,
  type Proposition,
  type PropositionAnswer,
} from "../packages/gate/src/index.js";
import {
  appendReceipt,
  aprobarPlanesElegiblesDeJornada,
  crearAutorizacionDeAprobacion,
  crearWorktree,
  createJourney,
  defaultPaths,
  nombresDeWorktree,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import { buildGateState } from "../packages/engine/src/state.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";
import {
  type Laboratorio,
  PROYECTO,
  TICKET_A,
  TICKET_B,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

const AHORA = new Date("2026-10-06T08:00:00.000Z");
const JOR = "JOR-20261006";
const TICKET_S = "SECURITY-WT-TRES-20261008";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  lab = undefined;
});

/** Un ticket `planned` con su recibo de plan en approve, escrito bajo `raiz`. */
function plan(raiz: string, id: string, tipo = "FEATURE"): void {
  writeFixtureTicket(raiz, { id, workflowStatus: "planned", type: tipo, module: "WT" });
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: 0.99 },
  ];
  appendReceipt(
    defaultPaths(raiz),
    id,
    buildReceipt({
      id: `GR-20261006-${id}-plan-1`,
      gate: "plan",
      propositions: proposiciones,
      policy: DEFAULT_POLICY,
      subject: { type: "ticket", id, revision: "1" },
      decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
      state: buildGateState(
        readFileSync(join(raiz, "tickets", id.slice(-8, -4), id, "ticket.md"), "utf8"),
      ),
      answers: respuestas,
      mechanicalChecks: [],
      model: null,
      usage: null,
      latencyMs: 1,
      decidedAt: AHORA.toISOString(),
    }),
  );
}

const estadoEn = (raiz: string, id: string): string =>
  parseTicket(
    readFileSync(join(raiz, "tickets", id.slice(-8, -4), id, "ticket.md"), "utf8"),
  ).fields.workflow_status;

/** Laboratorio con la autorización y la jornada ya registradas en el principal y commiteadas. */
function preparar(ids: string[]): {
  l: Laboratorio;
  correr: () => ReturnType<typeof aprobarPlanesElegiblesDeJornada>;
} {
  const l = crearLaboratorio();
  lab = l;
  for (const id of ids.filter((i) => i === TICKET_S)) {
    writeFixtureTicket(l.root, {
      id,
      workflowStatus: "approved",
      type: "SECURITY",
      module: "WT",
    });
  }
  crearAutorizacionDeAprobacion({
    root: l.root,
    actor: "Juan Andrade",
    quote: "Autorizo aprobar solos los planes de bajo riesgo de wt",
    types: ["FEATURE", "BUGFIX"],
    modules: ["wt"],
    maxRisk: "normal",
    dailyQuota: 10,
    validDays: 30,
    source: "cli",
    ahora: AHORA,
    env: {},
  });
  const proyecto = () => resolveAuthorizedProject({ projectId: PROYECTO, home: l.home });
  createJourney(proyecto(), {
    revisionId: "wt-01",
    journeyId: JOR,
    occurredAt: AHORA.toISOString(),
    tickets: ids.map((id, i) => ({
      ticketId: id,
      order: i + 1,
      priority: i + 1,
      dependsOn: [],
      start: { condition: "dependencies" as const },
      authorizationIds: ["codex"],
    })),
  });
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "autorización y jornada");
  return {
    l,
    correr: () =>
      aprobarPlanesElegiblesDeJornada({
        project: proyecto(),
        journeyId: JOR,
        ahora: AHORA,
        env: {},
      }),
  };
}

describe("aprobar planes elegibles con worktrees", () => {
  it("C6: aprueba un plan en planned que solo existe en el worktree de su ticket", () => {
    const { l, correr } = preparar([TICKET_A]);
    crearWorktree({
      paths: defaultPaths(l.root),
      ticketId: TICKET_A,
      home: l.home,
      proceso: procesoSimulado().ejecutor,
    });
    const wt = join(l.root, nombresDeWorktree(TICKET_A).carpeta);
    plan(wt, TICKET_A);
    expect(estadoEn(l.root, TICKET_A)).toBe("approved"); // el principal no tiene el plan en planned

    const r = correr();
    expect(r.aprobados.map((a) => a.ticket)).toEqual([TICKET_A]);
    expect(estadoEn(wt, TICKET_A)).toBe("approved");
  });

  it("C7: sin worktree aprueba en el principal y deja pendiente el no elegible", () => {
    const { l, correr } = preparar([TICKET_B, TICKET_S]);
    plan(l.root, TICKET_B);
    plan(l.root, TICKET_S, "SECURITY");
    const r = correr();
    expect(r.aprobados.map((a) => a.ticket)).toEqual([TICKET_B]);
    expect(r.pendientes.map((p) => p.ticket)).toEqual([TICKET_S]);
    expect(estadoEn(l.root, TICKET_B)).toBe("approved");
    expect(estadoEn(l.root, TICKET_S)).toBe("planned");
  });
});
