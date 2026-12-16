/**
 * El contrato de `VALMEN_PRUEBAS_DESTINO` y la guía de pruebas por equipo (R-TOR-002, R-ERP-001).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const leer = (ruta: string): string => readFileSync(join(process.cwd(), ruta), "utf8");

describe("contrato de pruebas por equipo", () => {
  it("C5: la skill pruebas-unitarias documenta VALMEN_PRUEBAS_DESTINO y que sin ella corre en local", () => {
    const skill = leer(".valmen/skills/pruebas-unitarias/SKILL.md");
    expect(skill).toContain("VALMEN_PRUEBAS_DESTINO");
    expect(skill).toMatch(/sin la variable corre en local/);
  });

  it("C9: docs/08-ADOPCION.md trae la sección de pruebas por equipo con los perfiles torre y local", () => {
    const doc = leer("docs/08-ADOPCION.md");
    expect(doc).toMatch(/^## \d+\. Pruebas por equipo/m);
    expect(doc).toContain("VALMEN_PRUEBAS_DESTINO");
    expect(doc).toMatch(/Perfil torre/);
    expect(doc).toMatch(/Perfil local/);
    expect(doc).toContain("destino: torre");
    expect(doc).toContain("destino: local");
  });
});
