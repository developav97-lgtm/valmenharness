/**
 * Un solo tope de líneas por ticket (R-TAM-001): `delivery-budget` de `.valmen/config.yaml`.
 *
 * Antes había dos números: 600 para la entrega y 900 fijo al descomponer. Ahora el
 * tope sale de la configuración y lo usan por igual la descomposición, la
 * materialización, la entrega y la instrucción que recibe el arquitecto. Sin la clave
 * vale 900.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { featureDecompose } from "../packages/cli/src/features.js";
import { EXIT_INVARIANT } from "../packages/core/src/index.js";
import type { RegistryPaths } from "../packages/engine/src/discovery.js";
import * as engine from "@valmen/engine";
import {
  advanceFeature,
  createFeature,
  decomposeFeature,
  esquemaDescomposicion,
  materializeFeature,
  registrarEntrega,
  sistemaDescomposicion,
  topeDeEntrega,
} from "../packages/engine/src/index.js";
import { listTickets } from "../packages/engine/src/tickets.js";
import { handleApi } from "../packages/server/src/server.js";

const temporales: string[] = [];

afterEach(() => {
  vi.unstubAllGlobals();
  for (const ruta of temporales.splice(0)) rmSync(ruta, { recursive: true, force: true });
});

/** Un proyecto temporal; con `presupuesto`, su config.yaml declara `delivery-budget`. */
function proyecto(presupuesto?: number): string {
  const root = mkdtempSync(join(tmpdir(), "valmen-tope-unico-"));
  temporales.push(root);
  mkdirSync(join(root, ".valmen"), { recursive: true });
  if (presupuesto !== undefined) {
    writeFileSync(
      join(root, ".valmen", "config.yaml"),
      `delivery-budget: ${presupuesto}\n`,
    );
  }
  return root;
}

const SPEC = `# Spec — inventario

## ADDED Requirements

### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento

El sistema DEBE registrar cada movimiento con su saldo resultante.
`;

const MODELO = "FEATURE-INVENTARIO-MODELO-20260921";
const SLUG = "modulo-inventario";

/** Una feature con spec, lista para descomponer. */
function conFeature(root: string): string {
  createFeature({ root, id: SLUG, title: "Módulo de inventario" });
  const carpeta = join(root, ".valmen", "features", SLUG);
  mkdirSync(join(carpeta, "spec", "inventario"), { recursive: true });
  writeFileSync(join(carpeta, "spec", "inventario", "spec.md"), SPEC);
  advanceFeature({ root, slug: SLUG, to: "specified" });
  return root;
}

/** La propuesta de un ticket que cubre el único requisito, con sus líneas estimadas. */
function propuesta(lineas: number) {
  return {
    sprints: [
      {
        id: "S1",
        goal: "Modelo de datos",
        tickets: [
          {
            id: MODELO,
            title: "Modelo de movimientos",
            depends_on: [],
            estimated_lines: lineas,
            estimated_criteria: 10,
          },
        ],
      },
    ],
    coverage: [{ requirement: "R-INV-001", covered_by: [MODELO] }],
  };
}

const rutaGrafo = (root: string): string =>
  join(root, ".valmen", "features", SLUG, "tickets.yaml");

const numstat = (total: number): string => `${total}\t0\tsrc/a.ts\0`;

describe("decomposeFeature lee el tope de delivery-budget", () => {
  const casos = [
    { nombre: "700 rechaza 800 líneas (C1, C4)", tope: 700, lineas: 800, acepta: false },
    { nombre: "1000 acepta 950 líneas (C2)", tope: 1000, lineas: 950, acepta: true },
    { nombre: "900 rechaza 901 líneas (C6)", tope: 900, lineas: 901, acepta: false },
  ];

  it.each(casos)("$nombre", async ({ tope, lineas, acepta }) => {
    const root = conFeature(proyecto(tope));
    const intento = decomposeFeature({
      root,
      slug: SLUG,
      callModel: async () => ({
        proposal: propuesta(lineas),
        decomposer: { provider: "opencode-go", model: "kimi-k3" },
      }),
    });

    if (acepta) {
      expect((await intento).written).toBe(true);
      return;
    }
    const error = await intento.then(
      () => null,
      (caught: unknown) => caught as { message: string; exitCode: number },
    );
    expect(error?.exitCode).toBe(EXIT_INVARIANT);
    // El error nombra el tope configurado y no otro (C4).
    expect(error?.message).toContain(`${tope} líneas`);
    expect(existsSync(rutaGrafo(root))).toBe(false);
  });
});

describe("materializeFeature lee el tope de delivery-budget (C3)", () => {
  it("con 700 no crea ningún ticket si el grafo trae uno de 800 líneas", () => {
    const root = proyecto(700);
    const carpeta = join(root, ".valmen", "features", "kardex");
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
    );
    writeFileSync(join(carpeta, "spec", "inventario", "spec.md"), SPEC);
    writeFileSync(
      join(carpeta, "tickets.yaml"),
      [
        "feature: kardex",
        "sprints:",
        "  - id: S1",
        "    goal: Modelo del kardex",
        "    tickets:",
        `      - id: ${MODELO}`,
        "        title: Modelo de datos",
        "        depends_on: []",
        "        estimated_lines: 800",
        "        estimated_criteria: 10",
        "coverage:",
        "  - requirement: R-INV-001",
        "    covered_by:",
        `      - ${MODELO}`,
        "gaps: []",
        "",
      ].join("\n"),
    );
    const paths: RegistryPaths = { root, ticketsDir: "tickets" };

    let error: { exitCode?: number; message?: string } | undefined;
    try {
      materializeFeature(paths, "kardex");
    } catch (caught) {
      error = caught as { exitCode?: number; message?: string };
    }
    expect(error?.exitCode).toBe(EXIT_INVARIANT);
    expect(error?.message).toContain("700 líneas");
    expect(listTickets(paths)).toEqual([]);
  });
});

describe("la entrega lee el mismo tope", () => {
  it("sin delivery-budget el tope es 900 (C7)", () => {
    expect(topeDeEntrega(proyecto())).toBe(900);
  });

  const casos = [
    { nombre: "901 con tope 900 lo pasa (C5)", total: 901, pasa: true },
    { nombre: "900 con tope 900 no lo pasa (C20)", total: 900, pasa: false },
  ];
  it.each(casos)("$nombre", ({ total, pasa }) => {
    const r = registrarEntrega(numstat(total), proyecto(900));
    expect(r).toMatchObject({ tope: 900, total, pasaElTope: pasa });
  });
});

describe("lo que se le dice al arquitecto lleva el tope", () => {
  it("sistemaDescomposicion(700) nombra «700 líneas» (C8)", () => {
    expect(sistemaDescomposicion(700)).toContain("700 líneas");
    expect(sistemaDescomposicion(700)).not.toContain("900 líneas");
  });

  it("esquemaDescomposicion(700) describe estimated_lines con «como máximo 700» (C9)", () => {
    expect(JSON.stringify(esquemaDescomposicion(700))).toContain("como máximo 700");
  });

  it("la ruta POST /api/features/:slug/decompose envía el tope de 700 (C10)", async () => {
    const root = conFeature(proyecto(700));
    writeFileSync(
      join(root, ".valmen", ".credentials.yaml"),
      ["version: 1", "providers:", "  opencode-go:", '    api-key: "de-prueba"', ""].join(
        "\n",
      ),
      { mode: 0o600 },
    );
    const sistema: string[] = [];
    const fetchFalso = (async (_url: string, init: { body: string }) => {
      const cuerpo = JSON.parse(init.body) as { messages: { content: string }[] };
      sistema.push(cuerpo.messages[0]?.content ?? "");
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(propuesta(300)) } }],
          usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.001 },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    await handleApi(
      "POST",
      `/api/features/${SLUG}/decompose`,
      { provider: "opencode-go", model: "kimi-k3", dryRun: true },
      {
        root,
        credentialsFile: join(root, ".valmen", ".credentials.yaml"),
        env: {},
        fetchImpl: fetchFalso,
      },
    );

    expect(sistema[0]).toContain("700 líneas");
    expect(sistema[0]).not.toContain("900 líneas");
  });

  it("featureDecompose del CLI envía el tope de 700 (C11)", async () => {
    const root = conFeature(proyecto(700));
    const sistema: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const cuerpo = JSON.parse(init.body) as { messages: { content: string }[] };
      sistema.push(cuerpo.messages[0]?.content ?? "");
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(propuesta(300)) } }],
          usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.001 },
        }),
        { status: 200 },
      );
    });

    await featureDecompose(
      root,
      SLUG,
      { "dry-run": true, provider: "opencode-go", model: "kimi-k3" },
      "de-prueba",
    );

    expect(sistema[0]).toContain("700 líneas");
    expect(sistema[0]).not.toContain("900 líneas");
  });
});

describe("las exportaciones de @valmen/engine", () => {
  it("ya no exporta TOPE_DE_LINEAS_AL_DESCOMPONER (C12)", () => {
    expect(Object.keys(engine)).not.toContain("TOPE_DE_LINEAS_AL_DESCOMPONER");
  });

  it("exporta sistemaDescomposicion, esquemaDescomposicion y TOPE_DE_LINEAS_POR_DEFECTO (C19)", () => {
    expect(Object.keys(engine)).toEqual(
      expect.arrayContaining([
        "sistemaDescomposicion",
        "esquemaDescomposicion",
        "TOPE_DE_LINEAS_POR_DEFECTO",
      ]),
    );
    expect((engine as Record<string, unknown>)["TOPE_DE_LINEAS_POR_DEFECTO"]).toBe(900);
  });
});
