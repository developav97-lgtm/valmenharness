/**
 * R-LIM-001: el cierre explícito de la jornada (`journey-closed`) se suma a `events.jsonl`
 * sin reescribirlo. Criterios C1–C16 del ticket FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023.
 *
 * Todo corre sobre un registro temporal.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyHandoffCommand } from "../packages/cli/src/journey-handoff.js";
import {
  cerrarJornada,
  createJourney,
  jornadaVigente,
  readJourneyRevisions,
  readJourneyRoadmap,
  readJourneys,
  reviseJourney,
  ultimaJornadaDelRegistro,
} from "../packages/engine/src/index.js";
import {
  crearEntornoOla,
  crearJornada,
  enJornada,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const JORNADA = "JOR-20261008";
const OTRA = "JOR-20261009";
const A = "FEATURE-CIERRE-ALFA-20261008";
const AHORA = () => new Date("2026-10-08T18:00:00.000Z");
const DIA_SIGUIENTE = new Date("2026-10-12T10:00:00.000Z");

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
  ticketEn(entorno.root, A, "closed");
  crearJornada(entorno, [enJornada(A, 1)], { journeyId: JORNADA });
});
afterEach(() => entorno.limpiar());

const eventosPath = () => join(entorno.root, ".valmen", "journeys", "events.jsonl");
const texto = () => readFileSync(eventosPath(), "utf8");
const lineas = () =>
  texto()
    .split("\n")
    .filter((l) => l.trim() !== "");
const handoff = () =>
  journeyHandoffCommand(
    { id: JORNADA },
    { home: entorno.home, root: entorno.root, ahora: AHORA },
  );
const revisar = (revisionId: string, journeyId = JORNADA) =>
  reviseJourney(entorno.project(), {
    revisionId,
    journeyId,
    occurredAt: "2026-10-08T19:00:00.000Z",
    tickets: [enJornada(A, 1)],
  });

describe("el cierre al generar el parte", () => {
  it("C1: la última línea de events.jsonl es un journey-closed de la jornada", () => {
    expect(handoff().exitCode).toBe(0);
    const ultima = JSON.parse(lineas().at(-1) ?? "{}") as Record<string, unknown>;
    expect(ultima).toMatchObject({ kind: "journey-closed", journeyId: JORNADA });
  });

  it("C2: las líneas previas quedan byte a byte iguales", () => {
    const antes = texto();
    handoff();
    expect(texto().startsWith(antes)).toBe(true);
    expect(lineas()).toHaveLength(2);
  });

  it("C3: el cierre lleva el cursor siguiente al de la última línea anterior", () => {
    handoff();
    expect(JSON.parse(lineas().at(-1) ?? "{}")).toMatchObject({ cursor: 2 });
  });

  it("C4: repetir el parte sin una revisión intermedia no anexa otro cierre", () => {
    handoff();
    handoff();
    expect(lineas()).toHaveLength(2);
  });

  it("C7: un parte posterior a una revisión anexa un cierre nuevo", () => {
    handoff();
    revisar("rev-2");
    handoff();
    expect(lineas().map((l) => (JSON.parse(l) as { kind: string }).kind)).toEqual([
      "journey.created",
      "journey-closed",
      "journey.revised",
      "journey-closed",
    ]);
  });
});

describe("la lectura del historial con cierres", () => {
  it("C5: readJourneys expone closedAt cuando el último hecho es el cierre", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    expect(readJourneys(entorno.project())[0]?.closedAt).toBe("2026-10-08T18:00:00.000Z");
  });

  it("C6: una revisión posterior al cierre deja la jornada sin closedAt", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    revisar("rev-2");
    expect(readJourneys(entorno.project())[0]?.closedAt).toBeUndefined();
  });

  it("C8: readJourneyRevisions no devuelve las líneas de cierre", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    expect(readJourneyRevisions(entorno.project()).map((r) => r.kind)).toEqual([
      "journey.created",
    ]);
  });

  it("C9: una jornada creada después de un cierre recibe el cursor consecutivo", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    const creada = createJourney(entorno.project(), {
      revisionId: "rev-otra",
      journeyId: OTRA,
      occurredAt: "2026-10-09T12:00:00.000Z",
      tickets: [enJornada(A, 1)],
    });
    expect(creada.revision.cursor).toBe(3);
    expect(readJourneys(entorno.project()).map((j) => j.journeyId)).toEqual([
      JORNADA,
      OTRA,
    ]);
  });

  it("C10: el lector rechaza un journey-closed de una jornada que no se creó antes", () => {
    const cierre = {
      kind: "journey-closed",
      journeyId: "JOR-NUNCA",
      occurredAt: "2026-10-08T18:00:00.000Z",
      projectId: entorno.project().projectId,
      receivedAt: "2026-10-08T18:00:00.000Z",
      cursor: 2,
    };
    writeFileSync(eventosPath(), `${texto()}${JSON.stringify(cierre)}\n`, "utf8");
    expect(() => readJourneys(entorno.project())).toThrow(/no existe/);
  });

  it("C11: readJourneyRoadmap lee sin error un registro con un journey-closed", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    expect(() => readJourneyRoadmap(entorno.project())).not.toThrow();
  });

  it("C12: ultimaJornadaDelRegistro devuelve la jornada aunque su cierre sea la última línea", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    expect(ultimaJornadaDelRegistro(entorno.root)).toEqual({
      journeyId: JORNADA,
      tickets: [A],
    });
  });

  it("C16: sin ningún journey-closed ninguna jornada expone closedAt", () => {
    revisar("rev-2");
    expect(readJourneys(entorno.project()).every((j) => j.closedAt === undefined)).toBe(
      true,
    );
  });
});

describe("la jornada vigente con cierres", () => {
  it("C13: un día posterior devuelve la jornada cerrada aunque sus tickets estén cerrados", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    expect(jornadaVigente(entorno.project(), DIA_SIGUIENTE)).toBe(JORNADA);
  });

  it("C14: creada otra jornada después del cierre, devuelve la nueva", () => {
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    ticketEn(entorno.root, "FEATURE-CIERRE-BETA-20261009", "intake");
    createJourney(entorno.project(), {
      revisionId: "rev-otra",
      journeyId: OTRA,
      occurredAt: "2026-10-09T12:00:00.000Z",
      tickets: [enJornada("FEATURE-CIERRE-BETA-20261009", 1)],
    });
    expect(jornadaVigente(entorno.project(), DIA_SIGUIENTE)).toBe(OTRA);
  });

  it("C15: sin ningún cierre devuelve null un día posterior si no hay pendientes", () => {
    expect(jornadaVigente(entorno.project(), DIA_SIGUIENTE)).toBeNull();
  });
});
