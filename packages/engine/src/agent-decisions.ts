/**
 * Las decisiones que toma el agente y su ratificación por una persona antes de cerrar.
 *
 * Pedido del PO del 2026-10-13: lo que el agente puede validar con la documentación del proyecto,
 * el código o su propia recomendación lo decide y sigue, en vez de detener el ticket esperando una
 * respuesta; deja escrito qué decidió, por qué y cómo se revierte. Antes de cerrar, la persona lo
 * revisa en lote y lo ratifica con sus palabras —o pide el cambio—. Lo que no se puede deshacer, o
 * lo que el agente no tiene cómo validar, se sigue preguntando antes.
 *
 * Todo vive en el bloque append-only de eventos: `agent-decision` por decisión y
 * `agent-decisions-ratified` por ratificación. Entran a la ratificación también las aprobaciones
 * de análisis y plan que respaldó la política por defecto, porque nadie las miró al darlas.
 */
import { existsSync } from "node:fs";

import { EXIT_INVARIANT, EXIT_SCHEMA, type ParsedTicket, fail } from "@valmen/core";

import { POLITICA_POR_DEFECTO_ID } from "./approval-authorization.js";
import { type RegistryPaths, findTicket } from "./discovery.js";
import { decompositionPath, readDecomposition } from "./materialize.js";
import { appendEvent, readAndValidate } from "./mutate.js";
import { QA_APPROVED_BY_RUN_ACTION } from "./qa-corrida-accion.js";
import { PLAN_AMENDED_ACTION } from "./plan-amendment.js";
import { assertSesionAtendida } from "./plan-approval.js";

export const AGENT_DECISION_ACTION = "agent-decision";
export const AGENT_DECISIONS_RATIFIED_ACTION = "agent-decisions-ratified";
/** El evento que deja la política por defecto al aprobar un REVIEW sin una persona. */
export const REVIEW_APPROVED_ACTION = "review-approved";

const ACCIONES_DE_APROBACION = new Set(["plan-approved", "analysis-approved", REVIEW_APPROVED_ACTION]);

export interface DecisionDelAgente {
  readonly pregunta: string;
  readonly eleccion: string;
  readonly alternativas: readonly string[];
  /** Por qué esa opción: la regla, el dato o la recomendación que la sostiene. */
  readonly criterio: string;
  /** De dónde sale: `ruta:línea` de la documentación o del código, o «recomendación del agente». */
  readonly fuente: string;
  /** Cómo se deshace si la persona no la ratifica. */
  readonly reversion: string;
}

export interface RegistrarDecisionRequest extends DecisionDelAgente {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly now?: () => Date;
}

/** Algo que la persona tiene que ratificar antes de cerrar. */
export interface PorRatificar {
  readonly evento: string;
  readonly tipo: "decision" | "aprobacion";
  readonly resumen: string;
  /** El motivo con que se aprobó, si el ticket lo guarda en `### Aprobaciones del agente`. */
  readonly motivo?: string;
  /** Las proposiciones que quedaron en duda, con su puntaje. */
  readonly proposiciones?: string;
}

type Evento = Record<string, unknown>;

function eventosDe(documento: ParsedTicket): Evento[] {
  return (documento.blocks.Eventos ?? []) as unknown as Evento[];
}

function detalles(evento: Evento): Record<string, unknown> {
  try {
    const d = JSON.parse(String(evento["details"] ?? "")) as unknown;
    return typeof d === "object" && d !== null ? (d as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function ubicar(paths: RegistryPaths, ticketId: string): ParsedTicket {
  const ubicado = findTicket(paths, ticketId);
  if (ubicado === undefined) fail(`No existe el ticket ${ticketId}.`, EXIT_SCHEMA);
  return readAndValidate(paths, ubicado);
}

/** Anexa una decisión del agente al ticket y devuelve su número (D-001, D-002…). */
export function registrarDecisionDelAgente(request: RegistrarDecisionRequest): { id: string } {
  const campos: [keyof DecisionDelAgente, string][] = [
    ["pregunta", request.pregunta],
    ["eleccion", request.eleccion],
    ["criterio", request.criterio],
    ["fuente", request.fuente],
    ["reversion", request.reversion],
  ];
  const vacios = campos.filter(([, valor]) => valor.trim() === "").map(([campo]) => campo);
  if (vacios.length > 0) {
    fail(
      `Una decisión del agente necesita ${vacios.join(", ")}: sin eso la persona no puede ratificarla.`,
      EXIT_SCHEMA,
    );
  }
  const documento = ubicar(request.paths, request.ticketId);
  const previas = eventosDe(documento).filter((e) => e["action"] === AGENT_DECISION_ACTION);
  const id = `D-${String(previas.length + 1).padStart(3, "0")}`;
  const decision = {
    id,
    pregunta: request.pregunta.trim(),
    eleccion: request.eleccion.trim(),
    alternativas: request.alternativas.map((a) => a.trim()).filter((a) => a !== ""),
    criterio: request.criterio.trim(),
    fuente: request.fuente.trim(),
    reversion: request.reversion.trim(),
  };
  appendEvent(
    request.paths,
    request.ticketId,
    AGENT_DECISION_ACTION,
    JSON.stringify(decision),
    request.now,
  );
  return { id };
}

/** `true` si la aprobación la respaldó la política por defecto, directa o por el revisor. */
function esDeLaPolitica(evento: Evento): boolean {
  if (!ACCIONES_DE_APROBACION.has(String(evento["action"]))) return false;
  return detalles(evento)["authorizationId"] === POLITICA_POR_DEFECTO_ID;
}

/**
 * La entrada de `### Aprobaciones del agente` cuyo recibo coincide: su motivo y las proposiciones
 * en duda. `undefined` si el ticket no la guarda.
 */
function entradaDeAprobacion(
  documento: ParsedTicket,
  recibo: string,
): { motivo: string; proposiciones: string } | undefined {
  const lineas = documento.text.split("\n");
  const i = lineas.findIndex((l) => l.startsWith("- ") && l.includes(`recibo ${recibo} ·`));
  if (i < 0) return undefined;
  let motivo = "";
  let proposiciones = "";
  for (const linea of lineas.slice(i + 1)) {
    if (!linea.startsWith("  - ")) break;
    if (linea.startsWith("  - motivo: ")) motivo = linea.slice("  - motivo: ".length).trim();
    if (linea.startsWith("  - en duda: ")) proposiciones = linea.slice("  - en duda: ".length).trim();
  }
  return { motivo, proposiciones };
}

/** `true` si la aprobación la hizo una delegación (una corrida), no una persona. */
function esDeLaDelegacion(evento: Evento): boolean {
  const accion = String(evento["action"]);
  if (accion === "gate-approved") return /\bcanal delegation\b/.test(String(evento["details"] ?? ""));
  return accion === "plan-approved" && detalles(evento)["source"] === "delegacion";
}

/** Lo que el agente decidió o aprobó después de la última ratificación. */
export function decisionesPorRatificar(documento: ParsedTicket): PorRatificar[] {
  const eventos = eventosDe(documento);
  let desde = 0;
  eventos.forEach((e, i) => {
    if (e["action"] === AGENT_DECISIONS_RATIFIED_ACTION) desde = i + 1;
  });
  const pendientes: PorRatificar[] = [];
  // La última enmienda del plan que aún no tiene una aprobación posterior: la aprobación de la
  // política o del revisor que sigue es la de esa enmienda (D-003).
  let enmienda: Record<string, unknown> | undefined;
  for (const e of eventos.slice(desde)) {
    const id = String(e["id"] ?? "");
    if (e["action"] === PLAN_AMENDED_ACTION) {
      enmienda = detalles(e);
      continue;
    }
    const enmiendaQueCubre = e["action"] === "plan-approved" ? enmienda : undefined;
    if (e["action"] === "plan-approved") enmienda = undefined;
    if (e["action"] === AGENT_DECISION_ACTION) {
      const d = detalles(e);
      pendientes.push({
        evento: id,
        tipo: "decision",
        resumen: `${String(d["id"])}: ${String(d["pregunta"])} → ${String(d["eleccion"])} (${String(d["criterio"])}; fuente: ${String(d["fuente"])})`,
      });
    } else if (e["action"] === QA_APPROVED_BY_RUN_ACTION) {
      const d = detalles(e);
      pendientes.push({
        evento: id,
        tipo: "aprobacion",
        resumen:
          `${id}: la autorización de la corrida ${String(d["authorizationId"])} ` +
          `(${String(d["authorizationHash"])}, delegación ${String(d["delegation"])}) aprobó la QA ` +
          `(recibo ${String(d["receipt"])}); se reabre con \`valmen transition --entity ticket --to changes_requested\``,
      });
    } else if (esDeLaDelegacion(e) && !esDeLaPolitica(e)) {
      const texto = e["action"] === "gate-approved" ? String(e["details"] ?? "") : "plan aprobado por la delegación";
      pendientes.push({ evento: id, tipo: "aprobacion", resumen: `${id}: ${texto}` });
    } else if (esDeLaPolitica(e)) {
      const d = detalles(e);
      const deReview = e["action"] === REVIEW_APPROVED_ACTION;
      const etapa =
        e["action"] === "plan-approved" || (deReview && d["stage"] === "plan") ? "el plan" : "el análisis";
      const quien = d["source"] === "revisor" ? "el revisor" : "la política por defecto";
      const recibo = String(d["receiptId"] ?? "sin recibo");
      const entrada = entradaDeAprobacion(documento, recibo);
      const base = deReview
        ? `${id}: la política por defecto aprobó el REVIEW del ${etapa === "el plan" ? "plan" : "análisis"} (recibo ${recibo})`
        : enmiendaQueCubre === undefined
          ? `${id}: ${quien} aprobó ${etapa} (recibo ${recibo})`
          : `${id}: ${quien} aprobó la enmienda ${String(enmiendaQueCubre["id"])} del plan ` +
            `(motivo: ${String(enmiendaQueCubre["motivo"])}; recibo ${recibo})`;
      const extra =
        entrada === undefined
          ? ""
          : ` — motivo: ${entrada.motivo}; en duda: ${entrada.proposiciones}`;
      pendientes.push({
        evento: id,
        tipo: "aprobacion",
        resumen: base + extra,
        ...(entrada === undefined ? {} : { motivo: entrada.motivo, proposiciones: entrada.proposiciones }),
      });
    }
  }
  return pendientes;
}

/** El mensaje con el que se rechaza un cierre que tiene decisiones del agente sin ratificar. */
export function mensajeDeRatificacionPendiente(
  ticketId: string,
  pendientes: readonly PorRatificar[],
): string {
  return (
    `closed requiere que una persona ratifique lo que decidió el agente (${pendientes.length}):\n` +
    pendientes.map((p) => `  - ${p.resumen}`).join("\n") +
    `\nSe ratifica con \`valmen ratify --id ${ticketId} --actor <tú> --quote "<tus palabras>"\`; ` +
    "si alguna no te parece, pide el cambio y el ticket vuelve a changes_requested."
  );
}

export interface RatificarRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly actor: string;
  readonly quote: string;
  readonly source: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly now?: () => Date;
}

/** Registra que una persona ratificó, con sus palabras, todo lo pendiente del agente. */
export function ratificarDecisiones(request: RatificarRequest): { ratificadas: string[] } {
  assertSesionAtendida("ratificar las decisiones del agente", request.env ?? process.env);
  if (request.actor.trim() === "")
    fail("Ratificar necesita a la persona que ratifica: falta --actor.", EXIT_SCHEMA);
  if (request.quote.trim() === "")
    fail("Ratificar necesita las palabras de la persona: falta --quote.", EXIT_SCHEMA);
  const documento = ubicar(request.paths, request.ticketId);
  const pendientes = decisionesPorRatificar(documento);
  if (pendientes.length === 0) {
    fail(`El ticket ${request.ticketId} no tiene nada por ratificar.`, EXIT_INVARIANT);
  }
  const ratificadas = pendientes.map((p) =>
    p.tipo === "decision" ? (p.resumen.split(":")[0] ?? p.evento) : p.evento,
  );
  appendEvent(
    request.paths,
    request.ticketId,
    AGENT_DECISIONS_RATIFIED_ACTION,
    JSON.stringify({
      actor: request.actor.trim(),
      quote: request.quote.trim(),
      source: request.source,
      ratifica: ratificadas,
    }),
    request.now,
  );
  return { ratificadas };
}

/** Lo pendiente de cada ticket de una feature; omite los que no existen y los que no tienen nada. */
export function pendientesDeFeature(
  paths: RegistryPaths,
  slug: string,
): { ticketId: string; pendientes: PorRatificar[] }[] {
  if (!existsSync(decompositionPath(paths.root, slug)))
    fail(`No existe la feature ${slug} o no está descompuesta.`, EXIT_SCHEMA);
  const salida: { ticketId: string; pendientes: PorRatificar[] }[] = [];
  for (const t of readDecomposition(paths, slug).tickets) {
    if (findTicket(paths, t.id) === undefined) continue;
    const pendientes = decisionesPorRatificar(ubicar(paths, t.id));
    if (pendientes.length > 0) salida.push({ ticketId: t.id, pendientes });
  }
  return salida;
}

export interface RatificarFeatureRequest extends Omit<RatificarRequest, "ticketId"> {
  readonly slug: string;
}

/** Ratifica, con una sola frase, lo pendiente de cada ticket de la feature que tenga algo. */
export function ratificarFeature(request: RatificarFeatureRequest): {
  tickets: { ticketId: string; ratificadas: string[] }[];
} {
  assertSesionAtendida("ratificar las decisiones del agente", request.env ?? process.env);
  if (request.actor.trim() === "")
    fail("Ratificar necesita a la persona que ratifica: falta --actor.", EXIT_SCHEMA);
  if (request.quote.trim() === "")
    fail("Ratificar necesita las palabras de la persona: falta --quote.", EXIT_SCHEMA);
  const { slug, ...base } = request;
  return {
    tickets: pendientesDeFeature(request.paths, slug).map(({ ticketId }) => ({
      ticketId,
      ...ratificarDecisiones({ ...base, ticketId }),
    })),
  };
}
