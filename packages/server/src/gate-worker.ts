/**
 * Entrada de `worker_threads` para correr un gate fuera del hilo del servidor.
 *
 * `runGate` ejecuta los comandos de verificación con `spawnSync`: en el hilo del
 * servidor congelaría toda consulta mientras dura (R-MC-004). Aquí corre el mismo
 * código de siempre (`runTicketGateEnProceso`); el servidor solo espera el
 * resultado por mensaje.
 */
import { parentPort, workerData } from "node:worker_threads";

import type { RegistryPaths } from "@valmen/engine";

import {
  type GateRunOutcome,
  type GateRunRequest,
  runTicketGateEnProceso,
} from "./gates.js";

/** Lo que el servidor le pasa al worker. */
export interface GateWorkerInput {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly gateId: string;
  readonly request: GateRunRequest;
}

/** Lo que el worker devuelve: el resultado o el error serializado. */
export type GateWorkerMessage =
  | { readonly ok: true; readonly outcome: GateRunOutcome }
  | {
      readonly ok: false;
      readonly name: string;
      readonly message: string;
      readonly exitCode?: number;
    };

if (parentPort !== null) {
  const puerto = parentPort;
  const entrada = workerData as GateWorkerInput;
  runTicketGateEnProceso(entrada.paths, entrada.ticketId, entrada.gateId, entrada.request)
    .then((outcome) =>
      puerto.postMessage({ ok: true, outcome } satisfies GateWorkerMessage),
    )
    .catch((caught: unknown) => {
      const error = caught instanceof Error ? caught : new Error(String(caught));
      const exitCode = (error as { exitCode?: unknown }).exitCode;
      puerto.postMessage({
        ok: false,
        name: error.name,
        message: error.message,
        ...(typeof exitCode === "number" ? { exitCode } : {}),
      } satisfies GateWorkerMessage);
    });
}
