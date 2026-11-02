/**
 * La compuerta `plan` calibrada contra los recibos reales de la semana del 2026-10-26
 * (IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101).
 *
 * Regla (R-CMP-004): una puntuación de `criterio_NN` entre 0,80 y 0,90 no produce REVIEW cuando
 * el código comprobó que un paso del plan cita el criterio y nombra el archivo de su prueba, y
 * el ticket no es SECURITY. El veto del `block`, una puntuación bajo 0,80, una proposición de
 * impacto en banda y un criterio sin su paso o sin su prueba conservan el REVIEW de siempre.
 *
 * Los vectores salen de `scripts/vectores-plan-de-recibos.mjs` y son los recibos de
 * SaiOpenCloud: el texto del plan y de los criterios es el que se evaluó (coincide en
 * `stateHash`), y las respuestas son las del evaluador, no unas inventadas. Los BLOCK van sin
 * texto: se les arma un ticket donde todos los criterios tienen su paso con su prueba.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { respaldosDeCriterios, runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import { criteriosCitados } from "../packages/engine/src/revision-previa.js";
import type { JevEvaluation } from "../packages/gate-jev/src/index.js";
import {
  PLAN_GATE,
  SIN_INTERFAZ,
  decide,
  extractCriteriaSpecs,
  gateFor,
  partitionByApplicability,
  type GateDecision,
  type PropositionAnswer,
} from "../packages/gate/src/index.js";
import { renderFixtureTicket, writeFixtureTicket } from "./helpers/fixtures.js";

interface Vector {
  readonly id: string;
  readonly archivo: string;
  readonly grupo: string;
  readonly resultado: string;
  readonly tipo: string;
  readonly impactos: readonly string[];
  readonly respuestas: readonly PropositionAnswer[];
  readonly Plan?: string;
  readonly "Criterios de aceptación"?: string;
}

const VECTORES: readonly Vector[] = readFileSync(
  join(__dirname, "fixtures", "recibos-plan-semana-20261026.jsonl"),
  "utf8",
)
  .split("\n")
  .filter((linea) => linea !== "")
  .map((linea) => JSON.parse(linea) as Vector);

const delGrupo = (grupo: string): Vector[] => VECTORES.filter((v) => v.grupo === grupo);
const vectorDe = (fragmento: string): Vector => {
  const v = VECTORES.find((candidato) => candidato.id.includes(fragmento));
  if (v === undefined) throw new Error(`Falta el vector ${fragmento} en el fixture.`);
  return v;
};

/** El id del ticket dentro del id del recibo: `GR-AAAAMMDD-<ticket>-plan-N`. */
const ticketDe = (v: Vector): string =>
  v.id.replace(/^GR-\d{8}-/, "").replace(/-plan-\d+$/, "");

/** Un ticket donde cada uno de los `n` criterios declara su prueba y un paso lo cita con ella. */
function ticketSintetico(n: number): { plan: string; criterios: string } {
  const numeros = Array.from({ length: n }, (_, i) => i + 1);
  return {
    criterios: numeros
      .map(
        (i) =>
          `- [ ] El caso ${i} se comporta como pide el ticket.\n` +
          "      <!-- test: npx vitest run tests/sintetico.test.ts -->",
      )
      .join("\n"),
    plan: [
      "- Pasos ordenados:",
      `  1. Pruebas y cambio en \`tests/sintetico.test.ts\` (${numeros.map((i) => `C${i}`).join(", ")}).`,
      "- Rollback: revertir el commit del ticket.",
    ].join("\n"),
  };
}

interface Caso {
  /** Sustituye el plan del vector. */
  readonly plan?: string;
  /** Sustituye los criterios del vector. */
  readonly criterios?: string;
  /** Cambia el valor de estas proposiciones antes de decidir. */
  readonly valores?: Readonly<Record<string, number>>;
  /** Decide sin respaldos: el comportamiento de antes del cambio. */
  readonly sinRespaldos?: boolean;
}

/** Decide un vector como lo hace `runGate`: sus proposiciones, sus respuestas y los respaldos. */
function decidirVector(v: Vector, caso: Caso = {}): GateDecision & { respaldados: number } {
  const sintetico = v.Plan === undefined ? ticketSintetico(contarCriterios(v)) : undefined;
  const plan = caso.plan ?? v.Plan ?? (sintetico as { plan: string }).plan;
  const criterios =
    caso.criterios ??
    v["Criterios de aceptación"] ??
    (sintetico as { criterios: string }).criterios;
  const criteria = extractCriteriaSpecs(criterios);
  const gate = gateFor(PLAN_GATE, {
    criteria,
    impacts: v.impactos,
    interfaz: SIN_INTERFAZ,
  });
  const { applicable } = partitionByApplicability(gate.propositions, v.tipo);
  const respuestas = v.respuestas.map((r) =>
    r.kind === "noul" && caso.valores?.[r.id] !== undefined
      ? { ...r, value: caso.valores[r.id] as number }
      : r,
  );
  const ticket = renderFixtureTicket({
    id: ticketDe(v),
    type: v.tipo,
    plan,
    criterios,
    impacts: v.impactos,
  });
  const respaldos =
    caso.sinRespaldos === true
      ? []
      : respaldosDeCriterios(PLAN_GATE, criteria, ticket, v.tipo);
  const decision = decide(
    applicable,
    respuestas,
    gate.policy,
    gate.isolatedBlockReview,
    undefined,
    respaldos,
  );
  return { ...decision, respaldados: respaldos.length };
}

const contarCriterios = (v: Vector): number =>
  v.respuestas.filter((r) => /^criterio_\d+$/.test(r.id)).length;

/** El plan sin ninguna cita al criterio `n`, ni suelta ni dentro de un rango. */
function sinCita(plan: string, n: number): string {
  const sinRangos = plan.replace(/\bC(\d+)\s*(?:[–—-]|\ba\b)\s*C?(\d+)\b/g, (_m, d, h) => {
    const desde = Math.min(Number(d), Number(h));
    const hasta = Math.max(Number(d), Number(h));
    const citas: string[] = [];
    for (let k = desde; k <= hasta; k++) if (k !== n) citas.push(`C${k}`);
    return citas.join(", ");
  });
  return sinRangos.replace(new RegExp(`\\bC${n}\\b`, "g"), "");
}

// ---------------------------------------------------------------------------------------------
// R-CMP-004 — la decisión sobre los vectores reales
// ---------------------------------------------------------------------------------------------

describe("R-CMP-004: la compuerta plan contra los recibos reales", () => {
  it("C1 los vectores reales sin hueco dan approve, y sin el respaldo seguían en review", () => {
    const vectores = delGrupo("review-sin-hueco");
    expect(vectores.length).toBeGreaterThanOrEqual(5);

    for (const v of vectores) {
      const antes = decidirVector(v, { sinRespaldos: true });
      expect(antes.outcome, `${v.id} sin respaldo`).toBe(v.resultado);

      const despues = decidirVector(v);
      expect(despues.outcome, `${v.id}: ${despues.reason}`).toBe("approve");
      expect(despues.reason, v.id).toContain("paso_y_prueba_C");
    }
  });

  it("C2 los diez BLOCK siguen en block con todos los criterios respaldados", () => {
    const vectores = delGrupo("block");
    expect(vectores).toHaveLength(10);

    for (const v of vectores) {
      const decision = decidirVector(v);
      expect(decision.respaldados, `${v.id} criterios respaldados`).toBe(
        contarCriterios(v),
      );
      expect(decision.outcome, `${v.id}: ${decision.reason}`).toBe("block");
      expect(decision.blocking.length, v.id).toBeGreaterThan(0);
    }
  });

  it("C3 un vector real sin la cita Cn sigue en review", () => {
    const v = vectorDe("SERIAL-PANTALLA-20261027");
    const plan = sinCita(v.Plan as string, 6);
    expect(criteriosCitados(plan).has(6)).toBe(false);

    const decision = decidirVector(v, { plan });

    expect(decision.outcome).toBe("review");
    expect(decision.inBand).toEqual(["criterio_06"]);
  });

  it("C4 un criterio cuyo archivo de prueba el plan no nombra sigue en review", () => {
    const v = vectorDe("SERIAL-PANTALLA-20261027");
    const plan = (v.Plan as string).replaceAll(".valmen/scripts/ng-test.sh", "otro-script");
    expect(plan).not.toContain("ng-test.sh");

    const decision = decidirVector(v, { plan });

    expect(decision.outcome).toBe("review");
    expect(decision.inBand).toEqual([
      "criterio_02",
      "criterio_06",
      "criterio_08",
      "criterio_12",
    ]);
  });

  it("C5 un criterio que solo declara http sigue en review", () => {
    const v = vectorDe("SERIAL-PANTALLA-20261027");
    const criterios = (v["Criterios de aceptación"] as string).replace(
      /(- \[ \] C6\..*\n)\s*<!-- test: .* -->/,
      "$1  <!-- http: GET /api/inventory/serials expect: status=200 -->",
    );
    expect(criterios).toContain("<!-- http:");
    expect(extractCriteriaSpecs(criterios)[5]?.command).toBeNull();

    const decision = decidirVector(v, { criterios });

    expect(decision.outcome).toBe("review");
    expect(decision.inBand).toEqual(["criterio_06"]);
  });

  it("C6 criterio_06=0.44 de CANARIO-PILOTO plan-5 sigue en review", () => {
    const v = vectorDe("INTEGRATION-INVENTARIO-CANARIO-PILOTO-20261015-plan-5");
    const valor = v.respuestas.find((r) => r.id === "criterio_06");
    expect(valor?.kind === "noul" ? valor.value : null).toBe(0.44);
    // El plan real no nombra el script de la prueba. Se le suma un paso que lo cita con su
    // prueba: el criterio queda respaldado y lo único que lo deja en revisión es la puntuación.
    const plan = `${v.Plan}\n  7. Prueba del agente en \`.valmen/scripts/go-test.sh\`. (C6)`;

    const decision = decidirVector(v, { plan });

    // Los dos criterios con comando y cita: C3, que ya estaba, y C6, que suma el paso.
    expect(decision.respaldados).toBe(2);
    expect(decision.outcome).toBe("review");
    expect(decision.inBand).toEqual(["criterio_06"]);
  });

  it("C7 el vector SECURITY de SYNC-SETTINGS-SMTP sigue en review", () => {
    const v = vectorDe("SECURITY-SYNC-SETTINGS-SMTP-20261026-plan-1");

    const decision = decidirVector(v);

    expect(v.tipo).toBe("SECURITY");
    expect(decision.respaldados).toBe(0);
    expect(decision.outcome).toBe("review");
    expect(decision.inBand).toEqual(["criterio_03", "criterio_05"]);
  });

  it("C8 con sync_impact_clientes_desactualizados en banda sigue en review", () => {
    const v = vectorDe("SYNC-AGENTE-CLASE-COMANDO-20261028-plan-3");

    const decision = decidirVector(v, {
      valores: { sync_impact_clientes_desactualizados: 0.85 },
    });

    expect(decision.outcome).toBe("review");
    expect(decision.inBand).toEqual(["sync_impact_clientes_desactualizados"]);
  });

  it("C9 los vectores approve conservan su veredicto", () => {
    const vectores = delGrupo("approve");
    expect(vectores).toHaveLength(2);

    for (const v of vectores) {
      expect(decidirVector(v).outcome, v.id).toBe("approve");
      expect(decidirVector(v, { sinRespaldos: true }).outcome, v.id).toBe("approve");
    }
  });
});

// ---------------------------------------------------------------------------------------------
// R-CMP-004 — la compuerta completa
// ---------------------------------------------------------------------------------------------

const AHORA = new Date("2026-11-01T08:00:00.000Z");
const TICKET = "BUGFIX-POS-PLAN-CALIBRADO-20261101";

let root: string;
const paths = (): { root: string; ticketsDir: string } => ({ root, ticketsDir: "tickets" });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-plan-calibrado-"));
  mkdirSync(join(root, "tickets"), { recursive: true });
  mkdirSync(join(root, ".git"));
  mkdirSync(join(root, "packages", "x"), { recursive: true });
  writeFileSync(join(root, "packages", "x", "y.ts"), "l1\nl2\nl3\n");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Un evaluador guionado: contesta 0.95 a todo salvo lo que el caso pida. */
function jevGuionado(
  valores: Record<string, number>,
): typeof import("../packages/gate-jev/src/index.js").evaluateWithJev {
  return (async (o: {
    propositions: readonly {
      id: string;
      kind: string;
      criteria?: Record<string, unknown>;
    }[];
  }) =>
    ({
      answers: o.propositions.map((p) =>
        p.kind === "choice"
          ? {
              id: p.id,
              kind: "choice" as const,
              choice: Object.keys(p.criteria ?? {})[0] as string,
              confidence: 0.95,
            }
          : { id: p.id, kind: "noul" as const, value: valores[p.id] ?? 0.95 },
      ),
      model: { provider: "openrouter", model: "jev", resolvedVersion: "jev-1" },
      usage: { inputTokens: 1, outputTokens: 1, costUsd: 0 },
      latencyMs: 1,
    }) as unknown as JevEvaluation) as unknown as typeof import("../packages/gate-jev/src/index.js").evaluateWithJev;
}

const CRITERIOS = [1, 2, 3, 4]
  .map(
    (i) =>
      `- [ ] El caso ${i} se comporta como pide el ticket.\n` +
      "      <!-- test: npx vitest run tests/filtros.test.ts -->",
  )
  .join("\n");

const PLAN = [
  "- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan).",
  "- Pasos ordenados:",
  "  1. Cambiar en `packages/x/y.ts` el filtro de `number` de exacto a parcial.",
  "  2. Añadir en `tests/filtros.test.ts` las pruebas de búsqueda parcial. (C1, C2, C3, C4)",
  "- Rollback: revertir el cambio de una línea y retirar las pruebas añadidas.",
].join("\n");

const DIAGNOSTICO = [
  "- Archivos y flujo investigados: `packages/x/y.ts` define el filtro.",
  "- Causa raíz o hipótesis: el lookup es exacto.",
  "- Riesgos y compatibilidad: ninguno.",
  "- Impactos de sync, migración, Docker o despliegue: ninguno.",
].join("\n");

async function correrPlan(plan: string) {
  writeFixtureTicket(root, {
    id: TICKET,
    workflowStatus: "planned",
    type: "BUGFIX",
    module: "POS",
    criterios: CRITERIOS,
    plan,
    diagnostico: DIAGNOSTICO,
  });
  const r = await runGate(paths(), {
    gateId: "plan",
    ticketId: TICKET,
    jev: jevGuionado({ criterio_01: 0.85 }),
    now: () => AHORA,
  });
  return { r, recibo: readReceipts(paths(), TICKET)[0] };
}

describe("R-CMP-004: runGate", () => {
  it("C10 un criterio en 0,85 citado con su archivo de prueba escribe un recibo approve", async () => {
    const { r, recibo } = await correrPlan(PLAN);

    expect(r.exitCode, r.stderr + r.stdout).toBe(0);
    expect(recibo?.outcome).toBe("approve");
    expect(recibo?.escalatedTo).toBeNull();
  });

  it("C11 el motivo del recibo nombra paso_y_prueba_C1=pass", async () => {
    const { recibo } = await correrPlan(PLAN);

    expect(recibo?.reason).toContain("paso_y_prueba_C1=pass");
    expect(recibo?.notes?.join("\n")).toContain(
      "criterio_01: su banda de revisión se resolvió",
    );
  });
});
