/**
 * FEATURE-WEB-MAPA-CORRIDA-V2-20261129: el mapa de la corrida v2.
 *
 * Servidor: `GET /api/corrida/resumen` suma `tipo`, `avance` y `ultimaHerramienta` por sesión y,
 * por feature, `catalogo` y `registro`; `GET /api/corrida/agentes` no cambia. Vista: el mapa se
 * pinta desde el resumen, el mensajero solo se mueve cuando cambia el estado entre dos resúmenes
 * y los estilos usan solo variables del tema. Todo sobre un registro temporal y transcripts
 * sintéticos: ninguna prueba lee el HOME ni el registro reales.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  appendDelegationEvent,
  createJourney,
  delegacionAbierta,
  grantDelegation,
  scanFixedColors,
} from "../packages/engine/src/index.js";
import { avanceDeTicket } from "../packages/server/src/resumen-corrida.js";
import { handleApi, type ServerContext } from "../packages/server/src/server.js";
import { disparar, ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";
import type { NodoFalso } from "../scripts/verificar-interfaz.mjs";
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

/** Una feature de `n` tickets; `estados` fija el de cada uno (por omisión in_progress) y `sinTicket` omite el archivo. */
function montar(n: number, estados: string[] = [], sinTicket: number[] = []): string[] {
  const ids = Array.from({ length: n }, (_, i) => idDe(i + 1));
  escribirFeature(ids);
  ids.forEach((id, i) => {
    if (!sinTicket.includes(i)) ticketEn(entorno.root, id, estados[i] ?? "in_progress");
  });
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

/** Un subagente: abre con el ticket, llama las herramientas dadas (con `entrada`) y, si `termina`, cierra con end_turn. */
function subagente(ticket: string, herramientas: string[], termina = false, entrada: unknown = {}): string[] {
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
          content: [{ type: "tool_use", id: `h-${ticket}-${i}`, name: nombre, input: entrada }],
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

/** La sesión orquestadora (con su última herramienta) y los subagentes; `metas` pisa el meta.json de cada uno en orden. */
function sesion(subagentes: string[][], metas: Record<string, unknown>[] = []): void {
  escribirSesionDeClaude(entorno.home, {
    root: entorno.root,
    id: "orquestadora-1",
    lineas: [
      JSON.stringify({ type: "user", timestamp: iso(0), message: { role: "user", content: "orquesta" } }),
      JSON.stringify({
        type: "assistant",
        timestamp: iso(1),
        message: {
          id: "p-1",
          role: "assistant",
          model: "claude-opus-5-5",
          content: [{ type: "tool_use", id: "p-h-1", name: "Agent", input: { prompt: "SECRETO-DEL-PROMPT" } }],
          stop_reason: "tool_use",
        },
      }),
    ],
    subagentes,
    modificado: new Date(T0),
  });
  const rutas = archivosMeta(entorno.home).sort();
  metas.forEach((meta, i) => {
    const ruta = rutas[i];
    if (ruta !== undefined) writeFileSync(ruta, JSON.stringify({ spawnDepth: 1, ...meta }), "utf8");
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
  agente: string;
  principal: boolean;
  ticket: string | null;
  tipo?: string | null;
  avance?: number | null;
  ultimaHerramienta?: string | null;
  estado: string;
  herramientas: number | null;
  descripcion: string | null;
  llamadas: { nombre: string; cuenta: number }[];
}
interface Catalogo {
  origen: string;
  agentes: { nombre: string; invocaciones: number }[];
}
interface Registro {
  hora: string;
  agente: string;
  evento: string;
}
interface Resumen {
  features: {
    sesiones: Sesion[];
    entregas: number;
    tramo: { actual: number; total: number };
    tickets: Record<string, number>;
    catalogo?: Catalogo[];
    registro?: Registro[];
  }[];
}
const subsDe = (r: { body: unknown }): Sesion[] =>
  ((r.body as Resumen).features[0]?.sesiones ?? []).filter((s) => !s.principal);

describe("servidor: lo que suma el resumen", () => {
  it("C1: el `tipo` de cada subagente sale de `agentType` y es null si falta", async () => {
    const [a, b] = montar(2);
    sesion(
      [subagente(a as string, ["Edit"]), subagente(b as string, ["Edit"])],
      [{ agentType: "general-purpose" }, { agentType: undefined }],
    );
    const porTicket = new Map(subsDe(await pedir("/api/corrida/resumen")).map((s) => [s.ticket, s.tipo]));
    expect(porTicket.get(a as string)).toBe("general-purpose");
    expect(porTicket.get(b as string)).toBeNull();
  });

  it("C2: el `avance` sigue el estado real del ticket y es null sin ticket", async () => {
    const tabla: [string, number][] = [
      ["intake", 0],
      ["analyzed", 20],
      ["planned", 40],
      ["approved", 50],
      ["in_progress", 60],
      ["awaiting_user_tests", 80],
      ["in_qa", 90],
      ["qa_approved", 100],
      ["closed", 100],
    ];
    for (const [estado, esperado] of tabla) expect(avanceDeTicket(estado)).toBe(esperado);
    expect(avanceDeTicket(null)).toBeNull();
    expect(avanceDeTicket("sin-ticket")).toBeNull();

    const [a, b] = montar(2, ["planned"], [1]);
    sesion([subagente(a as string, ["Edit"]), subagente(b as string, ["Edit"])]);
    const porTicket = new Map(subsDe(await pedir("/api/corrida/resumen")).map((s) => [s.ticket, s.avance]));
    expect(porTicket.get(a as string)).toBe(40);
    expect(porTicket.get(b as string)).toBeNull();
  });

  it("C3: la `ultimaHerramienta` de cada sesión sale sin texto de prompts", async () => {
    const [a] = montar(1);
    sesion([subagente(a as string, ["Read", "Edit"], false, { comando: "SECRETO-DEL-PROMPT" })]);
    const r = await pedir("/api/corrida/resumen");
    const sesiones = (r.body as Resumen).features[0]?.sesiones ?? [];
    expect(sesiones.find((s) => s.principal)?.ultimaHerramienta).toBe("Agent");
    expect(sesiones.find((s) => !s.principal)?.ultimaHerramienta).toBe("Edit");
    expect(JSON.stringify(r.body)).not.toContain("SECRETO-DEL-PROMPT");
  });

  it("C4: el `catalogo` agrupa por origen e incluye las invocaciones de la sesión", async () => {
    const [a, b, c] = montar(3);
    mkdirSync(join(entorno.root, ".claude", "agents"), { recursive: true });
    mkdirSync(join(entorno.home, ".claude", "agents"), { recursive: true });
    writeFileSync(join(entorno.root, ".claude", "agents", "proyecto-uno.md"), "---\nname: proyecto-uno\n---\nx\n", "utf8");
    writeFileSync(join(entorno.home, ".claude", "agents", "Explore.md"), "---\nname: Explore\n---\nx\n", "utf8");
    sesion(
      [subagente(a as string, ["Edit"], true), subagente(b as string, ["Edit"]), subagente(c as string, ["Edit"])],
      [{ agentType: "Explore" }, { agentType: "Explore" }, { agentType: "general-purpose" }],
    );
    const catalogo = (await pedir("/api/corrida/resumen")).body as Resumen;
    const grupos = new Map((catalogo.features[0]?.catalogo ?? []).map((g) => [g.origen, g.agentes]));
    expect(grupos.get("proyecto")).toEqual([{ nombre: "proyecto-uno", invocaciones: 0 }]);
    expect(grupos.get("usuario")).toEqual([{ nombre: "Explore", invocaciones: 2 }]);
    expect(grupos.get("vistos")).toEqual([{ nombre: "general-purpose", invocaciones: 1 }]);
  });

  it("C5: el `registro` trae hasta 12 hechos con hora, del más reciente al más antiguo, sin texto de prompts", async () => {
    const [a, b] = montar(2);
    const delegacion = delegacionAbierta(entorno.root, SLUG)?.id as string;
    for (let i = 0; i < 14; i += 1)
      appendDelegationEvent(entorno.root, delegacion, {
        kind: "note",
        ticketId: a as string,
        detail: "SECRETO-DEL-PROMPT",
        at: iso(10 + i),
      });
    sesion([subagente(a as string, ["Edit"], true), subagente(b as string, ["Edit"])]);
    const r = await pedir("/api/corrida/resumen");
    const registro = (r.body as Resumen).features[0]?.registro ?? [];
    expect(registro).toHaveLength(12);
    for (const hecho of registro) {
      expect(Number.isFinite(Date.parse(hecho.hora))).toBe(true);
      expect(hecho.agente).not.toBe("");
      expect(hecho.evento).not.toBe("");
    }
    const horas = registro.map((h) => Date.parse(h.hora));
    expect(horas).toEqual([...horas].sort((x, y) => y - x));
    expect(JSON.stringify(registro)).not.toContain("SECRETO-DEL-PROMPT");
  });

  it("C6: las filas de `GET /api/corrida/agentes` siguen con los mismos campos", async () => {
    const [a] = montar(1);
    sesion([subagente(a as string, ["Edit", "Bash"])], [{ agentType: "Explore", description: "tarea" }]);
    const r = await pedir("/api/corrida/agentes");
    const filas = ((r.body as { agentes?: Record<string, unknown>[] }).agentes ??
      (r.body as Record<string, unknown>[])) as Record<string, unknown>[];
    expect(filas.length).toBe(2);
    for (const fila of filas)
      expect(Object.keys(fila).sort()).toEqual(
        [
          "agente", "carpeta", "descripcion", "esfuerzo", "estado", "faseConfirmada", "faseInferida",
          "modelo", "pregunta", "principal", "rama", "ticket", "ticketEstado", "ultimaHerramienta",
          "ultimaHerramientaEn",
        ].sort(),
      );
  });

  it("C7: los campos anteriores del resumen siguen con el mismo valor", async () => {
    const [a, b] = montar(2);
    sesion(
      [subagente(a as string, ["Edit", "Edit", "Bash"]), subagente(b as string, ["Edit"], true)],
      [{ description: "Implementar el mapa" }, {}],
    );
    const f = ((await pedir("/api/corrida/resumen")).body as Resumen).features[0];
    expect(f?.entregas).toBe(1);
    expect(f?.tramo).toEqual({ actual: 1, total: 1 });
    expect(f?.tickets).toEqual({ pendientes: 0, enCurso: 2, awaitingUserTests: 0, cerrados: 0 });
    const sub = (f?.sesiones ?? []).find((s) => !s.principal);
    expect(sub).toMatchObject({
      ticket: a,
      estado: "esperando",
      herramientas: 3,
      descripcion: "Implementar el mapa",
      llamadas: [
        { nombre: "Edit", cuenta: 2 },
        { nombre: "Bash", cuenta: 1 },
      ],
    });
  });
});

type Nodo = {
  tagName?: string;
  _texto?: string;
  className?: string;
  style?: Record<string, string>;
  children: Nodo[];
  attrs?: Record<string, string>;
  dataset?: Record<string, string>;
  href?: string;
};
const textoDe = (n: Nodo | undefined): string =>
  n === undefined ? "" : [n._texto ?? "", ...n.children.map(textoDe)].filter((p) => p !== "").join(" | ");
const buscar = (n: Nodo | undefined, prueba: (x: Nodo) => boolean): Nodo[] =>
  n === undefined ? [] : [...(prueba(n) ? [n] : []), ...n.children.flatMap((h) => buscar(h, prueba))];
const conClase = (n: Nodo, c: string) => (n.className ?? "").split(" ").includes(c);

const ORQ = {
  agente: "orq",
  principal: true,
  ticket: null,
  modelo: "claude-opus-5-5",
  esfuerzo: "high",
  estado: "trabajando",
  herramientas: 10,
  ultimaHerramienta: "Agent",
  llamadas: [
    { nombre: "Agent", cuenta: 6 },
    { nombre: "Bash", cuenta: 3 },
  ],
};
const SUB = (agente: string, extra: Record<string, unknown> = {}) => ({
  agente,
  principal: false,
  ticket: `FEATURE-WEB-${agente.toUpperCase()}-20261129`,
  descripcion: `Tarea de ${agente}`,
  modelo: "claude-sonnet-5-5",
  esfuerzo: "high",
  estado: "trabajando",
  herramientas: 8,
  tipo: "Explore",
  avance: 62,
  ultimaHerramienta: "Edit",
  llamadas: [{ nombre: "Edit", cuenta: 8 }],
  ...extra,
});
const FEATURE = {
  feature: "mapa",
  jornada: "JOR-1",
  delegacion: "DEL-1",
  tramo: { actual: 1, total: 2 },
  tickets: { pendientes: 0, enCurso: 2, awaitingUserTests: 0, cerrados: 1 },
  entregas: 0,
  sesiones: [ORQ, SUB("a1")],
  catalogo: [{ origen: "usuario", agentes: [{ nombre: "Explore", invocaciones: 2 }] }],
  registro: [{ hora: "2026-11-29T12:00:00.000Z", agente: "orquestador", evento: "decision · FEATURE-WEB-A1-20261129" }],
  esperaAlPo: [],
  consumo: {
    medido: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, sesiones: 1 },
    restante: { tokensSubagentes: 0, costeUsd: 0 },
  },
  aviso: null,
};

/** Abre `#/resumen` sirviendo cada feature de la lista en una consulta distinta (la última se repite). */
async function abrir(...features: unknown[]) {
  let consulta = 0;
  const r = await ejecutarInterfaz(HTML, {
    hash: "#/resumen",
    localStorage: { "valmen.project": "valmen-harness" },
    respuesta: (ruta: string) => {
      const p = new URL(ruta, "http://localhost").pathname;
      if (p === "/api/health") return { root: RAIZ };
      if (p === "/api/portafolio")
        return { projects: [{ projectId: "valmen-harness", name: "Harness", available: true }] };
      if (p === "/api/corrida/resumen") {
        const f = features[Math.min(consulta, features.length - 1)];
        consulta += 1;
        return { features: [f] };
      }
      return {};
    },
  });
  expect(r.fallos).toEqual([]);
  const contenido = r.contenido as Nodo;
  const repintar = async () => {
    await (globalThis as unknown as { window: { dispatchEvent(e: unknown): unknown } }).window.dispatchEvent({
      type: "hashchange",
    });
    for (let i = 0; i < 30; i += 1) await new Promise((res) => setImmediate(res));
  };
  const mapa = () => buscar(contenido, (n) => conClase(n, "mapa"))[0];
  return { contenido, repintar, mapa };
}

describe("vista: el mapa v2", () => {
  it("C8: pinta la caja del orquestador con «ahora» desde la última herramienta y su rol fijo", async () => {
    const { contenido } = await abrir(FEATURE);
    const orq = buscar(contenido, (n) => conClase(n, "mapa-orquestador"));
    expect(orq).toHaveLength(1);
    const texto = textoDe(orq[0]);
    expect(texto).toMatch(/ahora/i);
    expect(texto).toContain("Agent");
    expect(texto).toContain("dirige · reparte · revisa");
  });

  it("C9: pinta cada tarjeta con tipo, modelo, tarea y su barra de avance", async () => {
    const { contenido } = await abrir({ ...FEATURE, sesiones: [ORQ, SUB("a1"), SUB("b2", { avance: 40 })] });
    const subs = buscar(contenido, (n) => conClase(n, "mapa-sub"));
    expect(subs).toHaveLength(2);
    const avances = subs.map((s) => buscar(s, (n) => conClase(n, "mapa-avance"))[0]);
    expect(avances.map((a) => a?.style?.["width"])).toEqual(["62%", "40%"]);
    expect(avances[0]?.attrs?.["aria-valuenow"]).toBe("62");
    const texto = textoDe(subs[0]);
    expect(texto).toContain("Explore");
    expect(texto).toContain("claude-sonnet-5-5");
    expect(texto).toContain("Tarea de a1");
  });

  it("C10: escribe «sin dato» donde el campo del resumen es null o falta", async () => {
    const { contenido } = await abrir({
      ...FEATURE,
      sesiones: [{ ...ORQ, ultimaHerramienta: null }, SUB("a1", { tipo: null, avance: null, descripcion: null })],
      catalogo: undefined,
      registro: undefined,
    });
    expect(textoDe(buscar(contenido, (n) => conClase(n, "mapa-orquestador"))[0])).toContain("sin dato");
    const sub = buscar(contenido, (n) => conClase(n, "mapa-sub"))[0];
    expect(textoDe(sub).match(/sin dato/g)?.length).toBeGreaterThanOrEqual(2);
    expect(buscar(sub, (n) => conClase(n, "mapa-avance"))).toHaveLength(0);
  });

  it("C11: no pinta las notas del prototipo", async () => {
    const { contenido } = await abrir({
      ...FEATURE,
      notas: { antesDePlan: ["NOTA-DEL-PROTOTIPO"], antesDeTerminar: ["OTRA-NOTA"] },
    });
    const texto = textoDe(contenido).toLowerCase();
    expect(texto).not.toContain("nota-del-prototipo");
    expect(texto).not.toContain("antes de un plan");
    expect(texto).not.toContain("antes de terminar");
  });

  it("C12: el mensajero se mueve solo cuando cambia el estado de un subagente entre dos resúmenes", async () => {
    const quieta = await abrir(FEATURE, FEATURE);
    await quieta.repintar();
    expect(quieta.mapa()?.dataset?.["mensajero"]).toBe("quieto");
    expect(buscar(quieta.contenido, (n) => conClase(n, "mapa-mensajero"))).toHaveLength(0);

    const ida = await abrir(FEATURE, { ...FEATURE, sesiones: [ORQ, SUB("a1"), SUB("b2")] });
    await ida.repintar();
    expect(ida.mapa()?.dataset?.["mensajero"]).toBe("ida");
    expect(buscar(ida.contenido, (n) => conClase(n, "mapa-mensajero"))).toHaveLength(1);

    const vuelta = await abrir(FEATURE, { ...FEATURE, sesiones: [ORQ], entregas: 1 });
    await vuelta.repintar();
    expect(vuelta.mapa()?.dataset?.["mensajero"]).toBe("vuelta");
  });

  it("C13: el botón «Pausar animación» detiene el mensajero", async () => {
    const { contenido, repintar, mapa } = await abrir(FEATURE, { ...FEATURE, sesiones: [ORQ, SUB("a1"), SUB("b2")] });
    const boton = buscar(contenido, (n) => conClase(n, "mapa-pausa"))[0] as Nodo;
    expect(textoDe(boton)).toContain("Pausar animación");
    await disparar(boton as unknown as NodoFalso, "click");
    expect(textoDe(boton)).toContain("Reanudar animación");
    await repintar();
    expect(mapa()?.dataset?.["animacion"]).toBe("pausada");
    expect(mapa()?.dataset?.["mensajero"]).toBe("quieto");
    expect(textoDe(buscar(contenido, (n) => conClase(n, "mapa-pausa"))[0])).toContain("Reanudar animación");
    // El estado sigue visible en la tarjeta aunque nada se mueva.
    expect(textoDe(buscar(contenido, (n) => conClase(n, "mapa-sub"))[1])).toContain("trabajando");
  });

  it("C14: con prefers-reduced-motion el mensajero queda sin movimiento y el estado visible", async () => {
    const g = globalThis as unknown as { matchMedia?: unknown };
    g.matchMedia = (q: string) => ({ matches: q.includes("reduce"), addEventListener() {}, removeEventListener() {} });
    try {
      const { contenido, repintar, mapa } = await abrir(FEATURE, { ...FEATURE, sesiones: [ORQ, SUB("a1"), SUB("b2")] });
      await repintar();
      expect(mapa()?.dataset?.["animacion"]).toBe("reducida");
      expect(mapa()?.dataset?.["mensajero"]).toBe("quieto");
      expect(buscar(contenido, (n) => conClase(n, "mapa-mensajero"))).toHaveLength(0);
      expect(textoDe(buscar(contenido, (n) => conClase(n, "mapa-sub"))[1])).toContain("trabajando");
    } finally {
      delete g.matchMedia;
    }
  });

  it("C15: lo que el cambio agrega al mapa no trae colores a mano y sus reglas usan variables del tema", () => {
    const css = fuente.slice(fuente.indexOf("      .mapa {"), fuente.indexOf("      .res-consumo {"));
    const js = fuente.slice(fuente.indexOf("// ── Mapa de la corrida v2"), fuente.indexOf("function tarjetaDeResumen("));
    expect(css.length).toBeGreaterThan(500);
    expect(js.length).toBeGreaterThan(500);
    expect(scanFixedColors(css)).toEqual([]);
    expect(scanFixedColors(js)).toEqual([]);
    const reglas = [...css.matchAll(/^\s*\.mapa-[^{]*\{[^}]*\}/gm)].map((m) => m[0]);
    expect(reglas.join("\n")).toMatch(/var\(--/);
  });
});

describe("corrección: personajes siempre visibles (POINT-001)", () => {
  const lienzos = (n: Nodo | undefined, clase: string) =>
    buscar(n, (x) => x.tagName === "CANVAS" && conClase(x, clase));

  it("P1: el orquestador tiene siempre su personaje en su caja, sin viaje en curso", async () => {
    const { contenido } = await abrir(FEATURE);
    const orq = buscar(contenido, (n) => conClase(n, "mapa-orquestador"))[0];
    const p = lienzos(orq, "mapa-personaje");
    expect(p).toHaveLength(1);
    expect(p[0]?.dataset?.["estado"]).toBe("trabajando");
    expect(p[0]?.dataset?.["animacion"]).toBe("activa");
  });

  it("P2: cada subagente en ejecución tiene su mini personaje en su tarjeta", async () => {
    const { contenido } = await abrir({ ...FEATURE, sesiones: [ORQ, SUB("a1"), SUB("b2", { estado: "esperando" })] });
    const subs = buscar(contenido, (n) => conClase(n, "mapa-sub"));
    expect(subs).toHaveLength(2);
    const minis = subs.map((s) => lienzos(s, "mapa-mini"));
    expect(minis.map((m) => m.length)).toEqual([1, 1]);
    expect(minis.map((m) => m[0]?.dataset?.["estado"])).toEqual(["trabajando", "esperando"]);
  });

  it("P3: con prefers-reduced-motion los personajes se ven, quietos", async () => {
    const g = globalThis as unknown as { matchMedia?: unknown };
    g.matchMedia = (q: string) => ({ matches: q.includes("reduce"), addEventListener() {}, removeEventListener() {} });
    try {
      const { contenido } = await abrir(FEATURE);
      expect(lienzos(contenido, "mapa-personaje")).toHaveLength(1);
      expect(lienzos(contenido, "mapa-mini")).toHaveLength(1);
      expect(lienzos(contenido, "mapa-personaje")[0]?.dataset?.["animacion"]).toBe("reducida");
      expect(lienzos(contenido, "mapa-mini")[0]?.dataset?.["animacion"]).toBe("reducida");
    } finally {
      delete g.matchMedia;
    }
  });

  it("P4: «Pausar animación» congela los personajes sin quitarlos", async () => {
    const { contenido, repintar } = await abrir(FEATURE);
    const boton = buscar(contenido, (n) => conClase(n, "mapa-pausa"))[0] as Nodo;
    await disparar(boton as unknown as NodoFalso, "click");
    await repintar();
    expect(lienzos(contenido, "mapa-personaje")).toHaveLength(1);
    expect(lienzos(contenido, "mapa-personaje")[0]?.dataset?.["animacion"]).toBe("pausada");
    expect(lienzos(contenido, "mapa-mini")[0]?.dataset?.["animacion"]).toBe("pausada");
  });

  it("P5: los personajes usan el módulo de sprites y no fallan sin soporte de canvas", () => {
    const js = fuente.slice(fuente.indexOf("// ── Mapa de la corrida v2"), fuente.indexOf("function tarjetaDeResumen("));
    expect(js).toContain("dibujarPersonaje");
    expect(js).toMatch(/typeof [\w.]+\.getContext !== "function"/);
  });
});

describe("corrección: tickets sueltos de la jornada vigente (POINT-002)", () => {
  const JOR_SUELTA = "JOR-20261129-5";
  const SUELTO = "BUGFIX-WEB-SUELTO-20261129";

  function montarSuelto(estado: string): void {
    ticketEn(entorno.root, SUELTO, estado, { type: "BUGFIX" });
    createJourney(entorno.project(), {
      revisionId: "rev-1",
      journeyId: JOR_SUELTA,
      occurredAt: iso(0),
      tickets: [enJornada(SUELTO, 1)],
    });
  }

  it("S1: un ticket sin feature de la jornada vigente sale como grupo propio con sus contadores, sesiones y registro", async () => {
    montarSuelto("in_progress");
    sesion([subagente(SUELTO, ["Edit"])], [{ description: "Arreglar el suelto" }]);
    const r = (await pedir("/api/corrida/resumen")).body as {
      features: (Omit<Resumen["features"][number], "sesiones"> & {
        feature: string | null;
        jornada: string | null;
        delegacion: string | null;
        sesiones: Sesion[];
      })[];
    };
    expect(r.features).toHaveLength(1);
    const g = r.features[0];
    expect(g?.feature).toBeNull();
    expect(g?.jornada).toBe(JOR_SUELTA);
    expect(g?.delegacion).toBeNull();
    expect(g?.tickets).toEqual({ pendientes: 0, enCurso: 1, awaitingUserTests: 0, cerrados: 0 });
    expect(g?.sesiones.filter((s) => s.principal)).toHaveLength(1);
    expect(g?.sesiones.filter((s) => !s.principal).map((s) => s.ticket)).toEqual([SUELTO]);
    expect(Array.isArray(g?.catalogo)).toBe(true);
    expect(Array.isArray(g?.registro)).toBe(true);
  });

  it("S2: con la jornada de una feature y un ticket suelto salen los dos grupos", async () => {
    const ids = montar(1);
    ticketEn(entorno.root, SUELTO, "approved", { type: "BUGFIX" });
    createJourney(entorno.project(), {
      revisionId: "rev-2",
      journeyId: "JOR-20261129-6",
      occurredAt: iso(10),
      tickets: [enJornada(ids[0] as string, 1), enJornada(SUELTO, 2)],
    });
    const r = (await pedir("/api/corrida/resumen")).body as { features: { feature: string | null; tickets: Record<string, number> }[] };
    expect(r.features.map((f) => f.feature)).toEqual([SLUG, null]);
    expect(r.features[1]?.tickets["pendientes"]).toBe(1);
  });

  it("S3: el filtro que quita lo terminado también quita el grupo suelto cerrado y sin sesiones", async () => {
    montarSuelto("closed");
    const r = (await pedir("/api/corrida/resumen")).body as { features: unknown[] };
    expect(r.features).toEqual([]);
  });

  it("S4: la vista rotula el grupo «Jornada <JOR>» sin enlazar a una feature", async () => {
    const { contenido, mapa } = await abrir({ ...FEATURE, feature: null, jornada: "JOR-20261129-5", delegacion: null });
    expect(textoDe(contenido)).toContain("Jornada JOR-20261129-5");
    const enlaces = buscar(contenido, (n) => String(n.href ?? "").includes("/feature/"));
    expect(enlaces).toHaveLength(0);
    expect(mapa()).toBeDefined();
    expect(buscar(contenido, (n) => conClase(n, "mapa-orquestador"))).toHaveLength(1);
  });
});

describe("corrección: tokens redondeados (POINT-003)", () => {
  it("T1: el consumo restante sale como entero, sin decimales", async () => {
    const { contenido } = await abrir({
      ...FEATURE,
      consumo: {
        medido: { input: 1234.6, output: 2.2, cacheRead: 0, cacheWrite: 0, sesiones: 1 },
        restante: { tokensSubagentes: 12464259.036, costeUsd: 0 },
      },
    });
    const texto = textoDe(buscar(contenido, (n) => conClase(n, "res-consumo"))[0]);
    expect(texto).toContain("restan ~12.464.259 ");
    expect(texto).not.toMatch(/\d,\d/);
    expect(texto).toContain("entrada 1.235");
  });
});

describe("corrección: el orquestador en reposo (POINT-004)", () => {
  /** La sesión orquestadora que ya cerró su turno (end_turn), con una herramienta llamada y respondida. */
  function sesionEnReposo(subagentes: string[][] = []): void {
    escribirSesionDeClaude(entorno.home, {
      root: entorno.root,
      id: "orquestadora-1",
      lineas: [
        JSON.stringify({ type: "user", timestamp: iso(0), message: { role: "user", content: "orquesta" } }),
        JSON.stringify({
          type: "assistant",
          timestamp: iso(1),
          message: {
            id: "p-1",
            role: "assistant",
            model: "claude-opus-5-5",
            content: [{ type: "tool_use", id: "p-h-1", name: "Agent", input: { prompt: "SECRETO-DEL-PROMPT" } }],
            stop_reason: "tool_use",
          },
        }),
        JSON.stringify({
          type: "user",
          timestamp: iso(2),
          message: { role: "user", content: [{ type: "tool_result", tool_use_id: "p-h-1", content: "ok" }] },
        }),
        JSON.stringify({
          type: "assistant",
          timestamp: iso(3),
          message: {
            id: "p-2",
            role: "assistant",
            model: "claude-opus-5-5",
            content: [{ type: "text", text: "listo" }],
            stop_reason: "end_turn",
          },
        }),
      ],
      subagentes,
      modificado: new Date(T0),
    });
  }

  it("R1: sin sesión principal viva, el resumen trae la última con su estado «termino»", async () => {
    const [a] = montar(1);
    sesionEnReposo([subagente(a as string, ["Edit"])]);
    const r = await pedir("/api/corrida/resumen");
    const principales = ((r.body as Resumen).features[0]?.sesiones ?? []).filter((s) => s.principal);
    expect(principales).toHaveLength(1);
    expect(principales[0]).toMatchObject({ estado: "termino", ultimaHerramienta: "Agent", herramientas: 1 });
    expect(JSON.stringify(r.body)).not.toContain("SECRETO-DEL-PROMPT");
  });

  it("R2: los subagentes terminados no cuentan como vivos: solo suman entregas", async () => {
    const [a] = montar(1);
    sesionEnReposo([subagente(a as string, ["Edit"], true)]);
    const f = ((await pedir("/api/corrida/resumen")).body as Resumen).features[0];
    expect((f?.sesiones ?? []).filter((s) => !s.principal)).toEqual([]);
    expect(f?.entregas).toBe(1);
  });

  it("R3: una feature cerrada no reaparece por tener una sesión vieja en reposo", async () => {
    ticketEn(entorno.root, "BUGFIX-WEB-SUELTO-20261129", "closed", { type: "BUGFIX" });
    createJourney(entorno.project(), {
      revisionId: "rev-1",
      journeyId: "JOR-20261129-7",
      occurredAt: iso(0),
      tickets: [enJornada("BUGFIX-WEB-SUELTO-20261129", 1)],
    });
    sesionEnReposo([subagente("BUGFIX-WEB-SUELTO-20261129", ["Edit"], true)]);
    const r = (await pedir("/api/corrida/resumen")).body as { features: unknown[] };
    expect(r.features).toEqual([]);
  });

  it("R4: con la principal viva sigue saliendo una sola, con su estado vivo", async () => {
    const [a] = montar(1);
    sesion([subagente(a as string, ["Edit"])]);
    const principales = ((await pedir("/api/corrida/resumen")).body as Resumen).features[0]?.sesiones.filter(
      (s) => s.principal,
    );
    expect(principales).toHaveLength(1);
    expect(principales?.[0]?.estado).not.toBe("termino");
  });

  it("R5: la vista pinta el orquestador en reposo con «en reposo», «ahora», herramientas y catálogo", async () => {
    const { contenido } = await abrir({ ...FEATURE, sesiones: [{ ...ORQ, estado: "termino" }] });
    const texto = textoDe(buscar(contenido, (n) => conClase(n, "mapa-orquestador"))[0]);
    expect(texto).toContain("en reposo");
    expect(texto).toMatch(/ahora/i);
    expect(textoDe(contenido)).not.toContain("Sin sesiones vivas");
    expect(buscar(contenido, (n) => conClase(n, "mapa-herr"))).toHaveLength(1);
    expect(buscar(contenido, (n) => conClase(n, "mapa-cat"))).toHaveLength(1);
    const lienzos = buscar(contenido, (n) => conClase(n, "mapa-personaje"));
    expect(lienzos[0]?.dataset?.["estado"]).toBe("termino");
  });

  it("R6: «Sin sesiones vivas» solo aparece si no hubo ninguna sesión", async () => {
    const { contenido } = await abrir({ ...FEATURE, sesiones: [] });
    expect(textoDe(contenido)).toContain("Sin sesiones vivas");
  });
});
