/**
 * El orquestador en Sonnet 5.5 y Opus 5.5 solo donde pesa: SYNC, SECURITY y la revisión final
 * (FEATURE-CORE-ROUTING-ROL-ORQUESTADOR-20261129, R-ROL C1–C11).
 *
 * El perfil incorporado `claude-code-completo` fija el modelo por rol y, con `porTipo`, una
 * excepción de tipo que `routing.yaml` del proyecto sigue pudiendo anular. Proyecto temporal.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  parsePerfiles,
  renderPerfiles,
  rutasDelProyecto,
  type ResolvedRoute,
} from "../packages/adapter/src/index.js";
import { journeyBriefCommand } from "../packages/cli/src/commands.js";
import { routingCommand } from "../packages/cli/src/setup.js";
import {
  createJourney,
  leerRelevo,
  planDeTramosDeFeature,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import { pathsFor } from "../packages/mcp/src/main.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";
import { crearEntornoOla, crearJornada, enJornada, ticketEn, type EntornoOla } from "./helpers/ola.js";

const CONFIG_CLAUDE = [
  "project-id: ola-lab",
  "execution:",
  "  dispatch-executors:",
  "    - claude",
  "",
].join("\n");

const PERFIL_CLAUDE =
  "seleccion:\n  proyecto: claude-code-completo\n  ejecutores:\n    claude: claude-code-completo\n\nperfiles: {}\n";
const PERFIL_CODEX =
  "seleccion:\n  proyecto: codex-completo\n  ejecutores:\n    codex: codex-completo\n\nperfiles: {}\n";

const rol = (rutas: readonly ResolvedRoute[], id: string): ResolvedRoute => {
  const ruta = rutas.find((r) => r.role === id);
  if (ruta === undefined) throw new Error(`falta el rol ${id}`);
  return ruta;
};

// ── Proyecto de fixture para las rutas y los briefs de fase ─────────────────

let entorno: EntornoOla;
const valmen = (...partes: string[]): string => join(entorno.root, ".valmen", ...partes);

function sembrar(perfil: string, routing: string | null = null): void {
  writeFileSync(valmen("config.yaml"), CONFIG_CLAUDE, "utf8");
  writeFileSync(valmen("profiles.yaml"), perfil, "utf8");
  if (routing !== null) writeFileSync(valmen("routing.yaml"), routing, "utf8");
}

const FEATURE_ID = "FEATURE-ROL-ALFA-20261129";
const SYNC_ID = "SYNC-ROL-BETA-20261129";
const SECURITY_ID = "SECURITY-ROL-GAMA-20261129";

function sembrarTickets(): void {
  ticketEn(entorno.root, FEATURE_ID, "intake", { type: "FEATURE" });
  ticketEn(entorno.root, SYNC_ID, "intake", { type: "SYNC" });
  ticketEn(entorno.root, SECURITY_ID, "intake", { type: "SECURITY" });
  crearJornada(entorno, [enJornada(FEATURE_ID, 1), enJornada(SYNC_ID, 2), enJornada(SECURITY_ID, 3)]);
}

const briefDe = (id: string): string =>
  journeyBriefCommand({ project: "ola-lab", id, cliente: "claude" }, { home: entorno.home }).stdout;

beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

describe("el modelo por rol del perfil claude-code-completo", () => {
  it("R-ROL C2: el rol orchestrator resuelve claude-sonnet-5-5", () => {
    sembrar(PERFIL_CLAUDE);
    const ruta = rol(rutasDelProyecto(entorno.root, { ejecutor: "claude" }), "orchestrator");
    expect(ruta).toMatchObject({ model: "claude-sonnet-5-5", source: "perfil" });
  });

  it("R-ROL C4: el análisis de un SECURITY resuelve claude-opus-5-5", () => {
    sembrar(PERFIL_CLAUDE);
    const ruta = rol(
      rutasDelProyecto(entorno.root, { ejecutor: "claude", tipo: "SECURITY" }),
      "agent-analysis",
    );
    expect(ruta).toMatchObject({
      model: "claude-opus-5-5",
      effort: "high",
      source: "perfil",
      excepcionDeTipo: "SECURITY",
    });
    // Control: un FEATURE no recibe la excepción.
    expect(
      rol(rutasDelProyecto(entorno.root, { ejecutor: "claude", tipo: "FEATURE" }), "agent-analysis")
        .model,
    ).toBe("claude-sonnet-5-5");
  });

  it("R-ROL C6: el rol agent-plan resuelve claude-sonnet-5-5", () => {
    sembrar(PERFIL_CLAUDE);
    expect(
      rol(rutasDelProyecto(entorno.root, { ejecutor: "claude" }), "agent-plan").model,
    ).toBe("claude-sonnet-5-5");
  });

  it("R-ROL C7: el rol reviewer resuelve claude-opus-5-5", () => {
    sembrar(PERFIL_CLAUDE);
    const ruta = rol(rutasDelProyecto(entorno.root, { ejecutor: "claude" }), "reviewer");
    expect(ruta).toMatchObject({ model: "claude-opus-5-5", effort: "high" });
  });
});

describe("el brief de fase cita el modelo del tipo", () => {
  it("R-ROL C3: el brief de análisis de un SYNC cita claude-opus-5-5", () => {
    sembrar(PERFIL_CLAUDE);
    sembrarTickets();
    expect(briefDe(SYNC_ID)).toContain("Modelo de tu fase (analysis): claude-opus-5-5");
  });

  it("R-ROL C5: el brief de análisis de un FEATURE cita claude-sonnet-5-5", () => {
    sembrar(PERFIL_CLAUDE);
    sembrarTickets();
    expect(briefDe(FEATURE_ID)).toContain("Modelo de tu fase (analysis): claude-sonnet-5-5");
  });
});

describe("el proyecto manda sobre el perfil", () => {
  it("R-ROL C8: una excepción por-tipo: de routing.yaml gana a la del perfil", () => {
    sembrar(
      PERFIL_CLAUDE,
      [
        "preset: balanced",
        "por-tipo:",
        "  sync:",
        "    agent-analysis:",
        "      provider: claude-code",
        "      model: claude-haiku-4-5-20251001",
        "      effort: auto",
        "",
      ].join("\n"),
    );
    const ruta = rol(
      rutasDelProyecto(entorno.root, { ejecutor: "claude", tipo: "SYNC" }),
      "agent-analysis",
    );
    expect(ruta).toMatchObject({ model: "claude-haiku-4-5-20251001", source: "proyecto" });
    // Control: SECURITY, sin excepción del proyecto, conserva la del perfil.
    expect(
      rol(rutasDelProyecto(entorno.root, { ejecutor: "claude", tipo: "SECURITY" }), "agent-analysis")
        .model,
    ).toBe("claude-opus-5-5");
  });

  it("R-ROL C9: un roles: agent-analysis de routing.yaml gana al porTipo del perfil", () => {
    sembrar(
      PERFIL_CLAUDE,
      [
        "preset: balanced",
        "roles:",
        "  agent-analysis:",
        "    provider: claude-code",
        "    model: claude-haiku-4-5-20251001",
        "    effort: auto",
        "",
      ].join("\n"),
    );
    const ruta = rol(
      rutasDelProyecto(entorno.root, { ejecutor: "claude", tipo: "SYNC" }),
      "agent-analysis",
    );
    expect(ruta).toMatchObject({ model: "claude-haiku-4-5-20251001", source: "proyecto" });
  });
});

describe("lo que no cambia", () => {
  it("R-ROL C10: codex-completo resuelve los mismos modelos de fase que antes", () => {
    sembrar(PERFIL_CODEX);
    const rutas = rutasDelProyecto(entorno.root, { ejecutor: "codex", tipo: "SYNC" });
    expect(
      Object.fromEntries(
        [
          "orchestrator",
          "architect",
          "ui-specs",
          "agent-analysis",
          "agent-plan",
          "agent-implementation",
          "agent-verification",
        ].map((id) => [id, `${rol(rutas, id).model}/${rol(rutas, id).effort}`]),
      ),
    ).toEqual({
      orchestrator: "gpt-6-sol/high",
      architect: "gpt-6.1-sol/high",
      "ui-specs": "gpt-6-sol/medium",
      "agent-analysis": "gpt-6-luna/medium",
      "agent-plan": "gpt-6.1-sol/high",
      "agent-implementation": "gpt-6-sol/high",
      "agent-verification": "gpt-6-luna/medium",
    });
    // `routing show` imprime los mismos modelos con su origen de perfil.
    const salida = routingCommand(pathsFor(entorno.root), {}, "show", undefined).stdout;
    expect(salida).toMatch(/agent-analysis\s+codex\s+gpt-6-luna\s+perfil codex-completo/);
  });

  it("R-ROL C11: un perfil de proyecto sin porTipo se lee y se escribe igual", () => {
    const texto = [
      "perfiles:",
      "  mio:",
      "    description: Perfil propio",
      "    roles:",
      "      agent-analysis:",
      "        provider: claude-code",
      "        model: claude-opus-5-5",
      "        effort: high",
      "",
    ].join("\n");
    const perfiles = parsePerfiles(texto);
    expect(perfiles).toHaveLength(1);
    expect(perfiles[0]?.id).toBe("mio");
    expect(perfiles[0]?.roles["agent-analysis"]).toEqual({
      provider: "claude-code",
      model: "claude-opus-5-5",
      effort: "high",
    });
    expect("porTipo" in (perfiles[0] ?? {})).toBe(false);
    const escrito = renderPerfiles(perfiles);
    expect(escrito).not.toContain("por-tipo");
    expect(parsePerfiles(escrito)).toEqual(perfiles);
  });
});

// ── El brief del tramo ──────────────────────────────────────────────────────

describe("el brief del tramo cita al orquestador", () => {
  const projectId = "rol-orq-lab";
  const SLUG = "f";
  const JOR = "JOR-20261129";
  const A = "FEATURE-ROLORQ-ALFA-20261129";
  const B = "FEATURE-ROLORQ-BETA-20261129";
  let home: string;
  let root: string;
  const ruta = (...partes: string[]): string => join(root, ...partes);

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "valmen-rolorq-"));
    root = join(home, "proyecto");
    mkdirSync(join(home, ".valmen"), { recursive: true });
    mkdirSync(ruta(".valmen", "memory"), { recursive: true });
    mkdirSync(ruta(".valmen", "features", SLUG, "spec", "x"), { recursive: true });
    writeFileSync(
      join(home, ".valmen", "bindings.local.yaml"),
      `schema-version: 1\nmachine-id: qa\nprojects:\n  ${projectId}:\n    root: ${root}\n`,
    );
    writeFileSync(ruta(".valmen", "config.yaml"), `project-id: ${projectId}\n`, "utf8");
    writeFileSync(ruta(".valmen", "profiles.yaml"), PERFIL_CLAUDE, "utf8");
    writeFileSync(
      ruta(".valmen", "features", SLUG, "tickets.yaml"),
      [
        `feature: ${SLUG}`,
        "sprints:",
        "  - id: S1",
        "    goal: Meta",
        "    tickets:",
        `      - id: ${A}`,
        "        title: A",
        "        depends_on: []",
        "  - id: S2",
        "    goal: Meta",
        "    tickets:",
        `      - id: ${B}`,
        "        title: B",
        "        depends_on:",
        `          - ${A}`,
        "coverage:",
        "  - requirement: R-ROLORQ-X",
        "    covered_by:",
        `      - ${A}`,
        "gaps: []",
        "",
      ].join("\n"),
      "utf8",
    );
    writeFileSync(
      ruta(".valmen", "features", SLUG, "feature.md"),
      `---\nschema_version: 2\nid: ${SLUG}\ntitle: ${SLUG}\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# ${SLUG}\n`,
      "utf8",
    );
    writeFileSync(
      ruta(".valmen", "features", SLUG, "spec", "x", "spec.md"),
      "### Requirement: R-ROLORQ-X — El sistema DEBE contar\n\nTexto.\n",
      "utf8",
    );
    for (const id of [A, B]) {
      writeFixtureTicket(root, { id, workflowStatus: "approved", type: "FEATURE", module: "ROLORQ" });
    }
    const git = (...args: string[]): string =>
      execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
    git("init", "-q", "-b", "main");
    git("config", "user.email", "t@t");
    git("config", "user.name", "t");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
  });

  afterEach(() => rmSync(home, { recursive: true, force: true }));

  it("R-ROL C1: journey relevo --leer dice que el orquestador corre en claude-sonnet-5-5", () => {
    const proyecto = resolveAuthorizedProject({ projectId, home });
    createJourney(proyecto, {
      revisionId: "rev-1",
      journeyId: JOR,
      occurredAt: "2026-11-29T10:00:00.000Z",
      tickets: [A, B].map((ticketId, i) => ({
        ticketId,
        order: i + 1,
        priority: i + 1,
        dependsOn: [] as string[],
        start: { condition: "dependencies" as const },
        authorizationIds: [] as string[],
      })),
    });
    mkdirSync(ruta(".valmen", "journeys", JOR), { recursive: true });
    const { particion } = planDeTramosDeFeature(proyecto, SLUG, {
      concurrencia: 3,
      incluirCerrados: true,
      topes: { tickets: 1 },
      worktrees: [],
    });
    const guardado = {
      esquema: 1,
      jornada: JOR,
      feature: SLUG,
      tramo: 1,
      escritoEn: "2026-11-29T12:00:00.000Z",
      ventanaDesde: "2026-11-29T10:00:00.000Z",
      tickets: { cerrados: [], entregados: [], bloqueados: [], pendientes: [] },
      worktrees: [],
      avisoWorktrees: null,
      delegacion: null,
      decisionesDelPo: [],
      decisionesDelAgente: [],
      lecciones: [],
      pendientesDelPo: [],
      plan: {
        total: 2,
        tramos: particion.tramos.map((t) => ({
          tickets: [...t.tickets],
          olas: t.olas,
          tokens: t.tokens,
          sprints: [...t.sprints],
        })),
      },
    };
    writeFileSync(ruta(".valmen", "journeys", JOR, "tramo-1.json"), JSON.stringify(guardado), "utf8");
    const texto = leerRelevo({ project: proyecto, journeyId: JOR }).texto;
    expect(texto).toContain("El orquestador del tramo corre en claude-sonnet-5-5");
    expect(readFileSync(ruta(".valmen", "profiles.yaml"), "utf8")).toContain("claude-code-completo");
  });
});
