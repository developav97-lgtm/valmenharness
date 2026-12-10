/**
 * FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129: el mapa visual del flujo de la corrida.
 *
 * Servidor: `GET /api/corrida/resumen` suma `llamadas`, `descripcion` y `entregas`, y
 * `GET /api/corrida/agentes` no cambia. Vista: el mapa se pinta desde el resumen (DOM mínimo de
 * `ejecutarInterfaz`) y sus estilos usan solo variables del tema. Todo sobre un registro
 * temporal y transcripts sintéticos: ninguna prueba lee el HOME ni el registro reales.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createJourney, grantDelegation } from "../packages/engine/src/index.js";
import { handleApi, type ServerContext } from "../packages/server/src/server.js";
import { ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";
import { escribirSesionDeClaude } from "./helpers/claude.js";
import { crearEntornoOla, enJornada, ticketEn, type EntornoOla } from "./helpers/ola.js";

const SLUG = "mapa";
const JOR = "JOR-20261129";
const T0 = Date.parse("2026-11-29T12:00:00.000Z");
const AHORA = T0 + 600_000;
const iso = (s: number): string => new Date(T0 + s * 1000).toISOString();
const idDe = (n: number): string => `FEATURE-MAPA-N${String(n).padStart(3, "0")}-20261129`;

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");
const fuente = readFileSync(HTML, "utf8");

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => {
  vi.useRealTimers();
  entorno.limpiar();
});

function escribirFeature(ids: string[]): void {
  const base = join(entorno.root, ".valmen", "features", SLUG);
  mkdirSync(join(base, "spec", "x"), { recursive: true });
  const lineas = [`feature: ${SLUG}`, "sprints:", "  - id: S1", "    goal: Meta", "    tickets:"];
  for (const id of ids) lineas.push(`      - id: ${id}`, "        title: Ticket", "        depends_on: []");
  lineas.push("coverage:", "  - requirement: R-MAPA-X", "    covered_by:", `      - ${ids[0]}`, "gaps: []", "");
  writeFileSync(join(base, "tickets.yaml"), lineas.join("\n"), "utf8");
  writeFileSync(
    join(base, "feature.md"),
    `---\nschema_version: 2\nid: ${SLUG}\ntitle: ${SLUG}\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# ${SLUG}\n`,
    "utf8",
  );
  writeFileSync(
    join(base, "spec", "x", "spec.md"),
    "### Requirement: R-MAPA-X — El sistema DEBE mapear\n\nTexto.\n",
    "utf8",
  );
}

function montar(n: number): string[] {
  const ids = Array.from({ length: n }, (_, i) => idDe(i + 1));
  escribirFeature(ids);
  ids.forEach((id) => ticketEn(entorno.root, id, "in_progress"));
  createJourney(entorno.project(), {
    revisionId: "rev-1",
    journeyId: JOR,
    occurredAt: iso(0),
    tickets: ids.map((id, i) => enJornada(id, i + 1)),
  });
  grantDelegation({
    paths: entorno.project().paths,
    feature: SLUG,
    quote: "Ejecuta la feature mapa de corrido",
    actor: "Juan",
    now: () => new Date(iso(0)),
  });
  return ids;
}

/** Un subagente: abre con el ticket, llama las herramientas dadas y, si `termina`, cierra con end_turn. */
function subagente(ticket: string, herramientas: string[], termina = false): string[] {
  const lineas = [
    JSON.stringify({
      type: "user",
      timestamp: iso(300),
      cwd: "/work/x",
      message: { role: "user", content: `Implementa ${ticket}` },
    }),
    ...herramientas.map((nombre, i) =>
      JSON.stringify({
        type: "assistant",
        timestamp: iso(301 + i),
        message: {
          id: `m-${ticket}-${i}`,
          role: "assistant",
          model: "claude-sonnet-5-5",
          content: [{ type: "tool_use", id: `h-${ticket}-${i}`, name: nombre, input: {} }],
          stop_reason: "tool_use",
        },
      }),
    ),
  ];
  if (termina)
    lineas.push(
      ...herramientas.map((_, i) =>
        JSON.stringify({
          type: "user",
          timestamp: iso(320 + i),
          message: {
            role: "user",
            content: [{ type: "tool_result", tool_use_id: `h-${ticket}-${i}`, content: "ok" }],
          },
        }),
      ),
      JSON.stringify({
        type: "assistant",
        timestamp: iso(330),
        message: {
          id: `fin-${ticket}`,
          role: "assistant",
          model: "claude-sonnet-5-5",
          content: [{ type: "text", text: "listo" }],
          stop_reason: "end_turn",
        },
      }),
    );
  return lineas;
}

function archivosMeta(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? archivosMeta(ruta) : n.endsWith(".meta.json") ? [ruta] : [];
  });
}

function sesion(subagentes: string[][], descripciones: string[] = []): void {
  escribirSesionDeClaude(entorno.home, {
    root: entorno.root,
    id: "orquestadora-1",
    lineas: [
      JSON.stringify({ type: "user", timestamp: iso(0), message: { role: "user", content: "orquesta" } }),
      JSON.stringify({
        type: "assistant",
        timestamp: iso(1),
        message: { id: "p-1", role: "assistant", model: "claude-opus-5-5", content: [{ type: "text", text: "ok" }], stop_reason: "tool_use" },
      }),
    ],
    subagentes,
    modificado: new Date(T0),
  });
  const metas = archivosMeta(entorno.home).sort();
  descripciones.forEach((descripcion, i) => {
    const ruta = metas[i];
    if (ruta !== undefined)
      writeFileSync(ruta, JSON.stringify({ agentType: "Explore", spawnDepth: 1, description: descripcion }), "utf8");
  });
}

function contexto(): ServerContext {
  const project = entorno.project();
  return {
    root: entorno.root,
    paths: project.paths,
    authorizedProject: project,
    credentialsFile: join(entorno.home, "credentials"),
    bindingsFile: join(entorno.home, ".valmen", "bindings.local.yaml"),
    env: {},
    home: entorno.home,
  };
}

async function pedir(ruta: string) {
  vi.useFakeTimers({ toFake: ["Date"], now: AHORA });
  return handleApi("GET", ruta, {}, contexto());
}

interface Sesion {
  principal: boolean;
  ticket: string | null;
  descripcion?: string | null;
  llamadas?: { nombre: string; cuenta: number }[];
}
interface Resumen {
  features: { sesiones: Sesion[]; entregas?: number }[];
}

describe("servidor: llamadas, tarea y entregas por sesión", () => {
  it("C1: cada sesión del resumen trae `llamadas` con el conteo por herramienta", async () => {
    const [a] = montar(1);
    sesion([subagente(a as string, ["Edit", "Edit", "Edit", "Bash", "Read"])]);
    const r = await pedir("/api/corrida/resumen");
    const sub = ((r.body as Resumen).features[0]?.sesiones ?? []).find((s) => !s.principal);
    expect(sub?.llamadas).toEqual(
      expect.arrayContaining([
        { nombre: "Edit", cuenta: 3 },
        { nombre: "Bash", cuenta: 1 },
        { nombre: "Read", cuenta: 1 },
      ]),
    );
    expect(sub?.llamadas?.[0]).toEqual({ nombre: "Edit", cuenta: 3 });
  });

  it("C1: con más de cinco herramientas distintas agrupa el resto en «otras»", async () => {
    const [a] = montar(1);
    sesion([subagente(a as string, ["A1", "A1", "A1", "B2", "B2", "C3", "D4", "E5", "F6", "G7"])]);
    const r = await pedir("/api/corrida/resumen");
    const sub = ((r.body as Resumen).features[0]?.sesiones ?? []).find((s) => !s.principal);
    expect(sub?.llamadas).toHaveLength(6);
    expect(sub?.llamadas?.at(-1)?.nombre).toBe("otras");
    const suma = (sub?.llamadas ?? []).reduce((t, l) => t + l.cuenta, 0);
    expect(suma).toBe(10);
  });

  it("C2: la forma pública de /api/corrida/agentes no trae `llamadas` ni `herramientas`", async () => {
    const [a] = montar(1);
    sesion([subagente(a as string, ["Edit", "Bash"])]);
    const r = await pedir("/api/corrida/agentes");
    const filas = ((r.body as { agentes?: Record<string, unknown>[] }).agentes ??
      (r.body as Record<string, unknown>[])) as Record<string, unknown>[];
    expect(filas.length).toBeGreaterThan(0);
    for (const fila of filas) {
      expect(fila).not.toHaveProperty("llamadas");
      expect(fila).not.toHaveProperty("herramientas");
    }
  });

  it("C3: cada subagente trae su tarea, la `descripcion` recortada a 500 caracteres", async () => {
    const [a, b] = montar(2);
    sesion(
      [subagente(a as string, ["Edit"]), subagente(b as string, ["Edit"])],
      ["Implementar el mapa", "x".repeat(900)],
    );
    const r = await pedir("/api/corrida/resumen");
    const subs = ((r.body as Resumen).features[0]?.sesiones ?? []).filter((s) => !s.principal);
    const porTicket = new Map(subs.map((s) => [s.ticket, s.descripcion]));
    expect(porTicket.get(a as string)).toBe("Implementar el mapa");
    const larga = porTicket.get(b as string) ?? "";
    expect(Array.from(larga).length).toBeLessThanOrEqual(500);
    expect(larga.endsWith("…")).toBe(true);
  });

  it("C4: `entregas` cuenta los subagentes terminados de la feature", async () => {
    const [a, b, c] = montar(3);
    sesion([
      subagente(a as string, ["Edit"], true),
      subagente(b as string, ["Edit"], true),
      subagente(c as string, ["Edit"], false),
    ]);
    const r = await pedir("/api/corrida/resumen");
    const f = (r.body as Resumen).features[0];
    expect(f?.entregas).toBe(2);
    // Los terminados no se listan como sesiones vivas.
    expect((f?.sesiones ?? []).filter((s) => !s.principal)).toHaveLength(1);
  });
});

type Nodo = { tagName?: string; _texto?: string; className?: string; title?: string; style?: Record<string, string>; children: Nodo[]; attrs?: Record<string, string> };
const textoDe = (n: Nodo | undefined): string =>
  n === undefined ? "" : [n._texto ?? "", ...n.children.map(textoDe)].filter((p) => p !== "").join(" | ");
const buscar = (n: Nodo | undefined, prueba: (x: Nodo) => boolean): Nodo[] =>
  n === undefined ? [] : [...(prueba(n) ? [n] : []), ...n.children.flatMap((h) => buscar(h, prueba))];
const conClase = (n: Nodo, c: string) => (n.className ?? "").split(" ").includes(c);

const FEATURE = {
  feature: "mapa",
  jornada: "JOR-1",
  delegacion: "DEL-1",
  tramo: { actual: 1, total: 2 },
  tickets: { pendientes: 0, enCurso: 2, awaitingUserTests: 0, cerrados: 1 },
  entregas: 3,
  sesiones: [
    {
      agente: "orq",
      principal: true,
      ticket: null,
      modelo: "claude-opus-5-5",
      esfuerzo: "high",
      estado: "trabajando",
      herramientas: 10,
      llamadas: [
        { nombre: "Agent", cuenta: 6 },
        { nombre: "Bash", cuenta: 3 },
      ],
    },
    {
      agente: "a1",
      principal: false,
      ticket: "FEATURE-WEB-UNO-20261129",
      descripcion: "Implementar el mapa visual",
      modelo: "claude-sonnet-5-5",
      esfuerzo: "high",
      estado: "trabajando",
      herramientas: 8,
      llamadas: [
        { nombre: "Edit", cuenta: 8 },
        { nombre: "Read", cuenta: 2 },
      ],
    },
  ],
  esperaAlPo: [],
  consumo: {
    medido: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, sesiones: 1 },
    restante: { tokensSubagentes: 0, costeUsd: 0 },
  },
  aviso: null,
};

async function abrir(feature: unknown) {
  const r = await ejecutarInterfaz(HTML, {
    hash: "#/resumen",
    localStorage: { "valmen.project": "valmen-harness" },
    respuesta: (ruta: string) => {
      const p = new URL(ruta, "http://localhost").pathname;
      if (p === "/api/health") return { root: RAIZ };
      if (p === "/api/portafolio")
        return { projects: [{ projectId: "valmen-harness", name: "Harness", available: true }] };
      if (p === "/api/corrida/resumen") return { features: [feature] };
      return {};
    },
  });
  expect(r.fallos).toEqual([]);
  return r.contenido as Nodo;
}

describe("vista: el mapa del flujo", () => {
  it("C5: pinta por feature el nodo del orquestador con su modelo", async () => {
    const contenido = await abrir(FEATURE);
    const nodos = buscar(contenido, (n) => conClase(n, "mapa-orquestador"));
    expect(nodos).toHaveLength(1);
    expect(textoDe(nodos[0])).toContain("claude-opus-5-5");
  });

  it("C6: pinta las barras de herramientas con ancho proporcional a las llamadas", async () => {
    const contenido = await abrir(FEATURE);
    const sub = buscar(contenido, (n) => conClase(n, "mapa-sub"))[0];
    const barras = buscar(sub, (n) => conClase(n, "mapa-barra"));
    expect(barras).toHaveLength(2);
    expect(textoDe(barras[0])).toContain("Edit");
    expect(barras[0]?.style?.["width"]).toBe("100%");
    expect(barras[1]?.style?.["width"]).toBe("25%");
  });

  it("C7: pinta cada subagente en ejecución con su tarea", async () => {
    const contenido = await abrir(FEATURE);
    const subs = buscar(contenido, (n) => conClase(n, "mapa-sub"));
    expect(subs).toHaveLength(1);
    expect(textoDe(subs[0])).toContain("Implementar el mapa visual");
    expect(textoDe(subs[0])).toContain("FEATURE-WEB-UNO-20261129");
  });

  it("C8: pinta el retorno al orquestador con el número de entregas", async () => {
    const contenido = await abrir(FEATURE);
    const retorno = buscar(contenido, (n) => conClase(n, "mapa-retorno"));
    expect(retorno).toHaveLength(1);
    expect(textoDe(retorno[0])).toMatch(/3\s+entregas/);
  });

  it("C9: sin sesiones vivas muestra «Sin sesiones vivas» y tolera campos ausentes", async () => {
    const contenido = await abrir({ ...FEATURE, sesiones: [], entregas: undefined });
    expect(textoDe(contenido)).toContain("Sin sesiones vivas");
    const viejo = await abrir({
      ...FEATURE,
      sesiones: [{ agente: "a9", principal: false, ticket: null, modelo: null, esfuerzo: null, estado: "trabajando", herramientas: 1 }],
      entregas: undefined,
    });
    expect(buscar(viejo, (n) => conClase(n, "mapa-sub"))).toHaveLength(1);
  });
});

describe("estilos del mapa", () => {
  it("C11: las reglas `.mapa-*` usan solo variables del tema, sin colores a mano", () => {
    const reglas = [...fuente.matchAll(/^\s*\.mapa-[^{]*\{[^}]*\}/gm)].map((m) => m[0]);
    expect(reglas.length).toBeGreaterThan(5);
    for (const regla of reglas) {
      expect(regla).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![\w-])(?=[\s;,)])/);
      expect(regla).not.toMatch(/\brgba?\(|\bhsla?\(/);
    }
    expect(reglas.join("\n")).toMatch(/var\(--/);
  });
});

describe("legibilidad de las barras (POINT-001)", () => {
  it("POINT-001: la barra muestra el nombre corto y la cuenta completos, y su regla no recorta con elipsis", async () => {
    const sesiones = FEATURE.sesiones.map((s) =>
      s.principal
        ? s
        : { ...s, llamadas: [{ nombre: "Edit", cuenta: 20 }, { nombre: "mcp__x__herramienta", cuenta: 2 }] },
    );
    const contenido = await abrir({ ...FEATURE, sesiones });
    const sub = buscar(contenido, (n) => conClase(n, "mapa-sub"))[0];
    const barras = buscar(sub, (n) => conClase(n, "mapa-barra"));
    expect(textoDe(barras[1])).toContain("herramienta");
    expect(textoDe(barras[1])).not.toContain("mcp__");
    expect(textoDe(barras[1])).toContain("2");
    expect(barras[1]?.title).toContain("mcp__x__herramienta");
    expect(barras[1]?.style?.["width"]).toBe("10%");
    const regla = fuente.match(/^\s*\.mapa-barra\s*\{[^}]*\}/m)?.[0] ?? "";
    expect(regla).not.toMatch(/text-overflow:\s*ellipsis/);
  });
});
