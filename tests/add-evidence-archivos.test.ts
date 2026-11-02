/**
 * `valmen add-evidence --files`: la evidencia de un ticket sin puntos declara sus archivos.
 *
 * Desde que el cierre delegado dejó de inventar un punto (R-CIE-003), un ticket sin puntos no
 * tenía de dónde sacar los archivos para la referencia `worktree`, y la QA manual de un SECURITY
 * —que ni `close` ni `delegation close` cubren— no podía abrir su ciclo. El motor ya acepta
 * `affectedFiles` en la evidencia; el CLI no lo exponía.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseArgs, runAppend } from "../packages/cli/src/main.js";
import { parseTicket } from "../packages/core/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "SECURITY-CLI-EVIDENCIA-ARCHIVOS-20261101";

let lab: string;

function git(...args: string[]): void {
  execFileSync("git", args, { cwd: lab, encoding: "utf8" });
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-evidencia-archivos-"));
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  mkdirSync(join(lab, "src"), { recursive: true });
  writeFileSync(join(lab, "src", "a.ts"), "export const a = 1;\n", "utf8");
  git("add", "src/a.ts");
  git("commit", "-q", "-m", "implementación");
  writeFixtureTicket(lab, {
    id: ID,
    module: "CLI",
    type: "SECURITY",
    workflowStatus: "in_progress",
  });
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

/** Lee los argumentos como el CLI (rechaza banderas desconocidas) y corre el comando de anexo. */
function anexar(argumentos: readonly string[]): { exitCode: number; stderr: string } {
  const opciones = parseArgs(["add-evidence", ...argumentos]);
  return runAppend("add-evidence", { root: lab, ticketsDir: "tickets" }, opciones.flags);
}

const evidencias = (): readonly Record<string, unknown>[] =>
  parseTicket(readFileSync(join(lab, "tickets", "2026", ID, "ticket.md"), "utf8")).blocks
    .Evidencia as readonly Record<string, unknown>[];

describe("add-evidence --files", () => {
  it("guarda affected_files y calcula la referencia worktree con esos archivos", () => {
    const r = anexar([
      "--id",
      ID,
      "--kind",
      "manual-test",
      "--description",
      "QA manual del SECURITY",
      "--reference",
      "worktree",
      "--files",
      "src/a.ts",
    ]);
    expect(r.exitCode, r.stderr).toBe(0);
    const [evidencia] = evidencias();
    expect(evidencia).toMatchObject({ point_id: null, affected_files: ["src/a.ts"] });
    expect(String(evidencia?.reference)).toMatch(/^worktree:sha256:[0-9a-f]{64}$/);
  });

  it("sin --files la evidencia queda como hoy, sin affected_files", () => {
    const r = anexar(["--id", ID, "--kind", "build", "--description", "compilación"]);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(evidencias()[0]).not.toHaveProperty("affected_files");
  });
});
