/**
 * El siguiente paso de la jornada: lo que el motor pide después de la ola.
 *
 * `calcularOlaDeJornada` clasifica los tickets y se detiene cuando están entregados. Este módulo
 * sigue desde ahí y une la jornada con sus features (R-COR-004, R-COR-005): pide el E2E de la
 * feature antes de cerrar sus tickets, pide cerrar la feature cuando todo su grafo está cerrado y,
 * con la ola agotada, pide armar y entregar el reporte. Es una consulta de solo lectura: nombra
 * los comandos, no los corre, no anexa evidencia y no mueve tickets ni features.
 */
import { readFileSync } from "node:fs";

import { parseTicket } from "@valmen/core";

import { ticketPathFor } from "./create.js";
import { blockersToComplete, featureTicketStatuses } from "./feature-verify.js";
import { readFeature } from "./features.js";
import { KIND_E2E } from "./journey-report.js";
import { type OlaDeJornada } from "./journey-wave.js";
import { type Journey } from "./journeys.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { procedenciaDeTicket } from "./provenance.js";

export type TipoDePasoDeJornada = "e2e" | "cerrar-feature" | "reporte" | "cerrada";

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

  const pasos: PasoDeJornada[] = [...e2e, ...cierres];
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
