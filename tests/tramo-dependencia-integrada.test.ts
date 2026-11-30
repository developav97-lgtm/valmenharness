/**
 * El plan y el brief del tramo cuentan solo la dependencia entregada e integrada
 * (FEATURE-ENGINE-TRAMO-DEPENDENCIA-INTEGRADA-20261129, R-DEP-001 y R-DEP-002).
 *
 * Proyecto y repositorio git temporales: la rama `valmen/ticket-<slug>` de la dependencia se crea
 * de verdad, al día con `main` (integrada) o con un commit que `main` no tiene.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  createJourney,
  leerRelevo,
  planDeTramosDeFeature,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "tramo-dep-lab";
const SLUG = "f";
const JOR = "JOR-20261129";
/** A es la dependencia (rama `valmen/ticket-alfa`) y B su dependiente en el tramo siguiente. */
const A = "FEATURE-TRAMODEP-ALFA-20261129";
const B = "FEATURE-TRAMODEP-BETA-20261129";

let home: string;
let root: string;
const ruta = (...partes: string[]): string => join(root, ...partes);
const proyecto = () => resolveAuthorizedProject({ projectId, home });
const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

function ticket(id: string, estado: string): void {
  writeFixtureTicket(root, { id, workflowStatus: "approved", type: "FEATURE", module: "TRAMODEP" });
  const archivo = ruta("tickets", "2026", id, "ticket.md");
  writeFileSync(
    archivo,
    readFileSync(archivo, "utf8").replace(/^workflow_status: .*$/m, `workflow_status: ${estado}`),
    "utf8",
  );
}

/** A en el sprint S1 y B, que depende de A, en el S2. */
function escribirFeature(): void {
  mkdirSync(ruta(".valmen", "features", SLUG, "spec", "x"), { recursive: true });
  writeFileSync(
    ruta(".valmen", "features", SLUG, "tickets.yaml"),
    [
      `feature: ${SLUG}`,
      "sprints:",
      "  - id: S1",
      "    goal: Meta",
      "    tickets:",
      `      - id: ${A}`,
      "        title: A",
      "        depends_on: []",
      "  - id: S2",
      "    goal: Meta",
      "    tickets:",
      `      - id: ${B}`,
      "        title: B",
      "        depends_on:",
      `          - ${A}`,
      "coverage:",
      "  - requirement: R-TRAMODEP-X",
      "    covered_by:",
      `      - ${A}`,
      "gaps: []",
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    ruta(".valmen", "features", SLUG, "feature.md"),
    `---\nschema_version: 2\nid: ${SLUG}\ntitle: ${SLUG}\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# ${SLUG}\n`,
    "utf8",
  );
  writeFileSync(
    ruta(".valmen", "features", SLUG, "spec", "x", "spec.md"),
    "### Requirement: R-TRAMODEP-X — El sistema DEBE contar\n\nTexto.\n",
    "utf8",
  );
}

/** El estado de A y su rama: al día con `main` o con un commit fuera de ella. */
function escenario(estadoDeA: string, rama: "integrada" | "sin-integrar"): void {
  ticket(A, estadoDeA);
  ticket(B, "approved");
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@t");
  git("config", "user.name", "t");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  if (rama === "integrada") git("branch", "valmen/ticket-alfa");
  else {
    git("checkout", "-q", "-b", "valmen/ticket-alfa");
    git("commit", "-q", "--allow-empty", "-m", "trabajo de la dependencia");
    git("checkout", "-q", "main");
  }
}

/** El plan con un ticket por tramo: A en el 1 y B en el 2. */
const plan = () =>
  planDeTramosDeFeature(proyecto(), SLUG, {
    concurrencia: 3,
    incluirCerrados: true,
    topes: { tickets: 1 },
    worktrees: [],
  });

/** El brief del tramo 2, con el relevo del 1 ya escrito. */
function brief(): string {
  mkdirSync(ruta(".valmen", "journeys", JOR), { recursive: true });
  const { particion } = plan();
  const guardado = {
    esquema: 1,
    jornada: JOR,
    feature: SLUG,
    tramo: 1,
    escritoEn: "2026-11-29T12:00:00.000Z",
    ventanaDesde: "2026-11-29T10:00:00.000Z",
    tickets: { cerrados: [], entregados: [], bloqueados: [], pendientes: [] },
    worktrees: [],
    avisoWorktrees: null,
    delegacion: null,
    decisionesDelPo: [],
    decisionesDelAgente: [],
    lecciones: [],
    pendientesDelPo: [],
    plan: {
      total: 2,
      tramos: particion.tramos.map((t) => ({
        tickets: [...t.tickets],
        olas: t.olas,
        tokens: t.tokens,
        sprints: [...t.sprints],
      })),
    },
  };
  writeFileSync(ruta(".valmen", "journeys", JOR, "tramo-1.json"), JSON.stringify(guardado), "utf8");
  return leerRelevo({ project: proyecto(), journeyId: JOR }).texto;
}

/** El texto de un apartado `## <nombre>` del brief, hasta el siguiente. */
function apartado(texto: string, nombre: string): string {
  const desde = texto.indexOf(`## ${nombre}\n`);
  expect(desde, nombre).toBeGreaterThanOrEqual(0);
  const resto = texto.slice(desde + 3);
  const hasta = resto.indexOf("\n## ");
  return hasta < 0 ? resto : resto.slice(0, hasta);
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "valmen-tramodep-"));
  root = join(home, "proyecto");
  mkdirSync(join(home, ".valmen"), { recursive: true });
  mkdirSync(ruta(".valmen", "memory"), { recursive: true });
  writeFileSync(
    join(home, ".valmen", "bindings.local.yaml"),
    `schema-version: 1\nmachine-id: qa\nprojects:\n  ${projectId}:\n    root: ${root}\n`,
  );
  writeFileSync(ruta(".valmen", "config.yaml"), `project-id: ${projectId}\n`, "utf8");
  escribirFeature();
});

afterEach(() => rmSync(home, { recursive: true, force: true }));

function jornada(): void {
  createJourney(proyecto(), {
    revisionId: "rev-1",
    journeyId: JOR,
    occurredAt: "2026-11-29T10:00:00.000Z",
    tickets: [A, B].map((ticketId, i) => ({
      ticketId,
      order: i + 1,
      priority: i + 1,
      dependsOn: [] as string[],
      start: { condition: "dependencies" as const },
      authorizationIds: [] as string[],
    })),
  });
}

describe("el brief del tramo siguiente (R-DEP-001, R-DEP-002)", () => {
  it("C1: lista como listo al ticket cuya dependencia está entregada e integrada", () => {
    escenario("awaiting_user_tests", "integrada");
    jornada();
    const texto = brief();
    expect(apartado(texto, "Listos para empezar")).toContain(B);
    expect(apartado(texto, "En espera")).not.toContain(B);
  });

  it("C2: nombra la dependencia como cumplida y a la espera de la prueba del PO", () => {
    escenario("awaiting_user_tests", "integrada");
    jornada();
    expect(apartado(brief(), "Listos para empezar")).toContain(
      `${A} cumplida, espera prueba del PO`,
    );
  });

  it("C3: deja en espera por «falta integrar» al ticket con la dependencia sin integrar", () => {
    escenario("awaiting_user_tests", "sin-integrar");
    jornada();
    const texto = brief();
    expect(apartado(texto, "En espera")).toMatch(new RegExp(`${B}: falta integrar en main`));
    expect(apartado(texto, "Listos para empezar")).not.toContain(B);
  });

  it("C4: deja en espera por «falta entregar» al ticket con la dependencia en in_progress", () => {
    escenario("in_progress", "integrada");
    jornada();
    const texto = brief();
    expect(apartado(texto, "En espera")).toMatch(new RegExp(`${B}: falta entregar`));
    expect(apartado(texto, "Listos para empezar")).not.toContain(B);
  });
});

describe("el plan de tramos (R-DEP-001, R-DEP-002)", () => {
  it("C5: muestra como listo al ticket cuya dependencia está entregada e integrada", () => {
    escenario("awaiting_user_tests", "integrada");
    const { texto } = plan();
    expect(texto).toMatch(new RegExp(`Listos: .*${B}`));
    expect(texto).not.toMatch(new RegExp(`En espera: .*${B}`));
  });

  it("C6: muestra en espera por «falta integrar» al ticket con la dependencia sin integrar", () => {
    escenario("awaiting_user_tests", "sin-integrar");
    const { texto } = plan();
    expect(texto).toMatch(new RegExp(`En espera: ${B} \\(falta integrar en main\\)`));
    expect(texto).not.toMatch(new RegExp(`Listos: .*${B}`));
  });

  it("C7: el JSON trae listos y enEspera por tramo y conserva el esquema 1 y los campos previos", () => {
    escenario("awaiting_user_tests", "sin-integrar");
    const { json } = plan();
    expect(json.esquema).toBe(1);
    const [uno, dos] = json.tramos;
    // A ya está entregada: no empieza, y no figura en ninguna lista.
    expect(uno?.listos).toEqual([]);
    expect(uno?.enEspera).toEqual([]);
    expect(dos?.listos).toEqual([]);
    expect(dos?.enEspera).toEqual([{ ticketId: B, falta: "integrar", dependencias: [A] }]);
    for (const campo of [
      "numero",
      "tickets",
      "olas",
      "tokens",
      "duracionMs",
      "tokensSubagentes",
      "costeUsd",
      "calibrado",
      "sprints",
    ])
      expect(dos, campo).toHaveProperty(campo);
    expect(json).toHaveProperty("avisos");
    expect(json).toHaveProperty("calibracion");
  });
});
