/**
 * El recibo guarda la cola de salida sin secuencias de terminal ni progreso (R-REC-001).
 *
 * 1. Colores y cursor ANSI no llegan al recibo (C1).
 * 2. Una línea de progreso sobrescrita con `\r` queda en su último estado y el
 *    resumen del runner sigue al final (C2).
 * 3. Un `\r\n` es un salto de línea y no borra texto (C3).
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runCommandCheck } from "../packages/gate-command/src/index.js";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-cola-"));
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

function correr(salida: string) {
  return runCommandCheck(
    {
      propositionId: "criterio_01",
      command: "node",
      args: ["-e", `process.stdout.write(${JSON.stringify(salida)})`],
      description: "prueba",
    },
    { root: lab },
  );
}

describe("la cola del recibo sale limpia", () => {
  it("C1: sin secuencias de escape de terminal", () => {
    const r = correr("\x1b[32m✓\x1b[0m listo\x1b[2K\x1b[1A\x1b]0;titulo\x07 fin\n");
    expect(r.stdout).not.toContain("\x1b");
    expect(r.stdout).toContain("✓ listo");
    expect(r.stdout).toContain("fin");
  });

  it("C2: el progreso con retorno de carro queda en su último estado y el resumen sigue al final", () => {
    const resumen = "Tests  3 passed (3)\n";
    const r = correr("progreso 10%\rprogreso 50%\rprogreso 100%\n" + resumen);
    expect(r.stdout).not.toContain("\r");
    expect(r.stdout).not.toContain("10%");
    expect(r.stdout).toContain("progreso 100%");
    expect(r.stdout.endsWith(resumen)).toBe(true);
  });

  it("C3: \\r\\n es un salto de línea y no borra texto", () => {
    const r = correr("uno\r\ndos\r\ntres\r\n");
    expect(r.stdout).toBe("uno\ndos\ntres\n");
  });
});
