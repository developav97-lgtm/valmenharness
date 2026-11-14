/**
 * El carril único de pruebas pesadas (R-CAR-001).
 *
 * Dos sesiones que corren a la vez la suite del mismo proyecto se pisan —la base de datos de
 * pruebas, los puertos, la memoria—. El proyecto declara en `test-lane` los prefijos de los
 * comandos pesados y, antes de correr uno, el motor toma un candado de **la máquina**
 * (`<home>/.valmen/test-lane.lock`, fuera de cualquier worktree): quien lo tiene corre, los demás
 * esperan. El candado guarda el pid del dueño; si ese proceso ya no existe, el candado es huérfano
 * y se toma sin esperar. La espera está acotada: pasado el tope, el comando no corre.
 *
 * Sin dependencias y sin red: solo el disco, con `O_CREAT|O_EXCL` como exclusión.
 */
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeSync,
} from "node:fs";
import { join } from "node:path";

import type { EnvolverCheck } from "@valmen/gate-command";
import { partirComando } from "@valmen/gate";

import { configList, testTimeout } from "./discovery.js";

/** Cada cuánto se vuelve a mirar el carril ocupado. */
const INTERVALO_MS = 200;

/** El archivo del candado, en la máquina y no en el worktree. */
export function testLanePath(home: string): string {
  return join(home, ".valmen", "test-lane.lock");
}

/** ¿La invocación empieza con alguno de los prefijos del carril? Por palabra completa. */
export function isLaneCommand(prefijos: readonly string[], invocation: string): boolean {
  const partes = partirComando(invocation);
  return prefijos.some((prefijo) => {
    const esperado = partirComando(prefijo);
    if (esperado.length === 0 || esperado.length > partes.length) return false;
    return esperado.every((pieza, indice) => pieza === partes[indice]);
  });
}

export interface TestLaneRequest {
  readonly home: string;
  readonly root: string;
  readonly invocation: string;
  /** Cuánto se espera al dueño del carril antes de rendirse. */
  readonly maxWaitMs: number;
}

export type TestLaneOutcome<T> =
  | {
      readonly timedOut: false;
      readonly value: T;
      readonly laneWaitMs: number;
      readonly orphanPid?: number;
    }
  | {
      readonly timedOut: true;
      readonly laneWaitMs: number;
      readonly ownerPid: number | null;
    };

/** ¿Existe un proceso con este pid? Una señal 0 no mata nada: solo comprueba. */
function procesoExiste(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function duenoDelCarril(ruta: string): number | null {
  try {
    const dato = JSON.parse(readFileSync(ruta, "utf8")) as { pid?: unknown };
    return typeof dato.pid === "number" ? dato.pid : null;
  } catch {
    return null;
  }
}

/** Espera sin ocupar el procesador y sin volver asíncrono al llamador. */
function dormir(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Corre `correr` con el carril tomado.
 *
 * Devuelve el valor con cuánto se esperó y, si el carril era de un proceso muerto, su pid; o
 * `timedOut` si la espera superó `maxWaitMs`, sin correr nada. Libera el carril siempre, también
 * si `correr` lanza.
 */
export function withTestLane<T>(
  request: TestLaneRequest,
  correr: () => T,
): TestLaneOutcome<T> {
  const ruta = testLanePath(request.home);
  mkdirSync(join(request.home, ".valmen"), { recursive: true });
  const inicio = Date.now();
  let huerfano: number | undefined;
  let fd: number | null = null;

  for (;;) {
    try {
      fd = openSync(ruta, "wx");
      writeSync(
        fd,
        JSON.stringify({
          pid: process.pid,
          root: request.root,
          invocation: request.invocation,
          since: new Date().toISOString(),
        }),
      );
      break;
    } catch (error) {
      if (fd !== null) {
        // Se creó pero no se pudo escribir: no se deja un candado sin dueño.
        closeSync(fd);
        fd = null;
        try {
          unlinkSync(ruta);
        } catch {
          /* ya no está */
        }
      }
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const dueno = duenoDelCarril(ruta);
      if (dueno !== null && !procesoExiste(dueno)) {
        try {
          unlinkSync(ruta);
        } catch {
          /* otro lo tomó antes */
        }
        huerfano = dueno;
        continue;
      }
      const esperado = Date.now() - inicio;
      if (esperado >= request.maxWaitMs) {
        return { timedOut: true, laneWaitMs: esperado, ownerPid: dueno };
      }
      dormir(Math.min(INTERVALO_MS, Math.max(1, request.maxWaitMs - esperado)));
    }
  }

  const laneWaitMs = Date.now() - inicio;
  try {
    const value = correr();
    return huerfano === undefined
      ? { timedOut: false, value, laneWaitMs }
      : { timedOut: false, value, laneWaitMs, orphanPid: huerfano };
  } finally {
    closeSync(fd);
    // Solo se borra si el candado sigue siendo nuestro.
    if (duenoDelCarril(ruta) === process.pid) {
      try {
        unlinkSync(ruta);
      } catch {
        /* ya no está */
      }
    }
  }
}

/**
 * El envoltorio que el gate pasa a `gate-command`, o `undefined` si el proyecto no declara
 * `test-lane`: sin la clave no se crea archivo ni se espera a nadie.
 *
 * Solo envuelve los comandos que empiezan con un prefijo del carril. Una espera agotada devuelve
 * una falla del ambiente («carril de pruebas ocupado») sin correr el comando.
 */
export function envolverConCarril(root: string, home: string): EnvolverCheck | undefined {
  const prefijos = configList(root, "test-lane");
  if (prefijos.length === 0) return undefined;
  const maxWaitMs = testTimeout(root);
  return (check, correr) => {
    const invocation = [check.command, ...(check.args ?? [])].join(" ");
    if (!isLaneCommand(prefijos, invocation)) return correr();
    const salida = withTestLane({ home, root, invocation, maxWaitMs }, correr);
    if (salida.timedOut) {
      const motivo =
        `carril de pruebas ocupado: otro proceso${salida.ownerPid === null ? "" : ` (pid ${salida.ownerPid})`} ` +
        `lo tuvo más de ${salida.laneWaitMs} ms (test-timeout); el comando no corrió.`;
      return {
        propositionId: check.propositionId,
        description: check.description,
        invocation,
        exitCode: -1,
        expectedExitCode: check.expectExitCode ?? 0,
        passed: false,
        stdout: "",
        stderr: motivo,
        environmentFailure: motivo,
        durationMs: 0,
        laneWaitMs: salida.laneWaitMs,
      };
    }
    return {
      ...salida.value,
      laneWaitMs: salida.laneWaitMs,
      ...(salida.orphanPid === undefined ? {} : { laneOrphanPid: salida.orphanPid }),
    };
  };
}
