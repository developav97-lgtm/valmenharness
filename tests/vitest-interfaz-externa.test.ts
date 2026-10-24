/**
 * El módulo temporal de `ejecutarInterfaz` no pasa por vite.
 *
 * `ejecutarInterfaz` (`scripts/verificar-interfaz.mjs`) escribe la interfaz entera en un
 * `valmen-interfaz-<pid>-<uuid>.mjs` por vista y lo importa. Bajo vitest ese `import()` iba por
 * vite-node: el proceso principal transformaba cada copia (~2,5 MB más su mapa) y la retenía en
 * su grafo de módulos. Con unas 280 copias por corrida, `npx vitest run` superaba el heap por
 * defecto (medido el 2026-10-23: 852 módulos, 723 MB de código transformado y 451 MB de mapas
 * al final de la suite). Importado de forma nativa, vive en el worker y se libera con él.
 *
 * Un módulo que pasó por la transformación SSR de vite recibe `__vite_ssr_import_meta__` como
 * parámetro; uno importado de forma nativa no lo ve.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-sonda-interfaz-"));
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
  delete (globalThis as { PASO_POR_VITE?: boolean }).PASO_POR_VITE;
});

describe("ejecutarInterfaz bajo vitest", () => {
  it("importa el módulo de la vista de forma nativa, sin dejarlo en el grafo de vite", async () => {
    const html = join(lab, "index.html");
    writeFileSync(
      html,
      '<html><body><script type="module">\n' +
        'globalThis.PASO_POR_VITE = typeof __vite_ssr_import_meta__ !== "undefined";\n' +
        "function renderMarkdown(texto) { return texto; }\n" +
        "</script></body></html>\n",
      "utf8",
    );

    const resultado = await ejecutarInterfaz(html);

    expect(resultado.fallos).toEqual([]);
    expect((globalThis as { PASO_POR_VITE?: boolean }).PASO_POR_VITE).toBe(false);
  });
});
