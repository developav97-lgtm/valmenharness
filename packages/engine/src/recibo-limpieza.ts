/**
 * El recibo de recuperación de la limpieza, `.valmen/backups/cleanup/<marca>[-n].json`
 * (FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223, R-DOC-005).
 *
 * Lo escriben la poda y la limpieza antes del primer borrado. Su sección `docker` es opcional: la
 * agrega el barrido de Docker al integrar, y un recibo viejo que no la tiene se lee con
 * `docker: null`. El recibo vive fuera del registro (lo ignora `.valmen/backups/.gitignore`), así
 * que agregar la sección reescribe el archivo con `atomicWrite`.
 */
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { EXIT_SCHEMA, atomicWrite, fail } from "@valmen/core";

export const CARPETA_DE_RECIBOS = ".valmen/backups/cleanup";

export interface WorktreeDelRecibo {
  readonly carpeta: string;
  readonly rama: string | null;
  readonly commit: string | null;
}

export interface RespaldoDelRecibo {
  readonly carpeta: string;
  readonly manifiesto: unknown;
}

export interface DockerDelRecibo {
  readonly contenedores: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly imagen: string;
  }[];
  readonly imagenes: readonly { readonly id: string; readonly etiquetas: readonly string[] }[];
  /** Bytes que liberó `docker builder prune`. */
  readonly cacheBytes: number;
  /** Volúmenes huérfanos que se reportan y no se borran (R-DOC-002). */
  readonly volumenesReportados: readonly { readonly nombre: string; readonly bytes: number | null }[];
  readonly bytesLiberados: number;
}

export interface ReciboDeLimpieza {
  readonly creado: string;
  readonly worktrees: readonly WorktreeDelRecibo[];
  readonly respaldos: readonly RespaldoDelRecibo[];
  readonly docker: DockerDelRecibo | null;
}

function marcaDeTiempo(fecha: Date): string {
  return fecha
    .toISOString()
    .replace(/\.\d+Z$/, "Z")
    .replace(/[-:]/g, "");
}

/** La ruta relativa de un recibo nuevo: la marca de `ahora`, con `-n` si ya existe. */
export function rutaDeReciboNuevo(root: string, ahora: Date): string {
  const base = marcaDeTiempo(ahora);
  const existe = (m: string): boolean => {
    try {
      lstatSync(join(root, CARPETA_DE_RECIBOS, `${m}.json`));
      return true;
    } catch {
      return false;
    }
  };
  let marca = base;
  let n = 1;
  while (existe(marca)) marca = `${base}-${++n}`;
  return `${CARPETA_DE_RECIBOS}/${marca}.json`;
}

/** Escribe el recibo en `ruta` (relativa a `root`); sin `docker` no escribe la clave. */
export function escribirReciboDeLimpieza(
  root: string,
  ruta: string,
  recibo: ReciboDeLimpieza,
): void {
  const { docker, ...resto } = recibo;
  const contenido = docker === null ? resto : { ...resto, docker };
  atomicWrite(join(root, ruta), `${JSON.stringify(contenido, null, 2)}\n`);
}

/** Lee el recibo de `ruta` (relativa a `root`). Falla con `EXIT_SCHEMA` si no es un recibo. */
export function leerReciboDeLimpieza(root: string, ruta: string): ReciboDeLimpieza {
  let crudo: unknown;
  try {
    crudo = JSON.parse(readFileSync(join(root, ruta), "utf8"));
  } catch (error) {
    fail(`El recibo ${ruta} no se puede leer: ${(error as Error).message}`, EXIT_SCHEMA);
  }
  if (typeof crudo !== "object" || crudo === null || Array.isArray(crudo))
    fail(`El recibo ${ruta} no es un objeto JSON.`, EXIT_SCHEMA);
  const datos = crudo as Record<string, unknown>;
  const lista = (clave: string): unknown[] => {
    const valor = datos[clave] ?? [];
    if (!Array.isArray(valor)) fail(`El recibo ${ruta}: «${clave}» no es una lista.`, EXIT_SCHEMA);
    return valor as unknown[];
  };
  const docker = datos["docker"];
  if (docker !== undefined && (typeof docker !== "object" || docker === null))
    fail(`El recibo ${ruta}: «docker» no es un objeto.`, EXIT_SCHEMA);
  return Object.freeze({
    creado: typeof datos["creado"] === "string" ? datos["creado"] : "",
    worktrees: lista("worktrees") as WorktreeDelRecibo[],
    respaldos: lista("respaldos") as RespaldoDelRecibo[],
    docker: docker === undefined ? null : (docker as DockerDelRecibo),
  });
}

/**
 * Agrega la sección `docker` al recibo de esta limpieza, o crea uno nuevo si la poda no dejó
 * ninguno. Devuelve la ruta relativa del recibo escrito.
 */
export function registrarDockerEnRecibo(
  root: string,
  recibo: string | null,
  docker: DockerDelRecibo,
  ahora: Date,
): string {
  if (recibo !== null) {
    const previo = leerReciboDeLimpieza(root, recibo);
    escribirReciboDeLimpieza(root, recibo, { ...previo, docker });
    return recibo;
  }
  const ruta = rutaDeReciboNuevo(root, ahora);
  escribirReciboDeLimpieza(root, ruta, {
    creado: ahora.toISOString(),
    worktrees: [],
    respaldos: [],
    docker,
  });
  return ruta;
}
