/**
 * El lector del estado público de un ticket (R-EPU-001).
 *
 * Solo reúne del registro los dos hechos que `estadoPublico` recibe; la decisión es de la
 * función de `@valmen/core`.
 */
import {
  type JsonObject,
  type PublicStateResult,
  estadoPublico,
  parseTicket,
} from "@valmen/core";
import type { GateReceipt } from "@valmen/gate";

import { elegibilidadDeAprobacion } from "./approval-eligibility.js";
import { type RegistryPaths, findTicket } from "./discovery.js";
import { currentReceipts, readReceipts } from "./receipts.js";

/** El último recibo de cada compuerta: `currentReceipts` va del más nuevo al más viejo. */
function ultimoPorCompuerta(recibos: readonly GateReceipt[]): GateReceipt[] {
  const porCompuerta = new Map<string, GateReceipt>();
  for (const recibo of recibos) {
    if (!porCompuerta.has(recibo.gate)) porCompuerta.set(recibo.gate, recibo);
  }
  return [...porCompuerta.values()];
}

/** Deriva el estado público de un ticket del registro. */
export function estadoPublicoDelTicket(
  paths: RegistryPaths,
  ticketId: string,
  ahora?: Date,
): PublicStateResult {
  const ubicado = findTicket(paths, ticketId);
  if (ubicado === undefined) throw new Error(`No existe el ticket ${ticketId}.`);
  const state = parseTicket(ubicado.text).fields.workflow_status;
  return estadoPublicoDeEstado(paths, ticketId, state, ahora);
}

/**
 * El estado público de un ticket cuyo `workflow_status` ya se leyó.
 *
 * Quien ya tiene el ticket parseado —la lista, el turno— lo pasa y se ahorra
 * releer y reparsear el `ticket.md`.
 */
export function estadoPublicoDeEstado(
  paths: RegistryPaths,
  ticketId: string,
  state: string,
  ahora?: Date,
): PublicStateResult {
  const planWaitsForPerson =
    state === "planned" &&
    !elegibilidadDeAprobacion({
      paths,
      ticketId,
      etapa: "plan",
      ...(ahora === undefined ? {} : { ahora }),
    }).elegible;
  // Los recibos se leen solo si pueden cambiar el resultado: en un ticket cerrado,
  // QA-aprobado o con motivo propio da lo mismo con o sin compuerta escalada, y
  // leerlos era el grueso de la lista de tickets (33 MB en SaiOpenCloud).
  const sinEscalada = estadoPublico({
    state,
    planWaitsForPerson,
    escalatedGatePending: false,
  });
  const conEscalada = estadoPublico({
    state,
    planWaitsForPerson,
    escalatedGatePending: true,
  });
  if (
    sinEscalada.state === conEscalada.state &&
    sinEscalada.reason === conEscalada.reason
  ) {
    return sinEscalada;
  }
  const ultimos = ultimoPorCompuerta(currentReceipts(readReceipts(paths, ticketId)));
  const escalatedGatePending = ultimos.some(
    (r) => r.escalatedTo === "human" && r.humanDecision === null,
  );
  return escalatedGatePending ? conEscalada : sinEscalada;
}

/** `Workflow: in_progress -> blocked.` → `blocked`. */
const TRANSICION_RE = /^Workflow: [a-z_]+ -> ([a-z_]+)\.$/;

/**
 * El id del último evento de transición cuyo destino es `estado`, o `null` si no hay ninguno.
 *
 * Es la identidad de una entrada al estado (R-EPU-003): un ticket que sale y vuelve a entrar
 * deja otro evento, y por eso es otro aviso.
 */
export function entradaAlEstado(
  eventos: readonly JsonObject[],
  estado: string,
): string | null {
  let entrada: string | null = null;
  for (const evento of eventos) {
    if (evento["action"] !== "ticket-transition") continue;
    const details = typeof evento["details"] === "string" ? evento["details"] : "";
    const match = TRANSICION_RE.exec(details);
    if (match?.[1] === estado && typeof evento["id"] === "string") entrada = evento["id"];
  }
  return entrada;
}
