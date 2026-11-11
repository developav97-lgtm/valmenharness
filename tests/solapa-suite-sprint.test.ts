/**
 * La suite del sprint cerrado se solapa con el análisis y el plan del sprint siguiente: la ola ofrece
 * al ticket del sprint siguiente en `intake` o `analyzed` mientras falta la suite o el E2E del sprint
 * cerrado, y sigue reteniendo lo que ya se implementaría (`approved`, o con worktree en `approved`).
 * El paso `suite` lo dice, y la skill `corrida-orquestada` recoge la regla.
 *
 * Todo corre sobre un registro temporal.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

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
const AHORA = () => new Date("2026-10-08T13:00:00.000Z");
const SKILL = join(process.cwd(), "skills", "corrida-orquestada", "SKILL.md");
const COPIA = join(process.cwd(), ".valmen", "skills", "corrida-orquestada", "SKILL.md");

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

const rutaDe = (id: string): string =>
  join(entorno.root, "tickets", id.slice(-8, -4), id, "ticket.md");

function conEvidencias(
  id: string,
  entradas: readonly { kind: string; description?: string }[],
): void {
  const texto = readFileSync(rutaDe(id), "utf8");
  const antes = "## Evidencia\n\n```json\n[]\n```";
  expect(texto).toContain(antes);
  const lista = entradas.map((entrada, i) => ({
    id: `EVIDENCE-00${i + 1}`,
    date: "2026-10-23",
    kind: entrada.kind,
    description: entrada.description ?? "Corrida de prueba",
    reference: `commit:${"b".repeat(40)}`,
    point_id: null,
  }));
  writeFileSync(
    rutaDe(id),
    texto.replace(
      antes,
      `## Evidencia\n\n\`\`\`json\n${JSON.stringify(lista, null, 2)}\n\`\`\``,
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

/** S1 entregado (A y B) y C en el estado dado; la jornada trae los tres. */
function sprintUnoCerrado(estadoDeC: string): void {
  conFeature();
  ticketEn(entorno.root, A, "awaiting_user_tests");
  ticketEn(entorno.root, B, "awaiting_user_tests");
  ticketEn(entorno.root, C, estadoDeC);
  crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2), enJornada(C, 3)]);
}

const ROJA = "Suite del sprint S1 de kardex en rojo: `npx vitest run`";

function ola(extra: Partial<Parameters<typeof calcularOlaDeJornada>[0]> = {}) {
  return calcularOlaDeJornada({
    project: entorno.project(),
    journeyId: JORNADA,
    worktrees: [],
    ahora: AHORA,
    ...extra,
  });
}
const listos = (): string[] => ola().listos.map((l) => l.ticketId);
const esperaDeC = () => ola().enEspera.find((e) => e.ticketId === C);

function pasoSuite(): PasoDeJornada | undefined {
  const project = entorno.project();
  const journey = readJourneys(project).find((j) => j.journeyId === JORNADA);
  if (journey === undefined) throw new Error("la jornada de la prueba no existe");
  return siguientePasoDeJornada({ project, journey, ola: ola() }).pasos.find(
    (p) => p.tipo === "suite" && p.feature === "kardex",
  );
}

describe("la ola solapa la suite del sprint con el análisis y el plan del siguiente", () => {
  it("C1: con un sprint cerrado sin x-suite la ola ofrece al ticket en intake del sprint siguiente", () => {
    sprintUnoCerrado("intake");
    expect(listos()).toEqual([C]);
  });

  it("C2: con un sprint cerrado sin x-suite la ola ofrece al ticket en analyzed del sprint siguiente", () => {
    sprintUnoCerrado("analyzed");
    expect(listos()).toEqual([C]);
  });

  it("C3: con un sprint cerrado sin x-suite el ticket en approved queda en espera sprint", () => {
    sprintUnoCerrado("approved");
    expect(listos()).toEqual([]);
    expect(esperaDeC()?.motivo).toBe("sprint");
  });

  it("C4: con x-suite pero sin x-e2e-sprint la ola ofrece al ticket en intake", () => {
    sprintUnoCerrado("intake");
    conEvidencias(A, [{ kind: "x-suite" }]);
    conEvidencias(B, [{ kind: "x-suite" }]);
    expect(listos()).toEqual([C]);
  });

  it("C5: con la última x-suite en rojo la ola ofrece al ticket en intake", () => {
    sprintUnoCerrado("intake");
    for (const id of [A, B])
      conEvidencias(id, [{ kind: "x-e2e-sprint" }, { kind: "x-suite", description: ROJA }]);
    expect(listos()).toEqual([C]);
  });

  it("C6: con la última x-suite en rojo el ticket en approved queda en espera sprint", () => {
    sprintUnoCerrado("approved");
    for (const id of [A, B])
      conEvidencias(id, [{ kind: "x-e2e-sprint" }, { kind: "x-suite", description: ROJA }]);
    expect(listos()).toEqual([]);
    expect(esperaDeC()?.motivo).toBe("sprint");
  });

  it("C7: el detalle de la espera sprint dice que el ticket espera la suite para implementar", () => {
    sprintUnoCerrado("approved");
    const detalle = esperaDeC()?.detalle ?? "";
    expect(detalle).toContain("para implementar");
    expect(detalle).toContain("S1");
    expect(detalle).toContain("kardex");
  });

  it("C15: el ticket del sprint siguiente con su worktree en approved queda en espera sprint y no ocupa cupo", () => {
    sprintUnoCerrado("intake");
    const propio = worktreeDelTicket(entorno.root, C);
    ticketEn(propio.ruta, C, "approved");
    const resultado = ola({ worktrees: [{ path: propio.ruta, branch: propio.rama }] });
    expect(resultado.enCurso).toEqual([]);
    expect(resultado.listos).toEqual([]);
    expect(resultado.enEspera.find((e) => e.ticketId === C)?.motivo).toBe("sprint");
  });
});

describe("el paso suite del sprint cerrado", () => {
  it("C8: dice que, mientras corre, el sprint siguiente se analiza y planea", () => {
    sprintUnoCerrado("intake");
    expect(pasoSuite()?.texto).toContain("Mientras corre, el sprint siguiente se analiza y planea");
  });

  it("C9: dice que el sprint siguiente no se implementa hasta anexarla", () => {
    sprintUnoCerrado("intake");
    expect(pasoSuite()?.texto).toContain("no se implementa hasta anexarla");
  });
});

describe("la skill corrida-orquestada recoge la regla", () => {
  const skill = readFileSync(SKILL, "utf8");
  const normal = skill.replace(/\s+/g, " ");

  it("C10: la suite del sprint corre en segundo plano mientras el sprint siguiente avanza hasta el plan", () => {
    expect(normal).toMatch(/en segundo plano mientras[^.]*sprint siguiente[^.]*planean/);
  });

  it("C11: la pregunta del inicio pide lo que el E2E va a necesitar de una persona", () => {
    const empezar = normal.split("## Empezar")[1]?.split("## Pedir la ola")[0] ?? "";
    expect(empezar).toMatch(/E2E[^.]*necesitar[^.]*persona/);
  });

  it("C12: un paso manual que aparece a mitad de la corrida se aparta al parte", () => {
    expect(normal).toMatch(/paso manual[^.]*a mitad[^.]*se aparta al parte/);
  });

  it("C13: el SKILL.md del catálogo no pasa de 6335 bytes", () => {
    expect(statSync(SKILL).size).toBeLessThanOrEqual(6335);
  });

  it("C14: la copia proyectada es igual al catálogo", () => {
    expect(readFileSync(COPIA, "utf8")).toBe(skill);
  });

  it("C18: la corrida sigue con lo que no depende de un paso manual pendiente", () => {
    expect(normal).toMatch(/sigue con lo que no depende de él/);
  });
});
