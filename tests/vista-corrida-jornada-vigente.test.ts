/**
 * La API de jornadas, la vista Corrida y los agentes muestran solo la jornada vigente
 * (BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023): R-VIS-001, R-VIS-002 y R-VIS-003, más
 * las regresiones de la CLI y del MCP, que siguen devolviendo el histórico.
 *
 * Todo corre sobre un registro temporal, transcripts sintéticos y un reloj inyectado: ninguna
 * prueba lee el HOME ni el registro reales.
 */
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { executionCommand } from "../packages/cli/src/execution.js";
import {
  createJourney,
  readJourneyRoadmap,
  reviseJourney,
} from "../packages/engine/src/index.js";
import { callTool } from "../packages/mcp/src/tools.js";
import { leerAgentesDeCorrida } from "../packages/server/src/agentes.js";
import { handleApi, type ServerContext } from "../packages/server/src/server.js";
import { ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";
import { escribirSesionDeClaude } from "./helpers/claude.js";
import {
  PROYECTO_OLA,
  crearEntornoOla,
  enJornada,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");

const ANTERIORES = Array.from({ length: 8 }, (_, i) => `ronda-${i + 1}`);
const VIGENTE = "ronda-9";
const ticketAnterior = (i: number): string => `FEATURE-VISTA-ANTIGUO-${i + 1}-20261013`;
const ticketVigente = (i: number): string => `FEATURE-VISTA-VIGENTE-${i + 1}-20261023`;
const SIETE = Array.from({ length: 7 }, (_, i) => ticketVigente(i));

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => {
  vi.useRealTimers();
  entorno.limpiar();
});

/** Ocho jornadas anteriores con un ticket cerrado y una vigente de siete tickets en curso. */
function registrarNueveJornadas(): void {
  ANTERIORES.forEach((journeyId, i) => {
    ticketEn(entorno.root, ticketAnterior(i), "closed");
    createJourney(entorno.project(), {
      revisionId: `rev-${journeyId}`,
      journeyId,
      occurredAt: `2026-10-${String(10 + i).padStart(2, "0")}T08:00:00.000Z`,
      tickets: [enJornada(ticketAnterior(i), 1)],
    });
  });
  SIETE.forEach((id) => ticketEn(entorno.root, id, "in_progress"));
  createJourney(entorno.project(), {
    revisionId: `rev-${VIGENTE}`,
    journeyId: VIGENTE,
    occurredAt: "2026-10-23T08:00:00.000Z",
    tickets: SIETE.map((id, i) => enJornada(id, i + 1)),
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

interface Jornadas {
  vigente?: string | null;
  journeys: { journeyId: string; tickets: unknown[] }[];
}

describe("R-VIS-001: la API de jornadas devuelve la vigente por defecto", () => {
  const casos = [
    { nombre: "por defecto, una sola jornada con sus siete tickets", query: "", ids: [VIGENTE], tickets: 7 },
    { nombre: "con ?todas=1, las nueve", query: "todas=1", ids: [...ANTERIORES, VIGENTE], tickets: null },
  ];

  it.each(casos)("GET /api/journeys $nombre y declara cuál es la vigente (C1-C3)", async (caso) => {
    registrarNueveJornadas();
    const respuesta = await handleApi(
      "GET",
      "/api/journeys",
      {},
      contexto(),
      new URLSearchParams(caso.query),
    );
    expect(respuesta.status).toBe(200);
    const cuerpo = respuesta.body as Jornadas;
    expect(cuerpo.journeys.map((j) => j.journeyId)).toEqual(caso.ids);
    if (caso.tickets !== null) expect(cuerpo.journeys[0]?.tickets).toHaveLength(caso.tickets);
    expect(cuerpo.vigente).toBe(VIGENTE);
  });

  it("readJourneyRoadmap acota con journeyId y sin él devuelve todas (C4, C5)", () => {
    registrarNueveJornadas();
    const una = readJourneyRoadmap(entorno.project(), { journeyId: ANTERIORES[2] as string });
    expect(una.journeys.map((j) => j.journeyId)).toEqual([ANTERIORES[2]]);
    const todas = readJourneyRoadmap(entorno.project());
    expect(todas.journeys).toHaveLength(9);
  });
});

describe("R-VIS-002: la vista Corrida cuenta solo la jornada vigente", () => {
  type Nodo = { tagName?: string; _texto?: string; className?: string; children: Nodo[] };
  const textoDe = (nodo: Nodo): string =>
    [nodo._texto ?? "", ...nodo.children.map(textoDe)].filter((p) => p !== "").join(" | ");
  const buscar = (nodo: Nodo, prueba: (n: Nodo) => boolean): Nodo[] => [
    ...(prueba(nodo) ? [nodo] : []),
    ...nodo.children.flatMap((hijo) => buscar(hijo, prueba)),
  ];

  const fila = (ticketId: string, order: number) => ({
    order,
    ticketId,
    actualAt: null,
    scheduledAt: null,
    condition: "manual",
    activity: "unknown",
    phase: "waiting",
    stopReason: null,
    durationMs: null,
    waitingFor: [],
    dependsOn: [],
    window: null,
    lastReceivedAt: null,
  });
  const registro = (id: string, workflowStatus: string) => ({
    id,
    title: id,
    workflowStatus,
    qaStatus: "pending",
    releaseStatus: "unreleased",
    publicState: { state: "working", label: "Trabajando", reason: null },
  });
  const jornada = (journeyId: string, ids: string[]) => ({
    journeyId,
    revisionId: `rev-${journeyId}`,
    receivedAt: "2026-10-23T08:00:00.000Z",
    passes: { last: null, cadenceMs: null, next: null },
    tickets: ids.map((id, i) => fila(id, i + 1)),
  });

  it("«Entregados» y «cerrados» salen solo de la vigente (C6, C7)", async () => {
    const anteriores = ANTERIORES.map((_, i) => ticketAnterior(i));
    const { contenido } = await ejecutarInterfaz(HTML, {
      hash: "#/corrida",
      localStorage: { "valmen.project": "valmen-harness" },
      respuesta: (ruta: string) => {
        const url = new URL(ruta, "http://localhost");
        if (url.pathname === "/api/health") return { root: RAIZ };
        if (url.pathname === "/api/portafolio")
          return {
            projects: [{ projectId: "valmen-harness", name: "Harness", available: true }],
          };
        if (url.pathname === "/api/corrida/agentes") return { agentes: [] };
        if (url.pathname === "/api/journeys")
          return {
            authorization: { observationSources: [], dispatchExecutors: [] },
            vigente: VIGENTE,
            journeys: [
              ...ANTERIORES.map((id, i) => jornada(id, [ticketAnterior(i)])),
              jornada(VIGENTE, SIETE),
            ],
          };
        if (url.pathname === "/api/tickets")
          return {
            tickets: [
              ...anteriores.map((id) => registro(id, "closed")),
              ...SIETE.map((id, i) => registro(id, i < 2 ? "closed" : "in_progress")),
            ],
          };
        return {};
      },
    });
    const raiz = contenido as Nodo;
    const panel = buscar(
      raiz,
      (n) => n.className === "corrida-panel" && textoDe(n).startsWith("Entregados"),
    )[0] as Nodo;
    const listados = buscar(panel, (n) => n.className === "id").map(textoDe);
    expect(listados).toEqual([ticketVigente(0), ticketVigente(1)]);
    const tarjetas = buscar(raiz, (n) => n.className === "tarjeta");
    const kpi = Object.fromEntries(
      tarjetas.map((t) => [t.children[1]?._texto, t.children[0]?._texto]),
    );
    expect(kpi["cerrados"]).toBe("2");
  });
});

describe("R-VIS-003: la lista de agentes no muestra subagentes de corridas anteriores", () => {
  const T0 = Date.parse("2026-10-23T12:00:00.000Z");
  const AHORA = T0 + 600_000;
  const iso = (segundos: number): string => new Date(T0 + segundos * 1000).toISOString();
  const ANTIGUO = ticketAnterior(0);
  const NUEVO = ticketVigente(0);

  /** Un transcript con un primer mensaje (que nombra el ticket, si lo hay) y una herramienta. */
  const transcript = (segundos: number, ticket: string | null): string[] => [
    JSON.stringify({
      type: "user",
      timestamp: iso(segundos),
      cwd: "/work/x",
      message: {
        role: "user",
        content: ticket === null ? "haz algo sin ticket" : `Implementa ${ticket}`,
      },
    }),
    JSON.stringify({
      type: "assistant",
      timestamp: iso(segundos + 1),
      message: {
        id: `m-${segundos}`,
        role: "assistant",
        model: "claude-sonnet-5-5",
        content: [{ type: "tool_use", id: `h-${segundos}`, name: "Edit", input: {} }],
        stop_reason: "tool_use",
      },
    }),
  ];

  const PRINCIPAL = [
    JSON.stringify({
      type: "user",
      timestamp: iso(0),
      message: { role: "user", content: "orquesta" },
    }),
  ];

  /** La jornada vigente: alta (primera revisión) en T0 y una re-revisión 100 s después. */
  function registrarVigenteConReRevision(): void {
    ticketEn(entorno.root, ANTIGUO, "closed");
    ticketEn(entorno.root, NUEVO, "in_progress");
    createJourney(entorno.project(), {
      revisionId: "rev-vieja",
      journeyId: "ronda-vieja",
      occurredAt: "2026-10-21T08:00:00.000Z",
      tickets: [enJornada(ANTIGUO, 1)],
    });
    createJourney(entorno.project(), {
      revisionId: "rev-vig-1",
      journeyId: "ronda-vigente",
      occurredAt: iso(0),
      tickets: [enJornada(NUEVO, 1)],
    });
    reviseJourney(entorno.project(), {
      revisionId: "rev-vig-2",
      journeyId: "ronda-vigente",
      occurredAt: iso(100),
      tickets: [enJornada(NUEVO, 1)],
    });
  }

  const sesion = (agentes: string[][]): void => {
    escribirSesionDeClaude(entorno.home, {
      root: entorno.root,
      id: "orquestadora-1",
      lineas: PRINCIPAL,
      subagentes: agentes,
      modificado: new Date(T0),
    });
  };
  const leer = () =>
    leerAgentesDeCorrida(entorno.root, {
      home: entorno.home,
      ahora: AHORA,
      project: entorno.project(),
      paths: entorno.project().paths,
    });

  const viejos = Array.from({ length: 42 }, () => transcript(-86_400, ANTIGUO));
  const casos: {
    nombre: string;
    conJornadas: boolean;
    agentes: string[][];
    esperados: string[];
  }[] = [
    {
      nombre: "los 42 subagentes de jornadas anteriores no aparecen (C8)",
      conJornadas: true,
      agentes: viejos,
      esperados: [],
    },
    {
      nombre: "el de un ticket de la vigente aparece aunque arrancó antes del alta (C9)",
      conJornadas: true,
      agentes: [transcript(-3600, NUEVO), transcript(-3600, ANTIGUO)],
      esperados: ["a0"],
    },
    {
      nombre: "el de un ticket ajeno aparece si arrancó después del alta (C10)",
      conJornadas: true,
      agentes: [transcript(-3600, ANTIGUO), transcript(30, ANTIGUO)],
      esperados: ["a1"],
    },
    {
      nombre: "el arrancado entre la primera y la última revisión aparece (C11)",
      conJornadas: true,
      agentes: [transcript(-3600, null), transcript(50, null)],
      esperados: ["a1"],
    },
    {
      nombre: "sin jornadas registradas aparecen todos (C12)",
      conJornadas: false,
      agentes: [transcript(-86_400, ANTIGUO), transcript(30, NUEVO)],
      esperados: ["a0", "a1"],
    },
  ];

  it.each(casos)("$nombre", ({ conJornadas, agentes, esperados }) => {
    if (conJornadas) registrarVigenteConReRevision();
    sesion(agentes);
    const filas = leer();
    expect(filas.filter((a) => !a.principal).map((a) => a.agente)).toEqual(esperados);
    // C13: la sesión principal es la del PO y no se filtra nunca.
    expect(filas.filter((a) => a.principal).map((a) => a.agente)).toEqual(["orquestadora-1"]);
  });

  it("GET /api/corrida/agentes aplica el mismo filtro (C8)", async () => {
    registrarVigenteConReRevision();
    sesion(viejos);
    // El endpoint usa el reloj real: se fija para que la sesión caiga en la ventana de 24 h.
    vi.useFakeTimers({ toFake: ["Date"], now: AHORA });
    const respuesta = await handleApi("GET", "/api/corrida/agentes", {}, contexto());
    expect(respuesta.status).toBe(200);
    const agentes = (respuesta.body as { agentes: { principal: boolean }[] }).agentes;
    expect(agentes.filter((a) => !a.principal)).toEqual([]);
    expect(agentes.filter((a) => a.principal)).toHaveLength(1);
  });
});

describe("la CLI y el MCP siguen devolviendo el histórico", () => {
  function registrarDos(): void {
    for (const id of ["una", "otra"]) {
      createJourney(entorno.project(), {
        revisionId: `rev-${id}`,
        journeyId: id,
        occurredAt: "2026-10-23T08:00:00.000Z",
        tickets: [enJornada(`FEATURE-VISTA-${id.toUpperCase()}-20261023`, 1)],
      });
    }
  }

  it("valmen execution journeys --json devuelve las dos (C18)", () => {
    registrarDos();
    const salida = executionCommand(
      ["journeys"],
      { project: PROYECTO_OLA, json: true },
      { home: entorno.home },
    );
    expect(salida.exitCode).toBe(0);
    const roadmap = JSON.parse(salida.stdout) as Jornadas;
    expect(roadmap.journeys.map((j) => j.journeyId)).toEqual(["una", "otra"]);
  });

  it("ver_jornadas devuelve las dos (C19)", async () => {
    registrarDos();
    const lectura = await callTool(
      { paths: { root: entorno.root, ticketsDir: "tickets" }, home: entorno.home },
      "ver_jornadas",
      { proyecto: PROYECTO_OLA },
    );
    expect(lectura).toMatchObject({ isError: false, text: "Jornadas: 2." });
  });
});
