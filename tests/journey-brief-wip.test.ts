/**
 * El brief del subagente nombra el paso compuesto de cada fase y manda el commit WIP al cierre
 * de análisis, plan e implementación (FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  armarBriefDeSubagente,
  renderBriefDeSubagente,
} from "../packages/engine/src/index.js";
import { crearEntornoOla, type EntornoOla } from "./helpers/ola.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-JOURNEY-ALFA-20261101";

let entorno: EntornoOla;

beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

function brief(estado: string): string {
  writeFixtureTicket(entorno.root, {
    id: ID,
    workflowStatus: estado,
    type: "FEATURE",
    module: "JOURNEY",
  });
  return renderBriefDeSubagente(
    armarBriefDeSubagente({ project: entorno.project(), ticketId: ID }),
  );
}

describe("brief de subagente: paso compuesto", () => {
  // C14 y C15: la fase se cierra en un paso, con el id y el evaluador puestos.
  it.each([
    ["C14", "intake", "analysis"],
    ["C15", "analyzed", "plan"],
  ])("%s: un ticket en %s nombra el paso compuesto de la fase %s", (_c, estado, fase) => {
    const texto = brief(estado);
    expect(texto).toContain(
      `en un paso: valmen delegation advance --id ${ID} --phase ${fase} --evaluator cascade`,
    );
  });

  it("C16: el contrato de entrega manda el commit WIP al cierre de análisis, plan e implementación", () => {
    const texto = brief("approved");
    const contrato = texto.slice(texto.indexOf("Contrato de entrega:"));
    const linea = contrato.split("\n").find((l) => l.includes("WIP")) ?? "";
    expect(linea).toContain("análisis, plan e implementación");
    expect(linea).toContain("rama del worktree");
    expect(linea).toContain("tickets/index.md");
  });
});
