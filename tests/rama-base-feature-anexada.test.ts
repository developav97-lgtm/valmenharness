/**
 * La base de un ticket anexado al grafo de una feature en la base del proyecto después de
 * `feature branch` (IMPROVEMENT-ENGINE-INTEGRACION-WORKTREE-REGISTRO-20261210, H4).
 *
 * Todo corre en repositorios git temporales.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  anotarRamaDeFeature,
  crearWorktree,
  createFeature,
  defaultPaths,
  ramaBaseDelTicket,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";
import {
  type Laboratorio,
  TICKET_A,
  TICKET_B,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

const RAMA = "feature/ana/ventas-pos";
const SLUG = "ventas-pos";
const TICKET_C = "FEATURE-WT-TRES-20261008";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  lab = undefined;
});

const grafo = (...tickets: string[]): string =>
  [
    `feature: ${SLUG}`,
    "sprints:",
    "  - id: S1",
    "    goal: Ventas",
    "    tickets:",
    ...tickets.flatMap((t) => [
      `      - id: ${t}`,
      "        title: Un ticket",
      "        depends_on: []",
    ]),
    "coverage: []",
    "",
  ].join("\n");

const grafoPath = (l: Laboratorio): string =>
  join(l.root, ".valmen", "features", SLUG, "tickets.yaml");

/**
 * Una feature con rama cuyo grafo solo tiene a TICKET_A; después de `feature branch` la base
 * anexa TICKET_C (registrado y listado en el grafo, solo en la base).
 */
function conTicketAnexadoEnLaBase(): Laboratorio {
  const l = crearLaboratorio();
  createFeature({ root: l.root, id: SLUG, title: "Ventas POS", owner: "ana" });
  writeFileSync(grafoPath(l), grafo(TICKET_A));
  anotarRamaDeFeature(l.root, SLUG, RAMA);
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "feature");
  l.git("branch", RAMA);
  writeFixtureTicket(l.root, {
    id: TICKET_C,
    workflowStatus: "approved",
    type: "FEATURE",
    module: "WT",
  });
  writeFileSync(grafoPath(l), grafo(TICKET_A, TICKET_C));
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "anexa el ticket C a la feature en la base");
  return l;
}

describe("ramaBaseDelTicket con un ticket anexado en la base", () => {
  it("C8: devuelve la rama de la feature aunque el grafo del árbol actual no lo liste", () => {
    lab = conTicketAnexadoEnLaBase();
    lab.git("switch", "-q", RAMA); // el árbol de trabajo tiene el grafo sin el ticket C
    expect(ramaBaseDelTicket(lab.root, TICKET_C)).toBe(RAMA);
  });

  it("C9: un ticket sin feature usa la base del proyecto y uno ya presente en su grafo, la rama", () => {
    lab = conTicketAnexadoEnLaBase();
    lab.git("switch", "-q", RAMA);
    expect(ramaBaseDelTicket(lab.root, TICKET_B)).toBe("main");
    expect(ramaBaseDelTicket(lab.root, TICKET_A)).toBe(RAMA);
  });

  it("C10: crearWorktree falla indicando traer la base del proyecto a la rama de la feature", () => {
    lab = conTicketAnexadoEnLaBase();
    expect(() =>
      crearWorktree({
        paths: defaultPaths(lab!.root),
        ticketId: TICKET_C,
        home: lab!.home,
        proceso: procesoSimulado().ejecutor,
      }),
    ).toThrow(new RegExp(`trae main a ${RAMA.replaceAll("/", "\\/")} \\(merge\\)`));
  });
});
