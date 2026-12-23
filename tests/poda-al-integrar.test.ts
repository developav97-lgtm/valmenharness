/**
 * FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223 (R-POD-001…R-POD-005): `journey worktree integrate`
 * informa los bytes liberados, no falla por un retiro fallido y poda los `agent-*` integrados,
 * limpios y sin actividad git en 24 horas. Todo sobre un repositorio git temporal.
 */
import { existsSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

import { afterEach, describe, expect, it } from "vitest";

import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import { type EjecutorDeGit, defaultPaths } from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  TICKET_B,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => lab?.limpiar());

const CARPETA_A = ".claude/worktrees/ticket-uno";
const HORA = 60 * 60 * 1000;

function preparar() {
  lab = crearLaboratorio();
  const paths = defaultPaths(lab.root);
  const base = { home: lab.home, proceso: procesoSimulado().ejecutor };
  expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_A }, base).exitCode).toBe(0);
  const wt = join(lab.root, CARPETA_A);
  writeFileSync(join(wt, "a.txt"), "a\n");
  lab.gitEn(wt, "add", "-A");
  lab.gitEn(wt, "commit", "-q", "-m", "rama");
  return { paths, base, wt, lab };
}

/** Un worktree de subagente como el de `isolation: worktree`, con su gitdir envejecido `horas` atrás. */
function agente(l: Laboratorio, nombre: string, horas: number | null): string {
  const ruta = join(l.root, ".claude", "worktrees", nombre);
  l.git("worktree", "add", "-q", "-b", `agente/${nombre}`, ruta, "main");
  if (horas !== null) envejecer(ruta, horas);
  return ruta;
}

function envejecer(ruta: string, horas: number): void {
  const gitdir = readFileSync(join(ruta, ".git"), "utf8").replace(/^gitdir:\s*/, "").trim();
  const t = new Date(Date.now() - horas * HORA);
  for (const archivo of ["index", join("logs", "HEAD")]) {
    const f = join(gitdir, archivo);
    if (existsSync(f)) utimesSync(f, t, t);
  }
}

const integrar = (
  paths: ReturnType<typeof defaultPaths>,
  base: object,
  flags: Record<string, string | true> = { id: TICKET_A },
) => journeyWorktreeCommand(paths, ["integrate"], flags, base);

describe("integrate informa el espacio y no falla por el retiro", () => {
  it("C2: la salida informa los bytes liberados del worktree del ticket", () => {
    const { paths, base } = preparar();
    const r = integrar(paths, base);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/Worktree quitado: .*ticket-uno.*\d+ bytes liberados/);
  });

  it("C3: un retiro fallido tras integrar sale con 0", () => {
    const { paths, base, wt } = preparar();
    const git: EjecutorDeGit = (argumentos, cwd) => {
      if (argumentos[0] === "worktree" && argumentos[1] === "remove")
        return { status: 1, stdout: "", stderr: "simulado: no se pudo quitar" };
      const r = spawnSync("git", [...argumentos], { cwd, encoding: "utf8" });
      return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
    };
    const r = integrar(paths, { ...base, git });
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain("Retiro fallido");
    expect(r.stderr).toContain(`valmen journey worktree remove --id ${TICKET_A}`);
    expect(existsSync(wt)).toBe(true);
  });

  it("C4: un retiro conservado por sesión viva sale con 0 y avisa «sesión viva»", () => {
    const { paths, base, wt, lab: l } = preparar();
    const ruta = join(l.home, ".valmen", "machine-capacity.json");
    const datos = JSON.parse(readFileSync(ruta, "utf8")) as { reservations: { pid?: number }[] };
    for (const reserva of datos.reservations) reserva.pid = 424242;
    writeFileSync(ruta, JSON.stringify(datos));
    const r = integrar(paths, { ...base, procesoVivo: (pid: number) => pid === 424242 });
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain("sesión viva");
    expect(existsSync(wt)).toBe(true);
  });
});

describe("integrate poda los agent-* inactivos", () => {
  it("C5: un agent-* limpio, integrado y sin actividad en 72 h se quita", () => {
    const { paths, base, lab: l } = preparar();
    const viejo = agente(l, "agent-abc", 72);
    const r = integrar(paths, base);
    expect(r.exitCode).toBe(0);
    expect(existsSync(viejo)).toBe(false);
  });

  it("C6: un agent-* con actividad reciente se conserva con «actividad reciente»", () => {
    const { paths, base, lab: l } = preparar();
    const reciente = agente(l, "agent-def", null);
    const r = integrar(paths, base);
    expect(r.exitCode).toBe(0);
    expect(existsSync(reciente)).toBe(true);
    expect(r.stdout).toMatch(/agent-def: se conserva \(actividad reciente\)/);
  });

  it("C7: un agent-* con cambios sin commitear se conserva", () => {
    const { paths, base, lab: l } = preparar();
    const sucio = agente(l, "agent-sucio", null);
    writeFileSync(join(sucio, "suelto.txt"), "x\n");
    envejecer(sucio, 72);
    const r = integrar(paths, base);
    expect(r.exitCode).toBe(0);
    expect(existsSync(sucio)).toBe(true);
    expect(r.stdout).toMatch(/agent-sucio: se conserva \(árbol sucio\)/);
  });

  it("C8: un agent-* con commits sin integrar se conserva", () => {
    const { paths, base, lab: l } = preparar();
    const propio = agente(l, "agent-propio", null);
    writeFileSync(join(propio, "b.txt"), "b\n");
    l.gitEn(propio, "add", "-A");
    l.gitEn(propio, "commit", "-q", "-m", "sin integrar");
    envejecer(propio, 72);
    const r = integrar(paths, base);
    expect(r.exitCode).toBe(0);
    expect(existsSync(propio)).toBe(true);
    expect(r.stdout).toMatch(/agent-propio: se conserva \(commits sin integrar\)/);
  });

  it("C9: el worktree ticket-<slug> de otro ticket no se quita", () => {
    const { paths, base, lab: l } = preparar();
    expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_B }, base).exitCode).toBe(0);
    const otro = join(l.root, ".claude", "worktrees", "ticket-dos");
    envejecer(otro, 72);
    const r = integrar(paths, base);
    expect(r.exitCode).toBe(0);
    expect(existsSync(otro)).toBe(true);
  });

  it("C10: --conservar no poda ningún agent-*", () => {
    const { paths, base, lab: l } = preparar();
    const viejo = agente(l, "agent-abc", 72);
    const r = integrar(paths, base, { id: TICKET_A, conservar: true });
    expect(r.exitCode).toBe(0);
    expect(existsSync(viejo)).toBe(true);
  });

  it("C11: un fallo de la poda de agent-* deja la salida en 0 con aviso en stderr", () => {
    const { paths, base, lab: l } = preparar();
    const viejo = agente(l, "agent-abc", 72);
    const git: EjecutorDeGit = (argumentos, cwd) => {
      if (argumentos.some((a) => a.includes("agent-abc")) && argumentos[0] === "worktree")
        return { status: 1, stdout: "", stderr: "simulado: poda fallida" };
      const r = spawnSync("git", [...argumentos], { cwd, encoding: "utf8" });
      return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
    };
    const r = integrar(paths, { ...base, git });
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain("agent-abc");
    expect(existsSync(viejo)).toBe(true);
  });

  it("C12: la salida lista cada agent-* quitado con sus bytes y el recibo", () => {
    const { paths, base, lab: l } = preparar();
    agente(l, "agent-abc", 72);
    const r = integrar(paths, base);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/agent-abc: quitado \(\d+ bytes\)/);
    const recibo = /Recibo de recuperación: (\S+)/.exec(r.stdout)?.[1];
    expect(recibo).toBeDefined();
    expect(readFileSync(join(l.root, recibo as string), "utf8")).toContain("agent-abc");
  });
});
