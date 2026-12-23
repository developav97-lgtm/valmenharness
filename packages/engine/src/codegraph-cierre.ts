/**
 * El cierre de codegraph después de integrar (FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223,
 * R-CGR-001…R-CGR-004).
 *
 * Cada sesión de Claude lanza su `codegraph serve --mcp` como servidor MCP por stdio, que vive lo
 * que vive la sesión. Tras integrar se cierran los huérfanos (su padre ya no vive) y los de una
 * sesión cuyo directorio es un worktree que la integración acaba de quitar: su trabajo ya se
 * integró. Los demás siguen vivos y se reportan con su antigüedad (design.md, decisión 1). Un
 * proceso cuyo directorio de sesión no se puede leer no se toca. Nunca lanza.
 */
import { spawnSync } from "node:child_process";
import { readlinkSync } from "node:fs";
import { sep } from "node:path";

export interface ProcesoListado {
  readonly pid: number;
  readonly ppid: number;
  /** La antigüedad como la escribe `ps -o etime` (`[[dd-]hh:]mm:ss`). */
  readonly etime: string;
  readonly command: string;
}

export interface InspectorDeProcesos {
  listar(): readonly ProcesoListado[];
  /** El directorio de trabajo del proceso, o `null` si no se puede leer. */
  directorioDe(pid: number): string | null;
  vivo(pid: number): boolean;
  /** La línea de comando actual del proceso, o `null` si ya no existe. */
  lineaDe(pid: number): string | null;
  senal(pid: number, senal: "SIGTERM" | "SIGKILL"): void;
}

export function esCodegraphMcp(command: string): boolean {
  return /codegraph/.test(command) && /\bserve\b/.test(command) && /--mcp\b/.test(command);
}

function listarConPs(): ProcesoListado[] {
  const r = spawnSync("ps", ["-axo", "pid=,ppid=,etime=,command="], {
    encoding: "utf8",
    timeout: 10_000,
  });
  if (r.status !== 0) throw new Error(`ps falló: ${(r.stderr ?? "").trim() || `salida ${r.status}`}`);
  const procesos: ProcesoListado[] = [];
  for (const linea of (r.stdout ?? "").split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(linea);
    if (m === null) continue;
    procesos.push({ pid: Number(m[1]), ppid: Number(m[2]), etime: m[3] as string, command: m[4] as string });
  }
  return procesos;
}

export const inspectorDelSistema: InspectorDeProcesos = {
  listar: listarConPs,
  directorioDe(pid) {
    if (process.platform === "linux") {
      try {
        return readlinkSync(`/proc/${pid}/cwd`);
      } catch {
        return null;
      }
    }
    const r = spawnSync("lsof", ["-a", "-p", String(pid), "-d", "cwd", "-Fn"], {
      encoding: "utf8",
      timeout: 10_000,
    });
    if (r.status !== 0) return null;
    const linea = (r.stdout ?? "").split("\n").find((l) => l.startsWith("n"));
    return linea === undefined ? null : linea.slice(1);
  },
  vivo(pid) {
    try {
      process.kill(pid, 0);
      return true;
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === "EPERM";
    }
  },
  lineaDe(pid) {
    const r = spawnSync("ps", ["-o", "command=", "-p", String(pid)], { encoding: "utf8", timeout: 10_000 });
    return r.status === 0 ? (r.stdout ?? "").trim() || null : null;
  },
  senal(pid, senal) {
    process.kill(pid, senal);
  },
};

export interface CierreDeCodegraph {
  readonly cerrados: readonly {
    readonly pid: number;
    readonly motivo: "huérfano" | "sesión del worktree quitado";
    readonly senal: "SIGTERM" | "SIGKILL";
  }[];
  readonly enUso: readonly { readonly pid: number; readonly antiguedad: string; readonly directorio: string }[];
  readonly sinLeer: readonly { readonly pid: number; readonly antiguedad: string }[];
  readonly errores: readonly string[];
}

export interface CierreDeCodegraphRequest {
  /** Las rutas absolutas de los worktrees que la integración quitó. */
  readonly carpetasQuitadas: readonly string[];
  readonly inspector?: InspectorDeProcesos | undefined;
  /** Cuánto se espera a que termine con SIGTERM antes de SIGKILL; 5 s por defecto. */
  readonly esperaMs?: number | undefined;
}

function dormir(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function dentroDe(directorio: string, carpetas: readonly string[]): boolean {
  const limpio = directorio.replace(/[/\\]+$/, "");
  return carpetas.some((c) => {
    const base = c.replace(/[/\\]+$/, "");
    return limpio === base || limpio.startsWith(`${base}${sep}`) || limpio.startsWith(`${base}/`);
  });
}

export function cerrarCodegraph(request: CierreDeCodegraphRequest): CierreDeCodegraph {
  const inspector = request.inspector ?? inspectorDelSistema;
  const esperaMs = request.esperaMs ?? 5000;
  const cerrados: CierreDeCodegraph["cerrados"][number][] = [];
  const enUso: CierreDeCodegraph["enUso"][number][] = [];
  const sinLeer: CierreDeCodegraph["sinLeer"][number][] = [];
  const errores: string[] = [];
  let procesos: readonly ProcesoListado[];
  try {
    procesos = inspector.listar();
  } catch (error) {
    return { cerrados, enUso, sinLeer, errores: [(error as Error).message] };
  }
  for (const p of procesos.filter((x) => esCodegraphMcp(x.command))) {
    let motivo: "huérfano" | "sesión del worktree quitado";
    if (p.ppid <= 1 || !inspector.vivo(p.ppid)) motivo = "huérfano";
    else {
      const directorio = inspector.directorioDe(p.ppid);
      if (directorio === null) {
        sinLeer.push({ pid: p.pid, antiguedad: p.etime });
        continue;
      }
      if (!dentroDe(directorio, request.carpetasQuitadas)) {
        enUso.push({ pid: p.pid, antiguedad: p.etime, directorio });
        continue;
      }
      motivo = "sesión del worktree quitado";
    }
    try {
      const linea = inspector.lineaDe(p.pid);
      if (linea === null || !esCodegraphMcp(linea)) continue;
      inspector.senal(p.pid, "SIGTERM");
      let senal: "SIGTERM" | "SIGKILL" = "SIGTERM";
      const hasta = Date.now() + esperaMs;
      while (inspector.vivo(p.pid) && Date.now() < hasta) dormir(Math.min(100, esperaMs));
      if (inspector.vivo(p.pid)) {
        const otra = inspector.lineaDe(p.pid);
        if (otra !== null && esCodegraphMcp(otra)) {
          inspector.senal(p.pid, "SIGKILL");
          senal = "SIGKILL";
        }
      }
      cerrados.push({ pid: p.pid, motivo, senal });
    } catch (error) {
      errores.push(`codegraph ${p.pid}: ${(error as Error).message}`);
    }
  }
  return { cerrados, enUso, sinLeer, errores };
}
