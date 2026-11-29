/**
 * Consumo del orquestador de una jornada: un JSONL append-only aparte.
 *
 * `.valmen/journeys/consumo.jsonl` guarda un evento por sesión y tramo. No toca
 * `events.jsonl` ni el `## Consumo de IA` de ningún ticket: una sesión con números es de
 * la jornada o de un ticket, y las dos guardas lo impiden (R-CONS-002).
 */
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import {
  EXIT_INVARIANT,
  MutationLock,
  ensureSecurePath,
  fail,
  orchestratorUsageEventId,
  validateOrchestratorUsage,
  ORCHESTRATOR_USAGE_KIND,
  type OrchestratorUsageEvent,
} from "@valmen/core";

import { type RegistryPaths } from "./discovery.js";
import { sessionNumbersAnywhere } from "./append.js";

export interface ProyectoDeConsumo {
  readonly root: string;
  readonly paths: RegistryPaths;
}

export interface ConsumoDeOrquestadorInput {
  readonly journeyId: string;
  readonly tramo: number;
  readonly sessionReference: string;
  readonly model?: string | null;
  readonly input: number | null;
  readonly output: number | null;
  readonly cacheRead: number | null;
  readonly cacheWrite: number | null;
  readonly source: string;
  readonly occurredAt: string;
  readonly receivedAt?: string;
}

export function orchestratorUsagePath(root: string): string {
  return join(root, ".valmen", "journeys", "consumo.jsonl");
}

function leer(root: string): OrchestratorUsageEvent[] {
  const path = orchestratorUsagePath(root);
  ensureSecurePath(root, path, { allowMissing: true });
  let texto: string;
  try {
    texto = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  return texto
    .split("\n")
    .filter((linea) => linea.trim() !== "")
    .map((linea) => validateOrchestratorUsage(JSON.parse(linea)));
}

const conNumeros = (e: { input: number | null }): boolean => e.input !== null;

/** Anexa el consumo de una sesión orquestadora; idempotente ante el mismo hecho. */
export function registrarConsumoDeOrquestador(
  project: ProyectoDeConsumo,
  input: ConsumoDeOrquestadorInput,
): { readonly event: OrchestratorUsageEvent; readonly appended: boolean } {
  return MutationLock.run(project.root, () => {
    const eventId = orchestratorUsageEventId(input.journeyId, input.tramo, input.sessionReference);
    const historia = leer(project.root);
    const candidato = {
      kind: ORCHESTRATOR_USAGE_KIND,
      version: 1 as const,
      eventId,
      journeyId: input.journeyId,
      tramo: input.tramo,
      sessionReference: input.sessionReference,
      model: input.model ?? null,
      input: input.input,
      output: input.output,
      cacheRead: input.cacheRead,
      cacheWrite: input.cacheWrite,
      source: input.source,
      occurredAt: input.occurredAt,
      receivedAt: input.receivedAt ?? new Date().toISOString(),
      cursor: historia.length + 1,
    };
    const evento = validateOrchestratorUsage(candidato);

    const conocido = historia.find((e) => e.eventId === eventId);
    if (conocido !== undefined) {
      const igual = (["model", "input", "output", "cacheRead", "cacheWrite", "source", "occurredAt"] as const).every(
        (k) => conocido[k] === evento[k],
      );
      if (!igual) fail(`El eventId «${eventId}» ya existe con contenido distinto.`, EXIT_INVARIANT);
      return { event: conocido, appended: false };
    }

    if (conNumeros(evento)) {
      const dueno = sessionNumbersAnywhere(project.paths, input.sessionReference);
      if (dueno !== null) {
        fail(
          `La sesión «${input.sessionReference}» ya tiene números de consumo en ${dueno}: ` +
            "es de un ticket y no se carga también a la jornada.",
          EXIT_INVARIANT,
        );
      }
    }

    const path = orchestratorUsagePath(project.root);
    ensureSecurePath(project.root, path, { allowMissing: true });
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(path, `${JSON.stringify(evento)}\n`, { mode: 0o644 });
    return { event: evento, appended: true };
  });
}

/** Lee el consumo del orquestador, de una jornada o de todas. */
export function consumoDeOrquestador(
  project: ProyectoDeConsumo,
  journeyId?: string,
): readonly OrchestratorUsageEvent[] {
  const todos = leer(project.root);
  return journeyId === undefined ? todos : todos.filter((e) => e.journeyId === journeyId);
}

/** Las `sessionReference` que ya tienen números como sesión de una jornada. */
export function sesionesDeOrquestador(root: string): readonly string[] {
  return [...new Set(leer(root).filter(conNumeros).map((e) => e.sessionReference))];
}

/** La jornada que tiene esta sesión con números, o `null`. */
export function jornadaDeSesion(root: string, sessionReference: string): string | null {
  return (
    leer(root).find((e) => conNumeros(e) && e.sessionReference === sessionReference)?.journeyId ?? null
  );
}
