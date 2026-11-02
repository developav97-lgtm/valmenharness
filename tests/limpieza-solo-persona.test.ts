/**
 * SECURITY-CLI-CLEANUP-CONFIRM-SOLO-PERSONA-20261101: `valmen cleanup --confirm` es de una persona.
 * En una sesión de agente (`CLAUDECODE` o `VALMEN_UNATTENDED` en el entorno) se niega con el código de
 * invariante, sin quitar nada y sin escribir recibo; la vista previa sigue disponible.
 *
 * Toda prueba corre sobre un repositorio git de verdad creado por `crearLaboratorio` en una carpeta
 * temporal: jamás se toca este repositorio ni sus worktrees.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { cleanupCommand } from "../packages/cli/src/limpieza.js";
import { run } from "../packages/cli/src/main.js";
import { defaultPaths } from "../packages/engine/src/index.js";
import { type Laboratorio, crearLaboratorio } from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  vi.unstubAllEnvs();
});

const AHORA = new Date("2026-11-01T12:00:00Z");

/** Un worktree integrado (desacoplado en main) y su carpeta. */
function conWorktreeIntegrado(): { l: Laboratorio; carpeta: string } {
  lab = crearLaboratorio();
  const carpeta = join(lab.root, ".claude", "worktrees", "listo");
  lab.git("worktree", "add", "--detach", carpeta, "main");
  return { l: lab, carpeta };
}

function limpiar(
  l: Laboratorio,
  flags: Record<string, string | true>,
  env: Record<string, string>,
) {
  return cleanupCommand(defaultPaths(l.root), flags, { home: l.home, ahora: AHORA, env });
}

describe("la negativa: --confirm en una sesión de agente (C1-C5)", () => {
  it.each([["CLAUDECODE"], ["VALMEN_UNATTENDED"]])(
    "%s=1: sale con 3, deja el worktree, no crea el respaldo y dice que lo confirma la persona",
    (variable) => {
      const { l, carpeta } = conWorktreeIntegrado();
      const r = limpiar(l, { confirm: true }, { [variable]: "1" });
      expect(r.exitCode).toBe(3);
      expect(r.stderr).toContain("La limpieza la confirma la persona");
      expect(r.stderr).toContain(variable);
      expect(existsSync(carpeta)).toBe(true);
      expect(existsSync(join(l.root, ".valmen", "backups", "cleanup"))).toBe(false);
    },
  );

  it("por el despacho de la CLI, con CLAUDECODE=1 en el proceso, sale con 3 y deja el worktree (C8)", async () => {
    const { l, carpeta } = conWorktreeIntegrado();
    vi.stubEnv("CLAUDECODE", "1");
    vi.stubEnv("VALMEN_UNATTENDED", "");
    expect(await run(["cleanup", "--confirm", "--root", l.root])).toBe(3);
    expect(existsSync(carpeta)).toBe(true);
  });
});

describe("lo que no cambia (C6, C7)", () => {
  it("con CLAUDECODE=1 la vista previa sale con 0 y lista el worktree como «se quitaría» (C6)", () => {
    const { l, carpeta } = conWorktreeIntegrado();
    const r = limpiar(l, {}, { CLAUDECODE: "1" });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/\.claude\/worktrees\/listo: se quitaría/);
    expect(existsSync(carpeta)).toBe(true);
  });

  it("sin variables de agente, --confirm quita el worktree integrado (C7)", () => {
    const { l, carpeta } = conWorktreeIntegrado();
    const r = limpiar(l, { confirm: true }, {});
    expect(r.exitCode).toBe(0);
    expect(existsSync(carpeta)).toBe(false);
  });
});
