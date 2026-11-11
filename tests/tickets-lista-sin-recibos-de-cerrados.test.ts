/**
 * La lista de tickets no lee los recibos de un ticket terminado.
 *
 * `GET /api/tickets` derivaba el estado público de cada ticket dos veces (el
 * turno y la fila) y cada una leía su registro de recibos entero. En
 * SaiOpenCloud son 391 archivos y 33 MB, casi todos de tickets cerrados, donde un
 * recibo escalado no cambia nada: `estadoPublico` ya dice `done` para `closed` y
 * `qa_approved`. Se leen solo cuando pueden cambiar el resultado, y el estado
 * público de cada fila es el mismo de antes.
 */
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs")>();
  return { ...real, readFileSync: vi.fn(real.readFileSync) };
});

import { choosePaths, estadoPublicoDelTicket } from "@valmen/engine";

import { handleApi } from "../packages/server/src/server.js";

let lab: string;
const CERRADO = "SYNC-OFFLINESYNC-REGRESIONES-20260901";

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-lista-recibos-"));
  cpSync(
    join(import.meta.dirname, "fixtures", "saicloud", "tickets"),
    join(lab, "tickets"),
    { recursive: true },
  );
  mkdirSync(join(lab, ".valmen", "receipts"), { recursive: true });
  // Un recibo escalado sin decisión humana en un ticket cerrado: no cambia su estado.
  writeFileSync(
    join(lab, ".valmen", "receipts", `${CERRADO}.jsonl`),
    `${JSON.stringify({
      kind: "gate-receipt",
      id: "r1",
      gate: "analysis",
      subject: { kind: "ticket", id: CERRADO },
      outcome: "review",
      escalatedTo: "human",
      humanDecision: null,
      decidedAt: "2026-09-01T10:00:00Z",
    })}\n`,
  );
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

function contexto() {
  return {
    root: lab,
    paths: choosePaths(lab),
    credentialsFile: join(lab, "credenciales.yaml"),
    env: {},
  };
}

function lecturasDeRecibos(f: () => Promise<unknown> | unknown): Promise<number> {
  const espia = vi.mocked(fs.readFileSync);
  espia.mockClear();
  return Promise.resolve(f()).then(
    () => espia.mock.calls.filter(([ruta]) => String(ruta).includes("receipts")).length,
  );
}

describe("la lista de tickets y los recibos", () => {
  it("no lee los recibos de tickets cerrados", async () => {
    const respuesta = (await (async () => {
      let r: unknown;
      const lecturas = await lecturasDeRecibos(async () => {
        r = await handleApi("GET", "/api/tickets", {}, contexto());
      });
      return { r, lecturas };
    })()) as {
      r: {
        status: number;
        body: { tickets: { id: string; publicState: { state: string } | null }[] };
      };
      lecturas: number;
    };
    expect(respuesta.r.status).toBe(200);
    expect(respuesta.lecturas).toBe(0);
    const fila = respuesta.r.body.tickets.find((t) => t.id === CERRADO);
    expect(fila?.publicState?.state).toBe("done");
  });

  it("lee cada ticket.md dos veces como mucho: la fila y el turno", async () => {
    const espia = vi.mocked(fs.readFileSync);
    espia.mockClear();
    const r = (await handleApi("GET", "/api/tickets", {}, contexto())) as {
      body: { tickets: unknown[] };
    };
    const lecturas = espia.mock.calls.filter(([ruta]) =>
      String(ruta).endsWith("ticket.md"),
    ).length;
    expect(r.body.tickets.length).toBe(57);
    expect(lecturas).toBeLessThanOrEqual(2 * 57);
  });

  it("el estado público de un cerrado sigue siendo done", () => {
    expect(estadoPublicoDelTicket(choosePaths(lab), CERRADO).state).toBe("done");
  });
});
