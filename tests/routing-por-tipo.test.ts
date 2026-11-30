/**
 * El modelo de fase por tipo de ticket y el aviso del modelo del orquestador
 * (FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113, C1–C18).
 *
 * `por-tipo:` declara una excepción de modelo para los roles `agent-*` de un tipo de ticket. Lo
 * que estas pruebas fijan es la precedencia (la excepción gana solo para ese tipo), que el
 * origen se vea en cada salida que muestra un modelo de fase y que, sin la sección, todo siga
 * igual. El aviso de `journey next --wave --modelo-sesion` no cambia el código de salida.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  fasesDeSesion,
  parseRouting,
  renderRouting,
  type Routing,
} from "../packages/adapter/src/index.js";
import {
  journeyBriefCommand,
  journeyNextCommand,
} from "../packages/cli/src/commands.js";
import { routingCommand } from "../packages/cli/src/setup.js";
import { EXIT_OK } from "../packages/core/src/index.js";
import { renderFases, resolverDespachoDeFase } from "../packages/engine/src/index.js";
import { pathsFor } from "../packages/mcp/src/main.js";
import { callTool } from "../packages/mcp/src/tools.js";
import { routingFromForm } from "../packages/server/src/routing.js";
import {
  crearEntornoOla,
  crearJornada,
  enJornada,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const BUGFIX = "BUGFIX-JOURNEY-ALFA-20261113";
const SYNC = "SYNC-JOURNEY-BETA-20261113";
const AHORA = () => new Date("2026-11-13T13:00:00.000Z");

const EXCEPCION_SYNC = [
  "por-tipo:",
  "  sync:",
  "    agent-implementation:",
  "      provider: claude-code",
  "      model: claude-opus-5-5",
  "      effort: high",
  "",
].join("\n");

const ORQUESTADOR_SONNET = [
  "roles:",
  "  orchestrator:",
  "    provider: claude-code",
  "    model: claude-sonnet-5-5",
  "    effort: high",
  "",
].join("\n");

const CONFIG = [
  "project-id: ola-lab",
  "execution:",
  "  dispatch-executors:",
  "    - claude",
  "autonomous:",
  "  enabled: true",
  "  executor:",
  "    id: claude",
  "    model: claude-sonnet-5-5",
  "    effort: high",
  "  eligible:",
  "    types:",
  "      - BUGFIX",
  "    max-risk: normal",
  "    require:",
  "      - plan-approved",
  "    excluded-modules:",
  "      - auth",
  "  limits:",
  "    max-concurrent: 3",
  "    collision-policy: serialize",
  "    max-per-day: 1000",
  "    budget-per-ticket: 5",
  "    max-minutes: 60",
  "    stop-on:",
  "      - test-failure",
  "",
].join("\n");

let entorno: EntornoOla;

beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

const valmen = (...partes: string[]): string => join(entorno.root, ".valmen", ...partes);

/** El proyecto de fixture: perfil `claude-code-completo` elegido y, si se pide, un routing. */
function sembrar(routing: string | null): void {
  writeFileSync(valmen("config.yaml"), CONFIG, "utf8");
  writeFileSync(
    valmen("profiles.yaml"),
    "seleccion:\n  proyecto: claude-code-completo\n  ejecutores:\n    claude: claude-code-completo\n\nperfiles: {}\n",
    "utf8",
  );
  if (routing !== null)
    writeFileSync(valmen("routing.yaml"), `preset: balanced\n${routing}`, "utf8");
}

/** Dos tickets en `approved` de tipos distintos, en una jornada. */
function sembrarTickets(): void {
  ticketEn(entorno.root, BUGFIX, "approved", { type: "BUGFIX" });
  ticketEn(entorno.root, SYNC, "approved", { type: "SYNC" });
  crearJornada(entorno, [enJornada(BUGFIX, 1), enJornada(SYNC, 2)]);
}

const implementacion = (lineas: readonly string[]): string =>
  lineas.find((linea) => linea.includes(" implementation: ")) ?? "";

describe("el formato por-tipo: en routing.yaml", () => {
  it("C1: parseRouting lee la excepción del tipo SYNC para agent-implementation", () => {
    const routing = parseRouting(`preset: balanced\n${EXCEPCION_SYNC}`);
    expect(routing.porTipo?.["SYNC"]?.["agent-implementation"]).toEqual({
      provider: "claude-code",
      model: "claude-opus-5-5",
      effort: "high",
    });
  });

  it("C2: parseRouting rechaza una excepción sobre un rol que no es de fase", () => {
    expect(() =>
      parseRouting("preset: balanced\npor-tipo:\n  sync:\n    gate-judge: x/y\n"),
    ).toThrow(/gate-judge/);
    // Control: el rol de fase sí se acepta.
    expect(() =>
      parseRouting("preset: balanced\npor-tipo:\n  sync:\n    agent-plan: x/y\n"),
    ).not.toThrow();
  });

  it("C3: parseRouting rechaza una excepción con un tipo que no existe", () => {
    expect(() =>
      parseRouting(
        "preset: balanced\npor-tipo:\n  inexistente:\n    agent-plan: x/y\n",
      ),
    ).toThrow(/inexistente/);
  });

  it("C4: renderRouting y parseRouting devuelven el mismo routing con por-tipo", () => {
    const original: Routing = {
      preset: "balanced",
      roles: {},
      porTipo: {
        SYNC: {
          "agent-implementation": {
            provider: "claude-code",
            model: "claude-opus-5-5",
            effort: "high",
          },
        },
      },
    };
    expect(parseRouting(renderRouting(original))).toEqual(original);
  });
});

describe("la excepción por tipo en las fases de la sesión", () => {
  it("C5: un BUGFIX resuelve la implementación con el modelo del perfil", () => {
    sembrar(EXCEPCION_SYNC);
    const fases = fasesDeSesion(entorno.root, {
      cliente: "claude",
      estado: "approved",
      tipo: "BUGFIX",
    });
    const fase = fases.fases.find((f) => f.fase === "implementation");
    expect(fase?.model).toBe("claude-sonnet-5-5");
  });

  it("C6: la línea de implementación del BUGFIX dice perfil claude-code-completo", () => {
    sembrar(EXCEPCION_SYNC);
    const lineas = renderFases(
      fasesDeSesion(entorno.root, { cliente: "claude", estado: "approved", tipo: "BUGFIX" }),
    );
    expect(implementacion(lineas)).toContain("perfil claude-code-completo");
  });

  it("C7: un SYNC resuelve la implementación con el modelo de la excepción", () => {
    sembrar(EXCEPCION_SYNC);
    const fases = fasesDeSesion(entorno.root, {
      cliente: "claude",
      estado: "approved",
      tipo: "SYNC",
    });
    const fase = fases.fases.find((f) => f.fase === "implementation");
    expect(fase?.model).toBe("claude-opus-5-5");
  });

  it("C8: la línea de implementación del SYNC dice excepción del tipo SYNC", () => {
    sembrar(EXCEPCION_SYNC);
    const lineas = renderFases(
      fasesDeSesion(entorno.root, { cliente: "claude", estado: "approved", tipo: "SYNC" }),
    );
    expect(implementacion(lineas)).toContain("excepción del tipo SYNC");
  });

  it("C9: el brief de un SYNC en approved imprime el modelo de la excepción", () => {
    sembrar(EXCEPCION_SYNC);
    sembrarTickets();
    const brief = journeyBriefCommand(
      { project: "ola-lab", id: SYNC, cliente: "claude" },
      { home: entorno.home },
    );
    expect(brief.exitCode).toBe(EXIT_OK);
    expect(brief.stdout).toContain("Modelo de tu fase (implementation): claude-opus-5-5");
    // Control: el brief del BUGFIX sigue con el modelo del perfil.
    const otro = journeyBriefCommand(
      { project: "ola-lab", id: BUGFIX, cliente: "claude" },
      { home: entorno.home },
    );
    expect(otro.stdout).toContain("Modelo de tu fase (implementation): claude-sonnet-5-5");
  });

  it("C10: sin por-tipo: del proyecto el tipo SYNC resuelve lo mismo que sin tipo, salvo el análisis", () => {
    sembrar(null);
    const base = { cliente: "claude" as const, estado: "approved" };
    const conTipo = fasesDeSesion(entorno.root, { ...base, tipo: "SYNC" });
    const sinTipo = fasesDeSesion(entorno.root, base);
    // El perfil claude-code-completo fija el análisis de SYNC en Opus 5.5 (ticket ROUTING-ROL-ORQUESTADOR, D-003).
    const sinAnalisis = (s: typeof conTipo) => s.fases.filter((f) => f.fase !== "analysis");
    expect(sinAnalisis(conTipo).map((f) => f.model)).toEqual(sinAnalisis(sinTipo).map((f) => f.model));
    expect(conTipo.fases.find((f) => f.fase === "analysis")?.model).toBe("claude-opus-5-5");
  });

  it("C11: ver_perfiles con tipo SYNC muestra la excepción en la implementación", async () => {
    sembrar(EXCEPCION_SYNC);
    const resultado = await callTool(
      { paths: pathsFor(entorno.root), credentialsFile: undefined },
      "ver_perfiles",
      { cliente: "claude", tipo: "SYNC" },
    );
    expect(resultado.isError).toBe(false);
    expect(implementacion(resultado.text.split("\n"))).toContain("excepción del tipo SYNC");
    // Un tipo fuera de TICKET_TYPES es un error de uso.
    const malo = await callTool(
      { paths: pathsFor(entorno.root), credentialsFile: undefined },
      "ver_perfiles",
      { cliente: "claude", tipo: "NOEXISTE" },
    );
    expect(malo.isError).toBe(true);
  });

  it("C12: el despacho de la implementación de un SYNC usa el modelo de la excepción", () => {
    sembrar(EXCEPCION_SYNC);
    expect(resolverDespachoDeFase(entorno.root, "implementation", "SYNC")).toMatchObject({
      ok: true,
      ejecutor: "claude",
      model: "claude-opus-5-5",
    });
    // Control: sin tipo, o con otro tipo, el despacho es el del perfil.
    expect(resolverDespachoDeFase(entorno.root, "implementation")).toMatchObject({
      ok: true,
      model: "claude-sonnet-5-5",
    });
    expect(resolverDespachoDeFase(entorno.root, "implementation", "BUGFIX")).toMatchObject({
      ok: true,
      model: "claude-sonnet-5-5",
    });
  });
});

describe("los escritores de routing.yaml conservan por-tipo:", () => {
  it("C13: routingFromForm con porTipo escribe un texto que lo conserva", () => {
    const porTipo = parseRouting(`preset: balanced\n${EXCEPCION_SYNC}`).porTipo;
    const texto = routingFromForm({
      preset: "balanced",
      roles: {},
      ...(porTipo === undefined ? {} : { porTipo }),
    });
    expect(texto).toContain("por-tipo:");
    expect(parseRouting(texto).porTipo).toEqual(porTipo);
  });

  it("C14: valmen routing set <rol> deja la sección por-tipo en el archivo", () => {
    sembrar(EXCEPCION_SYNC);
    const resultado = routingCommand(
      pathsFor(entorno.root),
      { provider: "openrouter", model: "x/y" },
      "set",
      "architect",
    );
    expect(resultado.exitCode).toBe(EXIT_OK);
    const texto = readFileSync(valmen("routing.yaml"), "utf8");
    expect(texto).toContain("por-tipo:");
    expect(texto).toContain("claude-opus-5-5");
    expect(parseRouting(texto).roles["architect"]?.model).toBe("x/y");
  });
});

describe("el aviso del modelo del orquestador en journey next --wave", () => {
  const correr = (extra: Readonly<Record<string, string | true>> = {}) =>
    journeyNextCommand(
      { project: "ola-lab", wave: true, ...extra },
      { home: entorno.home, ahora: AHORA },
    );

  it("C15: con otro modelo de sesión imprime el aviso con el modelo esperado", () => {
    sembrar(ORQUESTADOR_SONNET);
    sembrarTickets();
    const resultado = correr({ "modelo-sesion": "claude-opus-5-5" });
    expect(resultado.stdout).toMatch(/^Aviso: .*claude-sonnet-5-5/m);
    expect(resultado.stdout).toContain("claude-opus-5-5");
  });

  it("C16: con el aviso, journey next --wave sale con código 0", () => {
    sembrar(ORQUESTADOR_SONNET);
    sembrarTickets();
    expect(correr({ "modelo-sesion": "claude-opus-5-5" }).exitCode).toBe(EXIT_OK);
  });

  it("C17: con el modelo de sesión igual al del rol orchestrator no hay aviso", () => {
    sembrar(ORQUESTADOR_SONNET);
    sembrarTickets();
    const resultado = correr({ "modelo-sesion": "claude-sonnet-5-5" });
    expect(resultado.exitCode).toBe(EXIT_OK);
    expect(resultado.stdout).not.toContain("Aviso: la sesión orquestadora");
  });

  it("C18: sin --modelo-sesion no hay aviso", () => {
    sembrar(ORQUESTADOR_SONNET);
    sembrarTickets();
    const resultado = correr();
    expect(resultado.exitCode).toBe(EXIT_OK);
    expect(resultado.stdout).not.toContain("Aviso: la sesión orquestadora");
  });
});
