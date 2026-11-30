/**
 * La barra inferior del celular con cuatro entradas y un «Más» que abre una hoja con las
 * demás vistas (FEATURE-WEB-BARRA-MOVIL-MAS-20261129).
 *
 * Dos lecturas, como `menu-grupos.test.ts`: el HTML como texto, para el marcado y los
 * estilos (el DOM mínimo no evalúa media queries), y la interfaz ejecutada con
 * `scripts/verificar-interfaz.mjs`, para lo que solo existe al correr: abrir y cerrar la
 * hoja, el foco, las cuentas y la entrada activa.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { disparar, ejecutarInterfaz } from "../scripts/verificar-interfaz.mjs";
import type { NodoFalso } from "../scripts/verificar-interfaz.mjs";

const RAIZ = join(import.meta.dirname, "..");
const HTML = join(RAIZ, "packages", "server", "web", "index.html");
const html = readFileSync(HTML, "utf8");

const VISTAS_DE_LA_HOJA = [
  ["Portafolio", "#/portafolio"],
  ["Agentes", "#/agentes"],
  ["Procesos", "#/procesos"],
  ["Estándares", "#/estandares"],
  ["Modelos", "#/modelos"],
  ["Proveedores", "#/proveedores"],
  ["Proyecto", "#/proyecto"],
] as const;

/** El texto visible de un fragmento: sin iconos, sin cuentas y sin etiquetas. */
function rotulo(marcado: string): string {
  return marcado
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<span class="cuenta[^"]*"[^>]*>[\s\S]*?<\/span>/g, "")
    .replace(/<span class="chevron"[^>]*>[\s\S]*?<\/span>/g, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function entre(texto: string, abre: string, cierra: string): string {
  const inicio = texto.indexOf(abre);
  if (inicio < 0) return "";
  return texto.slice(inicio, texto.indexOf(cierra, inicio) + cierra.length);
}

const aside = entre(html, '<aside class="lateral"', "</aside>");
const hoja = entre(html, '<dialog id="hoja-mas"', "</dialog>");
const css = html.slice(html.indexOf("<style"), html.indexOf("</style>")).replace(/\/\*[\s\S]*?\*\//g, "");

/** Los bloques `@media (max-width: 767px) { ... }` (llaves equilibradas) y el CSS sin ellos. */
function partirCss(): { moviles: string[]; fuera: string } {
  const moviles: string[] = [];
  let fuera = "";
  let i = 0;
  const marca = "@media (max-width: 767px)";
  while (i < css.length) {
    const j = css.indexOf(marca, i);
    if (j < 0) {
      fuera += css.slice(i);
      break;
    }
    fuera += css.slice(i, j);
    let k = css.indexOf("{", j) + 1;
    let nivel = 1;
    const desde = k;
    while (nivel > 0 && k < css.length) {
      if (css[k] === "{") nivel += 1;
      else if (css[k] === "}") nivel -= 1;
      k += 1;
    }
    moviles.push(css.slice(desde, k - 1));
    i = k;
  }
  return { moviles, fuera };
}
const { moviles, fuera } = partirCss();
const movil = moviles.join("\n");

/** El cuerpo de la regla cuyo selector es exactamente `selector`, en el texto dado. */
function regla(texto: string, selector: string): string | undefined {
  for (const m of texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const lista = (m[1] ?? "").split(",").map((x) => x.trim());
    if (lista.includes(selector)) return m[2];
  }
  return undefined;
}

/** Todas las reglas de los estilos nuevos: las de `.mas` y las de `.hoja-mas`. */
function reglasNuevas(): string[] {
  const todas: string[] = [];
  for (const texto of [fuera, movil, css]) {
    for (const m of texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/\.mas\b|\.hoja-mas|#hoja-mas/.test(m[1] ?? "")) todas.push(`${m[1]}{${m[2]}}`);
    }
  }
  return todas;
}

const entradasDeLaHoja = [...hoja.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];

async function pintar(hash: string, respuestas: Record<string, unknown> = {}) {
  const vista = await ejecutarInterfaz(HTML, {
    hash,
    localStorage: { "valmen.project": "laboratorio" },
    respuesta: (ruta: string) => respuestas[new URL(ruta, "http://localhost").pathname] ?? {},
  });
  const nodo = (id: string): NodoFalso => {
    const encontrado = vista.nodo(id);
    if (encontrado === undefined) throw new Error(`el arnés no expone el nodo #${id}`);
    return encontrado;
  };
  return { vista, nodo };
}

const entorno = globalThis as unknown as { document: { activeElement: unknown } };
const clic = (destino: unknown) => ({ target: destino });

describe("la barra del celular y su hoja Más", () => {
  it("C1: a menos de 768 px la barra muestra solo Inicio, Tickets, Features y Corrida más Más", () => {
    const ocultas = regla(
      movil,
      '.lateral nav a:not([data-vista="inicio"]):not([data-vista="tickets"]):not([data-vista="features"]):not([data-vista="resumen"])',
    );
    expect(ocultas).toMatch(/display:\s*none/);
    expect(regla(movil, ".lateral nav .mas")).toBeDefined();
    expect(regla(movil, ".lateral nav .mas")).not.toMatch(/display:\s*none/);
    const barra = entre(aside, '<nav aria-label="Navegación principal">', "</nav>");
    expect(barra.indexOf('id="boton-mas"')).toBeGreaterThan(barra.lastIndexOf("</a>"));
    expect(rotulo(entre(barra, '<button type="button" class="mas"', "</button>"))).toBe("Más");
  });

  it("C2: la barra del celular no se desplaza en horizontal: las entradas reparten el ancho", () => {
    const barra = regla(movil, ".lateral nav") ?? "";
    expect(barra).not.toMatch(/overflow-x:\s*auto/);
    expect(barra).not.toMatch(/scroll-snap/);
    expect(barra).not.toMatch(/scrollbar-/);
    const enlace = regla(movil, ".lateral nav a") ?? "";
    expect(enlace).toMatch(/flex:\s*1 1 0/);
    expect(enlace).not.toMatch(/scroll-snap-align/);
    expect(enlace).not.toMatch(/calc\(\(100vw/);
    expect(regla(movil, ".lateral nav .mas") ?? "").toMatch(/flex:\s*1 1 0/);
  });

  it("C3: Más es un botón con aria-haspopup, aria-controls y aria-expanded en false", () => {
    const boton = /<button\b[^>]*id="boton-mas"[^>]*>/.exec(aside)?.[0] ?? "";
    expect(boton).toMatch(/type="button"/);
    expect(boton).toMatch(/aria-haspopup="dialog"/);
    expect(boton).toMatch(/aria-controls="hoja-mas"/);
    expect(boton).toMatch(/aria-expanded="false"/);
    expect(boton).toMatch(/class="mas"/);
  });

  it("C4: la hoja es un dialog con aria-labelledby y lista las siete vistas con las rutas del menú", () => {
    expect(hoja).toMatch(/^<dialog id="hoja-mas" class="hoja-mas" aria-labelledby="hoja-mas-titulo"/);
    expect(html).toMatch(/id="hoja-mas-titulo"/);
    const lista = entradasDeLaHoja.map((m) => [rotulo(m[2] as string), /href="([^"]+)"/.exec(m[1] as string)?.[1]]);
    expect(lista).toEqual(VISTAS_DE_LA_HOJA.map((v) => [...v]));
    for (const [, ruta] of VISTAS_DE_LA_HOJA) expect(aside).toContain(`href="${ruta}"`);
    expect(hoja).toMatch(/<nav aria-label="Más vistas">/);
  });

  it("C5: al pulsar Más la hoja se abre como modal con el foco en su primera entrada", async () => {
    const { nodo } = await pintar("#/tickets");
    expect(nodo("hoja-mas").open).toBe(false);
    await disparar(nodo("boton-mas"), "click");
    expect(nodo("hoja-mas").open).toBe(true);
    expect(nodo("boton-mas").attrs["aria-expanded"]).toBe("true");
    expect(entorno.document.activeElement).toBe(nodo("hoja-mas-primera"));
    expect(entradasDeLaHoja[0]?.[1]).toMatch(/id="hoja-mas-primera"/);
  });

  it("C6: al cerrar la hoja (Cerrar, fondo o Escape) el foco vuelve a Más con aria-expanded en false", async () => {
    expect(hoja).toMatch(/<button[^>]*id="hoja-mas-cerrar"[^>]*aria-label="Cerrar"/);
    const cierres: Array<[string, (n: (id: string) => NodoFalso) => Promise<void>]> = [
      ["el botón Cerrar", (n) => disparar(n("hoja-mas-cerrar"), "click")],
      ["el toque sobre el fondo", (n) => disparar(n("hoja-mas"), "click", clic(n("hoja-mas")))],
      ["Escape", async (n) => n("hoja-mas").close()],
    ];
    for (const [, cerrar] of cierres) {
      const { nodo } = await pintar("#/tickets");
      await disparar(nodo("boton-mas"), "click");
      await cerrar(nodo);
      expect(nodo("hoja-mas").open).toBe(false);
      // El navegador emite `close` tras cualquiera de los tres cierres.
      await disparar(nodo("hoja-mas"), "close");
      expect(nodo("boton-mas").attrs["aria-expanded"]).toBe("false");
      expect(entorno.document.activeElement).toBe(nodo("boton-mas"));
    }
  });

  it("C7: elegir una vista de la hoja la cierra y el enlace navega a su ruta", async () => {
    const { nodo } = await pintar("#/tickets");
    await disparar(nodo("boton-mas"), "click");
    const enlace = { closest: (s: string) => (s.startsWith("a") ? { tagName: "A" } : null) };
    await disparar(nodo("hoja-mas"), "click", clic(enlace));
    expect(nodo("hoja-mas").open).toBe(false);
    for (const m of entradasDeLaHoja) expect(m[1]).toMatch(/href="#\//);
    expect(html).toMatch(/matchMedia\?\.\("\(min-width: 768px\)"\)/);
  });

  it("C8: las cuentas de Agentes y Estándares aparecen en la hoja con su número, y Más lleva el punto", async () => {
    const { nodo } = await pintar("#/tickets", {
      "/api/corrida/agentes": { agentes: [{ id: "a", estado: "trabajando", ticket: "T-1" }] },
      "/api/standards": { proposals: [{ state: "propuesto" }, { state: "propuesto" }] },
    });
    expect(String(nodo("hoja-cuenta-agentes")._texto)).toBe("1");
    expect((nodo("hoja-cuenta-agentes") as { hidden?: boolean }).hidden).toBe(false);
    expect(String(nodo("hoja-cuenta-estandares")._texto)).toBe("2");
    expect((nodo("mas-pendiente") as { hidden?: boolean }).hidden).toBe(false);
    expect(hoja).toMatch(/id="hoja-cuenta-agentes"/);
    expect(hoja).toMatch(/id="hoja-cuenta-estandares"/);
    const sin = await pintar("#/tickets");
    expect((sin.nodo("mas-pendiente") as { hidden?: boolean }).hidden).toBe(true);
  });

  it("C9: con una vista de la hoja abierta Más queda activo y la fila lleva aria-current", async () => {
    const { nodo } = await pintar("#/portafolio");
    expect(nodo("boton-mas").classList.contains("activa")).toBe(true);
    const otra = await pintar("#/tickets");
    expect(otra.nodo("boton-mas").classList.contains("activa")).toBe(false);
    // El bucle de `navegar` marca todo `nav a`, y la hoja es un `<nav>` con sus enlaces.
    expect(html).toMatch(/document\.querySelectorAll\("nav a"\)/);
    expect(hoja).toMatch(/<nav aria-label="Más vistas">[\s\S]*data-vista="portafolio"/);
    expect(css).toMatch(/\.hoja-mas nav a\[aria-current="page"\]/);
  });

  it("C10: la barra respeta env(safe-area-inset-bottom) con viewport-fit=cover", () => {
    expect(html).toMatch(/<meta name="viewport"[^>]*viewport-fit=cover/);
    expect(regla(movil, ".lateral nav")).toMatch(/env\(safe-area-inset-bottom\)/);
    expect(regla(movil, ".hoja-mas[open]")).toMatch(/padding[^;]*env\(safe-area-inset-bottom\)/);
  });

  it("C11: en escritorio Más y la hoja quedan ocultos con display: none y el menú base no cambia", () => {
    expect(regla(fuera, ".lateral nav .mas")).toMatch(/display:\s*none/);
    expect(regla(fuera, ".hoja-mas")).toMatch(/display:\s*none/);
    expect(regla(fuera, ".lateral nav")).toMatch(/flex-direction:\s*column/);
    expect(regla(fuera, ".lateral nav a")).toMatch(/min-height:\s*38px/);
    expect(regla(movil, ".hoja-mas[open]")).toMatch(/display:\s*(flex|block)/);
  });

  it("C12: los estilos nuevos usan solo variables del tema, sin colores fijos", () => {
    const nuevas = reglasNuevas();
    expect(nuevas.length).toBeGreaterThan(6);
    for (const texto of nuevas) {
      expect(texto).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![\w-])(?=[\s;,)])/);
      expect(texto).not.toMatch(/\brgba?\(|\bhsla?\(/);
    }
    expect(nuevas.join("\n")).toMatch(/var\(--panel\)/);
    expect(nuevas.join("\n")).toMatch(/var\(--acento\)/);
  });

  it("C13: las entradas táctiles de la barra, la hoja y el botón Cerrar miden al menos 44 px", () => {
    const alto = (cuerpo: string | undefined) =>
      Number(/min-height:\s*(\d+(?:\.\d+)?)px/.exec(cuerpo ?? "")?.[1] ?? 0);
    expect(alto(regla(movil, ".lateral nav a"))).toBeGreaterThanOrEqual(44);
    expect(alto(regla(movil, ".lateral nav .mas"))).toBeGreaterThanOrEqual(44);
    expect(alto(regla(movil, ".hoja-mas nav a"))).toBeGreaterThanOrEqual(44);
    expect(alto(regla(movil, ".hoja-mas .hoja-mas-cerrar"))).toBeGreaterThanOrEqual(44);
  });

  it("C18: con prefers-reduced-motion: reduce la hoja se abre sin animación", () => {
    const bloque = /@media \(prefers-reduced-motion: reduce\)\s*\{([^]*?\.hoja-mas[^]*?)\}\s*\}/.exec(css)?.[1] ?? "";
    expect(bloque).toMatch(/\.hoja-mas[^{]*\{[^}]*animation:\s*none/);
    expect(regla(movil, ".hoja-mas[open]")).toMatch(/animation:/);
  });

  it("C19: la barra de la vista Corrida y el menú por grupos conservan su comportamiento", () => {
    expect(regla(movil, ".lateral nav")).toMatch(/position:\s*fixed/);
    expect(regla(movil, ".lateral nav")).toMatch(/height:\s*calc\(var\(--alto-barra\) \+ env\(safe-area-inset-bottom\)\)/);
    expect(regla(movil, "body main")).toMatch(/var\(--alto-barra\)[^;]*env\(safe-area-inset-bottom\)/);
    expect(regla(movil, ".lateral .grupo")).toMatch(/display:\s*none/);
    const enlaces = [...aside.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*data-vista/g)].map((m) => m[1]);
    expect(enlaces).toEqual([
      "#/inicio", "#/tickets", "#/features", "#/portafolio", "#/resumen", "#/agentes",
      "#/procesos", "#/estandares", "#/modelos", "#/proveedores", "#/proyecto",
    ]);
  });
});
