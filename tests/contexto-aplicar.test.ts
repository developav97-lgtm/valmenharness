/**
 * `valmen contexto --aplicar`: archiva las memorias de corridas cerradas y acorta el índice sin
 * borrar nada (C1–C15 y C19). Todo corre sobre un `home` y un proyecto temporales.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { EXIT_OK } from "../packages/core/src/index.js";
import { contextoCommand } from "../packages/cli/src/contexto.js";
import { cerrarJornada, carpetaDeMemoria, defaultPaths } from "../packages/engine/src/index.js";
import { crearEntornoOla, crearJornada, enJornada, fotoDelArbol, ticketEn } from "./helpers/ola.js";
import type { EntornoOla } from "./helpers/ola.js";

const FEATURE_CERRADA = "feature-cerrada-lab";
const JORNADA_CERRADA = "jornada-cerrada-lab";
const CABECERA = /^<!-- archivado desde: (.+) el (\d{4}-\d{2}-\d{2}) -->\n/;

let entorno: EntornoOla;
let memoria: string;
let indiceOriginal: string;

beforeEach(() => {
  entorno = crearEntornoOla();
  memoria = carpetaDeMemoria(entorno.root, entorno.home);
  mkdirSync(memoria, { recursive: true });
});
afterEach(() => entorno.limpiar());

function escribir(ruta: string, contenido: string): void {
  mkdirSync(join(ruta, ".."), { recursive: true });
  writeFileSync(ruta, contenido, "utf8");
}

function featureEn(slug: string, state: string): void {
  escribir(
    join(entorno.root, ".valmen", "features", slug, "feature.md"),
    `---\nschema_version: 2\nid: ${slug}\ntitle: Feature ${slug}\nstate: ${state}\ncreated: 2026-10-05\nupdated: 2026-10-07\n---\n\n# ${slug}\n`,
  );
}

function entradaDeLargo(archivo: string, largo: number): string {
  const base = `- [Titulo](${archivo}) — `;
  return base + "x".repeat(largo - base.length);
}

/** 100 entradas, 30 archivables, una de 151 caracteres con enlace y una sin vínculo. */
function armarMemoria(extra: string[] = []): void {
  featureEn(FEATURE_CERRADA, "complete");
  ticketEn(entorno.root, "FEATURE-JOURNEY-ALFA-20261008", "intake");
  crearJornada(entorno, [enJornada("FEATURE-JOURNEY-ALFA-20261008", 1)], {
    journeyId: JORNADA_CERRADA,
  });
  cerrarJornada(entorno.project(), {
    journeyId: JORNADA_CERRADA,
    occurredAt: "2026-10-09T12:00:00.000Z",
  });
  const lineas: string[] = [];
  for (let i = 0; i < 30; i++) {
    const nombra = i % 2 === 0 ? FEATURE_CERRADA : JORNADA_CERRADA;
    escribir(join(memoria, `cerrada-${i}.md`), `CUERPO-${i}: corrida cerrada de ${nombra}.\nsegunda línea\n`);
    lineas.push(`- [Cerrada ${i}](cerrada-${i}.md) — corrida terminada`);
  }
  escribir(join(memoria, "dice-cerrada.md"), "CUERPO-X: esta corrida está cerrada.\n");
  lineas.push("- [Dice cerrada](dice-cerrada.md) — cerrada");
  lineas.push(entradaDeLargo("l150.md", 150), entradaDeLargo("l151.md", 151), ...extra);
  while (lineas.length < 100) lineas.push(`- [Otra ${lineas.length}](otra.md) — nota`);
  escribir(join(memoria, "otra.md"), "Nota cualquiera.\n");
  indiceOriginal = `${lineas.join("\n")}\n`;
  escribir(join(memoria, "MEMORY.md"), indiceOriginal);
}

function correr(flags: Record<string, string | true> = {}) {
  return contextoCommand(defaultPaths(entorno.root), { project: "ola-lab", ...flags }, {
    home: entorno.home,
  });
}

function hashDelArbol(): string {
  return createHash("sha256").update(JSON.stringify(fotoDelArbol(entorno.home))).digest("hex");
}

const indice = () => readFileSync(join(memoria, "MEMORY.md"), "utf8");
const entradas = (texto: string) => texto.split("\n").filter((l) => l.startsWith("- ["));
const nombresDelArbol = () => Object.keys(fotoDelArbol(entorno.home)).map((r) => r.split("/").pop());

interface Aplicado {
  archivadas: { archivo: string }[];
  noArchivadas: { archivo: string; motivo: string }[];
  acortadas: number;
}

describe("valmen contexto --aplicar", () => {
  it("C1: cada memoria archivable queda en archivo/ y sale de su lugar", () => {
    armarMemoria();
    expect(correr({ aplicar: true }).exitCode).toBe(EXIT_OK);
    for (let i = 0; i < 30; i++) {
      expect(existsSync(join(memoria, "archivo", `cerrada-${i}.md`))).toBe(true);
      expect(existsSync(join(memoria, `cerrada-${i}.md`))).toBe(false);
    }
  });

  it("C2: la memoria archivada empieza con la línea de origen y su cuerpo queda intacto", () => {
    armarMemoria();
    correr({ aplicar: true });
    const texto = readFileSync(join(memoria, "archivo", "cerrada-4.md"), "utf8");
    const m = CABECERA.exec(texto);
    expect(m?.[1]).toBe("cerrada-4.md");
    expect(texto.slice(m?.[0].length)).toBe(
      `CUERPO-4: corrida cerrada de ${FEATURE_CERRADA}.\nsegunda línea\n`,
    );
  });

  it("C3: el índice reescrito omite las entradas archivadas y conserva el resto", () => {
    armarMemoria();
    correr({ aplicar: true });
    const nuevo = entradas(indice());
    expect(nuevo.some((l) => l.includes("(cerrada-"))).toBe(false);
    expect(nuevo).toHaveLength(70);
    expect(nuevo.some((l) => l.includes("(dice-cerrada.md)"))).toBe(true);
  });

  it("C4: ninguna entrada del índice pasa de 150 caracteres", () => {
    armarMemoria();
    correr({ aplicar: true });
    for (const l of entradas(indice())) expect(l.length).toBeLessThanOrEqual(150);
    expect(entradas(indice()).find((l) => l.includes("(l151.md)"))?.endsWith("…")).toBe(true);
    expect(entradas(indice()).find((l) => l.includes("(l150.md)"))).toBe(entradaDeLargo("l150.md", 150));
  });

  it("C5: una entrada acortada conserva su enlace", () => {
    armarMemoria();
    correr({ aplicar: true });
    expect(entradas(indice()).find((l) => l.includes("(l151.md)"))?.startsWith("- [Titulo](l151.md)")).toBe(true);
  });

  it("C6: ningún archivo de la memoria desaparece del árbol", () => {
    armarMemoria();
    const antes = nombresDelArbol();
    correr({ aplicar: true });
    const despues = nombresDelArbol();
    for (const nombre of antes) expect(despues).toContain(nombre);
  });

  it("C7: el índice previo queda guardado en archivo/MEMORY.antes-<fecha>.md", () => {
    armarMemoria();
    correr({ aplicar: true });
    const previos = readdirSync(join(memoria, "archivo")).filter((n) =>
      /^MEMORY\.antes-\d{4}-\d{2}-\d{2}\.md$/.test(n),
    );
    expect(previos).toHaveLength(1);
    expect(readFileSync(join(memoria, "archivo", previos[0] ?? ""), "utf8")).toBe(indiceOriginal);
  });

  it("C8: la salida muestra la vista previa antes de lo aplicado", () => {
    armarMemoria();
    const salida = correr({ aplicar: true }).stdout;
    const vista = salida.indexOf("Archivables: 30");
    const aplicado = salida.indexOf("Aplicado:");
    expect(vista).toBeGreaterThan(-1);
    expect(aplicado).toBeGreaterThan(vista);
    expect(salida).not.toContain("Vista previa: no se cambió nada.");
  });

  it("C9: un segundo --aplicar no escribe ningún archivo y dice «nada que aplicar»", () => {
    armarMemoria();
    correr({ aplicar: true });
    const antes = hashDelArbol();
    const r = correr({ aplicar: true });
    expect(r.exitCode).toBe(EXIT_OK);
    expect(r.stdout).toContain("nada que aplicar");
    expect(hashDelArbol()).toBe(antes);
  });

  it("C10: una memoria sin vínculo comprobable se conserva en su lugar", () => {
    armarMemoria();
    correr({ aplicar: true });
    expect(existsSync(join(memoria, "dice-cerrada.md"))).toBe(true);
    expect(existsSync(join(memoria, "archivo", "dice-cerrada.md"))).toBe(false);
  });

  it("C11: si archivo/<nombre> existe, la memoria nueva se guarda con sufijo -2 y la vieja queda", () => {
    armarMemoria();
    escribir(join(memoria, "archivo", "cerrada-0.md"), "PREVIA\n");
    correr({ aplicar: true });
    expect(readFileSync(join(memoria, "archivo", "cerrada-0.md"), "utf8")).toBe("PREVIA\n");
    expect(readFileSync(join(memoria, "archivo", "cerrada-0-2.md"), "utf8")).toContain("CUERPO-0");
  });

  it("C12: una entrada con ruta fuera de la memoria no se mueve", () => {
    armarMemoria(["- [Fuera](../fuera.md) — corrida", "- [Abs](/tmp/abs-valmen.md) — corrida"]);
    escribir(join(memoria, "..", "fuera.md"), `corrida de ${FEATURE_CERRADA}\n`);
    const r = correr({ aplicar: true, json: true });
    expect(readFileSync(join(memoria, "..", "fuera.md"), "utf8")).toBe(`corrida de ${FEATURE_CERRADA}\n`);
    expect(existsSync(join(memoria, "archivo", "fuera.md"))).toBe(false);
    expect(indice()).toContain("(../fuera.md)");
    const aplicado = (JSON.parse(r.stdout) as { aplicado: Aplicado }).aplicado;
    expect(aplicado.archivadas.some((a) => a.archivo.includes(".."))).toBe(false);
  });

  /** Una memoria en `sub/` cuyo traslado falla porque `archivo/sub` ya es un archivo. */
  function armarTrasladoFallido(): void {
    escribir(join(memoria, "sub", "falla.md"), `corrida de ${FEATURE_CERRADA}\n`);
    escribir(join(memoria, "archivo", "sub"), "estorba\n");
    armarMemoria(["- [Falla](sub/falla.md) — corrida"]);
  }

  it("C13: si mover una memoria falla, su original sigue en su lugar y en el índice", () => {
    armarTrasladoFallido();
    correr({ aplicar: true });
    expect(readFileSync(join(memoria, "sub", "falla.md"), "utf8")).toBe(`corrida de ${FEATURE_CERRADA}\n`);
    expect(indice()).toContain("(sub/falla.md)");
    expect(existsSync(join(memoria, "archivo", "cerrada-2.md"))).toBe(true);
  });

  it("C14: una memoria cuyo traslado falla sale en noArchivadas con su motivo", () => {
    armarTrasladoFallido();
    const aplicado = (JSON.parse(correr({ aplicar: true, json: true }).stdout) as { aplicado: Aplicado }).aplicado;
    const falla = aplicado.noArchivadas.find((n) => n.archivo === "sub/falla.md");
    expect(falla?.motivo.length).toBeGreaterThan(0);
    expect(aplicado.archivadas).toHaveLength(30);
  });

  it("C15: --aplicar --json trae aplicado con lo archivado y lo acortado", () => {
    armarMemoria();
    const r = correr({ aplicar: true, json: true });
    const informe = JSON.parse(r.stdout) as { aplicado: Aplicado; indice: { entradas: number } };
    expect(informe.indice.entradas).toBe(100);
    expect(informe.aplicado.archivadas).toHaveLength(30);
    expect(informe.aplicado.noArchivadas).toHaveLength(0);
    expect(informe.aplicado.acortadas).toBe(1);
  });

  it("C19: un traslado fallido no cambia el código de salida 0", () => {
    armarTrasladoFallido();
    const r = correr({ aplicar: true });
    expect(r.exitCode).toBe(EXIT_OK);
    expect(r.stdout).toContain("sub/falla.md");
  });
});
