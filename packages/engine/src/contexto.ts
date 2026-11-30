/**
 * El contexto fijo de una sesión (los `CLAUDE.md`, el `AGENTS.md` y el índice de memoria) medido en
 * tokens, y la revisión del índice de memoria. Solo lee: `valmen contexto` es una vista previa y
 * la escritura de `--aplicar` llega aparte.
 */
import { readFileSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

import { estimarTokens } from "@valmen/adapter";

/** Una entrada del índice pasa de aquí cuando es más larga que este número de caracteres. */
export const LINEA_CORTA_MAX = 150;

export interface ArchivoFijo {
  readonly ruta: string;
  readonly bytes: number;
  readonly tokens: number;
}

export interface ContextoFijo {
  readonly archivos: readonly ArchivoFijo[];
  readonly totalTokens: number;
}

/** `<home>/.claude/projects/<ruta con todo no alfanumérico como «-»>/memory`. */
export function carpetaDeMemoria(root: string, home: string): string {
  return join(home, ".claude", "projects", resolve(root).replace(/[^A-Za-z0-9]/g, "-"), "memory");
}

/** Los `CLAUDE.md` de los directorios que contienen a `root`, del más alto al más cercano. */
function antecesores(root: string, home: string): string[] {
  const raiz = resolve(root);
  const tope = resolve(home);
  const limite = raiz.startsWith(tope + sep) ? tope : sep;
  const dirs: string[] = [];
  let actual = dirname(raiz);
  for (;;) {
    dirs.unshift(actual);
    if (actual === limite || dirname(actual) === actual) break;
    actual = dirname(actual);
  }
  return dirs.map((d) => join(d, "CLAUDE.md"));
}

function medir(ruta: string): ArchivoFijo | null {
  try {
    if (!statSync(ruta).isFile()) return null;
    const bytes = statSync(ruta).size;
    return { ruta, bytes, tokens: estimarTokens(bytes) };
  } catch {
    return null;
  }
}

export function medirContextoFijo(peticion: {
  readonly root: string;
  readonly home: string;
  readonly memoryDir: string;
}): ContextoFijo {
  const { root, home, memoryDir } = peticion;
  const candidatos = [
    join(home, ".claude", "CLAUDE.md"),
    ...antecesores(root, home),
    join(root, "CLAUDE.md"),
    join(root, "AGENTS.md"),
    join(memoryDir, "MEMORY.md"),
  ];
  const vistos = new Set<string>();
  const archivos: ArchivoFijo[] = [];
  for (const ruta of candidatos) {
    if (vistos.has(ruta)) continue;
    vistos.add(ruta);
    const archivo = medir(ruta);
    if (archivo !== null) archivos.push(archivo);
  }
  return { archivos, totalTokens: archivos.reduce((suma, a) => suma + a.tokens, 0) };
}

export interface EntradaLarga {
  readonly titulo: string;
  readonly archivo: string;
  readonly largo: number;
}

export interface MemoriaArchivable {
  readonly titulo: string;
  readonly archivo: string;
  readonly motivo: string;
}

export interface RevisionDelIndice {
  readonly entradas: number;
  readonly largas: readonly EntradaLarga[];
  readonly archivables: readonly MemoriaArchivable[];
}

const ENTRADA = /^- \[([^\]]*)\]\(([^)]+)\)/;

/** Un identificador aparece en el texto como palabra completa (sin letras, dígitos ni «-» pegados). */
function nombra(texto: string, id: string): boolean {
  let desde = texto.indexOf(id);
  while (desde !== -1) {
    const antes = desde === 0 ? "" : texto.charAt(desde - 1);
    const despues = texto.charAt(desde + id.length);
    if (!/[A-Za-z0-9-]/.test(antes) && !/[A-Za-z0-9-]/.test(despues)) return true;
    desde = texto.indexOf(id, desde + 1);
  }
  return false;
}

/**
 * Revisa el texto de `MEMORY.md`: marca las entradas de más de `LINEA_CORTA_MAX` caracteres y las
 * memorias que solo describen trabajo terminado. Una memoria es archivable únicamente si su archivo
 * nombra el slug de una feature `complete` o el id de una jornada cerrada; sin ese vínculo, o con
 * un archivo ilegible, se conserva.
 */
export function revisarIndice(peticion: {
  readonly indice: string;
  readonly memoryDir: string;
  readonly featuresCompletas: readonly string[];
  readonly jornadasCerradas: readonly string[];
}): RevisionDelIndice {
  const largas: EntradaLarga[] = [];
  const archivables: MemoriaArchivable[] = [];
  let entradas = 0;
  for (const linea of peticion.indice.split("\n")) {
    const m = ENTRADA.exec(linea);
    if (m === null) continue;
    entradas += 1;
    const titulo = m[1] ?? "";
    const archivo = m[2] ?? "";
    if (linea.length > LINEA_CORTA_MAX) largas.push({ titulo, archivo, largo: linea.length });
    let cuerpo: string;
    try {
      cuerpo = readFileSync(join(peticion.memoryDir, archivo), "utf8");
    } catch {
      continue;
    }
    const feature = peticion.featuresCompletas.find((slug) => nombra(cuerpo, slug));
    if (feature !== undefined) {
      archivables.push({ titulo, archivo, motivo: `feature ${feature} completa` });
      continue;
    }
    const jornada = peticion.jornadasCerradas.find((id) => nombra(cuerpo, id));
    if (jornada !== undefined) {
      archivables.push({ titulo, archivo, motivo: `jornada ${jornada} cerrada` });
    }
  }
  return { entradas, largas, archivables };
}
