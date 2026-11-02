/**
 * La receta del E2E visual por ticket de pantalla en `corrida-orquestada/referencias/cierre.md`
 * (R-E2V-002, R-E2V-003): C16–C18. El texto lo obedece un agente; la prueba no ejecuta nada.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const RUTA = join("skills", "corrida-orquestada", "referencias", "cierre.md");
const COPIA = join(".valmen", "skills", "corrida-orquestada", "referencias", "cierre.md");
const REPO = process.cwd();
const cierre = readFileSync(join(REPO, RUTA), "utf8");
const plano = cierre.replace(/\s+/g, " ");

describe("el E2E visual en la receta de cierre", () => {
  it("C16 la receta manda por ticket capturas en claro, oscuro y 390 px con rutas propias en x-e2e-visual", () => {
    expect(plano).toContain("## 2. El E2E visual de cada ticket de pantalla");
    expect(plano).toContain("`e2e-visual-paths`");
    expect(plano).toMatch(
      /`valmen add-evidence --id <ID> --kind x-e2e-visual --description "claro: <ruta>; oscuro: <ruta>; 390 px: <ruta>" --reference <commit:…>`/,
    );
    expect(plano).toMatch(/tema claro/);
    expect(plano).toMatch(/tema oscuro/);
    expect(plano).toMatch(/390 px de ancho/);
    expect(plano).toMatch(/rutas propias del ticket/);
    expect(plano).toMatch(/sin copiar la descripción de otro ticket/);
  });

  it("C17 la pregunta de ratificación va después del E2E visual", () => {
    const visual = plano.indexOf("x-e2e-visual");
    const pregunta = plano.indexOf("una sola pregunta de ratificación");
    expect(visual).toBeGreaterThanOrEqual(0);
    expect(pregunta).toBeGreaterThan(visual);
    expect(plano).toMatch(
      /solo con la evidencia `x-e2e-visual` de cada ticket de pantalla anexada, una sola pregunta de ratificación/,
    );
  });

  it("C18 la copia de .valmen/skills es idéntica a la del catálogo", () => {
    expect(readFileSync(join(REPO, COPIA), "utf8")).toBe(cierre);
  });
});
