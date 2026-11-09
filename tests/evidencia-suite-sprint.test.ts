/**
 * La suite del sprint como evidencia de cada ticket del sprint (R-SPR-003): `valmen add-evidence
 * --feature <slug> --sprint <S> --kind x-suite --result <verde|rojo> --reference commit:<sha40>`
 * anexa la `x-suite` a los tickets abiertos del sprint cerrado, un rojo abre un punto en el
 * causante, y la cadencia (la ola y el siguiente paso de la jornada) lee el resultado.
 *
 * Todo corre sobre un registro temporal, con el comando corrido como el CLI.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseArgs, runAppend } from "../packages/cli/src/main.js";
import { EXIT_INVARIANT, EXIT_REFERENCE, EXIT_SCHEMA, parseTicket } from "../packages/core/src/index.js";
import {
  calcularOlaDeJornada,
  readJourneys,
  resultadoDeSuite,
  siguientePasoDeJornada,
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
const COMMIT = `commit:${"a".repeat(40)}`;
const AHORA = () => new Date("2026-10-08T13:00:00.000Z");

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

const rutaDe = (id: string): string =>
  join(entorno.root, "tickets", id.slice(-8, -4), id, "ticket.md");
const textoDe = (id: string): string => readFileSync(rutaDe(id), "utf8");
const bloque = (id: string, nombre: "Evidencia" | "Puntos"): readonly Record<string, unknown>[] =>
  (parseTicket(textoDe(id)).blocks[nombre] ?? []) as readonly Record<string, unknown>[];
const fotoDeTickets = (): string[] => [A, B, C].map(textoDe);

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

/** S1 entregado (A y B), C sin entregar. */
function sprintUnoEntregado(b = "awaiting_user_tests"): void {
  conFeature();
  ticketEn(entorno.root, A, "awaiting_user_tests");
  ticketEn(entorno.root, B, b);
  ticketEn(entorno.root, C, "approved");
  crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2), enJornada(C, 3)]);
}

/** El comando corrido como el CLI: las banderas se leen con `parseArgs`. */
function correr(argumentos: readonly string[]): { exitCode: number; stdout: string; stderr: string } {
  const opciones = parseArgs(["add-evidence", ...argumentos]);
  return runAppend("add-evidence", { root: entorno.root, ticketsDir: "tickets" }, opciones.flags);
}

function suite(
  resultado: string,
  extra: readonly string[] = [],
  sprint = "S1",
  referencia = COMMIT,
) {
  return correr([
    "--feature", "kardex", "--sprint", sprint, "--kind", "x-suite",
    "--result", resultado, "--reference", referencia, ...extra,
  ]);
}

function e2eSprint(id: string): void {
  const r = correr(["--id", id, "--kind", "x-e2e-sprint", "--description", "E2E del sprint", "--reference", COMMIT]);
  expect(r.exitCode, r.stderr).toBe(0);
}

function ola() {
  return calcularOlaDeJornada({
    project: entorno.project(),
    journeyId: JORNADA,
    worktrees: [],
    ahora: AHORA,
  });
}

function pasos(): readonly PasoDeJornada[] {
  const project = entorno.project();
  const journey = readJourneys(project).find((j) => j.journeyId === JORNADA);
  if (journey === undefined) throw new Error("la jornada de la prueba no existe");
  return siguientePasoDeJornada({ project, journey, ola: ola() }).pasos;
}

describe("anexo al sprint", () => {
  it("C1: anexa una x-suite a cada ticket abierto del sprint y a ninguno de otro", () => {
    sprintUnoEntregado();
    const r = suite("verde");
    expect(r.exitCode, r.stderr).toBe(0);
    for (const id of [A, B]) {
      expect(bloque(id, "Evidencia")).toHaveLength(1);
      expect(bloque(id, "Evidencia")[0]).toMatchObject({ kind: "x-suite", reference: COMMIT, point_id: null });
      expect(r.stdout).toContain(id);
    }
    expect(bloque(C, "Evidencia")).toHaveLength(0);
  });

  it("C2: la descripción tiene la forma canónica con comandos y detalle", () => {
    sprintUnoEntregado();
    const r = suite("verde", ["--commands", "npx vitest run · make e2e", "--description", "todo en orden"]);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(bloque(A, "Evidencia")[0]?.description).toBe(
      "Suite del sprint S1 de kardex en verde: `npx vitest run` · `make e2e` — todo en orden",
    );
  });

  it("C3: sin --commands la descripción nombra los de full-suite-commands", () => {
    writeFileSync(
      join(entorno.root, ".valmen", "config.yaml"),
      "project-id: ola-lab\nfull-suite-commands:\n  - npx vitest run\n  - make e2e\n",
      "utf8",
    );
    sprintUnoEntregado();
    const r = suite("verde");
    expect(r.exitCode, r.stderr).toBe(0);
    expect(bloque(B, "Evidencia")[0]?.description).toBe(
      "Suite del sprint S1 de kardex en verde: `npx vitest run` · `make e2e`",
    );
  });

  it("C4: un ticket closed del sprint no recibe la evidencia", () => {
    sprintUnoEntregado("closed");
    const r = suite("verde");
    expect(r.exitCode, r.stderr).toBe(0);
    expect(bloque(A, "Evidencia")).toHaveLength(1);
    expect(bloque(B, "Evidencia")).toHaveLength(0);
    expect(r.stdout).toContain(B);
  });

  it("C13: repetir la misma llamada no agrega una segunda evidencia", () => {
    sprintUnoEntregado();
    expect(suite("verde").exitCode).toBe(0);
    const antes = fotoDeTickets();
    const r = suite("verde");
    expect(r.exitCode, r.stderr).toBe(0);
    expect(fotoDeTickets()).toEqual(antes);
    expect(bloque(A, "Evidencia")).toHaveLength(1);
  });
});

describe("rechazos sin escribir", () => {
  function rechaza(r: { exitCode: number }, codigo: number): void {
    const antes = fotoDeTickets();
    expect(r.exitCode).toBe(codigo);
    expect(fotoDeTickets()).toEqual(antes);
  }

  it("C5: una referencia que no es commit:<sha40> falla con código de referencia", () => {
    sprintUnoEntregado();
    const antes = fotoDeTickets();
    const r = suite("verde", [], "S1", "worktree");
    expect(r.exitCode).toBe(EXIT_REFERENCE);
    expect(fotoDeTickets()).toEqual(antes);
  });

  it("C6: un sprint que no está en el grafo falla sin escribir", () => {
    sprintUnoEntregado();
    const antes = fotoDeTickets();
    const r = suite("verde", [], "S9");
    expect(r.exitCode).toBe(EXIT_REFERENCE);
    expect(fotoDeTickets()).toEqual(antes);
  });

  it("C7: un sprint que no está cerrado falla sin escribir", () => {
    sprintUnoEntregado();
    const antes = fotoDeTickets();
    const r = suite("verde", [], "S2");
    expect(r.exitCode).toBe(EXIT_INVARIANT);
    expect(fotoDeTickets()).toEqual(antes);
  });

  it("C8: --sprint junto con --id falla con código de esquema", () => {
    sprintUnoEntregado();
    const antes = fotoDeTickets();
    const r = suite("verde", ["--id", A]);
    expect(r.exitCode).toBe(EXIT_SCHEMA);
    expect(fotoDeTickets()).toEqual(antes);
  });

  it("C11: rojo sin --caused-by falla sin escribir", () => {
    sprintUnoEntregado();
    rechaza(suite("rojo"), EXIT_SCHEMA);
  });

  it("C12: un --caused-by que no es abierto del sprint falla sin escribir", () => {
    sprintUnoEntregado();
    rechaza(suite("rojo", ["--caused-by", C]), EXIT_INVARIANT);
    rechaza(suite("rojo", ["--caused-by", "FEATURE-JOURNEY-NADA-20261023"]), EXIT_INVARIANT);
  });
});

describe("el rojo vuelve como punto", () => {
  it("C9: el ticket causante recibe un punto nuevo en estado open", () => {
    sprintUnoEntregado();
    const r = suite("rojo", ["--caused-by", A, "--description", "falla la prueba x"]);
    expect(r.exitCode, r.stderr).toBe(0);
    const puntos = bloque(A, "Puntos");
    expect(puntos).toHaveLength(1);
    expect(puntos[0]).toMatchObject({ id: "POINT-001", status: "open", severity: "normal" });
    expect(bloque(B, "Puntos")).toHaveLength(0);
  });

  it("C10: la x-suite del causante queda enlazada al punto", () => {
    sprintUnoEntregado();
    expect(suite("rojo", ["--caused-by", A]).exitCode).toBe(0);
    expect(bloque(A, "Evidencia")[0]).toMatchObject({ kind: "x-suite", point_id: "POINT-001" });
    expect(bloque(A, "Puntos")[0]?.evidence).toEqual(["EVIDENCE-001"]);
    expect(bloque(B, "Evidencia")[0]).toMatchObject({ kind: "x-suite", point_id: null });
    expect(String(bloque(B, "Evidencia")[0]?.description)).toContain("en rojo:");
  });
});

describe("cadencia con el resultado", () => {
  function rojoEnS1(): void {
    sprintUnoEntregado();
    for (const id of [A, B]) e2eSprint(id);
    expect(suite("rojo", ["--caused-by", A]).exitCode).toBe(0);
  }

  it("C14: con la última x-suite en rojo la ola deja en espera al ticket del sprint siguiente", () => {
    rojoEnS1();
    const espera = ola().enEspera.find((e) => e.ticketId === C);
    expect(espera?.motivo).toBe("sprint");
    expect(espera?.detalle).toContain("S1");
    expect(ola().listos.map((l) => l.ticketId)).not.toContain(C);
  });

  it("C15: Suite en verde posterior a la roja: la ola ofrece como listo al ticket de S2", () => {
    rojoEnS1();
    expect(suite("verde", ["--description", "corregido"]).exitCode).toBe(0);
    expect(bloque(A, "Evidencia").filter((e) => e["kind"] === "x-suite")).toHaveLength(2);
    expect(ola().listos.map((l) => l.ticketId)).toEqual([C]);
  });

  it("C16: una x-suite ya escrita con descripción libre sigue contando como anexada", () => {
    sprintUnoEntregado();
    for (const id of [A, B]) {
      e2eSprint(id);
      const r = correr(["--id", id, "--kind", "x-suite", "--description", "npx vitest run: pasó", "--reference", COMMIT]);
      expect(r.exitCode, r.stderr).toBe(0);
    }
    expect(resultadoDeSuite("npx vitest run: pasó")).toBe("verde");
    expect(ola().listos.map((l) => l.ticketId)).toEqual([C]);
  });
});

describe("paso de la jornada", () => {
  it("C17: el paso suite de un sprint cerrado nombra --feature <slug> --sprint <S>", () => {
    sprintUnoEntregado();
    const texto = pasos().find((p) => p.tipo === "suite" && p.feature === "kardex")?.texto ?? "";
    expect(texto).toContain("--feature kardex --sprint S1");
    expect(texto).toContain("--kind x-suite");
    expect(texto).toContain("--result");
    expect(texto).toContain("--caused-by");
    expect(texto).toContain("No se despacha el sprint siguiente hasta anexarla");
  });
});
