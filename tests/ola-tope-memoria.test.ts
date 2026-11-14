/**
 * El tope de la ola sale de la política o de la memoria de la máquina (R-CAR-003).
 *
 * Tres tickets en paralelo con 8 GB de memoria revientan la máquina: sin tope declarado la ola
 * entrega 2 con menos de 16 GB y 3 desde 16 GB, y dice de dónde sale el número. Con la autonomía
 * encendida manda `autonomous.limits.max-concurrent`. Un `--concurrency` solo puede bajarlo.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyNextCommand } from "../packages/cli/src/commands.js";
import {
  calcularOlaDeJornada,
  renderOlaDeJornada,
} from "../packages/engine/src/journey-wave.js";
import {
  crearEntornoOla,
  crearJornada,
  enJornada,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const GIB = 1024 ** 3;
const IDS = [
  "FEATURE-JOURNEY-ALFA-20261008",
  "FEATURE-JOURNEY-BETA-20261008",
  "FEATURE-JOURNEY-GAMA-20261008",
  "FEATURE-JOURNEY-DELTA-20261008",
  "FEATURE-JOURNEY-EPSILON-20261008",
];
const AHORA = () => new Date("2026-10-08T13:00:00.000Z");

let entorno: EntornoOla;

beforeEach(() => {
  entorno = crearEntornoOla();
  for (const id of IDS) ticketEn(entorno.root, id, "intake");
  crearJornada(
    entorno,
    IDS.map((id, i) => enJornada(id, i + 1)),
  );
});
afterEach(() => entorno.limpiar());

/** Declara la política autónoma con ese tope, con la autonomía encendida o apagada. */
function politica(maxConcurrent: number, enabled = true): void {
  writeFileSync(
    join(entorno.root, ".valmen", "config.yaml"),
    [
      "project-id: ola-lab",
      "autonomous:",
      `  enabled: ${enabled}`,
      "  eligible:",
      "    types:",
      "      - FEATURE",
      "    max-risk: normal",
      "    require:",
      "      - plan-approved",
      "    excluded-modules:",
      "      - auth",
      "  limits:",
      `    max-concurrent: ${maxConcurrent}`,
      "    collision-policy: serialize",
      "    max-per-day: 3",
      "    budget-per-ticket: 1",
      "    stop-on:",
      "      - test-failure",
      "",
    ].join("\n"),
    "utf8",
  );
}

function ola(memoriaGiB: number, concurrency?: number) {
  return calcularOlaDeJornada({
    project: entorno.project(),
    journeyId: "dia",
    worktrees: [],
    ahora: AHORA,
    memoriaTotal: memoriaGiB * GIB,
    ...(concurrency === undefined ? {} : { concurrency }),
  });
}

describe("el tope por defecto sale de la memoria (C12, C13, C14)", () => {
  it.each([
    ["8 GB sin tope declarado", 8, false, 2],
    ["16 GB sin tope declarado", 16, false, 3],
    ["con la autonomía encendida y max-concurrent 4", 8, true, 4],
  ])(
    "%s: la ola de cinco listos entrega el tope esperado",
    (_caso, memoria, declarado, esperados) => {
      if (declarado) politica(4);
      const resultado = ola(memoria);
      expect(resultado.listos).toHaveLength(esperados);
      expect(resultado.concurrency).toBe(esperados);
    },
  );

  it("con la autonomía apagada el tope declarado no cuenta", () => {
    politica(4, false);
    expect(ola(8).listos).toHaveLength(2);
  });
});

describe("el origen del tope (C15)", () => {
  it.each([
    ["memoria", 8, false, "memoria"],
    ["política", 8, true, "autonomous.limits.max-concurrent"],
  ])("la salida dice que el tope sale de la %s", (_caso, memoria, declarado, cita) => {
    if (declarado) politica(4);
    const texto = renderOlaDeJornada(ola(memoria));
    expect(texto).toMatch(/tope de \d+ simultáneos \(/);
    expect(texto).toContain(cita);
  });

  it("valmen journey next --wave en una máquina de 8 GB dice «tope de 2 simultáneos» y su origen", () => {
    const resultado = journeyNextCommand(
      { project: "ola-lab", wave: true },
      { home: entorno.home, ahora: AHORA, memoriaTotal: 8 * GIB },
    );
    expect(resultado.stdout).toContain("tope de 2 simultáneos (");
    expect(resultado.stdout).toContain("memoria");
  });
});

describe("--concurrency manda salvo contra un tope declarado (C16, C17)", () => {
  it("C16: uno mayor que el tope declarado se recorta con un aviso", () => {
    politica(2);
    const resultado = ola(16, 5);
    expect(resultado.concurrency).toBe(2);
    expect(resultado.listos).toHaveLength(2);
    expect(resultado.avisos.join(" ")).toContain("--concurrency 5");
  });

  it("C17: uno que no supera el tope declarado se respeta", () => {
    politica(4);
    const resultado = ola(8, 3);
    expect(resultado.concurrency).toBe(3);
    expect(resultado.avisos.join(" ")).not.toContain("--concurrency");
  });

  it("C17: sin tope declarado se respeta aunque supere el derivado de la memoria", () => {
    const resultado = ola(8, 5);
    expect(resultado.concurrency).toBe(5);
    expect(resultado.listos).toHaveLength(5);
    expect(resultado.avisos.join(" ")).not.toContain("--concurrency");
  });
});
