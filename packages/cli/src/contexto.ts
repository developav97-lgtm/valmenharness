/**
 * `valmen contexto [--project <id>] [--memory-dir <ruta>] [--aplicar] [--json]`: vista previa del
 * contexto fijo en tokens y del índice de memoria; con `--aplicar` archiva sin borrar. La lógica vive en el motor (`contexto.ts`).
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { EXIT_OK, toFailure } from "@valmen/core";
import {
  type RegistryPaths,
  type ResultadoAplicar,
  aplicarRevision,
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

/** `YYYY-MM-DD` en hora local. */
function hoyLocal(): string {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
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
    const textoIndice = existsSync(rutaIndice) ? readFileSync(rutaIndice, "utf8") : null;
    const indice =
      textoIndice !== null
        ? revisarIndice({
            indice: textoIndice,
            memoryDir,
            featuresCompletas: listFeatures(paths.root)
              .filter((f) => f.invalid === null && f.state === "complete")
              .map((f) => f.id),
            jornadasCerradas: readJourneys(proyecto)
              .filter((j) => j.closedAt !== undefined)
              .map((j) => j.journeyId),
          })
        : null;
    const aplicado: ResultadoAplicar | null =
      flags["aplicar"] === true && indice !== null && textoIndice !== null
        ? aplicarRevision({
            memoryDir,
            indice: textoIndice,
            revision: indice,
            fecha: hoyLocal(),
          })
        : null;
    if (flags["json"] === true) {
      const informe = {
        ...fijo,
        indice,
        ...(flags["aplicar"] === true ? { aplicado } : {}),
      };
      return {
        stdout: `${JSON.stringify(informe, null, 2)}\n`,
        stderr: "",
        exitCode: EXIT_OK,
      };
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
    if (flags["aplicar"] !== true) {
      lineas.push("Vista previa: no se cambió nada.");
    } else if (
      aplicado === null ||
      (aplicado.archivadas.length === 0 &&
        aplicado.noArchivadas.length === 0 &&
        aplicado.acortadas === 0)
    ) {
      lineas.push("Aplicado: nada que aplicar.");
    } else {
      lineas.push(
        `Aplicado: ${aplicado.archivadas.length} archivadas en archivo/ (nada se borró), ${aplicado.acortadas} entradas acortadas.`,
      );
      for (const n of aplicado.noArchivadas)
        lineas.push(`  no archivada: ${n.archivo} (${n.motivo})`);
    }
    return { stdout: `${lineas.join("\n")}\n`, stderr: "", exitCode: EXIT_OK };
  } catch (caught) {
    const failure = toFailure(caught);
    return { stdout: "", stderr: `${failure.message}\n`, exitCode: failure.exitCode };
  }
}
