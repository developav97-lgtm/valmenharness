/**
 * `valmen journey report --id <jornada> [--project <id>]`.
 *
 * El reporte final de la corrida (R-COR-007): qué quedó implementado, cómo funciona, cómo
 * revisarlo, las decisiones del agente, los REVIEW resueltos y lo que espera a una persona. Es de
 * solo lectura: no guarda el reporte, no mueve tickets ni cierra la jornada.
 */
import { armarReporteDeJornada, renderReporteDeJornada } from "@valmen/engine";
import { EXIT_OK, EXIT_SCHEMA, toFailure, withAccessMode } from "@valmen/core";

import { type CommandResult, proyectoDeLaOla } from "./commands.js";

export const USO_DE_REPORT = "journey report --id <jornada> [--project <id>]";

/** Solo ids de jornada (`JOR-…`), como `journey handoff`. */
const ID_DE_JORNADA = /^JOR-[A-Za-z0-9][A-Za-z0-9._:-]{0,123}$/;

export interface OpcionesDeReporte {
  readonly home?: string;
  readonly root?: string;
}

const falla = (stderr: string, exitCode: number): CommandResult => ({
  stdout: "",
  stderr: `${stderr}\n`,
  exitCode,
});

export function journeyReportCommand(
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDeReporte = {},
): CommandResult {
  const id = flags["id"];
  if (typeof id !== "string" || !ID_DE_JORNADA.test(id)) {
    return falla(
      `journey report requiere --id con el id de una jornada (JOR-…).\nUso: ${USO_DE_REPORT}`,
      EXIT_SCHEMA,
    );
  }
  try {
    const project = proyectoDeLaOla(flags, opciones);
    return withAccessMode("ask", () => ({
      stdout: renderReporteDeJornada(armarReporteDeJornada({ project, journeyId: id })),
      stderr: "",
      exitCode: EXIT_OK,
    }));
  } catch (caught) {
    const failure = toFailure(caught);
    return falla(failure.message, failure.exitCode);
  }
}
