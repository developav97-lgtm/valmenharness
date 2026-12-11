/**
 * La rama de integración por feature (FEATURE-ENGINE-RAMA-POR-FEATURE-20261129, R-RAMA-001).
 *
 * Una feature con `branch:` en su frontmatter es la base de los worktrees de sus tickets: nacen de
 * ella, se integran a ella y se quitan comprobando contra ella. Sin rama, todo sigue sobre la base
 * del proyecto.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { featureBranch } from "../packages/cli/src/features.js";
import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import {
  anotarRamaDeFeature,
  createFeature,
  crearRamaDeFeature,
  defaultPaths,
  featurePath,
  readFeature,
  ramaBaseDelTicket,
} from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  TICKET_B,
  crearLaboratorio,
  procesoSimulado,
} from "./helpers/worktree-lab.js";

const RAMA = "feature/ana/ventas-pos";
const SLUG = "ventas-pos";
const CARPETA = ".claude/worktrees/ticket-uno";
const RAMA_TICKET = "valmen/ticket-uno";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  lab = undefined;
});

const GRAFO = (ticket: string): string =>
  [
    `feature: ${SLUG}`,
    "sprints:",
    "  - id: S1",
    "    goal: Ventas",
    "    tickets:",
    `      - id: ${ticket}`,
    "        title: Un ticket",
    "        depends_on: []",
    "coverage: []",
    "",
  ].join("\n");

/** Una feature con su grafo, commiteada en `main`; con `rama`, la declara y la crea. */
function laboratorioConFeature(
  opciones: { rama?: string; conGrafo?: boolean } = {},
): Laboratorio {
  const l = crearLaboratorio();
  createFeature({ root: l.root, id: SLUG, title: "Ventas POS", owner: "ana" });
  if (opciones.conGrafo !== false) {
    writeFileSync(
      join(l.root, ".valmen", "features", SLUG, "tickets.yaml"),
      GRAFO(TICKET_A),
    );
  }
  if (opciones.rama !== undefined) anotarRamaDeFeature(l.root, SLUG, opciones.rama);
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "feature");
  if (opciones.rama !== undefined) l.git("branch", opciones.rama);
  return l;
}

const opciones = (l: Laboratorio) => ({
  home: l.home,
  proceso: procesoSimulado().ejecutor,
});

function frontmatterConRama(rama: string): string {
  return readFileSync(featurePath(lab!.root, SLUG), "utf8").replace(
    /^(owner: .*)$/m,
    `$1\nbranch: ${rama}`,
  );
}

describe("branch en el frontmatter de la feature", () => {
  it("C1: una feature con branch se lee con esa rama", () => {
    lab = laboratorioConFeature();
    writeFileSync(featurePath(lab.root, SLUG), frontmatterConRama(RAMA));
    const leida = readFeature(lab.root, SLUG);
    expect(leida?.row.invalid).toBeNull();
    expect(leida?.row.branch).toBe(RAMA);
  });

  it.each([
    "valmen/ticket-uno",
    "feature/a..b",
    "feature/ana ventas",
    "feature/ana/",
    "feature/x.lock",
  ])("C2: la rama %s se rechaza al leerla", (rama) => {
    lab = laboratorioConFeature();
    writeFileSync(featurePath(lab.root, SLUG), frontmatterConRama(rama));
    expect(readFeature(lab.root, SLUG)?.row.invalid).toMatch(/branch/);
  });
});

describe("los worktrees de un ticket de una feature con rama", () => {
  it("C3: el worktree nace de la rama de la feature", () => {
    lab = laboratorioConFeature({ rama: RAMA });
    // La base del proyecto avanza después: el worktree no debe heredarlo.
    writeFileSync(join(lab.root, "solo-main.txt"), "m\n");
    lab.git("add", "-A");
    lab.git("commit", "-q", "-m", "main avanza");

    expect(ramaBaseDelTicket(lab.root, TICKET_A)).toBe(RAMA);
    const r = journeyWorktreeCommand(
      defaultPaths(lab.root),
      ["create"],
      { id: TICKET_A },
      opciones(lab),
    );
    expect(r.stderr).toBe("");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`desde ${RAMA} en`);
    expect(lab.git("rev-parse", RAMA_TICKET)).toBe(lab.git("rev-parse", RAMA));
    expect(lab.git("rev-parse", RAMA_TICKET)).not.toBe(lab.git("rev-parse", "main"));
  });

  function conTrabajoEnElWorktree(l: Laboratorio): void {
    const paths = defaultPaths(l.root);
    expect(
      journeyWorktreeCommand(paths, ["create"], { id: TICKET_A }, opciones(l)).exitCode,
    ).toBe(0);
    const wt = join(l.root, CARPETA);
    writeFileSync(join(wt, "a.txt"), "a\n");
    l.gitEn(wt, "add", "-A");
    l.gitEn(wt, "commit", "-q", "-m", "rama");
    l.git("switch", "-q", RAMA);
  }

  it("C4: integrar avanza la rama de la feature y no la base del proyecto", () => {
    lab = laboratorioConFeature({ rama: RAMA });
    conTrabajoEnElWorktree(lab);
    const mainAntes = lab.git("rev-parse", "main");
    const r = journeyWorktreeCommand(
      defaultPaths(lab.root),
      ["integrate"],
      { id: TICKET_A, conservar: true },
      opciones(lab),
    );
    expect(r.stderr).toBe("");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`integrada en ${RAMA}`);
    expect(lab.git("merge-base", "--is-ancestor", RAMA_TICKET, RAMA)).toBe("");
    expect(lab.git("rev-parse", "main")).toBe(mainAntes);
  });

  it("C5: quitar comprueba la integración contra la rama de la feature", () => {
    lab = laboratorioConFeature({ rama: RAMA });
    conTrabajoEnElWorktree(lab);
    const paths = defaultPaths(lab.root);
    // Sin integrar: la rama del ticket no está en la feature y se conserva.
    const sinIntegrar = journeyWorktreeCommand(
      paths,
      ["remove"],
      { id: TICKET_A },
      opciones(lab),
    );
    expect(sinIntegrar.exitCode).toBe(3);
    expect(sinIntegrar.stderr).toContain(`no está integrada en ${RAMA}`);

    journeyWorktreeCommand(
      paths,
      ["integrate"],
      { id: TICKET_A, conservar: true },
      opciones(lab),
    );
    const quitada = journeyWorktreeCommand(
      paths,
      ["remove"],
      { id: TICKET_A },
      opciones(lab),
    );
    expect(quitada.stderr).toBe("");
    expect(quitada.exitCode).toBe(0);
    expect(quitada.stdout).toContain(`ya estaba integrada en ${RAMA}`);
    expect(lab.git("branch", "--list", RAMA_TICKET)).toBe("");
  });
});

describe("C6: sin rama de feature, la base del proyecto", () => {
  it("una feature sin branch, un ticket sin feature y una feature inválida usan main", () => {
    lab = laboratorioConFeature();
    expect(ramaBaseDelTicket(lab.root, TICKET_A)).toBe("main");
    expect(ramaBaseDelTicket(lab.root, TICKET_B)).toBe("main");
    writeFileSync(featurePath(lab.root, SLUG), frontmatterConRama("valmen/ticket-x"));
    expect(ramaBaseDelTicket(lab.root, TICKET_A)).toBe("main");
  });

  it("create, integrate y remove operan contra main", () => {
    lab = laboratorioConFeature();
    const paths = defaultPaths(lab.root);
    const creado = journeyWorktreeCommand(
      paths,
      ["create"],
      { id: TICKET_A },
      opciones(lab),
    );
    expect(creado.exitCode).toBe(0);
    expect(creado.stdout).toContain("desde main en");
    const wt = join(lab.root, CARPETA);
    writeFileSync(join(wt, "a.txt"), "a\n");
    lab.gitEn(wt, "add", "-A");
    lab.gitEn(wt, "commit", "-q", "-m", "rama");
    const integrada = journeyWorktreeCommand(
      paths,
      ["integrate"],
      { id: TICKET_A, conservar: true },
      opciones(lab),
    );
    expect(integrada.stdout).toContain("integrada en main");
    expect(
      journeyWorktreeCommand(paths, ["remove"], { id: TICKET_A }, opciones(lab)).exitCode,
    ).toBe(0);
  });
});

describe("C7: valmen feature branch <slug>", () => {
  it("crea feature/<persona>/<slug> desde la base y la anota", () => {
    lab = laboratorioConFeature();
    const r = featureBranch(lab.root, SLUG);
    expect(r.stderr).toBe("");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(RAMA);
    expect(lab.git("rev-parse", RAMA)).toBe(lab.git("rev-parse", "main"));
    expect(readFeature(lab.root, SLUG)?.row.branch).toBe(RAMA);
    expect(readFileSync(featurePath(lab.root, SLUG), "utf8")).toMatch(
      /^owner: ana\nbranch: feature\/ana\/ventas-pos\n/m,
    );
  });

  it("usa la persona de whoami si la feature no tiene owner, y falla sin persona", () => {
    lab = crearLaboratorio();
    createFeature({ root: lab.root, id: SLUG, title: "Ventas POS" });
    lab.git("add", "-A");
    lab.git("commit", "-q", "-m", "feature");
    expect(() => crearRamaDeFeature({ root: lab!.root, slug: SLUG })).toThrow(/persona/);
    expect(lab.git("branch", "--list", "feature/*")).toBe("");
    expect(crearRamaDeFeature({ root: lab.root, slug: SLUG, persona: "luis" })).toBe(
      "feature/luis/ventas-pos",
    );
  });

  it("falla si la rama ya existe o la feature ya tiene una", () => {
    lab = laboratorioConFeature();
    lab.git("branch", RAMA);
    expect(featureBranch(lab.root, SLUG).exitCode).not.toBe(0);
    expect(readFeature(lab.root, SLUG)?.row.branch).toBeUndefined();
    lab.git("branch", "-D", RAMA);
    expect(featureBranch(lab.root, SLUG).exitCode).toBe(0);
    expect(featureBranch(lab.root, SLUG).stderr).toContain("ya declara");
  });
});
