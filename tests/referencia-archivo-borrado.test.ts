/**
 * La referencia de árbol cuando un ajuste borra un archivo que una evidencia anterior declaró.
 *
 * El caso que la motivó: en SaiOpenCloud, IMPROVEMENT-SUPERADMIN-UNIDADES-INVENTARIO-CASILLA-20261110
 * tenía una evidencia (EVIDENCE-002) con `affected_files` que el ajuste de POINT-001 borró a
 * propósito —un `.spec.ts` entre ellos—. Desde ese momento `add-evidence --reference worktree`
 * y `qa-start --build-reference worktree` abortaban con «La ruta canónica solicitada no existe»,
 * y `qa-start --build-reference commit:<sha>` con «El árbol del commit no coincide», porque git
 * no encontraba la ruta en el commit. La única salida fue abrir el ciclo con el hash viejo, que
 * no nombra el árbol que se probó.
 *
 * Lo que se protege acá:
 *
 * 1. **Un archivo borrado es un estado del árbol, no un error.** Si git lo conoce en el
 *    historial, entra al hash con un marcador de ausencia y la referencia se calcula.
 * 2. **El borrado pesa en el hash.** El árbol sin el archivo no da el mismo hash que el árbol
 *    con él, ni que el árbol con el archivo vacío.
 * 3. **El disco y el commit dicen lo mismo.** El borrado sin commitear, el commiteado y el
 *    árbol del commit del ajuste producen el mismo hash, y `commit:` compara contra la última
 *    evidencia de árbol —la del ajuste—, no contra la primera.
 * 4. **Una ruta que git nunca conoció sigue fallando.** El marcador es para lo que se borró,
 *    no para un error de tipeo en `--files`.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseArgs, runAppend } from "../packages/cli/src/main.js";
import { parseTicket } from "../packages/core/src/index.js";
import { calculateWorktreeReference } from "../packages/engine/src/references.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "BUGFIX-QA-REFERENCIA-ARCHIVO-BORRADO-20261110";
const QUEDA = "src/unidades.ts";
const BORRADO = "src/unidades-formato.spec.ts";

let lab: string;

const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: lab, encoding: "utf8" });

const ticketPath = (): string => join(lab, "tickets", "2026", ID, "ticket.md");
const documento = () => parseTicket(readFileSync(ticketPath(), "utf8"));

/** Lee los argumentos como el CLI y corre el comando de anexo. */
function correr(
  comando: "add-evidence" | "qa-start",
  argumentos: readonly string[],
): { exitCode: number; stderr: string } {
  const opciones = parseArgs([comando, ...argumentos]);
  return runAppend(comando, { root: lab, ticketsDir: "tickets" }, opciones.flags);
}

const anexarEvidencia = (archivos: readonly string[]) =>
  correr("add-evidence", [
    "--id",
    ID,
    "--kind",
    "automated-test",
    "--description",
    "suite del ticket",
    "--reference",
    "worktree",
    "--files",
    archivos.join(","),
  ]);

const iniciarQa = (referencia: string) =>
  correr("qa-start", ["--id", ID, "--environment", "dev", "--build-reference", referencia]);

const referencias = (): string[] =>
  (documento().blocks.Evidencia ?? []).map((e) => String(e.reference));

const buildReferences = (): string[] =>
  (documento().blocks.QA ?? []).map((ciclo) => String(ciclo.build_reference));

/** El encuadre del contrato para un archivo presente: largo de ruta, ruta, largo, bytes. */
function encuadrePresente(
  hash: ReturnType<typeof createHash>,
  ruta: string,
  contenido: string,
) {
  const r = Buffer.from(ruta, "utf8");
  const b = Buffer.from(contenido, "utf8");
  const largoRuta = Buffer.alloc(8);
  largoRuta.writeBigUInt64BE(BigInt(r.length));
  const largo = Buffer.alloc(8);
  largo.writeBigUInt64BE(BigInt(b.length));
  hash.update(largoRuta);
  hash.update(r);
  hash.update(largo);
  hash.update(b);
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-referencia-borrado-"));
  git("init", "-q");
  git("config", "user.email", "lab@valmen");
  git("config", "user.name", "Lab");
  mkdirSync(join(lab, "src"), { recursive: true });
  // La primera entrega: el archivo que queda y el que el ajuste va a borrar.
  writeFileSync(join(lab, QUEDA), "export const unidades = 1;\n", "utf8");
  writeFileSync(join(lab, BORRADO), "it('formatea', () => {});\n", "utf8");
  git("add", "src");
  git("commit", "-q", "-m", "primera entrega");
  writeFixtureTicket(lab, {
    id: ID,
    module: "QA",
    workflowStatus: "in_qa",
  });
  // Un ticket en in_qa necesita el resultado del PO en Pruebas para ser válido; el asunto acá es
  // la referencia, no la máquina de estados (la misma vía que qa-commit-referencia.test.ts).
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

/** La primera evidencia declara los dos archivos; después el ajuste borra uno y se commitea. */
function entregaYAjuste(): { primera: string; ajuste: string } {
  const r = anexarEvidencia([QUEDA, BORRADO]);
  expect(r.exitCode, r.stderr).toBe(0);
  const primera = git("rev-parse", "HEAD").trim();
  writeFileSync(join(lab, QUEDA), "export const unidades = 2;\n", "utf8");
  git("rm", "-q", BORRADO);
  git("add", QUEDA);
  git("commit", "-q", "-m", "ajuste de POINT-001");
  return { primera, ajuste: git("rev-parse", "HEAD").trim() };
}

describe("referencia worktree con un archivo declarado que el ajuste borró", () => {
  it("add-evidence --reference worktree calcula el árbol del ajuste en vez de abortar", () => {
    entregaYAjuste();

    const r = anexarEvidencia([QUEDA]);

    expect(r.stderr).not.toMatch(/ruta canónica solicitada no existe/);
    expect(r.exitCode, r.stderr).toBe(0);
    const [anterior, delAjuste] = referencias();
    expect(delAjuste).toMatch(/^worktree:sha256:[0-9a-f]{64}$/);
    expect(delAjuste).not.toBe(anterior);
  });

  it("qa-start --build-reference worktree abre el ciclo con el árbol del ajuste", () => {
    entregaYAjuste();
    expect(anexarEvidencia([QUEDA]).exitCode).toBe(0);

    const r = iniciarQa("worktree");

    expect(r.exitCode, r.stderr).toBe(0);
    expect(buildReferences()).toEqual([referencias()[1]]);
  });

  it("qa-start --build-reference commit:<ajuste> compara contra la evidencia del ajuste", () => {
    const { ajuste } = entregaYAjuste();
    expect(anexarEvidencia([QUEDA]).exitCode).toBe(0);

    const r = iniciarQa(`commit:${ajuste}`);

    expect(r.stderr).not.toMatch(/no coincide con la evidencia/);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(buildReferences()).toEqual([`commit:${ajuste}`]);
  });

  it("qa-start --build-reference commit:<primera entrega> se rechaza: no es el árbol probado al final", () => {
    const { primera } = entregaYAjuste();
    expect(anexarEvidencia([QUEDA]).exitCode).toBe(0);

    const r = iniciarQa(`commit:${primera}`);

    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toMatch(/no coincide con la evidencia/);
    expect(documento().blocks.QA ?? []).toHaveLength(0);
  });

  it("el borrado sin commitear y el commiteado dan el mismo hash", () => {
    expect(anexarEvidencia([QUEDA, BORRADO]).exitCode).toBe(0);
    writeFileSync(join(lab, QUEDA), "export const unidades = 2;\n", "utf8");
    rmSync(join(lab, BORRADO));
    const sinCommitear = calculateWorktreeReference(documento(), ticketPath(), lab);

    git("rm", "-q", BORRADO);
    git("add", QUEDA);
    git("commit", "-q", "-m", "ajuste de POINT-001");
    const commiteado = calculateWorktreeReference(documento(), ticketPath(), lab);

    expect(commiteado).toBe(sinCommitear);
  });

  it("el árbol sin el archivo no da el mismo hash que con el archivo vacío", () => {
    expect(anexarEvidencia([QUEDA, BORRADO]).exitCode).toBe(0);
    rmSync(join(lab, BORRADO));
    const ausente = calculateWorktreeReference(documento(), ticketPath(), lab);

    writeFileSync(join(lab, BORRADO), "", "utf8");
    const vacio = calculateWorktreeReference(documento(), ticketPath(), lab);

    expect(ausente).not.toBe(vacio);
  });

  it("una ruta que git nunca conoció sigue fallando y no escribe la evidencia", () => {
    const r = anexarEvidencia([QUEDA, "src/no-existe.ts"]);

    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toMatch(/no existe/);
    expect(documento().blocks.Evidencia ?? []).toHaveLength(0);
  });

  it("con todos los archivos presentes el hash es el de siempre", () => {
    expect(anexarEvidencia([QUEDA, BORRADO]).exitCode).toBe(0);

    const hash = createHash("sha256");
    // Rutas ordenadas: `src/unidades-formato.spec.ts` va antes que `src/unidades.ts`.
    encuadrePresente(hash, BORRADO, "it('formatea', () => {});\n");
    encuadrePresente(hash, QUEDA, "export const unidades = 1;\n");

    expect(referencias()).toEqual([`worktree:sha256:${hash.digest("hex")}`]);
  });
});
