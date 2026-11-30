/**
 * El registro append-only de las aprobaciones del agente (FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129).
 *
 * Un caso por regla del ticket (C1 a C10). Los dos escritores —`aprobarPorAutorizacion` y
 * `registrarDecisionDelRevisor`— se prueban con el registro real; lo único armado a mano es lo que
 * el revisor decidió, porque la red no entra en juego aquí.
 */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import {
  SECCION_DE_APROBACIONES,
  anexarEntradaDeAprobacion,
  appendEvent,
  appendEventoConAprobacion,
  appendReceipt,
  aprobacionDePlanVigente,
  aprobarPorAutorizacion,
  buildGateState,
  crearAutorizacionDeAprobacion,
  findTicket,
  hashDelPlan,
  proposicionesEnDuda,
  registrarAprobacionDePlan,
  registrarDecisionDelRevisor,
  renderEntradaDeAprobacion,
  transition,
  type RegistryPaths,
  type ResultadoDeRevision,
} from "../packages/engine/src/index.js";
import { registrarFase } from "../packages/engine/src/journey-phases.js";
import {
  DEFAULT_POLICY,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
  buildReceipt,
  decide,
  hashState,
} from "../packages/gate/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const AHORA = new Date("2026-10-07T08:00:00.000Z");
const ID = "BUGFIX-POS-REGISTRO-APRO-20261007";
const ID_REV = "FEATURE-ENGINE-REGISTRO-REVISOR-20261007";
const REVISOR = "openai/gpt-5.6-luna-pro";
const PLAN = [
  "- Pasos ordenados:",
  "  1. Cambiar en `BackEnd/pos/filters.py` el `lookup_expr` de `number` de `exact` a `icontains`.",
  "- Rollback: revertir el cambio de una línea.",
].join("\n");

let root: string;
const paths = (): RegistryPaths => ({ root, ticketsDir: "tickets" });
const rutaDe = (id: string): string => join(root, "tickets", "2026", id, "ticket.md");
const texto = (id: string = ID): string => readFileSync(rutaDe(id), "utf8");
const doc = (id: string = ID) => parseTicket(texto(id));
const eventos = (accion: string, id: string = ID) =>
  (doc(id).blocks.Eventos ?? []).filter((e) => e["action"] === accion);
/** Las líneas de la sección de aprobaciones del agente, o `[]` si el ticket no la tiene. */
function seccion(id: string = ID): string[] {
  const t = texto(id);
  const i = t.indexOf(`### ${SECCION_DE_APROBACIONES}`);
  if (i < 0) return [];
  const fin = t.indexOf("\n## ", i);
  return t.slice(i, fin < 0 ? undefined : fin).split("\n");
}

const PROPOSICIONES: Proposition[] = [
  { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
];

/** Un recibo `approve` cuyo hash de estado es el del ticket de ahora, como el de la compuerta real. */
function guardarVigente(gate: string, intento = 1, id: string = ID): GateReceipt {
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: 0.99 },
  ];
  const r = buildReceipt({
    id: `GR-20261007-${id}-${gate}-${intento}`,
    gate,
    propositions: PROPOSICIONES,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id, revision: String(intento) },
    decision: decide(PROPOSICIONES, respuestas, DEFAULT_POLICY),
    state: buildGateState(texto(id)),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: `2026-10-07T0${intento}:00:00.000Z`,
  });
  appendReceipt(paths(), id, r);
  return r;
}

const autorizar = (extra: Partial<Parameters<typeof crearAutorizacionDeAprobacion>[0]> = {}) =>
  crearAutorizacionDeAprobacion({
    root,
    actor: "Juan Andrade",
    quote: "Autorizo aprobar solos los planes de bajo riesgo de pos",
    types: ["BUGFIX"],
    modules: ["pos"],
    maxRisk: "normal",
    dailyQuota: 5,
    validDays: 30,
    source: "cli",
    ahora: AHORA,
    env: {},
    ...extra,
  });

const aprobar = (etapa = "plan", id: string = ID) =>
  aprobarPorAutorizacion({ paths: paths(), ticketId: id, etapa, ahora: AHORA, env: {} });

function planificado(): void {
  writeFixtureTicket(root, {
    id: ID,
    workflowStatus: "planned",
    type: "BUGFIX",
    module: "POS",
    plan: PLAN,
    aprobacionRegistrada: false,
  });
}

// ── El revisor: un recibo en review con dos proposiciones en banda media ──────

function proposicion(id: string, valor: number, enBanda: boolean, motivo: string) {
  return {
    id,
    kind: "noul",
    weight: 1,
    value: valor,
    label: "p",
    inBand: enBanda,
    effect: { outcome: enBanda ? "review" : "approve" },
    reason: motivo,
    verdict: true,
  } as unknown as GateReceipt["propositions"][number];
}

function reciboEnReview(id: string = ID_REV): GateReceipt {
  return {
    kind: "gate-receipt",
    receiptVersion: 1,
    schemaVersion: "2",
    id: `GR-2026-10-07-${id}-plan-1`,
    gate: "plan",
    gateHash: "sha256:test",
    subject: { type: "ticket", id, revision: "1" },
    outcome: "review",
    reason: "motivo de prueba",
    actor: "model",
    decidedAt: "2026-10-07T12:00:00.000Z",
    stateHash: hashState(buildGateState(texto(id))),
    policy: { approveAt: 0.9, blockAt: 0.1 },
    mechanicalChecks: [],
    modelAnswers: [],
    propositions: [
      proposicion("causa_especifica", 0.97, false, "nombra la causa"),
      proposicion("riesgos_cubren_impactos", 0.55, true, "no menciona el rollback"),
      proposicion("plan_nombra_archivos", 0.62, true, "nombra dos de tres"),
    ],
    model: null,
    usage: null,
    latencyMs: null,
    escalatedTo: "human",
    humanDecision: null,
  };
}

const EN_DUDA = ["riesgos_cubren_impactos", "plan_nombra_archivos"];

function resultadoDelRevisor(decision: "approve" | "reject"): ResultadoDeRevision {
  return {
    ticketId: ID_REV,
    etapa: "plan",
    reciboId: `GR-2026-10-07-${ID_REV}-plan-1`,
    decision,
    reason: decision === "approve" ? "El plan respalda cada proposición." : "Falta el rollback.",
    porProposicion: EN_DUDA.map((id) => ({
      id,
      respaldada: decision === "approve",
      motivo: "ok",
    })),
    revisor: {
      provider: "openrouter",
      model: REVISOR,
      resolvedVersion: "openai/gpt-5.6-luna-pro-20261001",
      effort: "high",
    },
    productores: [],
    proposiciones: [],
    usage: { inputTokens: 900, outputTokens: 80, costUsd: 0.0012 },
    latencyMs: 5,
  };
}

function planificadoRevisor(): void {
  writeFixtureTicket(root, {
    id: ID_REV,
    workflowStatus: "planned",
    type: "FEATURE",
    module: "ENGINE",
  });
}

function conRevisor(): void {
  planificadoRevisor();
  appendReceipt(paths(), ID_REV, reciboEnReview());
  registrarFase(root, {
    ticketId: ID_REV,
    fase: "plan",
    ejecutor: "claude",
    modelo: "claude-opus-5-5",
    esfuerzo: "high",
    origenDelModelo: "rol agent-plan (preset)",
    duracionMs: 1000,
    resultado: "ok",
  });
  autorizar({
    types: ["FEATURE"],
    modules: ["engine"],
    mode: "reviewer",
    quote: "Autorizo que un revisor decida los review de engine",
  });
}

const registrarRevisor = (resultado: ResultadoDeRevision) =>
  registrarDecisionDelRevisor({
    paths: paths(),
    ticketId: ID_REV,
    resultado,
    ahora: AHORA,
    env: {},
  });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-registro-apro-"));
  mkdirSync(join(root, ".valmen"), { recursive: true });
  writeFileSync(join(root, ".valmen", "config.yaml"), "name: Demo\n", "utf8");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("C1. la aprobación por autorización con compuerta APPROVE deja su entrada", () => {
  it("crea la sección con «compuerta APPROVE, sin proposiciones en duda»", () => {
    planificado();
    guardarVigente("plan");
    autorizar();
    expect(seccion()).toEqual([]);
    expect(aprobar().registrada).toBe(true);
    const lineas = seccion();
    expect(lineas[0]).toBe(`### ${SECCION_DE_APROBACIONES}`);
    expect(lineas.join("\n")).toContain("compuerta APPROVE, sin proposiciones en duda");
  });
});

describe("C2. la entrada lleva todos sus campos", () => {
  it("fecha, compuerta, etapa, recibo, veredicto, quién, motivo y autorización", () => {
    planificado();
    const r = guardarVigente("plan");
    const a = autorizar();
    aprobar();
    const entrada = seccion().join("\n");
    expect(entrada).toContain("2026-10-07");
    expect(entrada).toMatch(/compuerta plan/);
    expect(entrada).toMatch(/etapa plan/);
    expect(entrada).toContain(r.id);
    expect(entrada).toMatch(/veredicto approve/);
    expect(entrada).toContain(`autorización ${a.id}`);
    expect(entrada).toMatch(/motivo: compuerta APPROVE/);
    expect(entrada).toMatch(new RegExp(`autorización: ${a.id}`));
  });

  it("la fecha usa coma decimal en los puntajes y la renderización es pura", () => {
    const entrada = {
      fecha: "2026-10-07",
      etapa: "plan",
      recibo: "GR-1",
      veredicto: "review",
      proposiciones: [{ id: "riesgos", valor: 0.55 }],
      quien: "revisor x",
      motivo: "ok",
      autorizacion: "APA-1",
    };
    expect(renderEntradaDeAprobacion(entrada)).toContain("riesgos (0,55)");
    expect(renderEntradaDeAprobacion(entrada)).toBe(renderEntradaDeAprobacion(entrada));
  });

  it("proposicionesEnDuda devuelve solo las de banda media, con su valor", () => {
    planificadoRevisor();
    expect(proposicionesEnDuda(reciboEnReview())).toEqual([
      { id: "riesgos_cubren_impactos", valor: 0.55 },
      { id: "plan_nombra_archivos", valor: 0.62 },
    ]);
  });
});

describe("C3. la aprobación del revisor escribe lo que estaba en duda", () => {
  it("la proposición con su puntaje, el motivo del revisor y su modelo", () => {
    conRevisor();
    expect(registrarRevisor(resultadoDelRevisor("approve")).decision).toBe("approve");
    const entrada = seccion(ID_REV).join("\n");
    expect(entrada).toContain("riesgos_cubren_impactos (0,55)");
    expect(entrada).toContain("plan_nombra_archivos (0,62)");
    expect(entrada).toContain("El plan respalda cada proposición.");
    expect(entrada).toContain(REVISOR);
    expect(entrada).toContain("veredicto review");
    expect(entrada).not.toContain("sin proposiciones en duda");
  });
});

describe("C4. la sección queda dentro de Evidencia y el ticket sigue válido", () => {
  it("entre el bloque de evidencia y la sección Retests, y parseTicket la lee", () => {
    planificado();
    guardarVigente("plan");
    autorizar();
    aprobar();
    const t = texto();
    const i = t.indexOf(`### ${SECCION_DE_APROBACIONES}`);
    expect(i).toBeGreaterThan(t.indexOf("## Evidencia"));
    expect(i).toBeLessThan(t.indexOf("## Retests"));
    expect(i).toBeGreaterThan(t.indexOf("```", t.indexOf("## Evidencia") + 12));
    expect(doc().sections.Evidencia).toContain(SECCION_DE_APROBACIONES);
    expect(doc().blocks.Evidencia).toEqual([]);
    // El registro sigue aceptando mutaciones.
    appendEvent(paths(), ID, "nota", "sigue válido");
    transition({ paths: paths(), ticketId: ID, entity: "ticket", to: "approved", now: () => AHORA });
    expect(doc().fields.workflow_status).toBe("approved");
  });

  it("anexarEntradaDeAprobacion es pura y crea la sección una sola vez", () => {
    planificado();
    const base = texto();
    const e = {
      fecha: "2026-10-07",
      etapa: "plan",
      recibo: "GR-1",
      veredicto: "approve",
      proposiciones: [],
      quien: "autorización APA-1",
      motivo: "compuerta APPROVE, sin proposiciones en duda",
      autorizacion: "APA-1",
    };
    const uno = anexarEntradaDeAprobacion(base, e);
    expect(anexarEntradaDeAprobacion(base, e)).toBe(uno);
    const dos = anexarEntradaDeAprobacion(uno, { ...e, recibo: "GR-2" });
    expect(dos.split(`### ${SECCION_DE_APROBACIONES}`)).toHaveLength(2);
  });
});

describe("C5. una segunda aprobación se añade al final sin tocar lo anterior", () => {
  it("las líneas previas de la sección quedan idénticas", () => {
    planificado();
    guardarVigente("plan", 1);
    autorizar();
    aprobar();
    const antes = seccion().join("\n").trimEnd().split("\n");
    // El plan cambia y la compuerta se vuelve a pasar: es otra aprobación.
    writeFileSync(
      rutaDe(ID),
      texto().replace("revertir el cambio de una línea.", "revertir el cambio de una línea y avisar."),
      "utf8",
    );
    guardarVigente("plan", 2);
    expect(aprobar().registrada).toBe(true);
    const despues = seccion();
    expect(despues.length).toBeGreaterThan(antes.length);
    expect(despues.slice(0, antes.length)).toEqual(antes);
    expect(despues.join("\n")).toContain("GR-20261007-BUGFIX-POS-REGISTRO-APRO-20261007-plan-2");
  });
});

describe("C6. la entrada y el evento son una sola mutación", () => {
  it("con el registro sano quedan los dos, con el mismo recibo", () => {
    planificado();
    const r = guardarVigente("plan");
    autorizar();
    aprobar();
    expect(eventos("plan-approved")).toHaveLength(1);
    expect(seccion().join("\n")).toContain(r.id);
  });

  it("si la mutación falla no queda ni el evento ni la entrada", () => {
    planificado();
    const antes = texto();
    // Un segundo ticket roto: `finalizeMutation` valida el registro entero antes de escribir.
    const roto = join(root, "tickets", "2026", "BUGFIX-ROTO-20261007");
    mkdirSync(roto, { recursive: true });
    writeFileSync(join(roto, "ticket.md"), "esto no es un ticket\n", "utf8");
    expect(() =>
      appendEventoConAprobacion(paths(), ID, "plan-approved", "{}", {
        etapa: "plan",
        recibo: "GR-1",
        veredicto: "approve",
        proposiciones: [],
        quien: "autorización APA-1",
        motivo: "compuerta APPROVE, sin proposiciones en duda",
        autorizacion: "APA-1",
      }),
    ).toThrow();
    expect(texto()).toBe(antes);
  });
});

describe("C7. la sección no cambia lo que se hashea", () => {
  it("ni el hash del plan, ni el del estado de la compuerta, ni la aprobación vigente", () => {
    planificado();
    guardarVigente("plan");
    autorizar();
    aprobar();
    const conSeccion = texto();
    const sinSeccion = conSeccion.replace(/\n### Aprobaciones del agente[\s\S]*?(?=\n## Retests)/, "\n");
    expect(sinSeccion).not.toBe(conSeccion);
    expect(hashDelPlan(parseTicket(conSeccion))).toBe(hashDelPlan(parseTicket(sinSeccion)));
    expect(hashState(buildGateState(conSeccion))).toBe(hashState(buildGateState(sinSeccion)));
    expect(aprobacionDePlanVigente(parseTicket(conSeccion)).estado).toBe("vigente");
  });
});

describe("C8. repetir con la aprobación vigente no duplica la entrada", () => {
  it("la segunda llamada no escribe nada", () => {
    planificado();
    guardarVigente("plan");
    autorizar();
    aprobar();
    const antes = texto();
    expect(aprobar().registrada).toBe(false);
    expect(texto()).toBe(antes);
    expect(seccion().filter((l) => l.startsWith("- "))).toHaveLength(1);
  });
});

describe("C9. un rechazo o una barrera que falla no dejan entrada", () => {
  it("un reject del revisor no escribe sección ni evento de aprobación", () => {
    conRevisor();
    expect(registrarRevisor(resultadoDelRevisor("reject")).decision).toBe("reject");
    expect(seccion(ID_REV)).toEqual([]);
    expect(eventos("plan-approved", ID_REV)).toHaveLength(0);
  });

  it("una barrera que falla (sin autorización que cubra) no escribe nada", () => {
    planificado();
    guardarVigente("plan");
    const antes = texto();
    expect(() => aprobar()).toThrow();
    expect(texto()).toBe(antes);
  });

  it("una barrera del revisor que falla (sin productor registrado) no escribe nada", () => {
    planificadoRevisor();
    appendReceipt(paths(), ID_REV, reciboEnReview());
    autorizar({ types: ["FEATURE"], modules: ["engine"], mode: "reviewer" });
    const antes = texto(ID_REV);
    expect(() => registrarRevisor(resultadoDelRevisor("approve"))).toThrow();
    expect(texto(ID_REV)).toBe(antes);
  });
});

describe("C10. la aprobación de una persona no escribe la sección", () => {
  it("registrarAprobacionDePlan deja el evento y ninguna entrada", () => {
    planificado();
    registrarAprobacionDePlan({
      paths: paths(),
      ticketId: ID,
      actor: "Juan Andrade",
      source: "cli",
      quote: "Apruebo el plan",
      env: {},
    });
    expect(eventos("plan-approved")).toHaveLength(1);
    expect(seccion()).toEqual([]);
    expect(texto()).not.toContain(SECCION_DE_APROBACIONES);
  });
});
