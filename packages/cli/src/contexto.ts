/**
 * `valmen contexto [--project <id>] [--memory-dir <ruta>] [--json]`: vista previa, sin escribir, del
 * contexto fijo en tokens y del índice de memoria. La lógica vive en el motor (`contexto.ts`).
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { EXIT_OK, toFailure } from "@valmen/core";
import {
  type RegistryPaths,
  carpetaDeMemoria,
  listFeatures,
  medirContextoFijo,
  readJourneys,
  revisarIndice,
} from "@valmen/engine";

import { type CommandResult, proyectoDeLaOla } from "./commands.js";

export interface OpcionesDeContexto {
  readonly home?: string;
}

export function contextoCommand(
  paths: RegistryPaths,
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDeContexto = {},
): CommandResult {
  const home = opciones.home ?? homedir();
  try {
    const proyecto = proyectoDeLaOla(flags, { home, root: paths.root });
    const memoryDir =
      typeof flags["memory-dir"] === "string"
        ? flags["memory-dir"]
        : carpetaDeMemoria(paths.root, home);
    const fijo = medirContextoFijo({ root: paths.root, home, memoryDir });
    const rutaIndice = join(memoryDir, "MEMORY.md");
    const indice = existsSync(rutaIndice)
      ? revisarIndice({
          indice: readFileSync(rutaIndice, "utf8"),
          memoryDir,
          featuresCompletas: listFeatures(paths.root)
            .filter((f) => f.invalid === null && f.state === "complete")
            .map((f) => f.id),
          jornadasCerradas: readJourneys(proyecto)
            .filter((j) => j.closedAt !== undefined)
            .map((j) => j.journeyId),
        })
      : null;
    if (flags["json"] === true) {
      const informe = { ...fijo, indice };
      return { stdout: `${JSON.stringify(informe, null, 2)}\n`, stderr: "", exitCode: EXIT_OK };
    }
    const lineas = [
      "Contexto fijo:",
      ...(fijo.archivos.length === 0
        ? ["  ninguno"]
        : fijo.archivos.map((a) => `  ${a.ruta}: ~${a.tokens} tokens`)),
      `Total fijo: ~${fijo.totalTokens} tokens`,
    ];
    if (indice === null) {
      lineas.push("Memoria: sin índice de memoria.");
    } else {
      lineas.push(`Memoria: ${indice.entradas} entradas en el índice.`);
      lineas.push(`Entradas de más de 150 caracteres: ${indice.largas.length}`);
      for (const l of indice.largas) {
        lineas.push(`  ${l.archivo}: «${l.titulo}», ${l.largo} caracteres`);
      }
      lineas.push(`Archivables: ${indice.archivables.length}`);
      for (const a of indice.archivables) {
        lineas.push(`  ${a.archivo}: «${a.titulo}» (${a.motivo})`);
      }
    }
    lineas.push("Vista previa: no se cambió nada.");
    return { stdout: `${lineas.join("\n")}\n`, stderr: "", exitCode: EXIT_OK };
  } catch (caught) {
    const failure = toFailure(caught);
    return { stdout: "", stderr: `${failure.message}\n`, exitCode: failure.exitCode };
  }
}
