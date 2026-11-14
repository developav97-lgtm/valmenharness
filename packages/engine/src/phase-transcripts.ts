/**
 * La transcripción de cada subagente de fase, para que el cierre lea su consumo (R-MED-002).
 *
 * Un subagente no puede escribir sus propios números: no ve su transcripción mientras corre.
 * El orquestador, que recibe el `agentId` al terminar, deja aquí la referencia
 * `<madre>/agent-<id>` por fase, y el cierre convierte cada una en una entrada de
 * `## Consumo de IA` con los números que `add-ai-usage` ya sabe leer. La fila solo guarda la
 * referencia: la ruta absoluta es de una máquina y no se versiona.
 *
 * Comparte `fases.jsonl` con las filas `journey-phase` y `journey-phase-start`, pero es otra
 * clase: `leerFases` no la ve.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

import { fail, parseTicket } from "@valmen/core";

import { addAiUsage } from "./append.js";
import { type RegistryPaths } from "./discovery.js";
import { fasesPath } from "./journey-phases.js";
import { ticketPathFor } from "./create.js";
import { resolveSubagentTranscript } from "./transcript-usage.js";

export const FASES_CON_TRANSCRIPCION = ["analysis", "plan", "implementation"] as const;
export type FaseConTranscripcion = (typeof FASES_CON_TRANSCRIPCION)[number];

export interface TranscripcionDeFase {
  readonly kind: "journey-phase-transcript";
  readonly version: 1;
  readonly ticketId: string;
  readonly fase: FaseConTranscripcion;
  /** `<madre>/agent-<id>`: nunca la ruta absoluta. */
  readonly subagente: string;
  readonly registradoEn: string;
}

/** Valida la transcripción del subagente y anexa su referencia al registro de fases. */
export function registrarTranscripcionDeFase(
  root: string,
  opciones: {
    readonly ticketId: string;
    readonly fase: string;
    readonly subagentId?: string | undefined;
    readonly transcript?: string | undefined;
    readonly home?: string | undefined;
    readonly now?: (() => Date) | undefined;
  },
): TranscripcionDeFase {
  if (!(FASES_CON_TRANSCRIPCION as readonly string[]).includes(opciones.fase)) {
    fail(`Fase desconocida «${opciones.fase}»: usa ${FASES_CON_TRANSCRIPCION.join("|")}.`);
  }
  const subagente = resolveSubagentTranscript({
    transcript: opciones.transcript,
    subagentId: opciones.subagentId,
    home: opciones.home,
  });
  const fila: TranscripcionDeFase = {
    kind: "journey-phase-transcript",
    version: 1,
    ticketId: opciones.ticketId,
    fase: opciones.fase as FaseConTranscripcion,
    subagente: subagente.reference,
    registradoEn: (opciones.now?.() ?? new Date()).toISOString(),
  };
  const ruta = fasesPath(root);
  mkdirSync(dirname(ruta), { recursive: true });
  appendFileSync(ruta, `${JSON.stringify(fila)}\n`, "utf8");
  return fila;
}

/** Las referencias de subagente del ticket, sin repetir y en el orden en que se registraron. */
export function transcripcionesDeFase(root: string, ticketId: string): string[] {
  const ruta = fasesPath(root);
  if (!existsSync(ruta)) return [];
  const vistas = new Set<string>();
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    if (linea.trim() === "") continue;
    try {
      const valor = JSON.parse(linea) as Partial<TranscripcionDeFase>;
      if (
        valor.kind === "journey-phase-transcript" &&
        valor.ticketId === ticketId &&
        typeof valor.subagente === "string"
      ) {
        vistas.add(valor.subagente);
      }
    } catch {
      // Un renglón truncado no borra los hechos anteriores.
    }
  }
  return [...vistas];
}

export interface ConsumoDeFases {
  /** Entradas de `## Consumo de IA` que este guardado anexó. */
  readonly entradas: number;
  /** Subagentes que no se cargaron a este ticket, con el motivo. */
  readonly omitidas: readonly { readonly subagente: string; readonly motivo: string }[];
}

/**
 * Anexa una entrada con números por cada subagente registrado que el ticket aún no tenga.
 *
 * Una transcripción que ya no existe o con números en otro ticket se omite y se dice: no
 * detiene el cierre, que cae al `manual:` de siempre si el ticket queda sin consumo.
 */
export function guardarConsumoDeFases(
  paths: RegistryPaths,
  ticketId: string,
  opciones: {
    readonly home?: string | undefined;
    readonly now?: (() => Date) | undefined;
  } = {},
): ConsumoDeFases {
  const referencias = transcripcionesDeFase(paths.root, ticketId);
  if (referencias.length === 0) return { entradas: 0, omitidas: [] };
  const ya = new Set(
    (
      parseTicket(readFileSync(ticketPathFor(paths, ticketId), "utf8")).blocks[
        "Consumo de IA"
      ] ?? []
    ).map((e) => String(e["session_reference"] ?? "")),
  );
  let entradas = 0;
  const omitidas: { subagente: string; motivo: string }[] = [];
  for (const subagente of referencias) {
    if (ya.has(subagente)) continue;
    try {
      addAiUsage({
        paths,
        ticketId,
        subagentId: subagente.slice(subagente.lastIndexOf("/") + 1),
        confidence: "high",
        home: opciones.home,
        now: opciones.now,
      });
      entradas += 1;
    } catch (caught) {
      omitidas.push({
        subagente,
        motivo: caught instanceof Error ? caught.message : String(caught),
      });
    }
  }
  return { entradas, omitidas };
}

/** El resumen de una línea por omitida, o `null` si no hubo nada que decir. */
export function resumenDeConsumoDeFases(consumo: ConsumoDeFases): string | null {
  if (consumo.entradas === 0 && consumo.omitidas.length === 0) return null;
  const partes = [
    `Consumo de los subagentes de fase: ${consumo.entradas} entrada(s) guardada(s).`,
  ];
  for (const o of consumo.omitidas) partes.push(`Omitido ${o.subagente}: ${o.motivo}`);
  return partes.join("\n");
}
