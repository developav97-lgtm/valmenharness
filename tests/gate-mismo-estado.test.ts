/**
 * Analysis y plan no vuelven a llamar al modelo sobre el mismo estado (R-CTX-004).
 *
 * La repetición idéntica devuelve el recibo vigente —su veredicto, su identificador— en
 * vez de un rechazo, sin llamar al modelo y sin anexar un recibo. Un motivo explícito
 * fuerza; cambiar el ticket o el evaluador es otra pregunta. El servidor y el MCP
 * reciben el recibo reutilizado como un resultado, no como un fallo.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runGate } from "../packages/engine/src/gate.js";
import { readReceipts } from "../packages/engine/src/receipts.js";
import { pathsFor } from "../packages/mcp/src/main.js";
import { callTool } from "../packages/mcp/src/tools.js";
import type { ToolContext } from "../packages/mcp/src/tools.js";
import { runTicketGate } from "../packages/server/src/gates.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const TICKET = "BUGFIX-POS-FILTRO-ORDENES-20260921";

let lab: string;
const PATHS = (): { root: string; ticketsDir: string } => ({
  root: lab,
  ticketsDir: "tickets",
});

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-mismo-estado-"));
  mkdirSync(join(lab, "tickets"), { recursive: true });
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(join(lab, ".valmen", "config.yaml"), "name: Laboratorio\n", "utf8");
  writeFixtureTicket(lab, { id: TICKET, workflowStatus: "analyzed" });
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

type Jev = NonNullable<ToolContext["jev"]>;

/** Un evaluador simulado que cuenta llamadas y responde `valor` a todo. */
function evaluador(valor: number, opcion = "completo"): { jev: Jev; llamadas: () => number } {
  let n = 0;
  const jev: Jev = async (options: { propositions?: readonly { id: string }[] }) => {
    n += 1;
    return {
      answers: (options.propositions ?? []).map((p) =>
        p.id === "clasificacion"
          ? { id: p.id, kind: "choice" as const, choice: opcion, rationale: "falso" }
          : { id: p.id, kind: "noul" as const, value: valor, rationale: "x".repeat(400) },
      ),
      model: { provider: "falso", model: "para-pruebas", resolvedVersion: "falso/para-pruebas@0" },
      usage: { inputTokens: 0, outputTokens: 0, costUsd: 0 },
      latencyMs: 1,
    };
  };
  return { jev, llamadas: () => n };
}

const EN_REVISION = 0.5;
const APRUEBA = 0.99;

async function dosVeces(
  gateId: string,
  e: { jev: Jev },
  segunda: { forceReason?: string; model?: string } = {},
): Promise<{ primera: Awaited<ReturnType<typeof runGate>>; segunda: Awaited<ReturnType<typeof runGate>> }> {
  const primera = await runGate(PATHS(), { gateId, ticketId: TICKET, jev: e.jev });
  const otra = await runGate(PATHS(), { gateId, ticketId: TICKET, jev: e.jev, ...segunda });
  return { primera, segunda: otra };
}

describe("R-CTX-004: la repetición sobre el mismo estado", () => {
  it("C1: con un recibo en review no llama al modelo", async () => {
    const e = evaluador(EN_REVISION, "completa");
    await dosVeces("analysis", e);
    expect(e.llamadas()).toBe(1);
  });

  it("C2: con un recibo en review la segunda corrida sale con 3", async () => {
    const e = evaluador(EN_REVISION, "completa");
    const { primera, segunda } = await dosVeces("analysis", e);
    expect(readReceipts(PATHS(), TICKET)[0]?.outcome).toBe("review");
    expect(primera.exitCode).toBe(3);
    expect(segunda.exitCode).toBe(3);
  });

  it("C3: la segunda corrida imprime el identificador del recibo anterior", async () => {
    const e = evaluador(EN_REVISION, "completa");
    const { segunda } = await dosVeces("analysis", e);
    const [recibo] = readReceipts(PATHS(), TICKET);
    expect(segunda.stdout).toContain(recibo?.id as string);
    expect(segunda.stdout).toContain("Recibo reutilizado:");
  });

  it("C4: la segunda corrida no anexa un recibo nuevo", async () => {
    const e = evaluador(EN_REVISION, "completa");
    await dosVeces("analysis", e);
    expect(readReceipts(PATHS(), TICKET)).toHaveLength(1);
  });

  it("C5: con un recibo en approve la segunda corrida sale con 0", async () => {
    const e = evaluador(APRUEBA, "completa");
    const { primera, segunda } = await dosVeces("analysis", e);
    expect(primera.exitCode).toBe(0);
    expect(segunda.exitCode).toBe(0);
  });

  it("C6: con un recibo en approve no llama al modelo", async () => {
    const e = evaluador(APRUEBA, "completa");
    await dosVeces("analysis", e);
    expect(e.llamadas()).toBe(1);
  });

  it("C7: con forceReason no vacío llama al modelo", async () => {
    const e = evaluador(EN_REVISION, "completa");
    await dosVeces("analysis", e, { forceReason: "error de red en la primera corrida" });
    expect(e.llamadas()).toBe(2);
  });

  it("C8: el recibo forzado guarda el motivo y el recibo reutilizable", async () => {
    const e = evaluador(EN_REVISION, "completa");
    await dosVeces("analysis", e, { forceReason: "error de red en la primera corrida" });
    const recibos = readReceipts(PATHS(), TICKET);
    expect(recibos).toHaveLength(2);
    expect(recibos[1]?.forced).toEqual({
      reason: "error de red en la primera corrida",
      receiptId: recibos[0]?.id,
    });
  });

  it("C9: tras cambiar el texto del ticket llama al modelo", async () => {
    const e = evaluador(EN_REVISION, "completa");
    await runGate(PATHS(), { gateId: "analysis", ticketId: TICKET, jev: e.jev });
    const ruta = join(lab, "tickets", "2026", TICKET, "ticket.md");
    writeFileSync(
      ruta,
      readFileSync(ruta, "utf8").replace("Rollback:", "Rollback (revisado):"),
      "utf8",
    );
    await runGate(PATHS(), { gateId: "analysis", ticketId: TICKET, jev: e.jev });
    expect(e.llamadas()).toBe(2);
  });

  it("C10: con otra configuración del evaluador llama al modelo", async () => {
    const e = evaluador(EN_REVISION, "completa");
    await dosVeces("analysis", e, { model: "otro/modelo" });
    expect(e.llamadas()).toBe(2);
  });
});

describe("R-CTX-004: los consumidores", () => {
  it("C11: runTicketGate responde ok con el recibo anterior", async () => {
    const e = evaluador(EN_REVISION, "completa");
    const primera = await runTicketGate(PATHS(), TICKET, "analysis", { jev: e.jev });
    const segunda = await runTicketGate(PATHS(), TICKET, "analysis", { jev: e.jev });
    expect(segunda.ok).toBe(true);
    expect(segunda.receipt?.receiptId).toBe(primera.receipt?.receiptId);
    expect(e.llamadas()).toBe(1);
  });

  it("C12: evaluar_compuerta devuelve sin error el recibo_id del recibo anterior", async () => {
    const e = evaluador(EN_REVISION, "completa");
    const contexto: ToolContext = {
      paths: pathsFor(lab),
      credentialsFile: undefined,
      jev: e.jev,
      now: () => new Date("2026-09-22T12:00:00Z"),
    };
    const primera = await callTool(contexto, "evaluar_compuerta", { gate: "analysis", id: TICKET });
    const segunda = await callTool(contexto, "evaluar_compuerta", { gate: "analysis", id: TICKET });
    expect(segunda.isError).toBe(false);
    expect(segunda.data?.["recibo_id"]).toBe(primera.data?.["recibo_id"]);
    expect(e.llamadas()).toBe(1);
  });
});
