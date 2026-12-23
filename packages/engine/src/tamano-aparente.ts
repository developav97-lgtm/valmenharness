/**
 * El tamaño aparente de una carpeta: la suma de `lstat().size` de todo lo que contiene, sin seguir
 * enlaces. Lo usan la poda (`limpieza.ts`) y el retiro del worktree (`worktree.ts`) para informar
 * el espacio liberado (R-POD-004). Un error de lectura cuenta 0: medir no bloquea.
 */
import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function tamanoAparente(ruta: string): number {
  try {
    const info = lstatSync(ruta);
    if (!info.isDirectory()) return info.size;
    let total = info.size;
    for (const nombre of readdirSync(ruta)) total += tamanoAparente(join(ruta, nombre));
    return total;
  } catch {
    return 0;
  }
}
