/**
 * Ratificación en lote por feature (FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129, R-AREG-002).
 *
 * Un caso por criterio C1 a C12, sobre una feature de tres tickets: uno con un plan aprobado tras
 * REVIEW (con su entrada en `### Aprobaciones del agente`) y una `agent-decision`, uno con un
 * `gate-approved` por delegación y uno con un `gate-approved` de una persona.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import {
  POLITICA_POR_DEFECTO,
  appendEvent,
  appendEventoConAprobacion,
  decisionesPorRatificar,
  findTicket,
  registrarDecisionDelAgente,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const A = "FEATURE-LOTE-PLAN-20261129";
const B = "FEATURE-LOTE-DELEGADO-20261129";
const C = "FEATURE-LOTE-PERSONA-20261129";
const RECIBO = "GR-20261129-A-plan-2";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const eventos = (id: string, accion: string) => {
  const u = findTicket(PATHS(), id);
  return (parseTicket(u!.text).blocks.Eventos ?? []).filter((e) => e["action"] === accion);
};
const pendientes = (id: string) => decisionesPorRatificar(parseTicket(findTicket(PATHS(), id)!.text));

beforeEach(async () => {
  lab = mkdtempSync(join(tmpdir(), "valmen-ratify-lote-"));
  const dir = join(lab, ".valmen", "features", "lote");
  mkdirSync(join(dir, "spec", "x"), { recursive: true });
  writeFileSync(
    join(dir, "feature.md"),
    "---\nschema_version: 2\nid: lote\ntitle: Lote\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# Lote\n",
  );
  writeFileSync(join(dir, "spec", "x", "spec.md"), "### Requirement: R-LOT-001 — El sistema DEBE ratificar\n\nTexto.\n");
  writeFileSync(
    join(dir, "tickets.yaml"),
    [
      "feature: lote",
      "sprints:",
      "  - id: S1",
      "    goal: Lote",
      "    tickets:",
      ...[A, B, C].flatMap((id) => [`      - id: ${id}`, `        title: ${id}`, "        depends_on: []"]),
      "coverage:",
      "  - requirement: R-LOT-001",
      "    covered_by:",
      ...[A, B, C].map((id) => `      - ${id}`),
      "gaps: []",
      "",
    ].join("\n"),
  );
  for (const id of [A, B, C]) writeFixtureTicket(lab, { id, workflowStatus: "in_progress", type: "FEATURE", module: "LOTE" });

  appendEventoConAprobacion(
    PATHS(),
    A,
    "plan-approved",
    JSON.stringify({
      actor: "revisor",
      source: "revisor",
      authorizationId: POLITICA_POR_DEFECTO.id,
      receiptId: RECIBO,
    }),
    {
      etapa: "plan",
      recibo: RECIBO,
      veredicto: "review",
      proposiciones: [{ id: "diagnostico_explica_el_sintoma", valor: 0.45 }],
      quien: "revisor openai/gpt",
      motivo: "el síntoma está explicado en el diagnóstico",
      autorizacion: POLITICA_POR_DEFECTO.id,
    },
  );
  registrarDecisionDelAgente({
    paths: PATHS(),
    ticketId: A,
    pregunta: "¿Rango de fechas?",
    eleccion: "Mes actual",
    alternativas: ["Mes actual"],
    criterio: "el inventario documenta el mes corriente",
    fuente: "docs/x.md:1",
    reversion: "cambiar el filtro",
  });
  appendEvent(
    PATHS(),
    B,
    "gate-approved",
    "Gate plan aprobado por delegación DEL-1 (recibo GR-B-1, canal delegation, decidida 2026-11-29T10:00:00.000Z): REVIEW aprobado por la corrida",
  );
  appendEvent(
    PATHS(),
    C,
    "gate-approved",
    "Gate plan aprobado por Juan Andrade (recibo GR-C-1, canal cli, decidida 2026-11-29T10:00:00.000Z): ok",
  );
});
afterEach(() => rmSync(lab, { recursive: true, force: true }));

const cli = async () => (await import("../packages/cli/src/commands.js")).ratifyCommand;

describe("ratify --feature", () => {
  it("C1-C5, C12: lista por ticket proposición con puntaje, motivo, criterio y delegación; no la persona", async () => {
    const ratify = await cli();
    const r = ratify(PATHS(), { feature: "lote" });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(new RegExp(`${A}: 2 por ratificar`));
    expect(r.stdout).toMatch(new RegExp(`${B}: 1 por ratificar`));
    expect(r.stdout).toContain("diagnostico_explica_el_sintoma");
    expect(r.stdout).toContain("0,45");
    expect(r.stdout).toContain("el síntoma está explicado en el diagnóstico");
    expect(r.stdout).toContain("el inventario documenta el mes corriente");
    expect(r.stdout).toContain("canal delegation");
    expect(r.stdout).not.toContain(`${C}: `);
    expect(pendientes(C)).toHaveLength(0);
  });

  it("C6, C7: con --actor y --quote deja un evento por ticket con pendientes y luego no queda nada", async () => {
    const ratify = await cli();
    const r = ratify(PATHS(), { feature: "lote", actor: "Juan Andrade", quote: "ratifico el lote" }, { env: {} });
    expect(r.exitCode).toBe(0);
    expect(eventos(A, "agent-decisions-ratified")).toHaveLength(1);
    expect(eventos(B, "agent-decisions-ratified")).toHaveLength(1);
    expect(eventos(C, "agent-decisions-ratified")).toHaveLength(0);
    for (const id of [A, B, C]) expect(ratify(PATHS(), { id }).stdout).toContain("no tiene decisiones");
  });

  it("C8: sin --actor ni --quote no escribe en ningún ticket", async () => {
    const ratify = await cli();
    const antes = [A, B, C].map((id) => findTicket(PATHS(), id)!.text);
    ratify(PATHS(), { feature: "lote" });
    expect([A, B, C].map((id) => findTicket(PATHS(), id)!.text)).toEqual(antes);
  });

  it("C9: un slug que no existe sale con el código de esquema; --feature con --id también", async () => {
    const ratify = await cli();
    expect(ratify(PATHS(), { feature: "nada" }).exitCode).toBe(2);
    expect(ratify(PATHS(), { feature: "lote", id: A }).exitCode).toBe(2);
  });
});

describe("ratify --id sigue igual", () => {
  it("C10, C11: lista con el texto de antes y ratifica con el mismo evento", async () => {
    const ratify = await cli();
    const lista = ratify(PATHS(), { id: A });
    expect(lista.stdout).toContain(`${A}: 2 por ratificar antes de cerrar.`);
    expect(lista.stdout).toContain("D-001");
    const r = ratify(PATHS(), { id: A, actor: "Juan Andrade", quote: "ok" }, { env: {} });
    expect(r.stdout).toMatch(/^Ratificado en FEATURE-LOTE-PLAN-20261129: .*D-001/);
    expect(eventos(A, "agent-decisions-ratified")).toHaveLength(1);
  });
});
