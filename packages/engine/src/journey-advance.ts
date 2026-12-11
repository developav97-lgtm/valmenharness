/**
 * El avance de la jornada: hoy solo la preparación manual de planes (R-JORN-003).
 *
 * La ejecución desatendida (el despacho con `claude --print` que un disparador periódico
 * invocaba) se retiró: la jornada se ejecuta desde una sesión orquestadora. Se conserva la
 * identidad estable —la jornada— para que correr la preparación dos veces seguidas no duplique
 * el trabajo, la jornada vigente y los avisos de parada.
 */
import { fechaCompacta, parseTicket } from "@valmen/core";

import { appendApproval } from "./approval.js";
import { type AutonomousStopReceipt } from "./autonomous-stops.js";
import { findTicket, zonaDelProyecto } from "./discovery.js";
import { type EjecutorDePreparacion, despacharPreparacion } from "./journey-preparation.js";
import { type EntregaDeAviso } from "./journey-plan.js";
import { type Journey, readJourneys } from "./journeys.js";
import { slugDePersona } from "./persona-id.js";
import { type AuthorizedProject } from "./project-resolution.js";

export type EstadoDeAvance =
  "sin-jornada" | "despachado" | "ya-despachado" | "sin-candidato";

/** Lo que hizo una fase del avance. */
export interface AvanceDeFase {
  /** `ejecucion` queda solo para leer pasadas antiguas: ya nada la produce. */
  readonly fase: "ejecucion" | "preparacion";
  readonly estado: EstadoDeAvance;
  readonly ticketId: string | null;
  readonly detalle: string;
}

export interface AvanceDeJornada {
  /** El de la fase que corrió. */
  readonly estado: EstadoDeAvance;
  readonly journeyId: string;
  readonly ticketId: string | null;
  readonly detalle: string;
  /** Una entrada por fase que corrió: hoy solo la preparación. */
  readonly fases: readonly AvanceDeFase[];
}

export interface AvanzarJornadaRequest {
  readonly project: AuthorizedProject;
  readonly home: string;
  /** La jornada a avanzar; sin ella, la vigente (`jornadaVigente`). */
  readonly journeyId?: string | undefined;
  readonly ahora?: (() => Date) | undefined;
  /** Quien trabaja: su jornada del día lleva su slug (`JOR-AAAAMMDD-<persona>`). */
  readonly persona?: string | undefined;
  /** La única fase viva es la preparación; se acepta nombrarla. */
  readonly fase?: "preparacion" | undefined;
  /** Borde del ejecutor con su entorno, y el envío del aviso de decisión. */
  readonly ejecutarPreparacion?: EjecutorDePreparacion | undefined;
  readonly notificar?: ((texto: string) => EntregaDeAviso) | undefined;
}

/** El aviso de una parada, en formato de opciones y efecto (R-JORN-007). */
export function avisoDeParada(parada: AutonomousStopReceipt): string {
  const detalle = parada.detail.replace(/\s+/g, " ").trim();
  return [
    `Decisión: ${parada.ticketId} — la jornada se detuvo por ${parada.reason}: ${detalle.length > 200 ? `${detalle.slice(0, 197)}...` : detalle}`,
    `A) Liberar y reintentar (valmen journey clear-stop --id ${parada.ticketId} --actor <tú>) → la preparación vuelve a elegirlo`,
    "B) Dejarlo parado → queda detenido hasta que lo revises; no se reintenta solo",
    "Recomiendo B: una parada no conviene reintentarla sin haber mirado su motivo.",
  ].join("\n");
}

/** Avisa una parada nueva y deja constancia para que el vigilante no la repita. */
function avisarParada(
  paths: AuthorizedProject["paths"],
  parada: AutonomousStopReceipt,
  notificar: (texto: string) => EntregaDeAviso,
  ahora: Date,
): void {
  const entrega = notificar(avisoDeParada(parada));
  if (entrega.delivered) {
    appendApproval(paths, {
      kind: "autonomous-stop-notice",
      receiptId: parada.id,
      ticketId: parada.ticketId,
      notifiedAt: ahora.toISOString(),
    });
  }
}

/**
 * El identificador de la jornada del día de `fecha` en `zona` (IANA; UTC si no se da).
 *
 * Es la única fórmula del nombre: la usan el armado, la vigencia y el avance, para que la jornada
 * que se arma a las 21:55 en Colombia sea la misma que después se busca como «la del día».
 */
export function jornadaDelDia(fecha: Date, zona = "UTC", persona?: string): string {
  const slug = slugDePersona(persona);
  const base = `JOR-${fechaCompacta(fecha, zona)}`;
  return slug === "" ? base : `${base}-${slug}`;
}

/**
 * El id del día que usa quien trabaja (R-REG-002): el de la persona si ya tiene jornada ese día; si
 * no, la `JOR-AAAAMMDD` sin persona que ya estuviera escrita; si no, la nueva de la persona. Sin
 * persona es siempre `JOR-AAAAMMDD`.
 */
export function jornadaDelDiaDe<T extends { readonly journeyId: string }>(
  jornadas: readonly T[],
  fecha: Date,
  zona = "UTC",
  persona?: string,
): string {
  const propia = jornadaDelDia(fecha, zona, persona);
  const legada = jornadaDelDia(fecha, zona);
  if (propia === legada) return legada;
  if (jornadasDelDia(jornadas, propia).length > 0) return propia;
  return jornadasDelDia(jornadas, legada).length > 0 ? legada : propia;
}

/**
 * Las jornadas de un día, en el orden en que se crearon: `JOR-<día>` y, si esa se cerró y se armó
 * otra el mismo día, `JOR-<día>-2`, `JOR-<día>-3`…
 */
export function jornadasDelDia<T extends { readonly journeyId: string }>(
  jornadas: readonly T[],
  delDia: string,
): readonly T[] {
  return jornadas.filter(
    (jornada) =>
      jornada.journeyId === delDia ||
      (jornada.journeyId.startsWith(`${delDia}-`) &&
        /^\d+$/.test(jornada.journeyId.slice(delDia.length + 1))),
  );
}

/**
 * La jornada que arma el plan del día: la última del día si sigue abierta (se revisa), o la
 * siguiente si se cerró. Una jornada cerrada no se reabre: la corrida nueva tiene su propio id,
 * su reporte y su parte.
 */
export function jornadaParaPlanDelDia(
  jornadas: readonly {
    readonly journeyId: string;
    readonly closedAt?: string | undefined;
  }[],
  delDia: string,
): { readonly journeyId: string; readonly revisada: boolean } {
  const delMismoDia = jornadasDelDia(jornadas, delDia);
  const ultima = delMismoDia.at(-1);
  if (ultima === undefined) return { journeyId: delDia, revisada: false };
  if (ultima.closedAt === undefined) return { journeyId: ultima.journeyId, revisada: true };
  return { journeyId: `${delDia}-${delMismoDia.length + 1}`, revisada: false };
}

/**
 * Los tickets de una jornada que existen en el registro y no están cerrados.
 *
 * Un ticket que ya no existe no cuenta como pendiente: no hay nada que avanzar en él.
 */
export function ticketsPendientesDeJornada(
  project: AuthorizedProject,
  jornada: Journey,
): string[] {
  const pendientes: string[] = [];
  for (const entrada of jornada.tickets) {
    const ubicado = findTicket(project.paths, entrada.ticketId);
    if (ubicado === undefined) continue;
    if (parseTicket(ubicado.text).fields.workflow_status !== "closed")
      pendientes.push(entrada.ticketId);
  }
  return pendientes;
}

/**
 * La jornada que el avance debe usar: la del día si existe; si no, la creada más recientemente si
 * está cerrada; si no, la más reciente (por orden de creación) que todavía tenga tickets sin
 * cerrar; si no hay ninguna, `null`.
 */
export function jornadaVigente(
  project: AuthorizedProject,
  ahora: Date,
  persona?: string,
): string | null {
  const jornadas = readJourneys(project);
  const zona = zonaDelProyecto(project.root);
  const conPersona = slugDePersona(persona) !== "";
  // Sin persona (el servidor no tiene identidad) es «del día» cualquier `JOR-AAAAMMDD[-algo]`.
  const base = jornadaDelDia(ahora, zona);
  const ultimaDelDia = conPersona
    ? jornadasDelDia(jornadas, jornadaDelDiaDe(jornadas, ahora, zona, persona)).at(-1)
    : jornadas
        .filter((j) => j.journeyId === base || j.journeyId.startsWith(`${base}-`))
        .at(-1);
  if (ultimaDelDia !== undefined) return ultimaDelDia.journeyId;
  // Una jornada cerrada no deja de ser la vigente hasta que haya otra (R-LIM-001).
  const ultimaCreada = jornadas.at(-1);
  if (ultimaCreada?.closedAt !== undefined) return ultimaCreada.journeyId;
  const vigente = [...jornadas]
    .reverse()
    .find((jornada) => ticketsPendientesDeJornada(project, jornada).length > 0);
  return vigente?.journeyId ?? null;
}

/** El identificador del intento: uno por jornada, para que el segundo avance reconozca al primero. */
const INTENTO_DE_AVANCE = "avance-1";

/** Avanza la jornada una vez: prepara los planes (de `intake` a `planned`, sin aprobar nada). */
export async function avanzarJornada(
  request: AvanzarJornadaRequest,
): Promise<AvanceDeJornada> {
  const ahora = request.ahora?.() ?? new Date();
  // Un `journeyId` explícito se respeta tal cual, sin búsqueda.
  const journeyId =
    request.journeyId ??
    jornadaVigente(request.project, ahora, request.persona) ??
    jornadaDelDiaDe(
      readJourneys(request.project),
      ahora,
      zonaDelProyecto(request.project.root),
      request.persona,
    );

  if (!readJourneys(request.project).some((jornada) => jornada.journeyId === journeyId)) {
    const ultima = readJourneys(request.project).at(-1);
    const terminada =
      request.journeyId === undefined && ultima !== undefined
        ? ` La jornada más reciente, ${ultima.journeyId}, no tiene tickets pendientes: está terminada.`
        : "";
    const detalle =
      `No hay una jornada ${journeyId} en el proyecto ${request.project.projectId}: ` +
      `se arma con \`valmen journey plan\`.${terminada} No se hizo nada.`;
    return { estado: "sin-jornada", journeyId, ticketId: null, detalle, fases: [] };
  }

  const fase = avanzarPreparacion(request, journeyId, ahora);
  return {
    estado: fase.estado,
    journeyId,
    ticketId: fase.ticketId,
    detalle: fase.detalle,
    fases: [fase],
  };
}

function avanzarPreparacion(
  request: AvanzarJornadaRequest,
  journeyId: string,
  ahora: Date,
): AvanceDeFase {
  const despacho = despacharPreparacion({
    project: request.project,
    home: request.home,
    journeyId,
    attemptId: `${INTENTO_DE_AVANCE}-preparacion`,
    ahora,
    ...(request.ejecutarPreparacion === undefined
      ? {}
      : { execute: request.ejecutarPreparacion }),
    ...(request.notificar === undefined ? {} : { notificar: request.notificar }),
  });
  if (despacho.resultado?.parada !== undefined && request.notificar !== undefined) {
    avisarParada(
      request.project.paths,
      despacho.resultado.parada,
      request.notificar,
      ahora,
    );
  }
  return {
    fase: "preparacion",
    estado:
      despacho.estado === "preparado"
        ? "despachado"
        : despacho.estado === "ya-despachado"
          ? "ya-despachado"
          : "sin-candidato",
    ticketId: despacho.ticketId,
    detalle:
      (despacho.resultado === null
        ? despacho.detalle
        : `${despacho.resultado.estado}: ${despacho.detalle}`) +
      (despacho.omitidos.length === 0
        ? ""
        : ` Omitidos: ${despacho.omitidos.map((o) => `${o.ticketId} (${o.motivo})`).join("; ")}.`),
  };
}
