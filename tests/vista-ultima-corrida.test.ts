/**
 * La vista Corrida (`#/resumen`) con la última corrida terminada
 * (FEATURE-SERVER-ULTIMA-CORRIDA-20261129, R-ULT-003 y R-ULT-004): sin nada en curso pinta
 * `resumen.ultima` con el mapa de siempre, rotulada, y sin la cola de viajes del mensajero.
 *
 * El DOM mínimo de `ejecutarInterfaz` no evalúa media queries: las columnas se comprueban por los
 * nodos `mapa-col-*` y por el CSS del HTML leído como texto.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");
const fuente = readFileSync(HTML, "utf8");

type Nodo = { _texto?: string; className?: string; children: Nodo[]; dataset?: Record<string, string> };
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
  estado: "termino",
  herramientas: 10,
  ultimaHerramienta: "Agent",
  llamadas: [{ nombre: "Agent", cuenta: 6 }],
};
const SUB = (agente: string, estado = "trabajando") => ({
  agente,
  principal: false,
  ticket: `FEATURE-WEB-${agente.toUpperCase()}-20261129`,
  descripcion: `Tarea de ${agente}`,
  modelo: "claude-sonnet-5-5",
  esfuerzo: "high",
  estado,
  herramientas: 8,
  tipo: "Explore",
  avance: 62,
  ultimaHerramienta: "Edit",
  llamadas: [{ nombre: "Edit", cuenta: 8 }],
});

const ULTIMA = {
  feature: null,
  jornada: "JOR-20261129-5",
  delegacion: null,
  tramo: { actual: 1, total: 1 },
  tickets: { pendientes: 0, enCurso: 0, awaitingUserTests: 0, cerrados: 3 },
  sesiones: [ORQ],
  entregas: 2,
  catalogo: [],
  registro: [],
  esperaAlPo: [],
  consumo: {
    medido: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, sesiones: 1 },
    restante: { tokensSubagentes: 0, costeUsd: 0 },
  },
  aviso: null,
  terminada: { jornada: "JOR-20261129-5", cerradaEn: new Date(Date.now() - 3 * 3_600_000).toISOString() },
};

/** Abre `#/resumen` sirviendo `{ features: [], ultima }`; cada repintado toma el siguiente de la lista. */
async function abrir(...ultimas: unknown[]) {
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
        const u = ultimas[Math.min(consulta, ultimas.length - 1)];
        consulta += 1;
        return { features: [], ultima: u };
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
  return { contenido, repintar, mapa: () => buscar(contenido, (n) => conClase(n, "mapa"))[0] };
}

describe("la vista Corrida con la última corrida (R-ULT-003 y R-ULT-004)", () => {
  it("C7: con `ultima`, pinta «Última corrida · terminada hace X» en lugar de «No hay features en curso»", async () => {
    const { contenido } = await abrir(ULTIMA);
    const texto = textoDe(contenido);
    expect(texto).toMatch(/Última corrida · terminada hace 3 h/);
    expect(texto).not.toContain("No hay features en curso");
    expect(buscar(contenido, (n) => conClase(n, "res-tarjeta"))).toHaveLength(1);
    expect(textoDe(buscar(contenido, (n) => conClase(n, "res-tarjeta"))[0])).toContain("JOR-20261129-5");
  });

  it("C7: sin `ultima` la vista sigue diciendo «No hay features en curso»", async () => {
    const r = await ejecutarInterfaz(HTML, {
      hash: "#/resumen",
      localStorage: { "valmen.project": "valmen-harness" },
      respuesta: (ruta: string) => {
        const p = new URL(ruta, "http://localhost").pathname;
        if (p === "/api/health") return { root: RAIZ };
        if (p === "/api/portafolio")
          return { projects: [{ projectId: "valmen-harness", name: "Harness", available: true }] };
        return p === "/api/corrida/resumen" ? { features: [] } : {};
      },
    });
    expect(textoDe(r.contenido as Nodo)).toContain("No hay features en curso");
    expect(textoDe(r.contenido as Nodo)).not.toContain("Última corrida");
  });

  it("C8: en ese modo la vista no encola viajes del mensajero", async () => {
    // Entre dos resúmenes cambia el estado de un subagente: en una corrida en curso saldría el mensajero.
    const antes = { ...ULTIMA, sesiones: [ORQ, SUB("a1")] };
    const despues = { ...ULTIMA, sesiones: [ORQ, SUB("a1"), SUB("b2")] };
    const { contenido, repintar, mapa } = await abrir(antes, despues);
    await repintar();
    expect(buscar(contenido, (n) => conClase(n, "mapa"))).toHaveLength(1);
    expect(buscar(contenido, (n) => conClase(n, "mapa-mensajero"))).toHaveLength(0);
    expect(mapa()?.dataset?.["mensajero"]).toBeUndefined();
  });

  it("C9: usa el mismo mapa en tres columnas en escritorio", async () => {
    const { contenido } = await abrir({ ...ULTIMA, sesiones: [ORQ, SUB("a1")] });
    for (const col of ["mapa-col-orq", "mapa-col-agentes", "mapa-col-vuelta"])
      expect(buscar(contenido, (n) => conClase(n, col))).toHaveLength(1);
    expect(fuente).toMatch(/@media \(min-width: 1100px\) \{\s*\.mapa \{\s*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1\.9fr\) minmax\(0, 0\.9fr\);/);
  });

  it("C9: sin sesiones el mapa dice «Sin sesiones vivas» y deja el registro, sin inventar datos", async () => {
    const { contenido } = await abrir({ ...ULTIMA, sesiones: [], registro: [] });
    const texto = textoDe(contenido);
    expect(texto).toContain("Sin sesiones vivas");
    expect(buscar(contenido, (n) => conClase(n, "mapa-reg"))).toHaveLength(1);
  });
});
