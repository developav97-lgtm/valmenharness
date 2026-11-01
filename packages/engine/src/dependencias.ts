/**
 * La regla de dependencia cumplida: una sola para la ola, la selección y la delegación.
 *
 * Una dependencia está cumplida cuando está **entregada** (el trabajo salió del implementador) e
 * **integrada** en la rama base del proyecto. Entregada se lee del registro; integrada, de git: la
 * rama `valmen/ticket-<slug>` de la dependencia no tiene commits fuera de la rama base.
 *
 * La decisión es pura (`evaluarDependencia`); lo único que toca git es `ramaIntegrada`, que cada
 * lector llama solo cuando la dependencia ya figura entregada.
 */
import { spawnSync } from "node:child_process";

import { dependenciasEnGrafos } from "./materialize.js";
import { type RegistryPaths } from "./discovery.js";

/** Estados que cuentan como entregados: el trabajo ya salió del implementador. */
export const ESTADOS_ENTREGADOS = [
  "awaiting_user_tests",
  "in_qa",
  "qa_approved",
  "closed",
] as const;

export function esEstadoEntregado(estado: string | null | undefined): boolean {
  return (
    estado !== null &&
    estado !== undefined &&
    (ESTADOS_ENTREGADOS as readonly string[]).includes(estado)
  );
}

/**
 * El nombre corto de un ticket: el id sin el tipo, el módulo ni la fecha final.
 * `FEATURE-ENGINE-JORNADA-OLA-20261008` da `jornada-ola`. Un id que no tiene esa forma se usa entero.
 */
export function slugDeTicket(ticketId: string): string {
  const coincide = /^[A-Z]+-[A-Z0-9]+-(.+)-\d{8}$/.exec(ticketId);
  return (coincide?.[1] ?? ticketId).toLowerCase();
}

/** Qué le falta a una dependencia para estar cumplida. */
export type FaltaDeDependencia = "entregar" | "integrar" | null;

export interface DependenciaEvaluada {
  readonly ticketId: string;
  /** El estado en el registro del checkout principal, o `ausente` si el ticket no existe. */
  readonly estado: string;
  readonly cumplida: boolean;
  readonly falta: FaltaDeDependencia;
}

/** Las dependencias declaradas más las que el grafo de cualquier feature declara para el ticket. */
export function dependenciasDelTicket(
  paths: RegistryPaths,
  ticketId: string,
  declaradas: readonly string[] = [],
): string[] {
  return [...new Set([...declaradas, ...dependenciasEnGrafos(paths, ticketId)])];
}

/** La rama de trabajo de un ticket: `valmen/ticket-<slug>`. */
export function ramaDelTicket(ticketId: string): string {
  return `valmen/ticket-${slugDeTicket(ticketId)}`;
}

/**
 * ¿La rama de la dependencia está integrada en la base?
 *
 * Integrada si la rama no existe (ya se quitó, o el ticket se trabajó en el principal), si es
 * ancestro de la base, o si git no responde (un directorio sin repositorio no tiene rama que
 * integrar). No integrada solo si la rama existe y `git merge-base --is-ancestor` dice que no.
 */
export function ramaIntegrada(raiz: string, rama: string, ramaBase: string): boolean {
  const existe = spawnSync(
    "git",
    ["rev-parse", "--verify", "--quiet", `refs/heads/${rama}`],
    {
      cwd: raiz,
      encoding: "utf8",
    },
  );
  if (existe.error !== undefined || existe.status !== 0) return true;
  const ancestro = spawnSync("git", ["merge-base", "--is-ancestor", rama, ramaBase], {
    cwd: raiz,
    encoding: "utf8",
  });
  return ancestro.error !== undefined || ancestro.status !== 1;
}

/**
 * La regla. `estadoPrincipal` es el estado en el registro del checkout principal (`null` si el
 * ticket no existe); `estadoEnWorktree`, el que figura en el registro de su worktree, si se leyó.
 * `integrada` solo importa cuando el principal la ve entregada.
 *
 * - Entregada en el principal: cumplida si está integrada; si no, falta integrar.
 * - Entregada solo en su worktree: falta integrar (el principal no la ve).
 * - Ausente o sin entregar: falta entregar.
 */
export function evaluarDependencia(entrada: {
  readonly ticketId: string;
  readonly estadoPrincipal: string | null;
  readonly estadoEnWorktree?: string | null | undefined;
  readonly integrada: boolean;
}): DependenciaEvaluada {
  const estado = entrada.estadoPrincipal ?? "ausente";
  if (esEstadoEntregado(entrada.estadoPrincipal)) {
    return Object.freeze({
      ticketId: entrada.ticketId,
      estado,
      cumplida: entrada.integrada,
      falta: entrada.integrada ? null : "integrar",
    });
  }
  return Object.freeze({
    ticketId: entrada.ticketId,
    estado,
    cumplida: false,
    falta: esEstadoEntregado(entrada.estadoEnWorktree) ? "integrar" : "entregar",
  });
}

/**
 * `evaluarDependencia` con git leído solo cuando hace falta: cada lector entrega los estados que
 * ya tiene y esta función pregunta a git por la rama únicamente si la dependencia figura entregada.
 */
export function evaluarDependenciaDelRegistro(entrada: {
  readonly raiz: string;
  readonly ramaBase: string;
  readonly ticketId: string;
  readonly estadoPrincipal: string | null;
  readonly estadoEnWorktree?: string | null | undefined;
}): DependenciaEvaluada {
  const integrada = esEstadoEntregado(entrada.estadoPrincipal)
    ? ramaIntegrada(entrada.raiz, ramaDelTicket(entrada.ticketId), entrada.ramaBase)
    : true;
  return evaluarDependencia({ ...entrada, integrada });
}
