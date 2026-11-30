/**
 * El informe de cierre de una feature (FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129).
 *
 * Lo que la persona que ratifica en lote necesita leer de una feature, armado desde el registro y
 * sin inventar nada: los tickets en el orden del grafo, los análisis y planes que dieron REVIEW y
 * fueron aprobados por el agente (con lo que quedó en duda y por qué), la QA que cerró un comando
 * y lo que la persona validó en pantalla. Lo que el registro no tiene se escribe «sin dato» o
 * «ninguno».
 *
 * Decisiones del agente (D-001, D-002):
 * - «QA cerrada por comando» es un ciclo de QA aprobado cuya `po_confirmation` tiene la forma de
 *   política; «validación del PO» es un ciclo aprobado con confirmación humana, junto a los
 *   criterios `verify: manual`.
 * - El informe es una vista derivada: `escribirInformeDeCierre` lo regenera, no lo anexa.
 *
 * Armarlo es de solo lectura; solo `escribirInformeDeCierre` escribe, y escribe ese archivo.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { type ParsedTicket, parseTicket, parsePolicyConfirmation, TicketError, EXIT_SCHEMA } from "@valmen/core";
import { extractCriteriaSpecs } from "@valmen/gate";

import { SECCION_DE_APROBACIONES } from "./approval-register.js";
import { criterionBoxes } from "./criteria-marks.js";
import { ordenDelGrafo } from "./delegation.js";
import { findTicket, type RegistryPaths } from "./discovery.js";
import { featuresDir } from "./features.js";
import { limpio, SIN_DATO } from "./journey-report.js";

/** Una aprobación del agente con veredicto review, tal como la deja la sección del ticket. */
export interface ReviewDelInforme {
  readonly ticketId: string;
  readonly fecha: string;
  readonly etapa: string;
  readonly recibo: string;
  readonly quien: string;
  readonly motivo: string;
  readonly enDuda: string;
}

/** Lo que `leerAprobacionesDelAgente` saca del texto de un ticket. */
export interface AprobacionesLeidas {
  /** `false` si el ticket no tiene la sección. */
  readonly haySeccion: boolean;
  readonly entradas: readonly (Omit<ReviewDelInforme, "ticketId"> & { readonly veredicto: string })[];
  /** Entradas que no se pudieron leer: se cuentan, no tumban. */
  readonly ilegibles: number;
}

export interface CriterioDelInforme {
  readonly texto: string;
  readonly marcado: boolean;
}

export interface CicloDelInforme {
  readonly cicloId: string;
  readonly fecha: string;
  /** La autorización de la política o las palabras de la persona. */
  readonly confirmacion: string;
}

export interface TicketDelInforme {
  readonly ticketId: string;
  readonly estado: string;
  readonly aprobaciones: AprobacionesLeidas;
  readonly ciclosPorComando: readonly CicloDelInforme[];
  readonly ciclosDeLaPersona: readonly CicloDelInforme[];
  readonly criteriosTest: readonly CriterioDelInforme[];
  readonly criteriosManuales: readonly CriterioDelInforme[];
}

export interface InformeDeFeature {
  readonly slug: string;
  readonly tickets: readonly TicketDelInforme[];
}

const CABECERA_RE =
  /^- (\d{4}-\d{2}-\d{2}) · compuerta (\S+) · etapa (.+?) · recibo (\S+) · veredicto (\S+)\s*$/;

/**
 * Las entradas de `### Aprobaciones del agente` de un ticket. Pura: lee texto y devuelve datos.
 * Una entrada que no tiene la cabecera y sus cuatro líneas cuenta como ilegible.
 */
export function leerAprobacionesDelAgente(textoTicket: string): AprobacionesLeidas {
  const inicio = new RegExp(`^### ${SECCION_DE_APROBACIONES}[ \\t]*$`, "m").exec(textoTicket);
  if (inicio === null) return { haySeccion: false, entradas: [], ilegibles: 0 };
  const resto = textoTicket.slice(inicio.index + inicio[0].length);
  const fin = /^#{1,3} \S/m.exec(resto);
  const cuerpo = (fin === null ? resto : resto.slice(0, fin.index)).split("\n");

  // Un grupo por cada línea que abre una viñeta sin sangría.
  const grupos: string[][] = [];
  for (const linea of cuerpo) {
    if (linea.startsWith("- ")) grupos.push([linea]);
    else if (/^\s+\S/.test(linea) && grupos.length > 0) grupos[grupos.length - 1]?.push(linea);
  }

  const entradas: AprobacionesLeidas["entradas"][number][] = [];
  let ilegibles = 0;
  for (const [cabecera, ...lineas] of grupos) {
    const c = CABECERA_RE.exec(cabecera ?? "");
    const dato = (clave: string): string | undefined => {
      const prefijo = `  - ${clave}: `;
      const l = lineas.find((x) => x.startsWith(prefijo));
      return l === undefined ? undefined : l.slice(prefijo.length).trim();
    };
    const quien = dato("aprobó");
    const motivo = dato("motivo");
    const enDuda = dato("en duda");
    if (c === null || quien === undefined || motivo === undefined || enDuda === undefined) {
      ilegibles += 1;
      continue;
    }
    entradas.push({
      fecha: c[1] as string,
      etapa: c[2] as string,
      recibo: c[4] as string,
      veredicto: c[5] as string,
      quien,
      motivo,
      enDuda,
    });
  }
  return { haySeccion: true, entradas, ilegibles };
}

const normaliza = (t: string): string => t.replace(/\s+/g, " ").trim().toLowerCase();

/** Los criterios del ticket que declaran `test:` o `verify: manual`, con su casilla. */
function criteriosDe(
  texto: string,
  doc: ParsedTicket,
): { test: CriterioDelInforme[]; manual: CriterioDelInforme[] } {
  const test: CriterioDelInforme[] = [];
  const manual: CriterioDelInforme[] = [];
  const cajas = criterionBoxes(texto);
  const marcado = (t: string): boolean => {
    const n = normaliza(t);
    const caja = cajas.find((c) => normaliza(c.full) === n || normaliza(c.text) === n);
    return caja?.checked ?? false;
  };
  for (const spec of extractCriteriaSpecs(doc.sections["Criterios de aceptación"] ?? "")) {
    const criterio = { texto: limpio(spec.text), marcado: marcado(spec.text) };
    if (spec.command !== null) test.push(criterio);
    else if (spec.manual) manual.push(criterio);
  }
  return { test, manual };
}

const vacio = (
  ticketId: string,
  estado: string,
): TicketDelInforme => ({
  ticketId,
  estado,
  aprobaciones: { haySeccion: false, entradas: [], ilegibles: 0 },
  ciclosPorComando: [],
  ciclosDeLaPersona: [],
  criteriosTest: [],
  criteriosManuales: [],
});

function ticketDelInforme(paths: RegistryPaths, ticketId: string): TicketDelInforme {
  const ubicado = findTicket(paths, ticketId);
  if (ubicado === undefined) return vacio(ticketId, SIN_DATO);
  let doc: ParsedTicket;
  try {
    doc = parseTicket(ubicado.text);
  } catch {
    return vacio(ticketId, SIN_DATO);
  }
  const porComando: CicloDelInforme[] = [];
  const dePersona: CicloDelInforme[] = [];
  const qa = (doc.blocks.QA ?? []) as readonly Record<string, unknown>[];
  qa.forEach((ciclo, i) => {
    // Un ciclo abre con su entrada pendiente y se cierra con la siguiente: solo cuenta el cierre.
    if (i % 2 === 0 || ciclo["result"] !== "approved") return;
    const confirmacion = ciclo["po_confirmation"];
    if (typeof confirmacion !== "string" || confirmacion.trim() === "") return;
    const politica = parsePolicyConfirmation(confirmacion);
    const fila = {
      cicloId: String(ciclo["id"] ?? SIN_DATO),
      fecha: String(ciclo["date"] ?? SIN_DATO),
      confirmacion:
        politica === null
          ? limpio(confirmacion.trim())
          : `autorización ${politica.authorizationId} · recibo ${limpio(politica.receipt)}`,
    };
    (politica === null ? dePersona : porComando).push(fila);
  });
  const criterios = criteriosDe(ubicado.text, doc);
  return {
    ticketId,
    estado: doc.fields.workflow_status,
    aprobaciones: leerAprobacionesDelAgente(ubicado.text),
    ciclosPorComando: porComando,
    ciclosDeLaPersona: dePersona,
    criteriosTest: criterios.test,
    criteriosManuales: criterios.manual,
  };
}

/** Arma el informe de una feature desde el registro. No escribe nada. */
export function armarInformeDeFeature(paths: RegistryPaths, slug: string): InformeDeFeature {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(slug)) {
    throw new TicketError(`El slug «${slug}» no es válido para una feature.`, EXIT_SCHEMA);
  }
  const orden = ordenDelGrafo(paths, slug);
  return { slug, tickets: orden.map((t) => ticketDelInforme(paths, t.id)) };
}

const marca = (c: CriterioDelInforme): string => (c.marcado ? "marcado" : "pendiente");

/** El informe como texto: cuatro secciones fijas y una línea por hecho. */
export function renderInformeDeFeature(informe: InformeDeFeature): string {
  const t = informe.tickets;
  const lineas: string[] = [`# Informe de cierre de la feature ${informe.slug}`, ""];

  lineas.push(`## Tickets (${t.length})`, "");
  lineas.push(...(t.length === 0 ? ["- ninguno"] : t.map((x) => `- ${x.ticketId} — ${x.estado}`)));

  lineas.push("", "## REVIEW aprobados por el agente", "");
  const review: string[] = [];
  for (const x of t) {
    if (!x.aprobaciones.haySeccion) {
      review.push(`- ${x.ticketId}: ${SIN_DATO} (el ticket no tiene «${SECCION_DE_APROBACIONES}»)`);
      continue;
    }
    for (const e of x.aprobaciones.entradas.filter((a) => a.veredicto === "review")) {
      review.push(
        `- ${x.ticketId} · ${e.fecha} · etapa ${limpio(e.etapa)} · recibo ${limpio(e.recibo)} · aprobó: ${limpio(e.quien)}`,
        `  - motivo: ${limpio(e.motivo)}`,
        `  - en duda: ${limpio(e.enDuda)}`,
      );
    }
    if (x.aprobaciones.ilegibles > 0) {
      review.push(`- ${x.ticketId}: ${x.aprobaciones.ilegibles} ilegible(s) en la sección`);
    }
  }
  lineas.push(...(review.length === 0 ? ["- ninguno"] : review));

  lineas.push("", "## QA cerrada por comando", "");
  const comando: string[] = [];
  for (const x of t) {
    for (const c of x.ciclosPorComando) {
      comando.push(`- ${x.ticketId} · ciclo ${c.cicloId} · ${c.fecha} · ${c.confirmacion}`);
      for (const k of x.criteriosTest) comando.push(`  - ${marca(k)} · test: ${k.texto}`);
    }
  }
  lineas.push(...(comando.length === 0 ? ["- ninguno"] : comando));

  lineas.push("", "## Validación del PO en pantalla", "");
  const persona: string[] = [];
  for (const x of t) {
    for (const c of x.ciclosDeLaPersona) {
      persona.push(`- ${x.ticketId} · ciclo ${c.cicloId} · ${c.fecha} · confirmó: ${c.confirmacion}`);
    }
    for (const k of x.criteriosManuales) {
      persona.push(`- ${x.ticketId} · criterio manual · ${marca(k)} · ${k.texto}`);
    }
  }
  lineas.push(...(persona.length === 0 ? ["- ninguno"] : persona));

  return `${lineas.join("\n")}\n`;
}

/** La ruta del informe de cierre de una feature, junto a su `tickets.yaml`. */
export function rutaDelInformeDeCierre(root: string, slug: string): string {
  return join(featuresDir(root), slug, "informe-cierre.md");
}

/** Regenera `.valmen/features/<slug>/informe-cierre.md` (no anexa) y devuelve su ruta. */
export function escribirInformeDeCierre(paths: RegistryPaths, slug: string): string {
  const texto = renderInformeDeFeature(armarInformeDeFeature(paths, slug));
  const ruta = rutaDelInformeDeCierre(paths.root, slug);
  writeFileSync(ruta, texto, "utf8");
  return ruta;
}
