/**
 * El retiro de los worktrees de una jornada (FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129,
 * R-WT-002 y R-WT-003): el relevo y el cierre de la jornada retiran los worktrees integrados y
 * limpios de los tickets entregados, con la misma poda que `valmen worktree prune --confirm`
 * (sin `--force` ni `-D`, con su recibo de recuperación), acotada a los tickets de la jornada.
 *
 * Es automático, así que no pasa por la guarda de agente de `prune --confirm` (D-003) y un fallo
 * del retiro es un aviso, nunca un error que deje el relevo o el cierre a medias (D-004).
 */
import { parseTicket } from "@valmen/core";

import { ESTADOS_ENTREGADOS } from "./dependencias.js";
import { findTicket } from "./discovery.js";
import { type EjecutorDeGit } from "./integration-rules.js";
import { readJourneys } from "./journeys.js";
import { aplicarPoda } from "./limpieza.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { nombresDeWorktree } from "./worktree-git.js";

export interface RetiroDeJornada {
  readonly retirados: readonly { readonly ruta: string; readonly rama: string | null; readonly bytes: number }[];
  readonly conservados: readonly { readonly ruta: string; readonly motivo: string }[];
  readonly errores: readonly { readonly ruta: string; readonly error: string }[];
  readonly bytesLiberados: number;
  readonly recibo: string | null;
  readonly aviso: string | null;
}

export interface RetiroDeJornadaRequest {
  readonly project: AuthorizedProject;
  readonly journeyId: string;
  readonly git?: EjecutorDeGit | undefined;
  readonly home?: string | undefined;
  readonly procesoVivo?: ((pid: number) => boolean) | undefined;
  readonly ahora?: Date | undefined;
}

function estadoDe(project: AuthorizedProject, ticketId: string): string | null {
  const ubicado = findTicket(project.paths, ticketId);
  if (ubicado === undefined) return null;
  try {
    return String(parseTicket(ubicado.text).fields.workflow_status);
  } catch {
    return null;
  }
}

/** Retira los worktrees integrados y limpios de los tickets entregados de la jornada. */
export function retirarWorktreesDeLaJornada(request: RetiroDeJornadaRequest): RetiroDeJornada {
  const { project, journeyId } = request;
  try {
    const jornada = readJourneys(project).find((j) => j.journeyId === journeyId);
    const entregadosPorCarpeta = new Map<string, boolean>();
    for (const t of jornada?.tickets ?? []) {
      let carpeta: string;
      try {
        carpeta = `ticket-${nombresDeWorktree(t.ticketId).slug}`;
      } catch {
        continue;
      }
      const estado = estadoDe(project, t.ticketId);
      entregadosPorCarpeta.set(
        carpeta,
        estado !== null && (ESTADOS_ENTREGADOS as readonly string[]).includes(estado),
      );
    }
    const aplicada = aplicarPoda(
      {
        paths: project.paths,
        ...(request.home === undefined ? {} : { home: request.home }),
        ...(request.git === undefined ? {} : { git: request.git }),
        ...(request.ahora === undefined ? {} : { ahora: request.ahora }),
        ...(request.procesoVivo === undefined ? {} : { procesoVivo: request.procesoVivo }),
      },
      (carpeta) => {
        const entregado = entregadosPorCarpeta.get(carpeta);
        if (entregado === undefined) return "fuera de la jornada";
        return entregado ? null : "ticket sin entregar";
      },
    );
    const retirados = aplicada.worktrees
      .filter((w) => w.resultado === "quitado")
      .map((w) => ({ ruta: w.ruta, rama: w.rama, bytes: w.bytes }));
    return {
      retirados,
      conservados: aplicada.worktrees
        .filter((w) => w.accion === "conservar")
        .map((w) => ({ ruta: w.ruta, motivo: w.motivo })),
      errores: aplicada.worktrees
        .filter((w) => w.resultado === "error")
        .map((w) => ({ ruta: w.ruta, error: w.error ?? "error desconocido" })),
      bytesLiberados: retirados.reduce((suma, w) => suma + w.bytes, 0),
      recibo: aplicada.recibo,
      aviso: null,
    };
  } catch (caught) {
    return {
      retirados: [],
      conservados: [],
      errores: [],
      bytesLiberados: 0,
      recibo: null,
      aviso: `No se revisaron los worktrees: ${caught instanceof Error ? caught.message : String(caught)}`,
    };
  }
}

/** Las líneas de salida del retiro, para el cierre, el relevo y el resumen del tramo. */
export function renderRetiroDeJornada(r: RetiroDeJornada): string[] {
  const lineas: string[] = [];
  if (r.aviso !== null) return [r.aviso];
  lineas.push(`Worktrees retirados: ${r.retirados.length} (${r.bytesLiberados} bytes liberados).`);
  for (const w of r.retirados) lineas.push(`- ${w.ruta}: retirado${w.rama === null ? "" : ` (rama ${w.rama})`}`);
  for (const c of r.conservados) lineas.push(`- ${c.ruta}: se conserva (${c.motivo})`);
  for (const e of r.errores) lineas.push(`- ${e.ruta}: error (${e.error})`);
  if (r.recibo !== null) lineas.push(`Recibo de recuperación: ${r.recibo}`);
  return lineas;
}
