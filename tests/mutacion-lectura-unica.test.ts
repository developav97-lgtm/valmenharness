/**
 * Una mutación lee cada `ticket.md` del registro una sola vez (R-MUT-001) y sigue
 * rechazando lo que rechazaba (R-MUT-002).
 *
 * `finalizeMutation` validaba el registro entero, volvía a listarlo y leerlo por cada
 * `related_ticket` (`findTicketSilently`) y lo releía otra vez para el índice. En
 * SaiOpenCloud (1.030 tickets) una escritura costaba 4 s contra 0,2 s de una lectura,
 * y el cierre de un ticket son unas once escrituras.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs")>();
  return { ...real, readFileSync: vi.fn(real.readFileSync) };
});

import {
  appendEvent,
  choosePaths,
  findAllTickets,
  indexPath,
  refreshIndex,
} from "@valmen/engine";

let lab: string;

const CON_REFERENCIA = (): string => {
  const paths = choosePaths(lab);
  const ticket = findAllTickets(paths).find((t) =>
    /^related_ticket: [A-Z]/m.test(t.text),
  );
  if (ticket === undefined) throw new Error("el fixture no tiene related_ticket");
  return ticket.id;
};

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-mutacion-unica-"));
  cpSync(
    join(import.meta.dirname, "fixtures", "saicloud", "tickets"),
    join(lab, "tickets"),
    { recursive: true },
  );
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

/** Cuántas veces se leyó algún `ticket.md` mientras corría `f`. */
function lecturasDeTickets(f: () => unknown): number {
  const espia = vi.mocked(fs.readFileSync);
  espia.mockClear();
  f();
  return espia.mock.calls.filter(([ruta]) => String(ruta).endsWith("ticket.md")).length;
}

describe("una mutación del registro", () => {
  it("lee cada ticket una vez aunque haya related_ticket", () => {
    const paths = choosePaths(lab);
    const total = findAllTickets(paths).length;
    const id = CON_REFERENCIA();
    const lecturas = lecturasDeTickets(() => appendEvent(paths, id, "note", "medición"));
    expect(total).toBeGreaterThan(50);
    // El registro una vez, más la lectura del propio ticket al localizarlo.
    expect(lecturas).toBeLessThanOrEqual(total + 1);
  });

  it("deja el evento escrito y el mismo índice que refreshIndex", () => {
    const paths = choosePaths(lab);
    const id = CON_REFERENCIA();
    appendEvent(paths, id, "note", "medición");
    const texto = readFileSync(join(lab, "tickets", id.slice(-8, -4), id, "ticket.md"), "utf8");
    expect(texto).toContain('"details": "medición"');
    const trasMutar = readFileSync(indexPath(paths), "utf8");
    refreshIndex(paths);
    expect(readFileSync(indexPath(paths), "utf8")).toBe(trasMutar);
  });

  it("rechaza un related_ticket inexistente sin escribir nada", () => {
    const paths = choosePaths(lab);
    const id = CON_REFERENCIA();
    const ruta = join(lab, "tickets", id.slice(-8, -4), id, "ticket.md");
    const roto = readFileSync(ruta, "utf8").replace(
      /^related_ticket: .*$/m,
      "related_ticket: BUGFIX-NADIE-NO-EXISTE-20260101",
    );
    writeFileSync(ruta, roto);
    expect(() => appendEvent(paths, id, "note", "medición")).toThrow(/related_ticket/);
    expect(readFileSync(ruta, "utf8")).toBe(roto);
  });

  it("rechaza la mutación si un ticket hermano no valida, sin escribir nada", () => {
    const paths = choosePaths(lab);
    const id = CON_REFERENCIA();
    const hermano = findAllTickets(paths).find((t) => t.id !== id);
    if (hermano === undefined) throw new Error("fixture sin hermanos");
    writeFileSync(
      hermano.absolutePath,
      hermano.text.replace(/^workflow_status: .*$/m, "workflow_status: completed"),
    );
    const ruta = join(lab, "tickets", id.slice(-8, -4), id, "ticket.md");
    const antes = readFileSync(ruta, "utf8");
    expect(() => appendEvent(paths, id, "note", "medición")).toThrow();
    expect(readFileSync(ruta, "utf8")).toBe(antes);
  });
});
