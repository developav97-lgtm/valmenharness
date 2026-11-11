/**
 * El portafolio lee los recibos de cada proyecto una sola vez.
 *
 * `listPortfolioRows` leía el directorio de recibos entero dos veces
 * (`readAllReceipts` y otra vez dentro de `usageReport`) y una tercera, archivo
 * por archivo, en `pendingCorrections`. En SaiOpenCloud son 391 archivos y 33 MB:
 * era la mitad de lo que tardaba `/api/portafolio`. Las cuentas son las mismas;
 * las afirma `portafolio.test.ts`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs")>();
  return { ...real, readFileSync: vi.fn(real.readFileSync) };
});

import { machineBindingsPath } from "@valmen/adapter";
import { listAuthorizedProjects } from "@valmen/engine";

import { listPortfolioRows } from "../packages/server/src/portafolio.js";

let home: string;
let raiz: string;
const TICKETS = ["FEATURE-UNO-20261001", "FEATURE-DOS-20261001"];

function recibo(ticket: string, id: string, extra: Record<string, unknown> = {}) {
  return JSON.stringify({
    kind: "gate-receipt",
    id,
    gate: "plan",
    subject: { type: "ticket", id: ticket },
    decidedAt: "2026-10-02T00:00:00Z",
    outcome: "review",
    model: null,
    usage: { costUsd: 0.25, inputTokens: 100, outputTokens: 20 },
    escalatedTo: "human",
    humanDecision: null,
    ...extra,
  });
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "valmen-portafolio-recibos-"));
  raiz = join(home, "uno");
  mkdirSync(join(home, ".valmen"));
  mkdirSync(join(raiz, ".valmen", "receipts"), { recursive: true });
  mkdirSync(join(raiz, "tickets"));
  writeFileSync(join(raiz, ".valmen", "config.yaml"), "project-id: uno\n");
  writeFileSync(
    machineBindingsPath(home),
    `schema-version: 1\nmachine-id: laboratorio\nprojects:\n  uno:\n    root: ${raiz}\n`,
  );
  for (const ticket of TICKETS) {
    writeFileSync(
      join(raiz, ".valmen", "receipts", `${ticket}.jsonl`),
      [
        recibo(ticket, "a"),
        recibo(ticket, "b", {
          humanDecision: {
            decision: "reject",
            actor: "PO",
            reason: "x",
            decidedAt: "2026-10-02",
          },
        }),
      ].join("\n"),
    );
  }
});

afterEach(() => rmSync(home, { recursive: true, force: true }));

describe("el portafolio y los recibos", () => {
  it("lee cada archivo de recibos una vez por proyecto", () => {
    const espia = vi.mocked(fs.readFileSync);
    espia.mockClear();
    const [fila] = listPortfolioRows(listAuthorizedProjects({ home }), raiz, {
      desde: "2026-10-01",
      hasta: "2026-10-31",
    });
    expect(fila?.available).toBe(true);
    expect(fila?.correctionsPending).toBe(2);
    expect(fila?.gatesPending).toBe(2);
    const lecturas = espia.mock.calls.filter(
      ([ruta]) => String(ruta).endsWith(".jsonl") && String(ruta).includes("receipts"),
    );
    expect(lecturas.length).toBe(TICKETS.length);
  });
});
