/**
 * FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129: `valmen worktree prune [--confirm]`.
 * Cinco worktrees en un repositorio git temporal: dos integrados y limpios, uno sucio, uno con una
 * sesión viva y uno con commits sin integrar. Jamás se toca este repositorio.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { worktreePruneCommand } from "../packages/cli/src/worktree-prune.js";
import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import { defaultPaths } from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  TICKET_B,
  crearLaboratorio,
  gitRegistrado,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => lab?.limpiar());

const PID_AJENO = 424242;
const AHORA = new Date("2026-11-29T12:00:00Z");

function montar() {
  lab = crearLaboratorio();
  const l = lab;
  const paths = defaultPaths(l.root);
  const base = { home: l.home, proceso: procesoSimulado().ejecutor };
  const ruta = (nombre: string): string => join(l.root, ".claude", "worktrees", nombre);
  // 1 y 2: integrados y limpios; el primero es de un ticket sin cerrar (aprobado en el registro).
  expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_A }, base).exitCode).toBe(0);
  l.git("worktree", "add", "--detach", ruta("listo"), "main");
  // 3: integrado pero con un archivo modificado sin commit.
  l.git("worktree", "add", "--detach", ruta("sucio"), "main");
  writeFileSync(join(ruta("sucio"), "x.txt"), "x\n");
  // 4: integrado y limpio, con una reserva sostenida por otro proceso vivo.
  expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_B }, base).exitCode).toBe(0);
  const capacidad = join(l.home, ".valmen", "machine-capacity.json");
  const datos = JSON.parse(readFileSync(capacidad, "utf8")) as {
    reservations: { ticketId: string; pid?: number }[];
  };
  for (const r of datos.reservations) if (r.ticketId === TICKET_B) r.pid = PID_AJENO;
  writeFileSync(capacidad, JSON.stringify(datos));
  // 5: commits sin integrar.
  l.git("worktree", "add", "--detach", ruta("adelante"), "main");
  writeFileSync(join(ruta("adelante"), "y.txt"), "y\n");
  l.gitEn(ruta("adelante"), "add", "-A");
  l.gitEn(ruta("adelante"), "commit", "-q", "-m", "adelante");
  const procesoVivo = (pid: number): boolean => pid === PID_AJENO;
  return { l, paths, ruta, procesoVivo };
}

const carpetas = ["ticket-uno", "listo", "sucio", "ticket-dos", "adelante"];

describe("valmen worktree prune", () => {
  it("C7, C8, C9, C13: lista como retirables exactamente los dos integrados limpios, sin quitar nada, con el espacio total", () => {
    const { l, paths, ruta, procesoVivo } = montar();
    const r = worktreePruneCommand(paths, ["prune"], {}, { home: l.home, procesoVivo });
    expect(r.exitCode).toBe(0);
    const quitarian = r.stdout.split("\n").filter((x) => x.includes("se quitaría"));
    expect(quitarian).toHaveLength(2);
    expect(quitarian.join("\n")).toContain(".claude/worktrees/listo");
    // C13: el de un ticket sin cerrar también es retirable en prune.
    expect(quitarian.join("\n")).toContain(".claude/worktrees/ticket-uno");
    expect(r.stdout).toMatch(/liberaría \d+ bytes/);
    expect(r.stdout).not.toContain("quitado");
    for (const c of carpetas) expect(existsSync(ruta(c))).toBe(true);
    expect(existsSync(join(l.root, ".valmen", "backups", "cleanup"))).toBe(false);
  });

  it("C10: --confirm retira los retirables con su rama y deja el recibo", () => {
    const { l, paths, ruta, procesoVivo } = montar();
    const r = worktreePruneCommand(
      paths,
      ["prune"],
      { confirm: true },
      { home: l.home, procesoVivo, env: {}, ahora: AHORA },
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Recibo de recuperación: .valmen/backups/cleanup/");
    expect(existsSync(ruta("listo"))).toBe(false);
    expect(existsSync(ruta("ticket-uno"))).toBe(false);
    expect(l.git("branch", "--list", "valmen/ticket-uno")).toBe("");
    for (const c of ["sucio", "ticket-dos", "adelante"]) expect(existsSync(ruta(c))).toBe(true);
  });

  it("C11: conserva un worktree integrado con un archivo sin commit, por «árbol sucio»", () => {
    const { l, paths, ruta, procesoVivo } = montar();
    const r = worktreePruneCommand(
      paths,
      ["prune"],
      { confirm: true },
      { home: l.home, procesoVivo, env: {} },
    );
    expect(r.stdout).toMatch(/worktrees\/sucio: se conserva: árbol sucio/);
    expect(existsSync(join(ruta("sucio"), "x.txt"))).toBe(true);
  });

  it("C12: conserva un worktree con una sesión viva en la reserva, por «sesión viva»", () => {
    const { l, paths, ruta, procesoVivo } = montar();
    const r = worktreePruneCommand(
      paths,
      ["prune"],
      { confirm: true },
      { home: l.home, procesoVivo, env: {} },
    );
    expect(r.stdout).toMatch(/worktrees\/ticket-dos: se conserva: sesión viva/);
    expect(existsSync(ruta("ticket-dos"))).toBe(true);
    expect(r.stdout).toMatch(/worktrees\/adelante: se conserva: commits sin integrar/);
  });

  it("C14: ninguna invocación de git de --confirm lleva --force ni -D", () => {
    const { l, paths, procesoVivo } = montar();
    const { ejecutor, llamadas } = gitRegistrado();
    const r = worktreePruneCommand(
      paths,
      ["prune"],
      { confirm: true },
      { home: l.home, procesoVivo, env: {}, git: ejecutor },
    );
    expect(r.exitCode).toBe(0);
    expect(llamadas.some((a) => a[0] === "worktree" && a[1] === "remove")).toBe(true);
    for (const a of llamadas) {
      expect(a).not.toContain("--force");
      expect(a).not.toContain("-f");
      expect(a).not.toContain("-D");
    }
  });

  it("C15: --confirm con CLAUDECODE en el entorno sale con 3 y deja los cinco worktrees", () => {
    const { l, paths, ruta, procesoVivo } = montar();
    const r = worktreePruneCommand(
      paths,
      ["prune"],
      { confirm: true },
      { home: l.home, procesoVivo, env: { CLAUDECODE: "1" } },
    );
    expect(r.exitCode).toBe(3);
    expect(r.stderr).toContain("CLAUDECODE");
    expect(r.stderr).toContain("valmen worktree prune");
    for (const c of carpetas) expect(existsSync(ruta(c))).toBe(true);
    expect(existsSync(join(l.root, ".valmen", "backups", "cleanup"))).toBe(false);
  });

  it("un subcomando distinto de prune sale con 2", () => {
    const r = worktreePruneCommand(defaultPaths("/no/existe"), ["nada"], {});
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain("prune");
  });
});
