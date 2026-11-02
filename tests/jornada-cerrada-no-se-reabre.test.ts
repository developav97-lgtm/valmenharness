/**
 * `journey plan` no reabre una jornada cerrada del mismo día: abre la siguiente.
 *
 * El 2026-11-01 la corrida de corrida-eficiente cerró JOR-20261101 (`journey-closed`) y, horas
 * después, `valmen journey plan --feature hallazgos-corrida-eficiente` escribió «Plan del día
 * JOR-20261101 (revisado)»: la corrida nueva quedó como una revisión de la cerrada, con su
 * reporte y su parte encima de los de la primera.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  armarJornada,
  cerrarJornada,
  jornadaVigente,
  readJourneyRevisions,
  readJourneys,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "jornada-cerrada-lab";
const A = "FEATURE-INVENTARIO-MODELO-20261005";
const B = "FEATURE-INVENTARIO-API-20261005";
const MANANA = new Date("2026-10-06T13:00:00.000Z");
const TARDE = new Date("2026-10-06T20:00:00.000Z");
const NOCHE = new Date("2026-10-06T22:00:00.000Z");

let home: string;
let root: string;

beforeEach(() => {
  home = join(tmpdir(), `valmen-jornada-cerrada-${Date.now()}-${Math.random()}`);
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

afterEach(() => rmSync(home, { recursive: true, force: true }));

const proyecto = () => resolveAuthorizedProject({ projectId, home });

function armarYCerrar(): void {
  armarJornada({ project: proyecto(), tickets: [A], ahora: () => MANANA });
  cerrarJornada(proyecto(), {
    journeyId: "JOR-20261006",
    occurredAt: MANANA.toISOString(),
  });
}

describe("una jornada cerrada del mismo día", () => {
  it("armar otra vez abre JOR-<día>-2, sin revisar la cerrada", () => {
    armarYCerrar();
    const otra = armarJornada({ project: proyecto(), tickets: [B], ahora: () => TARDE });
    expect(otra.journeyId).toBe("JOR-20261006-2");
    expect(otra.revisada).toBe(false);
    expect(readJourneyRevisions(proyecto(), "JOR-20261006")).toHaveLength(1);
    expect(readJourneys(proyecto()).map((j) => j.journeyId)).toEqual([
      "JOR-20261006",
      "JOR-20261006-2",
    ]);
  });

  it("la jornada vigente pasa a ser la nueva", () => {
    armarYCerrar();
    armarJornada({ project: proyecto(), tickets: [B], ahora: () => TARDE });
    expect(jornadaVigente(proyecto(), TARDE)).toBe("JOR-20261006-2");
  });

  it("armar de nuevo con la segunda abierta la revisa a ella", () => {
    armarYCerrar();
    armarJornada({ project: proyecto(), tickets: [B], ahora: () => TARDE });
    const revision = armarJornada({
      project: proyecto(),
      tickets: [A, B],
      ahora: () => NOCHE,
    });
    expect(revision.journeyId).toBe("JOR-20261006-2");
    expect(revision.revisada).toBe(true);
    expect(readJourneys(proyecto())).toHaveLength(2);
  });

  it("con la segunda también cerrada, abre JOR-<día>-3", () => {
    armarYCerrar();
    armarJornada({ project: proyecto(), tickets: [B], ahora: () => TARDE });
    cerrarJornada(proyecto(), {
      journeyId: "JOR-20261006-2",
      occurredAt: TARDE.toISOString(),
    });
    expect(
      armarJornada({ project: proyecto(), tickets: [B], ahora: () => NOCHE }).journeyId,
    ).toBe("JOR-20261006-3");
  });

  it("regresión: una jornada abierta del día se revisa con el mismo id", () => {
    armarJornada({ project: proyecto(), tickets: [A], ahora: () => MANANA });
    const otra = armarJornada({ project: proyecto(), tickets: [A, B], ahora: () => TARDE });
    expect(otra.journeyId).toBe("JOR-20261006");
    expect(otra.revisada).toBe(true);
  });
});
