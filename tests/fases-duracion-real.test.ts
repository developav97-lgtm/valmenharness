/**
 * El registro de fases guarda la duración real (FEATURE-ENGINE-FASES-DURACION-REAL-20261113,
 * R-MED-001): una fila medida de análisis, plan e implementación con inicio, fin, duración y
 * medición, y la fila declarada distinguible.
 *
 * Los eventos del ticket llevan `at` fijos (la transición recibe un reloj) para que la duración
 * sea exacta y la prueba no dependa de la hora de la máquina.
 */
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { armarParte } from "../packages/cli/src/hermes.js";
import {
  type DelegationDeps,
  REAL_GIT,
  cerrarFase,
  closeDelegated,
} from "../packages/cli/src/delegation.js";
import { run } from "../packages/cli/src/main.js";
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
  armarBriefDeSubagente,
  grantDelegation,
  readReceipts,
  registrarFase,
  renderBriefDeSubagente,
  resolveDelegation,
  transition,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { calcularArbolProbado } from "../packages/engine/src/arbol-probado.js";
import {
  fasesPath,
  leerFases,
  registrarFaseDeCierre,
  registrarInicioDeFase,
} from "../packages/engine/src/journey-phases.js";
import { buildGateState } from "../packages/engine/src/state.js";
import { pathsFor } from "../packages/mcp/src/main.js";
import { callTool } from "../packages/mcp/src/tools.js";
import { handleApi } from "../packages/server/src/server.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { crearEntornoOla } from "./helpers/ola.js";
import { renderFixtureTicket, writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-ENGINE-MEDICION-20261113";
const RUTA_TICKET = (): string => join(lab, "tickets", "2026", ID, "ticket.md");
const CREADO = "2026-11-13T09:00:00.000Z";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });

function texto(): string {
  return readFileSync(RUTA_TICKET(), "utf8");
}

/** Escribe el ticket; el evento de creación lleva hora cuando `creado` no es `null`. */
function escribirTicket(estado: string, creado: string | null = CREADO): void {
  writeFixtureTicket(lab, {
    id: ID,
    workflowStatus: estado,
    type: "FEATURE",
    module: "ENGINE",
  });
  if (creado === null) return;
  writeFileSync(
    RUTA_TICKET(),
    texto().replace(
      '"action": "created"',
      `"at": ${JSON.stringify(creado)},\n    "action": "created"`,
    ),
    "utf8",
  );
}

/** Mueve el ticket con un reloj fijo, como lo hace la transición del motor. */
function mover(to: string, at: string): void {
  transition({
    paths: PATHS(),
    ticketId: ID,
    entity: "ticket",
    to,
    now: () => new Date(at),
  });
}

function reciboFalso(ticket: string, gate: string): GateReceipt {
  const proposiciones: Proposition[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", instructions: "cubre", weight: 3 },
  ];
  const respuestas: PropositionAnswer[] = [
    { id: "cubre_todos_los_criterios", kind: "noul", value: 0.99 },
  ];
  const arbol = gate === "qa-mechanical" ? calcularArbolProbado(PATHS()) : null;
  return buildReceipt({
    id: `GR-20261113-${ticket}-${gate}-${readReceipts(PATHS(), ticket).length + 1}`,
    gate,
    propositions: proposiciones,
    policy: DEFAULT_POLICY,
    subject: { type: "ticket", id: ticket, revision: "1" },
    decision: decide(proposiciones, respuestas, DEFAULT_POLICY),
    state: buildGateState(texto()),
    answers: respuestas,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: new Date().toISOString(),
    ...(arbol === null ? {} : { testedTree: arbol.registro }),
  });
}

function cierre(to: string, env: Record<string, string | undefined> = {}) {
  return registrarFaseDeCierre({
    root: lab,
    ticketId: ID,
    ticketText: texto(),
    to,
    env,
    ahora: () => new Date("2026-11-13T23:00:00.000Z"),
  });
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-fases-real-"));
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(join(lab, ".valmen", "config.yaml"), "name: Laboratorio\n", "utf8");
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
  vi.restoreAllMocks();
  delete process.env["VALMEN_UNATTENDED"];
});

describe("la fila de implementación", () => {
  beforeEach(() => {
    escribirTicket("approved");
    mover("in_progress", "2026-11-13T10:00:00.000Z");
    appendReceipt(PATHS(), ID, reciboFalso(ID, "qa-mechanical"));
    mover("awaiting_user_tests", "2026-11-13T10:14:00.000Z");
  });

  it("C1: 14 minutos en in_progress dejan una fila de implementation de 840000 ms", () => {
    const fila = cierre("awaiting_user_tests");
    expect(fila?.fase).toBe("implementation");
    expect(fila?.duracionMs).toBe(840_000);
    expect(leerFases(lab).filter((f) => f.fase === "implementation")).toHaveLength(1);
  });

  it("C2: la fila lleva medicion medida", () => {
    expect(cierre("awaiting_user_tests")?.medicion).toBe("medida");
  });

  it("C3: el inicio es el at de la transición a in_progress", () => {
    expect(cierre("awaiting_user_tests")?.inicio).toBe("2026-11-13T10:00:00.000Z");
  });

  it("C4: el fin es el at de la transición a awaiting_user_tests", () => {
    expect(cierre("awaiting_user_tests")?.fin).toBe("2026-11-13T10:14:00.000Z");
  });
});

describe("el inicio de la fila de análisis", () => {
  it("C5: con una marca de delegation start posterior a la creación, el inicio sale de la marca", () => {
    escribirTicket("intake");
    registrarInicioDeFase(lab, {
      ticketId: ID,
      fase: "analysis",
      at: "2026-11-13T09:30:00.000Z",
    });
    mover("analyzed", "2026-11-13T10:00:00.000Z");
    const fila = cierre("analyzed");
    expect(fila?.fase).toBe("analysis");
    expect(fila?.inicio).toBe("2026-11-13T09:30:00.000Z");
    expect(fila?.duracionMs).toBe(30 * 60_000);
    expect(fila?.origenDelInicio).toContain("delegation start");
    // La marca no sale como fila: solo la de cierre.
    expect(leerFases(lab)).toHaveLength(1);
  });

  it("C6: sin marca, el inicio es la creación del ticket y el origen lo dice", () => {
    escribirTicket("intake");
    mover("analyzed", "2026-11-13T10:00:00.000Z");
    const fila = cierre("analyzed");
    expect(fila?.inicio).toBe(CREADO);
    expect(fila?.duracionMs).toBe(60 * 60_000);
    expect(fila?.origenDelInicio).toBe("creación del ticket");
  });

  it("C7: una marca anterior a la apertura del tramo no se usa como inicio", () => {
    escribirTicket("intake");
    registrarInicioDeFase(lab, {
      ticketId: ID,
      fase: "analysis",
      at: "2026-11-13T08:00:00.000Z",
    });
    mover("analyzed", "2026-11-13T10:00:00.000Z");
    const fila = cierre("analyzed");
    expect(fila?.inicio).toBe(CREADO);
    expect(fila?.origenDelInicio).toBe("creación del ticket");
  });
});

describe("los puntos de entrada", () => {
  const salida = (): void => {
    vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never);
    vi.spyOn(process.stderr, "write").mockImplementation((() => true) as never);
  };

  it("C8: valmen transition --to analyzed deja una fila de análisis medida", async () => {
    escribirTicket("intake");
    salida();
    const codigo = await run([
      "transition",
      "--id",
      ID,
      "--entity",
      "ticket",
      "--to",
      "analyzed",
      "--root",
      lab,
    ]);
    expect(codigo).toBe(0);
    const filas = leerFases(lab);
    expect(filas).toHaveLength(1);
    expect(filas[0]?.fase).toBe("analysis");
    expect(filas[0]?.medicion).toBe("medida");
  });

  it("C9: mover_ticket a planned deja una fila de plan medida", async () => {
    escribirTicket("intake");
    mover("analyzed", "2026-11-13T09:10:00.000Z");
    const r = await callTool(
      { paths: pathsFor(lab), credentialsFile: undefined },
      "mover_ticket",
      { id: ID, to: "planned" },
    );
    expect(r.isError).toBe(false);
    const filas = leerFases(lab);
    expect(filas).toHaveLength(1);
    expect(filas[0]?.fase).toBe("plan");
    expect(filas[0]?.medicion).toBe("medida");
  });

  it("C12: con VALMEN_UNATTENDED=1, valmen transition --to analyzed no anexa ninguna fila", async () => {
    escribirTicket("intake");
    process.env["VALMEN_UNATTENDED"] = "1";
    salida();
    const codigo = await run([
      "transition",
      "--id",
      ID,
      "--entity",
      "ticket",
      "--to",
      "analyzed",
      "--root",
      lab,
    ]);
    expect(codigo).toBe(0);
    expect(leerFases(lab)).toEqual([]);
  });

  describe("el paso compuesto y el cierre delegado", () => {
    const deps = (): DelegationDeps => ({
      runGate: async (gate, ticket) => {
        appendReceipt(PATHS(), ticket, reciboFalso(ticket, gate));
        return { stdout: "", stderr: "", exitCode: 0 };
      },
      decide: recordHumanDecision,
      precheck: () => ({ findings: [], skipped: [] }),
      ...REAL_GIT,
    });

    function git(...args: string[]): string {
      return execFileSync("git", args, { cwd: lab, encoding: "utf8" }).trim();
    }

    function iniciarGit(): void {
      git("init", "-q");
      git("config", "user.email", "qa@valmen.test");
      git("config", "user.name", "QA");
      git("add", "-A");
      git("commit", "-q", "-m", "base");
    }

    it("C10: delegation advance --phase analysis deja una fila de análisis medida", async () => {
      escribirTicket("intake");
      iniciarGit();
      const r = await cerrarFase(PATHS(), ID, "analysis", deps());
      expect(r.exitCode, r.stderr).toBe(0);
      const filas = leerFases(lab);
      expect(filas).toHaveLength(1);
      expect(filas[0]?.fase).toBe("analysis");
      expect(filas[0]?.medicion).toBe("medida");
    });

    it("C17: la línea WIP nombra fases.jsonl cuando la fase anexó una fila", async () => {
      escribirTicket("intake");
      iniciarGit();
      const r = await cerrarFase(PATHS(), ID, "analysis", deps());
      const wip = r.stdout.split("\n").find((l) => l.startsWith("WIP:")) ?? "";
      expect(wip).toContain(".valmen/journeys/fases.jsonl");
      expect(wip).not.toContain("tickets/index.md");
      expect(wip).not.toContain("-A");
    });

    it("C11: el paso a awaiting_user_tests de delegation close deja una fila de implementación medida", async () => {
      escribirTicket("approved");
      mover("in_progress", "2026-11-13T10:00:00.000Z");
      writeFileSync(
        RUTA_TICKET(),
        renderFixtureTicket({
          id: ID,
          workflowStatus: "in_progress",
          type: "FEATURE",
          module: "ENGINE",
        })
          .replace(
            "## Implementación\n\nPendiente.",
            "## Implementación\n\nSe agregó `src/a.ts`.",
          )
          .replace(
            "## Pruebas\n\nPendiente de ejecución.",
            "## Pruebas\n\nComando: `npx vitest run` en la raíz; resultado esperado: todo en verde.",
          )
          .replace(
            '"action": "created"',
            `"at": ${JSON.stringify(CREADO)},\n    "action": "created"`,
          )
          .replace(
            /\n\]\n```\s*$/,
            `,\n  {\n    "kind": "ticket-event",\n    "id": "EVENT-003",\n    "date": "2026-11-13",\n    "at": "2026-11-13T10:00:00.000Z",\n    "action": "ticket-transition",\n    "actor": "cli",\n    "details": "Workflow: approved -> in_progress."\n  }\n]\n\`\`\`\n`,
          ),
        "utf8",
      );
      mkdirSync(join(lab, "src"), { recursive: true });
      writeFileSync(join(lab, "src", "a.ts"), "export const a = 1;\n");
      iniciarGit();
      grantDelegation({
        paths: PATHS(),
        tickets: [ID],
        quote: "Corre el ticket y decide tú",
        actor: "Juan",
      });
      const r = await closeDelegated(
        PATHS(),
        resolveDelegation(lab, undefined),
        ID,
        {
          files: ["src/a.ts"],
          environment: "local",
          tests: "npx vitest run: en verde",
          testsPassed: true,
          technicalSummary: "Se agregó el modelo.",
          functionalSummary: "Registra movimientos.",
          releaseImpact: "unreleased: sin migración.",
          visual: true,
          poConfirmation: undefined,
          usageSource: undefined,
          confidence: undefined,
          model: undefined,
          notes: undefined,
        },
        deps(),
      );
      expect(r.exitCode, r.stderr).toBe(0);
      expect(parseTicket(texto()).fields.workflow_status).toBe("awaiting_user_tests");
      const filas = leerFases(lab);
      expect(filas).toHaveLength(1);
      expect(filas[0]?.fase).toBe("implementation");
      expect(filas[0]?.medicion).toBe("medida");
      expect(filas[0]?.inicio).toBe("2026-11-13T10:00:00.000Z");
    });
  });
});

describe("las filas declaradas y las anteriores", () => {
  it("C13: la fila de review-agent --producer se lee con medicion declarada", async () => {
    escribirTicket("analyzed");
    vi.spyOn(process.stdout, "write").mockImplementation((() => true) as never);
    vi.spyOn(process.stderr, "write").mockImplementation((() => true) as never);
    await run([
      "review-agent",
      "--id",
      ID,
      "--stage",
      "analysis",
      "--producer",
      "claude-opus-5-5",
      "--dry-run",
      "--root",
      lab,
    ]);
    const filas = leerFases(lab);
    expect(filas).toHaveLength(1);
    expect(filas[0]?.resultado).toBe("declarado");
    expect(filas[0]?.medicion).toBe("declarada");
  });

  it("C14: una fila anterior sin los campos nuevos se lee con inicio en null", () => {
    mkdirSync(join(lab, ".valmen", "journeys"), { recursive: true });
    appendFileSync(
      fasesPath(lab),
      `${JSON.stringify({
        kind: "journey-phase",
        version: 1,
        ticketId: ID,
        fase: "analysis",
        ejecutor: "claude",
        modelo: "claude-opus-5-5",
        esfuerzo: "high",
        origenDelModelo: "rol",
        duracionMs: 60_000,
        resultado: "ok",
        registradoEn: "2026-11-12T10:00:00.000Z",
      })}\n`,
      "utf8",
    );
    const [fila] = leerFases(lab);
    expect(fila?.inicio).toBeNull();
    expect(fila?.fin).toBeNull();
    expect(fila?.origenDelInicio).toBeNull();
    expect(fila?.medicion).toBe("medida");
  });
});

describe("los lectores", () => {
  const base = {
    ticketId: ID,
    ejecutor: "claude",
    esfuerzo: "high",
    origenDelModelo: "rol",
    duracionMs: 60_000,
  } as const;

  it("C15: /api/modelos/fases muestra como usado la última fila de la fase que trae modelo", async () => {
    writeFixtureTicket(lab, { id: ID });
    registrarFase(lab, {
      ...base,
      fase: "implementation",
      modelo: "claude-sonnet-5-5",
      resultado: "ok",
      registradoEn: "2026-11-13T09:00:00.000Z",
    });
    // La fila medida es más reciente, pero no trae modelo.
    registrarFase(lab, {
      ...base,
      fase: "implementation",
      ejecutor: "sesion",
      modelo: "",
      resultado: "medido",
      registradoEn: "2026-11-13T10:00:00.000Z",
    });
    const r = await handleApi(
      "GET",
      "/api/modelos/fases",
      {},
      {
        root: lab,
        paths: PATHS(),
        credentialsFile: join(lab, ".valmen", ".credentials.yaml"),
        env: {},
        fetchImpl: (async () => new Response("{}", { status: 500 })) as typeof fetch,
      },
      new URLSearchParams(""),
    );
    const cuerpo = r.body as {
      fases: { fase: string; usado: { modelo: string; registradoEn: string } | null }[];
    };
    const impl = cuerpo.fases.find((f) => f.fase === "implementation");
    expect(impl?.usado?.modelo).toBe("claude-sonnet-5-5");
    expect(impl?.usado?.registradoEn).toBe("2026-11-13T09:00:00.000Z");
  });

  it("C16: el parte diario no lista el modelo vacío entre los modelos de la fase", () => {
    mkdirSync(join(lab, "tickets"), { recursive: true });
    writeFixtureTicket(lab, { id: ID });
    registrarFase(lab, {
      ...base,
      fase: "analysis",
      ejecutor: "codex",
      modelo: "gpt-6-luna",
      resultado: "plan-listo",
      registradoEn: "2026-11-13T09:00:00.000Z",
    });
    registrarFase(lab, {
      ...base,
      fase: "analysis",
      ejecutor: "sesion",
      modelo: "",
      resultado: "medido",
      registradoEn: "2026-11-13T09:30:00.000Z",
    });
    const brief = armarParte({
      paths: PATHS(),
      config: {
        enabled: true,
        gateTarget: "telegram",
        budgetTarget: "",
        tokenHours: 24,
        allowedRisk: ["low", "normal"],
      },
      now: new Date("2026-11-13T14:00:00.000Z"),
    });
    const analisis = brief.jornada?.fases.find((f) => f.fase === "analysis");
    expect(analisis?.sesiones).toBe(2);
    expect(analisis?.modelos).toEqual(["gpt-6-luna"]);
  });
});

describe("el brief de subagente", () => {
  it("C18: lista valmen delegation start de implementation antes de la transición a in_progress", () => {
    const entorno = crearEntornoOla();
    try {
      writeFixtureTicket(entorno.root, {
        id: ID,
        workflowStatus: "approved",
        type: "FEATURE",
        module: "ENGINE",
      });
      const completo = renderBriefDeSubagente(
        armarBriefDeSubagente({ project: entorno.project(), ticketId: ID }),
      );
      // Solo la lista «Comandos por fase»: el traspaso del siguiente paso también nombra la transición.
      const brief = completo.slice(completo.indexOf("Comandos por fase"));
      const marca = brief.indexOf(
        `valmen delegation start --id ${ID} --phase implementation`,
      );
      const transicion = brief.indexOf(
        `valmen transition --id ${ID} --entity ticket --to in_progress`,
      );
      expect(marca).toBeGreaterThanOrEqual(0);
      expect(transicion).toBeGreaterThan(marca);
    } finally {
      entorno.limpiar();
    }
  });
});
