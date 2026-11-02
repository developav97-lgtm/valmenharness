/**
 * `valmen delegation advance --phase analysis|plan`: el paso compuesto que cierra una fase del
 * subagente (validar, mover, revisión previa y compuerta) con una salida corta y la línea del
 * commit WIP (FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101).
 *
 * Lo que fija:
 * - cierra la fase y nada más: no aprueba el plan ni lee ni escribe la delegación;
 * - un REVIEW o un BLOCK salen con código 3 y dicen quién decide, con la línea de `valmen resume`;
 * - la revisión previa corre antes de mover: con hallazgos el ticket no se mueve;
 * - el WIP nombra solo el ticket y su recibo, nunca `tickets/index.md`.
 */
import { execFileSync } from "node:child_process";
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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { run } from "../packages/cli/src/main.js";
import {
  type DelegationDeps,
  REAL_GIT,
  cerrarFase,
  runDelegation,
} from "../packages/cli/src/delegation.js";
import { parseTicket } from "../packages/core/src/index.js";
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
  computeNextStep,
  grantDelegation,
  readReceipts,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { buildGateState } from "../packages/engine/src/state.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-INVENTARIO-FASE-20261101";
const RUTA_TICKET = `tickets/2026/${ID}/ticket.md`;
const RUTA_RECIBO = `.valmen/receipts/${ID}.jsonl`;

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });

function escribirTicket(estado: string): void {
  const dir = join(lab, "tickets", "2026", ID);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "ticket.md"),
    renderFixtureTicket({
      id: ID,
      workflowStatus: estado,
      type: "FEATURE",
      module: "INVENTARIO",
      plan: [
        "- Gate de plan y aprobación: pendiente",
        "- Pasos ordenados:",
        "  1. Cambiar `BackEnd/pos/filters.py`.",
        "- Rollback: revertir.",
      ].join("\n"),
    }),
    "utf8",
  );
}

function estadoDe(): string {
  return parseTicket(readFileSync(join(lab, RUTA_TICKET), "utf8")).fields.workflow_status;
}

function textoDelTicket(): string {
  return readFileSync(join(lab, RUTA_TICKET), "utf8");
}

function reciboFalso(gate: string, valor: number): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: valor },
  ];
  return buildReceipt({
    id: `GR-20261101-${ID}-${gate}-${readReceipts(PATHS(), ID).length + 1}`,
    gate,
    propositions: proposiciones,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ID, revision: "1" },
    decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
    state: buildGateState(textoDelTicket()),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: new Date().toISOString(),
  });
}

/** Un evaluador falso: cada corrida de compuerta deja el recibo con el valor pedido. */
function deps(
  valores: Record<string, number> = {},
  hallazgos: string[] = [],
): DelegationDeps & { corridas: string[]; revisiones: string[] } {
  const corridas: string[] = [];
  const revisiones: string[] = [];
  return {
    corridas,
    revisiones,
    runGate: async (gate) => {
      corridas.push(gate);
      appendReceipt(PATHS(), ID, reciboFalso(gate, valores[gate] ?? 0.99));
      return { stdout: "", stderr: "", exitCode: 0 };
    },
    decide: recordHumanDecision,
    precheck: ({ gateId }) => {
      revisiones.push(gateId);
      return {
        findings: hallazgos.map((message) => ({
          id: "marcador_vacio" as const,
          message,
        })),
        skipped: [],
      };
    },
    ...REAL_GIT,
  };
}

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: lab, encoding: "utf8" }).trim();
}

/** El laboratorio queda commiteado: lo que `git status` vea sucio después lo hizo el paso. */
function iniciarGit(): void {
  git("init", "-q");
  git("config", "user.email", "qa@valmen.test");
  git("config", "user.name", "QA");
  mkdirSync(join(lab, "tickets"), { recursive: true });
  writeFileSync(join(lab, "tickets", "index.md"), "# índice\n", "utf8");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
}

function lineas(texto: string): string[] {
  return texto.split("\n").filter((l) => l.trim() !== "");
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-fase-"));
  escribirTicket("intake");
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("delegation advance --phase analysis", () => {
  it("C1: un ticket en intake cuya compuerta analysis aprueba queda en analyzed", async () => {
    iniciarGit();
    const d = deps();
    const r = await cerrarFase(PATHS(), ID, "analysis", d);
    expect(r.exitCode).toBe(0);
    expect(estadoDe()).toBe("analyzed");
    expect(d.corridas).toEqual(["analysis"]);
  });

  it("C2: la salida tiene a lo sumo diez líneas", async () => {
    iniciarGit();
    const r = await cerrarFase(PATHS(), ID, "analysis", deps());
    expect(lineas(r.stdout).length).toBeLessThanOrEqual(10);
    expect(lineas(r.stdout).length).toBeGreaterThan(0);
  });

  it("C3: la salida nombra el id del recibo de la compuerta analysis", async () => {
    iniciarGit();
    const r = await cerrarFase(PATHS(), ID, "analysis", deps());
    const recibo = readReceipts(PATHS(), ID).find((x) => x.gate === "analysis");
    expect(recibo).toBeDefined();
    expect(r.stdout).toContain(`Recibo: ${recibo?.id}`);
  });

  describe("con la compuerta analysis en REVIEW", () => {
    it("C4: el ticket sigue en analyzed", async () => {
      iniciarGit();
      await cerrarFase(PATHS(), ID, "analysis", deps({ analysis: 0.72 }));
      expect(estadoDe()).toBe("analyzed");
    });

    it("C5: la salida contiene la línea de decisión que calcula computeNextStep", async () => {
      iniciarGit();
      const r = await cerrarFase(PATHS(), ID, "analysis", deps({ analysis: 0.72 }));
      const paso = computeNextStep(
        PATHS(),
        parseTicket(textoDelTicket()),
        readReceipts(PATHS(), ID),
      );
      const decision = paso.alto ?? paso.pasos[0] ?? "";
      expect(decision).not.toBe("");
      expect(r.stdout).toContain(decision);
    });

    it("C6: el paso sale con código 3", async () => {
      iniciarGit();
      const r = await cerrarFase(PATHS(), ID, "analysis", deps({ analysis: 0.72 }));
      expect(r.exitCode).toBe(3);
    });
  });

  it("C7: un análisis con hallazgos de la revisión previa deja el ticket en intake", async () => {
    iniciarGit();
    const d = deps({}, ["Diagnóstico: queda un marcador sin llenar."]);
    const r = await cerrarFase(PATHS(), ID, "analysis", d);
    expect(r.exitCode).toBe(3);
    expect(estadoDe()).toBe("intake");
    expect(d.corridas).toEqual([]);
    expect(lineas(r.stderr).length).toBeLessThanOrEqual(10);
    expect(r.stderr).toContain(`valmen precheck analysis --id ${ID}`);
  });
});

describe("delegation advance --phase plan", () => {
  beforeEach(() => {
    escribirTicket("analyzed");
  });

  it("C8: un ticket en analyzed cuya compuerta plan aprueba queda en planned", async () => {
    iniciarGit();
    const d = deps();
    const r = await cerrarFase(PATHS(), ID, "plan", d);
    expect(r.exitCode).toBe(0);
    expect(estadoDe()).toBe("planned");
    expect(d.corridas).toEqual(["plan"]);
  });

  it("C9: no escribe el evento plan-approved en el ticket", async () => {
    iniciarGit();
    await cerrarFase(PATHS(), ID, "plan", deps());
    expect(estadoDe()).toBe("planned");
    expect(textoDelTicket()).not.toContain("plan-approved");
  });
});

describe("la fase no depende de la delegación", () => {
  it("C10: --phase analysis funciona en un registro sin ninguna delegación", async () => {
    iniciarGit();
    expect(existsSync(join(lab, ".valmen", "delegations"))).toBe(false);
    const r = await runDelegation(
      PATHS(),
      ["advance"],
      { id: ID, phase: "analysis" },
      deps(),
    );
    expect(r.exitCode).toBe(0);
    expect(estadoDe()).toBe("analyzed");
    expect(existsSync(join(lab, ".valmen", "delegations"))).toBe(false);
  });

  it("C11: --phase analysis no anexa líneas al archivo de la delegación vigente", async () => {
    const d = grantDelegation({
      paths: PATHS(),
      tickets: [ID],
      quote: "Corre el ticket y decide tú",
      actor: "Juan",
    });
    iniciarGit();
    const archivo = join(lab, ".valmen", "delegations", `${d.id}.jsonl`);
    const antes = readFileSync(archivo, "utf8");
    await cerrarFase(PATHS(), ID, "analysis", deps());
    expect(estadoDe()).toBe("analyzed");
    expect(readFileSync(archivo, "utf8")).toBe(antes);
  });
});

describe("la línea WIP", () => {
  it("C12: nombra solo el ticket.md y su recibo, sin tickets/index.md", async () => {
    iniciarGit();
    // El índice también queda sucio, como en un registro de verdad: no debe aparecer.
    writeFileSync(join(lab, "tickets", "index.md"), "# índice cambiado\n", "utf8");
    const r = await cerrarFase(PATHS(), ID, "analysis", deps());
    const wip = lineas(r.stdout).find((l) => l.startsWith("WIP:")) ?? "";
    expect(wip).toContain(`git add ${RUTA_TICKET} ${RUTA_RECIBO}`);
    expect(wip).toContain(`git commit -m "wip(${ID}): analysis APPROVE"`);
    expect(wip).not.toContain("tickets/index.md");
    expect(wip).not.toContain("-A");
  });

  it("C12: fuera de un repositorio git dice que no hay rama donde commitear", async () => {
    const r = await cerrarFase(PATHS(), ID, "analysis", deps());
    const wip = lineas(r.stdout).find((l) => l.startsWith("WIP:")) ?? "";
    expect(wip).toContain("repositorio git");
    expect(wip).not.toContain("git add");
  });
});

describe("la bandera --phase del despachador", () => {
  it("C13: un valor distinto de analysis|plan sale con código 2 y nombra los dos", async () => {
    const errores: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation(((texto: string) => {
      errores.push(String(texto));
      return true;
    }) as typeof process.stderr.write);
    const codigo = await run([
      "delegation",
      "advance",
      "--id",
      ID,
      "--phase",
      "otra",
      "--root",
      lab,
    ]);
    expect(codigo).toBe(2);
    expect(errores.join("")).toContain("analysis|plan");
  });
});
