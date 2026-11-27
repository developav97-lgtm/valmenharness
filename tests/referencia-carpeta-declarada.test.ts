/**
 * La referencia de árbol cuando `affected_files` declara una carpeta.
 *
 * El caso que la motivó: en SaiOpenCloud, FEATURE-PEDIDOS-CELULAR-PANTALLA-20261111 y
 * FEATURE-PEDIDOS-LISTA-PANTALLA-20261111 declararon `FrontEnd/src/app/mod-orders/celular`, una
 * carpeta versionada. El alta la aceptó, pero `qa-start --build-reference worktree` abortaba con
 * «Un archivo funcional declarado no existe o no es regular.», y como los puntos y las evidencias
 * son append-only, el ticket quedaba sin poder abrir QA ni cerrar.
 *
 * Lo que se protege acá:
 *
 * 1. Una carpeta declarada se expande a sus archivos versionados: da el mismo hash que declarar
 *    esos archivos uno por uno, y deduplica con los que ya estaban declarados sueltos.
 * 2. Una carpeta sin archivos versionados falla, al hashear y al declararla.
 * 3. Un ticket que solo declara archivos conserva su hash.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseArgs, runAppend } from "../packages/cli/src/main.js";
import { type ParsedTicket, parseTicket } from "../packages/core/src/index.js";
import { calculateWorktreeReference } from "../packages/engine/src/references.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "BUGFIX-QA-REFERENCIA-CARPETA-20261127";
const CARPETA = "src/celular";
const A = "src/celular/a.component.ts";
const B = "src/celular/sub/b.component.html";
const SUELTO = "src/otro.ts";

let lab: string;

const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: lab, encoding: "utf8" });

const ticketPath = (): string => join(lab, "tickets", "2026", ID, "ticket.md");

/** Un documento con un solo punto que declara `archivos`; el hash solo lee `affected_files`. */
function conArchivos(archivos: readonly string[]): ParsedTicket {
  const documento = parseTicket(readFileSync(ticketPath(), "utf8"));
  return {
    ...documento,
    blocks: {
      ...documento.blocks,
      Puntos: [{ id: "POINT-001", affected_files: [...archivos] }],
    },
  } as ParsedTicket;
}

const hashDe = (archivos: readonly string[]): string =>
  calculateWorktreeReference(conArchivos(archivos), ticketPath(), lab);

/** El encuadre del contrato, escrito a mano: largo de ruta, ruta, largo, bytes. */
function hashEsperado(archivos: readonly string[]): string {
  const hash = createHash("sha256");
  for (const ruta of [...archivos].sort()) {
    const r = Buffer.from(ruta, "utf8");
    const b = readFileSync(join(lab, ruta));
    const largoRuta = Buffer.alloc(8);
    largoRuta.writeBigUInt64BE(BigInt(r.length));
    const largo = Buffer.alloc(8);
    largo.writeBigUInt64BE(BigInt(b.length));
    hash.update(largoRuta);
    hash.update(r);
    hash.update(largo);
    hash.update(b);
  }
  return `worktree:sha256:${hash.digest("hex")}`;
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-referencia-carpeta-"));
  git("init", "-q");
  git("config", "user.email", "lab@valmen");
  git("config", "user.name", "Lab");
  mkdirSync(join(lab, "src", "celular", "sub"), { recursive: true });
  writeFileSync(join(lab, A), "export class A {}\n", "utf8");
  writeFileSync(join(lab, B), "<p>b</p>\n", "utf8");
  writeFileSync(join(lab, SUELTO), "export const otro = 1;\n", "utf8");
  git("add", "src");
  git("commit", "-q", "-m", "entrega");
  // Un archivo sin versionar dentro de la carpeta no entra: el hash es del estado reproducible.
  writeFileSync(join(lab, "src", "celular", "borrador.tmp"), "sin versionar\n", "utf8");
  writeFixtureTicket(lab, { id: ID, module: "QA", workflowStatus: "in_qa" });
  // Un ticket en in_qa necesita el resultado del PO en Pruebas para ser válido.
  writeFileSync(
    ticketPath(),
    readFileSync(ticketPath(), "utf8").replace(
      "## Pruebas\n\nPendiente de ejecución.",
      "## Pruebas\n\n- Resultado del PO: Aprueba el QA en dev.",
    ),
    "utf8",
  );
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("referencia worktree con una carpeta declarada", () => {
  it("una carpeta da el mismo hash que declarar sus archivos versionados uno por uno", () => {
    expect(hashDe([CARPETA])).toBe(hashDe([A, B]));
    expect(hashDe([CARPETA])).toBe(hashEsperado([A, B]));
  });

  it("la carpeta se deduplica con los archivos declarados sueltos", () => {
    expect(hashDe([A, CARPETA, SUELTO])).toBe(hashEsperado([A, B, SUELTO]));
  });

  it("una carpeta sin archivos versionados falla con un mensaje claro", () => {
    mkdirSync(join(lab, "src", "vacia"));
    writeFileSync(join(lab, "src", "vacia", "nuevo.ts"), "sin versionar\n", "utf8");
    expect(() => hashDe(["src/vacia"])).toThrow(
      /carpeta declarada .* no tiene archivos versionados: src\/vacia/,
    );
  });

  it("una carpeta vacía falla", () => {
    mkdirSync(join(lab, "src", "nada"));
    expect(() => hashDe(["src/nada"])).toThrow(/no tiene archivos versionados/);
  });

  it("un ticket que solo declara archivos conserva su hash", () => {
    expect(hashDe([SUELTO, A])).toBe(hashEsperado([A, SUELTO]));
  });

  it("add-point rechaza al declararla una carpeta sin archivos versionados y acepta una versionada", () => {
    mkdirSync(join(lab, "src", "nada"));
    const agregar = (archivos: string) =>
      runAppend(
        "add-point",
        { root: lab, ticketsDir: "tickets" },
        parseArgs([
          "add-point",
          "--id",
          ID,
          "--title",
          "Pantalla del celular",
          "--severity",
          "normal",
          "--actual",
          "falla",
          "--expected",
          "funciona",
          "--files",
          archivos,
        ]).flags,
      );

    const rechazo = agregar("src/nada");
    expect(rechazo.exitCode).not.toBe(0);
    expect(rechazo.stderr).toMatch(/no tiene archivos versionados/);

    const r = agregar(CARPETA);
    expect(r.exitCode, r.stderr).toBe(0);
    const puntos = parseTicket(readFileSync(ticketPath(), "utf8")).blocks.Puntos ?? [];
    expect(puntos.map((p) => p.affected_files)).toEqual([[CARPETA]]);
  });
});
