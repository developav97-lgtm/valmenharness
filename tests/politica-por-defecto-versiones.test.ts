/**
 * La política por defecto versionada: cubre todos los tipos salvo SECURITY sin invalidar lo que
 * ya aprobó la versión del 2026-10-13 (IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101).
 *
 * R-POL-001: DOCS y CLAUDIO entran a la política; SECURITY sigue siendo de una persona.
 * R-POL-002: la versión anterior conserva su hash y lo que aprobó sigue valiendo.
 * R-POL-003: revocar `POLITICA-POR-DEFECTO` apaga todas las versiones.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_POLICY,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
  buildReceipt,
  decide,
} from "../packages/gate/src/index.js";
import {
  POLITICA_POR_DEFECTO,
  POLITICA_POR_DEFECTO_ID,
  appendReceipt,
  aprobacionDePlanVigente,
  aprobarPorAutorizacion,
  buildGateState,
  crearAutorizacionDeAprobacion,
  elegibilidadDeAprobacion,
  findTicket,
  listarAprobacionesAutomaticas,
  motivoDeAprobacionPorAutorizacionInvalida,
  revocarAutorizacionDeAprobacion,
  transition,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { parseTicket } from "../packages/core/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const AHORA = new Date("2026-11-02T15:00:00.000Z");
/** Un instante en el que todavía rige la versión del 2026-10-13. */
const ANTES = new Date("2026-10-20T15:00:00.000Z");
const HASH_20261013 = "sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a";
const HASH_20261101 = "sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9";
const SUFIJO = "POS-POLITICA-VERSIONES-20261101";

let root: string;
const paths = (): RegistryPaths => ({ root, ticketsDir: "tickets" });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-politica-versiones-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const PLAN = [
  "- Pasos ordenados:",
  "  1. Cambiar en `BackEnd/pos/filters.py` el `lookup_expr` de `number` de `exact` a `icontains`.",
  "  2. Añadir en `BackEnd/pos/tests/test_filters.py` una prueba de búsqueda parcial.",
  "- Rollback: revertir el cambio de una línea.",
].join("\n");

function planificado(tipo = "BUGFIX"): string {
  const id = `${tipo}-${SUFIJO}`;
  writeFixtureTicket(root, {
    id,
    workflowStatus: "planned",
    type: tipo,
    module: "POS",
    plan: PLAN,
    aprobacionRegistrada: false,
  });
  return id;
}

const PROPOSICIONES: Proposition[] = [
  { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
];

function recibo(id: string, valor: number, decididoEn: string): GateReceipt {
  const texto = readFileSync(join(root, "tickets", "2026", id, "ticket.md"), "utf8");
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  const r = buildReceipt({
    id: `GR-${decididoEn.slice(0, 10).replaceAll("-", "")}-${id}-plan-1`,
    gate: "plan",
    propositions: PROPOSICIONES,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id, revision: "1" },
    decision: decide(PROPOSICIONES, respuestas, DEFAULT_POLICY),
    state: buildGateState(texto),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: decididoEn,
  });
  appendReceipt(paths(), id, r);
  return r;
}

const elegibilidad = (id: string, ahora = AHORA) =>
  elegibilidadDeAprobacion({ paths: paths(), ticketId: id, etapa: "plan", ahora });

/** Un plan aprobado por la política cuando regía la versión del 2026-10-13. */
function aprobadoPorLaVersionAnterior(): string {
  const id = planificado();
  recibo(id, 0.99, "2026-10-20T14:00:00.000Z");
  aprobarPorAutorizacion({ paths: paths(), ticketId: id, etapa: "plan", ahora: ANTES, env: {} });
  transition({ paths: paths(), ticketId: id, entity: "ticket", to: "approved", now: () => ANTES });
  return id;
}

const documento = (id: string) => parseTicket(findTicket(paths(), id)!.text);

describe("la política por defecto versionada", () => {
  it("C1: un plan DOCS de riesgo normal, sin impactos y en APPROVE es elegible por la política", () => {
    const id = planificado("DOCS");
    recibo(id, 0.99, "2026-11-02T14:00:00.000Z");
    const e = elegibilidad(id);
    expect(e.elegible).toBe(true);
    expect(e.autorizacion?.id).toBe(POLITICA_POR_DEFECTO_ID);
  });

  it("C2: ese plan DOCS aprobado por la política deja el ticket en approved", () => {
    const id = planificado("DOCS");
    recibo(id, 0.99, "2026-11-02T14:00:00.000Z");
    const res = aprobarPorAutorizacion({ paths: paths(), ticketId: id, etapa: "plan", ahora: AHORA, env: {} });
    expect(res.registrada).toBe(true);
    transition({ paths: paths(), ticketId: id, entity: "ticket", to: "approved", now: () => AHORA });
    expect(documento(id).fields.workflow_status).toBe("approved");
  });

  it("C3: un plan CLAUDIO de riesgo normal, sin impactos y en APPROVE es elegible por la política", () => {
    const id = planificado("CLAUDIO");
    recibo(id, 0.99, "2026-11-02T14:00:00.000Z");
    const e = elegibilidad(id);
    expect(e.elegible).toBe(true);
    expect(e.autorizacion?.id).toBe(POLITICA_POR_DEFECTO_ID);
  });

  it("C4: un plan SECURITY en APPROVE no es elegible y el motivo dice que lo aprueba una persona", () => {
    const id = planificado("SECURITY");
    recibo(id, 0.99, "2026-11-02T14:00:00.000Z");
    const e = elegibilidad(id);
    expect(e.elegible).toBe(false);
    const detalle = e.reglas.find((r) => r.regla === "autorizacion")?.detalle ?? "";
    expect(detalle).toContain("lo aprueba una persona");
  });

  it("C6: una persona puede crear una autorización de aprobación con el tipo DOCS", () => {
    const a = crearAutorizacionDeAprobacion({
      root,
      actor: "Juan Andrade",
      quote: "autorizo los DOCS de POS",
      types: ["DOCS"],
      modules: ["pos"],
      maxRisk: "normal",
      impacts: [],
      stages: ["plan"],
      dailyQuota: 5,
      validDays: 30,
      source: "cli",
      ahora: AHORA,
      env: {},
    });
    expect(a.types).toEqual(["DOCS"]);
  });

  it("C7: la versión del 2026-10-13 conserva el hash sha256:c1bb46dd…", async () => {
    const motor = (await import("../packages/engine/src/index.js")) as Record<string, unknown>;
    const versiones = motor["VERSIONES_DE_POLITICA_POR_DEFECTO"] as { hash: string; validFrom: string }[];
    expect(versiones.map((v) => v.validFrom)).toEqual([
      "2026-10-13T00:00:00.000Z",
      "2026-11-01T00:00:00.000Z",
      "2026-11-30T00:00:00.000Z",
    ]);
    expect(versiones[0]?.hash).toBe(HASH_20261013);
  });

  it("C8: un ticket approved por la versión del 2026-10-13 pasa a in_progress tras la ampliación", () => {
    const id = aprobadoPorLaVersionAnterior();
    const aprobacion = aprobacionDePlanVigente(documento(id));
    if (aprobacion.estado !== "vigente") throw new Error("la aprobación debería estar vigente");
    expect(aprobacion.aprobacion.authorizationHash).toBe(HASH_20261013);
    expect(
      motivoDeAprobacionPorAutorizacionInvalida(root, documento(id), aprobacion.aprobacion, AHORA),
    ).toBeNull();
    transition({ paths: paths(), ticketId: id, entity: "ticket", to: "in_progress", now: () => AHORA });
    expect(documento(id).fields.workflow_status).toBe("in_progress");
  });

  it("C9: una aprobación nueva por la política cita el hash de la versión del 2026-11-01", () => {
    const id = planificado();
    recibo(id, 0.99, "2026-11-02T14:00:00.000Z");
    aprobarPorAutorizacion({ paths: paths(), ticketId: id, etapa: "plan", ahora: AHORA, env: {} });
    const aprobacion = aprobacionDePlanVigente(documento(id));
    if (aprobacion.estado !== "vigente") throw new Error("la aprobación debería estar vigente");
    expect(aprobacion.aprobacion.authorizationHash).toBe(POLITICA_POR_DEFECTO.hash);
    expect(aprobacion.aprobacion.authorizationHash).not.toBe(HASH_20261013);
    expect(POLITICA_POR_DEFECTO.validFrom).toBe("2026-11-01T00:00:00.000Z");
  });

  it("C10: la lista de aprobaciones automáticas muestra la de la versión anterior como vigente", () => {
    const id = aprobadoPorLaVersionAnterior();
    const lista = listarAprobacionesAutomaticas(paths(), { ahora: AHORA });
    const fila = lista.aprobaciones.find((a) => a.ticket === id);
    expect(fila?.hash).toBe(HASH_20261013);
    expect(fila?.estado).toBe("vigente");
  });

  const revocar = () =>
    revocarAutorizacionDeAprobacion({
      root,
      id: POLITICA_POR_DEFECTO_ID,
      actor: "Juan Andrade",
      reason: "vuelvo a aprobar yo",
      source: "cli",
      ahora: new Date("2026-11-02T10:00:00.000Z"),
      env: {},
    });

  it("C11: con la política revocada, ni un plan BUGFIX ni uno DOCS son elegibles", () => {
    revocar();
    for (const tipo of ["BUGFIX", "DOCS"]) {
      const id = planificado(tipo);
      recibo(id, 0.99, "2026-11-02T14:00:00.000Z");
      expect(elegibilidad(id).elegible).toBe(false);
    }
  });

  it("C12: con la política revocada, una aprobación de la versión del 2026-10-13 deja de valer", () => {
    const id = aprobadoPorLaVersionAnterior();
    revocar();
    const aprobacion = aprobacionDePlanVigente(documento(id));
    if (aprobacion.estado !== "vigente") throw new Error("la aprobación debería estar registrada");
    const motivo = motivoDeAprobacionPorAutorizacionInvalida(
      root,
      documento(id),
      aprobacion.aprobacion,
      AHORA,
    );
    expect(motivo).toContain("ya no está vigente");
  });

  it("C14: las dos versiones anteriores conservan su hash y la versión nueva tiene otro", async () => {
    const motor = (await import("../packages/engine/src/index.js")) as Record<string, unknown>;
    const versiones = motor["VERSIONES_DE_POLITICA_POR_DEFECTO"] as {
      hash: string;
      validFrom: string;
      id: string;
      quote: string;
    }[];
    expect(versiones).toHaveLength(3);
    expect(versiones[0]?.hash).toBe(HASH_20261013);
    expect(versiones[1]?.hash).toBe(HASH_20261101);
    const nueva = versiones[2];
    expect(nueva?.id).toBe(POLITICA_POR_DEFECTO_ID);
    expect(nueva?.hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect([HASH_20261013, HASH_20261101]).not.toContain(nueva?.hash);
    expect(nueva?.quote).toContain("yo doy la aprobacion");
  });
});
