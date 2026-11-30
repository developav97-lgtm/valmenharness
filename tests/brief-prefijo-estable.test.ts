/**
 * El brief de subagente arranca con un prefijo idéntico para todo ticket del proyecto, pensado para
 * la caché de prompts (R-CACHE-001), y la skill de la corrida orquestada manda esperar la
 * notificación de fin de cada subagente (R-CACHE-002).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  SEPARADOR_DEL_TICKET,
  armarBriefDeSubagente,
  renderBriefDeSubagente,
} from "../packages/engine/src/index.js";
import { crearEntornoOla, type EntornoOla } from "./helpers/ola.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ALFA = "FEATURE-JOURNEY-ALFA-20261008";
const BETA = "BUGFIX-JOURNEY-BETA-20261009";
const SEG = "SECURITY-JOURNEY-GAMMA-20261010";

let entorno: EntornoOla;

beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

function brief(id: string, estado: string, type = "FEATURE", title?: string): string {
  writeFixtureTicket(entorno.root, {
    id,
    workflowStatus: estado,
    type,
    module: "JOURNEY",
    ...(title === undefined ? {} : { title }),
    plan: `- MARCADOR-PLAN-${id}: paso 1.`,
    criterios: `- [ ] MARCADOR-CRITERIO-${id}\n      <!-- test: npx vitest run tests/uno.test.ts -->`,
  });
  return renderBriefDeSubagente(armarBriefDeSubagente({ project: entorno.project(), ticketId: id }));
}

function partir(texto: string): { prefijo: string; sufijo: string } {
  const i = texto.indexOf(SEPARADOR_DEL_TICKET);
  expect(i, "el brief lleva el separador").toBeGreaterThan(0);
  return { prefijo: texto.slice(0, i), sufijo: texto.slice(i) };
}

describe("brief: prefijo estable", () => {
  it("C1: dos tickets distintos comparten el prefijo byte a byte", () => {
    const a = partir(brief(ALFA, "approved", "FEATURE", "Título alfa"));
    const b = partir(brief(BETA, "approved", "BUGFIX", "Título beta"));
    expect(a.prefijo).toBe(b.prefijo);
    expect(a.sufijo).not.toBe(b.sufijo);
  });

  it("C2: el prefijo es el mismo en intake y en approved", () => {
    const a = partir(brief(ALFA, "intake"));
    const b = partir(brief(BETA, "approved"));
    expect(a.prefijo).toBe(b.prefijo);
  });

  it("C3: el prefijo no lleva id, título ni ruta del worktree", () => {
    const texto = brief(ALFA, "approved", "FEATURE", "Título-único-del-ticket");
    const { prefijo } = partir(texto);
    expect(prefijo).not.toContain(ALFA);
    expect(prefijo).not.toContain("Título-único-del-ticket");
    expect(prefijo).not.toContain("worktrees/");
    expect(prefijo).toContain("Contrato de entrega:");
    expect(prefijo).toContain("Lo que NO haces:");
  });

  it("C4: tras el separador vienen en orden id, estado, plan, criterios y tabla de comandos", () => {
    const sufijo = partir(brief(ALFA, "approved")).sufijo;
    let desde = 0;
    for (const f of [
      ALFA,
      "Estado: approved",
      "Plan aprobado:",
      `MARCADOR-PLAN-${ALFA}`,
      "Criterios de aceptación:",
      `MARCADOR-CRITERIO-${ALFA}`,
      "Comandos por fase, en orden",
    ]) {
      const i = sufijo.indexOf(f, desde);
      expect(i, `«${f}» tras la posición ${desde}`).toBeGreaterThanOrEqual(0);
      desde = i + f.length;
    }
  });

  it("C6: el bloque SECURITY queda después del separador", () => {
    const texto = brief(SEG, "approved", "SECURITY");
    expect(texto.indexOf("Ticket SECURITY — solo persona")).toBeGreaterThan(
      texto.indexOf(SEPARADOR_DEL_TICKET),
    );
    expect(partir(texto).prefijo).not.toContain("SECURITY");
  });
});

describe("skill corrida-orquestada: espera de notificaciones", () => {
  const skill = readFileSync(join(__dirname, "..", "skills/corrida-orquestada/SKILL.md"), "utf8");

  it("C7: manda esperar la notificación de fin de cada subagente", () => {
    expect(skill).toMatch(/espera[^\n]*notificaci[oó]n de fin de cada (uno|subagente)/i);
  });

  it("C8: prohíbe repetir `journey next --wave` y leer el estado mientras corren", () => {
    expect(skill).toMatch(/no repite `valmen journey next --wave`/);
    expect(skill).toMatch(/ni lee su estado/);
  });
});
