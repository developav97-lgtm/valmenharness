/**
 * Qué tickets de un tramo pueden empezar y cuáles esperan (R-DEP-001, R-DEP-002).
 *
 * El plan y el brief del tramo cuentan una dependencia solo cuando está entregada e integrada en la
 * rama base: la misma regla que la ola, la selección y la delegación (`dependencias.ts`). Solo lectura.
 */
import { parseTicket } from "@valmen/core";

import {
  type FaltaDeDependencia,
  dependenciasDelTicket,
  esEstadoEntregado,
  evaluarDependenciaDelRegistro,
} from "./dependencias.js";
import { findTicket } from "./discovery.js";
import {
  type WorktreeDeGit,
  esWorktreeDelTicket,
  estadoDelTicketEnWorktree,
  listarWorktreesDeGit,
} from "./journey-wave.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { ramaBaseDelProyecto } from "./rama-base.js";

export interface DependenciaDeTramo {
  readonly ticketId: string;
  readonly estado: string;
  /** `null` si ya está cumplida. */
  readonly falta: FaltaDeDependencia;
}

export interface TicketListo {
  readonly ticketId: string;
  /** Sus dependencias, todas cumplidas: entregadas e integradas. */
  readonly dependencias: readonly DependenciaDeTramo[];
}

export interface TicketEnEspera {
  readonly ticketId: string;
  /** `entregar` si alguna dependencia no salió del implementador; si no, `integrar`. */
  readonly falta: "entregar" | "integrar";
  readonly ramaBase: string;
  readonly dependencias: readonly DependenciaDeTramo[];
}

export interface DisponibilidadDeTramo {
  readonly listos: readonly TicketListo[];
  readonly enEspera: readonly TicketEnEspera[];
}

function estadoPrincipal(project: AuthorizedProject, ticketId: string): string | null {
  const ubicado = findTicket(project.paths, ticketId);
  if (ubicado === undefined) return null;
  return String(parseTicket(ubicado.text).fields.workflow_status ?? "") || null;
}

/**
 * Parte los tickets en listos (todas sus dependencias cumplidas) y en espera. Un ticket ya entregado
 * no empieza: no aparece en ninguno. `worktrees` es una costura de prueba.
 */
export function disponibilidadDeTramo(
  project: AuthorizedProject,
  ticketIds: readonly string[],
  worktrees?: readonly WorktreeDeGit[],
): DisponibilidadDeTramo {
  const vivos = worktrees ?? listarWorktreesDeGit(project.root).worktrees;
  const ramaBase = ramaBaseDelProyecto(project.root);
  const listos: TicketListo[] = [];
  const enEspera: TicketEnEspera[] = [];
  for (const ticketId of ticketIds) {
    if (esEstadoEntregado(estadoPrincipal(project, ticketId))) continue;
    const dependencias = dependenciasDelTicket(project.paths, ticketId).map(
      (dependencia): DependenciaDeTramo => {
        const worktree = vivos.find((item) =>
          esWorktreeDelTicket(item, project.root, dependencia),
        );
        const evaluada = evaluarDependenciaDelRegistro({
          raiz: project.root,
          ramaBase,
          ticketId: dependencia,
          estadoPrincipal: estadoPrincipal(project, dependencia),
          estadoEnWorktree:
            worktree === undefined
              ? null
              : estadoDelTicketEnWorktree(
                  worktree.path,
                  project.paths.ticketsDir,
                  dependencia,
                ),
        });
        return { ticketId: dependencia, estado: evaluada.estado, falta: evaluada.falta };
      },
    );
    const sinCumplir = dependencias.filter((d) => d.falta !== null);
    if (sinCumplir.length === 0) listos.push({ ticketId, dependencias });
    else
      enEspera.push({
        ticketId,
        falta: sinCumplir.some((d) => d.falta === "entregar") ? "entregar" : "integrar",
        ramaBase,
        dependencias,
      });
  }
  return { listos, enEspera };
}

/**
 * Las líneas de «Listos» y «En espera», una por ticket. El brief nombra las dependencias; el plan
 * (`conDependencias: false`) solo el ticket y lo que falta, para no repetir ids que ya no están en él.
 */
export function lineasDeDisponibilidad(
  d: DisponibilidadDeTramo,
  conDependencias = true,
): {
  readonly listos: string[];
  readonly enEspera: string[];
} {
  const sinCumplir = (t: TicketEnEspera): string =>
    t.dependencias
      .filter((x) => x.falta !== null)
      .map((x) => `${x.ticketId} (${x.estado})`)
      .join(", ");
  return {
    listos: d.listos.map((t) =>
      !conDependencias
        ? t.ticketId
        : t.dependencias.length === 0
          ? `${t.ticketId}: sin dependencias`
          : `${t.ticketId}: ${t.dependencias
              .map(
                (x) =>
                  `${x.ticketId} cumplida${x.estado === "awaiting_user_tests" ? ", espera prueba del PO" : ""}`,
              )
              .join("; ")}`,
    ),
    enEspera: d.enEspera.map((t) =>
      !conDependencias
        ? `${t.ticketId} (falta ${t.falta === "integrar" ? `integrar en ${t.ramaBase}` : "entregar"})`
        : t.falta === "integrar"
          ? `${t.ticketId}: falta integrar en ${t.ramaBase} (${sinCumplir(t)})`
          : `${t.ticketId}: falta entregar (${sinCumplir(t)})`,
    ),
  };
}
