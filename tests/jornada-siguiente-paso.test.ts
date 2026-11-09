/**
 * El siguiente paso de la jornada en `journey next --wave`: E2E pendiente, feature por cerrar,
 * reporte por entregar y jornada cerrada (C1–C18).
 *
 * Todo corre sobre un registro temporal: el paso es de solo lectura y nada sale a la red.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyNextCommand } from "../packages/cli/src/commands.js";
import { EXIT_OK } from "../packages/core/src/index.js";
import {
  calcularOlaDeJornada,
  cerrarJornada,
  readJourneys,
  renderSiguientePasoDeJornada,
  siguientePasoDeJornada,
  type PasoDeJornada,
} from "../packages/engine/src/index.js";
import {
  crearEntornoOla,
  crearJornada,
  enJornada,
  fotoDelArbol,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const JORNADA = "dia";
const A = "FEATURE-JOURNEY-ALFA-20261023";
const B = "FEATURE-JOURNEY-BETA-20261023";
const SUELTO = "FEATURE-JOURNEY-SUELTO-20261023";
const AHORA = () => new Date("2026-10-08T13:00:00.000Z");

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

const rutaDe = (id: string): string =>
  join(entorno.root, "tickets", id.slice(-8, -4), id, "ticket.md");

function conEvidencia(id: string, kind: string): void {
  const texto = readFileSync(rutaDe(id), "utf8");
  const antes = "## Evidencia\n\n```json\n[]\n```";
  expect(texto).toContain(antes);
  const entrada = [
    {
      id: "EVIDENCE-001",
      date: "2026-10-23",
      kind,
      description: "Recorrido de punta a punta: pasos 1 a 5",
      reference: `commit:${"b".repeat(40)}`,
      point_id: null,
    },
  ];
  writeFileSync(
    rutaDe(id),
    texto.replace(
      antes,
      `## Evidencia\n\n\`\`\`json\n${JSON.stringify(entrada, null, 2)}\n\`\`\``,
    ),
    "utf8",
  );
}

/** Una feature `kardex` cuyo grafo trae A y B; `conFeatureMd: false` deja la feature sin su brief. */
function conFeature(estado = "decomposed", conFeatureMd = true): void {
  const carpeta = join(entorno.root, ".valmen", "features", "kardex");
  mkdirSync(join(carpeta, "spec", "inventario"), { recursive: true });
  if (conFeatureMd) {
    writeFileSync(
      join(carpeta, "feature.md"),
      `---\nschema_version: 2\nid: kardex\ntitle: Kardex\nstate: ${estado}\ncreated: 2026-10-05\nupdated: 2026-10-05\n---\n\n# Kardex\n`,
      "utf8",
    );
  }
  writeFileSync(
    join(carpeta, "spec", "inventario", "spec.md"),
    "### Requirement: R-INV-001 — El sistema DEBE hacer 1\n\nTexto.\n",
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
      ...[A, B].flatMap((id) => [
        `      - id: ${id}`,
        `        title: ${id}`,
        "        depends_on: []",
      ]),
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

/** El siguiente paso de la jornada `dia`, con la ola calculada sin consultar a git. */
function pasos(): { pasos: readonly PasoDeJornada[]; avisos: readonly string[] } {
  const project = entorno.project();
  const ola = calcularOlaDeJornada({
    project,
    journeyId: JORNADA,
    worktrees: [],
    ahora: AHORA,
  });
  const journey = readJourneys(project).find((j) => j.journeyId === JORNADA);
  if (journey === undefined) throw new Error("la jornada de la prueba no existe");
  return siguientePasoDeJornada({ project, journey, ola });
}

const tipos = (): string[] => pasos().pasos.map((p) => p.tipo);
const paso = (tipo: string): PasoDeJornada | undefined =>
  pasos().pasos.find((p) => p.tipo === tipo);

describe("paso E2E de la feature (R-COR-004)", () => {
  // Cada caso arma A y B de la feature; `abiertos` son los que el paso debe nombrar (null: no hay paso).
  const casos: readonly {
    readonly nombre: string;
    readonly estados: readonly [string, string];
    readonly evidencia: readonly string[];
    readonly abiertos: readonly string[] | null;
  }[] = [
    {
      nombre: "todos entregados y ninguno con x-e2e: nombra los dos abiertos",
      estados: ["awaiting_user_tests", "qa_approved"],
      evidencia: [],
      abiertos: [A, B],
    },
    {
      nombre: "uno ya cerrado no necesita E2E: nombra solo el que sigue abierto",
      estados: ["closed", "awaiting_user_tests"],
      evidencia: [],
      abiertos: [B],
    },
    {
      nombre: "un ticket de la feature sigue en in_progress: todavía no",
      estados: ["awaiting_user_tests", "in_progress"],
      evidencia: [],
      abiertos: null,
    },
    {
      nombre: "con x-e2e en cada ticket abierto: no hay paso",
      estados: ["awaiting_user_tests", "in_qa"],
      evidencia: [A, B],
      abiertos: null,
    },
    {
      nombre: "con x-e2e en uno solo: nombra el otro",
      estados: ["awaiting_user_tests", "in_qa"],
      evidencia: [A],
      abiertos: [B],
    },
  ];

  it.each(casos)("$nombre", ({ estados, evidencia, abiertos }) => {
    conFeature();
    ticketEn(entorno.root, A, estados[0]);
    ticketEn(entorno.root, B, estados[1]);
    for (const id of evidencia) conEvidencia(id, "x-e2e");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);

    const e2e = paso("e2e");
    if (abiertos === null) {
      expect(e2e).toBeUndefined();
      return;
    }
    expect(e2e?.feature).toBe("kardex");
    expect(e2e?.tickets).toEqual(abiertos);
    expect(e2e?.texto).toContain("valmen add-evidence --id <ID> --kind x-e2e");
    for (const id of abiertos) expect(e2e?.texto).toContain(id);
    const impreso = renderSiguientePasoDeJornada(pasos());
    expect(impreso).toContain("Siguiente paso de la jornada:");
    expect(impreso).toContain("valmen add-evidence --id <ID> --kind x-e2e");
  });

  it("una evidencia de otro tipo no cuenta como E2E", () => {
    conFeature();
    ticketEn(entorno.root, A, "awaiting_user_tests");
    ticketEn(entorno.root, B, "awaiting_user_tests");
    conEvidencia(A, "log");
    conEvidencia(B, "log");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);
    expect(paso("e2e")?.tickets).toEqual([A, B]);
  });

  it("C6: un ticket de la jornada que no viene de ninguna feature no genera paso E2E", () => {
    ticketEn(entorno.root, SUELTO, "awaiting_user_tests");
    crearJornada(entorno, [enJornada(SUELTO, 1)]);
    expect(tipos()).not.toContain("e2e");
  });
});

describe("paso de cierre de la feature (R-COR-005)", () => {
  it.each([
    {
      nombre: "feature fuera de complete y todo cerrado",
      feature: "decomposed",
      b: "closed",
      hay: true,
    },
    { nombre: "feature ya en complete", feature: "complete", b: "closed", hay: false },
    { nombre: "feature archivada", feature: "archived", b: "closed", hay: false },
    {
      nombre: "un ticket del grafo en awaiting_user_tests",
      feature: "decomposed",
      b: "awaiting_user_tests",
      hay: false,
    },
  ])("$nombre", ({ feature, b, hay }) => {
    conFeature(feature);
    ticketEn(entorno.root, A, "closed");
    ticketEn(entorno.root, B, b);
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);

    const cierre = paso("cerrar-feature");
    if (!hay) {
      expect(cierre).toBeUndefined();
      return;
    }
    expect(cierre?.feature).toBe("kardex");
    expect(cierre?.texto).toContain("valmen feature verify kardex");
    expect(cierre?.texto).toContain("valmen feature advance kardex --to complete");
    expect(cierre?.texto).not.toContain("--pendientes-del-po");
  });
});

describe("paso de reporte y jornada cerrada", () => {
  it("C11–C12: con la ola agotada y sin otros pasos nombra journey report y journey handoff", () => {
    ticketEn(entorno.root, SUELTO, "awaiting_user_tests");
    conEvidencia(SUELTO, "x-suite");
    crearJornada(entorno, [enJornada(SUELTO, 1)]);
    const reporte = paso("reporte");
    expect(reporte?.feature).toBeNull();
    expect(reporte?.texto).toContain(`valmen journey report --id ${JORNADA}`);
    expect(reporte?.texto).toContain(`valmen journey handoff --id ${JORNADA}`);
  });

  it("C13: con un ticket listo para despachar no hay paso de reporte", () => {
    ticketEn(entorno.root, SUELTO, "approved");
    crearJornada(entorno, [enJornada(SUELTO, 1)]);
    expect(tipos()).toEqual([]);
  });

  it("C14: con un paso E2E pendiente no hay paso de reporte", () => {
    conFeature();
    ticketEn(entorno.root, A, "awaiting_user_tests");
    ticketEn(entorno.root, B, "awaiting_user_tests");
    conEvidencia(A, "x-suite");
    conEvidencia(B, "x-suite");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);
    expect(tipos()).toEqual(["e2e"]);
  });

  it("con un cierre de feature pendiente no hay paso de reporte", () => {
    conFeature();
    ticketEn(entorno.root, A, "closed");
    ticketEn(entorno.root, B, "closed");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);
    expect(tipos()).toEqual(["cerrar-feature"]);
  });

  it("C15: con la jornada cerrada dice que está cerrada y no pide el reporte", () => {
    ticketEn(entorno.root, SUELTO, "awaiting_user_tests");
    crearJornada(entorno, [enJornada(SUELTO, 1)]);
    cerrarJornada(entorno.project(), {
      journeyId: JORNADA,
      occurredAt: "2026-10-08T18:00:00.000Z",
    });
    expect(tipos()).toEqual(["cerrada"]);
    expect(paso("cerrada")?.texto).toContain("2026-10-08T18:00:00.000Z");
    expect(renderSiguientePasoDeJornada(pasos())).not.toContain("journey report");
  });

  it("C16: sin ningún paso que aplicar dice «Ninguno: sigue la ola.»", () => {
    ticketEn(entorno.root, SUELTO, "in_progress");
    crearJornada(entorno, [enJornada(SUELTO, 1)]);
    expect(pasos().pasos).toEqual([]);
    expect(renderSiguientePasoDeJornada(pasos())).toContain("- Ninguno: sigue la ola.");
  });

  it("una ola con espera por ventana todavía no está agotada", () => {
    ticketEn(entorno.root, SUELTO, "approved");
    crearJornada(entorno, [enJornada(SUELTO, 1, { windowId: "noche" })], {
      windows: [
        {
          windowId: "noche",
          startsAt: "2026-10-09T02:00:00.000Z",
          endsAt: "2026-10-09T08:00:00.000Z",
          timeZone: "America/Bogota",
        },
      ],
    });
    expect(tipos()).toEqual([]);
  });
});

describe("journey next --wave imprime el siguiente paso", () => {
  const conProyecto = { project: "ola-lab", wave: true as const, journey: JORNADA };
  const correr = () =>
    journeyNextCommand(conProyecto, { home: entorno.home, ahora: AHORA });

  it("C1/C18: añade la sección después de la ola y deja idéntico el árbol del registro", () => {
    conFeature();
    ticketEn(entorno.root, A, "awaiting_user_tests");
    ticketEn(entorno.root, B, "awaiting_user_tests");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);
    const antes = fotoDelArbol(entorno.root);

    const resultado = correr();
    expect(resultado.exitCode).toBe(EXIT_OK);
    expect(resultado.stdout).toContain("Ola de la jornada dia");
    expect(resultado.stdout).toContain("Siguiente paso de la jornada:");
    expect(resultado.stdout).toContain("valmen add-evidence --id <ID> --kind x-e2e");
    expect(resultado.stdout.indexOf("Siguiente paso de la jornada:")).toBeGreaterThan(
      resultado.stdout.indexOf("Entregados:"),
    );
    expect(fotoDelArbol(entorno.root)).toEqual(antes);
  });

  it("C17: una feature sin feature.md no tumba el comando y el aviso nombra el slug", () => {
    conFeature("decomposed", false);
    ticketEn(entorno.root, A, "awaiting_user_tests");
    ticketEn(entorno.root, B, "awaiting_user_tests");
    crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);

    const resultado = correr();
    expect(resultado.exitCode).toBe(EXIT_OK);
    expect(resultado.stdout).toContain("Siguiente paso de la jornada:");
    expect(resultado.stdout).toMatch(/Aviso:.*kardex/);
    expect(resultado.stdout).not.toContain("add-evidence");
  });
});
