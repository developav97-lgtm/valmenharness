/**
 * La feature y el ticket muestran la fase en vivo del agente
 * (FEATURE-WEB-FASE-EN-VIVO-FEATURE-Y-TICKET-20261101): la vista del ticket, con una
 * franja «Agente en vivo», y el tablero de la feature, con la fase en la fila del
 * ticket que un agente trabaja, leen `GET /api/corrida/agentes` cada 5 s sin volver
 * a pedir el ticket ni la feature.
 *
 * La interfaz se ejecuta de verdad con `ejecutarInterfaz`: respuestas simuladas, el
 * sondeo encendido (`document.visibilityState = "visible"`) y temporizadores falsos,
 * como `tests/vista-corrida.test.ts`.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buscarNodos,
  ejecutarInterfaz,
  type NodoFalso,
} from "../scripts/verificar-interfaz.mjs";

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");
const PROYECTO = "valmen-harness";
const TICKET = "FEATURE-WEB-EJEMPLO-20261101";
const OTRO = "FEATURE-WEB-OTRO-20261101";
const SLUG = "ejemplo";

const temporales: string[] = [];
afterEach(() => {
  vi.useRealTimers();
  for (const t of temporales.splice(0)) rmSync(t, { recursive: true, force: true });
});

function esperarTurnos(turnos = 30) {
  return Promise.all(
    Array.from({ length: turnos }, () => new Promise<void>((r) => setImmediate(r))),
  );
}

const clases = (n: NodoFalso): string[] => String(n.className ?? "").split(/\s+/);
const conClase = (raiz: NodoFalso | undefined, clase: string): NodoFalso[] =>
  buscarNodos(raiz, (n) => clases(n).includes(clase));
const atributo = (n: NodoFalso, clave: string): string | undefined =>
  (n as unknown as { attrs: Record<string, string> }).attrs[clave];

function textoDe(n: NodoFalso | undefined, acumulado: string[] = []): string {
  if (n === undefined) return "";
  if (n._texto) acumulado.push(String(n._texto));
  for (const hijo of n.children ?? []) textoDe(hijo, acumulado);
  return acumulado.join(" ");
}

function agente(ticket: string | null, extra: Record<string, unknown> = {}) {
  return {
    agente: `agente-${ticket}`,
    ticket,
    descripcion: `Trabajo de ${ticket}`,
    modelo: "claude-sonnet-5-5",
    esfuerzo: "high",
    rama: null,
    carpeta: null,
    ultimaHerramienta: "Edit",
    ultimaHerramientaEn: new Date().toISOString(),
    estado: "trabajando",
    ticketEstado: null,
    faseConfirmada: null,
    faseInferida: null,
    ...extra,
  };
}

const DETALLE_TICKET = {
  id: TICKET,
  title: "Ticket de ejemplo",
  type: "FEATURE",
  module: "WEB",
  workflowStatus: "in_progress",
  qaStatus: "pending",
  releaseStatus: "unreleased",
  riskLevel: "normal",
  created: "2026-11-01",
  updated: "2026-11-01",
  closedOn: null,
  openPoints: 0,
  totalPoints: 0,
  criticalImpacts: [],
  invalid: null,
  publicState: { state: "working", label: "Trabajando", reason: null },
  request: "",
  sections: {},
  points: [],
  qa: [],
  evidence: [],
  retests: [],
  closures: [],
  events: [],
  usage: [],
};

function tk(id: string, title: string, state: string) {
  return { id, title, dependsOn: [], exists: true, state };
}

const SPRINTS = [
  {
    id: "S1",
    goal: "Todo",
    tickets: [tk(TICKET, "Uno", "intake"), tk(OTRO, "Dos", "intake")],
  },
];

const FILA_FEATURE = {
  id: SLUG,
  title: "Feature de ejemplo",
  state: "decomposed",
  created: "2026-11-01",
  updated: "2026-11-01",
  hasSpec: true,
  hasDesign: true,
  hasDecomposition: true,
  hasVerify: false,
  hasAssets: false,
  requirements: 2,
  tickets: 2,
  closedTickets: 0,
  gaps: 0,
  invalid: null,
  path: `.valmen/features/${SLUG}/feature.md`,
};

const DETALLE_FEATURE = {
  ...FILA_FEATURE,
  transitions: [],
  brief: "# ejemplo\n",
  specs: [],
  design: null,
  ticketsYaml: `feature: ${SLUG}\n`,
  decomposition: { origin: null, sprints: SPRINTS, requirements: [], gaps: [] },
  decompositionError: null,
  cycles: [],
  assets: [],
};

interface Entorno {
  /** Lo que `/api/corrida/agentes` devuelve; se cambia entre ticks. */
  agentes: unknown;
  /** Si la ruta de agentes falla. */
  falla: boolean;
  llamadas: string[];
}

/** Abre la vista con el sondeo encendido y devuelve el entorno mutable. */
async function abrir(hash: string, { proyecto = true, agentes = [] as unknown } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "valmen-fase-en-vivo-"));
  temporales.push(dir);
  const html = join(dir, "index.html");
  writeFileSync(
    html,
    readFileSync(HTML, "utf8").replace(
      '<script type="module">',
      '<script type="module">\n          document.visibilityState = "visible"; document.activeElement = null;\n',
    ),
  );
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const entorno: Entorno = { agentes: { agentes }, falla: false, llamadas: [] };
  const resultado = await ejecutarInterfaz(html, {
    hash,
    localStorage: proyecto ? { "valmen.project": PROYECTO } : {},
    respuesta: (ruta: string) => {
      const url = new URL(ruta, "http://localhost");
      entorno.llamadas.push(url.pathname);
      if (url.pathname === "/api/health") return { root: RAIZ };
      if (url.pathname === "/api/portafolio")
        return { projects: [{ projectId: PROYECTO, name: "Harness", available: true }] };
      if (url.pathname === "/api/corrida/agentes") {
        if (entorno.falla) throw new Error("agentes caído");
        return entorno.agentes;
      }
      if (url.pathname === `/api/tickets/${TICKET}`) return DETALLE_TICKET;
      if (url.pathname === "/api/tickets") return { tickets: [], summary: {} };
      if (url.pathname === "/api/features")
        return {
          summary: { total: 1, decomposed: 1, withGaps: 0, invalid: 0, byState: {} },
          features: [FILA_FEATURE],
        };
      if (url.pathname === `/api/features/${SLUG}`) return DETALLE_FEATURE;
      return {};
    },
  });
  const cuenta = (ruta: string) => entorno.llamadas.filter((r) => r === ruta).length;
  const pasar = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    await esperarTurnos();
  };
  const salirA = async (hashNuevo: string) => {
    const navegador = globalThis as typeof globalThis & {
      location: { hash: string };
      window: { dispatchEvent: (evento: { type: string }) => void };
    };
    navegador.location.hash = hashNuevo;
    navegador.window.dispatchEvent({ type: "hashchange" });
    await esperarTurnos();
  };
  return { resultado, entorno, cuenta, pasar, salirA };
}

const franjas = (raiz: NodoFalso | undefined) => conClase(raiz, "fase-en-vivo");
const filasDeTablero = (raiz: NodoFalso | undefined) => conClase(raiz, "feat-tk");
const filaDe = (raiz: NodoFalso | undefined, titulo: string): NodoFalso => {
  const f = filasDeTablero(raiz).find((n) =>
    conClase(n, "feat-tk-titulo").some((t) => textoDe(t) === titulo),
  );
  if (f === undefined) throw new Error(`no hay fila de «${titulo}»`);
  return f;
};

describe("la vista del ticket muestra la fase en vivo", () => {
  it("C1: muestra la fase confirmada del agente vivo con el texto de la columna Fase de Agentes", async () => {
    const { resultado } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [
        agente(TICKET, { faseConfirmada: "implementación", faseInferida: "análisis" }),
      ],
    });
    expect(resultado.fallos).toEqual([]);
    const [franja] = franjas(resultado.contenido);
    expect(franja).toBeDefined();
    expect(atributo(franja!, "aria-label")).toBe("Agente en vivo");
    expect(atributo(franja!, "aria-live")).toBe("polite");
    const fase = conClase(franja, "corrida-fase");
    expect(fase.map((n) => textoDe(n))).toEqual(["implementación"]);
    expect(conClase(franja, "corrida-inferida")).toEqual([]);
    const enlace = buscarNodos(franja, (n) => n.tagName === "A")[0];
    expect(textoDe(enlace)).toBe("Ver agentes →");
    expect((enlace as unknown as { href: string }).href).toBe("#/agentes");
  });

  it("C2: con solo fase inferida, rotula la fase como «inferida»", async () => {
    const { resultado } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [agente(TICKET, { faseInferida: "análisis" })],
    });
    const [franja] = franjas(resultado.contenido);
    expect(conClase(franja, "corrida-fase").map((n) => textoDe(n))).toEqual(["análisis"]);
    expect(conClase(franja, "corrida-inferida").map((n) => textoDe(n))).toEqual([
      "inferida",
    ]);
  });

  it("C3: muestra el estado del ticket en el worktree cuando el servidor trae ticketEstado", async () => {
    const { resultado } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [agente(TICKET, { faseConfirmada: "plan", ticketEstado: "in_progress" })],
    });
    expect(textoDe(franjas(resultado.contenido)[0])).toContain("worktree: in_progress");
  });

  it("C4: sin un agente vivo de ese ticket no pinta la franja", async () => {
    const { resultado } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [
        agente(OTRO, { faseConfirmada: "plan" }),
        agente(TICKET, { faseConfirmada: "plan", estado: "terminado" }),
      ],
    });
    expect(resultado.fallos).toEqual([]);
    expect(franjas(resultado.contenido)).toEqual([]);
  });

  it("C5: sin proyecto elegido no consulta /api/corrida/agentes", async () => {
    const { resultado, cuenta, pasar } = await abrir(`#/ticket/${TICKET}`, {
      proyecto: false,
      agentes: [agente(TICKET, { faseConfirmada: "plan" })],
    });
    await pasar(12_000);
    expect(cuenta("/api/corrida/agentes")).toBe(0);
    expect(franjas(resultado.contenido)).toEqual([]);
  });

  it("C6: con la vista abierta, la franja muestra la fase nueva a los 5 s", async () => {
    const { resultado, entorno, pasar } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    expect(textoDe(franjas(resultado.contenido)[0])).toContain("análisis");
    entorno.agentes = { agentes: [agente(TICKET, { faseConfirmada: "implementación" })] };
    await pasar(4_900);
    expect(textoDe(franjas(resultado.contenido)[0])).toContain("análisis");
    await pasar(200);
    const franja = franjas(resultado.contenido);
    expect(franja).toHaveLength(1);
    expect(textoDe(franja[0])).toContain("implementación");
    expect(textoDe(franja[0])).not.toContain("análisis");
    expect(resultado.fallos).toEqual([]);
  });

  it("C7: el refresco de 5 s no vuelve a pedir /api/tickets/<ID>", async () => {
    const { entorno, cuenta, pasar } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    const antes = cuenta(`/api/tickets/${TICKET}`);
    const agentesAntes = cuenta("/api/corrida/agentes");
    expect(antes).toBeGreaterThan(0);
    entorno.agentes = { agentes: [agente(TICKET, { faseConfirmada: "plan" })] };
    await pasar(5_100);
    expect(cuenta("/api/corrida/agentes")).toBe(agentesAntes + 1);
    expect(cuenta(`/api/tickets/${TICKET}`)).toBe(antes);
  });

  it("C8: al salir de la vista del ticket deja de consultarse /api/corrida/agentes cada 5 s", async () => {
    const { resultado, cuenta, pasar, salirA } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    await pasar(5_100);
    const durante = cuenta("/api/corrida/agentes");
    await salirA("#/tickets");
    const alSalir = cuenta("/api/corrida/agentes");
    expect(alSalir).toBeGreaterThanOrEqual(durante);
    await pasar(20_000);
    expect(cuenta("/api/corrida/agentes")).toBe(alSalir);
    expect(resultado.fallos).toEqual([]);
  });

  it("C9: un fallo de /api/corrida/agentes deja la vista del ticket pintada sin errores", async () => {
    const { resultado, entorno, pasar } = await abrir(`#/ticket/${TICKET}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    entorno.falla = true;
    await pasar(5_100);
    expect(resultado.fallos).toEqual([]);
    expect(textoDe(resultado.contenido)).toContain("Ticket de ejemplo");
    expect(textoDe(resultado.contenido)).not.toContain("No se pudo cargar");
    entorno.falla = false;
    entorno.agentes = { agentes: [agente(TICKET, { faseConfirmada: "plan" })] };
    await pasar(5_100);
    expect(textoDe(franjas(resultado.contenido)[0])).toContain("plan");
  });
});

describe("el tablero de la feature muestra la fase en vivo", () => {
  it("C10: la fila de un ticket con agente vivo muestra la fase del agente", async () => {
    const { resultado } = await abrir(`#/feature/${SLUG}`, {
      agentes: [agente(TICKET, { faseConfirmada: "implementación" })],
    });
    expect(resultado.fallos).toEqual([]);
    const con = filaDe(resultado.contenido, "Uno");
    expect(conClase(con, "feat-tk-fase").map((n) => textoDe(n))).toEqual([
      "implementación",
    ]);
    const sin = filaDe(resultado.contenido, "Dos");
    expect(textoDe(conClase(sin, "feat-tk-fase")[0] ?? sin)).not.toContain(
      "implementación",
    );
  });

  it("C11: la fila de un ticket con agente vivo se marca «en curso» aunque el registro lo tenga en intake", async () => {
    const { resultado } = await abrir(`#/feature/${SLUG}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    const con = filaDe(resultado.contenido, "Uno");
    expect(clases(con)).toContain("feat-tk-en-curso");
    const icono = conClase(con, "feat-tk-icono")[0]!;
    expect(textoDe(icono)).toBe("◐");
    expect(atributo(icono, "aria-label")).toBe("en curso: análisis");
    // El otro ticket sigue como el registro lo dice: listo para empezar.
    const sin = filaDe(resultado.contenido, "Dos");
    expect(clases(sin)).not.toContain("feat-tk-en-curso");
    expect(clases(sin)).toContain("feat-tk-listo");
    expect(textoDe(conClase(sin, "feat-tk-icono")[0])).toBe("○");
  });

  it("C12: con el tablero abierto, la fase de la fila cambia a los 5 s", async () => {
    const { resultado, entorno, cuenta, pasar } = await abrir(`#/feature/${SLUG}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    const detalleAntes = cuenta(`/api/features/${SLUG}`);
    entorno.agentes = { agentes: [agente(TICKET, { faseConfirmada: "implementación" })] };
    await pasar(5_100);
    const fase = conClase(filaDe(resultado.contenido, "Uno"), "feat-tk-fase");
    expect(fase.map((n) => textoDe(n))).toEqual(["implementación"]);
    expect(cuenta(`/api/features/${SLUG}`)).toBe(detalleAntes);
    // Al terminar el agente, la fila vuelve a lo que dice el registro (D-002).
    entorno.agentes = { agentes: [] };
    await pasar(5_100);
    const fila = filaDe(resultado.contenido, "Uno");
    expect(clases(fila)).toContain("feat-tk-listo");
    expect(clases(fila)).not.toContain("feat-tk-en-curso");
    expect(textoDe(conClase(fila, "feat-tk-icono")[0])).toBe("○");
    expect(textoDe(conClase(fila, "feat-tk-fase")[0] ?? fila)).not.toContain(
      "implementación",
    );
  });

  it("C13: al salir del tablero deja de consultarse /api/corrida/agentes cada 5 s", async () => {
    const { resultado, cuenta, pasar, salirA } = await abrir(`#/feature/${SLUG}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    await pasar(5_100);
    await salirA("#/tickets");
    const alSalir = cuenta("/api/corrida/agentes");
    await pasar(20_000);
    expect(cuenta("/api/corrida/agentes")).toBe(alSalir);
    expect(resultado.fallos).toEqual([]);
  });

  it("C14: un fallo de /api/corrida/agentes deja el tablero pintado sin errores", async () => {
    const { resultado, entorno, pasar } = await abrir(`#/feature/${SLUG}`, {
      agentes: [agente(TICKET, { faseConfirmada: "análisis" })],
    });
    entorno.falla = true;
    await pasar(5_100);
    expect(resultado.fallos).toEqual([]);
    expect(filasDeTablero(resultado.contenido)).toHaveLength(2);
    expect(textoDe(resultado.contenido)).not.toContain("No se pudo cargar");
  });
});
