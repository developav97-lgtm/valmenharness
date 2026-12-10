import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs")>();
  return { ...real, readFileSync: vi.fn(real.readFileSync) };
});

import * as fs from "node:fs";
import { choosePaths, leerTextoEnCopia, listTickets } from "@valmen/engine";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-copia-"));
});
afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

function antiguo(ruta: string): void {
  const hace = new Date(Date.now() - 60_000);
  utimesSync(ruta, hace, hace);
}
function lecturasDe(ruta: string): number {
  return vi.mocked(fs.readFileSync).mock.calls.filter((c) => c[0] === ruta).length;
}

describe("copia de lectura del texto", () => {
  it("C6: una lectura repetida sin cambios no vuelve a leer el archivo", () => {
    const ruta = join(lab, "a.md");
    writeFileSync(ruta, "uno");
    antiguo(ruta);
    expect(leerTextoEnCopia(ruta)).toBe("uno");
    const antes = lecturasDe(ruta);
    expect(leerTextoEnCopia(ruta)).toBe("uno");
    expect(lecturasDe(ruta)).toBe(antes);
  });
  it("C7: un archivo modificado devuelve el texto nuevo", () => {
    const ruta = join(lab, "b.md");
    writeFileSync(ruta, "uno");
    antiguo(ruta);
    expect(leerTextoEnCopia(ruta)).toBe("uno");
    writeFileSync(ruta, "tres cosas");
    antiguo(ruta);
    expect(leerTextoEnCopia(ruta)).toBe("tres cosas");
  });
  it("C8: reescrito con el mismo tamaño dentro de 2 s devuelve el texto nuevo", () => {
    const ruta = join(lab, "c.md");
    writeFileSync(ruta, "aaaa");
    expect(leerTextoEnCopia(ruta)).toBe("aaaa");
    writeFileSync(ruta, "bbbb");
    expect(leerTextoEnCopia(ruta)).toBe("bbbb");
  });
  it("C9: listTickets devuelve las mismas filas con y sin copia", () => {
    cpSync(join(import.meta.dirname, "fixtures", "saicloud", "tickets"), join(lab, "tickets"), {
      recursive: true,
    });
    const paths = choosePaths(lab);
    const sin = listTickets(paths, { copia: false });
    const con1 = listTickets(paths, { copia: true });
    const con2 = listTickets(paths, { copia: true });
    expect(sin.length).toBeGreaterThan(50);
    expect(con1).toEqual(sin);
    expect(con2).toEqual(sin);
    expect(readdirSync(lab).length).toBeGreaterThan(0);
    expect(readFileSync).toBeDefined();
  });
});
