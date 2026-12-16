/**
 * El punto que abre un recheck de `qa-mechanical` en rojo (feature mejoras-corrida-pruebas, S2).
 *
 * Tras la entrega, `valmen gate qa-mechanical --recheck` vuelve a correr los comandos de los
 * criterios sin mover el ticket. Si fallan, el hallazgo queda en el ticket como un punto abierto
 * —lo que `valmen resume` nombra— y no solo en el recibo. Un rojo repetido sobre el mismo árbol no
 * abre un punto doble: el título —sin «: », que el contrato no admite en un escalar plano— lleva el árbol y se deduplica por él.
 */
import { parseTicket } from "@valmen/core";
import type { GateReceipt } from "@valmen/gate";

import { addPoint } from "./append.js";
import { type RegistryPaths, findTicket } from "./discovery.js";

/** Los estados de un punto que todavía pide trabajo. */
const ABIERTOS = new Set(["open", "analyzed", "in_progress", "awaiting_retest"]);
/** Cuánto de la cola de cada salida entra al punto: es un aviso, no la evidencia (esa vive en el recibo). */
const COLA = 240;

/** Una sola línea segura: el punto no admite saltos de línea ni el separador de tablas. */
function enUnaLinea(texto: string, tope: number): string {
  const limpio = texto.replace(/[\r\n\0|]+/g, " ").replace(/\s+/g, " ").trim();
  return limpio.length > tope ? `…${limpio.slice(-tope)}` : limpio;
}

export function tituloDeRecheck(receipt: GateReceipt): string {
  const origen = receipt.testedTree?.hash ?? receipt.stateHash;
  const hex = origen.replace(/^sha256:/, "").slice(0, 12);
  return `Recheck de qa-mechanical en rojo (árbol ${hex})`;
}

/**
 * Abre el punto del recheck en rojo y devuelve una línea para la salida de la compuerta.
 * Nunca lanza: el recibo ya está escrito y un fallo del punto (por ejemplo el máximo) se avisa.
 */
export function abrirPuntoDeRecheck(
  paths: RegistryPaths,
  ticketId: string,
  receipt: GateReceipt,
): string {
  const titulo = tituloDeRecheck(receipt);
  try {
    const ticket = findTicket(paths, ticketId);
    if (ticket !== undefined) {
      const existente = parseTicket(ticket.text).blocks.Puntos.find(
        (punto) => punto["title"] === titulo && ABIERTOS.has(String(punto["status"])),
      );
      if (existente !== undefined) {
        return `Recheck en rojo: ya existe el punto ${String(existente["id"])} para este árbol.`;
      }
    }
    const fallidos = (receipt.commandResults ?? []).filter((resultado) => !resultado.passed);
    const actual =
      fallidos.length === 0
        ? "La compuerta no aprobó el recheck; el motivo está en el recibo."
        : fallidos
            .map(
              (r) =>
                `${enUnaLinea(r.invocation, 160)} salió con ${r.exitCode} (esperado ${r.expectedExitCode}): ` +
                enUnaLinea(`${r.stderr} ${r.stdout}`, COLA),
            )
            .join(" ; ");
    const id = addPoint({
      paths,
      ticketId,
      title: titulo,
      severity: "high",
      actual: enUnaLinea(actual, 1500),
      expected: "cada criterio con comando sale con su código esperado",
      affectedFiles: [],
    });
    return `Recheck en rojo: se abrió el punto ${id}.`;
  } catch (caught) {
    return `Recheck en rojo: no se pudo abrir el punto (${(caught as Error).message}); el recibo quedó escrito.`;
  }
}
