/**
 * El registro de delegaciones vive en el checkout principal aunque se escriba desde un worktree
 * enlazado (IMPROVEMENT-ENGINE-INTEGRACION-WORKTREE-REGISTRO-20261210, H1).
 *
 * Todo corre en repositorios git temporales.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  appendDelegationEvent,
  defaultPaths,
  delegacionVivaQueCubre,
  delegationCierre,
  grantDelegation,
} from "../packages/engine/src/index.js";
import { type Laboratorio, TICKET_A, crearLaboratorio } from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  lab = undefined;
});

function conWorktreeYDelegacion(): { l: Laboratorio; wt: string; id: string } {
  const l = crearLaboratorio();
  lab = l;
  const wt = join(l.home, "wt-delegacion");
  l.git("worktree", "add", "-q", "-b", "valmen/wt-delegacion", wt);
  const d = grantDelegation({
    paths: defaultPaths(l.root),
    tickets: [TICKET_A],
    quote: "Corre el ticket",
  });
  return { l, wt, id: d.id };
}

const ruta = (raiz: string, id: string): string =>
  join(raiz, ".valmen", "delegations", `${id}.jsonl`);

describe("delegaciones desde un worktree enlazado", () => {
  it("C1: appendDelegationEvent escribe en el checkout principal, no en el worktree", () => {
    const { l, wt, id } = conWorktreeYDelegacion();
    appendDelegationEvent(wt, id, {
      kind: "note",
      ticketId: TICKET_A,
      detail: "desde el worktree",
    });
    expect(readFileSync(ruta(l.root, id), "utf8")).toContain("desde el worktree");
    expect(existsSync(join(wt, ".valmen", "delegations"))).toBe(false);
  });

  it("C2: delegationCierre y delegacionVivaQueCubre desde el worktree leen la del principal", () => {
    const { l, wt, id } = conWorktreeYDelegacion();
    expect(delegationCierre(wt, id).estado).toBe("viva");
    expect(delegacionVivaQueCubre(defaultPaths(wt), TICKET_A)?.id).toBe(id);
    appendDelegationEvent(l.root, id, { kind: "finish", ticketId: id, detail: "fin" });
    expect(delegationCierre(wt, id).estado).toBe("terminada");
    expect(delegacionVivaQueCubre(defaultPaths(wt), TICKET_A)).toBeNull();
  });
});

describe("delegaciones en un checkout normal", () => {
  it("C3: appendDelegationEvent sigue escribiendo en su propio .valmen/delegations/", () => {
    lab = crearLaboratorio();
    const d = grantDelegation({
      paths: defaultPaths(lab.root),
      tickets: [TICKET_A],
      quote: "Corre el ticket",
    });
    appendDelegationEvent(lab.root, d.id, {
      kind: "note",
      ticketId: TICKET_A,
      detail: "propio",
    });
    expect(readFileSync(ruta(lab.root, d.id), "utf8")).toContain("propio");
  });
});
