/**
 * El tope de tamaño al descomponer (R-DIM-001).
 *
 * La descomposición estima, por ticket, las líneas y los criterios, y rechaza el
 * grafo que trae un ticket sobre el tope (20 criterios, 900 líneas) antes de
 * escribir el `tickets.yaml`. `materializeFeature` repite la comprobación sobre un
 * grafo escrito a mano, pero un grafo sin estimaciones se sigue materializando.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  EXIT_INVARIANT,
  EXIT_SCHEMA,
  parseTicketsYaml,
  renderTicketsYaml,
} from "../packages/core/src/index.js";
import type { RegistryPaths } from "../packages/engine/src/discovery.js";
import {
  advanceFeature,
  attachTicketToFeature,
  createFeature,
  decomposeFeature,
  esquemaDescomposicion,
  materializeFeature,
  sistemaDescomposicion,
} from "../packages/engine/src/index.js";
import { listTickets } from "../packages/engine/src/tickets.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";

const temporales: string[] = [];

function proyecto(): string {
  const root = mkdtempSync(join(tmpdir(), "valmen-tope-"));
  temporales.push(root);
  return root;
}

afterEach(() => {
  for (const ruta of temporales.splice(0)) rmSync(ruta, { recursive: true, force: true });
});

const SPEC = `# Spec — inventario

## ADDED Requirements

### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento

El sistema DEBE registrar cada movimiento con su saldo resultante.

### Requirement: R-INV-002 — El sistema DEBE permitir consultar el saldo

El sistema DEBE mostrar el saldo actual de un producto.
`;

const MODELO = "FEATURE-INVENTARIO-MODELO-20260921";
const SALDOS = "FEATURE-INVENTARIO-SALDOS-20260921";

/** Una feature con spec, lista para descomponer. */
function featureConSpec(root: string): string {
  createFeature({ root, id: "modulo-inventario", title: "Módulo de inventario" });
  const carpeta = join(root, ".valmen", "features", "modulo-inventario");
  mkdirSync(join(carpeta, "spec", "inventario"), { recursive: true });
  writeFileSync(join(carpeta, "spec", "inventario", "spec.md"), SPEC);
  advanceFeature({ root, slug: "modulo-inventario", to: "specified" });
  return root;
}

interface Estimacion {
  readonly estimated_lines?: number;
  readonly estimated_criteria?: number;
}

/** Una propuesta de dos tickets, cada uno con su estimación. */
function propuesta(modelo: Estimacion, saldos: Estimacion) {
  return {
    sprints: [
      {
        id: "S1",
        goal: "Modelo de datos",
        tickets: [{ id: MODELO, title: "Modelo de movimientos", depends_on: [], ...modelo }],
      },
      {
        id: "S2",
        goal: "Consulta de saldos",
        tickets: [
          { id: SALDOS, title: "Pantalla de saldos", depends_on: [MODELO], ...saldos },
        ],
      },
    ],
    coverage: [
      { requirement: "R-INV-001", covered_by: [MODELO] },
      { requirement: "R-INV-002", covered_by: [SALDOS] },
    ],
  };
}

const CHICO: Estimacion = { estimated_lines: 400, estimated_criteria: 10 };
const decomposer = { provider: "opencode-go", model: "kimi-k3" };

function rutaGrafo(root: string): string {
  return join(root, ".valmen", "features", "modulo-inventario", "tickets.yaml");
}

describe("decomposeFeature: el tope de tamaño", () => {
  const casos: readonly {
    readonly nombre: string;
    readonly modelo: Estimacion;
    readonly saldos: Estimacion;
    /** Los tickets que el mensaje del rechazo tiene que nombrar; vacío = se acepta. */
    readonly rechazados: readonly string[];
  }[] = [
    {
      nombre: "24 criterios (C1, C2)",
      modelo: { estimated_lines: 400, estimated_criteria: 24 },
      saldos: CHICO,
      rechazados: [MODELO],
    },
    {
      nombre: "950 líneas (C3)",
      modelo: { estimated_lines: 950, estimated_criteria: 10 },
      saldos: CHICO,
      rechazados: [MODELO],
    },
    {
      nombre: "el borde, 20 criterios y 900 líneas, se acepta (C4)",
      modelo: { estimated_lines: 900, estimated_criteria: 20 },
      saldos: CHICO,
      rechazados: [],
    },
    {
      nombre: "sin estimated_lines (C5)",
      modelo: { estimated_criteria: 10 },
      saldos: CHICO,
      rechazados: [MODELO],
    },
    {
      nombre: "sin estimated_criteria (C5)",
      modelo: CHICO,
      saldos: { estimated_lines: 400 },
      rechazados: [SALDOS],
    },
    {
      nombre: "dos tickets sobre el tope (C6)",
      modelo: { estimated_lines: 400, estimated_criteria: 24 },
      saldos: { estimated_lines: 950, estimated_criteria: 10 },
      rechazados: [MODELO, SALDOS],
    },
  ];

  it.each(casos)("$nombre", async ({ modelo, saldos, rechazados }) => {
    const root = featureConSpec(proyecto());
    const intento = decomposeFeature({
      root,
      slug: "modulo-inventario",
      callModel: async () => ({ proposal: propuesta(modelo, saldos), decomposer }),
    });

    if (rechazados.length === 0) {
      const resultado = await intento;
      expect(resultado.written).toBe(true);
      expect(existsSync(rutaGrafo(root))).toBe(true);
      return;
    }

    const error = await intento.then(
      () => null,
      (caught: unknown) => caught as { message: string; exitCode: number },
    );
    expect(error).not.toBeNull();
    expect(error?.exitCode).toBe(EXIT_INVARIANT);
    for (const id of rechazados) expect(error?.message).toContain(id);
    // Lo que se rechaza no se escribe: sin grafo no hay nada que materializar.
    expect(existsSync(rutaGrafo(root))).toBe(false);
  });

  it("el tickets.yaml que escribe lleva las dos estimaciones de cada ticket (C7)", async () => {
    const root = featureConSpec(proyecto());
    const resultado = await decomposeFeature({
      root,
      slug: "modulo-inventario",
      callModel: async () => ({
        proposal: propuesta(
          { estimated_lines: 450, estimated_criteria: 12 },
          { estimated_lines: 300, estimated_criteria: 7 },
        ),
        decomposer,
      }),
    });

    const escrito = readFileSync(rutaGrafo(root), "utf8");
    expect(escrito).toBe(resultado.yaml);
    expect(escrito).toContain("estimated_lines: 450");
    expect(escrito).toContain("estimated_criteria: 12");
    expect(escrito).toContain("estimated_lines: 300");
    expect(escrito).toContain("estimated_criteria: 7");
  });
});

describe("tickets.yaml con estimaciones", () => {
  const requisitos = [
    { id: "R-INV-001", statement: "El sistema DEBE registrar" },
    { id: "R-INV-002", statement: "El sistema DEBE consultar" },
  ];

  const yaml = renderTicketsYaml({
    feature: "modulo-inventario",
    origin: { provider: "opencode-go", model: "kimi-k3" },
    decomposition: {
      sprints: [
        {
          id: "S1",
          goal: "Modelo de datos",
          tickets: [
            {
              id: MODELO,
              title: "Modelo",
              dependsOn: [],
              estimatedLines: 450,
              estimatedCriteria: 12,
            },
          ],
        },
      ],
      coverage: [
        { requirement: "R-INV-001", coveredBy: [MODELO] },
        { requirement: "R-INV-002", coveredBy: [MODELO] },
      ],
      gaps: [],
    },
  });

  it("la ida y vuelta no cambia un byte (C8)", () => {
    expect(yaml).toContain("estimated_lines: 450");
    expect(yaml).toContain("estimated_criteria: 12");
    const documento = parseTicketsYaml(yaml, requisitos);
    expect(renderTicketsYaml(documento)).toBe(yaml);
  });

  it("un estimated_criteria que no es un entero falla con el código de esquema (C9)", () => {
    const roto = yaml.replace("estimated_criteria: 12", "estimated_criteria: muchos");
    let error: { exitCode?: number } | undefined;
    try {
      parseTicketsYaml(roto, requisitos);
    } catch (caught) {
      error = caught as { exitCode?: number };
    }
    expect(error?.exitCode).toBe(EXIT_SCHEMA);
  });
});

describe("el arquitecto sabe del tope", () => {
  it("esquemaDescomposicion(900) exige las dos estimaciones por ticket (C10)", () => {
    const ticket = (
      esquemaDescomposicion(900) as unknown as {
        properties: {
          sprints: {
            items: {
              properties: {
                tickets: {
                  items: {
                    properties: Record<string, { type?: string }>;
                    required: string[];
                  };
                };
              };
            };
          };
        };
      }
    ).properties.sprints.items.properties.tickets.items;
    expect(ticket.required).toEqual(
      expect.arrayContaining(["estimated_lines", "estimated_criteria"]),
    );
    expect(ticket.properties["estimated_lines"]?.type).toBe("integer");
    expect(ticket.properties["estimated_criteria"]?.type).toBe("integer");
  });

  it("sistemaDescomposicion(900) nombra el tope de criterios (C11) y el de líneas (C12)", () => {
    expect(sistemaDescomposicion(900)).toMatch(/20 criterios/);
    expect(sistemaDescomposicion(900)).toMatch(/900 líneas/);
  });
});

describe("materializeFeature: el tope sobre un grafo escrito a mano", () => {
  const SPEC_KARDEX = `### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento

El kardex lista entradas y salidas con su saldo.

### Requirement: R-INV-002 — El sistema DEBE permitir exportar

La pantalla ofrece exportar a PDF.
`;

  const A = "FEATURE-INVENTARIO-MODELO-20260924";
  const B = "FEATURE-INVENTARIO-API-20260924";

  function grafo(estimacionA: readonly string[]): string {
    return [
      "feature: kardex",
      "sprints:",
      "  - id: S1",
      "    goal: Modelo y API del kardex",
      "    tickets:",
      `      - id: ${A}`,
      "        title: Modelo de datos",
      "        depends_on: []",
      ...estimacionA.map((linea) => `        ${linea}`),
      `      - id: ${B}`,
      "        title: API de consulta",
      "        depends_on:",
      `          - ${A}`,
      "coverage:",
      "  - requirement: R-INV-001",
      "    covered_by:",
      `      - ${A}`,
      `      - ${B}`,
      "  - requirement: R-INV-002",
      "    covered_by:",
      `      - ${B}`,
      "gaps: []",
      "",
    ].join("\n");
  }

  function laboratorio(texto: string): { lab: string; paths: RegistryPaths } {
    const lab = proyecto();
    const carpeta = join(lab, ".valmen", "features", "kardex");
    mkdirSync(join(carpeta, "spec", "inventario"), { recursive: true });
    writeFileSync(
      join(carpeta, "feature.md"),
      [
        "---",
        "schema_version: 2",
        "id: kardex",
        "title: Kardex de inventario",
        "state: decomposed",
        "created: 2026-09-24",
        "updated: 2026-09-24",
        "---",
        "",
        "# Kardex de inventario",
        "",
      ].join("\n"),
      "utf8",
    );
    writeFileSync(join(carpeta, "spec", "inventario", "spec.md"), SPEC_KARDEX, "utf8");
    writeFileSync(join(carpeta, "tickets.yaml"), texto, "utf8");
    return { lab, paths: { root: lab, ticketsDir: "tickets" } };
  }

  it("un ticket estimado en 24 criterios no se materializa y no se crea ninguno (C13, C14)", () => {
    const { paths } = laboratorio(
      grafo(["estimated_lines: 300", "estimated_criteria: 24"]),
    );
    let error: { message: string; exitCode: number } | undefined;
    try {
      materializeFeature(paths, "kardex");
    } catch (caught) {
      error = caught as { message: string; exitCode: number };
    }
    expect(error?.exitCode).toBe(EXIT_INVARIANT);
    expect(error?.message).toContain(A);
    expect(listTickets(paths)).toEqual([]);
  });

  it("un tickets.yaml sin estimaciones se sigue materializando (C15)", () => {
    const { paths } = laboratorio(grafo([]));
    const resultado = materializeFeature(paths, "kardex");
    expect(resultado.created).toEqual([A, B]);
  });
});

describe("anexar un ticket a un grafo con estimaciones", () => {
  it("conserva las estimaciones de los tickets que ya estaban (C16)", () => {
    const lab = proyecto();
    const carpeta = join(lab, ".valmen", "features", "kardex");
    mkdirSync(join(carpeta, "spec", "inventario"), { recursive: true });
    writeFileSync(
      join(carpeta, "feature.md"),
      [
        "---",
        "schema_version: 2",
        "id: kardex",
        "title: Kardex de inventario",
        "state: in_progress",
        "created: 2026-09-24",
        "updated: 2026-09-24",
        "---",
        "",
        "# Kardex de inventario",
        "",
      ].join("\n"),
      "utf8",
    );
    writeFileSync(
      join(carpeta, "spec", "inventario", "spec.md"),
      "### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento\n\nEl kardex lista entradas y salidas con su saldo.\n",
      "utf8",
    );
    const grafo = [
      "feature: kardex",
      "sprints:",
      "  - id: S1",
      "    goal: Modelo y API del kardex",
      "    tickets:",
      "      - id: FEATURE-INVENTARIO-MODELO-20260924",
      "        title: Modelo de datos",
      "        depends_on: []",
      "        estimated_lines: 450",
      "        estimated_criteria: 12",
      "coverage:",
      "  - requirement: R-INV-001",
      "    covered_by:",
      "      - FEATURE-INVENTARIO-MODELO-20260924",
      "gaps: []",
      "",
    ].join("\n");
    writeFileSync(join(carpeta, "tickets.yaml"), grafo, "utf8");

    const nuevo = "IMPROVEMENT-INVENTARIO-AJUSTES-20260925";
    const dirTicket = join(lab, "tickets", "2026", nuevo);
    mkdirSync(dirTicket, { recursive: true });
    writeFileSync(
      join(dirTicket, "ticket.md"),
      renderFixtureTicket({ id: nuevo, title: "Ajustes", workflowStatus: "in_progress" }),
      "utf8",
    );

    attachTicketToFeature({
      paths: { root: lab, ticketsDir: "tickets" },
      slug: "kardex",
      ticketId: nuevo,
    });

    const escrito = readFileSync(join(carpeta, "tickets.yaml"), "utf8");
    expect(escrito).toContain(`      - id: ${nuevo}`);
    expect(escrito).toContain("estimated_lines: 450");
    expect(escrito).toContain("estimated_criteria: 12");
  });
});
