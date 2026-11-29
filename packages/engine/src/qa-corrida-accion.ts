/**
 * La acción del evento que deja el cierre de QA por la autorización de una corrida.
 *
 * Vive sola para que `append.ts` (que la escribe) y `agent-decisions.ts` (que la lista para
 * ratificar) la compartan sin un ciclo de importación.
 */
export const QA_APPROVED_BY_RUN_ACTION = "qa-approved-by-run-authorization";

/** Lo que el evento guarda: de dónde sale la aprobación y cómo se reabre. */
export interface DetallesDeCierrePorCorrida {
  readonly authorizationId: string;
  readonly authorizationHash: string;
  readonly delegation: string;
  readonly quote: string;
  readonly receipt: string;
}
