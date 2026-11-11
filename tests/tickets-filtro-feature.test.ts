/**
 * Filtrar la lista de tickets por una o varias features.
 *
 * La procedencia de un ticket la declara el `tickets.yaml` de su feature
 * (`procedenciaDeTicket`). `GET /api/tickets` arma ese mapa una vez, pone la
 * feature en cada fila, ofrece las features con tickets en `featureOptions` y
 * acepta `feature` repetido: con él la lista —y las cuentas de las pestañas—
 * se acota a esas features. Sin el parámetro, todo queda como antes.
 */
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { choosePaths, featurePorTicket, procedenciaDeTicket } from "@valmen/engine";

import { handleApi } from "../packages/server/src/server.js";

let lab: string;

const KARDEX = [
  "BUGFIX-ADMIN-USERS-PRECARGA-20260826",
  "BUGFIX-POS-AUTENTICACION-CAJA-20260828",
];
const POS = ["BUGFIX-LOCALAGENTS-PANEL-20260918"];

function feature(slug: string, titulo: string, ids: readonly string[]): void {
  const carpeta = join(lab, ".valmen", "features", slug);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(
    join(carpeta, "feature.md"),
    `---\nschema_version: 2\nid: ${slug}\ntitle: ${titulo}\nstate: decomposed\ncreated: 2026-01-01\nupdated: 2026-01-01\n---\n`,
  );
  writeFileSync(
    join(carpeta, "tickets.yaml"),
    [
      `feature: ${slug}`,
      "sprints:",
      "  - id: S1",
      "    goal: Todo",
      "    tickets:",
      ...ids.flatMap((id) => [`      - id: ${id}`, "        title: T"]),
      "coverage: []",
      "gaps: []",
      "",
    ].join("\n"),
  );
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-filtro-feature-"));
  cpSync(
    join(import.meta.dirname, "fixtures", "saicloud", "tickets"),
    join(lab, "tickets"),
    {
      recursive: true,
    },
  );
  feature("kardex", "Kardex de inventario", KARDEX);
  feature("pos", "Punto de venta", POS);
});

afterEach(() => rmSync(lab, { recursive: true, force: true }));

function contexto() {
  return {
    root: lab,
    paths: choosePaths(lab),
    credentialsFile: join(lab, "c.yaml"),
    env: {},
  };
}

type Fila = { id: string; feature: { slug: string; title: string } | null };
type Cuerpo = {
  tickets: Fila[];
  featureOptions: { slug: string; title: string; count: number }[];
  summary: { total: number; porTurno: Record<string, number> };
};

async function lista(query: string): Promise<Cuerpo> {
  const r = await handleApi(
    "GET",
    "/api/tickets",
    {},
    contexto(),
    new URLSearchParams(query),
  );
  expect(r.status).toBe(200);
  return r.body as Cuerpo;
}

describe("la feature de cada ticket", () => {
  it("featurePorTicket coincide con procedenciaDeTicket", () => {
    const mapa = featurePorTicket(lab);
    for (const id of [...KARDEX, ...POS, "BUGFIX-ADMIN-USUARIOS-CAJAS-SUCURSAL-20260828"]) {
      expect(mapa.get(id)?.slug ?? null).toBe(procedenciaDeTicket(lab, id)?.slug ?? null);
    }
    expect(mapa.get(KARDEX[0]!)).toEqual({ slug: "kardex", title: "Kardex de inventario" });
  });
});

describe("GET /api/tickets con feature", () => {
  it("cada fila dice su feature y la respuesta ofrece las features con su cuenta", async () => {
    const cuerpo = await lista("turno=cerrados");
    expect(cuerpo.tickets.find((t) => t.id === POS[0])?.feature?.slug).toBe("pos");
    expect(
      cuerpo.tickets.find((t) => t.id === "BUGFIX-ADMIN-USUARIOS-CAJAS-SUCURSAL-20260828")
        ?.feature,
    ).toBeNull();
    expect(cuerpo.featureOptions).toEqual([
      { slug: "kardex", title: "Kardex de inventario", count: 2 },
      { slug: "pos", title: "Punto de venta", count: 1 },
    ]);
  });

  it("con una feature, solo sus tickets, y las cuentas se acotan", async () => {
    const cuerpo = await lista("turno=cerrados&feature=kardex");
    expect(cuerpo.tickets.map((t) => t.id).sort()).toEqual([...KARDEX].sort());
    expect(cuerpo.summary.total).toBe(2);
    expect(cuerpo.summary.porTurno.cerrados).toBe(2);
    // Las opciones no se acotan: se puede sumar otra feature.
    expect(cuerpo.featureOptions.map((f) => f.slug)).toEqual(["kardex", "pos"]);
  });

  it("con varias features, la unión", async () => {
    const cuerpo = await lista("turno=cerrados&feature=kardex&feature=pos");
    expect(cuerpo.tickets.map((t) => t.id).sort()).toEqual([...KARDEX, ...POS].sort());
  });

  it("sin feature, la lista entera como antes", async () => {
    const cuerpo = await lista("turno=cerrados");
    expect(cuerpo.summary.total).toBe(57);
    expect(cuerpo.tickets.length).toBe(57);
  });
});

// ── La vista: el desplegable de features ──────────────────────────────────

import {
  buscarNodos,
  disparar,
  ejecutarInterfaz,
  type NodoFalso,
} from "../scripts/verificar-interfaz.mjs";

const HTML = join(import.meta.dirname, "..", "packages", "server", "web", "index.html");
type Nodo = NodoFalso & {
  attrs: Record<string, string>;
  className: string;
  tagName: string;
  checked?: boolean;
  value?: string;
};

function filaVista(id: string, slug: string | null) {
  return {
    id,
    title: `Título de ${id}`,
    type: "FEATURE",
    module: "X",
    workflowStatus: "in_progress",
    qaStatus: "pending",
    releaseStatus: "unreleased",
    riskLevel: "normal",
    created: "2026-11-01",
    updated: "2026-11-02",
    closedOn: null,
    openPoints: 0,
    totalPoints: 0,
    criticalImpacts: [],
    path: `tickets/2026/${id}/ticket.md`,
    invalid: null,
    publicState: null,
    turno: {
      quien: "agente",
      paso: 5,
      rotulo: "in_progress",
      motivo: null,
      compuerta: null,
    },
    feature:
      slug === null
        ? null
        : { slug, title: slug === "kardex" ? "Kardex de inventario" : "Punto de venta" },
  };
}

describe("la vista de tickets con el filtro de features", () => {
  it("ofrece las features y pide ?feature= al marcar una o varias", async () => {
    const pedidas: URLSearchParams[] = [];
    const vista = await ejecutarInterfaz(HTML, {
      hash: "#/tickets",
      respuesta: (ruta: string) => {
        const url = new URL(ruta, "http://localhost");
        if (url.pathname === "/api/health") return { root: "/p" };
        if (url.pathname === "/api/tickets") {
          pedidas.push(url.searchParams);
          const elegidas = url.searchParams.getAll("feature");
          const todas = [
            filaVista("A-1", "kardex"),
            filaVista("B-1", "pos"),
            filaVista("C-1", null),
          ];
          return {
            summary: {
              total: 3,
              byWorkflow: { in_progress: 3 },
              byType: {},
              porTurno: { activos: 3 },
            },
            tickets:
              elegidas.length === 0
                ? todas
                : todas.filter((t) => elegidas.includes(t.feature?.slug ?? "")),
            featureOptions: [
              { slug: "kardex", title: "Kardex de inventario", count: 1 },
              { slug: "pos", title: "Punto de venta", count: 1 },
            ],
          };
        }
        return {};
      },
    });
    expect(vista.fallos).toEqual([]);
    const raiz = vista.contenido as Nodo;
    const casillas = () =>
      buscarNodos(
        raiz,
        (n: Nodo) =>
          n.tagName === "INPUT" &&
          (n.className ?? "") === "" &&
          n.value !== undefined &&
          ["kardex", "pos"].includes(String(n.value)),
      ) as Nodo[];
    expect(vista.texto).toContain("Todas las features");
    expect(vista.texto).toContain("Kardex de inventario");
    expect(casillas().map((c) => c.value)).toEqual(["kardex", "pos"]);

    const kardex = casillas()[0]!;
    kardex.checked = true;
    await disparar(kardex, "change");
    expect(pedidas.at(-1)?.getAll("feature")).toEqual(["kardex"]);
    const filas = () =>
      (
        buscarNodos(
          raiz,
          (n: Nodo) => n.tagName === "TR" && n.attrs?.["data-ticket"] !== undefined,
        ) as Nodo[]
      ).map((f) => f.attrs["data-ticket"]);
    expect(filas()).toEqual(["A-1"]);

    const pos = casillas()[1]!;
    pos.checked = true;
    await disparar(pos, "change");
    expect(pedidas.at(-1)?.getAll("feature")).toEqual(["kardex", "pos"]);
    expect(filas().sort()).toEqual(["A-1", "B-1"]);
  });
});
