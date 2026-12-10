/**
 * Copia de lectura del texto de un archivo, validada por su firma en disco.
 *
 * Solo la usan las vistas de solo lectura: las mutaciones siguen leyendo de
 * disco. La firma es `mtimeMs+size+ino+ctimeMs`; un archivo modificado hace
 * menos de 2 s no se reutiliza (regla «racy»: dos escrituras del mismo tamaño
 * en la misma resolución del reloj tendrían la misma firma).
 */
import { readFileSync, statSync } from "node:fs";

const VENTANA_RACY_MS = 2000;

interface Entrada {
  readonly firma: string;
  readonly texto: string;
}

const COPIA = new Map<string, Entrada>();

/** Lee el texto de `ruta`; reutiliza la copia si el archivo no cambió. */
export function leerTextoEnCopia(ruta: string): string {
  const info = statSync(ruta);
  const firma = `${info.mtimeMs}:${info.size}:${info.ino}:${info.ctimeMs}`;
  const previa = COPIA.get(ruta);
  const estable = Date.now() - info.mtimeMs > VENTANA_RACY_MS;
  if (previa !== undefined && estable && previa.firma === firma) return previa.texto;
  const texto = readFileSync(ruta, "utf8");
  COPIA.set(ruta, { firma, texto });
  return texto;
}
