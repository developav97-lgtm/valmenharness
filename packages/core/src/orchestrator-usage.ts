/**
 * Evento de consumo del orquestador de una jornada.
 *
 * La sesión que orquesta una jornada no pertenece a ningún ticket: su gasto es un dato
 * aparte (R-CONS-002) y vive en `.valmen/journeys/consumo.jsonl`, nunca en el
 * `## Consumo de IA` de un ticket. Este módulo es puro: define la forma y la valida.
 */
import { fail } from "./errors.js";

export const ORCHESTRATOR_USAGE_KIND = "journey-orchestrator-usage";

export interface OrchestratorUsageEvent {
  readonly kind: typeof ORCHESTRATOR_USAGE_KIND;
  readonly version: 1;
  readonly eventId: string;
  readonly journeyId: string;
  readonly tramo: number;
  readonly sessionReference: string;
  readonly model: string | null;
  readonly input: number | null;
  readonly output: number | null;
  readonly cacheRead: number | null;
  readonly cacheWrite: number | null;
  readonly source: string;
  readonly occurredAt: string;
  readonly receivedAt: string;
  readonly cursor: number;
}

const CLAVES = [
  "kind",
  "version",
  "eventId",
  "journeyId",
  "tramo",
  "sessionReference",
  "model",
  "input",
  "output",
  "cacheRead",
  "cacheWrite",
  "source",
  "occurredAt",
  "receivedAt",
  "cursor",
] as const;
const CONTADORES = ["input", "output", "cacheRead", "cacheWrite"] as const;

/** Identificador estable del hecho: la misma jornada, tramo y sesión son el mismo hecho. */
export function orchestratorUsageEventId(
  journeyId: string,
  tramo: number,
  sessionReference: string,
): string {
  return `orq:${journeyId}:t${tramo}:${sessionReference}`;
}

const esTexto = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const esEntero = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

/** Valida la forma de un evento; lanza con el motivo y devuelve el evento tipado. */
export function validateOrchestratorUsage(value: unknown): OrchestratorUsageEvent {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail("El consumo del orquestador debe ser un objeto.");
  }
  const o = value as Record<string, unknown>;
  for (const clave of Object.keys(o)) {
    if (!(CLAVES as readonly string[]).includes(clave)) {
      fail(
        clave === "ticketId"
          ? "El consumo del orquestador no lleva ticketId: es de la jornada, no de un ticket."
          : `El consumo del orquestador trae la clave desconocida «${clave}».`,
      );
    }
  }
  for (const clave of CLAVES) {
    if (clave !== "model" && !(clave in o)) fail(`Al consumo del orquestador le falta «${clave}».`);
  }
  if (o["kind"] !== ORCHESTRATOR_USAGE_KIND) fail(`kind debe ser «${ORCHESTRATOR_USAGE_KIND}».`);
  if (o["version"] !== 1) fail("version debe ser 1.");
  for (const clave of ["eventId", "journeyId", "sessionReference", "source", "occurredAt", "receivedAt"]) {
    if (!esTexto(o[clave])) fail(`${clave} debe ser un texto no vacío.`);
  }
  if (!esEntero(o["tramo"]) || o["tramo"] < 1) fail("tramo debe ser un entero mayor o igual a 1.");
  if (!esEntero(o["cursor"]) || o["cursor"] < 1) fail("cursor debe ser un entero mayor o igual a 1.");
  if (o["model"] !== undefined && o["model"] !== null && !esTexto(o["model"])) {
    fail("model debe ser un texto o null.");
  }
  const nulos = CONTADORES.filter((c) => o[c] === null);
  if (nulos.length !== 0 && nulos.length !== CONTADORES.length) {
    fail("Los cuatro contadores van todos con número o todos en null.");
  }
  if (nulos.length === 0) {
    for (const c of CONTADORES) if (!esEntero(o[c])) fail(`${c} debe ser un entero no negativo.`);
  } else {
    const fuente = o["source"] as string;
    if (!fuente.startsWith("manual:") || fuente.slice("manual:".length).trim() === "") {
      fail("Sin contadores, source debe empezar por «manual:» seguido del motivo.");
    }
  }
  return { model: null, ...o } as unknown as OrchestratorUsageEvent;
}
