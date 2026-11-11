/**
 * Leer el registro para una vista parsea cada `ticket.md` una vez por versión.
 *
 * `/api/inicio`, `/api/features` y `/api/portafolio` reparseaban los 531 tickets de
 * SaiOpenCloud en cada petición (`parseTicket`, `parseStrictJson` y
 * `hasDuplicateKeys` dominaban el perfil). `listTickets` y `documentsForReport` son
 * de solo lectura: un texto que no cambió da el mismo documento, así que se guarda
 * por ruta y se compara el texto entero —no la fecha—.
 *
 * Lo que tiene que seguir igual: un ticket editado se reparsea, y un `related_ticket`
 * que deja de existir vuelve a invalidar al que lo nombra aunque su texto no cambie.
 * Lo guardado se congela para que ningún consumidor lo mute para los demás.
 */
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@valmen/core", async (importOriginal) => {
  const real = await importOriginal<typeof import("@valmen/core")>();
  return { ...real, parseTicket: vi.fn(real.parseTicket) };
});

import * as core from "@valmen/core";
import { choosePaths, documentsForReport, listTickets } from "@valmen/engine";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-parseo-memo-"));
  cpSync(
    join(import.meta.dirname, "fixtures", "saicloud", "tickets"),
    join(lab, "tickets"),
    { recursive: true },
  );
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

function parseos(f: () => unknown): number {
  const espia = vi.mocked(core.parseTicket);
  espia.mockClear();
  f();
  return espia.mock.calls.length;
}

/** La ruta del `ticket.md` de un identificador en el laboratorio. */
function rutaDe(id: string): string {
  for (const anio of readdirSync(join(lab, "tickets"))) {
    const ruta = join(lab, "tickets", anio, id, "ticket.md");
    try {
      readFileSync(ruta);
      return ruta;
    } catch {
      // otro año
    }
  }
  throw new Error(`no está ${id}`);
}

describe("documentsForReport no reparsea lo que no cambió", () => {
  it("la segunda lectura no parsea ningún ticket y devuelve los mismos documentos", () => {
    const paths = choosePaths(lab);
    const primera = documentsForReport(paths);
    let segunda: ReturnType<typeof documentsForReport> = [];
    const veces = parseos(() => {
      segunda = documentsForReport(paths);
    });
    expect(primera.length).toBeGreaterThan(50);
    expect(veces).toBe(0);
    expect(segunda.map((r) => r.document)).toEqual(primera.map((r) => r.document));
    expect(segunda.map((r) => r.invalid)).toEqual(primera.map((r) => r.invalid));
  });

  it("lo guardado está congelado", () => {
    const paths = choosePaths(lab);
    documentsForReport(paths);
    const documento = documentsForReport(paths).find((r) => r.document !== null)?.document;
    expect(documento).toBeDefined();
    expect(Object.isFrozen(documento)).toBe(true);
    expect(Object.isFrozen(documento?.fields)).toBe(true);
    expect(Object.isFrozen(documento?.blocks.Eventos)).toBe(true);
  });

  it("un ticket editado se reparsea y trae el cambio", () => {
    const paths = choosePaths(lab);
    const [primero] = documentsForReport(paths).filter((r) => r.document !== null);
    const id = primero?.ticket.id as string;
    const ruta = rutaDe(id);
    const titulo = primero?.document?.fields.title as string;
    writeFileSync(
      ruta,
      readFileSync(ruta, "utf8").replace(`title: ${titulo}`, `title: ${titulo} editado`),
      "utf8",
    );

    let documento: core.ParsedTicket | null | undefined;
    const veces = parseos(() => {
      documento = documentsForReport(paths).find((r) => r.ticket.id === id)?.document;
    });
    expect(veces).toBe(1);
    expect(documento?.fields.title).toBe(`${titulo} editado`);
  });

  it("un related_ticket que deja de existir invalida al que lo nombra", () => {
    const paths = choosePaths(lab);
    const conRelacion = documentsForReport(paths).find(
      (r) =>
        r.document !== null &&
        typeof r.document.fields.related_ticket === "string" &&
        r.document.fields.related_ticket !== "" &&
        r.document.fields.related_ticket !== "null",
    );
    expect(conRelacion).toBeDefined();
    const relacionado = conRelacion?.document?.fields.related_ticket as string;
    rmSync(join(rutaDe(relacionado), ".."), { recursive: true, force: true });

    const despues = documentsForReport(paths).find(
      (r) => r.ticket.id === conRelacion?.ticket.id,
    );
    expect(despues?.document).toBeNull();
    expect(despues?.invalid).toContain("related_ticket");
  });
});

describe("listTickets no reparsea lo que no cambió", () => {
  it("la segunda lista no parsea ningún ticket y da las mismas filas", () => {
    const paths = choosePaths(lab);
    const primera = listTickets(paths);
    let segunda: ReturnType<typeof listTickets> = [];
    const veces = parseos(() => {
      segunda = listTickets(paths);
    });
    expect(primera.length).toBeGreaterThan(50);
    expect(veces).toBe(0);
    expect(segunda).toEqual(primera);
  });

  it("un ticket editado cambia su fila", () => {
    const paths = choosePaths(lab);
    const [fila] = listTickets(paths).filter((f) => f.invalid === null);
    const ruta = rutaDe(fila?.id as string);
    writeFileSync(
      ruta,
      readFileSync(ruta, "utf8").replace(
        `title: ${fila?.title}`,
        `title: ${fila?.title} bis`,
      ),
      "utf8",
    );
    const nueva = listTickets(paths).find((f) => f.id === fila?.id);
    expect(nueva?.title).toBe(`${fila?.title} bis`);
  });
});
