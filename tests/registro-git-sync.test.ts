/**
 * `valmen sync` deja el registro listo para git: `index.md` ignorado y fuera del
 * índice, y `merge=union` en los JSONL append-only sin cursor (R-REG-003, R-REG-004).
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { adoptProject, buildIndex, syncProject } from "../packages/cli/src/commands.js";
import { defaultPaths } from "../packages/engine/src/index.js";

const NOMBRE = "proyecto-de-prueba";
const INDICE = "tickets/index.md";

let lab: string;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-registro-git-"));
  delete process.env["HERMES_HOME"];
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

function git(...args: string[]): string {
  return execFileSync("git", ["-C", lab, ...args], { encoding: "utf8" });
}

function escribir(relativa: string, contenido: string): void {
  const destino = join(lab, relativa);
  mkdirSync(join(destino, "..").toString(), { recursive: true });
  writeFileSync(destino, contenido, "utf8");
}

function leer(relativa: string): string {
  return existsSync(join(lab, relativa)) ? readFileSync(join(lab, relativa), "utf8") : "";
}

/** Repo git con el proyecto adoptado, un índice rastreado y dos JSONL. */
function repoConRegistro(): void {
  git("init", "-q");
  git("config", "user.email", "t@t.t");
  git("config", "user.name", "t");
  adoptProject(lab, NOMBRE, {});
  escribir(INDICE, "# Índice\n");
  escribir(".valmen/qa/authorizations.jsonl", '{"id":"A1"}\n');
  escribir(".valmen/journeys/events.jsonl", '{"cursor":1,"tipo":"x"}\n');
  git("add", "-f", INDICE);
  git("-c", "commit.gpgsign=false", "commit", "-q", "-m", "base", "--allow-empty");
}

describe("registro y git en sync", () => {
  it("ignora el índice", () => {
    repoConRegistro();
    syncProject(lab, NOMBRE, false);
    expect(leer(".gitignore").split("\n")).toContain(INDICE);
  });

  it("saca el índice de git", () => {
    repoConRegistro();
    expect(git("ls-files", INDICE).trim()).toBe(INDICE);
    syncProject(lab, NOMBRE, false);
    expect(git("ls-files", INDICE).trim()).toBe("");
    expect(existsSync(join(lab, INDICE))).toBe(true);
  });

  it("agrega merge=union", () => {
    repoConRegistro();
    syncProject(lab, NOMBRE, false);
    expect(leer(".gitattributes")).toContain(".valmen/qa/authorizations.jsonl merge=union");
  });

  it("no agrega los que llevan cursor", () => {
    repoConRegistro();
    syncProject(lab, NOMBRE, false);
    expect(leer(".gitattributes")).not.toContain("journeys/events.jsonl");
  });

  it("es idempotente", () => {
    repoConRegistro();
    syncProject(lab, NOMBRE, false);
    const ignore = leer(".gitignore");
    const attrs = leer(".gitattributes");
    syncProject(lab, NOMBRE, false);
    expect(leer(".gitignore")).toBe(ignore);
    expect(leer(".gitattributes")).toBe(attrs);
  });

  it("check no escribe", () => {
    repoConRegistro();
    syncProject(lab, NOMBRE, true);
    expect(leer(".gitignore")).not.toContain(INDICE);
    expect(leer(".gitattributes")).not.toContain("merge=union");
    expect(git("ls-files", INDICE).trim()).toBe(INDICE);
  });

  it("fuera de git no avisa y no falla", () => {
    adoptProject(lab, NOMBRE, {});
    escribir(INDICE, "# Índice\n");
    const resultado = syncProject(lab, NOMBRE, false);
    expect(resultado.exitCode).toBe(0);
    expect(resultado.stdout).not.toContain("Aviso");
    expect(leer(".gitignore")).toContain(INDICE);
  });

  it("index check", () => {
    adoptProject(lab, NOMBRE, {});
    mkdirSync(join(lab, "tickets"), { recursive: true });
    const paths = defaultPaths(lab);
    const sinIndice = buildIndex(paths, true);
    expect(sinIndice.exitCode).not.toBe(0);
    expect(`${sinIndice.stderr}${sinIndice.stdout}`).toContain("valmen index");
    buildIndex(paths, false);
    expect(buildIndex(paths, true).exitCode).toBe(0);
  });
});
