/**
 * `valmen journey report`: el reporte final de la corrida armado por el motor (C1–C18).
 *
 * Todo corre sobre un registro temporal: el comando es de solo lectura y nada sale a la red.
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyReportCommand } from "../packages/cli/src/journey-report.js";
import { EXIT_INVARIANT, EXIT_OK, EXIT_SCHEMA } from "../packages/core/src/index.js";
import {
  appendReceipt,
  armarReporteDeJornada,
  receiptsPath,
  recordAutonomousStop,
  registrarDecisionDelAgente,
  renderReporteDeJornada,
} from "../packages/engine/src/index.js";
import {
  PROYECTO_OLA,
  crearEntornoOla,
  crearJornada,
  enJornada,
  fotoDelArbol,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const JORNADA = "JOR-20261023";
const A = "FEATURE-JOURNEY-ALFA-20261023";
const B = "FEATURE-JOURNEY-BETA-20261023";
const C = "FEATURE-JOURNEY-GAMA-20261023";
const D = "FEATURE-JOURNEY-DELTA-20261023";
const SECRETO = "FEATURE-JOURNEY-SECRETO-20261023";
const SUELTO = "FEATURE-JOURNEY-SUELTO-20261023";
const DETENIDO = "FEATURE-JOURNEY-DETENIDO-20261023";

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

const rutaDe = (id: string): string =>
  join(entorno.root, "tickets", id.slice(-8, -4), id, "ticket.md");

/** Reemplaza un texto del ticket; falla si no lo encuentra, para que la fixture no mienta. */
function editar(id: string, antes: string, despues: string): void {
  const texto = readFileSync(rutaDe(id), "utf8");
  expect(texto).toContain(antes);
  writeFileSync(rutaDe(id), texto.replace(antes, despues), "utf8");
}

function conContrato(id: string, contrato: string, estado = "awaiting_user_tests"): void {
  ticketEn(entorno.root, id, estado);
  editar(id, "Resultado del PO: aprobado.", contrato);
}

function conImplementacion(id: string, texto: string): void {
  editar(id, "## Implementación\n\nPendiente.", `## Implementación\n\n${texto}`);
}

function conEvidencia(id: string, kind: string, ruta: string): void {
  const reference = `commit:${"b".repeat(40)}`;
  const entrada = [
    {
      id: "EVIDENCE-001",
      date: "2026-10-23",
      kind,
      description: `Recorrido de punta a punta: ${ruta}`,
      reference,
      point_id: null,
    },
  ];
  editar(
    id,
    "## Evidencia\n\n```json\n[]\n```",
    `## Evidencia\n\n\`\`\`json\n${JSON.stringify(entrada, null, 2)}\n\`\`\``,
  );
}

/** Una feature `kardex` con su grafo: el `coverage` asigna R-INV-001 y R-INV-002 a A, y R-INV-003 a B. */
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
    [1, 2, 3]
      .map((n) => `### Requirement: R-INV-00${n} — El sistema DEBE hacer ${n}\n\nTexto.\n`)
      .join("\n"),
    "utf8",
  );
  writeFileSync(
    join(carpeta, "tickets.yaml"),
    [
      "feature: kardex",
      "sprints:",
      "  - id: S1",
      "    goal: Kardex",
      "    tickets:",
      ...[A, B, C, D].flatMap((id) => [
        `      - id: ${id}`,
        `        title: ${id}`,
        "        depends_on: []",
      ]),
      "coverage:",
      "  - requirement: R-INV-001",
      "    covered_by:",
      `      - ${A}`,
      "  - requirement: R-INV-002",
      "    covered_by:",
      `      - ${A}`,
      "  - requirement: R-INV-003",
      "    covered_by:",
      `      - ${B}`,
      "gaps: []",
      "",
    ].join("\n"),
    "utf8",
  );
}

const HUELLA = `sha256:${"a".repeat(64)}`;

interface OpcionesDeRecibo {
  readonly ticket: string;
  readonly gate?: string;
  readonly n?: number;
  readonly bajas?: readonly string[];
  readonly persona?: { readonly actor: string; readonly reason: string };
  readonly revisor?: { readonly model: string; readonly reason: string };
}

/** Un recibo en `review`, con las proposiciones bajas pedidas y, si se pide, quién lo resolvió. */
function reciboEnReview(o: OpcionesDeRecibo): void {
  const gate = o.gate ?? "plan";
  const proposiciones = [
    { id: "criterio_01", description: "C1: se cumple", effect: "approve", inBand: false },
    ...(o.bajas ?? ["criterio_10"]).map((id) => ({
      id,
      description: `Descripción de ${id}`,
      effect: "review",
      inBand: true,
    })),
  ].map((p) => ({
    id: p.id,
    kind: "boolean",
    weight: 1,
    value: p.inBand ? 0.5 : 0.99,
    description: p.description,
    label: "p",
    inBand: p.inBand,
    effect: { outcome: p.effect },
    reason: "r",
    verdict: true,
  }));
  const recibo = {
    kind: "gate-receipt",
    receiptVersion: 1,
    schemaVersion: "2",
    id: `GR-20261023-${o.ticket}-${gate}-${o.n ?? 1}`,
    gate,
    gateHash: "sha256:test",
    subject: { type: "ticket", id: o.ticket, revision: "1" },
    outcome: "review",
    reason: "banda de revisión",
    actor: "model",
    decidedAt: "2026-10-23T12:00:00.000Z",
    stateHash: HUELLA,
    policy: { approveAt: 0.9, blockAt: 0.1 },
    mechanicalChecks: [],
    modelAnswers: [],
    propositions: proposiciones,
    model: null,
    usage: null,
    latencyMs: null,
    escalatedTo: "human",
    humanDecision:
      o.persona === undefined
        ? null
        : {
            actor: o.persona.actor,
            decision: "approve",
            reason: o.persona.reason,
            channel: "cli",
            decidedAt: "2026-10-23T13:00:00.000Z",
          },
    ...(o.revisor === undefined
      ? {}
      : {
          reviewerDecision: {
            decision: "approve",
            reason: o.revisor.reason,
            porProposicion: [],
            revisor: { provider: "claude-code", model: o.revisor.model },
            productores: [],
            authorizationId: "POLITICA-POR-DEFECTO",
            authorizationHash: HUELLA,
            receiptStateHash: HUELLA,
            usage: null,
            decidedAt: "2026-10-23T13:00:00.000Z",
          },
        }),
  };
  appendReceipt(entorno.project().paths, o.ticket, recibo as never);
}

function decidir(ticket: string, n: number): void {
  registrarDecisionDelAgente({
    paths: entorno.project().paths,
    ticketId: ticket,
    pregunta: `Pregunta ${ticket.slice(16, 20)}-${n}`,
    eleccion: `Elección ${n}`,
    alternativas: ["otra"],
    criterio: `Criterio ${n}`,
    fuente: "recomendación del agente",
    reversion: "se revierte el commit",
  });
}

const CONTRATO_A = [
  "- Directorio: raíz del worktree del ticket.",
  "- `npx vitest run tests/alfa.test.ts`: todas las pruebas pasan.",
  "- Validación manual: abrir la pantalla de alfa y comprobar el total.",
].join("\n");

/**
 * La jornada del reporte: A (feature, contrato, E2E), B (feature, sin E2E, Implementación escrita),
 * C (feature, Implementación pendiente), D (cerrado, con cierre) y SUELTO (sin feature).
 */
function armarCorrida(): void {
  conFeature();
  conContrato(A, CONTRATO_A);
  conEvidencia(A, "x-e2e", "evidencia/e2e-alfa.md");
  conContrato(B, "- Ejecutar `npm test`; esperado: pasa.");
  conImplementacion(B, "Se agregó el filtro por número parcial.");
  conContrato(C, "- Ejecutar `npm run gama`; esperado: pasa.");
  ticketEn(entorno.root, D, "closed");
  ticketEn(entorno.root, SUELTO, "in_progress");
  crearJornada(
    entorno,
    [
      enJornada(A, 1),
      enJornada(B, 2),
      enJornada(C, 3),
      enJornada(D, 4),
      enJornada(SUELTO, 5),
    ],
    { journeyId: JORNADA },
  );
}

const reporte = () =>
  armarReporteDeJornada({ project: entorno.project(), journeyId: JORNADA });
const texto = (): string => renderReporteDeJornada(reporte());
const correr = (flags: Record<string, string | true>) =>
  journeyReportCommand(flags, { home: entorno.home, root: entorno.root });

/** El texto de una sección: desde su encabezado hasta el siguiente. */
function seccion(n: number): string {
  const t = texto();
  const inicio = t.indexOf(`\n${n}. `);
  const fin = n === 6 ? t.length : t.indexOf(`\n${n + 1}. `);
  expect(inicio).toBeGreaterThan(-1);
  return t.slice(inicio, fin);
}

describe("las seis secciones", () => {
  it("C1: el comando imprime las seis secciones en el orden de la spec y no escribe nada", () => {
    armarCorrida();
    const antes = fotoDelArbol(entorno.root);
    const r = correr({ id: JORNADA, project: PROYECTO_OLA });
    expect(r.exitCode).toBe(EXIT_OK);
    const titulos = [
      "1. Qué quedó implementado",
      "2. Cómo funciona",
      "3. Cómo revisarlo",
      "4. Decisiones del agente",
      "5. REVIEW resueltos",
      "6. Pendiente de la persona",
    ];
    const posiciones = titulos.map((t) => r.stdout.indexOf(t));
    expect(posiciones.every((p) => p >= 0)).toBe(true);
    expect([...posiciones].sort((a, b) => a - b)).toEqual(posiciones);
    expect(fotoDelArbol(entorno.root)).toEqual(antes);
  });

  it("C2/C3: lista cada ticket en el orden de la jornada con sus requisitos; el que no viene de una feature dice «sin dato»", () => {
    armarCorrida();
    const s = seccion(1);
    const orden = [A, B, C, D, SUELTO].map((id) => s.indexOf(id));
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    expect(orden.every((p) => p >= 0)).toBe(true);
    expect(s).toMatch(new RegExp(`${A}.*R-INV-001, R-INV-002`));
    expect(s).toMatch(new RegExp(`${B}.*R-INV-003`));
    expect(s).toMatch(new RegExp(`${SUELTO}.*requisitos: sin dato`));
  });

  it.each([
    ["C4: el functional_summary del último cierre", D, "Prueba cerrada."],
    [
      "C5: la sección Implementación de un ticket sin cierre",
      B,
      "Se agregó el filtro por número parcial.",
    ],
    ["C6: «sin dato» si la Implementación está Pendiente.", C, "sin dato"],
  ])("%s", (_nombre, ticket, esperado) => {
    armarCorrida();
    const linea = seccion(2)
      .split("\n")
      .find((l) => l.includes(ticket));
    expect(linea).toContain(esperado);
  });

  it("C7/C8/C9: «cómo revisarlo» muestra los comandos del contrato y la referencia E2E, o «sin dato»", () => {
    armarCorrida();
    const s = seccion(3);
    expect(s).toContain("`npx vitest run tests/alfa.test.ts`: todas las pruebas pasan.");
    expect(s).toContain("abrir la pantalla de alfa");
    expect(s).toContain(
      `evidencia E2E: Recorrido de punta a punta: evidencia/e2e-alfa.md (commit:${"b".repeat(40)})`,
    );
    const deB = s.slice(s.indexOf(B), s.indexOf(C));
    expect(deB).toContain("`npm test`");
    expect(deB).toContain("evidencia E2E: sin dato");
  });
});

describe("decisiones y REVIEW", () => {
  it("C10: 29 agent-decision repartidas dan una línea cada una con la forma pedida", () => {
    armarCorrida();
    for (let n = 1; n <= 15; n++) decidir(A, n);
    for (let n = 1; n <= 14; n++) decidir(B, n);
    const lineas = seccion(4)
      .split("\n")
      .filter((l) => l.startsWith("- "));
    expect(lineas).toHaveLength(29);
    expect(lineas[0]).toBe(`- ${A} D-001: Pregunta ALFA-1 → Elección 1 (Criterio 1)`);
    expect(lineas).toContain(`- ${B} D-014: Pregunta BETA-14 → Elección 14 (Criterio 14)`);
  });

  it("C11/C12: 11 REVIEW resueltos dan una entrada cada uno; uno sin resolver no aparece", () => {
    armarCorrida();
    for (let n = 1; n <= 6; n++) {
      reciboEnReview({
        ticket: A,
        gate: "plan",
        n,
        persona: { actor: "Juan", reason: `lo vi ${n}` },
      });
    }
    for (let n = 1; n <= 5; n++) {
      reciboEnReview({
        ticket: B,
        gate: "analysis",
        n,
        bajas: ["criterio_10", "criterio_11"],
        revisor: { model: "claude-sonnet-5-5", reason: `respaldado ${n}` },
      });
    }
    reciboEnReview({ ticket: C, gate: "plan" }); // sin resolver
    const entradas = seccion(5)
      .split("\n")
      .filter((l) => l.startsWith("- "));
    expect(entradas).toHaveLength(11);
    expect(entradas).toContain(`- ${A} plan: Descripción de criterio_10 — Juan: lo vi 1`);
    expect(entradas).toContain(
      `- ${B} analysis: Descripción de criterio_10; Descripción de criterio_11 — revisor claude-code/claude-sonnet-5-5: respaldado 3`,
    );
    expect(seccion(5)).not.toContain(C);
  });

  it("C11: un recibo ilegible no tumba el reporte: el ticket dice «sin dato» en sus REVIEW", () => {
    armarCorrida();
    reciboEnReview({ ticket: A, persona: { actor: "Juan", reason: "ok" } });
    const ruta = receiptsPath(entorno.project().paths, B);
    mkdirSync(join(ruta, ".."), { recursive: true });
    appendFileSync(ruta, "{esto no es json\n", "utf8");
    const s = seccion(5);
    expect(s).toContain(`- ${A} plan:`);
    expect(s).toContain(`- ${B}: sin dato`);
  });
});

describe("pendiente de la persona", () => {
  it("C13: un REVIEW sin resolver aparece con su compuerta; uno resuelto por el revisor no", () => {
    armarCorrida();
    reciboEnReview({ ticket: C, gate: "plan" });
    reciboEnReview({ ticket: A, gate: "analysis", revisor: { model: "m", reason: "ok" } });
    const s = seccion(6);
    expect(s).toContain(`${C} plan`);
    expect(s).not.toContain(`${A} analysis`);
  });

  it("C14: lista lo que decisionesPorRatificar devuelve para cada ticket de la jornada", () => {
    armarCorrida();
    decidir(A, 1);
    decidir(B, 1);
    const s = seccion(6);
    expect(s).toContain(`${A} D-001: Pregunta ALFA-1`);
    expect(s).toContain(`${B} D-001: Pregunta BETA-1`);
  });

  it("C15: lista las paradas activas de la jornada con su motivo y no las de otros tickets", () => {
    armarCorrida();
    const paths = entorno.project().paths;
    recordAutonomousStop(paths, {
      ticketId: SUELTO,
      reason: "test-failure",
      detail: "La verificación mecánica falló.",
      workflowStatus: "in_progress",
    });
    recordAutonomousStop(paths, {
      ticketId: DETENIDO,
      reason: "budget-exceeded",
      detail: "Fuera de la jornada.",
      workflowStatus: "in_progress",
    });
    const s = seccion(6);
    expect(s).toContain(`${SUELTO}`);
    expect(s).toContain("test-failure");
    expect(s).toContain("La verificación mecánica falló.");
    expect(s).not.toContain(DETENIDO);
  });
});

describe("seguridad y errores", () => {
  it("C16: un contrato con un secreto no aparece; el reporte nombra el tipo de hallazgo", () => {
    armarCorrida();
    const valor = "AKIAIOSFODNN7EXAMPLE"; // valmen:allow-secret clave de ejemplo de la documentación de AWS
    conContrato(SECRETO, `- Ejecutar \`npm test\` con la clave ${valor}; esperado: pasa.`);
    crearJornada(entorno, [enJornada(A, 1), enJornada(SECRETO, 2)], {
      journeyId: "JOR-20261024",
    });
    const salida = renderReporteDeJornada(
      armarReporteDeJornada({ project: entorno.project(), journeyId: "JOR-20261024" }),
    );
    expect(salida).not.toContain(valor);
    expect(salida).toContain("contrato omitido");
    // Control: el contrato sin secretos sigue a la vista.
    expect(salida).toContain("`npx vitest run tests/alfa.test.ts`");
  });

  it.each([
    ["C17: un --id que no empieza por JOR-", { id: "DEL-20261023" }, EXIT_SCHEMA],
    ["C17: sin --id", {}, EXIT_SCHEMA],
    ["C18: una jornada que no existe", { id: "JOR-20269999" }, EXIT_INVARIANT],
  ])("%s sale con su código y un mensaje", (_nombre, flags, codigo) => {
    armarCorrida();
    const r = correr({ project: PROYECTO_OLA, ...flags });
    expect(r.exitCode).toBe(codigo);
    expect(r.stdout).toBe("");
    expect(r.stderr).not.toBe("");
  });
});
