/**
 * El siguiente paso de la jornada: lo que el motor pide después de la ola.
 *
 * `calcularOlaDeJornada` clasifica los tickets y se detiene cuando están entregados. Este módulo
 * sigue desde ahí y une la jornada con sus features (R-COR-004, R-COR-005): pide el E2E visual de
 * cada ticket de pantalla (R-E2V-001, solo con `e2e-visual-paths` declarado), el E2E de la
 * feature antes de cerrar sus tickets, pide cerrar la feature cuando todo su grafo está cerrado y,
 * con la ola agotada, pide armar y entregar el reporte. Es una consulta de solo lectura: nombra
 * los comandos, no los corre, no anexa evidencia y no mueve tickets ni features.
 */
import { readFileSync } from "node:fs";

import { parseTicket, type ParsedTicket } from "@valmen/core";

import { ticketPathFor } from "./create.js";
import {
  KIND_E2E_VISUAL,
  evidenciaVisual,
  patronesDeE2EVisual,
  rutasDeInterfaz,
} from "./e2e-visual.js";
import { e2ePropioPendiente, textoDelPasoE2EPropio } from "./e2e-ticket.js";
import { blockersToComplete, featureTicketStatuses } from "./feature-verify.js";
import { readFeature } from "./features.js";
import { KIND_E2E } from "./journey-report.js";
import { type OlaDeJornada } from "./journey-wave.js";
import { type Journey } from "./journeys.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { procedenciaDeTicket } from "./provenance.js";

export type TipoDePasoDeJornada =
  "e2e-visual" | "e2e-ticket" | "e2e" | "cerrar-feature" | "reporte" | "cerrada";

export interface PasoDeJornada {
  readonly tipo: TipoDePasoDeJornada;
  /** La feature a la que se refiere el paso; `null` en el reporte y en la jornada cerrada. */
  readonly feature: string | null;
  /** Los tickets que el paso nombra; vacío si no aplica. */
  readonly tickets: readonly string[];
  readonly texto: string;
}

export interface SiguientePasoDeJornada {
  readonly pasos: readonly PasoDeJornada[];
  readonly avisos: readonly string[];
}

export interface SiguientePasoRequest {
  readonly project: AuthorizedProject;
  readonly journey: Journey;
  readonly ola: OlaDeJornada;
}

const ORDEN: readonly TipoDePasoDeJornada[] = [
  "e2e-visual",
  "e2e-ticket",
  "e2e",
  "cerrar-feature",
  "reporte",
  "cerrada",
];

/** Estados de una feature que ya no piden cierre. */
const FEATURE_TERMINADA = ["complete", "archived"];

/** Calcula el siguiente paso de la jornada desde el registro, sin escribir en él. */
export function siguientePasoDeJornada(
  request: SiguientePasoRequest,
): SiguientePasoDeJornada {
  const { project, journey, ola } = request;
  const avisos: string[] = [];
  const estados = new Map(ola.entregados.map((t) => [t.ticketId, t.estado]));

  // D-002: solo los tickets que vienen de una feature entran en el E2E y en el cierre.
  const porFeature = new Map<string, string[]>();
  for (const ticket of journey.tickets) {
    const procedencia = procedenciaDeTicket(project.root, ticket.ticketId);
    if (procedencia === null) continue;
    const lista = porFeature.get(procedencia.slug) ?? [];
    lista.push(ticket.ticketId);
    porFeature.set(procedencia.slug, lista);
  }

  // R-E2V-001: sin `e2e-visual-paths` declarado no se lee ningún ticket más que hoy.
  const patrones = patronesDeE2EVisual(project.root);
  const docs = new Map<string, ParsedTicket | null>();
  const leer = (id: string, avisar: boolean): ParsedTicket | null => {
    if (!docs.has(id)) {
      try {
        docs.set(id, parseTicket(readFileSync(ticketPathFor(project.paths, id), "utf8")));
      } catch (caught) {
        docs.set(id, null);
        if (avisar)
          avisos.push(
            `No se pudo leer ${id} para el E2E visual (${
              caught instanceof Error ? caught.message : String(caught)
            }): se omite.`,
          );
      }
    }
    return docs.get(id) ?? null;
  };
  /** El otro ticket de la jornada cuya evidencia visual tiene la misma descripción. */
  const repetidaEn = (id: string, descripcion: string): string | null => {
    const clave = normalizar(descripcion);
    for (const otro of journey.tickets) {
      if (otro.ticketId === id) continue;
      const doc = leer(otro.ticketId, false);
      const evidencia = doc === null ? null : evidenciaVisual(doc);
      if (evidencia !== null && normalizar(evidencia.descripcion) === clave)
        return otro.ticketId;
    }
    return null;
  };

  const visuales: PasoDeJornada[] = [];
  const e2e: PasoDeJornada[] = [];
  const cierres: PasoDeJornada[] = [];
  for (const slug of [...porFeature.keys()].sort()) {
    const ids = porFeature.get(slug) as string[];
    const feature = readFeature(project.root, slug);
    if (feature === null || feature.row.invalid !== null) {
      avisos.push(
        `La feature ${slug} se omite del siguiente paso: ` +
          (feature === null
            ? "no tiene feature.md."
            : `su feature.md no es válido (${feature.row.invalid}).`),
      );
      continue;
    }

    // Paso E2E visual (R-E2V-001, R-E2V-002): cada ticket de pantalla entregado cita sus capturas.
    if (patrones.length > 0) {
      for (const id of ids) {
        const estado = estados.get(id);
        if (estado === undefined || estado === "closed") continue;
        const doc = leer(id, true);
        if (doc === null) continue;
        const rutas = rutasDeInterfaz(doc, patrones);
        if (rutas.length === 0) continue;
        const evidencia = evidenciaVisual(doc);
        if (evidencia !== null && evidencia.faltan.length > 0) {
          avisos.push(
            `La evidencia x-e2e-visual de ${id} no cita la captura de ${evidencia.faltan.join(", ")}.`,
          );
        } else if (evidencia !== null) {
          const otro = repetidaEn(id, evidencia.descripcion);
          if (otro === null) continue;
          avisos.push(
            `La evidencia x-e2e-visual de ${id} repite la de ${otro}: cada ticket cita sus propias capturas.`,
          );
        }
        visuales.push({
          tipo: "e2e-visual",
          feature: slug,
          tickets: [id],
          texto:
            `Corre el E2E visual de ${id} con capturas en tema claro, tema oscuro y 390 px de cada ` +
            `pantalla (${nombrarRutas(rutas)}) y anéxalo con \`valmen add-evidence --id ${id} ` +
            `--kind ${KIND_E2E_VISUAL} --description "claro: <ruta>; oscuro: <ruta>; 390 px: <ruta>" ` +
            "--reference <commit:…>`.",
        });
      }
    }

    // Paso E2E: todos los tickets de la feature en la jornada entregados.
    if (ids.every((id) => estados.has(id))) {
      const sinE2E = ids.filter(
        (id) => estados.get(id) !== "closed" && !tieneEvidenciaE2E(project, id, avisos),
      );
      if (sinE2E.length > 0) {
        e2e.push({
          tipo: "e2e",
          feature: slug,
          tickets: sinE2E,
          texto:
            `Corre el E2E de la feature ${slug} y anéxalo antes de cerrar los tickets abiertos ` +
            `(${sinE2E.join(", ")}) con \`valmen add-evidence --id <ID> --kind ${KIND_E2E} ` +
            "--description <ruta o pasos> --reference <commit:…>`.",
        });
      }
    }

    // Paso de cierre (D-003): feature sin terminar y todo su grafo cerrado.
    if (!FEATURE_TERMINADA.includes(feature.row.state)) {
      try {
        if (
          blockersToComplete(featureTicketStatuses(project.paths, slug), false).length === 0
        ) {
          cierres.push({
            tipo: "cerrar-feature",
            feature: slug,
            tickets: [],
            texto:
              `Todos los tickets de la feature ${slug} están cerrados: \`valmen feature verify ${slug}\` ` +
              `y \`valmen feature advance ${slug} --to complete\`.`,
          });
        }
      } catch (caught) {
        avisos.push(
          `La feature ${slug} se omite del cierre: su grafo no se lee (${
            caught instanceof Error ? caught.message : String(caught)
          }).`,
        );
      }
    }
  }

  // R-E2N-002 (D-004): el ticket entregado que declara `verify: e2e-ambiente` pide su E2E propio,
  // venga o no de una feature.
  const e2eTicket: PasoDeJornada[] = [];
  for (const ticket of journey.tickets) {
    const id = ticket.ticketId;
    const estado = estados.get(id);
    if (estado === undefined || estado === "closed") continue;
    const doc = leer(id, false);
    if (doc === null) {
      avisos.push(`No se pudo leer ${id} para el E2E propio: se omite.`);
      continue;
    }
    const pendiente = e2ePropioPendiente(project.paths, doc);
    if (pendiente === null) continue;
    e2eTicket.push({
      tipo: "e2e-ticket",
      feature: procedenciaDeTicket(project.root, id)?.slug ?? null,
      tickets: [id],
      texto: textoDelPasoE2EPropio(id, pendiente),
    });
  }

  const pasos: PasoDeJornada[] = [...visuales, ...e2eTicket, ...e2e, ...cierres];
  if (journey.closedAt !== undefined) {
    if (pasos.length === 0) {
      pasos.push({
        tipo: "cerrada",
        feature: null,
        tickets: [],
        texto: `La jornada ${journey.journeyId} se cerró el ${journey.closedAt}: no queda nada que pedir.`,
      });
    }
  } else if (pasos.length === 0 && olaAgotada(ola)) {
    pasos.push({
      tipo: "reporte",
      feature: null,
      tickets: [],
      texto:
        `La ola está agotada: \`valmen journey report --id ${journey.journeyId}\` arma el reporte para ` +
        "entregarlo al PO con la ratificación en lote, y " +
        `\`valmen journey handoff --id ${journey.journeyId}\` cierra la jornada.`,
    });
  }

  return Object.freeze({ pasos: Object.freeze(pasos), avisos: Object.freeze(avisos) });
}

/** La descripción sin diferencias de mayúsculas ni de espacios, para compararla entre tickets. */
function normalizar(descripcion: string): string {
  return descripcion.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Hasta tres rutas y «N más». */
function nombrarRutas(rutas: readonly string[]): string {
  const vistas = rutas.slice(0, 3).join(", ");
  return rutas.length > 3 ? `${vistas} y ${rutas.length - 3} más` : vistas;
}

/** Sin listos, sin ticket en curso y sin espera por ventana: no queda nada que despachar. */
function olaAgotada(ola: OlaDeJornada): boolean {
  return (
    ola.listos.length === 0 &&
    ola.enCurso.length === 0 &&
    !ola.enEspera.some((espera) => espera.motivo === "ventana")
  );
}

/** `true` si el `## Evidencia` del ticket trae una entrada `x-e2e`; un ticket ilegible deja un aviso. */
function tieneEvidenciaE2E(
  project: AuthorizedProject,
  ticketId: string,
  avisos: string[],
): boolean {
  try {
    const doc = parseTicket(readFileSync(ticketPathFor(project.paths, ticketId), "utf8"));
    return (doc.blocks.Evidencia ?? []).some((e) => e["kind"] === KIND_E2E);
  } catch (caught) {
    avisos.push(
      `No se pudo leer la evidencia de ${ticketId} (${
        caught instanceof Error ? caught.message : String(caught)
      }): se cuenta como sin E2E.`,
    );
    return false;
  }
}

/** La sección «Siguiente paso de la jornada» en texto, en orden estable. */
export function renderSiguientePasoDeJornada(resultado: SiguientePasoDeJornada): string {
  const lineas = ["Siguiente paso de la jornada:"];
  const ordenados = [...resultado.pasos].sort(
    (a, b) => ORDEN.indexOf(a.tipo) - ORDEN.indexOf(b.tipo),
  );
  if (ordenados.length === 0) lineas.push("- Ninguno: sigue la ola.");
  ordenados.forEach((paso, i) => lineas.push(`${i + 1}. ${paso.texto}`));
  for (const aviso of resultado.avisos) lineas.push(`Aviso: ${aviso}`);
  return `${lineas.join("\n")}\n`;
}
