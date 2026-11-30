/**
 * El reporte final de la corrida: lo que el orquestador redactaba a mano, armado por el motor.
 *
 * Junta tres registros que nadie juntaba —los tickets de la jornada, las decisiones del agente de
 * sus eventos y los REVIEW de sus recibos— en seis secciones fijas (R-COR-007): qué quedó
 * implementado, cómo funciona, cómo revisarlo, decisiones del agente, REVIEW resueltos y pendiente
 * de la persona. Lo que el registro no tiene se escribe «sin dato». Armarlo es de solo lectura: no
 * guarda el reporte, no mueve tickets ni cierra la jornada (eso es del parte, `journey handoff`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  EXIT_INVARIANT,
  TicketError,
  type OrchestratorUsageEvent,
  type ParsedTicket,
  parseTicket,
  previewTicketsYaml,
} from "@valmen/core";
import { type GateReceipt } from "@valmen/gate";

import { AGENT_DECISION_ACTION, decisionesPorRatificar } from "./agent-decisions.js";
import { paradasActivas } from "./autonomous-stops.js";
import { findTicket } from "./discovery.js";
import { featuresDir } from "./features.js";
import { leerContrato } from "./journey-handoff.js";
import { consumoDeOrquestador } from "./journey-usage.js";
import { readJourneys } from "./journeys.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { procedenciaDeTicket } from "./provenance.js";
import { currentReceipts, readReceipts, veredictoDeCompuerta } from "./receipts.js";
import { scanSecrets } from "./secrets.js";

/** Lo que se escribe cuando el registro no trae el dato. */
export const SIN_DATO = "sin dato";

/**
 * El tipo de evidencia con que se registra el recorrido de punta a punta (D-001): el enum del
 * contrato no tiene un tipo E2E y admite extensiones `x-`.
 */
export const KIND_E2E = "x-e2e";

export interface TicketDelReporte {
  readonly ticketId: string;
  readonly title: string;
  readonly estado: string;
  /** Requisitos que le asigna el `coverage` de su feature; vacío si no hay dato. */
  readonly requisitos: readonly string[];
  readonly comoFunciona: string;
  readonly directorio: string | null;
  readonly probar: readonly string[];
  readonly manuales: readonly string[];
  /** El contrato `## Pruebas` sigue pendiente o no trae comandos. */
  readonly sinContrato: boolean;
  /** Tipos de hallazgo que obligaron a omitir el contrato; nunca el valor. */
  readonly omitidoPorSecreto: readonly string[];
  /**
   * La última evidencia E2E: su `reference` es la referencia de build del contrato (`commit:` o
   * `worktree:`), y la ruta o el recorrido van en su `description`. `null` si no hay.
   */
  readonly evidenciaE2E: {
    readonly referencia: string;
    readonly descripcion: string;
  } | null;
}

export interface DecisionDelReporte {
  readonly ticketId: string;
  readonly id: string;
  readonly pregunta: string;
  readonly eleccion: string;
  readonly criterio: string;
}

export interface ReviewResuelto {
  readonly ticketId: string;
  readonly compuerta: string;
  readonly proposiciones: readonly string[];
  readonly quien: string;
  readonly motivo: string;
}

export interface ReviewPendiente {
  readonly ticketId: string;
  readonly compuerta: string;
  readonly resultado: string;
  readonly proposiciones: readonly string[];
}

export interface ReporteDeJornada {
  readonly journeyId: string;
  readonly tickets: readonly TicketDelReporte[];
  readonly decisiones: readonly DecisionDelReporte[];
  readonly reviewResueltos: readonly ReviewResuelto[];
  /** Tickets cuyo registro de recibos no se pudo leer: sus REVIEW dicen «sin dato». */
  readonly reviewSinDato: readonly string[];
  /** El consumo: el de cada tramo del orquestador y, aparte, el de los tickets de la jornada. */
  readonly consumo: {
    readonly tramos: readonly OrchestratorUsageEvent[];
    readonly tickets: { readonly entradas: number; readonly totalTokens: number | null };
  };
  readonly pendiente: {
    readonly porRatificar: readonly {
      readonly ticketId: string;
      readonly resumen: string;
    }[];
    readonly reviewPendientes: readonly ReviewPendiente[];
    readonly detenidas: readonly {
      readonly ticketId: string;
      readonly reason: string;
      readonly detail: string;
    }[];
    readonly estados: readonly { readonly ticketId: string; readonly estado: string }[];
  };
}

type Registro = Record<string, unknown>;

/** Un texto libre del registro, sin un secreto: si lo trae, se nombra el tipo y no el valor. */
export function limpio(texto: string): string {
  const hallazgos = scanSecrets(texto);
  if (hallazgos.length === 0) return texto;
  return `[omitido: ${[...new Set(hallazgos.map((h) => h.kind))].join(", ")}]`;
}

const texto = (valor: unknown): string =>
  typeof valor === "string" && valor.trim() !== "" ? limpio(valor.trim()) : SIN_DATO;

function aUnaLinea(valor: string): string {
  return valor
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "")
    .join(" ");
}

/** Los requisitos que el `coverage` del grafo de su feature asigna al ticket. */
function requisitosDe(root: string, ticketId: string): string[] {
  const procedencia = procedenciaDeTicket(root, ticketId);
  if (procedencia === null) return [];
  try {
    const yaml = readFileSync(
      join(featuresDir(root), procedencia.slug, "tickets.yaml"),
      "utf8",
    );
    const vista = previewTicketsYaml(yaml, []);
    if (vista === null) return [];
    return vista.document.decomposition.coverage
      .filter((c) => c.coveredBy.includes(ticketId))
      .map((c) => c.requirement);
  } catch {
    return [];
  }
}

/** D-002: el `functional_summary` del último cierre; si no, `## Implementación` si ya no es «Pendiente.». */
function comoFunciona(doc: ParsedTicket): string {
  const cierres = doc.blocks.Cierre ?? [];
  const resumen = cierres[cierres.length - 1]?.["functional_summary"];
  if (typeof resumen === "string" && resumen.trim() !== "")
    return texto(aUnaLinea(resumen));
  const implementacion = aUnaLinea(doc.sections["Implementación"] ?? "");
  if (implementacion === "" || /^pendiente\.?$/i.test(implementacion)) return SIN_DATO;
  return texto(implementacion);
}

/** D-001: la última evidencia de tipo `x-e2e`, con su referencia de build y su descripción. */
function evidenciaE2E(doc: ParsedTicket): TicketDelReporte["evidenciaE2E"] {
  const e2e = (doc.blocks.Evidencia ?? []).filter((e) => e["kind"] === KIND_E2E);
  const ultima = e2e[e2e.length - 1];
  if (ultima === undefined) return null;
  return {
    referencia: texto(ultima["reference"]),
    descripcion: texto(ultima["description"]),
  };
}

function ticketDelReporte(
  project: AuthorizedProject,
  ticketId: string,
): { entrada: TicketDelReporte; doc: ParsedTicket | undefined } {
  const vacio: TicketDelReporte = {
    ticketId,
    title: SIN_DATO,
    estado: "?",
    requisitos: [],
    comoFunciona: SIN_DATO,
    directorio: null,
    probar: [],
    manuales: [],
    sinContrato: true,
    omitidoPorSecreto: [],
    evidenciaE2E: null,
  };
  const ubicado = findTicket(project.paths, ticketId);
  let doc: ParsedTicket | undefined;
  try {
    doc = ubicado === undefined ? undefined : parseTicket(ubicado.text);
  } catch {
    doc = undefined;
  }
  if (doc === undefined) return { entrada: vacio, doc };

  const seccion = doc.sections["Pruebas"] ?? "";
  const hallazgos = scanSecrets(seccion);
  const contrato =
    hallazgos.length > 0
      ? { directorio: null, probar: [] as string[], manuales: [] as string[] }
      : leerContrato(seccion);
  return {
    doc,
    entrada: {
      ticketId,
      title: texto(doc.fields.title),
      estado: String(doc.fields.workflow_status ?? "?"),
      requisitos: requisitosDe(project.root, ticketId),
      comoFunciona: comoFunciona(doc),
      directorio: contrato.directorio,
      probar: contrato.probar,
      manuales: contrato.manuales,
      sinContrato: hallazgos.length === 0 && contrato.probar.length === 0,
      omitidoPorSecreto: [...new Set(hallazgos.map((h) => h.kind))],
      evidenciaE2E: evidenciaE2E(doc),
    },
  };
}

function decisionesDe(ticketId: string, doc: ParsedTicket): DecisionDelReporte[] {
  const salida: DecisionDelReporte[] = [];
  for (const evento of (doc.blocks.Eventos ?? []) as unknown as Registro[]) {
    if (evento["action"] !== AGENT_DECISION_ACTION) continue;
    let d: Registro = {};
    try {
      const leido = JSON.parse(String(evento["details"] ?? "")) as unknown;
      if (typeof leido === "object" && leido !== null) d = leido as Registro;
    } catch {
      // Un evento ilegible se dice «sin dato» campo por campo.
    }
    salida.push({
      ticketId,
      id: typeof d["id"] === "string" ? d["id"] : String(evento["id"] ?? SIN_DATO),
      pregunta: texto(d["pregunta"]),
      eleccion: texto(d["eleccion"]),
      criterio: texto(d["criterio"]),
    });
  }
  return salida;
}

type ReciboConRevisor = GateReceipt & {
  readonly reviewerDecision?: {
    readonly decision?: string;
    readonly reason?: string;
    readonly revisor?: { readonly provider?: string; readonly model?: string };
  };
};

/** Las proposiciones que dejaron el recibo en revisión o bloqueo, por su descripción o su id. */
function proposicionesBajas(recibo: GateReceipt): string[] {
  return (recibo.propositions ?? [])
    .filter((p) => p.effect?.outcome === "review" || p.effect?.outcome === "block")
    .map((p) => limpio(p.description ?? p.id));
}

/** Quién resolvió un REVIEW y con qué motivo, o `null` si nadie lo resolvió a favor. */
function resolucion(recibo: ReciboConRevisor): { quien: string; motivo: string } | null {
  const persona = recibo.humanDecision;
  if (persona !== null && persona !== undefined) {
    return persona.decision === "approve"
      ? { quien: texto(persona.actor), motivo: texto(persona.reason) }
      : null;
  }
  const revisor = recibo.reviewerDecision;
  if (revisor?.decision === "approve") {
    const modelo = [revisor.revisor?.provider, revisor.revisor?.model]
      .filter((x): x is string => typeof x === "string" && x !== "")
      .join("/");
    return {
      quien: `revisor ${modelo === "" ? SIN_DATO : modelo}`,
      motivo: texto(revisor.reason),
    };
  }
  return null;
}

/** Arma el reporte de una jornada desde el registro. No escribe nada. */
export function armarReporteDeJornada(request: {
  readonly project: AuthorizedProject;
  readonly journeyId: string;
}): ReporteDeJornada {
  const { project, journeyId } = request;
  const jornada = readJourneys(project).find((j) => j.journeyId === journeyId);
  if (jornada === undefined) {
    throw new TicketError(
      `La jornada ${journeyId} no existe en el registro de jornadas.`,
      EXIT_INVARIANT,
    );
  }
  const ids = [...jornada.tickets].sort((a, b) => a.order - b.order).map((t) => t.ticketId);

  const tickets: TicketDelReporte[] = [];
  const decisiones: DecisionDelReporte[] = [];
  const reviewResueltos: ReviewResuelto[] = [];
  const reviewSinDato: string[] = [];
  const porRatificar: { ticketId: string; resumen: string }[] = [];
  const reviewPendientes: ReviewPendiente[] = [];
  const estados: { ticketId: string; estado: string }[] = [];
  let entradasDeConsumo = 0;
  let tokensDeTickets: number | null = null;

  for (const ticketId of ids) {
    const { entrada, doc } = ticketDelReporte(project, ticketId);
    tickets.push(entrada);
    for (const uso of (doc?.blocks["Consumo de IA"] ?? []) as unknown as Registro[]) {
      entradasDeConsumo += 1;
      const total = uso["total_tokens"];
      if (typeof total === "number" && Number.isFinite(total)) {
        tokensDeTickets = (tokensDeTickets ?? 0) + total;
      }
    }
    if (entrada.estado === "blocked" || entrada.estado === "changes_requested") {
      estados.push({ ticketId, estado: entrada.estado });
    }
    if (doc !== undefined) {
      decisiones.push(...decisionesDe(ticketId, doc));
      for (const p of decisionesPorRatificar(doc)) {
        porRatificar.push({ ticketId, resumen: limpio(p.resumen) });
      }
    }

    let recibos: GateReceipt[];
    try {
      recibos = readReceipts(project.paths, ticketId);
    } catch {
      reviewSinDato.push(ticketId);
      continue;
    }
    const vigentes = currentReceipts(recibos);
    for (const recibo of [...vigentes].reverse()) {
      if (recibo.outcome !== "review") continue;
      const resuelto = resolucion(recibo as ReciboConRevisor);
      if (resuelto === null) continue;
      const bajas = proposicionesBajas(recibo);
      reviewResueltos.push({
        ticketId,
        compuerta: recibo.gate,
        proposiciones: bajas.length === 0 ? [SIN_DATO] : bajas,
        ...resuelto,
      });
    }
    for (const compuerta of [...new Set(vigentes.map((r) => r.gate))]) {
      const veredicto = veredictoDeCompuerta(recibos, compuerta);
      if (veredicto.tipo !== "espera-persona" && veredicto.tipo !== "bloqueada") continue;
      // Un REVIEW que el revisor ya aprobó no espera a nadie: `humanDecision` sigue en null.
      if (resolucion(veredicto.recibo as ReciboConRevisor) !== null) continue;
      reviewPendientes.push({
        ticketId,
        compuerta,
        resultado: veredicto.tipo === "bloqueada" ? "bloqueada" : veredicto.recibo.outcome,
        proposiciones: proposicionesBajas(veredicto.recibo),
      });
    }
  }

  const enLaJornada = new Set(ids);
  const detenidas = paradasActivas(project.paths)
    .filter((p) => enLaJornada.has(p.ticketId))
    .map((p) => ({ ticketId: p.ticketId, reason: p.reason, detail: limpio(p.detail) }));

  return {
    journeyId,
    tickets,
    decisiones,
    reviewResueltos,
    reviewSinDato,
    consumo: {
      tramos: [...consumoDeOrquestador(project, journeyId)].sort(
        (a, b) => a.tramo - b.tramo,
      ),
      tickets: { entradas: entradasDeConsumo, totalTokens: tokensDeTickets },
    },
    pendiente: { porRatificar, reviewPendientes, detenidas, estados },
  };
}

const o = (lineas: readonly string[], vacio: string): string[] =>
  lineas.length === 0 ? [`- ${vacio}`] : [...lineas];

/** El reporte en texto: las seis secciones de R-COR-007, en su orden. */
export function renderReporteDeJornada(reporte: ReporteDeJornada): string {
  const salida: string[] = [`Reporte final de la corrida ${reporte.journeyId}`, ""];

  salida.push("1. Qué quedó implementado");
  salida.push(
    ...o(
      reporte.tickets.map(
        (t) =>
          `- ${t.ticketId} — ${t.title} [${t.estado}] — requisitos: ${
            t.requisitos.length === 0 ? SIN_DATO : t.requisitos.join(", ")
          }`,
      ),
      "la jornada no tiene tickets",
    ),
  );

  salida.push("", "2. Cómo funciona");
  salida.push(
    ...o(
      reporte.tickets.map((t) => `- ${t.ticketId}: ${t.comoFunciona}`),
      SIN_DATO,
    ),
  );

  salida.push("", "3. Cómo revisarlo");
  for (const t of reporte.tickets) {
    salida.push(`- ${t.ticketId}`);
    if (t.omitidoPorSecreto.length > 0) {
      salida.push(
        `  contrato omitido: el registro trae un secreto (${t.omitidoPorSecreto.join(", ")}); se revisa en el ticket`,
      );
    } else if (t.sinContrato) {
      salida.push(`  contrato de pruebas: ${SIN_DATO}`);
    } else {
      if (t.directorio !== null) salida.push(`  directorio: ${t.directorio}`);
      for (const p of t.probar) salida.push(`  ${p}`);
      for (const m of t.manuales) salida.push(`  ${m}`);
    }
    salida.push(
      `  evidencia E2E: ${
        t.evidenciaE2E === null
          ? SIN_DATO
          : `${t.evidenciaE2E.descripcion} (${t.evidenciaE2E.referencia})`
      }`,
    );
  }

  salida.push("", `4. Decisiones del agente (${reporte.decisiones.length})`);
  salida.push(
    ...o(
      reporte.decisiones.map(
        (d) => `- ${d.ticketId} ${d.id}: ${d.pregunta} → ${d.eleccion} (${d.criterio})`,
      ),
      "ninguna",
    ),
  );

  salida.push("", `5. REVIEW resueltos (${reporte.reviewResueltos.length})`);
  salida.push(
    ...o(
      [
        ...reporte.reviewResueltos.map(
          (r) =>
            `- ${r.ticketId} ${r.compuerta}: ${r.proposiciones.join("; ")} — ${r.quien}: ${r.motivo}`,
        ),
        ...reporte.reviewSinDato.map(
          (id) => `- ${id}: ${SIN_DATO} (el registro de recibos no se pudo leer)`,
        ),
      ],
      "ninguno",
    ),
  );

  const p = reporte.pendiente;
  salida.push("", "6. Pendiente de la persona");
  const pendientes = [
    ...p.porRatificar.map((x) => `- por ratificar: ${x.ticketId} ${x.resumen}`),
    ...p.reviewPendientes.map(
      (x) =>
        `- espera a una persona (${x.resultado}): ${x.ticketId} ${x.compuerta}` +
        (x.proposiciones.length === 0 ? "" : `: ${x.proposiciones.join("; ")}`),
    ),
    ...p.detenidas.map((x) => `- detenido: ${x.ticketId} ${x.reason}: ${x.detail}`),
    ...p.estados.map((x) => `- ${x.ticketId} está en ${x.estado}`),
  ];
  salida.push(...o(pendientes, "nada"));

  salida.push("", "7. Consumo del orquestador");
  salida.push(
    ...o(
      reporte.consumo.tramos.map((e) =>
        e.input === null
          ? `- tramo ${e.tramo}: ${e.source}`
          : `- tramo ${e.tramo} · ${e.model ?? SIN_DATO}: entrada ${e.input}, salida ${e.output}, ` +
            `lectura de caché ${e.cacheRead}, escritura de caché ${e.cacheWrite} (${e.source})`,
      ),
      SIN_DATO,
    ),
  );
  const t = reporte.consumo.tickets;
  salida.push(
    `- tickets de la jornada (aparte, sin el orquestador): ${
      t.totalTokens === null ? SIN_DATO : `${t.totalTokens} tokens`
    } en ${t.entradas} entradas`,
  );
  return `${salida.join("\n")}\n`;
}
