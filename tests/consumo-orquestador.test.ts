/**
 * El consumo del orquestador es un dato aparte del consumo de los tickets (R-CONS-002).
 *
 * Se afirma: el validador acepta y rechaza por forma; el registro es append-only,
 * idempotente y no toca `events.jsonl`; y una sesión con números es de la jornada o de un
 * ticket, nunca de los dos.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  orchestratorUsageEventId,
  validateOrchestratorUsage,
} from "../packages/core/src/index.js";
import { addAiUsage } from "../packages/engine/src/append.js";
import {
  consumoDeOrquestador,
  orchestratorUsagePath,
  registrarConsumoDeOrquestador,
  sesionesDeOrquestador,
} from "../packages/engine/src/journey-usage.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const JORNADA = "JOR-20261129";
const SESION = "9d55ce3b-5c13-4e93-af45-77a4977bd5c6";
const TICKET = "BUGFIX-POS-UNO-20260921";

let lab: string;
const proyecto = () => ({ root: lab, paths: { root: lab, ticketsDir: "tickets" } });

const evento = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  kind: "journey-orchestrator-usage",
  version: 1,
  eventId: orchestratorUsageEventId(JORNADA, 1, SESION),
  journeyId: JORNADA,
  tramo: 1,
  sessionReference: SESION,
  model: "anthropic/claude-opus-5-5",
  input: 100,
  output: 50,
  cacheRead: 10,
  cacheWrite: 5,
  source: `transcript:${SESION}`,
  occurredAt: "2026-11-29T16:00:00.000Z",
  receivedAt: "2026-11-29T16:00:01.000Z",
  cursor: 1,
  ...extra,
});

const entrada = (extra: Record<string, unknown> = {}) => ({
  journeyId: JORNADA,
  tramo: 1,
  sessionReference: SESION,
  model: "anthropic/claude-opus-5-5",
  input: 100,
  output: 50,
  cacheRead: 10,
  cacheWrite: 5,
  source: `transcript:${SESION}`,
  occurredAt: "2026-11-29T16:00:00.000Z",
  ...extra,
});

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-consumo-orq-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  mkdirSync(join(lab, ".valmen", "journeys"), { recursive: true });
});
afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("validateOrchestratorUsage", () => {
  it("C1 acepta contadores numéricos con la transcripción como fuente", () => {
    expect(() => validateOrchestratorUsage(evento())).not.toThrow();
  });

  it("C2 rechaza la clave ticketId", () => {
    expect(() => validateOrchestratorUsage(evento({ ticketId: TICKET }))).toThrow(
      /ticketId/,
    );
  });

  it("C3 rechaza un evento sin contadores cuya fuente no es manual:", () => {
    const sin = { input: null, output: null, cacheRead: null, cacheWrite: null };
    expect(() =>
      validateOrchestratorUsage(evento({ ...sin, source: `transcript:${SESION}` })),
    ).toThrow(/manual:/);
  });

  it("C4 acepta un evento sin contadores con manual: y motivo", () => {
    const sin = { input: null, output: null, cacheRead: null, cacheWrite: null };
    expect(() =>
      validateOrchestratorUsage(evento({ ...sin, source: "manual:sin transcripción" })),
    ).not.toThrow();
    expect(() =>
      validateOrchestratorUsage(evento({ ...sin, source: "manual:" })),
    ).toThrow();
  });
});

describe("registrarConsumoDeOrquestador", () => {
  it("C5 anexa con cursor consecutivo a consumo.jsonl", () => {
    const a = registrarConsumoDeOrquestador(proyecto(), entrada());
    const b = registrarConsumoDeOrquestador(proyecto(), entrada({ tramo: 2 }));
    expect(a.event.cursor).toBe(1);
    expect(b.event.cursor).toBe(2);
    const lineas = readFileSync(orchestratorUsagePath(lab), "utf8").trim().split("\n");
    expect(lineas).toHaveLength(2);
    expect(orchestratorUsagePath(lab)).toBe(join(lab, ".valmen", "journeys", "consumo.jsonl"));
  });

  it("C6 el mismo hecho dos veces deja una sola línea", () => {
    registrarConsumoDeOrquestador(proyecto(), entrada());
    const otra = registrarConsumoDeOrquestador(proyecto(), entrada());
    expect(otra.appended).toBe(false);
    expect(readFileSync(orchestratorUsagePath(lab), "utf8").trim().split("\n")).toHaveLength(1);
    expect(consumoDeOrquestador(proyecto(), JORNADA)).toHaveLength(1);
    expect(consumoDeOrquestador(proyecto(), "JOR-OTRA")).toHaveLength(0);
  });

  it("C7 el mismo eventId con otros números falla nombrando el eventId", () => {
    registrarConsumoDeOrquestador(proyecto(), entrada());
    const id = orchestratorUsageEventId(JORNADA, 1, SESION);
    expect(() => registrarConsumoDeOrquestador(proyecto(), entrada({ input: 999 }))).toThrow(
      id,
    );
  });

  it("C8 events.jsonl conserva sus bytes", () => {
    const eventos = join(lab, ".valmen", "journeys", "events.jsonl");
    const antes = '{"kind":"journey-closed","journeyId":"JOR-20261129"}\n';
    writeFileSync(eventos, antes);
    registrarConsumoDeOrquestador(proyecto(), entrada());
    expect(readFileSync(eventos, "utf8")).toBe(antes);
  });

  it("C9 addAiUsage rechaza con números una sesión orquestadora, nombrando la jornada", () => {
    writeFixtureTicket(lab, { id: TICKET });
    registrarConsumoDeOrquestador(proyecto(), entrada());
    expect(sesionesDeOrquestador(lab)).toEqual([SESION]);
    expect(() =>
      addAiUsage({
        paths: proyecto().paths,
        ticketId: TICKET,
        source: `claude:${SESION}`,
        confidence: "high",
        sessionReference: SESION,
        inputTokens: "10",
        outputTokens: "5",
        totalTokens: "15",
        estimatedCostUsd: "0.100000",
      }),
    ).toThrow(JORNADA);
    // Sin números sí se acepta.
    expect(() =>
      addAiUsage({
        paths: proyecto().paths,
        ticketId: TICKET,
        source: `manual:${SESION}`,
        confidence: "medium",
        sessionReference: SESION,
        notes: "Sesión de la jornada; sus números están en consumo.jsonl.",
      }),
    ).not.toThrow();
  });

  it("C10 rechaza con números una sesión que ya está en un ticket", () => {
    writeFixtureTicket(lab, { id: TICKET });
    addAiUsage({
      paths: proyecto().paths,
      ticketId: TICKET,
      source: `claude:${SESION}`,
      confidence: "high",
      sessionReference: SESION,
      inputTokens: "10",
      outputTokens: "5",
      totalTokens: "15",
      estimatedCostUsd: "0.100000",
    });
    expect(() => registrarConsumoDeOrquestador(proyecto(), entrada())).toThrow(TICKET);
  });
});
