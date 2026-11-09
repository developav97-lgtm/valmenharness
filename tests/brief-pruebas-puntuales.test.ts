/**
 * El brief y las skills piden solo las pruebas del ticket y no repetir sin editar (R-BRF-001,
 * R-BRF-002, R-SPR-002, D-002).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  armarBriefDeSubagente,
  renderBriefDeSubagente,
} from "../packages/engine/src/index.js";
import { crearEntornoOla, ticketEn, type EntornoOla } from "./helpers/ola.js";

const ID = "FEATURE-JOURNEY-ALFA-20261008";
const REPO = process.cwd();

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

/** Brief de un ticket `approved` con los criterios y la configuración dados. */
function briefCon(comandos: readonly string[], config: string): string {
  ticketEn(entorno.root, ID, "approved");
  const ruta = join(entorno.root, "tickets", "2026", ID, "ticket.md");
  const criterios = comandos
    .map((c, i) => `- [ ] C${i + 1}: criterio ${i + 1}.\n      <!-- test: ${c} -->`)
    .join("\n");
  const texto = readFileSync(ruta, "utf8")
    // El plan del fixture nombra vitest: en otro proyecto no puede aparecer.
    .replaceAll("npx vitest run", "el comando del proyecto")
    .replace(
      /## Criterios de aceptación\n[\s\S]*?\n## /,
      `## Criterios de aceptación\n\n${criterios}\n\n## `,
    );
  writeFileSync(ruta, texto);
  writeFileSync(
    join(entorno.root, ".valmen", "config.yaml"),
    `project-id: ola-lab\n${config}`,
  );
  return renderBriefDeSubagente(
    armarBriefDeSubagente({ project: entorno.project(), ticketId: ID }),
  );
}

const skill = (nombre: string): string =>
  readFileSync(join(REPO, "skills", nombre, "SKILL.md"), "utf8");

describe("brief y skills: pruebas puntuales", () => {
  it("R-BRF-001: lista cada comando de los criterios una vez y prohíbe ampliarlo o correr la suite", () => {
    const texto = briefCon(
      [
        "python manage.py test ModInventory.tests.test_x",
        "python manage.py test ModInventory.tests.test_x",
        "python manage.py test ModSales.tests.test_y",
      ],
      "test-commands:\n  - python manage.py test\nfull-suite-commands:\n  - make suite\n",
    );
    const bloque = texto.slice(
      texto.indexOf("Pruebas puntuales del ticket"),
      texto.indexOf("Skills a cargar"),
    );
    // C1: una sola vez
    expect(bloque.split("python manage.py test ModInventory.tests.test_x").length - 1).toBe(
      1,
    );
    expect(bloque).toContain("python manage.py test ModSales.tests.test_y");
    // C2: no el módulo entero
    expect(bloque).toContain("No corras enteros:");
    expect(bloque).toContain("`python manage.py test ModInventory`");
    // C3: ni la suite completa
    expect(texto).toMatch(/No corras `make suite` sin archivos/);
  });

  it("R-BRF-002: pide no repetir sin editar, explica el recibo y no nombra vitest en otro proyecto", () => {
    const texto = briefCon(
      ["./ng-test.sh src/app/a.spec.ts"],
      "test-commands:\n  - ./ng-test.sh\nfull-suite-commands:\n  - ./ng-test.sh --all\n",
    );
    // C4
    expect(texto).toContain("No repitas un comando de prueba sin haber editado archivos");
    // C5
    expect(texto).toContain("reutiliza el recibo aprobado sobre el mismo árbol de código");
    // C6
    expect(texto).not.toContain("npx vitest run");
  });

  it("R-SPR-002: el brief dice que la suite la corre el orquestador al cerrar el sprint", () => {
    const texto = briefCon(["npx vitest run tests/a.test.ts"], "");
    expect(texto).toContain("la corre el orquestador al cerrar el sprint");
  });

  it("R-SPR-002: la skill corrida-orquestada pide la suite al cerrar el sprint, no tras cada ola", () => {
    const t = skill("corrida-orquestada");
    expect(t).toMatch(/Al cerrar el sprint/);
    expect(t).not.toMatch(/Tras integrar la ola/);
  });

  it("la skill pruebas-unitarias pide solo las puntuales y no repetir sin editar", () => {
    const t = skill("pruebas-unitarias");
    expect(t).toMatch(/Solo las pruebas puntuales del ticket/);
    expect(t).toMatch(/No se repite un comando sin haber editado/);
  });

  it("D-002: con full-suite-commands ilegible el brief nombra la suite de forma genérica", () => {
    const texto = briefCon(
      ["npx vitest run tests/a.test.ts"],
      "full-suite-commands:\n  a: b\n",
    );
    expect(texto).toContain("No corras la suite completa del proyecto sin archivos");
  });
});
