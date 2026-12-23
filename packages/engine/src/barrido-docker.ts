/**
 * El barrido de Docker después de integrar (FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223,
 * R-DOC-001…R-DOC-005).
 *
 * Quita los contenedores detenidos de los proyectos compose de los worktrees que la integración
 * acaba de quitar (el proyecto compose de un worktree es el nombre de su carpeta), las imágenes
 * colgantes y la caché de compilación de más de 24 horas. Los volúmenes huérfanos solo se
 * reportan: borrarlos pierde datos (R-DOC-002). Cada comando sale de una lista cerrada
 * (`comandoDockerPermitido`), como el git de `limpieza-git.ts`. Nunca lanza: sin Docker se omite
 * y un fallo queda en `errores`, para que la integración ya hecha conserve su salida 0.
 */
import { spawnSync } from "node:child_process";

import { type DockerDelRecibo, registrarDockerEnRecibo } from "./recibo-limpieza.js";

export type EjecutorDeDocker = (args: readonly string[]) => {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
};

/** Tiempo máximo de cada llamada a Docker: un demonio colgado no detiene la integración. */
export const TIEMPO_DE_DOCKER_MS = 60_000;

const FORMATO_CONTENEDOR = "{{.ID}}\t{{.Names}}\t{{.Image}}";
const ETIQUETA_DE_PROYECTO = "label=com.docker.compose.project=";
const PROYECTO_RE = /^[a-z0-9][a-z0-9_.-]*$/;
const ID_RE = /^(sha256:)?[A-Za-z0-9]+$/;

function iguales(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** ¿Está `args` en la lista cerrada del barrido? Nada de `-f` en `rm`, ni `prune` de volúmenes o del sistema. */
export function comandoDockerPermitido(args: readonly string[]): boolean {
  if (iguales(args, ["version", "--format", "{{.Server.Version}}"])) return true;
  if (iguales(args, ["image", "ls", "--filter", "dangling=true", "--format", "{{.ID}}"])) return true;
  if (iguales(args, ["builder", "prune", "-f", "--filter", "until=24h"])) return true;
  if (iguales(args, ["volume", "ls", "--filter", "dangling=true", "--format", "{{.Name}}"]))
    return true;
  const [a, b, c, d, e, f, g, h, i] = args;
  if (
    args.length === 9 &&
    a === "container" &&
    b === "ls" &&
    c === "-a" &&
    d === "--filter" &&
    e === "status=exited" &&
    f === "--filter" &&
    g !== undefined &&
    g.startsWith(ETIQUETA_DE_PROYECTO) &&
    PROYECTO_RE.test(g.slice(ETIQUETA_DE_PROYECTO.length)) &&
    h === "--format" &&
    i === FORMATO_CONTENEDOR
  )
    return true;
  if (args.length === 3 && (a === "container" || a === "image") && b === "rm")
    return c !== undefined && ID_RE.test(c);
  if (
    args.length === 5 &&
    a === "image" &&
    b === "inspect" &&
    c === "--format" &&
    d === "{{.Size}}" &&
    e !== undefined &&
    ID_RE.test(e)
  )
    return true;
  return false;
}

export const dockerDelSistema: EjecutorDeDocker = (args) => {
  const r = spawnSync("docker", [...args], { encoding: "utf8", timeout: TIEMPO_DE_DOCKER_MS });
  if (r.error !== undefined) return { status: 127, stdout: "", stderr: r.error.message };
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
};

/** «2kB», «1.2GB», «0B» como los escribe Docker (unidades decimales) a bytes; desconocido da 0. */
export function bytesDeDocker(texto: string): number {
  const m = /([\d.]+)\s*([kKMGT]?B)/.exec(texto);
  if (m === null) return 0;
  const factor: Record<string, number> = {
    B: 1,
    kB: 1e3,
    KB: 1e3,
    MB: 1e6,
    GB: 1e9,
    TB: 1e12,
  };
  return Math.round(Number(m[1]) * (factor[m[2] as string] ?? 0));
}

/** El nombre de proyecto compose que toma una carpeta: en minúsculas y sin caracteres inválidos. */
export function proyectoComposeDe(carpeta: string): string {
  return carpeta.toLowerCase().replace(/[^a-z0-9_.-]/g, "");
}

export interface BarridoDocker {
  readonly disponible: boolean;
  readonly docker: DockerDelRecibo;
  readonly recibo: string | null;
  readonly errores: readonly string[];
}

export interface BarridoDockerRequest {
  readonly root: string;
  /** Las carpetas de los worktrees que la integración quitó; su nombre es su proyecto compose. */
  readonly carpetas: readonly string[];
  /** El recibo de la poda, si dejó uno, para escribir ahí la sección `docker`. */
  readonly recibo: string | null;
  readonly docker?: EjecutorDeDocker | undefined;
  readonly ahora?: Date | undefined;
}

const VACIO: DockerDelRecibo = Object.freeze({
  contenedores: [],
  imagenes: [],
  cacheBytes: 0,
  volumenesReportados: [],
  bytesLiberados: 0,
});

export function barrerDocker(request: BarridoDockerRequest): BarridoDocker {
  const ejecutor = request.docker ?? dockerDelSistema;
  const errores: string[] = [];
  const correr = (args: readonly string[]): string | null => {
    if (!comandoDockerPermitido(args)) {
      errores.push(`docker ${args.join(" ")}: fuera de la lista cerrada, no se ejecutó`);
      return null;
    }
    const r = ejecutor(args);
    if (r.status !== 0) {
      errores.push(`docker ${args.join(" ")}: ${(r.stderr || r.stdout).trim() || `salida ${r.status}`}`);
      return null;
    }
    return r.stdout;
  };
  const lineas = (texto: string | null): string[] =>
    (texto ?? "").split("\n").map((l) => l.trim()).filter((l) => l !== "");

  const version = ejecutor(["version", "--format", "{{.Server.Version}}"]);
  if (version.status !== 0)
    return Object.freeze({ disponible: false, docker: VACIO, recibo: null, errores: [] });

  const contenedores: { id: string; nombre: string; imagen: string }[] = [];
  const proyectos = [...new Set(request.carpetas.map(proyectoComposeDe))].filter((p) =>
    PROYECTO_RE.test(p),
  );
  for (const proyecto of proyectos) {
    const listado = correr([
      "container",
      "ls",
      "-a",
      "--filter",
      "status=exited",
      "--filter",
      `${ETIQUETA_DE_PROYECTO}${proyecto}`,
      "--format",
      FORMATO_CONTENEDOR,
    ]);
    for (const linea of lineas(listado)) {
      const [id, nombre, imagen] = linea.split("\t");
      if (id === undefined || !ID_RE.test(id)) continue;
      if (correr(["container", "rm", id]) !== null)
        contenedores.push({ id, nombre: nombre ?? "", imagen: imagen ?? "" });
    }
  }

  const imagenes: { id: string; etiquetas: string[] }[] = [];
  let bytesDeImagenes = 0;
  for (const id of lineas(correr(["image", "ls", "--filter", "dangling=true", "--format", "{{.ID}}"]))) {
    if (!ID_RE.test(id)) continue;
    const tamano = Number(lineas(correr(["image", "inspect", "--format", "{{.Size}}", id]))[0] ?? 0);
    if (correr(["image", "rm", id]) !== null) {
      imagenes.push({ id, etiquetas: [] });
      bytesDeImagenes += Number.isFinite(tamano) ? tamano : 0;
    }
  }

  const prune = correr(["builder", "prune", "-f", "--filter", "until=24h"]);
  const cacheBytes =
    prune === null ? 0 : bytesDeDocker(/Total reclaimed space:\s*(\S+)/.exec(prune)?.[1] ?? "0B");

  const volumenesReportados = lineas(
    correr(["volume", "ls", "--filter", "dangling=true", "--format", "{{.Name}}"]),
  ).map((nombre) => ({ nombre, bytes: null }));

  const docker: DockerDelRecibo = Object.freeze({
    contenedores,
    imagenes,
    cacheBytes,
    volumenesReportados,
    bytesLiberados: bytesDeImagenes + cacheBytes,
  });
  let recibo: string | null = null;
  if (contenedores.length + imagenes.length + volumenesReportados.length > 0 || cacheBytes > 0) {
    try {
      recibo = registrarDockerEnRecibo(request.root, request.recibo, docker, request.ahora ?? new Date());
    } catch (error) {
      errores.push(`no se pudo escribir el recibo de Docker: ${(error as Error).message}`);
    }
  }
  return Object.freeze({ disponible: true, docker, recibo, errores: Object.freeze(errores) });
}
