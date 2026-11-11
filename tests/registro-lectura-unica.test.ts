/**
 * Leer el registro para un informe lee cada `ticket.md` una sola vez.
 *
 * `documentsForReport` y `allDocuments` validaban `related_ticket` con
 * `findTicketSilently`, que volvía a listar y leer **todo** el registro por cada
 * referencia. En SaiOpenCloud (531 tickets, 18 con `related_ticket`) eso costaba
 * ~1,7 s de los 2,2 s de `documentsForReport`, y lo pagaban `/api/portafolio` y
 * el informe de uso. La validación es la misma —un `related_ticket` que no existe
 * sigue fallando—; solo cambia que el conjunto de identificadores se arma una vez.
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
  allDocuments,
  choosePaths,
  documentsForReport,
  listTickets,
  readTicket,
} from "@valmen/engine";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-lectura-unica-"));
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

describe("leer el registro para un informe", () => {
  it("documentsForReport lee cada ticket una vez aunque haya related_ticket", () => {
    const paths = choosePaths(lab);
    let total = 0;
    const lecturas = lecturasDeTickets(() => {
      total = documentsForReport(paths).length;
    });
    expect(total).toBeGreaterThan(50);
    expect(lecturas).toBe(total);
  });

  it("allDocuments lee cada ticket una vez", () => {
    const paths = choosePaths(lab);
    let total = 0;
    const lecturas = lecturasDeTickets(() => {
      total = allDocuments(paths).length;
    });
    expect(lecturas).toBe(total);
  });

  it("listTickets lee cada ticket una vez", () => {
    const paths = choosePaths(lab);
    let total = 0;
    const lecturas = lecturasDeTickets(() => {
      total = listTickets(paths).length;
    });
    expect(total).toBeGreaterThan(50);
    expect(lecturas).toBe(total);
  });

  it("readTicket lee solo el ticket pedido", () => {
    const paths = choosePaths(lab);
    const lecturas = lecturasDeTickets(() => {
      expect(readTicket(paths, "SYNC-OFFLINESYNC-REGRESIONES-20260901")?.id).toBe(
        "SYNC-OFFLINESYNC-REGRESIONES-20260901",
      );
    });
    expect(lecturas).toBe(1);
  });

  it("un related_ticket que no existe sigue sin validar", () => {
    const paths = choosePaths(lab);
    const [primero] = documentsForReport(paths).filter((r) => r.document !== null);
    const ruta = primero!.ticket.absolutePath;
    const texto = readFileSync(ruta, "utf8").replace(
      /^related_ticket: .*$/m,
      "related_ticket: FEATURE-NO-EXISTE-20260101",
    );
    writeFileSync(ruta, texto);
    const roto = documentsForReport(paths).find((r) => r.ticket.id === primero!.ticket.id);
    expect(roto?.invalid).toContain(
      "related_ticket debe referenciar un ticket canónico existente",
    );
    expect(() => allDocuments(paths)).toThrow(/related_ticket/);
  });
});
