/**
 * `valmen cleanup [--confirm] [--json]`: quita los worktrees ya integrados y los respaldos de `sync`
 * vencidos. Sin `--confirm` solo muestra lo que quitaría; la lógica vive en el motor (`limpieza.ts`).
 */
import {
  type ElementoDeLimpieza,
  type ElementoQuitado,
  type EjecutorDeGit,
  type RegistryPaths,
  aplicarLimpieza,
  vistaDeLimpieza,
} from "@valmen/engine";
import { EXIT_INVARIANT, EXIT_OK, toFailure } from "@valmen/core";

import { type CommandResult } from "./commands.js";

export interface OpcionesDeLimpieza {
  readonly home?: string;
  readonly git?: EjecutorDeGit;
  readonly ahora?: Date;
  /** El entorno donde se busca la marca de una sesión de agente; por defecto el del proceso. */
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/**
 * La variable que delata una sesión de agente (`CLAUDECODE` o `VALMEN_UNATTENDED`), o `null`.
 * Cuenta cualquier valor no vacío, como `assertSesionAtendida` del motor.
 */
export function variableDeSesionDeAgente(
  env: Readonly<Record<string, string | undefined>>,
): string | null {
  for (const variable of ["CLAUDECODE", "VALMEN_UNATTENDED"]) {
    const valor = env[variable];
    if (valor !== undefined && valor !== "") return variable;
  }
  return null;
}

function linea(e: ElementoQuitado): string {
  if (e.resultado === "quitado") return `  ${e.ruta}: quitado`;
  if (e.resultado === "error") return `  ${e.ruta}: error: ${e.error ?? "desconocido"}`;
  return e.accion === "quitar"
    ? `  ${e.ruta}: se quitaría (${e.bytes} bytes, tamaño aparente; ${e.motivo})`
    : `  ${e.ruta}: se conserva: ${e.motivo}`;
}

function seccion(titulo: string, elementos: readonly ElementoDeLimpieza[]): string[] {
  return [`${titulo}:`, ...(elementos.length === 0 ? ["  ninguno"] : elementos.map(linea))];
}

export function cleanupCommand(
  paths: RegistryPaths,
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDeLimpieza = {},
): CommandResult {
  const confirmar = flags["confirm"] === true;
  const json = flags["json"] === true;
  const variable = confirmar ? variableDeSesionDeAgente(opciones.env ?? process.env) : null;
  if (variable !== null) {
    return {
      stdout: "",
      stderr: `La limpieza la confirma la persona: valmen cleanup --confirm no corre en una sesión de agente (${variable} en el entorno). La vista previa sigue disponible: valmen cleanup.\n`,
      exitCode: EXIT_INVARIANT,
    };
  }
  const peticion = {
    paths,
    ...(opciones.home === undefined ? {} : { home: opciones.home }),
    ...(opciones.git === undefined ? {} : { git: opciones.git }),
    ...(opciones.ahora === undefined ? {} : { ahora: opciones.ahora }),
  };
  try {
    const resultado = confirmar
      ? aplicarLimpieza(peticion)
      : { ...vistaDeLimpieza(peticion), recibo: null, fallos: 0 };
    const exitCode = resultado.fallos > 0 ? EXIT_INVARIANT : EXIT_OK;
    if (json) {
      return {
        stdout: `${JSON.stringify({ confirm: confirmar, ...resultado }, null, 2)}\n`,
        stderr: "",
        exitCode,
      };
    }
    const lineas = [
      ...seccion("Worktrees", resultado.worktrees),
      ...seccion("Respaldos de sync", resultado.respaldos),
      confirmar
        ? resultado.recibo === null
          ? "Nada que quitar."
          : `Recibo de recuperación: ${resultado.recibo}`
        : "Vista previa: no se quitó nada; repite con --confirm para quitarlo.",
    ];
    return { stdout: `${lineas.join("\n")}\n`, stderr: "", exitCode };
  } catch (caught) {
    const failure = toFailure(caught);
    return { stdout: "", stderr: `${failure.message}\n`, exitCode: failure.exitCode };
  }
}
