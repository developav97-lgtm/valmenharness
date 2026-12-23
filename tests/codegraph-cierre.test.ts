/**
 * FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223 (R-CGR-001…R-CGR-004): después de integrar
 * se cierran los `codegraph serve --mcp` huérfanos o de la sesión del worktree quitado; los demás
 * se reportan. Los procesos son falsos: ninguna prueba manda señales de verdad.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import {
  type InspectorDeProcesos,
  type ProcesoListado,
  cerrarCodegraph,
  defaultPaths,
} from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => lab?.limpiar());

const CG = "/home/u/.codegraph/versions/v0.9.9/node /home/u/.codegraph/lib/dist/bin/codegraph.js serve --mcp";

interface Falso {
  procesos: ProcesoListado[];
  directorios: Record<number, string | null>;
  vivos: Set<number>;
  tercos?: Set<number>;
  fallaSenal?: Set<number>;
}

function inspector(f: Falso): { inspector: InspectorDeProcesos; senales: [number, string][] } {
  const senales: [number, string][] = [];
  return {
    senales,
    inspector: {
      listar: () => f.procesos,
      directorioDe: (pid) => f.directorios[pid] ?? null,
      vivo: (pid) => f.vivos.has(pid),
      lineaDe: (pid) => f.procesos.find((p) => p.pid === pid)?.command ?? null,
      senal: (pid, senal) => {
        if (f.fallaSenal?.has(pid)) throw new Error(`EPERM: no se pudo señalar ${pid}`);
        senales.push([pid, senal]);
        if (senal === "SIGKILL" || !(f.tercos?.has(pid) ?? false)) f.vivos.delete(pid);
      },
    },
  };
}

const QUITADA = "/repo/.claude/worktrees/ticket-uno";

function escenario(extra: Partial<Falso> = {}): Falso {
  return {
    procesos: [
      { pid: 10, ppid: 100, etime: "02-06:34:14", command: CG },
      { pid: 11, ppid: 101, etime: "16:59:46", command: CG },
      { pid: 12, ppid: 999, etime: "03:00", command: CG },
      { pid: 13, ppid: 100, etime: "01:00", command: "node servidor.js serve --mcp" },
    ],
    directorios: { 100: QUITADA, 101: "/repo", 999: null },
    vivos: new Set([10, 11, 12, 13, 100, 101]),
    ...extra,
  };
}

describe("cerrarCodegraph", () => {
  it("C1: el codegraph de la sesión del worktree quitado recibe SIGTERM", () => {
    const { inspector: i, senales } = inspector(escenario());
    const r = cerrarCodegraph({ carpetasQuitadas: [QUITADA], inspector: i, esperaMs: 0 });
    expect(senales).toContainEqual([10, "SIGTERM"]);
    expect(r.cerrados.find((c) => c.pid === 10)?.motivo).toBe("sesión del worktree quitado");
  });

  it("C2: el codegraph huérfano recibe SIGTERM", () => {
    const { inspector: i, senales } = inspector(escenario());
    const r = cerrarCodegraph({ carpetasQuitadas: [QUITADA], inspector: i, esperaMs: 0 });
    expect(senales).toContainEqual([12, "SIGTERM"]);
    expect(r.cerrados.find((c) => c.pid === 12)?.motivo).toBe("huérfano");
  });

  it("C3: el que sigue vivo tras la espera recibe SIGKILL", () => {
    const { inspector: i, senales } = inspector(escenario({ tercos: new Set([10]) }));
    cerrarCodegraph({ carpetasQuitadas: [QUITADA], inspector: i, esperaMs: 0 });
    expect(senales).toEqual(expect.arrayContaining([[10, "SIGTERM"], [10, "SIGKILL"]]));
  });

  it("C4: el de una sesión en otro directorio no recibe señal y queda en uso", () => {
    const { inspector: i, senales } = inspector(escenario());
    const r = cerrarCodegraph({ carpetasQuitadas: [QUITADA], inspector: i, esperaMs: 0 });
    expect(senales.some(([pid]) => pid === 11)).toBe(false);
    expect(r.enUso).toContainEqual({ pid: 11, antiguedad: "16:59:46", directorio: "/repo" });
  });

  it("C5: un proceso que no es codegraph serve --mcp no recibe señal", () => {
    const { inspector: i, senales } = inspector(escenario());
    cerrarCodegraph({ carpetasQuitadas: [QUITADA], inspector: i, esperaMs: 0 });
    expect(senales.some(([pid]) => pid === 13)).toBe(false);
  });

  it("C6: si el directorio de la sesión no se lee, no recibe señal", () => {
    const f = escenario();
    f.directorios[101] = null;
    const { inspector: i, senales } = inspector(f);
    const r = cerrarCodegraph({ carpetasQuitadas: [QUITADA], inspector: i, esperaMs: 0 });
    expect(senales.some(([pid]) => pid === 11)).toBe(false);
    expect(r.sinLeer.map((s) => s.pid)).toContain(11);
  });
});

function integrarCon(fabrica: ((wt: string) => Falso) | null) {
  lab = crearLaboratorio();
  const paths = defaultPaths(lab.root);
  const wt = join(lab.root, ".claude", "worktrees", "ticket-uno");
  const falso = fabrica === null ? null : inspector(fabrica(wt));
  const base = {
    home: lab.home,
    proceso: procesoSimulado().ejecutor,
    ...(falso === null ? {} : { procesos: falso.inspector, esperaCodegraphMs: 0 }),
  };
  expect(journeyWorktreeCommand(paths, ["create"], { id: TICKET_A }, base).exitCode).toBe(0);
  writeFileSync(join(wt, "a.txt"), "a\n");
  lab.gitEn(wt, "add", "-A");
  lab.gitEn(wt, "commit", "-q", "-m", "rama");
  return { r: journeyWorktreeCommand(paths, ["integrate"], { id: TICKET_A }, base), wt };
}

describe("integrate cierra codegraph", () => {
  it("C7: la salida lista los cerrados con su pid y los en uso con su antigüedad", () => {
    const { r } = integrarCon((wt) => {
      const f = escenario();
      f.directorios[100] = wt;
      return f;
    });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("- codegraph 10: cerrado (sesión del worktree quitado)");
    expect(r.stdout).toContain("- codegraph 11: en uso desde hace 16:59:46 (/repo)");
  });

  it("C8: un fallo al cerrar deja la salida en 0 con el error en stderr", () => {
    const { r } = integrarCon(() => escenario({ fallaSenal: new Set([12]) }));
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain("EPERM: no se pudo señalar 12");
  });

  it("C9: con VALMEN_CIERRE_CODEGRAPH=0 no mira procesos y dice que está apagado", () => {
    expect(process.env["VALMEN_CIERRE_CODEGRAPH"]).toBe("0");
    const { r } = integrarCon(null);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Cierre de codegraph apagado (VALMEN_CIERRE_CODEGRAPH=0).");
  });
});
