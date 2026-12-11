/**
 * El registro frente a git: `index.md` es derivado y no se versiona (R-REG-003), y los
 * JSONL append-only sin cursor se unen solos en un merge con `merge=union` (R-REG-004).
 *
 * Lo llama `valmen sync`. Con `check` solo informa; nunca borra el archivo del disco.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { atomicWrite } from "@valmen/core";

import { indexPath, toRelative, type RegistryPaths } from "./discovery.js";

/** Rutas (relativas a la raíz) de los JSONL que solo se anexan al final. */
const APPEND_ONLY: readonly RegExp[] = [
  /^\.valmen\/approval\/[^/]+\.jsonl$/,
  /^\.valmen\/qa\/authorizations\.jsonl$/,
  /^\.valmen\/autonomous-stops\.jsonl$/,
  /^\.valmen\/delegations\/[^/]+\.jsonl$/,
  /^\.valmen\/receipts\/[^/]+\.jsonl$/,
  /^\.valmen\/journeys\/(handoffs|pasadas|arbol-sucio|fases)\.jsonl$/,
];

const DRIVER = "merge=union";

function jsonlDe(dir: string, salida: string[]): void {
  if (!existsSync(dir)) return;
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) jsonlDe(ruta, salida);
    else if (nombre.endsWith(".jsonl")) salida.push(ruta);
  }
}

/** Una línea con la clave `cursor` en el nivel superior deja al archivo fuera. */
function llevaCursor(ruta: string): boolean {
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    if (linea.trim() === "") continue;
    try {
      const valor: unknown = JSON.parse(linea);
      if (valor !== null && typeof valor === "object" && "cursor" in valor) return true;
    } catch {
      // Una línea que no es JSON no cuenta como cursor.
    }
  }
  return false;
}

/** JSONL append-only sin cursor bajo `.valmen/`, relativos y con `/`, ordenados. */
export function rutasUnibles(root: string): string[] {
  const encontrados: string[] = [];
  jsonlDe(join(root, ".valmen"), encontrados);
  return encontrados
    .map((ruta) => relative(root, ruta).split(sep).join("/"))
    .filter((ruta) => APPEND_ONLY.some((patron) => patron.test(ruta)))
    .filter((ruta) => !llevaCursor(join(root, ruta)))
    .sort();
}

/** Agrega solo las rutas sin regla; conserva lo existente. */
export function completarGitattributes(contenido: string, rutas: readonly string[]): string {
  const conRegla = new Set(
    contenido
      .split("\n")
      .map((linea) => linea.trim())
      .filter((linea) => linea !== "" && !linea.startsWith("#"))
      .map((linea) => linea.split(/\s+/)[0] as string),
  );
  const faltan = rutas.filter((ruta) => !conRegla.has(ruta));
  if (faltan.length === 0) return contenido;
  const base = contenido === "" || contenido.endsWith("\n") ? contenido : `${contenido}\n`;
  return base + faltan.map((ruta) => `${ruta} ${DRIVER}\n`).join("");
}

/** Agrega la ruta del índice al `.gitignore` si no está. */
export function completarGitignore(contenido: string, rutaIndice: string): string {
  if (contenido.split("\n").some((linea) => linea.trim() === rutaIndice)) return contenido;
  const base = contenido === "" || contenido.endsWith("\n") ? contenido : `${contenido}\n`;
  return (
    base +
    `${contenido === "" ? "" : "\n"}# Índice derivado: se regenera con \`valmen index\` (R-REG-003).\n${rutaIndice}\n`
  );
}

export interface RegistroGitResultado {
  /** Lo que cambió (o cambiaría con `check`). */
  readonly cambios: string[];
  readonly avisos: string[];
}

function git(root: string, args: string[]): void {
  execFileSync("git", ["-C", root, ...args], { stdio: "pipe" });
}

/** Deja el registro listo para git. Con `check` no escribe ni toca el índice de git. */
export function prepararRegistroParaGit(
  root: string,
  paths: RegistryPaths,
  opciones: { readonly check?: boolean } = {},
): RegistroGitResultado {
  const check = opciones.check === true;
  const cambios: string[] = [];
  const avisos: string[] = [];
  const rutaIndice = toRelative(paths, indexPath(paths));

  const leer = (nombre: string): string =>
    existsSync(join(root, nombre)) ? readFileSync(join(root, nombre), "utf8") : "";

  const ignorePrevio = leer(".gitignore");
  const ignoreNuevo = completarGitignore(ignorePrevio, rutaIndice);
  if (ignoreNuevo !== ignorePrevio) {
    cambios.push(`.gitignore: ${rutaIndice}`);
    if (!check) atomicWrite(join(root, ".gitignore"), ignoreNuevo);
  }

  const attrsPrevio = leer(".gitattributes");
  const attrsNuevo = completarGitattributes(attrsPrevio, rutasUnibles(root));
  if (attrsNuevo !== attrsPrevio) {
    const n = attrsNuevo.split("\n").length - attrsPrevio.split("\n").length;
    cambios.push(`.gitattributes: ${n} ruta(s) con ${DRIVER}`);
    if (!check) atomicWrite(join(root, ".gitattributes"), attrsNuevo);
  }

  try {
    git(root, ["rev-parse", "--is-inside-work-tree"]);
  } catch {
    avisos.push("no es un repositorio git: no se pudo sacar el índice del control de versiones");
    return { cambios, avisos };
  }
  let rastreado = true;
  try {
    git(root, ["ls-files", "--error-unmatch", "--", rutaIndice]);
  } catch {
    rastreado = false;
  }
  if (rastreado) {
    cambios.push(`${rutaIndice}: se saca del índice de git (queda en disco; lo commitea una persona)`);
    if (!check) {
      try {
        git(root, ["rm", "--cached", "-q", "--", rutaIndice]);
      } catch (caught) {
        avisos.push(`no se pudo ejecutar git rm --cached: ${(caught as Error).message}`);
      }
    }
  }
  return { cambios, avisos };
}
