/**
 * El progreso de la feature separa lo entregado en pruebas de lo cerrado
 * (FEATURE-WEB-PROGRESO-FEATURE-ENTREGADO-20261101).
 *
 * La interfaz se ejecuta de verdad con `ejecutarInterfaz` y respuestas simuladas de
 * `GET /api/features` y `GET /api/features/:slug`, como `trabajo-features.test.ts`.
 * Una feature «entrega» con seis tickets —uno cerrado, tres entregados en pruebas,
 * uno listo y uno sin crear— y una «sin-grafo» sin descomposición.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buscarNodos,
  ejecutarInterfaz,
  type NodoFalso,
} from "../scripts/verificar-interfaz.mjs";

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");

type Fila = Record<string, unknown>;

function fila(id: string, extras: Fila): Fila {
  return {
    id,
    title: `Feature ${id}`,
    state: "decomposed",
    created: "2026-10-01",
    updated: "2026-10-07",
    hasSpec: true,
    hasDesign: false,
    hasDecomposition: true,
    hasVerify: false,
    hasAssets: false,
    requirements: 2,
    tickets: 0,
    closedTickets: 0,
    deliveredTickets: 0,
    gaps: 0,
    invalid: null,
    path: `.valmen/features/${id}/feature.md`,
    ...extras,
  };
}

function tk(id: string, title: string, extras: Fila = {}): Fila {
  return { id, title, dependsOn: [], exists: true, state: "closed", ...extras };
}

const FILAS: Fila[] = [
  fila("entrega", { tickets: 6, closedTickets: 1, deliveredTickets: 3 }),
  fila("sin-grafo", { state: "specified", hasDecomposition: false }),
];

const SPRINTS: unknown[] = [
  {
    id: "S1",
    goal: "Base",
    tickets: [
      tk("E-1", "Uno"),
      tk("E-2", "Dos", { state: "awaiting_user_tests" }),
      tk("E-3", "Tres", { state: "in_qa" }),
    ],
  },
  {
    id: "S2",
    goal: "Cierre",
    tickets: [
      tk("E-4", "Cuatro", { state: "qa_approved" }),
      tk("E-5", "Cinco", { state: "planned", dependsOn: ["E-4"] }),
      tk("E-6", "Seis", { exists: false, state: null }),
    ],
  },
];

function detalle(id: string): Fila {
  const base = FILAS.find((f) => f.id === id) ?? fila(id, {});
  return {
    ...base,
    transitions: [],
    brief: `# ${id}\n`,
    specs: [],
    design: null,
    ticketsYaml: id === "entrega" ? `feature: ${id}\n` : null,
    decomposition:
      id === "entrega"
        ? { origin: null, sprints: SPRINTS, requirements: [], gaps: [] }
        : null,
    decompositionError: null,
    cycles: [],
    assets: [],
  };
}

function respuestas(ruta: string): unknown {
  const url = new URL(ruta, "http://localhost");
  const partes = url.pathname.split("/").filter(Boolean);
  if (partes[0] === "api" && partes[1] === "features" && partes.length === 3) {
    return detalle(decodeURIComponent(partes[2] as string));
  }
  if (url.pathname === "/api/features") {
    return {
      summary: { total: FILAS.length, decomposed: 1, withGaps: 0, invalid: 0, byState: {} },
      features: FILAS,
    };
  }
  if (url.pathname === "/api/health") return { root: RAIZ };
  if (url.pathname === "/api/tickets") return { tickets: [] };
  return {};
}

const pintar = (hash = "#/feature/entrega") =>
  ejecutarInterfaz(HTML, { hash, respuesta: respuestas });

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

const hrefDe = (n: NodoFalso): string => String((n as unknown as { href: string }).href);

function tarjeta(raiz: NodoFalso | undefined, slug: string): NodoFalso {
  const t = conClase(raiz, "feat-tarjeta").find((n) => hrefDe(n) === `#/feature/${slug}`);
  if (t === undefined) throw new Error(`no hay tarjeta de ${slug}`);
  return t;
}

function tablero(raiz: NodoFalso | undefined): NodoFalso {
  const t = conClase(raiz, "feat-tablero")[0];
  if (t === undefined) throw new Error("no hay tablero");
  return t;
}

/** Las dos superficies del avance de la feature «entrega»: la tarjeta y la cabecera del tablero. */
async function superficies(): Promise<[string, NodoFalso][]> {
  const vista = await pintar();
  expect(vista.fallos).toEqual([]);
  return [
    ["tarjeta", tarjeta(vista.contenido, "entrega")],
    ["tablero", tablero(vista.contenido)],
  ];
}

describe("Features: el avance separa lo entregado en pruebas de lo cerrado", () => {
  it("C3: la tarjeta y la cabecera del tablero dicen «3 en pruebas»", async () => {
    for (const [donde, nodo] of await superficies()) {
      expect(textoDe(nodo), donde).toContain("3 en pruebas");
    }
  });

  it("C4: la tarjeta y la cabecera del tablero dicen «falta 33 %»", async () => {
    for (const [donde, nodo] of await superficies()) {
      expect(textoDe(nodo), donde).toContain("falta 33 %");
    }
  });

  it("C5: la tarjeta y la cabecera del tablero muestran «1/6» cerrados", async () => {
    for (const [donde, nodo] of await superficies()) {
      expect(textoDe(nodo), donde).toContain("1/6");
    }
  });

  it("C6: las barras miden 17% en el tramo de cerrados y 50% en el de pruebas", async () => {
    for (const [donde, nodo] of await superficies()) {
      const cerrado = conClase(nodo, "feat-avance-cerrado")[0];
      const pruebas = conClase(nodo, "feat-avance-pruebas")[0];
      expect(cerrado?.style.width, donde).toBe("17%");
      expect(pruebas?.style.width, donde).toBe("50%");
    }
  });

  it("C7: las barras llevan el rótulo accesible «Cerrados: 1. En pruebas: 3. Falta: 33 %.»", async () => {
    for (const [donde, nodo] of await superficies()) {
      const barra = conClase(nodo, "feat-avance")[0] as NodoFalso;
      expect(atributo(barra, "role"), donde).toBe("img");
      expect(atributo(barra, "aria-label"), donde).toBe(
        "Cerrados: 1. En pruebas: 3. Falta: 33 %.",
      );
    }
  });

  it("C8: una feature sin descomposición no pinta barra de avance en ningún lugar", async () => {
    const vista = await pintar("#/feature/sin-grafo");
    expect(vista.fallos).toEqual([]);
    expect(conClase(tarjeta(vista.contenido, "sin-grafo"), "feat-avance")).toEqual([]);
    expect(conClase(tablero(vista.contenido), "feat-avance")).toEqual([]);
  });

  it("C9: la cabecera del sprint S1 dice «1/3 · 2 en pruebas»", async () => {
    const vista = await pintar();
    const cabeceras = conClase(tablero(vista.contenido), "feat-sprint-cabecera").map((c) =>
      textoDe(c),
    );
    expect(cabeceras[0]).toBe("S1 · Base 1/3 · 2 en pruebas");
  });

  it("C10: la cabecera del sprint S2 dice «0/3 · 1 en pruebas», sin contar el qa_approved como cerrado", async () => {
    const vista = await pintar();
    const cabeceras = conClase(tablero(vista.contenido), "feat-sprint-cabecera").map((c) =>
      textoDe(c),
    );
    expect(cabeceras[1]).toBe("S2 · Cierre 0/3 · 1 en pruebas");
  });

  it("C11: un ticket en cualquiera de los tres estados de prueba se rotula «en pruebas»", async () => {
    const vista = await pintar();
    const rotulos = Object.fromEntries(
      conClase(tablero(vista.contenido), "feat-tk").map((f) => [
        textoDe(f).replace(/^\S+\s/, ""),
        atributo(conClase(f, "feat-tk-icono")[0] as NodoFalso, "aria-label"),
      ]),
    );
    expect([rotulos.Dos, rotulos.Tres, rotulos.Cuatro]).toEqual([
      "en pruebas",
      "en pruebas",
      "en pruebas",
    ]);
  });

  it("C12: un ticket que depende de uno qa_approved se rotula «listo para empezar»", async () => {
    const vista = await pintar();
    const cinco = conClase(tablero(vista.contenido), "feat-tk").find((f) =>
      textoDe(f).includes("Cinco"),
    ) as NodoFalso;
    expect(atributo(conClase(cinco, "feat-tk-icono")[0] as NodoFalso, "aria-label")).toBe(
      "listo para empezar",
    );
  });

  it("C13: el pie del tablero nombra el estado «en pruebas»", async () => {
    const vista = await pintar();
    expect(textoDe(conClase(tablero(vista.contenido), "feat-pie")[0])).toContain(
      "en pruebas",
    );
  });

  it("C14: las reglas CSS del avance usan solo variables del tema, sin hexadecimales", () => {
    const html = readFileSync(HTML, "utf8");
    const selectores = [
      ".feat-tarjeta-avance",
      ".feat-cuenta-avance",
      ".feat-avance",
      ".feat-avance-cerrado",
      ".feat-avance-pruebas",
      ".feat-sprint-pruebas",
      ".feat-tk-en-pruebas .feat-tk-icono",
    ];
    for (const selector of selectores) {
      // La regla que empieza por ese selector exacto, sea sola o en una lista.
      const escapado = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regla = new RegExp(
        `(?:^|[\\s,}])${escapado}\\s*(?:,[^{]*)?\\{([^}]*)\\}`,
        "m",
      ).exec(html);
      expect(regla, `falta la regla ${selector}`).not.toBeNull();
      expect(regla?.[1], selector).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});
