/**
 * Lecciones `AP-<persona>-NNN` y jornadas `JOR-AAAAMMDD-<persona>` (R-REG-001, R-REG-002).
 *
 * Dos personas que trabajan en ramas distintas no deben fabricar el mismo id: la persona entra en el
 * id de lo que crean, y lo que ya estaba escrito sin ella se sigue leyendo igual.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { journeyPlanCommand } from "../packages/cli/src/commands.js";
import { run } from "../packages/cli/src/main.js";
import {
  armarJornada,
  cerrarJornada,
  jornadaDelDia,
  jornadaVigente,
  loadMemory,
  readJourneys,
  resolveAuthorizedProject,
  saveLearning,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "ids-persona-lab";
const A = "FEATURE-INVENTARIO-MODELO-20261005";
const B = "FEATURE-INVENTARIO-API-20261005";
const DIA = new Date("2026-12-01T13:00:00.000Z");
const TARDE = new Date("2026-12-01T20:00:00.000Z");

let home: string;
let root: string;

const PATHS = (): RegistryPaths => ({ root, ticketsDir: "tickets" });
const proyecto = () => resolveAuthorizedProject({ projectId, home });

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "valmen-ids-persona-"));
  root = join(home, "proyecto");
  mkdirSync(join(home, ".valmen"), { recursive: true });
  mkdirSync(join(root, ".valmen"), { recursive: true });
  writeFileSync(
    join(home, ".valmen", "bindings.local.yaml"),
    `schema-version: 1\nmachine-id: qa\nprojects:\n  ${projectId}:\n    root: ${root}\n`,
  );
  writeFileSync(
    join(root, ".valmen", "config.yaml"),
    [
      `project-id: ${projectId}`,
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
      "    excluded-modules:",
      "      - auth",
      "  limits:",
      "    max-concurrent: 1",
      "    collision-policy: serialize",
      "    max-per-day: 3",
      "    budget-per-ticket: 1",
      "    stop-on:",
      "      - test-failure",
      "",
    ].join("\n"),
    "utf8",
  );
  for (const id of [A, B]) {
    writeFixtureTicket(root, {
      id,
      workflowStatus: "approved",
      type: "FEATURE",
      module: "INVENTARIO",
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(home, { recursive: true, force: true });
});

/** Fija el git global: sin argumentos, sin identidad. */
function gitGlobal(identidad: { email?: string; name?: string }): void {
  const lineas = ["[user]"];
  if (identidad.email !== undefined) lineas.push(`\temail = ${identidad.email}`);
  if (identidad.name !== undefined) lineas.push(`\tname = ${identidad.name}`);
  const archivo = join(home, "gitconfig-global");
  writeFileSync(archivo, `${lineas.join("\n")}\n`, "utf8");
  vi.stubEnv("GIT_CONFIG_GLOBAL", archivo);
  vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
}

const guardar = (titulo: string, persona?: string): string =>
  saveLearning(PATHS(), {
    title: titulo,
    body: "Cuerpo de la lección.",
    ...(persona === undefined ? {} : { persona }),
  }).id;

describe("lecciones con persona (R-REG-001)", () => {
  it("C1: la persona ana sobre un archivo vacío guarda AP-ana-001", () => {
    expect(guardar("Primera", "ana")).toBe("AP-ana-001");
  });

  it("C2: la primera lección de luis es AP-luis-001 aunque exista AP-ana-001", () => {
    guardar("De ana", "ana");
    expect(guardar("De luis", "luis")).toBe("AP-luis-001");
  });

  it("C3: la segunda lección de ana es AP-ana-002", () => {
    guardar("Una", "ana");
    expect(guardar("Dos", "ana")).toBe("AP-ana-002");
  });

  it("C4: sin persona la lección se numera AP-NNN como antes", () => {
    expect(guardar("Una")).toBe("AP-001");
    expect(guardar("Dos")).toBe("AP-002");
  });

  it("C5: una AP-001 ya escrita se lista junto a una AP-ana-001", () => {
    guardar("Antigua");
    guardar("Nueva", "ana");
    const ids = loadMemory(PATHS()).map((entrada) => entrada.id);
    expect(ids).toContain("AP-001");
    expect(ids).toContain("AP-ana-001");
  });

  it("C6: la persona ana.perez guarda una lección legible con id AP-ana-perez-001", () => {
    expect(guardar("Con punto", "ana.perez")).toBe("AP-ana-perez-001");
    const entradas = loadMemory(PATHS()).filter(
      (entrada) => entrada.id === "AP-ana-perez-001",
    );
    expect(entradas).toHaveLength(1);
  });
});

describe("jornadas con persona (R-REG-002)", () => {
  it("C7: jornadaDelDia con la persona ana el 2026-12-01 devuelve JOR-20261201-ana", () => {
    expect(jornadaDelDia(DIA, "UTC", "ana")).toBe("JOR-20261201-ana");
  });

  it("C8: jornadaDelDia sin persona devuelve JOR-20261201", () => {
    expect(jornadaDelDia(DIA, "UTC")).toBe("JOR-20261201");
  });

  it("C9: armar la jornada de ana el mismo día con la anterior cerrada crea JOR-20261201-ana-2", () => {
    const primera = armarJornada({
      project: proyecto(),
      tickets: [A],
      persona: "ana",
      ahora: () => DIA,
    });
    expect(primera.journeyId).toBe("JOR-20261201-ana");
    cerrarJornada(proyecto(), {
      journeyId: "JOR-20261201-ana",
      occurredAt: DIA.toISOString(),
    });
    const otra = armarJornada({
      project: proyecto(),
      tickets: [B],
      persona: "ana",
      ahora: () => TARDE,
    });
    expect(otra.journeyId).toBe("JOR-20261201-ana-2");
  });

  it("C10: jornadaVigente con persona devuelve la jornada de esa persona del día", () => {
    armarJornada({ project: proyecto(), tickets: [A], persona: "ana", ahora: () => DIA });
    armarJornada({ project: proyecto(), tickets: [B], persona: "luis", ahora: () => DIA });
    expect(jornadaVigente(proyecto(), TARDE, "ana")).toBe("JOR-20261201-ana");
    expect(jornadaVigente(proyecto(), TARDE, "luis")).toBe("JOR-20261201-luis");
  });

  it("C11: jornadaVigente con persona sigue una JOR-20261201 abierta si no tiene jornada ese día", () => {
    armarJornada({ project: proyecto(), tickets: [A], ahora: () => DIA });
    expect(jornadaVigente(proyecto(), TARDE, "ana")).toBe("JOR-20261201");
  });

  it("C12: jornadaVigente sin persona encuentra una JOR-20261201-ana del día", () => {
    armarJornada({ project: proyecto(), tickets: [A], persona: "ana", ahora: () => DIA });
    expect(jornadaVigente(proyecto(), TARDE)).toBe("JOR-20261201-ana");
  });
});

describe("la identidad de git entra por los comandos", () => {
  it("C13: valmen memory save con identidad de git ana guarda AP-ana-001", async () => {
    gitGlobal({ email: "ana@ejemplo.co" });
    let stdout = "";
    const out = vi.spyOn(process.stdout, "write").mockImplementation((c: unknown) => {
      stdout += String(c);
      return true;
    });
    try {
      const codigo = await run([
        "memory",
        "save",
        "--title",
        "Una lección",
        "--body",
        "Su cuerpo.",
        "--root",
        root,
        "--tickets-dir",
        "tickets",
      ]);
      expect(codigo).toBe(0);
    } finally {
      out.mockRestore();
    }
    expect(stdout).toContain("AP-ana-001");
    expect(
      readFileSync(join(root, ".valmen", "memory", "aprendizajes.md"), "utf8"),
    ).toContain("### [AP-ana-001]");
  });

  it("C14: valmen journey plan con identidad de git ana arma JOR-AAAAMMDD-ana", () => {
    gitGlobal({ email: "ana@ejemplo.co" });
    vi.stubEnv("HOME", home);
    const resultado = journeyPlanCommand({ project: projectId, tickets: `${A},${B}` });
    expect(resultado.exitCode).toBe(0);
    const ids = readJourneys(proyecto()).map((jornada) => jornada.journeyId);
    expect(ids).toHaveLength(1);
    expect(ids[0]).toMatch(/^JOR-\d{8}-ana$/);
  });
});
