/**
 * `integrarWorktree` no se detiene por el índice de tickets regenerado en el worktree
 * (IMPROVEMENT-ENGINE-INTEGRACION-WORKTREE-REGISTRO-20261210, H2).
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  crearWorktree,
  defaultPaths,
  findAllTickets,
  indexPath,
  integrarWorktree,
  nombresDeWorktree,
  quitarWorktree,
  renderIndex,
} from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  lab = undefined;
});
const { carpeta: CARPETA } = nombresDeWorktree(TICKET_A);

function preparar(): { l: Laboratorio; wt: string; integrar: () => unknown } {
  const l = crearLaboratorio();
  lab = l;
  const paths = defaultPaths(l.root);
  writeFileSync(indexPath(paths), renderIndex(paths, findAllTickets(paths)));
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "índice");
  crearWorktree({
    paths,
    ticketId: TICKET_A,
    home: l.home,
    proceso: procesoSimulado().ejecutor,
  });
  const wt = join(l.root, CARPETA);
  mkdirSync(join(wt, "codigo"), { recursive: true });
  writeFileSync(join(wt, "codigo", "a.txt"), "a\n");
  l.gitEn(wt, "add", "codigo/a.txt");
  l.gitEn(wt, "commit", "-q", "-m", "rama: código");
  return {
    l,
    wt,
    integrar: () =>
      integrarWorktree({
        paths,
        ticketId: TICKET_A,
        home: l.home,
        proceso: procesoSimulado().ejecutor,
      }),
  };
}

describe("el índice modificado en el worktree", () => {
  it("C4: integra una rama cuyo worktree solo tiene tickets/index.md sin commit", () => {
    const { wt, integrar } = preparar();
    writeFileSync(join(wt, "tickets", "index.md"), "regenerado en el worktree\n");
    expect(() => integrar()).not.toThrow();
  });

  it("C5: cualquier otro archivo modificado sigue rechazándose", () => {
    const { wt, integrar } = preparar();
    writeFileSync(join(wt, "tickets", "index.md"), "regenerado en el worktree\n");
    writeFileSync(join(wt, "otro.txt"), "sin commit\n");
    expect(() => integrar()).toThrow(/tiene cambios sin commit/);
  });

  it("C12: tras integrar con el índice modificado, el retiro quita worktree y rama", () => {
    const { l, wt, integrar } = preparar();
    writeFileSync(join(wt, "tickets", "index.md"), "regenerado en el worktree\n");
    integrar();
    quitarWorktree({ paths: defaultPaths(l.root), ticketId: TICKET_A, home: l.home });
    expect(existsSync(wt)).toBe(false);
    expect(l.git("branch", "--list", "valmen/*")).toBe("");
  });

  it("C13: el retiro sigue frenando por un archivo distinto sin commit", () => {
    const { l, wt, integrar } = preparar();
    integrar();
    writeFileSync(join(wt, "tickets", "index.md"), "regenerado en el worktree\n");
    writeFileSync(join(wt, "otro.txt"), "sin commit\n");
    expect(() =>
      quitarWorktree({ paths: defaultPaths(l.root), ticketId: TICKET_A, home: l.home }),
    ).toThrow(/tiene cambios sin commit \(otro\.txt\)/);
    expect(existsSync(wt)).toBe(true);
  });
});
