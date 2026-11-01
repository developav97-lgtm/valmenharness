/**
 * El brief de subagente lista los comandos de cada fase, en orden y con el id puesto, y trae el
 * traspaso del plan y los criterios cuando la fase es de implementación (C7–C13).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  armarBriefDeSubagente,
  renderBriefDeSubagente,
} from "../packages/engine/src/index.js";
import { crearEntornoOla, type EntornoOla } from "./helpers/ola.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-JOURNEY-ALFA-20261008";
const PLAN_MARCADOR = "MARCADOR-DEL-PLAN-APROBADO";
const CRITERIOS_MARCADOR = "MARCADOR-DE-LOS-CRITERIOS";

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
    plan: `- ${PLAN_MARCADOR}: paso 1 y paso 2.`,
    criterios: `- [ ] ${CRITERIOS_MARCADOR}\n      <!-- verify: manual -->`,
  });
  return renderBriefDeSubagente(
    armarBriefDeSubagente({ project: entorno.project(), ticketId: ID }),
  );
}

/** Verifica que los fragmentos aparezcan en el texto, en ese orden. */
function enOrden(texto: string, fragmentos: readonly string[]): void {
  let desde = 0;
  for (const fragmento of fragmentos) {
    const indice = texto.indexOf(fragmento, desde);
    expect(indice, `«${fragmento}» después de la posición ${desde}`).toBeGreaterThanOrEqual(0);
    desde = indice + fragmento.length;
  }
}

describe("brief de subagente: comandos por fase", () => {
  // C7, C8 y C9: la secuencia exacta de cada fase, con el id puesto.
  it.each([
    [
      "intake",
      [
        `valmen validate --id ${ID}`,
        `valmen transition --id ${ID} --entity ticket --to analyzed`,
        `valmen precheck analysis --id ${ID}`,
        `valmen gate analysis --id ${ID} --evaluator cascade`,
      ],
    ],
    [
      "analyzed",
      [
        `valmen validate --id ${ID}`,
        `valmen transition --id ${ID} --entity ticket --to planned`,
        `valmen precheck plan --id ${ID}`,
        `valmen gate plan --id ${ID} --evaluator cascade`,
      ],
    ],
    [
      "approved",
      [
        `valmen transition --id ${ID} --entity ticket --to in_progress`,
        `valmen gate qa-mechanical --id ${ID} --evaluator command`,
        `valmen add-ai-usage --id ${ID} --source <origen>:<referencia> --confidence <high|medium|low>`,
        "valmen secrets",
        `valmen transition --id ${ID} --entity ticket --to awaiting_user_tests`,
      ],
    ],
  ])("un ticket en %s lista su secuencia de comandos en orden", (estado, comandos) => {
    const texto = brief(estado);
    expect(texto).toContain("Comandos por fase, en orden (con el id y las banderas puestas):");
    enOrden(texto, comandos);
  });
});

describe("brief de subagente: traspaso", () => {
  // C10, C11 y C12: en approved el brief trae el plan, los criterios y el encabezado de subagente nuevo.
  it("un ticket en approved trae el plan, los criterios y el encabezado del subagente nuevo", () => {
    const texto = brief("approved");
    const encabezado =
      "Eres un subagente nuevo de la fase implementación: no heredas la conversación del análisis ni del plan; este brief es tu único traspaso.";
    expect(texto).toContain(encabezado);
    expect(texto.indexOf(encabezado)).toBeLessThan(texto.indexOf("Dónde trabajas:"));
    enOrden(texto, ["Plan aprobado:", PLAN_MARCADOR]);
    enOrden(texto, ["Criterios de aceptación:", CRITERIOS_MARCADOR]);
  });

  // C13: control, un ticket en intake no lleva el traspaso.
  it("un ticket en intake no trae el encabezado ni el bloque del plan aprobado", () => {
    const texto = brief("intake");
    expect(texto).not.toContain("Eres un subagente nuevo");
    expect(texto).not.toContain("Plan aprobado:");
    expect(texto).not.toContain(PLAN_MARCADOR);
  });
});
