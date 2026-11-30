/**
 * El registro de las aprobaciones que hizo el agente (FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129).
 *
 * Cuando el agente aprueba un análisis o un plan —por la política por defecto o porque un
 * revisor decidió un REVIEW—, la persona que ratifica antes de cerrar tiene que poder leer **qué
 * quedó en duda y por qué se aprobó** donde lee todo lo demás: el ticket. El evento dice que se
 * aprobó; esta sección dice con qué evidencia.
 *
 * La sección `### Aprobaciones del agente` vive al final de `## Evidencia`, después del bloque
 * JSON. Es texto del ticket que **nadie lee como dato**: no entra en el hash del plan ni en el
 * estado que ve la compuerta (que solo toman las secciones nombradas), así que añadirla no
 * invalida ninguna aprobación ni ningún recibo. Es append-only: cada aprobación añade una entrada
 * al final y no toca una línea previa.
 *
 * La entrada y el evento de aprobación se escriben **en una sola mutación** (`finalizeMutation`):
 * el ticket nunca tiene uno sin el otro.
 */
import { type ParsedTicket, fechaDelDia } from "@valmen/core";
import { type GateReceipt } from "@valmen/gate";

import { findTicket, zonaDelProyecto, type RegistryPaths } from "./discovery.js";
import { finalizeMutation, readAndValidate } from "./mutate.js";

/** El título de la sección, sin los `###`. */
export const SECCION_DE_APROBACIONES = "Aprobaciones del agente";

/** Una proposición que quedó en duda, con el puntaje que le dio el evaluador. */
export interface ProposicionDeAprobacion {
  readonly id: string;
  readonly valor: number;
}

/** Una entrada de la sección: lo que se aprobó, con qué evidencia y quién. */
export interface EntradaDeAprobacionDelAgente {
  /** Día (AAAA-MM-DD) en la zona del proyecto. */
  readonly fecha: string;
  /** `analysis` o `plan`: la compuerta y la etapa que se aprobó. */
  readonly etapa: string;
  readonly recibo: string;
  /** El veredicto del recibo: `approve` o `review`. */
  readonly veredicto: string;
  /** Las proposiciones en duda; vacío cuando la compuerta aprobó sin dudas. */
  readonly proposiciones: readonly ProposicionDeAprobacion[];
  /** Quién aprobó: la autorización o el revisor con su modelo. */
  readonly quien: string;
  readonly motivo: string;
  /** El id de la autorización que respalda la aprobación. */
  readonly autorizacion: string;
}

const NOMBRE_DE_ETAPA: Readonly<Record<string, string>> = {
  analysis: "análisis",
  plan: "plan",
};

/** Un puntaje con coma decimal, como se escribe el resto del registro. */
const coma = (valor: number): string => String(Math.round(valor * 100) / 100).replace(".", ",");

/** Las proposiciones que quedaron en la banda media de un recibo: las que el revisor decide. */
export function proposicionesEnDuda(recibo: GateReceipt): ProposicionDeAprobacion[] {
  return recibo.propositions
    .filter((proposicion) => proposicion.inBand)
    .map((proposicion) => ({ id: proposicion.id, valor: proposicion.value }));
}

/** El texto de una entrada: una línea de cabecera y una por cada dato que la acompaña. */
export function renderEntradaDeAprobacion(entrada: EntradaDeAprobacionDelAgente): string {
  const nombre = NOMBRE_DE_ETAPA[entrada.etapa] ?? entrada.etapa;
  const enDuda =
    entrada.proposiciones.length === 0
      ? "ninguna"
      : entrada.proposiciones.map((p) => `${p.id} (${coma(p.valor)})`).join(", ");
  return [
    `- ${entrada.fecha} · compuerta ${entrada.etapa} · etapa ${nombre} · recibo ${entrada.recibo} · veredicto ${entrada.veredicto}`,
    `  - aprobó: ${entrada.quien}`,
    `  - motivo: ${entrada.motivo}`,
    `  - en duda: ${enDuda}`,
    `  - autorización: ${entrada.autorizacion}`,
  ].join("\n");
}

/** Los límites de `## Evidencia` en el texto: dónde empieza su cuerpo y dónde termina. */
function limitesDeEvidencia(texto: string): { readonly inicio: number; readonly fin: number } {
  const encabezado = /^## Evidencia[ \t]*\n/m.exec(texto);
  if (encabezado === null) throw new Error("El ticket no tiene la sección «## Evidencia».");
  const inicio = encabezado.index + encabezado[0].length;
  const siguiente = /^## /m.exec(texto.slice(inicio));
  return { inicio, fin: siguiente === null ? texto.length : inicio + siguiente.index };
}

/**
 * Anexa una entrada a `### Aprobaciones del agente`, al final de `## Evidencia`. Pura: no lee ni
 * escribe nada. Crea la sección solo si falta; añade siempre al final y no toca una línea previa.
 */
export function anexarEntradaDeAprobacion(
  texto: string,
  entrada: EntradaDeAprobacionDelAgente,
): string {
  const { inicio, fin } = limitesDeEvidencia(texto);
  const cuerpo = texto.slice(inicio, fin);
  const recortado = cuerpo.trimEnd();
  const cola = cuerpo.slice(recortado.length);
  const titulo = `### ${SECCION_DE_APROBACIONES}`;
  const nueva = renderEntradaDeAprobacion(entrada);
  const adicion = /^### Aprobaciones del agente[ \t]*$/m.test(cuerpo)
    ? `\n${nueva}`
    : `\n\n${titulo}\n\n${nueva}`;
  return texto.slice(0, inicio) + recortado + adicion + cola + texto.slice(fin);
}

/**
 * Igual que `appendEvent`, pero el evento y la entrada de la sección se escriben juntos: una sola
 * llamada a `finalizeMutation`, así que el registro entero se valida antes y la escritura es
 * atómica. La fecha de la entrada es la del evento, en la zona del proyecto.
 */
export function appendEventoConAprobacion(
  paths: RegistryPaths,
  ticketId: string,
  action: string,
  details: string,
  entrada: Omit<EntradaDeAprobacionDelAgente, "fecha">,
  now?: () => Date,
): void {
  const located = findTicket(paths, ticketId);
  if (located === undefined) throw new Error("La ruta canónica solicitada no existe.");
  const document: ParsedTicket = readAndValidate(paths, located);
  // La fecha sale del mismo instante y la misma zona que el evento que `finalizeMutation` anexa.
  const momento = now?.() ?? new Date();
  const fecha = fechaDelDia(momento, zonaDelProyecto(paths.root));
  const text = anexarEntradaDeAprobacion(document.text, { ...entrada, fecha });
  finalizeMutation({
    paths,
    located,
    document,
    text,
    action,
    details,
    now: () => momento,
  });
}

/** Lo que pide registrar una aprobación del agente a partir de su recibo. */
export interface RegistrarAprobacionDelAgenteRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  /** La acción del evento: `analysis-approved` o `plan-approved`. */
  readonly action: string;
  /** El `details` del evento, ya serializado. */
  readonly details: string;
  /** El recibo en que se apoya la aprobación. */
  readonly recibo: GateReceipt;
  readonly etapa: string;
  /** Quién aprobó: la autorización o el revisor con su modelo. */
  readonly quien: string;
  readonly motivo: string;
  readonly autorizacion: string;
  /** Si no se da, las proposiciones en banda media del recibo. */
  readonly proposiciones?: readonly ProposicionDeAprobacion[];
  readonly now?: () => Date;
}

/**
 * Escribe, en una sola mutación, el evento de aprobación y su entrada en la sección. Es lo que
 * llaman la aprobación por autorización, el revisor y, después, la delegación y `resume`.
 */
export function registrarAprobacionDelAgente(request: RegistrarAprobacionDelAgenteRequest): void {
  appendEventoConAprobacion(
    request.paths,
    request.ticketId,
    request.action,
    request.details,
    {
      etapa: request.etapa,
      recibo: request.recibo.id,
      veredicto: request.recibo.outcome,
      proposiciones: request.proposiciones ?? proposicionesEnDuda(request.recibo),
      quien: request.quien,
      motivo: request.motivo,
      autorizacion: request.autorizacion,
    },
    request.now,
  );
}
