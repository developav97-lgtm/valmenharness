/**
 * Analysis y qa-mechanical sin REVIEW espurio (BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023).
 *
 * Dos reglas:
 *
 * 1. R-CMP-001. En `analysis`, con el chequeo de código `archivos_existen` en `pass`, la
 *    puntuación en banda de `nombra_archivos_reales` sola no produce REVIEW. Con el chequeo
 *    en otro resultado, con otra proposición en banda o con un bloqueo, el veredicto es el de
 *    siempre; y la compuerta `plan`, que no declara el respaldo, no cambia.
 * 2. R-CMP-002. `qa-mechanical` con todos los criterios manuales deja un recibo «no aplica»
 *    (approve del motor, `noAplica` con el motivo, sin escalada, salida 0). Una falla del
 *    entorno o una prueba que falló siguen como hoy (D-004).
 *
 * El vector de C1–C6 es el del recibo
 * `GR-20261022-AGENT-SINCRONIZADOR-ACTUALIZACION-CAMBIO-20261021-analysis-1`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { markFromReceipt } from "../packages/engine/src/criteria-marks.js";
import { runGate } from "../packages/engine/src/gate.js";
import { estadoPublicoDelTicket } from "../packages/engine/src/public-state.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import type { JevEvaluation } from "../packages/gate-jev/src/index.js";
import {
  ANALYSIS_GATE,
  DEFAULT_POLICY,
  PLAN_GATE,
  decide,
  partitionByApplicability,
  respaldadasPorChequeos,
  type MechanicalCheck,
  type PropositionAnswer,
} from "../packages/gate/src/index.js";
import {
  CRITERIOS_QUE_EVALUA_EL_MODELO,
  renderFixtureTicket,
  writeFixtureTicket,
} from "./helpers/fixtures.js";

const AHORA = new Date("2026-10-23T08:00:00.000Z");
const ANALISIS = "BUGFIX-POS-ANALISIS-SIN-REVIEW-20261023";
const QA = "BUGFIX-POS-QA-SIN-REVIEW-20261023";

let root: string;
const paths = (): { root: string; ticketsDir: string } => ({ root, ticketsDir: "tickets" });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-sin-review-"));
  mkdirSync(join(root, "tickets"), { recursive: true });
  mkdirSync(join(root, ".git"));
  mkdirSync(join(root, "packages", "x"), { recursive: true });
  writeFileSync(join(root, "packages", "x", "y.ts"), "l1\nl2\nl3\n");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

// ---------------------------------------------------------------------------------------------
// R-CMP-001 — la decisión pura
// ---------------------------------------------------------------------------------------------

const BUGFIX_PROPOSICIONES = partitionByApplicability(
  ANALYSIS_GATE.propositions,
  "BUGFIX",
).applicable;

/** El vector del recibo de ejemplo: `nombra_archivos_reales=0.33`, el resto sobre `approveAt`. */
function vector(cambios: Record<string, number> = {}): PropositionAnswer[] {
  const valores: Record<string, number> = {
    diagnostico_explica_el_sintoma: 0.97,
    causa_especifica: 0.95,
    nombra_archivos_reales: 0.33,
    riesgos_cubren_impactos: 0.92,
    ...cambios,
  };
  return BUGFIX_PROPOSICIONES.map((p) =>
    p.kind === "choice"
      ? { id: p.id, kind: "choice" as const, choice: "completa", confidence: 0.95 }
      : { id: p.id, kind: "noul" as const, value: valores[p.id] as number },
  );
}

function chequeo(result: MechanicalCheck["result"]): MechanicalCheck[] {
  return [{ id: "archivos_existen", description: "Los archivos citados existen.", result }];
}

function decidirAnalisis(
  respuestas: PropositionAnswer[],
  archivos: MechanicalCheck["result"],
) {
  return decide(
    BUGFIX_PROPOSICIONES,
    respuestas,
    DEFAULT_POLICY,
    ANALYSIS_GATE.isolatedBlockReview,
    undefined,
    respaldadasPorChequeos(ANALYSIS_GATE, chequeo(archivos)),
  );
}

describe("R-CMP-001: el respaldo de archivos_existen sobre nombra_archivos_reales", () => {
  it("C1/C6 con archivos_existen en pass, la única proposición en banda no produce REVIEW y el motivo nombra el chequeo", () => {
    const decision = decidirAnalisis(vector(), "pass");

    expect(decision.outcome).toBe("approve");
    expect(decision.reason).toContain("nombra_archivos_reales=0.33");
    expect(decision.reason).toContain("archivos_existen=pass");
  });

  it.each(["warn", "skip", "fail"] as const)(
    "C2/C3 con archivos_existen en %s el veredicto sigue siendo review",
    (resultado) => {
      const decision = decidirAnalisis(vector(), resultado);

      expect(decision.outcome).toBe("review");
      expect(decision.inBand).toEqual(["nombra_archivos_reales"]);
    },
  );

  it("C4 con otra proposición en banda además de la respaldada sigue siendo review", () => {
    const decision = decidirAnalisis(vector({ causa_especifica: 0.5 }), "pass");

    expect(decision.outcome).toBe("review");
    expect(decision.inBand).toContain("causa_especifica");
  });

  it("C5 con nombra_archivos_reales bajo blockAt el block no se levanta", () => {
    const decision = decidirAnalisis(vector({ nombra_archivos_reales: 0.05 }), "pass");

    expect(decision.outcome).toBe("block");
    expect(decision.blocking).toContain("nombra_archivos_reales");
  });
});

// ---------------------------------------------------------------------------------------------
// R-CMP-001 — la compuerta completa
// ---------------------------------------------------------------------------------------------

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

function ticketConCitas(id: string, estado: string): void {
  writeFixtureTicket(root, {
    id,
    workflowStatus: estado,
    criterios: CRITERIOS_QUE_EVALUA_EL_MODELO,
    type: "BUGFIX",
    module: "POS",
    diagnostico: [
      "- Archivos y flujo investigados: `packages/x/y.ts` define el filtro.",
      "- Causa raíz o hipótesis: el lookup es exacto.",
      "- Riesgos y compatibilidad: ninguno.",
      "- Impactos de sync, migración, Docker o despliegue: ninguno.",
    ].join("\n"),
  });
}

describe("R-CMP-001: runGate", () => {
  it("C7 analysis con nombra_archivos_reales=0.46 como única en banda y citas existentes escribe un recibo approve", async () => {
    ticketConCitas(ANALISIS, "analyzed");

    const r = await runGate(paths(), {
      gateId: "analysis",
      ticketId: ANALISIS,
      jev: jevGuionado({ nombra_archivos_reales: 0.46 }),
      now: () => AHORA,
    });

    expect(r.exitCode, r.stderr + r.stdout).toBe(0);
    const recibo = readReceipts(paths(), ANALISIS)[0];
    expect(recibo?.outcome).toBe("approve");
    expect(recibo?.escalatedTo).toBeNull();
    expect(recibo?.reason).toContain("archivos_existen=pass");
  });

  it("C8 plan con citas existentes y una proposición en banda sigue escribiendo un recibo review", async () => {
    ticketConCitas(ANALISIS, "planned");

    const r = await runGate(paths(), {
      gateId: "plan",
      ticketId: ANALISIS,
      jev: jevGuionado({ criterio_01: 0.46 }),
      now: () => AHORA,
    });

    expect(r.stdout).toContain("REVIEW");
    expect(PLAN_GATE.respaldoMecanico).toBeUndefined();
    expect(readReceipts(paths(), ANALISIS)[0]?.outcome).toBe("review");
  });
});

// ---------------------------------------------------------------------------------------------
// R-CMP-002 — qa-mechanical
// ---------------------------------------------------------------------------------------------

const MANUAL =
  "- [ ] La pantalla muestra el saldo actualizado.\n      <!-- verify: manual -->";
const DEV = "- [ ] La pantalla conserva el flujo de pago.\n      <!-- verify: dev -->";
const pasa = 'node -e "process.exit(0)"';
const conComando = (texto: string, comando: string): string =>
  `- [ ] ${texto}\n      <!-- test: ${comando} -->`;

function configuracion(lineas: string[]): void {
  mkdirSync(join(root, ".valmen"), { recursive: true });
  writeFileSync(
    join(root, ".valmen", "config.yaml"),
    [
      "name: Laboratorio",
      "test-commands:",
      "  - node",
      "  - comando-que-no-existe-xyz",
      ...lineas,
      "",
    ].join("\n"),
    "utf8",
  );
}

function ticketQa(criterios: string): void {
  writeFixtureTicket(root, { id: QA, workflowStatus: "in_progress", criterios });
}

const correrQa = () =>
  runGate(paths(), { gateId: "qa-mechanical", ticketId: QA, now: () => AHORA });

describe("R-CMP-002: qa-mechanical sin REVIEW por no tener proposiciones", () => {
  it("C9/C10 con todos los criterios manuales deja un recibo «no aplica», sin firma pendiente y con salida 0", async () => {
    configuracion([]);
    ticketQa(MANUAL);

    const r = await correrQa();

    expect(r.exitCode, r.stderr + r.stdout).toBe(0);
    expect(r.stdout).toContain("RESULTADO: NO APLICA");
    expect(r.stdout).not.toContain("RESULTADO: REVIEW");
    const recibo = readReceipts(paths(), QA)[0];
    expect(recibo?.outcome).toBe("approve");
    expect(recibo?.actor).toBe("engine");
    expect(recibo?.escalatedTo).toBeNull();
    expect(recibo?.noAplica).toContain("se verifican a mano");
  });

  it("C11 un único criterio verify: dev deja un recibo «no aplica»", async () => {
    configuracion(['verify-dev:\n  url: "https://dev.ejemplo.test"\n  branch: dev']);
    ticketQa(DEV);

    const r = await correrQa();

    expect(r.exitCode, r.stderr + r.stdout).toBe(0);
    const recibo = readReceipts(paths(), QA)[0];
    expect(recibo?.outcome).toBe("approve");
    expect(recibo?.noAplica).toBeDefined();
  });

  it.each([
    {
      caso: "C12 un comando que no existe",
      config: [] as string[],
      criterio: conComando("El comando no existe.", "comando-que-no-existe-xyz --x"),
    },
    {
      caso: "C13 un criterio que agota el tiempo",
      config: ["test-timeout: 1"],
      criterio: conComando("Se pasa del tiempo.", `node -e "setTimeout(() => {}, 5000)"`),
    },
    {
      caso: "C14 una preparación del ambiente que falla",
      config: [
        "test-setup:",
        "  schema: test_x",
        "  commands:",
        `    - node -e "process.exit(1)"`,
        "allowed-schemas:",
        "  - test_x",
      ],
      criterio: conComando("El criterio se cumple.", pasa),
    },
  ])("$caso sigue dejando un recibo review (D-004)", async ({ config, criterio }) => {
    configuracion(config);
    ticketQa(criterio);

    const r = await correrQa();

    expect(r.exitCode).toBe(3);
    const recibo = readReceipts(paths(), QA)[0];
    expect(recibo?.outcome).toBe("review");
    expect(recibo?.noAplica).toBeUndefined();
    expect(recibo?.escalatedTo).toBe("human");
  });

  it("C15 un criterio manual junto a otro con comando que pasa deja un approve sin noAplica", async () => {
    configuracion([]);
    ticketQa([conComando("El backend rechaza negativos.", pasa), MANUAL].join("\n"));

    const r = await correrQa();

    expect(r.exitCode, r.stderr + r.stdout).toBe(0);
    const recibo = readReceipts(paths(), QA)[0];
    expect(recibo?.outcome).toBe("approve");
    expect(recibo?.noAplica).toBeUndefined();
  });

  it("C16 con todos los criterios con comando en verde deja un approve sin noAplica", async () => {
    configuracion([]);
    ticketQa(
      [
        conComando("El primer criterio se cumple.", pasa),
        conComando("El segundo criterio se cumple.", pasa),
      ].join("\n"),
    );

    const r = await correrQa();

    expect(r.exitCode, r.stderr + r.stdout).toBe(0);
    const recibo = readReceipts(paths(), QA)[0];
    expect(recibo?.outcome).toBe("approve");
    expect(recibo?.noAplica).toBeUndefined();
  });

  it("C17/C18 el recibo «no aplica» no cuenta como compuerta pendiente y no marca ningún criterio", async () => {
    configuracion([]);
    ticketQa(MANUAL);
    await correrQa();

    const publico = estadoPublicoDelTicket(paths(), QA, AHORA);
    expect(publico.reason).not.toBe("escalated-gate");
    expect(publico.state).toBe("working");

    const texto = renderFixtureTicket({
      id: QA,
      workflowStatus: "in_progress",
      criterios: MANUAL,
    });
    const marcado = markFromReceipt(texto, readReceipts(paths(), QA)[0]);
    expect(marcado.marked).toEqual([]);
    expect(marcado.text).toBe(texto);
  });
});
