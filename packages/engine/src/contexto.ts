/**
 * El contexto fijo de una sesión (los `CLAUDE.md`, el `AGENTS.md` y el índice de memoria) medido en
 * tokens, y la revisión del índice de memoria. `revisarIndice` solo lee; `aplicarRevision`
 * (`--aplicar`) archiva y acorta, y nunca borra una memoria: la deja en `archivo/`.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, parse, resolve, sep } from "node:path";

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
  return join(
    home,
    ".claude",
    "projects",
    resolve(root).replace(/[^A-Za-z0-9]/g, "-"),
    "memory",
  );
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
    if (linea.length > LINEA_CORTA_MAX)
      largas.push({ titulo, archivo, largo: linea.length });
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

export interface MemoriaArchivada {
  readonly archivo: string;
  readonly destino: string;
}

export interface MemoriaNoArchivada {
  readonly archivo: string;
  readonly motivo: string;
}

export interface ResultadoAplicar {
  readonly archivadas: readonly MemoriaArchivada[];
  readonly noArchivadas: readonly MemoriaNoArchivada[];
  readonly acortadas: number;
}

/** Recorta el gancho con «…» hasta `LINEA_CORTA_MAX`; si solo el prefijo `- [t](a.md)` ya pasa, la deja igual. */
function acortarEntrada(linea: string): string {
  if (linea.length <= LINEA_CORTA_MAX) return linea;
  const m = ENTRADA.exec(linea);
  if (m === null || m[0].length >= LINEA_CORTA_MAX) return linea;
  return `${linea.slice(0, LINEA_CORTA_MAX - 1).trimEnd()}…`;
}

/** `archivo/<subruta>`, con `-2`, `-3`… antes de la extensión si el destino ya existe. */
function destinoLibre(carpeta: string, subruta: string): string {
  const { dir, name, ext } = parse(subruta);
  for (let n = 1; ; n++) {
    const candidato = join(carpeta, dir, n === 1 ? `${name}${ext}` : `${name}-${n}${ext}`);
    if (!existsSync(candidato)) return candidato;
  }
}

function fueraDeLaMemoria(archivo: string): boolean {
  return isAbsolute(archivo) || archivo.split(/[\\/]/).includes("..");
}

/**
 * Aplica la revisión: mueve cada memoria archivable a `archivo/` (con su ruta de origen en la
 * primera línea), guarda el índice previo y reescribe el índice sin las archivadas y con las
 * entradas largas acortadas. Una memoria que falla se conserva en su lugar y sale en
 * `noArchivadas`; sin nada que cambiar no escribe ningún archivo.
 */
export function aplicarRevision(peticion: {
  readonly memoryDir: string;
  readonly indice: string;
  readonly revision: RevisionDelIndice;
  readonly fecha: string;
}): ResultadoAplicar {
  const { memoryDir, indice, revision, fecha } = peticion;
  const carpeta = join(memoryDir, "archivo");
  const archivadas: MemoriaArchivada[] = [];
  const noArchivadas: MemoriaNoArchivada[] = [];
  const hechas = new Set<string>();
  for (const { archivo } of revision.archivables) {
    if (hechas.has(archivo)) continue;
    if (fueraDeLaMemoria(archivo)) {
      noArchivadas.push({ archivo, motivo: "ruta fuera de la memoria" });
      continue;
    }
    try {
      const origen = join(memoryDir, archivo);
      const cuerpo = readFileSync(origen, "utf8");
      const destino = destinoLibre(carpeta, archivo);
      const completo = `<!-- archivado desde: ${archivo} el ${fecha} -->\n${cuerpo}`;
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, completo, { encoding: "utf8", flag: "wx" });
      if (readFileSync(destino, "utf8") !== completo)
        throw new Error("el destino no coincide");
      unlinkSync(origen);
      hechas.add(archivo);
      archivadas.push({ archivo, destino });
    } catch (caught) {
      noArchivadas.push({
        archivo,
        motivo: caught instanceof Error ? caught.message : String(caught),
      });
    }
  }
  let acortadas = 0;
  const nuevo = indice
    .split("\n")
    .filter((linea) => {
      const m = ENTRADA.exec(linea);
      return m === null || !hechas.has(m[2] ?? "");
    })
    .map((linea) => {
      const corta = ENTRADA.test(linea) ? acortarEntrada(linea) : linea;
      if (corta !== linea) acortadas += 1;
      return corta;
    })
    .join("\n");
  if (nuevo !== indice) {
    const previo = destinoLibre(carpeta, `MEMORY.antes-${fecha}.md`);
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(previo, indice, { encoding: "utf8", flag: "wx" });
    const rutaIndice = join(memoryDir, "MEMORY.md");
    const temporal = `${rutaIndice}.tmp`;
    writeFileSync(temporal, nuevo, "utf8");
    renameSync(temporal, rutaIndice);
  }
  return { archivadas, noArchivadas, acortadas };
}
