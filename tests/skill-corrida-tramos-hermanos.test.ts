/**
 * La skill `corrida-orquestada` con tramos hermanos: la administradora lanza cada tramo, el
 * relevo pasa por `valmen journey relevo` y el resumen del tramo es corto (R-HERM-001,
 * R-HERM-002, R-HERM-003): C1–C9. La skill es texto que un agente obedece: la prueba busca lo
 * que ese texto manda y no ejecuta ningún comando.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const BASE = join(process.cwd(), "skills", "corrida-orquestada");
const aplanar = (t: string): string => t.replace(/\s+/g, " ").replace(/\*\*/g, "");
const sinFrontmatter = (t: string): string => t.replace(/^---\n[\s\S]*?\n---\n/, "");
const seccion = (texto: string, titulo: string): string => {
  const i = texto.indexOf(`## ${titulo}`);
  if (i < 0) return "";
  const resto = texto.slice(i + 3);
  const j = resto.indexOf(" ## ");
  return j < 0 ? texto.slice(i) : texto.slice(i, i + 3 + j);
};

const CUERPO = aplanar(sinFrontmatter(readFileSync(join(BASE, "SKILL.md"), "utf8")));
const REFERENCIA = aplanar(readFileSync(join(BASE, "referencias", "relevo-y-retomar.md"), "utf8"));
const LEER = "`valmen journey relevo --journey <JOR> --leer`";
const ESCRIBIR = "`valmen journey relevo --journey <JOR> --escribir`";

describe("la administradora lanza cada tramo (R-HERM-001)", () => {
  it("C1: el cuerpo manda lanzar cada tramo con el brief de `relevo --leer`", () => {
    const s = seccion(CUERPO, "Relevo y sesión por feature");
    expect(s).toMatch(/La administradora lanza cada tramo/);
    expect(s).toContain(LEER);
  });

  it("C2: el cuerpo dice que un tramo no lanza a otro", () => {
    expect(CUERPO).toContain("un tramo no lanza a otro");
  });

  it("C3: sin permiso para abrir sesiones, el tramo termina con la tarjeta lista para que el PO la acepte", () => {
    const s = seccion(REFERENCIA, "Tramos hermanos");
    expect(s).toMatch(/no deja a la administradora abrir sesiones/);
    expect(s).toMatch(/tarjeta de la sesión siguiente lista para que el PO la acepte/);
  });
});

describe("el resumen del tramo es corto (R-HERM-002)", () => {
  it("C4: el resumen a la administradora tiene 5 líneas como máximo", () => {
    expect(seccion(REFERENCIA, "Tramos hermanos")).toMatch(/resumen[^.]*5 líneas como máximo/);
  });

  it("C5: el resumen nombra tickets cerrados, en pruebas del PO, la decisión que falta y la ruta de `tramo-N.md`", () => {
    const s = seccion(REFERENCIA, "Tramos hermanos");
    const orden = [
      "tickets cerrados",
      "en pruebas del PO",
      "la decisión que falta",
      "`tramo-N.md`",
    ].map((frase) => s.indexOf(frase));
    for (const i of orden) expect(i).toBeGreaterThanOrEqual(0);
  });
});

describe("el relevo pasa por el comando (R-HERM-003)", () => {
  it("C6: un relevo imprevisto por contexto a mitad del tramo pasa por `relevo --escribir`", () => {
    expect(seccion(REFERENCIA, "El relevo")).toMatch(
      /relevo imprevisto por contexto a mitad del tramo[^.]*`valmen journey relevo --journey <JOR> --escribir`/,
    );
  });

  it("C7: la sesión nueva corre `relevo --leer` antes de `journey next --wave`", () => {
    const s = seccion(REFERENCIA, "El relevo");
    const lee = s.indexOf(LEER);
    expect(lee).toBeGreaterThanOrEqual(0);
    expect(s.indexOf("`valmen journey next --wave`")).toBeGreaterThan(lee);
  });

  it("C8: ni el cuerpo ni la referencia mandan escribir `~/.valmen/corridas/<proyecto>-<JORNADA>.md`", () => {
    expect(CUERPO).not.toContain("~/.valmen/corridas");
    expect(REFERENCIA).not.toContain("<proyecto>-<JORNADA>.md");
    expect(REFERENCIA).not.toMatch(/Ruta: `~\/\.valmen\/corridas/);
  });

  it("C9: ni el cuerpo ni la referencia conservan el disparador «tras dos olas, o con unos 300 k»", () => {
    expect(`${CUERPO} ${REFERENCIA}`).not.toMatch(/dos olas/i);
    expect(`${CUERPO} ${REFERENCIA}`).not.toContain("300 k");
  });
});
