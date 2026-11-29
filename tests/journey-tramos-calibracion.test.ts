/**
 * El plan de tramos se calibra con `fases.jsonl` y muestra duración y costo estimados
 * (FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129, R-TRAMO-003 y R-TRAMO-004).
 *
 * La calibración es una función pura (muestras sintéticas); el comando se ejercita sobre un
 * proyecto de prueba con su `fases.jsonl`, tickets medidos y el grafo de una feature.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyPlanCommand } from "../packages/cli/src/commands.js";
import {
  ESTIMACION_POR_DEFECTO,
  type MuestraDeCalibracion,
  calibrarPorTipo,
  createJourney,
  estimacionDeTicket,
  leerMuestrasDeCalibracion,
  registrarFase,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "calibracion-lab";
const SLUG = "grande";
const JOR = "JOR-20261129";
const idDe = (tipo: string, n: number): string =>
  `${tipo}-CAL-N${String(n).padStart(3, "0")}-20261129`;
const T1 = idDe("FEATURE", 1); // 150 líneas
const T2 = idDe("FEATURE", 2); // solo 5 criterios
const T3 = idDe("BUGFIX", 3); // 80 líneas, sin muestras de BUGFIX

/** Tres muestras de FEATURE: por línea 1000/2000/5000 ms, 500/1000/4000 tokens, 0.01/0.02/0.05 USD. */
const MUESTRAS: MuestraDeCalibracion[] = [
  {
    ticketId: "s",
    type: "FEATURE",
    duracionMs: 100000,
    lineas: 100,
    criterios: 4,
    tokensSubagentes: 50000,
    costeUsd: 1,
  },
  {
    ticketId: "s",
    type: "FEATURE",
    duracionMs: 400000,
    lineas: 200,
    criterios: 5,
    tokensSubagentes: 200000,
    costeUsd: 4,
  },
  {
    ticketId: "s",
    type: "FEATURE",
    duracionMs: 1500000,
    lineas: 300,
    criterios: 10,
    tokensSubagentes: 1200000,
    costeUsd: 15,
  },
];

let home: string;
let root: string;

const proyecto = () => resolveAuthorizedProject({ projectId, home });

function criterios(n: number): string {
  return Array.from(
    { length: n },
    (_, i) => `- [ ] Criterio ${i + 1}\n      <!-- verify: manual -->`,
  ).join("\n");
}

/** Un ticket medido: su plan declara el tamaño, su consumo trae los tokens y los USD. */
function escribirMuestra(
  id: string,
  m: {
    type: string;
    lineas: number;
    criterios: number;
    tokens: number;
    usd: number | null;
    duracionMs: number;
  },
): void {
  writeFixtureTicket(root, {
    id,
    workflowStatus: "closed",
    type: m.type,
    module: "TRAMOS",
    plan: `- Tamaño previsto: unas ${m.lineas} líneas (${m.lineas} de producción), ${m.criterios} criterios.`,
    criterios: criterios(m.criterios),
  });
  const ruta = join(root, "tickets", "2026", id, "ticket.md");
  const entrada = {
    kind: "ai-usage",
    id: "CONSUMO-001",
    date: "2026-11-29",
    session_reference: "sesion",
    model: "claude-sonnet-5-5",
    reasoning_effort: "high",
    input_tokens: Math.floor(m.tokens / 2),
    output_tokens: m.tokens - Math.floor(m.tokens / 2),
    total_tokens: m.tokens,
    estimated_cost_usd: m.usd,
    source: "transcripción",
    confidence: "high",
    notes: "",
  };
  const texto = readFileSync(ruta, "utf8").replace(
    "## Consumo de IA\n\n```json\n[]\n```",
    `## Consumo de IA\n\n\`\`\`json\n${JSON.stringify([entrada], null, 2)}\n\`\`\``,
  );
  writeFileSync(ruta, texto, "utf8");
  registrarFase(root, {
    ticketId: id,
    fase: "implementation",
    ejecutor: "claude",
    modelo: "claude-sonnet-5-5",
    esfuerzo: "high",
    origenDelModelo: "prueba",
    duracionMs: m.duracionMs,
    resultado: "ok",
  });
}

/** Las tres muestras de FEATURE (duración, tokens y USD por línea como en MUESTRAS). */
function escribirMuestrasDeFeature(usd: boolean): void {
  [
    { lineas: 100, criterios: 4, tokens: 50000, usd: 1, duracionMs: 100000 },
    { lineas: 200, criterios: 5, tokens: 200000, usd: 4, duracionMs: 400000 },
    { lineas: 300, criterios: 10, tokens: 1200000, usd: 15, duracionMs: 1500000 },
  ].forEach((m, i) =>
    escribirMuestra(idDe("FEATURE", 900 + i), {
      type: "FEATURE",
      ...m,
      usd: usd ? m.usd : null,
    }),
  );
}

function armarFeature(): void {
  const lineas = [
    `feature: ${SLUG}`,
    "sprints:",
    "  - id: S1",
    "    goal: Meta",
    "    tickets:",
    `      - id: ${T1}`,
    "        title: Uno",
    "        depends_on: []",
    "        estimated_lines: 150",
    `      - id: ${T2}`,
    "        title: Dos",
    "        depends_on: []",
    "        estimated_criteria: 5",
    `      - id: ${T3}`,
    "        title: Tres",
    "        depends_on: []",
    "        estimated_lines: 80",
    "coverage:",
    "  - requirement: R-TRAMO-X",
    "    covered_by:",
    `      - ${T1}`,
    "gaps: []",
    "",
  ];
  writeFileSync(
    join(root, ".valmen", "features", SLUG, "tickets.yaml"),
    lineas.join("\n"),
    "utf8",
  );
  for (const [id, type] of [
    [T1, "FEATURE"],
    [T2, "FEATURE"],
    [T3, "BUGFIX"],
  ] as const)
    writeFixtureTicket(root, { id, workflowStatus: "approved", type, module: "TRAMOS" });
}

function plan(flags: Record<string, string | true> = {}) {
  const antes = process.env["HOME"];
  process.env["HOME"] = home;
  try {
    return journeyPlanCommand({
      project: projectId,
      feature: SLUG,
      tramos: true,
      ...flags,
    });
  } finally {
    if (antes === undefined) delete process.env["HOME"];
    else process.env["HOME"] = antes;
  }
}

const entradaDeJornada = (ticketId: string, order: number) => ({
  ticketId,
  order,
  priority: order,
  dependsOn: [] as string[],
  start: { condition: "dependencies" as const },
  authorizationIds: [] as string[],
});

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "valmen-calibracion-"));
  root = join(home, "proyecto");
  mkdirSync(join(home, ".valmen"), { recursive: true });
  mkdirSync(join(root, ".valmen", "features", SLUG, "spec", "x"), { recursive: true });
  writeFileSync(
    join(home, ".valmen", "bindings.local.yaml"),
    `schema-version: 1\nmachine-id: qa\nprojects:\n  ${projectId}:\n    root: ${root}\n`,
  );
  writeFileSync(join(root, ".valmen", "config.yaml"), `project-id: ${projectId}\n`, "utf8");
  writeFileSync(
    join(root, ".valmen", "features", SLUG, "feature.md"),
    "---\nschema_version: 2\nid: grande\ntitle: Grande\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# Grande\n",
    "utf8",
  );
  writeFileSync(
    join(root, ".valmen", "features", SLUG, "spec", "x", "spec.md"),
    "### Requirement: R-TRAMO-X — El sistema DEBE partir\n\nTexto.\n",
    "utf8",
  );
});

afterEach(() => rmSync(home, { recursive: true, force: true }));

describe("la calibración por tipo (R-TRAMO-003)", () => {
  const calibracion = () => calibrarPorTipo(MUESTRAS);

  it("C1: la duración de un ticket FEATURE es la mediana de ms por línea por sus líneas", () => {
    const e = estimacionDeTicket(calibracion(), { type: "FEATURE", estimatedLines: 150 });
    expect(e.duracionMs).toBe(2000 * 150);
    expect(e.calibrado).toBe(true);
  });

  it("C2: los tokens de subagentes son la mediana de entrada más salida por línea por sus líneas", () => {
    const e = estimacionDeTicket(calibracion(), { type: "FEATURE", estimatedLines: 150 });
    expect(e.tokensSubagentes).toBe(1000 * 150);
    expect(e.costeUsd).toBeCloseTo(0.02 * 150, 6);
  });

  it("C3: sin líneas se estima con la razón por criterio por sus criterios", () => {
    const e = estimacionDeTicket(calibracion(), { type: "FEATURE", estimatedCriteria: 5 });
    expect(e.duracionMs).toBe(80000 * 5);
    expect(e.tokensSubagentes).toBe(40000 * 5);
    expect(e.calibrado).toBe(true);
  });

  it("C4: sin muestras del tipo se estima con los valores por defecto declarados", () => {
    const e = estimacionDeTicket(calibracion(), { type: "BUGFIX", estimatedLines: 80 });
    expect(e.calibrado).toBe(false);
    expect(e.duracionMs).toBe(ESTIMACION_POR_DEFECTO.duracionMsPorLinea * 80);
    expect(e.tokensSubagentes).toBe(ESTIMACION_POR_DEFECTO.tokensSubagentesPorLinea * 80);
    expect(e.costeUsd).toBeNull();
  });

  it("C6: una fila con duracionMs 0 o declarada no cuenta como dato del tipo", () => {
    escribirMuestra(idDe("FEATURE", 901), {
      type: "FEATURE",
      lineas: 100,
      criterios: 4,
      tokens: 1000,
      usd: 1,
      duracionMs: 0,
    });
    registrarFase(root, {
      ticketId: idDe("FEATURE", 901),
      fase: "plan",
      ejecutor: "claude",
      modelo: "m",
      esfuerzo: "high",
      origenDelModelo: "prueba",
      duracionMs: 5000,
      resultado: "declarado",
    });
    expect(leerMuestrasDeCalibracion(proyecto().paths, root)).toEqual([]);
    escribirMuestra(idDe("FEATURE", 902), {
      type: "FEATURE",
      lineas: 100,
      criterios: 4,
      tokens: 1000,
      usd: 1,
      duracionMs: 7000,
    });
    const muestras = leerMuestrasDeCalibracion(proyecto().paths, root);
    expect(muestras).toHaveLength(1);
    expect(muestras[0]?.duracionMs).toBe(7000);
    expect(muestras[0]?.type).toBe("FEATURE");
    expect(muestras[0]?.lineas).toBe(100);
  });

  it("C7: sin USD en la muestra el costo en USD es null", () => {
    const sinUsd = calibrarPorTipo(MUESTRAS.map((m) => ({ ...m, costeUsd: null })));
    expect(
      estimacionDeTicket(sinUsd, { type: "FEATURE", estimatedLines: 150 }).costeUsd,
    ).toBeNull();
  });
});

describe("el comando journey plan --tramos (R-TRAMO-003 y R-TRAMO-004)", () => {
  it("C5: la salida nombra los tramos estimados sin calibración y los tipos sin mediciones", () => {
    armarFeature();
    escribirMuestrasDeFeature(true);
    const salida = plan().stdout;
    expect(salida).toMatch(
      /Estimados sin calibración: tramos 1 \(tipos sin mediciones: BUGFIX\)/,
    );
  });

  it("C8: dice que los tokens del tope son la estimación del orquestador sin calibrar", () => {
    armarFeature();
    escribirMuestrasDeFeature(true);
    expect(plan().stdout).toContain(
      "Tokens del tope: 25000 por ticket, sin calibrar: el consumo del orquestador todavía no se mide.",
    );
  });

  it("C9: cada línea «Tramo N:» conserva el prefijo y muestra la duración estimada", () => {
    armarFeature();
    escribirMuestrasDeFeature(true);
    const linea = plan()
      .stdout.split("\n")
      .find((l) => l.startsWith("Tramo 1:")) as string;
    expect(linea).toMatch(/^Tramo 1: 3 tickets, \d+ olas, 75000 tokens estimados, /);
    // 300000 + 400000 + 160000 ms = 860000 ms ≈ 0 h 14 min
    expect(linea).toContain("duración ≈ 0 h 14 min");
  });

  it("C10: cada línea «Tramo N:» muestra el costo estimado", () => {
    armarFeature();
    escribirMuestrasDeFeature(true);
    const linea = plan()
      .stdout.split("\n")
      .find((l) => l.startsWith("Tramo 1:")) as string;
    // 150000 + 200000 + 80000 tokens de subagentes; USD sin dato por el BUGFIX sin calibrar
    expect(linea).toContain("costo ≈ 430000 tokens de subagentes, USD sin dato");
  });

  it("C11: --json imprime un JSON con cada tramo y sus tickets, olas, tokens, duración y costo", () => {
    armarFeature();
    escribirMuestrasDeFeature(true);
    const r = plan({ json: true });
    expect(r.exitCode).toBe(0);
    const json = JSON.parse(r.stdout);
    expect(json.esquema).toBe(1);
    expect(json.feature).toBe(SLUG);
    expect(json.total).toBe(3);
    expect(json.tramos).toHaveLength(1);
    const t = json.tramos[0];
    expect(t.numero).toBe(1);
    expect(t.tickets).toEqual([T1, T2, T3]);
    expect(t.olas).toBeGreaterThanOrEqual(1);
    expect(t.tokens).toBe(75000);
    expect(t.duracionMs).toBe(860000);
    expect(t.tokensSubagentes).toBe(430000);
    expect(t.costeUsd).toBeNull();
    expect(t.calibrado).toBe(false);
    expect(t.sprints).toEqual(["S1"]);
  });

  it("C7: sin USD en las muestras el costeUsd del tramo sale null en el JSON", () => {
    armarFeature();
    escribirMuestrasDeFeature(false);
    const json = JSON.parse(plan({ json: true }).stdout);
    expect(json.tramos[0].costeUsd).toBeNull();
  });

  it("C12: --journey deja en .valmen/journeys/<JOR>/tramos.json el mismo JSON", () => {
    armarFeature();
    escribirMuestrasDeFeature(true);
    createJourney(proyecto(), {
      revisionId: "rev-1",
      journeyId: JOR,
      occurredAt: "2026-11-29T10:00:00.000Z",
      tickets: [entradaDeJornada(T1, 1)],
    });
    const r = plan({ json: true, journey: JOR });
    expect(r.exitCode).toBe(0);
    const archivo = join(root, ".valmen", "journeys", JOR, "tramos.json");
    expect(JSON.parse(readFileSync(archivo, "utf8"))).toEqual(JSON.parse(r.stdout));
    const texto = plan({ journey: JOR });
    expect(texto.stdout).toContain(`Plan guardado en .valmen/journeys/${JOR}/tramos.json.`);
  });

  it("C13: --journey con una jornada que no existe sale con el código de esquema", () => {
    armarFeature();
    expect(plan({ journey: "JOR-20250101" }).exitCode).toBe(2);
    expect(plan({ journey: "no-es-una-jornada" }).exitCode).toBe(2);
  });

  it("C14: --journey con una jornada que no existe no escribe tramos.json", () => {
    armarFeature();
    plan({ journey: "JOR-20250101" });
    expect(existsSync(join(root, ".valmen", "journeys", "JOR-20250101"))).toBe(false);
    expect(
      existsSync(join(root, ".valmen", "journeys", "JOR-20250101", "tramos.json")),
    ).toBe(false);
  });
});
