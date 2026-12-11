/**
 * POINT-003: integrar un worktree en un proyecto donde `tickets/index.md` está ignorado por git
 * (lo deja así `valmen sync`). Repositorios de laboratorio en carpetas temporales.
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
  renderIndex,
} from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

let lab: Laboratorio | undefined;
afterEach(() => lab?.limpiar());

const { carpeta: CARPETA } = nombresDeWorktree(TICKET_A);

function preparar(ignorado: boolean) {
  lab = crearLaboratorio();
  const l = lab;
  const paths = defaultPaths(l.root);
  writeFileSync(indexPath(paths), renderIndex(paths, findAllTickets(paths)));
  if (ignorado) {
    writeFileSync(
      join(l.root, ".gitignore"),
      "node_modules/\ndist/\n.claude/\ntickets/index.md\n",
    );
    l.git("add", "-A");
  } else {
    l.git("add", "-A");
  }
  l.git("commit", "-q", "-m", "registro");
  crearWorktree({
    paths,
    ticketId: TICKET_A,
    home: l.home,
    proceso: procesoSimulado().ejecutor,
  });
  const wt = join(l.root, CARPETA);
  const commitEnRama = (ruta: string, contenido: string): void => {
    mkdirSync(join(wt, ruta, ".."), { recursive: true });
    writeFileSync(join(wt, ruta), contenido);
    l.gitEn(wt, "add", "-A");
    l.gitEn(wt, "commit", "-q", "-m", `rama: ${ruta}`);
  };
  const commitEnMain = (ruta: string, contenido: string): void => {
    mkdirSync(join(l.root, ruta, ".."), { recursive: true });
    writeFileSync(join(l.root, ruta), contenido);
    l.git("add", "-A");
    l.git("commit", "-q", "-m", `main: ${ruta}`);
  };
  const integrar = () =>
    integrarWorktree({
      paths,
      ticketId: TICKET_A,
      home: l.home,
      proceso: procesoSimulado().ejecutor,
    });
  return { l, paths, commitEnRama, commitEnMain, integrar };
}

describe("integrar con tickets/index.md ignorado por git (POINT-003)", () => {
  it("avance directo: integra, regenera el índice en disco y no lo agrega", () => {
    const e = preparar(true);
    e.commitEnRama("codigo/a.txt", "a\n");
    const r = e.integrar();
    expect(r.modo).toBe("avance-directo");
    expect(existsSync(indexPath(e.paths))).toBe(true);
    expect(e.l.git("ls-files", "tickets/index.md")).toBe("");
    expect(e.l.git("status", "--porcelain")).toBe("");
  });

  it("merge: integra sin agregar el índice ignorado", () => {
    const e = preparar(true);
    e.commitEnRama("codigo/a.txt", "a\n");
    e.commitEnMain("codigo/b.txt", "b\n");
    const r = e.integrar();
    expect(r.modo).toBe("merge");
    expect(e.l.git("ls-files", "tickets/index.md")).toBe("");
    expect(e.l.git("status", "--porcelain")).toBe("");
  });

  it("con el índice rastreado el comportamiento no cambia: se commitea", () => {
    const e = preparar(false);
    e.commitEnRama("codigo/a.txt", "a\n");
    e.integrar();
    expect(e.l.git("ls-files", "tickets/index.md")).toBe("tickets/index.md");
    expect(e.l.git("status", "--porcelain")).toBe("");
  });
});
