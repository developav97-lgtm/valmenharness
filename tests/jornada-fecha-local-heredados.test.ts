/**
 * La jornada se nombra por la fecha local del proyecto (R-LIM-002) y el plan del día dice los
 * tickets heredados con su estado (R-LIM-003).
 *
 * El caso que lo originó: una corrida de las 21:55 en Colombia (UTC−5) caía en la jornada del día
 * siguiente porque el id salía de la fecha UTC, y el plan solo nombraba los heredados en una línea,
 * sin decir en qué estado quedó cada uno.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  armarJornada,
  jornadaVigente,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "jornada-zona";
const A = "FEATURE-INVENTARIO-MODELO-20261020";
const B = "FEATURE-INVENTARIO-API-20261020";
const C = "FEATURE-INVENTARIO-PANTALLA-20261020";
/** 2026-10-21T21:55−05:00: en UTC ya es el 22. */
const NOCHE = new Date("2026-10-22T02:55:00.000Z");
const ANTEAYER = new Date("2026-10-20T15:00:00.000Z");

let home: string;
let root: string;

function config(zona: string | null): void {
  writeFileSync(
    join(root, ".valmen", "config.yaml"),
    [
      `project-id: ${projectId}`,
      ...(zona === null ? [] : [`time-zone: ${zona}`]),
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
}

function fijarEstado(id: string, estado: string): void {
  const ruta = join(root, "tickets", "2026", id, "ticket.md");
  writeFileSync(
    ruta,
    readFileSync(ruta, "utf8").replace(
      /^workflow_status: .*$/m,
      `workflow_status: ${estado}`,
    ),
    "utf8",
  );
}

beforeEach(() => {
  home = join(tmpdir(), `valmen-jornada-zona-${Date.now()}-${Math.random()}`);
  root = join(home, "proyecto");
  mkdirSync(join(home, ".valmen"), { recursive: true });
  mkdirSync(join(root, ".valmen"), { recursive: true });
  writeFileSync(
    join(home, ".valmen", "bindings.local.yaml"),
    `schema-version: 1\nmachine-id: qa\nprojects:\n  ${projectId}:\n    root: ${root}\n`,
  );
  config(null);
  for (const id of [A, B, C]) {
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

describe("R-LIM-002: la jornada se nombra por la fecha local del proyecto", () => {
  it.each([
    { zona: "America/Bogota", esperado: "JOR-20261021" },
    { zona: null, esperado: "JOR-20261022" },
  ])(
    "con time-zone $zona, armar a las 21:55−05:00 del 21 da $esperado",
    ({ zona, esperado }) => {
      config(zona);
      const jornada = armarJornada({
        project: proyecto(),
        tickets: [A],
        ahora: () => NOCHE,
      });
      expect(jornada.journeyId).toBe(esperado);
      expect(jornada.plan.startsWith(`Plan del día ${esperado}:`)).toBe(true);
    },
  );

  it("la jornada vigente a esa hora es la del día local, aunque ya no tenga pendientes", () => {
    config("America/Bogota");
    armarJornada({ project: proyecto(), tickets: [A], ahora: () => NOCHE });
    fijarEstado(A, "closed");
    expect(jornadaVigente(proyecto(), NOCHE)).toBe("JOR-20261021");
  });

  it("una time-zone que no es IANA no arma nada y lo dice", () => {
    config("Marte/Olimpo");
    expect(() =>
      armarJornada({ project: proyecto(), tickets: [A], ahora: () => NOCHE }),
    ).toThrow(/time-zone/);
  });
});

describe("R-LIM-003: el plan del día dice los tickets heredados con su estado", () => {
  it("lista aparte cada heredado de la jornada anterior con su workflow_status", () => {
    config("America/Bogota");
    const anterior = armarJornada({
      project: proyecto(),
      tickets: [A, B],
      ahora: () => ANTEAYER,
    });
    fijarEstado(B, "in_progress");

    const nueva = armarJornada({ project: proyecto(), tickets: [C], ahora: () => NOCHE });

    expect(nueva.heredados?.tickets).toEqual([A, B]);
    const lineas = nueva.plan.split("\n");
    const inicio = lineas.indexOf(`Heredados de ${anterior.journeyId}: ${A}, ${B}`);
    expect(inicio).toBeGreaterThan(0);
    expect(lineas.slice(inicio + 1)).toEqual([
      expect.stringMatching(new RegExp(`^- ${A} — .+ \\(approved\\)$`)),
      expect.stringMatching(new RegExp(`^- ${B} — .+ \\(in_progress\\)$`)),
    ]);
  });

  it("con un máximo que deja fuera un heredado, ni heredados ni el plan lo nombran", () => {
    armarJornada({ project: proyecto(), tickets: [A, B], ahora: () => ANTEAYER });

    const nueva = armarJornada({
      project: proyecto(),
      tickets: [C],
      maximo: 1,
      ahora: () => NOCHE,
    });

    expect(nueva.tickets.map((t) => t.ticketId)).toEqual([A]);
    expect(nueva.heredados?.tickets).toEqual([A]);
    expect(nueva.plan).not.toContain(B);
  });
});
