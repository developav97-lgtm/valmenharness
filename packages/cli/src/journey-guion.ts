/**
 * `valmen journey tests-guide` y `valmen journey tests-result`.
 *
 * `tests-guide` arma el guion único de pruebas del PO de un sprint o de una delegación (solo
 * lectura). `tests-result` registra en lote lo que el PO declaró en un archivo JSON, con su
 * nombre y su frase literal por ticket.
 */
import { readFileSync } from "node:fs";

import {
  EXIT_INVARIANT,
  EXIT_OK,
  EXIT_SCHEMA,
  toFailure,
  withAccessMode,
} from "@valmen/core";
import {
  type RegistryPaths,
  armarGuionDePruebas,
  registrarResultadosEnLote,
  renderGuionDePruebas,
  ticketsDeLaDelegacion,
  ticketsDelSprint,
} from "@valmen/engine";

import { type CommandResult, proyectoDeLaOla } from "./commands.js";

export const USO_DE_TESTS_GUIDE =
  "journey tests-guide (--feature <slug> --sprint <id> | --delegacion <DEL-…>) [--project <id>]";
export const USO_DE_TESTS_RESULT =
  "journey tests-result --actor <PO> --from <archivo.json> [--project <id>]";

export interface OpcionesDeGuion {
  readonly home?: string;
  readonly root?: string;
  /** Costura de prueba: el registro ya resuelto, sin pasar por el binding del proyecto. */
  readonly paths?: RegistryPaths;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

const falla = (stderr: string, exitCode: number): CommandResult => ({
  stdout: "",
  stderr: `${stderr}\n`,
  exitCode,
});

function registro(
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDeGuion,
): RegistryPaths {
  return opciones.paths ?? proyectoDeLaOla(flags, opciones).paths;
}

export function journeyTestsGuideCommand(
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDeGuion = {},
): CommandResult {
  const feature = flags["feature"];
  const sprint = flags["sprint"];
  const delegacion = flags["delegacion"];
  const porSprint = typeof feature === "string" && typeof sprint === "string";
  const porDelegacion = typeof delegacion === "string";
  if (porSprint === porDelegacion) {
    return falla(
      `journey tests-guide requiere --feature y --sprint, o --delegacion (una de las dos formas).\nUso: ${USO_DE_TESTS_GUIDE}`,
      EXIT_SCHEMA,
    );
  }
  try {
    const paths = registro(flags, opciones);
    return withAccessMode("ask", () => {
      const ids = porSprint
        ? ticketsDelSprint(paths.root, feature as string, sprint as string)
        : ticketsDeLaDelegacion(paths, delegacion as string);
      const texto = renderGuionDePruebas(armarGuionDePruebas({ paths, ticketIds: ids }));
      return { stdout: `${texto}\n`, stderr: "", exitCode: EXIT_OK };
    });
  } catch (caught) {
    const failure = toFailure(caught);
    return falla(failure.message, failure.exitCode);
  }
}

export function journeyTestsResultCommand(
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDeGuion = {},
): CommandResult {
  const actor = flags["actor"];
  const from = flags["from"];
  if (typeof actor !== "string" || actor.trim() === "" || typeof from !== "string") {
    return falla(
      `journey tests-result requiere --actor <PO> y --from <archivo.json>.\nUso: ${USO_DE_TESTS_RESULT}`,
      EXIT_SCHEMA,
    );
  }
  try {
    let entradas: unknown;
    try {
      const bruto = JSON.parse(readFileSync(from, "utf8")) as unknown;
      entradas =
        bruto !== null && typeof bruto === "object" && !Array.isArray(bruto)
          ? (bruto as Record<string, unknown>)["entradas"]
          : bruto;
    } catch {
      return falla(`No se pudo leer ${from} como JSON.`, EXIT_SCHEMA);
    }
    if (!Array.isArray(entradas)) {
      return falla(
        "El archivo debe ser una lista de entradas {id, resultado, frase} o {\"entradas\": [...]}.",
        EXIT_SCHEMA,
      );
    }
    const paths = registro(flags, opciones);
    const resultados = registrarResultadosEnLote({
      paths,
      actor,
      entradas,
      ...(opciones.env === undefined ? {} : { env: opciones.env }),
    });
    const lineas = resultados.map((r) =>
      r.estado === "registrado" ? `${r.id}: registrado` : `${r.id}: ${r.motivo ?? "rechazado"}`,
    );
    const rechazados = resultados.filter((r) => r.estado !== "registrado").length;
    return {
      stdout: `${lineas.join("\n")}\n`,
      stderr: "",
      exitCode: rechazados === 0 ? EXIT_OK : EXIT_INVARIANT,
    };
  } catch (caught) {
    const failure = toFailure(caught);
    return falla(failure.message, failure.exitCode);
  }
}
