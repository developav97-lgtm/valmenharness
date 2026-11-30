/**
 * Un `closed` rechazado por una ratificación pendiente no termina la delegación
 * (FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129, punto de la revisión final).
 *
 * `esDeLaDelegacion` vuelve pendiente cada aprobación por delegación; `closed` se rechaza hasta que
 * una persona ratifique. Ese rechazo no es una parada de la corrida: un `stop` vence la autorización
 * de QA de la corrida y apaga la aprobación sin `--reason` de los demás tickets.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type DelegationDeps,
  REAL_GIT,
  advanceDelegated,
  closeDelegated,
  runDelegation,
} from "../packages/cli/src/delegation.js";
import {
  DEFAULT_POLICY,
  buildReceipt,
  decide,
  type GateReceipt,
  type Proposition,
  type PropositionAnswer,
} from "../packages/gate/src/index.js";
import {
  appendReceipt,
  delegationProgress,
  grantDelegation,
  hardGateStop,
  readDelegation,
  readReceipts,
  resolveDelegation,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { calcularArbolProbado } from "../packages/engine/src/arbol-probado.js";
import { appendEvent } from "../packages/engine/src/mutate.js";
import { delegationCierre } from "../packages/engine/src/delegation.js";
import { materializeFeature } from "../packages/engine/src/materialize.js";
import { buildGateState } from "../packages/engine/src/state.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { renderFixtureTicket, writeFixtureTicket } from "./helpers/fixtures.js";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const FEATURE = join(".valmen", "features", "kardex");
const A = "FEATURE-INVENTARIO-MODELO-20260924";
const B = "FEATURE-INVENTARIO-API-20260924";
const PALABRAS = "Corre la feature completa y decide tú según tu recomendación";

const GRAFO = [
  "feature: kardex",
  "sprints:",
  "  - id: S1",
  "    goal: Modelo y API",
  "    tickets:",
  // Declarados al revés a propósito: el orden sale de las dependencias.
  `      - id: ${B}`,
  "        title: API de consulta",
  "        depends_on:",
  `          - ${A}`,
  `      - id: ${A}`,
  "        title: Modelo de datos",
  "        depends_on: []",
  "coverage:",
  "  - requirement: R-INV-001",
  "    covered_by:",
  `      - ${A}`,
  `      - ${B}`,
  "gaps: []",
  "",
].join("\n");

function ponerEstado(id: string, estado: string): void {
  const ruta = join(lab, "tickets", "2026", id, "ticket.md");
  writeFileSync(
    ruta,
    readFileSync(ruta, "utf8").replace(
      /^workflow_status: .*$/m,
      `workflow_status: ${estado}`,
    ),
    "utf8",
  );
}

function recibo(ticket: string, gate: string, valor: number): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  // El recibo de `qa-mechanical` guarda el árbol probado, como lo deja la compuerta de verdad
  // (R-REV-001): sin él, la entrega dentro de un repositorio git no sabe qué código se verificó.
  const arbol = gate === "qa-mechanical" ? calcularArbolProbado(PATHS()) : null;
  return buildReceipt({
    id: `GR-20261006-${ticket}-${gate}-${readReceipts(PATHS(), ticket).length + 1}`,
    gate,
    propositions: proposiciones,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ticket, revision: "1" },
    decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
    // El recibo congela el estado real del ticket: el motor compara ese hash al entregar.
    state: buildGateState(
      readFileSync(join(lab, "tickets", "2026", ticket, "ticket.md"), "utf8"),
    ),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: new Date().toISOString(),
    ...(arbol === null ? {} : { testedTree: arbol.registro }),
  });
}

/** Un evaluador falso: cada corrida de compuerta deja el recibo del valor dado. */
function deps(valores: Record<string, number>): DelegationDeps & { corridas: string[] } {
  const corridas: string[] = [];
  return {
    corridas,
    runGate: async (gate, ticket) => {
      corridas.push(`${ticket}:${gate}`);
      appendReceipt(PATHS(), ticket, recibo(ticket, gate, valores[gate] ?? 0.99));
      return { stdout: "", stderr: "", exitCode: 0 };
    },
    decide: recordHumanDecision,
    ...REAL_GIT,
  };
}

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: lab, encoding: "utf8" }).trim();
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-deleg-"));
  mkdirSync(join(lab, FEATURE, "spec", "inventario"), { recursive: true });
  writeFileSync(
    join(lab, FEATURE, "feature.md"),
    [
      "---",
      "schema_version: 2",
      "id: kardex",
      "title: Kardex de inventario",
      "state: decomposed",
      "created: 2026-09-24",
      "updated: 2026-09-24",
      "---",
      "",
      "# Kardex de inventario",
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    join(lab, FEATURE, "spec", "inventario", "spec.md"),
    "### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento\n\nEl kardex lista entradas y salidas.\n",
    "utf8",
  );
  writeFileSync(join(lab, FEATURE, "tickets.yaml"), GRAFO, "utf8");
  materializeFeature(PATHS(), "kardex");
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});


function estadoDe(id: string): string {
  return /^workflow_status: (.*)$/m.exec(
    readFileSync(join(lab, "tickets", "2026", id, "ticket.md"), "utf8"),
  )?.[1] as string;
}

describe("closed por delegación con ratificación pendiente", () => {
  const CIERRE = {
    environment: "local",
    tests: "npx vitest run: 12 de 12 en verde",
    testsPassed: true,
    technicalSummary: "Se agregó el modelo.",
    functionalSummary: "El kardex registra movimientos.",
    releaseImpact: "unreleased: sin migración.",
    visual: false,
    poConfirmation: undefined,
    usageSource: undefined,
    confidence: undefined,
    model: undefined,
    notes: undefined,
  } as const;

  beforeEach(() => {
    grantDelegation({ paths: PATHS(), feature: "kardex", quote: PALABRAS, actor: "Juan" });
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "T");
    mkdirSync(join(lab, "src"), { recursive: true });
    writeFileSync(join(lab, "src", "a.ts"), "export const a = 1;\n");
    git("add", "src/a.ts");
    git("commit", "-q", "-m", "implementación");
    const base = renderFixtureTicket({
      id: A,
      workflowStatus: "in_progress",
      type: "FEATURE",
      module: "INVENTARIO",
      criterios: "- [ ] El modelo registra movimientos\n      <!-- test: npx vitest run -->",
    })
      .replace(
        "## Implementación\n\nPendiente.",
        "## Implementación\n\nSe agregó `src/a.ts` con el modelo del kardex.",
      )
      .replace(
        "## Pruebas\n\nPendiente de ejecución.",
        "## Pruebas\n\nComando: `npx vitest run` en la raíz; resultado esperado: todo en verde.",
      );
    writeFileSync(join(lab, "tickets", "2026", A, "ticket.md"), base, "utf8");
    // El plan lo aprobó la delegación: queda pendiente de ratificar.
    appendEvent(
      PATHS(),
      A,
      "plan-approved",
      JSON.stringify({ source: "delegacion", authorizationId: "DEL-1" }),
    );
  });

  it("el closed rechazado no escribe un stop: la delegación sigue viva", async () => {
    const d = resolveDelegation(lab, undefined);
    const r = await closeDelegated(PATHS(), d, A, { ...CIERRE, files: ["src/a.ts"] }, deps({}));
    expect(estadoDe(A)).toBe("qa_approved");
    const eventos = readFileSync(join(lab, ".valmen", "delegations", `${d.id}.jsonl`), "utf8");
    expect(eventos).not.toContain('"kind":"stop"');
    expect(delegationCierre(lab, d.id).estado).toBe("viva");
    expect(r.stdout + r.stderr).not.toContain("DETENIDO");
  });

  it("lo informa como pendiente de ratificar con el comando y no cierra el ticket", async () => {
    const d = resolveDelegation(lab, undefined);
    const r = await closeDelegated(PATHS(), d, A, { ...CIERRE, files: ["src/a.ts"] }, deps({}));
    const texto = r.stdout + r.stderr;
    expect(texto).toContain("pendiente de ratificar");
    expect(texto).toContain(`valmen ratify --id ${A}`);
    expect(texto).toContain("valmen ratify --feature kardex");
    expect(estadoDe(A)).not.toBe("closed");
  });

  it("control: un fallo que no es de ratificación sigue deteniendo la delegación", async () => {
    const d = resolveDelegation(lab, undefined);
    const r = await closeDelegated(PATHS(), d, A, { ...CIERRE, testsPassed: false, files: ["src/a.ts"] }, deps({}));
    expect(r.exitCode).not.toBe(0);
  });
});
