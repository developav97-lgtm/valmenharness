/**
 * La compuerta mecánica corre una sola vez cada comando de criterio repetido y agrupa
 * los globs de `ng-test.sh` en una invocación (R-QAG-001, R-QAG-002).
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { evaluateWithCommands } from "../packages/gate-command/src/index.js";
import type { Proposition } from "../packages/gate/src/index.js";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-unico-"));
  writeFileSync(
    join(lab, "ng-test.sh"),
    [
      "const fs = require('node:fs');",
      "const args = process.argv.slice(2);",
      "fs.appendFileSync('invocaciones.log', args.join(' ') + '\\n');",
      "process.exit(args.some((a) => a.includes('falla')) ? 1 : 0);",
    ].join("\n"),
  );
  writeFileSync(
    join(lab, "manage.py"),
    [
      "const fs = require('node:fs');",
      "const etiquetas = process.argv.slice(3);",
      "fs.appendFileSync('invocaciones.log', etiquetas.join(' ') + '\\n');",
      "const falla = etiquetas.some((e) => e.includes('falla'));",
      "console.error(`Ran ${etiquetas.length} tests\\n\\n${falla ? 'FAILED (failures=1)' : 'OK'}`);",
      "process.exit(falla ? 1 : 0);",
    ].join("\n"),
  );
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

function criterio(n: number): Proposition {
  return { id: `criterio_${String(n).padStart(2, "0")}`, kind: "noul", instructions: "se cumple" };
}

function props(n: number): Proposition[] {
  return Array.from({ length: n }, (_, i) => criterio(i + 1));
}

function ng(n: number, ...args: string[]) {
  return {
    propositionId: criterio(n).id,
    command: "node",
    args: ["ng-test.sh", ...args],
    description: `C${n}`,
  };
}

function django(n: number, etiqueta: string) {
  return {
    propositionId: criterio(n).id,
    command: "node",
    args: ["manage.py", "test", etiqueta],
    description: `C${n}`,
  };
}

function invocaciones(): string[] {
  return readFileSync(join(lab, "invocaciones.log"), "utf8").trim().split("\n");
}

function valores(r: ReturnType<typeof evaluateWithCommands>): (number | null | undefined)[] {
  return r.answers.map((a) => (a.kind === "noul" ? a.value : null));
}

describe("comando único y globs de ng-test", () => {
  it("C1: el mismo comando declarado por 17 criterios corre una sola vez", () => {
    const checks = Array.from({ length: 17 }, (_, i) => ng(i + 1, "todas"));
    evaluateWithCommands(props(17), checks, { root: lab });
    expect(invocaciones()).toEqual(["todas"]);
  });

  it("C2: cada criterio del comando repetido recibe su propio resultado", () => {
    const checks = Array.from({ length: 17 }, (_, i) => ng(i + 1, "todas"));
    const r = evaluateWithCommands(props(17), checks, { root: lab });
    expect(r.results.map((x) => x.propositionId)).toEqual(props(17).map((p) => p.id));
    expect(r.results.map((x) => x.description)).toEqual(checks.map((c) => c.description));
    expect(valores(r)).toEqual(Array(17).fill(1));
  });

  it("C3: la duración queda solo en el primer criterio", () => {
    const checks = [ng(1, "todas"), ng(2, "todas"), ng(3, "todas")];
    const r = evaluateWithCommands(props(3), checks, { root: lab });
    expect(r.results[0]?.durationMs).toBeGreaterThan(0);
    expect(r.results.slice(1).map((x) => x.durationMs)).toEqual([0, 0]);
  });

  it("C4: un comando repetido que falla corre una vez y responde 0 en cada criterio", () => {
    const checks = [ng(1, "falla"), ng(2, "falla"), ng(3, "falla")];
    const r = evaluateWithCommands(props(3), checks, { root: lab });
    expect(invocaciones()).toEqual(["falla"]);
    expect(valores(r)).toEqual([0, 0, 0]);
  });

  it("C5: un comando repetido que no se puede ejecutar deja en revisión cada criterio", () => {
    const sinPrograma = (n: number) => ({
      propositionId: criterio(n).id,
      command: "programa-que-no-existe-valmen",
      args: ["x"],
      description: `C${n}`,
    });
    const r = evaluateWithCommands(props(3), [sinPrograma(1), sinPrograma(2), sinPrograma(3)], {
      root: lab,
    });
    expect(valores(r)).toEqual([0.5, 0.5, 0.5]);
    expect(r.results.every((x) => x.environmentFailure !== undefined)).toBe(true);
    expect(r.failures).toEqual([]);
  });

  it("C6: dos criterios manage.py con la misma etiqueta la nombran una sola vez", () => {
    const r = evaluateWithCommands(
      props(3),
      [django(1, "app.T.a"), django(2, "app.T.a"), django(3, "app.T.b")],
      { root: lab },
    );
    expect(invocaciones()).toEqual(["app.T.a app.T.b"]);
    expect(valores(r)).toEqual([1, 1, 1]);
  });

  it("C7: un check que no es de criterio corre una vez por check", () => {
    const fijo = (id: string) => ({
      propositionId: id,
      command: "node",
      args: ["ng-test.sh", "todas"],
      description: id,
    });
    const propositions: Proposition[] = ["fijo_a", "fijo_b"].map((id) => ({
      id,
      kind: "noul",
      instructions: "se cumple",
    }));
    evaluateWithCommands(propositions, [fijo("fijo_a"), fijo("fijo_b")], { root: lab });
    expect(invocaciones()).toEqual(["todas", "todas"]);
  });

  it("C8: dos criterios ng-test con globs distintos corren en una invocación con llaves", () => {
    const r = evaluateWithCommands(props(2), [ng(1, "a/**/*.spec.ts"), ng(2, "b/**/*.spec.ts")], {
      root: lab,
    });
    expect(invocaciones()).toEqual(["{a/**/*.spec.ts,b/**/*.spec.ts}"]);
    expect(valores(r)).toEqual([1, 1]);
  });

  it("C9: si la corrida conjunta falla, cada glob corre en su propia invocación", () => {
    evaluateWithCommands(props(2), [ng(1, "a/*.spec.ts"), ng(2, "falla/*.spec.ts")], { root: lab });
    expect(invocaciones()).toEqual([
      "{a/*.spec.ts,falla/*.spec.ts}",
      "a/*.spec.ts",
      "falla/*.spec.ts",
    ]);
  });

  it("C10: tras la corrida conjunta fallida solo responde 0 el glob que falla", () => {
    const r = evaluateWithCommands(props(3), [ng(1, "a/*.spec.ts"), ng(2, "falla/*.spec.ts"), ng(3, "c/*.spec.ts")], {
      root: lab,
    });
    expect(valores(r)).toEqual([1, 0, 1]);
  });

  it("C11: proyectos distintos corren en invocaciones separadas", () => {
    evaluateWithCommands(
      props(2),
      [ng(1, "a/*.spec.ts", "--project=uno"), ng(2, "b/*.spec.ts", "--project=dos")],
      { root: lab },
    );
    expect(invocaciones().sort()).toEqual(["a/*.spec.ts --project=uno", "b/*.spec.ts --project=dos"]);
  });

  it("C12: un argumento sin comodín corre en su propia invocación", () => {
    evaluateWithCommands(props(3), [ng(1, "todas"), ng(2, "a/*.spec.ts"), ng(3, "b/*.spec.ts")], {
      root: lab,
    });
    expect(invocaciones().sort()).toEqual(["todas", "{a/*.spec.ts,b/*.spec.ts}"].sort());
  });
});
