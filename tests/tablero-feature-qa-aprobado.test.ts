/**
 * El tablero «Por estado» de una feature cuenta igual que su tarjeta.
 *
 * En SaiOpenCloud, `inventario-documentos-saiopen` tenía 38 tickets `closed`, 2
 * `qa_approved` y 3 `approved`. La tarjeta decía «38/43 cerrados · 2 en pruebas»
 * y el tablero «Cerrado · 40»: el tablero metía `qa_approved` en «Cerrado»,
 * mientras la tarjeta, los sprints y el grafo lo cuentan entre lo entregado que
 * espera pruebas o QA (`FEATURES_EN_PRUEBAS`). Un ticket QA-aprobado todavía no
 * está cerrado: le falta el cierre.
 */
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";

const HTML = join(import.meta.dirname, "..", "packages", "server", "web", "index.html");

function tk(id: string, state: string): Record<string, unknown> {
  return { id, title: `Ticket ${id}`, dependsOn: [], exists: true, state };
}

const SPRINTS = [
  {
    id: "S1",
    goal: "Todo",
    tickets: [
      tk("A-CERRADO-1", "closed"),
      tk("A-CERRADO-2", "closed"),
      tk("A-QA-1", "qa_approved"),
      tk("A-QA-2", "qa_approved"),
      tk("A-APROBADO", "approved"),
    ],
  },
];

const FEATURE = {
  id: "inventario",
  title: "Inventario",
  state: "decomposed",
  created: "2026-10-28",
  updated: "2026-10-28",
  path: ".valmen/features/inventario/feature.md",
  invalid: null,
  hasSpec: true,
  hasDesign: false,
  hasDecomposition: true,
  hasVerify: false,
  hasAssets: false,
  requirements: 1,
  tickets: 5,
  closedTickets: 2,
  deliveredTickets: 2,
  gaps: 0,
  transitions: [],
  brief: "# Inventario\n",
  specs: [],
  design: null,
  ticketsYaml: "feature: inventario\n",
  decomposition: { origin: null, sprints: SPRINTS, requirements: [], gaps: [] },
  decompositionError: null,
  cycles: [],
};

function respuestas(ruta: string): unknown {
  if (ruta.includes("/api/features/")) return FEATURE;
  if (ruta.includes("/api/features")) {
    return {
      summary: { total: 1, decomposed: 1, withGaps: 0, invalid: 0 },
      features: [FEATURE],
    };
  }
  if (ruta.includes("/api/health")) return { root: "/proyecto" };
  return {};
}

describe("el tablero por estado coincide con la tarjeta de la feature", () => {
  it("cuenta qa_approved en «Por probar», no en «Cerrado»", async () => {
    const { texto, fallos } = await ejecutarInterfaz(HTML, {
      hash: "#/feature/inventario",
      respuesta: respuestas,
    });
    expect(fallos).toEqual([]);
    // La tarjeta: 2/5 cerrados · 2 en pruebas.
    expect(texto).toContain("2/5 cerrados · 2 en pruebas");
    // El tablero dice lo mismo.
    expect(texto).toContain("Cerrado · 2");
    expect(texto).toContain("Por probar · 2");
    expect(texto).not.toContain("Cerrado · 4");
  });
});
