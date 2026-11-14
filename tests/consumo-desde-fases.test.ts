/**
 * El cierre lee el consumo de la transcripción de cada subagente registrado (R-MED-002).
 *
 * Lo que se afirma: `valmen delegation transcript` anexa a `fases.jsonl` solo la referencia
 * `<madre>/agent-<id>` (sin ruta absoluta); el cierre —`valmen close` y `delegation close`—
 * escribe una entrada con números por cada subagente y ninguna `manual:`; un subagente
 * repetido o ya guardado no duplica; uno con números en otro ticket o sin transcripción se
 * omite y se dice, y el cierre sigue; y el brief ya no le pide el `manual:` al subagente.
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

import { closeCommand } from "../packages/cli/src/ceremony.js";
import {
  type DelegationDeps,
  closeDelegated,
  runDelegation,
} from "../packages/cli/src/delegation.js";
import { parseTicket } from "../packages/core/src/index.js";
import {
  addAiUsage,
  armarBriefDeSubagente,
  fasesPath,
  grantDelegation,
  guardarConsumoDeFases,
  leerFases,
  registrarFase,
  registrarTranscripcionDeFase,
  renderBriefDeSubagente,
  resolveDelegation,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { recordHumanDecision } from "../packages/server/src/gates.js";
import { mensajeDelAsistente, texto } from "./helpers/claude.js";
import { renderFixtureTicket, writeFixtureTicket } from "./helpers/fixtures.js";
import { crearEntornoOla } from "./helpers/ola.js";

const ID = "FEATURE-CLI-CONSUMO-FASES-20261113";
const OTRO = "BUGFIX-CLI-OTRO-TICKET-20261113";
const MADRE = "9d55ce3b-5c13-4e93-af45-77a4977bd5c6";
const AGENTES = ["a1", "a2", "a3"] as const;
const REF = (agente: string): string => `${MADRE}/agent-${agente}`;
const PALABRAS_PO = "«Lo probé y funciona» — Juan, 2026-11-13";

let lab: string;
let home: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const RUTA = (id: string = ID): string => join(lab, "tickets", "2026", id, "ticket.md");
const consumo = (id: string = ID): Record<string, unknown>[] =>
  parseTicket(readFileSync(RUTA(id), "utf8")).blocks["Consumo de IA"] as Record<
    string,
    unknown
  >[];

function escribirSubagente(agente: string, salida: number): string {
  const carpeta = join(home, ".claude", "projects", "proyecto-x", MADRE, "subagents");
  mkdirSync(carpeta, { recursive: true });
  const ruta = join(carpeta, `agent-${agente}.jsonl`);
  writeFileSync(
    ruta,
    `${mensajeDelAsistente(
      {
        id: `msg_${agente}`,
        uso: { input: 5, creacion: 50, lectura: 500, salida },
        bloques: [texto("Hecho.")],
      },
      { cwd: lab },
    ).join("\n")}\n`,
    "utf8",
  );
  return ruta;
}

function escribirTicket(estado: string): void {
  const base = renderFixtureTicket({
    id: ID,
    workflowStatus: estado,
    type: "FEATURE",
    module: "CLI",
    ...(estado === "awaiting_user_tests" ? { qaStatus: "pending" } : {}),
    criterios: "- [x] El cierre lee el consumo\n      <!-- test: npx vitest run -->",
  })
    .replace(
      "## Implementación\n\nPendiente.",
      "## Implementación\n\nSe agregó `src/a.ts` con el lector.",
    )
    .replace(
      "## Pruebas\n\nPendiente de ejecución.",
      "## Pruebas\n\nComando: `npx vitest run` en la raíz; resultado esperado: en verde.",
    );
  mkdirSync(join(lab, "tickets", "2026", ID), { recursive: true });
  writeFileSync(RUTA(), base, "utf8");
}

function registrar(fase: string, agente: string): void {
  registrarTranscripcionDeFase(lab, {
    ticketId: ID,
    fase: fase as "analysis",
    subagentId: agente,
    home,
  });
}

const CIERRE_CORTO = {
  id: ID,
  "po-confirmation": PALABRAS_PO,
  environment: "local",
  tests: "npx vitest run: en verde",
  "technical-summary": "Se agregó el lector.",
  "functional-summary": "El cierre lee el consumo.",
  "release-impact": "unreleased: sin migración.",
  files: "src/a.ts",
  source: "manual:sesión de Claude Code",
} as const;

const CIERRE_DELEGADO = {
  environment: "local",
  tests: "npx vitest run: en verde",
  testsPassed: true,
  technicalSummary: "Se agregó el lector.",
  functionalSummary: "El cierre lee el consumo.",
  releaseImpact: "unreleased: sin migración.",
  visual: false,
  poConfirmation: PALABRAS_PO,
  usageSource: undefined,
  confidence: undefined,
  model: undefined,
  notes: undefined,
  files: ["src/a.ts"],
} as const;

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: lab, encoding: "utf8" }).trim();
}

const deps = (): DelegationDeps => ({
  runGate: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  decide: recordHumanDecision,
  head: () => git("rev-parse", "HEAD"),
  dirty: () => [],
  home,
});

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-fases-consumo-"));
  home = mkdtempSync(join(tmpdir(), "valmen-fases-consumo-home-"));
  vi.stubEnv("HOME", home);
  mkdirSync(join(lab, "src"), { recursive: true });
  writeFileSync(join(lab, "src", "a.ts"), "export const a = 1;\n", "utf8");
  for (const args of [
    ["init", "-q"],
    ["config", "user.email", "t@example.com"],
    ["config", "user.name", "T"],
    ["add", "src/a.ts"],
    ["commit", "-q", "-m", "a"],
  ]) {
    execFileSync("git", args, { cwd: lab });
  }
  AGENTES.forEach((a, i) => escribirSubagente(a, 10 * (i + 1)));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(lab, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
});

const transcript = (flags: Record<string, string>) =>
  runDelegation(PATHS(), ["transcript"], { id: ID, ...flags }, deps());
const filas = (): Record<string, unknown>[] =>
  readFileSync(fasesPath(lab), "utf8")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l) as Record<string, unknown>);

describe("valmen delegation transcript", () => {
  beforeEach(() => escribirTicket("in_progress"));

  it("C1: anexa la fila journey-phase-transcript con la referencia <madre>/agent-<id>", async () => {
    const r = await transcript({ phase: "implementation", "subagent-id": "a1" });
    expect(r.exitCode, r.stderr).toBe(0);
    expect(r.stdout).toContain(REF("a1"));
    expect(filas()).toMatchObject([
      {
        kind: "journey-phase-transcript",
        version: 1,
        ticketId: ID,
        fase: "implementation",
        subagente: REF("a1"),
      },
    ]);
  });

  it("C2: la fila no contiene la ruta absoluta del archivo", async () => {
    const ruta = join(home, ".claude", "projects", "proyecto-x", MADRE, "subagents");
    await transcript({ phase: "plan", transcript: join(ruta, "agent-a2.jsonl") });
    const crudo = readFileSync(fasesPath(lab), "utf8");
    expect(crudo).not.toContain(home);
    expect(crudo).not.toContain("proyecto-x");
    expect(filas()[0]?.["subagente"]).toBe(REF("a2"));
  });

  it("C3: un subagente sin transcripción sale con código distinto de cero sin escribir", async () => {
    const r = await transcript({ phase: "implementation", "subagent-id": "zzz" });
    expect(r.exitCode).not.toBe(0);
    expect(existsSync(fasesPath(lab))).toBe(false);
  });

  it("C4: una fase que no es analysis|plan|implementation sale con error sin escribir", async () => {
    const r = await transcript({ phase: "verification", "subagent-id": "a1" });
    expect(r.exitCode).not.toBe(0);
    expect(existsSync(fasesPath(lab))).toBe(false);
  });

  it("C5: con filas de transcripción, leerFases devuelve las mismas filas que sin ellas", () => {
    registrarFase(lab, {
      ticketId: ID,
      fase: "analysis",
      ejecutor: "claude",
      modelo: "claude-opus-5-5",
      esfuerzo: "high",
      origenDelModelo: "rol",
      duracionMs: 1000,
      resultado: "ok",
    });
    const sin = leerFases(lab);
    registrar("analysis", "a1");
    registrar("implementation", "a2");
    expect(leerFases(lab)).toEqual(sin);
  });
});

describe("el cierre corto lee la transcripción de cada subagente", () => {
  beforeEach(() => {
    escribirTicket("awaiting_user_tests");
    AGENTES.forEach((a, i) => registrar(["analysis", "plan", "implementation"][i]!, a));
  });

  it("C6 y C7: valmen close deja tres entradas claude: con total_tokens y ninguna manual:", () => {
    const r = closeCommand(PATHS(), CIERRE_CORTO, {
      head: () => git("rev-parse", "HEAD"),
      home,
    });
    expect(r.exitCode, r.stderr).toBe(0);
    const entradas = consumo();
    expect(entradas.map((e) => e["source"]).sort()).toEqual(
      AGENTES.map((a) => `claude:${REF(a)}`).sort(),
    );
    for (const e of entradas) expect(typeof e["total_tokens"]).toBe("number");
    expect(entradas.some((e) => String(e["source"]).startsWith("manual:"))).toBe(false);
  });
});

describe("el cierre delegado lee la transcripción de cada subagente", () => {
  beforeEach(() => {
    escribirTicket("awaiting_user_tests");
    grantDelegation({
      paths: PATHS(),
      tickets: [ID],
      quote: "Cierra el ticket",
      actor: "Juan",
    });
  });
  const cerrar = () =>
    closeDelegated(
      PATHS(),
      resolveDelegation(lab, undefined),
      ID,
      { ...CIERRE_DELEGADO, files: ["src/a.ts"] },
      deps(),
    );

  it("C8 y C9: delegation close deja tres entradas claude: con total_tokens y ninguna manual:", async () => {
    AGENTES.forEach((a) => registrar("implementation", a));
    const r = await cerrar();
    expect(r.exitCode, r.stderr).toBe(0);
    const entradas = consumo();
    expect(entradas.map((e) => e["source"]).sort()).toEqual(
      AGENTES.map((a) => `claude:${REF(a)}`).sort(),
    );
    for (const e of entradas) expect(typeof e["total_tokens"]).toBe("number");
    expect(entradas.some((e) => String(e["source"]).startsWith("manual:"))).toBe(false);
  });

  it("C13: sin transcripción registrada escribe el manual: con la nota del registro de fases", async () => {
    const r = await cerrar();
    expect(r.exitCode, r.stderr).toBe(0);
    const [entrada, ...resto] = consumo();
    expect(resto).toHaveLength(0);
    expect(String(entrada?.["source"])).toContain(
      "manual:sesión de Claude Code por delegación",
    );
    expect(String(entrada?.["notes"])).toContain("transcripción");
    expect(String(entrada?.["notes"])).toContain("registro de fases");
  });

  it("C14: una transcripción registrada que ya no existe no detiene el cierre", async () => {
    registrar("implementation", "a1");
    rmSync(join(home, ".claude", "projects"), { recursive: true, force: true });
    const r = await cerrar();
    expect(r.exitCode, r.stderr).toBe(0);
    const [entrada] = consumo();
    expect(String(entrada?.["source"])).toMatch(/^manual:/);
    expect(String(entrada?.["notes"])).toContain(REF("a1"));
  });
});

describe("guardarConsumoDeFases", () => {
  beforeEach(() => escribirTicket("in_progress"));

  it("C10: un subagente registrado en dos fases deja una sola entrada", () => {
    registrar("analysis", "a1");
    registrar("plan", "a1");
    const r = guardarConsumoDeFases(PATHS(), ID, { home });
    expect(r.entradas).toBe(1);
    expect(consumo()).toHaveLength(1);
  });

  it("C11: guardar dos veces no duplica las entradas", () => {
    registrar("analysis", "a1");
    registrar("plan", "a2");
    guardarConsumoDeFases(PATHS(), ID, { home });
    const otra = guardarConsumoDeFases(PATHS(), ID, { home });
    expect(otra.entradas).toBe(0);
    expect(consumo()).toHaveLength(2);
  });

  it("C12: nombra al subagente con números en otro ticket, sin cargarlo a este", () => {
    writeFixtureTicket(lab, { id: OTRO, type: "BUGFIX", module: "CLI" });
    addAiUsage({
      paths: PATHS(),
      ticketId: OTRO,
      subagentId: "a1",
      confidence: "high",
      home,
    });
    registrar("implementation", "a1");
    registrar("implementation", "a2");
    const r = guardarConsumoDeFases(PATHS(), ID, { home });
    expect(r.entradas).toBe(1);
    expect(r.omitidas).toHaveLength(1);
    expect(r.omitidas[0]?.subagente).toBe(REF("a1"));
    expect(r.omitidas[0]?.motivo).toContain(OTRO);
    expect(consumo().map((e) => e["session_reference"])).toEqual([REF("a2")]);
  });
});

describe("el brief de subagente", () => {
  function brief(): string {
    const entorno = crearEntornoOla();
    try {
      writeFixtureTicket(entorno.root, {
        id: "FEATURE-JOURNEY-ALFA-20261113",
        workflowStatus: "approved",
        type: "FEATURE",
        module: "JOURNEY",
        plan: "- Paso 1.",
        criterios: "- [ ] Algo\n      <!-- verify: manual -->",
      });
      return renderBriefDeSubagente(
        armarBriefDeSubagente({
          project: entorno.project(),
          ticketId: "FEATURE-JOURNEY-ALFA-20261113",
        }),
      );
    } finally {
      entorno.limpiar();
    }
  }

  it("C15: en approved no lista valmen add-ai-usage", () => {
    expect(brief()).not.toContain("valmen add-ai-usage");
  });

  it("C16: el contrato de entrega nombra valmen delegation transcript", () => {
    expect(brief()).toContain("valmen delegation transcript");
  });
});
