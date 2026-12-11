/**
 * Una línea ilegible en el registro de una delegación no tumba la vista Corrida.
 *
 * Caso real (SaiOpenCloud, 2026-12-10): `.valmen/delegations/DEL-20261209-002.jsonl` tiene un
 * evento `stop` cuyo texto quedó partido por un salto de línea sin escapar. `GET
 * /api/corrida/resumen` respondía 400 «Unterminated string in JSON at position 228» y la corrida
 * no cargaba. El registro es append-only: no se reescribe, se lee saltando lo ilegible.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { delegationEvents, readDelegation } from "../packages/engine/src/index.js";
import { leerResumenDeCorrida } from "../packages/server/src/resumen-corrida.js";
import { crearEntornoOla, type EntornoOla } from "./helpers/ola.js";

const ID = "DEL-20261209-002";
const GRANT = JSON.stringify({
  kind: "grant",
  id: ID,
  at: "2026-12-09T11:03:01.703Z",
  actor: "PO",
  quote: "frase",
  scope: { feature: "nora-chat-pantallazo", tickets: [] },
});
// Un evento con un salto de línea literal dentro del texto: dos líneas que no son JSON.
const PARTIDO =
  '{"kind":"stop","ticketId":"FEATURE-X-20261207","detail":"la compuerta plan no dejó recibo.\n' +
  'No se llamó al evaluador.","at":"2026-12-09T13:17:06.161Z"}';
const NOTA = JSON.stringify({
  kind: "note",
  ticketId: "FEATURE-X-20261207",
  detail: "sigue",
  at: "2026-12-09T14:00:00.000Z",
});

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
  const dir = join(entorno.root, ".valmen", "delegations");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${ID}.jsonl`), `${GRANT}\n${PARTIDO}\n${NOTA}\n`, "utf8");
});
afterEach(() => entorno.limpiar());

describe("delegación con una línea ilegible", () => {
  it("readDelegation lee el grant aunque una línea posterior no sea JSON", () => {
    expect(readDelegation(entorno.root, ID)?.scope.feature).toBe("nora-chat-pantallazo");
  });

  it("delegationEvents devuelve los eventos legibles y salta los ilegibles", () => {
    const eventos = delegationEvents(entorno.root, ID);
    expect(eventos.map((e) => e.kind)).toEqual(["note"]);
  });

  it("el resumen de la corrida no falla por esa delegación", () => {
    expect(() =>
      leerResumenDeCorrida(entorno.root, {
        project: entorno.project(),
        paths: entorno.project().paths,
        home: entorno.home,
      }),
    ).not.toThrow();
  });
});
