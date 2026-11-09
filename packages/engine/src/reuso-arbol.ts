/**
 * Reutilización de un `qa-mechanical` aprobado sobre el mismo árbol y los mismos comandos
 * (R-QAG-003).
 *
 * La huella la calcula `hashReuseKey` del paquete `gate`; acá solo se arma su entrada y se busca,
 * entre los recibos del registro de todos los tickets, el más reciente que la guarde y sea
 * reutilizable. Un recibo sin `reuseKey` (los de antes de este campo, o los de un árbol que cambió
 * mientras corrían los comandos) nunca se reutiliza.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import {
  type CommandCheckSpec,
  type GateReceipt,
  esReutilizable,
  hashReuseKey,
} from "@valmen/gate";

import { type RegistryPaths } from "./discovery.js";
import { currentReceipts, readReceipts } from "./receipts.js";

/** La huella de reutilización: árbol, comandos de los criterios y preparación del ambiente. */
export function huellaDeReuso(
  arbol: string,
  comandos: readonly CommandCheckSpec[],
  preparacion: readonly string[],
): string {
  return hashReuseKey({ tree: arbol, commands: comandos, setup: preparacion });
}

/**
 * El recibo reutilizable de `qa-mechanical` con esa huella, de cualquier ticket del registro;
 * si hay varios, el de `decidedAt` más reciente (D-004).
 */
export function buscarReciboReutilizable(
  paths: RegistryPaths,
  huella: string,
): GateReceipt | undefined {
  const carpeta = join(paths.root, ".valmen", "receipts");
  let archivos: string[];
  try {
    archivos = readdirSync(carpeta).filter((nombre) => nombre.endsWith(".jsonl"));
  } catch {
    return undefined;
  }
  let mejor: GateReceipt | undefined;
  for (const archivo of archivos) {
    // Descarte por texto: solo se parsean los registros que mencionan la huella.
    let texto: string;
    try {
      texto = readFileSync(join(carpeta, archivo), "utf8");
    } catch {
      continue;
    }
    if (!texto.includes(huella)) continue;
    const ticketId = archivo.slice(0, -".jsonl".length);
    for (const recibo of currentReceipts(readReceipts(paths, ticketId))) {
      if (!esReutilizable(recibo) || recibo.reuseKey !== huella) continue;
      if (mejor === undefined || recibo.decidedAt > mejor.decidedAt) mejor = recibo;
    }
  }
  return mejor;
}
