/**
 * El tope de tamaño al descomponer (R-DIM-001).
 *
 * El arquitecto estima, por ticket, las líneas y los criterios que va a llevar, y el
 * motor rechaza el grafo que trae un ticket sobre el tope **antes** de escribirlo.
 * Sin esto el tamaño se descubre en el plan de cada ticket, a mitad de la corrida, y
 * partirlo ahí cuesta una partición por ticket.
 *
 * El tope de criterios es el del plan (`TOPE_DE_CRITERIOS`). El de líneas es una
 * constante propia y no `delivery-budget`: aquel mide la entrega real, solo avisa y
 * vale 600; este es el techo de lo que se propone al descomponer, unas 900 líneas.
 */
import { EXIT_INVARIANT, type NormalizedTicket, fail } from "@valmen/core";

import { TOPE_DE_CRITERIOS } from "./revision-previa.js";

/** Las líneas por ticket que la descomposición no debe pasar. */
export const TOPE_DE_LINEAS_AL_DESCOMPONER = 900;

/** Un ticket del grafo que no cabe en el tope, con el motivo. */
export interface TicketSobreElTope {
  readonly id: string;
  readonly motivos: readonly string[];
}

/**
 * Los tickets del grafo que pasan el tope.
 *
 * Con `exigirEstimacion`, un ticket sin alguna de las dos estimaciones también
 * cuenta: es lo que se exige a la propuesta del arquitecto. Sin ella, un grafo
 * escrito a mano sin estimaciones pasa y solo se mira lo que sí está estimado.
 */
export function ticketsSobreElTope(
  tickets: readonly Pick<NormalizedTicket, "id" | "estimatedLines" | "estimatedCriteria">[],
  opciones: { readonly exigirEstimacion: boolean },
): TicketSobreElTope[] {
  const sobre: TicketSobreElTope[] = [];
  for (const ticket of tickets) {
    const motivos: string[] = [];
    if (ticket.estimatedCriteria === undefined) {
      if (opciones.exigirEstimacion) motivos.push("sin estimación de criterios");
    } else if (ticket.estimatedCriteria > TOPE_DE_CRITERIOS) {
      motivos.push(
        `estimado en ${ticket.estimatedCriteria} criterios, más que el tope de ${TOPE_DE_CRITERIOS}`,
      );
    }
    if (ticket.estimatedLines === undefined) {
      if (opciones.exigirEstimacion) motivos.push("sin estimación de líneas");
    } else if (ticket.estimatedLines > TOPE_DE_LINEAS_AL_DESCOMPONER) {
      motivos.push(
        `estimado en ${ticket.estimatedLines} líneas, más que el tope de ${TOPE_DE_LINEAS_AL_DESCOMPONER}`,
      );
    }
    if (motivos.length > 0) sobre.push({ id: ticket.id, motivos });
  }
  return sobre;
}

/**
 * Falla, listando todos los tickets, si alguno pasa el tope.
 *
 * `contexto` dice qué quedó sin hacer («no se escribió el tickets.yaml»): quien lee
 * el error tiene que saber el estado en que quedó el registro sin abrirlo.
 */
export function assertDentroDelTope(
  tickets: readonly Pick<NormalizedTicket, "id" | "estimatedLines" | "estimatedCriteria">[],
  opciones: { readonly exigirEstimacion: boolean },
  contexto: string,
): void {
  const sobre = ticketsSobreElTope(tickets, opciones);
  if (sobre.length === 0) return;
  fail(
    `${sobre.length} ticket(s) del grafo no caben en el tope (${TOPE_DE_CRITERIOS} criterios, ` +
      `${TOPE_DE_LINEAS_AL_DESCOMPONER} líneas) y por eso ${contexto}:\n` +
      sobre.map((t) => `  · ${t.id}: ${t.motivos.join("; ")}`).join("\n") +
      "\nPartí cada uno de esos tickets en dos o más que se verifiquen solos, " +
      "y estimá de nuevo.",
    EXIT_INVARIANT,
  );
}
