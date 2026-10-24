/**
 * Los alias de `vitest.config.ts` salen de recorrer `packages/`.
 *
 * Finder deja un `packages/.DS_Store`, y el recorrido lo trataba como paquete: pedía
 * `realpathSync(".DS_Store/src/index.ts")` y la suite entera no arrancaba (ENOTDIR).
 * Solo cuenta como paquete un directorio con `src/index.ts`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { aliasDePaquetes } from "../vitest.config.js";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-vitest-config-"));
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("aliasDePaquetes", () => {
  it("ignora un archivo suelto en packages/ (el .DS_Store de Finder) y un directorio sin src/", () => {
    mkdirSync(join(lab, "core", "src"), { recursive: true });
    writeFileSync(join(lab, "core", "src", "index.ts"), "export {};\n", "utf8");
    writeFileSync(join(lab, ".DS_Store"), "x", "utf8");
    mkdirSync(join(lab, "sin-src"));

    const alias = aliasDePaquetes(lab);

    expect(alias.map((a) => a.find)).toEqual(["@valmen/core"]);
  });

  it("los paquetes reales del repositorio siguen teniendo su alias al src", () => {
    const alias = aliasDePaquetes();
    const nombres = alias.map((a) => a.find);
    expect(nombres).toContain("@valmen/core");
    expect(nombres).toContain("@valmen/engine");
    for (const a of alias) expect(a.replacement).toMatch(/[/\\]src[/\\]index\.ts$/);
  });
});
