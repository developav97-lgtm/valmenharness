/**
 * FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129: `journey worktree integrate` retira por defecto
 * el worktree, la rama y el cupo; `--conservar` lo deja; una sesión viva lo conserva.
 * Todo sobre un repositorio git temporal (`crearLaboratorio`).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

import { afterEach, describe, expect, it } from "vitest";

import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import { type EjecutorDeGit, defaultPaths } from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => lab?.limpiar());

const CARPETA = ".claude/worktrees/ticket-uno";
const RAMA = "valmen/ticket-uno";
const PID_AJENO = 424242;

function preparar() {
  lab = crearLaboratorio();
  const paths = defaultPaths(lab.root);
  const base = { home: lab.home, proceso: procesoSimulado().ejecutor };
  expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_A }, base).exitCode).toBe(
    0,
  );
  const wt = join(lab.root, CARPETA);
  writeFileSync(join(wt, "a.txt"), "a\n");
  lab.gitEn(wt, "add", "-A");
  lab.gitEn(wt, "commit", "-q", "-m", "rama");
  return { paths, base, wt, lab };
}

const capacidad = (home: string): string =>
  readFileSync(join(home, ".valmen", "machine-capacity.json"), "utf8");

/** Hace que la reserva del worktree guarde el pid de otro proceso, como si otra sesión la sostuviera. */
function reservaDeOtroProceso(home: string): void {
  const ruta = join(home, ".valmen", "machine-capacity.json");
  const datos = JSON.parse(readFileSync(ruta, "utf8")) as {
    reservations: { pid?: number }[];
  };
  for (const r of datos.reservations) r.pid = PID_AJENO;
  writeFileSync(ruta, JSON.stringify(datos));
}

describe("integrate retira por defecto", () => {
  it("C1: sin opciones quita el worktree tras integrar", () => {
    const { paths, base, wt, lab: l } = preparar();
    const r = journeyWorktreeCommand(paths, ["integrate"], { id: TICKET_A }, base);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("integrada en main");
    expect(r.stdout).toContain(`Worktree quitado: ${CARPETA}`);
    expect(existsSync(wt)).toBe(false);
    expect(existsSync(join(l.root, "a.txt"))).toBe(true);
    expect(capacidad(l.home)).not.toContain(TICKET_A);
  });

  it("C2: borra la rama con git branch -d", () => {
    const { paths, base, lab: l } = preparar();
    const llamadas: string[][] = [];
    const git: EjecutorDeGit = (argumentos, cwd) => {
      llamadas.push([...argumentos]);
      const r = spawnSync("git", [...argumentos], { cwd, encoding: "utf8" });
      return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
    };
    const r = journeyWorktreeCommand(paths, ["integrate"], { id: TICKET_A }, { ...base, git });
    expect(r.exitCode).toBe(0);
    expect(l.git("branch", "--list", RAMA)).toBe("");
    expect(llamadas).toContainEqual(["branch", "-d", RAMA]);
  });

  it("C3: --conservar deja el worktree, la rama y el cupo", () => {
    const { paths, base, wt, lab: l } = preparar();
    const r = journeyWorktreeCommand(
      paths,
      ["integrate"],
      { id: TICKET_A, conservar: true },
      base,
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("integrada en main");
    expect(r.stdout).not.toContain("Worktree quitado");
    expect(existsSync(wt)).toBe(true);
    expect(l.git("branch", "--list", RAMA)).toContain(RAMA);
    expect(capacidad(l.home)).toContain(TICKET_A);
  });

  it("C4: --retirar sigue admitido y hace lo mismo que sin opciones", () => {
    const { paths, base, wt } = preparar();
    const r = journeyWorktreeCommand(
      paths,
      ["integrate"],
      { id: TICKET_A, retirar: true },
      base,
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`Worktree quitado: ${CARPETA}`);
    expect(existsSync(wt)).toBe(false);
  });

  it("C5: con una sesión viva en la reserva conserva el worktree y dice «sesión viva»", () => {
    const { paths, base, wt, lab: l } = preparar();
    reservaDeOtroProceso(l.home);
    const r = journeyWorktreeCommand(
      paths,
      ["integrate"],
      { id: TICKET_A },
      { ...base, procesoVivo: (pid) => pid === PID_AJENO },
    );
    // FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223 (R-POD-003, D-002): el retiro no cambia la salida.
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("integrada en main");
    expect(r.stderr).toContain("sesión viva");
    expect(existsSync(wt)).toBe(true);
    expect(l.git("branch", "--list", RAMA)).toContain(RAMA);
    expect(capacidad(l.home)).toContain(TICKET_A);
  });

  it("C6: un retiro fallido sin opciones deja la orden `journey worktree remove --id <ID>`", () => {
    const { paths, base, wt } = preparar();
    const git: EjecutorDeGit = (argumentos, cwd) => {
      if (argumentos[0] === "worktree" && argumentos[1] === "remove")
        return { status: 1, stdout: "", stderr: "simulado: no se pudo quitar" };
      const r = spawnSync("git", [...argumentos], { cwd, encoding: "utf8" });
      return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
    };
    const r = journeyWorktreeCommand(paths, ["integrate"], { id: TICKET_A }, { ...base, git });
    // FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223 (R-POD-003, D-002): el retiro no cambia la salida.
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain("Retiro fallido");
    expect(r.stderr).toContain(`valmen journey worktree remove --id ${TICKET_A}`);
    expect(existsSync(wt)).toBe(true);
  });
});

describe("C19: la skill del catálogo y su copia instalada", () => {
  const leer = (base: string, archivo: string): string =>
    readFileSync(join(process.cwd(), base, "corrida-orquestada", archivo), "utf8");

  it("son idénticas y nombran --conservar y el retiro por defecto", () => {
    for (const archivo of ["SKILL.md", "referencias/relevo-y-retomar.md"]) {
      const catalogo = leer("skills", archivo);
      expect(leer(".valmen/skills", archivo)).toBe(catalogo);
    }
    const skill = leer("skills", "SKILL.md");
    expect(skill).toContain("--conservar");
    expect(skill).toMatch(/retira por defecto/);
    const relevo = leer("skills", "referencias/relevo-y-retomar.md");
    expect(relevo).toContain("--conservar");
    expect(relevo).toMatch(/retira el worktree por defecto/);
    expect(relevo).toContain("valmen journey worktree create --id <ID>");
  });
});
