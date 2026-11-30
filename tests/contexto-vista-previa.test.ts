/**
 * `valmen contexto`: vista previa del contexto fijo y del índice de memoria (R-KCTX-003, C1–C10).
 * Todo corre sobre un `home` y un proyecto temporales: nunca se lee `~/.claude` ni un proyecto real.
 */
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { EXIT_OK, EXIT_SCHEMA } from "../packages/core/src/index.js";
import { contextoCommand } from "../packages/cli/src/contexto.js";
import {
  cerrarJornada,
  carpetaDeMemoria,
  defaultPaths,
} from "../packages/engine/src/index.js";
import { crearEntornoOla, crearJornada, enJornada, fotoDelArbol, ticketEn } from "./helpers/ola.js";
import type { EntornoOla } from "./helpers/ola.js";

const FEATURE_CERRADA = "feature-cerrada-lab";
const JORNADA_CERRADA = "jornada-cerrada-lab";

let entorno: EntornoOla;
let memoria: string;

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

/** Una entrada con el largo exacto pedido (en caracteres de la línea completa). */
function entradaDeLargo(archivo: string, largo: number): string {
  const base = `- [Titulo](${archivo}) — `;
  return base + "x".repeat(largo - base.length);
}

/** El índice y las memorias de la fixture: 100 entradas, 30 de corridas cerradas. */
function armarMemoria(): void {
  featureEn(FEATURE_CERRADA, "complete");
  featureEn("feature-viva-lab", "in_progress");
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
    const archivo = `cerrada-${i}.md`;
    const nombra = i % 2 === 0 ? FEATURE_CERRADA : JORNADA_CERRADA;
    escribir(join(memoria, archivo), `CUERPO-SECRETO-${i}: corrida cerrada de ${nombra}.\n`);
    lineas.push(`- [Cerrada ${i}](${archivo}) — corrida terminada`);
  }
  // Solo dice «cerrada», sin nombrar nada del registro.
  escribir(join(memoria, "dice-cerrada.md"), "CUERPO-SECRETO-X: esta corrida está cerrada.\n");
  lineas.push("- [Dice cerrada](dice-cerrada.md) — cerrada");
  escribir(join(memoria, "viva.md"), "CUERPO-SECRETO-V: sigue feature-viva-lab.\n");
  lineas.push("- [Viva](viva.md) — en curso");
  lineas.push(entradaDeLargo("l150.md", 150), entradaDeLargo("l151.md", 151));
  while (lineas.length < 100) lineas.push(`- [Otra ${lineas.length}](otra.md) — nota`);
  escribir(join(memoria, "otra.md"), "Nota cualquiera.\n");
  escribir(join(memoria, "MEMORY.md"), `${lineas.join("\n")}\n`);
}

function correr(flags: Record<string, string | true> = {}) {
  return contextoCommand(defaultPaths(entorno.root), { project: "ola-lab", ...flags }, {
    home: entorno.home,
  });
}

function hashDelArbol(): string {
  return createHash("sha256")
    .update(JSON.stringify(fotoDelArbol(entorno.home)))
    .digest("hex");
}

interface Informe {
  archivos: { ruta: string; bytes: number; tokens: number }[];
  totalTokens: number;
  indice: {
    entradas: number;
    largas: { titulo: string; largo: number; archivo: string }[];
    archivables: { archivo: string }[];
  } | null;
}

describe("valmen contexto", () => {
  it("C1/C2: cada archivo fijo lleva ceil(bytes/4) y el total es la suma", () => {
    escribir(join(entorno.home, ".claude", "CLAUDE.md"), "a".repeat(401));
    escribir(join(entorno.root, "CLAUDE.md"), "b".repeat(8));
    escribir(join(entorno.root, "AGENTS.md"), "c".repeat(1000));
    escribir(join(memoria, "MEMORY.md"), "- [T](a.md) — h\n");
    const r = correr({ json: true });
    expect(r.exitCode).toBe(EXIT_OK);
    const informe = JSON.parse(r.stdout) as Informe;
    const tokens = (ruta: string) => informe.archivos.find((a) => a.ruta === ruta)?.tokens;
    expect(tokens(join(entorno.home, ".claude", "CLAUDE.md"))).toBe(101);
    expect(tokens(join(entorno.root, "CLAUDE.md"))).toBe(2);
    expect(tokens(join(entorno.root, "AGENTS.md"))).toBe(250);
    expect(tokens(join(memoria, "MEMORY.md"))).toBe(Math.ceil(Buffer.byteLength("- [T](a.md) — h\n") / 4));
    expect(informe.totalTokens).toBe(informe.archivos.reduce((s, a) => s + a.tokens, 0));
    for (const a of informe.archivos) expect(a.tokens).toBe(Math.ceil(a.bytes / 4));
    const texto = correr().stdout;
    expect(texto).toContain("~101 tokens");
    expect(texto).toContain(`Total fijo: ~${informe.totalTokens} tokens`);
  });

  it("C3: señala solo las entradas de más de 150 caracteres", () => {
    armarMemoria();
    const r = JSON.parse(correr({ json: true }).stdout) as Informe;
    expect(r.indice?.largas.map((l) => l.largo)).toEqual([151]);
    expect(r.indice?.largas[0]?.archivo).toBe("l151.md");
    expect(correr().stdout).toContain("151 caracteres");
  });

  it("C4: lista como archivables las 30 memorias de corridas cerradas de 100 entradas", () => {
    armarMemoria();
    const r = JSON.parse(correr({ json: true }).stdout) as Informe;
    expect(r.indice?.entradas).toBe(100);
    expect(r.indice?.archivables).toHaveLength(30);
    expect(r.indice?.archivables.every((a) => /^cerrada-\d+\.md$/.test(a.archivo))).toBe(true);
    expect(correr().stdout).toContain("Archivables: 30");
  });

  it("C5: conserva la memoria que dice «cerrada» sin vínculo, la de una feature viva y la ilegible", () => {
    armarMemoria();
    escribir(
      join(memoria, "MEMORY.md"),
      [
        "- [Dice cerrada](dice-cerrada.md) — cerrada",
        "- [Viva](viva.md) — en curso",
        "- [Falta](no-existe.md) — sin archivo",
      ].join("\n") + "\n",
    );
    const r = JSON.parse(correr({ json: true }).stdout) as Informe;
    expect(r.indice?.archivables).toHaveLength(0);
  });

  it("C6: no escribe nada en home ni en el proyecto", () => {
    armarMemoria();
    const antes = hashDelArbol();
    correr();
    correr({ json: true });
    expect(hashDelArbol()).toBe(antes);
    expect(correr().stdout).toContain("Vista previa: no se cambió nada.");
  });

  it("C7: sin MEMORY.md sale con 0 y dice «sin índice de memoria»", () => {
    escribir(join(entorno.root, "AGENTS.md"), "x");
    const r = correr();
    expect(r.exitCode).toBe(EXIT_OK);
    expect(r.stdout).toContain("sin índice de memoria");
  });

  it("C8: --json emite los mismos archivos y tokens que el texto", () => {
    armarMemoria();
    escribir(join(entorno.root, "AGENTS.md"), "c".repeat(40));
    const texto = correr().stdout;
    const json = JSON.parse(correr({ json: true }).stdout) as Informe;
    expect(json.archivos.length).toBeGreaterThan(0);
    for (const a of json.archivos) expect(texto).toContain(`${a.ruta}: ~${a.tokens} tokens`);
  });

  it("C9: el informe no incluye el cuerpo de ninguna memoria", () => {
    armarMemoria();
    expect(correr().stdout).not.toContain("CUERPO-SECRETO");
    expect(correr({ json: true }).stdout).not.toContain("CUERPO-SECRETO");
  });

  it("C10: sin --project ni project-id sale con 2", () => {
    rmSync(join(entorno.root, ".valmen", "config.yaml"));
    const r = contextoCommand(defaultPaths(entorno.root), {}, { home: entorno.home });
    expect(r.exitCode).toBe(EXIT_SCHEMA);
    expect(r.stderr).toContain("--project");
  });

  it("--memory-dir sustituye la carpeta derivada de la memoria", () => {
    const otra = join(entorno.home, "otra-memoria");
    escribir(join(otra, "MEMORY.md"), "- [T](a.md) — h\n");
    const r = JSON.parse(correr({ json: true, "memory-dir": otra }).stdout) as Informe;
    expect(r.archivos.some((a) => a.ruta === join(otra, "MEMORY.md"))).toBe(true);
  });
});
