/**
 * R-QAG-003: el recibo guarda la huella de reutilización y su origen.
 *
 * Solo el esquema y las funciones puras del recibo; correr la huella, buscar el
 * recibo y saltarse los comandos es de FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readReceipts } from "../packages/engine/src/receipts.js";
import {
  buildReceipt,
  decide,
  esReutilizable,
  hashReuseKey,
  summarizeReceipt,
  type GateReceipt,
  type ReusedFromRecord,
  type ReuseKeyInput,
} from "../packages/gate/src/index.js";

const PROPOSICIONES = [{ id: "a", kind: "noul" as const, instructions: "a" }];
const RESPUESTAS = [{ id: "a", kind: "noul" as const, value: 0.99 }];
const TICKET = "FEATURE-CORE-PRUEBA-20261109";

const ORIGEN: ReusedFromRecord = {
  receiptId: "GR-20261109-qa-mechanical-0001",
  ticketId: "FEATURE-CORE-OTRO-20261109",
  reuseKey: "sha256:" + "a".repeat(64),
  treeHash: "sha256:" + "b".repeat(64),
};

function recibo(extra: Record<string, unknown> = {}): GateReceipt {
  return buildReceipt({
    id: "GR-20261109-0001",
    gate: "qa-mechanical",
    propositions: PROPOSICIONES,
    policy: { approveAt: 0.9, blockAt: 0.1 },
    subject: { type: "ticket", id: TICKET, revision: "1" },
    decision: decide(PROPOSICIONES, RESPUESTAS),
    state: { x: 1 },
    answers: RESPUESTAS,
    mechanicalChecks: [],
    model: null,
    usage: null,
    latencyMs: 1,
    decidedAt: "2026-11-09T10:00:00.000Z",
    ...extra,
  } as Parameters<typeof buildReceipt>[0]);
}

const BASE: ReuseKeyInput = {
  tree: "sha256:arbol1",
  commands: [
    { command: "npx", args: ["vitest", "run", "a"], cwd: ".", expectExitCode: 0 },
    { command: "npx", args: ["tsc", "--build"] },
  ],
  setup: ["npm ci", "npm run build"],
};

describe("R-QAG-003: la huella de reutilización", () => {
  const con = (cambio: Partial<ReuseKeyInput>): string =>
    hashReuseKey({ ...BASE, ...cambio });

  it("C1: orden, duplicados y propositionId no cambian la huella", () => {
    const base = hashReuseKey(BASE);
    expect(base).toMatch(/^sha256:[0-9a-f]{64}$/);
    const [a, b] = BASE.commands;
    const variantes: Partial<ReuseKeyInput>[] = [
      { commands: [b!, a!] },
      { commands: [a!, b!, a!] },
      { commands: [{ ...a!, propositionId: "p1", description: "x", timeoutMs: 5 } as never, b!] },
    ];
    for (const variante of variantes) expect(con(variante)).toBe(base);
    // Los valores por omisión equivalen a escribirlos.
    expect(
      con({ commands: [a!, { command: "npx", args: ["tsc", "--build"], cwd: ".", expectExitCode: 0 }] }),
    ).toBe(base);
  });

  it("C2: otro árbol de código, otra huella", () => {
    expect(con({ tree: "sha256:arbol2" })).not.toBe(hashReuseKey(BASE));
  });

  it("C3: otro argumento, directorio o código de salida, otra huella", () => {
    const [a, b] = BASE.commands;
    const base = hashReuseKey(BASE);
    for (const cambio of [
      { args: ["vitest", "run", "b"] },
      { cwd: "packages" },
      { expectExitCode: 1 },
    ]) {
      expect(con({ commands: [{ ...a!, ...cambio }, b!] })).not.toBe(base);
    }
  });

  it("C4: otra preparación del ambiente, otra huella", () => {
    const base = hashReuseKey(BASE);
    expect(con({ setup: ["npm ci"] })).not.toBe(base);
    expect(con({ setup: ["npm run build", "npm ci"] })).not.toBe(base);
  });
});

describe("R-QAG-003: el recibo guarda la huella y su origen", () => {
  it("C5: guarda reuseKey y reusedFrom tal como entraron", () => {
    const r = recibo({ reuseKey: ORIGEN.reuseKey, reusedFrom: ORIGEN });
    expect(r.reuseKey).toBe(ORIGEN.reuseKey);
    expect(r.reusedFrom).toEqual(ORIGEN);
  });

  it("C6: sin los campos, el JSON no trae las claves", () => {
    const json = JSON.parse(JSON.stringify(recibo())) as Record<string, unknown>;
    expect("reuseKey" in json).toBe(false);
    expect("reusedFrom" in json).toBe(false);
  });
});

describe("R-QAG-003: qué recibo se puede reutilizar", () => {
  let lab: string;
  beforeEach(() => {
    lab = mkdtempSync(join(tmpdir(), "valmen-reuso-"));
  });
  afterEach(() => {
    rmSync(lab, { recursive: true, force: true });
  });

  it("C7: qa-mechanical en approve con reuseKey es reutilizable", () => {
    expect(esReutilizable(recibo({ reuseKey: ORIGEN.reuseKey }))).toBe(true);
  });

  it("C8: review, block, noAplica, decisión humana u otra compuerta no lo son", () => {
    const base = { reuseKey: ORIGEN.reuseKey };
    const humano = {
      actor: "PO",
      decision: "approve",
      reason: "ok",
      channel: "cli",
      decidedAt: "2026-11-09T10:00:00.000Z",
    };
    const casos: GateReceipt[] = [
      { ...recibo(base), outcome: "review" },
      { ...recibo(base), outcome: "block" },
      { ...recibo(base), noAplica: "no aplica" },
      { ...recibo(base), humanDecision: humano } as GateReceipt,
      { ...recibo(base), gate: "plan" },
      recibo({ reuseKey: "" }),
    ];
    for (const caso of casos) expect(esReutilizable(caso)).toBe(false);
  });

  it("C9: un recibo viejo sin reuseKey, leído del disco, no es reutilizable", () => {
    const viejo = { ...recibo(), id: "GR-20260929-qa-mechanical" };
    mkdirSync(join(lab, ".valmen", "receipts"), { recursive: true });
    writeFileSync(
      join(lab, ".valmen", "receipts", `${TICKET}.jsonl`),
      `${JSON.stringify(viejo)}\n`,
      "utf8",
    );
    const leidos = readReceipts({ root: lab, ticketsDir: "tickets" }, TICKET);
    expect(leidos).toHaveLength(1);
    expect(leidos[0]?.outcome).toBe("approve");
    expect(esReutilizable(leidos[0]!)).toBe(false);
  });
});

describe("R-QAG-003: la frase del recibo reutilizado", () => {
  it("C10: la línea dice de qué recibo y qué árbol se reutilizó", () => {
    const linea = summarizeReceipt(recibo({ reusedFrom: ORIGEN }));
    expect(linea).toContain(`reutilizado de ${ORIGEN.receiptId}, árbol ${ORIGEN.treeHash.slice(0, 23)}`);
  });

  it("C11: sin reusedFrom la línea no menciona reutilización", () => {
    expect(summarizeReceipt(recibo())).not.toContain("reutilizado");
  });
});
