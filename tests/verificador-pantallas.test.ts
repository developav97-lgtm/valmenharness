/**
 * El verificador de pantallas antes de entregar (R-CTX-005): C1–C16.
 *
 * Laboratorios git temporales con `e2e-visual-paths` declarado; la evidencia y los puntos se
 * anexan con `addEvidence` y `addPoint` reales, y los recibos de `qa-mechanical` los arma la prueba.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type DelegationDeps,
  REAL_GIT,
  closeDelegated,
} from "../packages/cli/src/delegation.js";
import { parseTicket } from "../packages/core/src/index.js";
import { calcularArbolProbado } from "../packages/engine/src/arbol-probado.js";
import { addEvidence, addPoint } from "../packages/engine/src/append.js";
import { runAutonomous } from "../packages/engine/src/autonomous-run.js";
import {
  appendReceipt,
  grantDelegation,
  readReceipts,
  resolveDelegation,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { materializeFeature } from "../packages/engine/src/materialize.js";
import { computeNextStep, renderNextStep } from "../packages/engine/src/next-step.js";
import { transition } from "../packages/engine/src/transition.js";
import { buildGateState } from "../packages/engine/src/state.js";
import {
  DEFAULT_POLICY,
  buildReceipt,
  decide,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
} from "../packages/gate/src/index.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-INVENTARIO-PANTALLA-20261113";
const PANTALLA = "FrontEnd/src/app/caja.component.ts";
const BACKEND = "BackEnd/apps/caja/views.py";
const TRES = "claro: a/claro.png; oscuro: a/oscuro.png; 390 px: a/movil.png";
const PASA = 'node -e "process.exit(0)"';

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const rutaTicket = (): string => join(lab, "tickets", "2026", ID, "ticket.md");
const leer = (): string => readFileSync(rutaTicket(), "utf8");
const estado = (): string => parseTicket(leer()).fields.workflow_status as string;

function git(...argumentos: string[]): void {
  const r = spawnSync(
    "git",
    ["-c", "user.email=p@valmen.local", "-c", "user.name=P", "-c", "commit.gpgsign=false", ...argumentos],
    { cwd: lab, encoding: "utf8" },
  );
  if (r.status !== 0) throw new Error(`git ${argumentos.join(" ")}: ${r.stderr}`);
}
function escribir(ruta: string, contenido: string): void {
  mkdirSync(dirname(join(lab, ruta)), { recursive: true });
  writeFileSync(join(lab, ruta), contenido);
}

const AUTONOMO = [
  "test-commands:",
  "  - node",
  "execution:",
  "  dispatch-executors:",
  "    - codex",
  "autonomous:",
  "  enabled: true",
  "  executor:",
  "    id: codex",
  "    model: gpt-6-sol",
  "    effort: high",
  "  eligible:",
  "    types:",
  "      - FEATURE",
  "    max-risk: normal",
  "    require:",
  "      - plan-approved",
  "      - tests-declared",
  "      - no-critical-impacts",
  "    excluded-modules:",
  "      - auth",
  "  limits:",
  "    max-concurrent: 1",
  "    collision-policy: serialize",
  "    max-per-day: 1",
  "    budget-per-ticket: 1",
  "    stop-on:",
  "      - test-failure",
  "",
].join("\n");

type Proyecto = "pantalla" | "backend" | "sin-clave";

/** Un laboratorio git con el ticket en `in_progress` que cita la ruta de `proyecto`. */
function armar(proyecto: Proyecto, workflowStatus = "in_progress"): void {
  git("init", "-q", "-b", "main");
  escribir(
    ".valmen/config.yaml",
    `name: Laboratorio\n${AUTONOMO}` +
      (proyecto === "sin-clave" ? "" : 'e2e-visual-paths:\n  - "FrontEnd/src/**"\n'),
  );
  escribir("src/a.ts", "export const a = 1;\n");
  const ruta = proyecto === "backend" ? BACKEND : PANTALLA;
  const base = renderFixtureTicket({
    id: ID,
    workflowStatus,
    type: "FEATURE",
    module: "INVENTARIO",
    plan: `- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan).\n- Pasos ordenados:\n  1. Cambiar \`${ruta}\`. (C1)\n- Rollback: revertir.`,
    criterios: `- [ ] La caja lista movimientos.\n      <!-- test: ${PASA} -->`,
  })
    .replace("## Implementación\n\nPendiente.", `## Implementación\n\nSe cambió \`${ruta}\`.`)
    .replace(
      "## Pruebas\n\nPendiente de ejecución.",
      `## Pruebas\n\nComando: \`${PASA}\` en la raíz; resultado esperado: salida 0.`,
    );
  mkdirSync(dirname(rutaTicket()), { recursive: true });
  writeFileSync(rutaTicket(), base, "utf8");
  git("add", "-A");
  git("commit", "-qm", "base");
}

const evidencia = (description: string): string =>
  addEvidence({
    paths: PATHS(),
    ticketId: ID,
    kind: "x-e2e-visual",
    description,
    reference: "commit:" + "b".repeat(40),
  });
const punto = (): string =>
  addPoint({
    paths: PATHS(),
    ticketId: ID,
    title: "El botón no cabe en 390 px",
    severity: "normal",
    actual: "Se desborda.",
    expected: "Cabe.",
  });

/** Un recibo `qa-mechanical` vigente para el ticket y el árbol de ahora. */
function reciboVigente(): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: 0.99 },
  ];
  const arbol = calcularArbolProbado(PATHS());
  return buildReceipt({
    id: `GR-20261113-${ID}-qa-mechanical-${readReceipts(PATHS(), ID).length + 1}`,
    gate: "qa-mechanical",
    propositions: proposiciones,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ID, revision: "1" },
    decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
    state: buildGateState(leer()),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: new Date().toISOString(),
    ...(arbol === null ? {} : { testedTree: arbol.registro }),
  });
}
const conRecibo = (): void => {
  appendReceipt(PATHS(), ID, reciboVigente());
};

function siguiente() {
  return computeNextStep(PATHS(), parseTicket(leer()), readReceipts(PATHS(), ID));
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-verificador-"));
});
afterEach(() => rmSync(lab, { recursive: true, force: true }));

describe("el paso por ticket de un ticket de pantalla (C1–C5)", () => {
  it("C1–C4: sin x-e2e-visual da «verificación de pantalla» con rol, capturas, referencias y alto", () => {
    armar("pantalla");
    conRecibo();
    const paso = siguiente();
    const texto = renderNextStep(paso).join("\n");
    expect(paso.fase).toBe("verificación de pantalla");
    expect(texto).toContain("agent-verification");
    expect(texto).toContain("tema claro, tema oscuro y 390 px");
    expect(texto).toContain("### Referencias de diseño");
    expect(paso.alto).toContain("la verificación de pantalla la lanza el orquestador");
  });

  it.each([
    ["C5: un ticket que solo cita backend sigue en «entrega»", "backend" as Proyecto],
    ["regresión: sin la clave el ticket de pantalla sigue en «entrega»", "sin-clave" as Proyecto],
  ])("%s", (_nombre, proyecto) => {
    armar(proyecto);
    conRecibo();
    expect(siguiente().fase).toBe("entrega");
  });
});

describe("transition a awaiting_user_tests (C6–C11)", () => {
  const entregar = (): void => {
    conRecibo();
    transition({ paths: PATHS(), ticketId: ID, entity: "ticket", to: "awaiting_user_tests" });
  };

  it("C6: sin x-e2e-visual se rechaza", () => {
    armar("pantalla");
    expect(entregar).toThrow(/agent-verification/);
    expect(estado()).toBe("in_progress");
  });

  it("C7: una evidencia sin «oscuro» se rechaza nombrándolo", () => {
    armar("pantalla");
    evidencia("claro: a/claro.png; 390 px: a/movil.png");
    expect(entregar).toThrow(/oscuro/);
    expect(estado()).toBe("in_progress");
  });

  it("C8: un punto posterior a la evidencia se rechaza nombrándolo", () => {
    armar("pantalla");
    evidencia(TRES);
    punto();
    expect(entregar).toThrow(/POINT-001/);
    expect(estado()).toBe("in_progress");
  });

  it("C9: una evidencia nueva, posterior al punto, se acepta", () => {
    armar("pantalla");
    evidencia(TRES);
    punto();
    evidencia(TRES);
    entregar();
    expect(estado()).toBe("awaiting_user_tests");
  });

  it.each([
    ["C10: backend sin evidencia visual se acepta", "backend" as Proyecto],
    ["C11: sin e2e-visual-paths se acepta sin evidencia visual", "sin-clave" as Proyecto],
  ])("%s", (_nombre, proyecto) => {
    armar(proyecto);
    entregar();
    expect(estado()).toBe("awaiting_user_tests");
  });
});

describe("las paradas de quien entrega (C12, C13)", () => {
  it("C12: runAutonomous se detiene con verification-failed y deja el ticket en in_progress", async () => {
    armar("pantalla", "approved");
    git("checkout", "-q", "-b", "trabajo");
    const resultado = await runAutonomous({
      paths: PATHS(),
      ticketId: ID,
      execute: () => {
        escribir("src/a.ts", "export const a = 2;\n");
        return { status: 0, stdout: "hecho", stderr: "" };
      },
    });
    expect(resultado.status).toBe("stopped");
    expect(resultado.stop?.reason).toBe("verification-failed");
    expect(estado()).toBe("in_progress");
  });

  it("C13: closeDelegated devuelve una parada y deja el ticket en in_progress", async () => {
    armar("pantalla");
    const feature = join(".valmen", "features", "kardex");
    escribir(
      join(feature, "feature.md"),
      "---\nschema_version: 2\nid: kardex\ntitle: Kardex\nstate: decomposed\ncreated: 2026-11-13\nupdated: 2026-11-13\n---\n\n# Kardex\n",
    );
    escribir(
      join(feature, "spec", "inventario", "spec.md"),
      "### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento\n\nTexto.\n",
    );
    escribir(
      join(feature, "tickets.yaml"),
      `feature: kardex\nsprints:\n  - id: S1\n    goal: Caja\n    tickets:\n      - id: ${ID}\n        title: Caja\n        depends_on: []\ncoverage:\n  - requirement: R-INV-001\n    covered_by:\n      - ${ID}\ngaps: []\n`,
    );
    materializeFeature(PATHS(), "kardex");
    grantDelegation({
      paths: PATHS(),
      feature: "kardex",
      quote: "Corre la feature completa y decide tú según tu recomendación",
      actor: "Juan",
    });
    const deps: DelegationDeps = {
      runGate: async (_gate, ticket) => {
        appendReceipt(PATHS(), ticket, reciboVigente());
        return { stdout: "", stderr: "", exitCode: 0 };
      },
      decide: recordHumanDecision,
      ...REAL_GIT,
    };
    const r = await closeDelegated(
      PATHS(),
      resolveDelegation(lab, undefined),
      ID,
      {
        environment: "local",
        tests: "node: 1 de 1 en verde",
        testsPassed: true,
        technicalSummary: "Caja.",
        functionalSummary: "La caja lista.",
        releaseImpact: "unreleased: sin migración.",
        visual: false,
        poConfirmation: undefined,
        usageSource: undefined,
        confidence: undefined,
        model: undefined,
        notes: undefined,
        files: ["src/a.ts"],
      } as never,
      deps,
    );
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toMatch(/verificación de pantalla/);
    expect(estado()).toBe("in_progress");
  });
});

describe("la receta del orquestador (C14–C16)", () => {
  const referencia = readFileSync(
    join(__dirname, "..", "skills", "corrida-orquestada", "referencias", "subagentes-por-fase.md"),
    "utf8",
  );
  it.each([
    ["C14: verifica antes de awaiting_user_tests con un subagente agent-verification", /antes de `awaiting_user_tests`[^]*`agent-verification`/],
    ["C15: anexa la evidencia x-e2e-visual en el worktree del ticket", /`x-e2e-visual`[^.]*se anexa en el worktree del ticket/],
    ["C16: repite las capturas tras devolver un defecto como punto", /defecto vuelve como punto[^.]*las capturas se repiten/],
  ])("%s", (_nombre, patron) => {
    expect(referencia).toMatch(patron);
  });
});
