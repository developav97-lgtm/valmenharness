/**
 * El `stop` de un ticket no le quita la regla de REVIEW a los demás tickets de la delegación.
 *
 * Visto en DEL-20261215-001 (feature pruebas-por-equipo): `delegation advance` dejó un `stop` de
 * FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 y, desde ahí, el REVIEW del análisis de
 * FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 quedó «sin delegación viva» aunque
 * `delegation status` la mostraba abierta. La autorización de QA de la corrida sí vence con
 * cualquier `stop` (SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129, POINT-003): eso no cambia.
 */
import { afterEach, describe, expect, it } from "vitest";

import {
  appendDelegationEvent,
  defaultPaths,
  delegacionVivaQueCubre,
  delegationCierre,
  grantDelegation,
} from "../packages/engine/src/index.js";
import { type Laboratorio, TICKET_A, TICKET_B, crearLaboratorio } from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  lab = undefined;
});

function delegacionDeDos(): { root: string; id: string } {
  const l = crearLaboratorio();
  lab = l;
  const d = grantDelegation({
    paths: defaultPaths(l.root),
    tickets: [TICKET_A, TICKET_B],
    quote: "Corre los dos tickets",
  });
  return { root: l.root, id: d.id };
}

describe("regla de REVIEW tras el stop de un ticket", () => {
  it.each([
    { caso: "stop de A: B sigue cubierto", evento: "stop", de: "A", ticket: TICKET_B, cubierto: true },
    { caso: "stop de A: A queda para una persona", evento: "stop", de: "A", ticket: TICKET_A, cubierto: false },
    { caso: "finish: A ya no está cubierto", evento: "finish", de: "delegación", ticket: TICKET_A, cubierto: false },
    { caso: "finish: B ya no está cubierto", evento: "finish", de: "delegación", ticket: TICKET_B, cubierto: false },
  ] as const)("$caso", ({ evento, de, ticket, cubierto }) => {
    const { root, id } = delegacionDeDos();
    appendDelegationEvent(root, id, {
      kind: evento,
      ticketId: de === "A" ? TICKET_A : id,
      detail: "la compuerta plan no dejó recibo",
    });
    const d = delegacionVivaQueCubre(defaultPaths(root), ticket);
    expect(d?.id ?? null).toBe(cubierto ? id : null);
  });

  it("regresión: la autorización de QA de la corrida sigue venciendo con cualquier stop", () => {
    const { root, id } = delegacionDeDos();
    appendDelegationEvent(root, id, { kind: "stop", ticketId: TICKET_A, detail: "alto" });
    expect(delegationCierre(root, id).estado).toBe("terminada");
  });
});
