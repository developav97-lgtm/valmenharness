/**
 * `delegation close --feature`: cierra en lote los tickets de la feature que esperan al PO
 * (FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type DelegationDeps,
  REAL_GIT,
  closeFeatureBatch,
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
const T = [1, 2, 3, 4, 5].map((n) => `FEATURE-INVENTARIO-LOTE${n}-20261210`) as [
  string,
  string,
  string,
  string,
  string,
];
const SEG = "SECURITY-INVENTARIO-LOTE6-20261210";
const PALABRAS = "Corre la feature completa y decide tú según tu recomendación";
const FRASE = "«Todo probado y conforme» — Juan, 2026-12-10";

// T3 depende de T1; se declara antes para que el orden salga de las dependencias.
const GRAFO = [
  "feature: kardex",
  "sprints:",
  "  - id: S1",
  "    goal: Lote",
  "    tickets:",
  ...[2, 3, 1, 4, 5].flatMap((n) => [
    `      - id: ${T[n - 1]}`,
    `        title: Ticket ${n}`,
    n === 3 ? `        depends_on:\n          - ${T[0]}` : "        depends_on: []",
  ]),
  `      - id: ${SEG}`,
  "        title: Seguridad",
  "        depends_on: []",
  "coverage:",
  "  - requirement: R-INV-001",
  "    covered_by:",
  ...[...T, SEG].map((t) => `      - ${t}`),
  "gaps: []",
  "",
].join("\n");

function recibo(ticket: string, gate: string): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: 0.99 },
  ];
  const arbol = gate === "qa-mechanical" ? calcularArbolProbado(PATHS()) : null;
  return buildReceipt({
    id: `GR-20261210-${ticket}-${gate}-${readReceipts(PATHS(), ticket).length + 1}`,
    gate,
    propositions: proposiciones,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ticket, revision: "1" },
    decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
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

function deps(): DelegationDeps {
  return {
    runGate: async (gate, ticket) => {
      appendReceipt(PATHS(), ticket, recibo(ticket, gate));
      return { stdout: "", stderr: "", exitCode: 0 };
    },
    decide: recordHumanDecision,
    ...REAL_GIT,
  };
}

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: lab, encoding: "utf8" }).trim();
}

function estadoDe(id: string): string {
  return /^workflow_status: (.*)$/m.exec(leerTicket(id))?.[1] as string;
}

function leerTicket(id: string): string {
  return readFileSync(join(lab, "tickets", "2026", id, "ticket.md"), "utf8");
}

function eventos(): string {
  const d = resolveDelegation(lab, undefined);
  return readFileSync(join(lab, ".valmen", "delegations", `${d.id}.jsonl`), "utf8");
}

/** Un ticket esperando al PO, con su resumen de implementación y su contrato de pruebas. */
function ticketEsperando(
  id: string,
  o: { resumen?: boolean; porRatificar?: boolean } = {},
): void {
  let texto = renderFixtureTicket({
    id,
    workflowStatus: "awaiting_user_tests",
    type: id.split("-")[0] as string,
    module: "INVENTARIO",
    criterios: "- [x] Registra movimientos\n      <!-- test: npx vitest run -->",
  });
  if (o.resumen !== false) {
    texto = texto
      .replace(
        "## Implementación\n\nPendiente.",
        `## Implementación\n\nSe agregó \`src/a.ts\` con el modelo de ${id}.\n\nSegundo párrafo.`,
      )
      .replace(
        "## Pruebas\n\nPendiente de ejecución.",
        "## Pruebas\n\nComando: `npx vitest run` en la raíz; resultado esperado: todo en verde.",
      );
  }
  writeFileSync(join(lab, "tickets", "2026", id, "ticket.md"), texto, "utf8");
  if (o.porRatificar === true) {
    appendEvent(
      PATHS(),
      id,
      "plan-approved",
      JSON.stringify({ source: "delegacion", authorizationId: "DEL-1" }),
    );
  }
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-lote-"));
  mkdirSync(join(lab, FEATURE, "spec", "inventario"), { recursive: true });
  writeFileSync(
    join(lab, FEATURE, "feature.md"),
    [
      "---",
      "schema_version: 2",
      "id: kardex",
      "title: Kardex de inventario",
      "state: decomposed",
      "created: 2026-12-10",
      "updated: 2026-12-10",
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
  grantDelegation({ paths: PATHS(), feature: "kardex", quote: PALABRAS, actor: "Juan" });
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  mkdirSync(join(lab, "src"), { recursive: true });
  writeFileSync(join(lab, "src", "a.ts"), "export const a = 1;\n");
  git("add", "src/a.ts");
  git("commit", "-q", "-m", "implementación");
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

const lote = () =>
  closeFeatureBatch(PATHS(), resolveDelegation(lab, undefined), FRASE, deps());

describe("delegation close --feature", () => {
  it("cierra en orden de dependencias los cinco tickets de la feature", async () => {
    T.forEach((t) => ticketEsperando(t));
    const r = await lote();
    expect(r.exitCode, r.stdout + r.stderr).toBe(0);
    T.forEach((t) => expect(estadoDe(t)).toBe("closed"));
    const cierres = [...eventos().matchAll(/"kind":"close","ticketId":"([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(cierres).toHaveLength(5);
    expect(cierres.indexOf(T[0])).toBeLessThan(cierres.indexOf(T[2]));
  });

  it("el ciclo de QA lleva la frase literal del PO en cada ticket cerrado", async () => {
    T.slice(0, 2).forEach((t) => ticketEsperando(t));
    await lote();
    for (const t of T.slice(0, 2)) {
      expect(estadoDe(t)).toBe("closed");
      expect(leerTicket(t)).toContain(FRASE);
    }
  });

  it("un SECURITY entre tres se omite por gate humano duro, sin evento stop", async () => {
    ticketEsperando(T[0]);
    ticketEsperando(SEG);
    ticketEsperando(T[3]);
    const r = await lote();
    expect(estadoDe(T[0]), r.stdout + r.stderr).toBe("closed");
    expect(estadoDe(T[3])).toBe("closed");
    expect(estadoDe(SEG)).toBe("awaiting_user_tests");
    expect(r.exitCode).not.toBe(0);
    expect(r.stdout).toContain(`${SEG} — gate humano duro`);
    expect(eventos()).not.toContain('"kind":"stop"');
  });

  it("un ticket con ratificación pendiente se omite con su motivo y el lote sigue", async () => {
    ticketEsperando(T[0], { porRatificar: true });
    ticketEsperando(T[1]);
    const r = await lote();
    expect(estadoDe(T[0])).toBe("qa_approved");
    expect(estadoDe(T[1])).toBe("closed");
    expect(r.exitCode).not.toBe(0);
    expect(r.stdout).toContain(`${T[0]} — `);
    expect(r.stdout).toContain("pendiente de ratificar");
  });

  it("un ticket sin resumen de implementación se omite con su motivo y el lote sigue", async () => {
    ticketEsperando(T[0], { resumen: false });
    ticketEsperando(T[1]);
    const r = await lote();
    expect(estadoDe(T[0])).toBe("awaiting_user_tests");
    expect(estadoDe(T[1])).toBe("closed");
    expect(r.stdout).toContain(`${T[0]} — sin resumen`);
  });

  it("el código de salida es 0 sin omitidos y lista cerrados y omitidos; el CLI exige la frase y la feature", async () => {
    ticketEsperando(T[0]);
    const d = deps();
    const sinFrase = await runDelegation(PATHS(), ["close"], { feature: "kardex" }, d);
    expect(sinFrase.exitCode).toBe(2);
    expect(sinFrase.stderr).toContain("--po-confirmation");
    const otra = await runDelegation(
      PATHS(),
      ["close"],
      { feature: "otra", "po-confirmation": FRASE },
      d,
    );
    expect(otra.exitCode).toBe(2);
    const conId = await runDelegation(
      PATHS(),
      ["close"],
      { feature: "kardex", id: T[0], "po-confirmation": FRASE },
      d,
    );
    expect(conId.exitCode).toBe(2);
    const ok = await runDelegation(
      PATHS(),
      ["close"],
      { feature: "kardex", "po-confirmation": FRASE },
      d,
    );
    expect(ok.exitCode, ok.stderr).toBe(0);
    expect(ok.stdout).toContain(`Cerrados (1): ${T[0]}`);
    expect(ok.stdout).toContain("Omitidos (0)");

    ticketEsperando(T[1], { resumen: false });
    const con = await runDelegation(
      PATHS(),
      ["close"],
      { feature: "kardex", "po-confirmation": FRASE },
      d,
    );
    expect(con.exitCode).not.toBe(0);
    expect(con.stdout).toContain("Omitidos (1)");
  });
});
