/**
 * La vista «Corrida» (`#/resumen`): una tarjeta por feature en curso y la
 * navegación inferior del celular (FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129).
 *
 * El DOM mínimo de `ejecutarInterfaz` no evalúa media queries: la barra inferior y
 * los colores se comprueban leyendo el HTML como texto, y a 375x812 en el navegador.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { disparar, ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");
const PROYECTO = "valmen-harness";
const fuente = readFileSync(HTML, "utf8");

type Nodo = {
  tagName?: string;
  _texto?: string;
  className?: string;
  href?: string;
  children: Nodo[];
};

function textoDe(nodo: Nodo | undefined): string {
  if (nodo === undefined) return "";
  return [nodo._texto ?? "", ...nodo.children.map(textoDe)].filter((p) => p !== "").join(" | ");
}

function buscar(nodo: Nodo | undefined, prueba: (n: Nodo) => boolean): Nodo[] {
  if (nodo === undefined) return [];
  return [
    ...(prueba(nodo) ? [nodo] : []),
    ...nodo.children.flatMap((hijo) => buscar(hijo, prueba)),
  ];
}

const conClase = (n: Nodo, clase: string) => (n.className ?? "").split(" ").includes(clase);

const RESUMEN = {
  features: [
    {
      feature: "vista-corrida",
      jornada: "JOR-1",
      delegacion: "DEL-1",
      tramo: { actual: 2, total: 4 },
      tickets: { pendientes: 3, enCurso: 2, awaitingUserTests: 1, cerrados: 5 },
      sesiones: [
        {
          agente: "a1",
          principal: false,
          ticket: "FEATURE-WEB-UNO-20261129",
          modelo: "claude-sonnet-5-5",
          esfuerzo: "high",
          estado: "trabajando",
          herramientas: 4,
        },
      ],
      esperaAlPo: [
        { tipo: "pruebas", ticket: "FEATURE-WEB-UNO-20261129", accion: "Corre las pruebas del contrato" },
      ],
      consumo: {
        medido: { input: 12345, output: 6789, cacheRead: 0, cacheWrite: 0, sesiones: 2 },
        restante: { tokensSubagentes: 90000, costeUsd: 1.5 },
      },
      aviso: "Falta el plan del tramo 3",
    },
    {
      feature: "otra-feature",
      jornada: null,
      delegacion: null,
      tramo: { actual: 1, total: 1 },
      tickets: { pendientes: 0, enCurso: 0, awaitingUserTests: 0, cerrados: 0 },
      sesiones: [],
      esperaAlPo: [],
      consumo: {
        medido: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, sesiones: 0 },
        restante: { tokensSubagentes: 0, costeUsd: 0 },
      },
      aviso: null,
    },
  ],
};

interface Opciones {
  resumen?: unknown;
  falla?: boolean;
}

async function abrir(o: Opciones = {}, llamadas: string[] = []) {
  const estado = { fallar: o.falla === true };
  const resultado = await ejecutarInterfaz(HTML, {
    hash: "#/resumen",
    localStorage: { "valmen.project": PROYECTO },
    respuesta: (ruta: string) => {
      const url = new URL(ruta, "http://localhost");
      llamadas.push(url.pathname);
      if (url.pathname === "/api/health") return { root: RAIZ };
      if (url.pathname === "/api/portafolio")
        return { projects: [{ projectId: PROYECTO, name: "Harness", available: true }] };
      if (url.pathname === "/api/corrida/resumen") {
        if (estado.fallar) {
          estado.fallar = false;
          throw new Error("el servidor no responde");
        }
        return o.resumen ?? RESUMEN;
      }
      return {};
    },
  });
  expect(resultado.fallos).toEqual([]);
  return resultado;
}

function bloquesMoviles(): string[] {
  return [...fuente.matchAll(/@media \(max-width: 767px\) \{/g)].map((m) => {
    let profundidad = 0;
    let i = (m.index ?? 0) + m[0].length - 1;
    const inicio = i;
    do {
      if (fuente[i] === "{") profundidad += 1;
      else if (fuente[i] === "}") profundidad -= 1;
      i += 1;
    } while (profundidad > 0);
    return fuente.slice(inicio, i);
  });
}

/** El código de la vista, entre los marcadores que la delimitan. */
function codigoDeLaVista(): string {
  const ini = fuente.indexOf("// ── Resumen de la corrida (inicio)");
  const fin = fuente.indexOf("// ── Resumen de la corrida (fin)");
  expect(ini).toBeGreaterThan(-1);
  expect(fin).toBeGreaterThan(ini);
  return fuente.slice(ini, fin);
}

/** Las reglas CSS `.res-*` que añade la vista. */
function reglasRes(): string[] {
  return [...fuente.matchAll(/^\s*\.res-[^{]*\{[^}]*\}/gm)].map((m) => m[0]);
}

describe("la vista Corrida (#/resumen)", () => {
  it("C1: pinta una tarjeta por feature, con su nombre enlazado a #/feature/<slug>", async () => {
    const llamadas: string[] = [];
    const { contenido } = await abrir({}, llamadas);
    expect(llamadas).toContain("/api/corrida/resumen");
    const tarjetas = buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta"));
    expect(tarjetas).toHaveLength(2);
    const enlaces = buscar(tarjetas[0], (n) => n.tagName === "A" && n.href === "#/feature/vista-corrida");
    expect(enlaces).toHaveLength(1);
    expect(textoDe(enlaces[0])).toContain("vista-corrida");
  });

  it("C2: cada tarjeta muestra los cuatro contadores", async () => {
    const { contenido } = await abrir();
    const [tarjeta] = buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta"));
    const contadores = buscar(tarjeta, (n) => conClase(n, "res-contador")).map(textoDe);
    expect(contadores).toHaveLength(4);
    const texto = contadores.join(" # ");
    expect(texto).toMatch(/3.*pendientes|pendientes.*3/i);
    expect(texto).toMatch(/2.*en curso|en curso.*2/i);
    expect(texto).toMatch(/1.*en pruebas|en pruebas.*1/i);
    expect(texto).toMatch(/5.*cerrados|cerrados.*5/i);
  });

  it("C3: la barra de tramos lleva un segmento por tramo marcado según su avance", async () => {
    const { contenido } = await abrir();
    const [tarjeta] = buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta"));
    const barra = buscar(tarjeta, (n) => conClase(n, "res-tramos"));
    expect(barra).toHaveLength(1);
    const segmentos = buscar(barra[0], (n) => conClase(n, "res-tramo"));
    expect(segmentos.map((s) => (["hecho", "actual", "falta"] as const).find((c) => conClase(s, c)))).toEqual([
      "hecho",
      "actual",
      "falta",
      "falta",
    ]);
  });

  it("C4: muestra «Tramo N de M»", async () => {
    const { contenido } = await abrir();
    const tarjetas = buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta"));
    expect(textoDe(tarjetas[0])).toContain("Tramo 2 de 4");
    expect(textoDe(tarjetas[1])).toContain("Tramo 1 de 1");
  });

  it("C5: lista las sesiones vivas con su modelo", async () => {
    const { contenido } = await abrir();
    const [tarjeta] = buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta"));
    const sesiones = buscar(tarjeta, (n) => conClase(n, "res-sesion"));
    expect(sesiones).toHaveLength(1);
    expect(textoDe(sesiones[0])).toContain("claude-sonnet-5-5");
    expect(textoDe(sesiones[0])).toContain("a1");
  });

  it("C6: muestra el consumo medido del tramo", async () => {
    const { contenido } = await abrir();
    const [tarjeta] = buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta"));
    const consumo = textoDe(buscar(tarjeta, (n) => conClase(n, "res-consumo"))[0]);
    expect(consumo).toContain((12345).toLocaleString("es-CO"));
    expect(consumo).toContain((6789).toLocaleString("es-CO"));
    expect(textoDe(tarjeta)).toContain("Falta el plan del tramo 3");
  });

  it("C7: «Espera tu decisión» lista esperaAlPo con su ticket enlazado", async () => {
    const { contenido } = await abrir();
    const texto = textoDe(contenido as Nodo);
    expect(texto).toContain("Espera tu decisión");
    const items = buscar(contenido as Nodo, (n) => conClase(n, "res-espera-item"));
    expect(items).toHaveLength(1);
    expect(textoDe(items[0])).toContain("Corre las pruebas del contrato");
    const enlaces = buscar(items[0], (n) => n.tagName === "A" && n.href === "#/ticket/FEATURE-WEB-UNO-20261129");
    expect(enlaces).toHaveLength(1);
  });

  it("C8: sin features en curso dice «No hay features en curso» y no pinta tarjetas", async () => {
    const { contenido } = await abrir({ resumen: { features: [] } });
    expect(textoDe(contenido as Nodo)).toContain("No hay features en curso");
    expect(buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta"))).toHaveLength(0);
  });

  it("C9: si el endpoint falla muestra el error y «Reintentar» vuelve a pedir el resumen", async () => {
    const llamadas: string[] = [];
    const { contenido } = await abrir({ falla: true }, llamadas);
    expect(textoDe(contenido as Nodo)).toContain("el servidor no responde");
    const boton = buscar(contenido as Nodo, (n) => n.tagName === "BUTTON" && textoDe(n) === "Reintentar");
    expect(boton).toHaveLength(1);
    const antes = llamadas.filter((r) => r === "/api/corrida/resumen").length;
    await disparar(boton[0] as never, "click");
    expect(llamadas.filter((r) => r === "/api/corrida/resumen").length).toBe(antes + 1);
    expect(buscar(contenido as Nodo, (n) => conClase(n, "res-tarjeta")).length).toBe(2);
  });

  it("C10: por debajo de 768 px la navegación va fija y anclada abajo", () => {
    const moviles = bloquesMoviles();
    const regla = moviles
      .map((b) => /\.lateral nav\s*\{([^}]*)\}/.exec(b)?.[1])
      .find((r) => r !== undefined && /position:\s*fixed/.test(r));
    expect(regla).toBeDefined();
    expect(regla).toMatch(/bottom:\s*0|inset:\s*auto 0 0 0/);
    expect(moviles.join("\n")).toMatch(/safe-area-inset-bottom/);
  });

  it("C11: la vista no crea tablas ni monta la escena de Agentes", async () => {
    const { contenido } = await abrir();
    expect(buscar(contenido as Nodo, (n) => n.tagName === "TABLE")).toHaveLength(0);
    const codigo = codigoDeLaVista();
    expect(codigo).not.toMatch(/cargarEscena|montajeDeAgentes|createElement\("table"\)|el\("table"/);
  });

  it("C12: el menú tiene «Corrida» hacia #/resumen en «En vivo» y #/corrida sigue siendo Agentes", () => {
    const enVivo = fuente.indexOf('<div class="grupo">En vivo</div>');
    const resumen = fuente.indexOf('<a href="#/resumen" data-vista="resumen">');
    const agentes = fuente.indexOf('<a href="#/agentes" data-vista="agentes">');
    expect(enVivo).toBeGreaterThan(-1);
    expect(resumen).toBeGreaterThan(enVivo);
    expect(resumen).toBeLessThan(agentes);
    expect(fuente).toMatch(/<a href="#\/resumen" data-vista="resumen">[\s\S]*?Corrida<\/a>/);
    expect(fuente).toMatch(/const RUTAS_DE_AGENTES = \["agentes", "corrida", "jornadas"\];/);
    expect(fuente).toMatch(/resumen: "Corrida"/);
  });

  it("C13: la vista se repinta sola y el refresco se cancela al navegar", () => {
    const codigo = codigoDeLaVista();
    expect(codigo).toContain("programarRefrescoDeResumen");
    expect(codigo).toMatch(/REFRESCO_DE_CORRIDA_MS/);
    expect(codigo).toMatch(/puedeRefrescar\(\)/);
    expect(codigo).toMatch(/navegar\(\{ conservarVista: true \}\)/);
    expect(fuente).toMatch(/clearTimeout\(refrescoDeCorrida\);\s*if \(!esRutaDeAgentes\(nombre\)\)/);
  });

  it("C14: los estilos nuevos usan solo variables del tema, sin colores fijos", () => {
    const reglas = reglasRes();
    expect(reglas.length).toBeGreaterThan(5);
    const movil = bloquesMoviles().join("\n");
    for (const texto of [...reglas, movil]) {
      expect(texto).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![\w-])(?=[\s;,)])/);
      expect(texto).not.toMatch(/\brgba?\(|\bhsla?\(/);
    }
    expect(reglas.join("\n")).toMatch(/var\(--ok\)/);
    expect(reglas.join("\n")).toMatch(/var\(--acento\)/);
  });
});

/** El cuerpo de la regla `selector { ... }` dentro de los bloques móviles. */
function reglaMovil(selector: string): string | undefined {
  for (const bloque of bloquesMoviles()) {
    const sinComentarios = bloque.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of sinComentarios.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const lista = (m[1] ?? "").split(",").map((x) => x.trim());
      if (lista.includes(selector)) return m[2];
    }
  }
  return undefined;
}

describe("la barra inferior y la franja superior en el celular (puntos del navegador)", () => {
  it("POINT-001: main reserva la altura de la barra más el área segura y gana a la regla base", () => {
    const main = reglaMovil("body main");
    expect(main).toBeDefined();
    expect(main).toMatch(/padding(-bottom)?:[^;]*var\(--alto-barra\)[^;]*env\(safe-area-inset-bottom\)/);
    const barra = reglaMovil(".lateral nav");
    expect(barra).toMatch(/box-sizing:\s*border-box/);
    expect(barra).toMatch(/height:\s*calc\(var\(--alto-barra\)\s*\+\s*env\(safe-area-inset-bottom\)\)/);
    expect(bloquesMoviles().join("\n")).toMatch(/--alto-barra:\s*\d+px/);
  });

  it("POINT-002: las entradas dejan asomar media entrada y se alinean al desplazarse", () => {
    const barra = reglaMovil(".lateral nav");
    expect(barra).toMatch(/scroll-snap-type:\s*x\s+(mandatory|proximity)/);
    const enlace = reglaMovil(".lateral nav a");
    expect(enlace).toMatch(/scroll-snap-align:\s*start/);
    expect(enlace).toMatch(/flex:\s*0 0 calc\(\(100vw - \d+px\) \/ \d+\.5\)/);
  });

  it("POINT-003: la franja superior es compacta: sin ruta, rótulo, texto del botón ni estado", () => {
    for (const selector of [
      ".lateral .proyecto-activo .ruta",
      ".lateral .proyecto-activo .rotulo",
      ".lateral .pedir-cambio .texto",
      ".lateral .pedir-cambio .atajo",
      "#actualizado",
    ]) {
      expect(reglaMovil(selector), selector).toMatch(/display:\s*none/);
    }
    const pie = reglaMovil(".lateral .pie");
    expect(pie).toMatch(/flex:\s*0 0 auto/);
    expect(pie).toMatch(/padding:\s*0/);
  });
});
