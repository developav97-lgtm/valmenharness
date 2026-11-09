/**
 * La cadencia de la suite y del E2E al cerrar el sprint (R-SPR-002, R-E2N-001): el siguiente paso
 * de la jornada pide la suite completa cuando un sprint queda entregado e integrado, el E2E del
 * sprint mientras el grafo siga abierto y el E2E final solo con el grafo entero entregado. La ola
 * espera al sprint siguiente hasta que la suite y el E2E del sprint cerrado estén anexados.
 *
 * Todo corre sobre un registro temporal; solo C3 usa un repositorio git real.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyNextCommand } from "../packages/cli/src/commands.js";
import { EXIT_OK } from "../packages/core/src/index.js";
import {
  calcularOlaDeJornada,
  readJourneys,
  siguientePasoDeJornada,
  worktreeDelTicket,
  type PasoDeJornada,
} from "../packages/engine/src/index.js";
import {
  crearEntornoOla,
  crearJornada,
  enJornada,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const JORNADA = "dia";
const A = "FEATURE-JOURNEY-ALFA-20261023";
const B = "FEATURE-JOURNEY-BETA-20261023";
const C = "FEATURE-JOURNEY-GAMMA-20261023";
const X1 = "FEATURE-JOURNEY-SUELTO-20261023";
const X2 = "FEATURE-JOURNEY-OTRO-20261023";
const AHORA = () => new Date("2026-10-08T13:00:00.000Z");

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

const rutaDe = (id: string): string =>
  join(entorno.root, "tickets", id.slice(-8, -4), id, "ticket.md");

function conEvidencias(id: string, kinds: readonly string[]): void {
  const texto = readFileSync(rutaDe(id), "utf8");
  const antes = "## Evidencia\n\n```json\n[]\n```";
  expect(texto).toContain(antes);
  const entradas = kinds.map((kind, i) => ({
    id: `EVIDENCE-00${i + 1}`,
    date: "2026-10-23",
    kind,
    description: "Corrida de prueba",
    reference: `commit:${"b".repeat(40)}`,
    point_id: null,
  }));
  writeFileSync(
    rutaDe(id),
    texto.replace(
      antes,
      `## Evidencia\n\n\`\`\`json\n${JSON.stringify(entradas, null, 2)}\n\`\`\``,
    ),
    "utf8",
  );
}

/** La feature `kardex` de dos sprints: S1 trae A y B; S2, C, que depende de B. */
function conFeature(): void {
  const carpeta = join(entorno.root, ".valmen", "features", "kardex");
  mkdirSync(join(carpeta, "spec", "inventario"), { recursive: true });
  writeFileSync(
    join(carpeta, "feature.md"),
    "---\nschema_version: 2\nid: kardex\ntitle: Kardex\nstate: decomposed\ncreated: 2026-10-05\nupdated: 2026-10-05\n---\n\n# Kardex\n",
    "utf8",
  );
  writeFileSync(
    join(carpeta, "spec", "inventario", "spec.md"),
    "### Requirement: R-INV-001 — El sistema DEBE hacer 1\n\nTexto.\n",
    "utf8",
  );
  const ticket = (id: string, dep: string[]): string[] => [
    `      - id: ${id}`,
    `        title: ${id}`,
    `        depends_on: [${dep.join(", ")}]`,
  ];
  writeFileSync(
    join(carpeta, "tickets.yaml"),
    [
      "feature: kardex",
      "sprints:",
      "  - id: S1",
      "    goal: Base",
      "    tickets:",
      ...ticket(A, []),
      ...ticket(B, []),
      "  - id: S2",
      "    goal: Reportes",
      "    tickets:",
      ...ticket(C, [B]),
      "coverage:",
      "  - requirement: R-INV-001",
      "    covered_by:",
      `      - ${A}`,
      "gaps: []",
      "",
    ].join("\n"),
    "utf8",
  );
}

function configurar(extra: string): void {
  writeFileSync(
    join(entorno.root, ".valmen", "config.yaml"),
    `project-id: ola-lab\n${extra}`,
    "utf8",
  );
}

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: entorno.root, encoding: "utf8" }).trim();
}

function ola() {
  return calcularOlaDeJornada({
    project: entorno.project(),
    journeyId: JORNADA,
    worktrees: [],
    ahora: AHORA,
  });
}

function siguiente(): { pasos: readonly PasoDeJornada[]; avisos: readonly string[] } {
  const project = entorno.project();
  const journey = readJourneys(project).find((j) => j.journeyId === JORNADA);
  if (journey === undefined) throw new Error("la jornada de la prueba no existe");
  return siguientePasoDeJornada({ project, journey, ola: ola() });
}
const tipos = (): string[] => siguiente().pasos.map((p) => p.tipo);
const paso = (tipo: string): PasoDeJornada | undefined =>
  siguiente().pasos.find((p) => p.tipo === tipo);

/** A y B en el estado dado y C sin entregar; la jornada trae solo A y B. */
function sprintUnoEn(a: string, b: string): void {
  conFeature();
  ticketEn(entorno.root, A, a);
  ticketEn(entorno.root, B, b);
  ticketEn(entorno.root, C, "approved");
  crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);
}

describe("R-SPR-002: la suite al cerrar el sprint", () => {
  it("C1: con parte del sprint entregado no hay paso suite", () => {
    sprintUnoEn("awaiting_user_tests", "approved");
    expect(tipos()).not.toContain("suite");
  });

  it("C2: con el sprint entregado e integrado el paso suite nombra sus tickets abiertos", () => {
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    const suite = paso("suite");
    expect(suite?.feature).toBe("kardex");
    expect(suite?.tickets).toEqual([A, B]);
    expect(suite?.sprints).toEqual(["S1"]);
    expect(suite?.texto).toContain("--kind x-suite");
  });

  it("C3: un ticket entregado con la rama sin integrar deja el sprint sin paso suite", () => {
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    git("init", "-q", "-b", "main");
    git("config", "user.email", "t@t");
    git("config", "user.name", "t");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    git("checkout", "-q", "-b", worktreeDelTicket(entorno.root, B).rama);
    git("commit", "-q", "--allow-empty", "-m", "trabajo de B");
    git("checkout", "-q", "main");
    // La ola agotada puede pedir su propia suite (sin feature); el sprint no.
    expect(siguiente().pasos.filter((p) => p.tipo === "suite" && p.feature === "kardex")).toEqual([]);
  });

  it("C4: con full-suite-commands declarada el paso nombra esos comandos", () => {
    configurar("full-suite-commands:\n  - npx vitest run\n  - make e2e\n");
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    const texto = paso("suite")?.texto ?? "";
    expect(texto).toContain("`npx vitest run` · `make e2e`");
  });

  it("C5: sin full-suite-commands el paso nombra npx vitest run", () => {
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    expect(paso("suite")?.texto).toContain("`npx vitest run`");
  });

  it("C6: el ticket con x-suite no aparece en el paso suite", () => {
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    conEvidencias(A, ["x-suite"]);
    expect(paso("suite")?.tickets).toEqual([B]);
  });

  it("C7: con el sprint cerrado sin x-suite la ola deja en espera al ticket del sprint siguiente", () => {
    conFeature();
    ticketEn(entorno.root, A, "awaiting_user_tests");
    ticketEn(entorno.root, B, "awaiting_user_tests");
    ticketEn(entorno.root, C, "approved");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2), enJornada(C, 3)]);
    const espera = ola().enEspera.find((e) => e.ticketId === C);
    expect(espera?.motivo).toBe("sprint");
    expect(espera?.detalle).toContain("S1");
    expect(ola().listos.map((l) => l.ticketId)).not.toContain(C);
  });

  it("C8: con x-suite y x-e2e-sprint anexadas la ola ofrece como listo al ticket del sprint siguiente", () => {
    conFeature();
    ticketEn(entorno.root, A, "awaiting_user_tests");
    ticketEn(entorno.root, B, "awaiting_user_tests");
    ticketEn(entorno.root, C, "approved");
    conEvidencias(A, ["x-suite", "x-e2e-sprint"]);
    conEvidencias(B, ["x-suite", "x-e2e-sprint"]);
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2), enJornada(C, 3)]);
    expect(ola().listos.map((l) => l.ticketId)).toEqual([C]);
  });

  it("C13: con tickets sueltos y la ola agotada el paso suite sustituye al reporte", () => {
    ticketEn(entorno.root, X1, "awaiting_user_tests");
    ticketEn(entorno.root, X2, "awaiting_user_tests");
    crearJornada(entorno, [enJornada(X1, 1), enJornada(X2, 2)]);
    const resultado = siguiente().pasos;
    expect(resultado.map((p) => p.tipo)).toEqual(["suite"]);
    expect(resultado[0]?.feature).toBeNull();
    expect(resultado[0]?.tickets).toEqual([X1, X2]);
  });

  it("C14: con la suite anexada en cada entregado el siguiente paso es el reporte", () => {
    ticketEn(entorno.root, X1, "awaiting_user_tests");
    ticketEn(entorno.root, X2, "awaiting_user_tests");
    conEvidencias(X1, ["x-suite"]);
    conEvidencias(X2, ["x-suite"]);
    crearJornada(entorno, [enJornada(X1, 1), enJornada(X2, 2)]);
    expect(tipos()).toEqual(["reporte"]);
  });
});

describe("R-E2N-001: el E2E por sprint y el final de la feature", () => {
  it("C9: al cerrarse un sprint que no es el último hay paso e2e-sprint", () => {
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    const e2e = paso("e2e-sprint");
    expect(e2e?.tickets).toEqual([A, B]);
    expect(e2e?.texto).toContain("--kind x-e2e-sprint");
  });

  it("C10: con un sprint posterior del grafo sin entregar no hay paso e2e de la feature", () => {
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    expect(tipos()).not.toContain("e2e");
  });

  function grafoEntregado(): void {
    conFeature();
    for (const id of [A, B, C]) ticketEn(entorno.root, id, "awaiting_user_tests");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2), enJornada(C, 3)]);
  }

  it("C11: con todo el grafo entregado e integrado hay paso e2e con x-e2e", () => {
    grafoEntregado();
    const e2e = paso("e2e");
    expect(e2e?.tickets).toEqual([A, B, C]);
    expect(e2e?.texto).toContain("--kind x-e2e ");
  });

  it("C12: con todo el grafo entregado no hay paso e2e-sprint", () => {
    grafoEntregado();
    expect(tipos()).not.toContain("e2e-sprint");
  });
});

describe("config inválida", () => {
  const invalida = "full-suite-commands:\n  a: b\n";

  it("C15: un full-suite-commands inválido deja un aviso que nombra la clave", () => {
    configurar(invalida);
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    const resultado = siguiente();
    expect(resultado.avisos.join("\n")).toContain("full-suite-commands");
    expect(resultado.pasos.map((p) => p.tipo)).not.toContain("suite");
  });

  it("C16: con un full-suite-commands inválido journey next --wave sale con código 0", () => {
    configurar(invalida);
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    const salida = journeyNextCommand(
      { project: "ola-lab", wave: true as const, journey: JORNADA },
      { home: entorno.home, ahora: AHORA },
    );
    expect(salida.exitCode).toBe(EXIT_OK);
    expect(salida.stdout).toContain("full-suite-commands");
  });
});

describe("POINT-001: el texto del paso suite concuerda en número", () => {
  it("con dos sprints cerrados dice «Cerraron los sprints»", () => {
    conFeature();
    for (const id of [A, B, C]) ticketEn(entorno.root, id, "awaiting_user_tests");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2), enJornada(C, 3)]);
    const suite = paso("suite");
    expect(suite?.sprints).toEqual(["S1", "S2"]);
    expect(suite?.texto.startsWith("Cerraron los sprints S1, S2 ")).toBe(true);
  });

  it("con un sprint cerrado dice «Cerró el sprint»", () => {
    sprintUnoEn("awaiting_user_tests", "awaiting_user_tests");
    expect(paso("suite")?.texto.startsWith("Cerró el sprint S1 ")).toBe(true);
  });
});
