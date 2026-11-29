/**
 * `valmen worktree prune [--confirm] [--json]`: quita los worktrees de `.claude/worktrees/` ya
 * integrados y limpios, sin mirar si su ticket está cerrado. Sin `--confirm` solo muestra lo que
 * quitaría y el espacio que liberaría; la lógica vive en el motor (`limpieza.ts`).
 */
import {
  type ElementoDeLimpieza,
  type ElementoQuitado,
  type EjecutorDeGit,
  type RegistryPaths,
  aplicarPoda,
  vistaDePoda,
} from "@valmen/engine";
import { EXIT_INVARIANT, EXIT_OK, EXIT_SCHEMA, toFailure } from "@valmen/core";

import { type CommandResult } from "./commands.js";
import { variableDeSesionDeAgente } from "./limpieza.js";

export interface OpcionesDePoda {
  readonly home?: string;
  readonly git?: EjecutorDeGit;
  readonly ahora?: Date;
  readonly procesoVivo?: (pid: number) => boolean;
  /** El entorno donde se busca la marca de una sesión de agente; por defecto el del proceso. */
  readonly env?: Readonly<Record<string, string | undefined>>;
}

function linea(e: ElementoQuitado): string {
  if (e.resultado === "quitado") return `  ${e.ruta}: quitado`;
  if (e.resultado === "error") return `  ${e.ruta}: error: ${e.error ?? "desconocido"}`;
  return e.accion === "quitar"
    ? `  ${e.ruta}: se quitaría (${e.bytes} bytes, tamaño aparente; ${e.motivo})`
    : `  ${e.ruta}: se conserva: ${e.motivo}`;
}

/** `rest` es lo que sigue a `worktree`: el subcomando. */
export function worktreePruneCommand(
  paths: RegistryPaths,
  rest: readonly string[],
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDePoda = {},
): CommandResult {
  if (rest[0] !== "prune") {
    return { stdout: "", stderr: "worktree admite: prune.\n", exitCode: EXIT_SCHEMA };
  }
  const confirmar = flags["confirm"] === true;
  const json = flags["json"] === true;
  const variable = confirmar ? variableDeSesionDeAgente(opciones.env ?? process.env) : null;
  if (variable !== null) {
    return {
      stdout: "",
      stderr: `El retiro lo confirma la persona: valmen worktree prune --confirm no corre en una sesión de agente (${variable} en el entorno). La vista previa sigue disponible: valmen worktree prune.\n`,
      exitCode: EXIT_INVARIANT,
    };
  }
  const peticion = {
    paths,
    ...(opciones.home === undefined ? {} : { home: opciones.home }),
    ...(opciones.git === undefined ? {} : { git: opciones.git }),
    ...(opciones.ahora === undefined ? {} : { ahora: opciones.ahora }),
    ...(opciones.procesoVivo === undefined ? {} : { procesoVivo: opciones.procesoVivo }),
  };
  try {
    const resultado = confirmar
      ? aplicarPoda(peticion)
      : { ...vistaDePoda(peticion), recibo: null, fallos: 0 };
    const exitCode = resultado.fallos > 0 ? EXIT_INVARIANT : EXIT_OK;
    const liberables = (resultado.worktrees as readonly ElementoDeLimpieza[]).filter(
      (w) => w.accion === "quitar",
    );
    const bytes = liberables.reduce((suma, w) => suma + w.bytes, 0);
    if (json) {
      return {
        stdout: `${JSON.stringify({ confirm: confirmar, bytesLiberables: bytes, ...resultado }, null, 2)}\n`,
        stderr: "",
        exitCode,
      };
    }
    const lineas = [
      "Worktrees:",
      ...(resultado.worktrees.length === 0
        ? ["  ninguno"]
        : resultado.worktrees.map((w) => linea(w))),
      confirmar
        ? resultado.recibo === null
          ? "Nada que quitar."
          : `Recibo de recuperación: ${resultado.recibo}`
        : `Vista previa: liberaría ${bytes} bytes (tamaño aparente) en ${liberables.length} worktree(s); no se quitó nada, repite con --confirm para quitarlos.`,
    ];
    return { stdout: `${lineas.join("\n")}\n`, stderr: "", exitCode };
  } catch (caught) {
    const failure = toFailure(caught);
    return { stdout: "", stderr: `${failure.message}\n`, exitCode: failure.exitCode };
  }
}
