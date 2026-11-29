/**
 * La calibración del plan de tramos con lo que `fases.jsonl` ya midió (R-TRAMO-003).
 *
 * Por tipo de ticket se saca la mediana de duración, tokens de subagentes y USD por línea (y por
 * criterio, de respaldo) de los tickets con fases medidas. Un tipo sin muestras se estima con
 * valores por defecto y se marca sin calibrar. Todo es de solo lectura.
 */
import { type RegistryPaths } from "./discovery.js";

import { leerFases } from "./journey-phases.js";
import { lineasPrevistas } from "./revision-previa.js";
import { readTicket } from "./tickets.js";

/** Lo que se estima cuando el tipo no tiene muestras. */
export const ESTIMACION_POR_DEFECTO = {
  duracionMsPorLinea: 2000,
  tokensSubagentesPorLinea: 1000,
  lineasPorCriterio: 30,
  lineasPorTicket: 400,
} as const;

/** Un ticket con fases medidas: lo que costó y cuánto era. */
export interface MuestraDeCalibracion {
  readonly ticketId: string;
  readonly type: string;
  readonly duracionMs: number;
  readonly lineas: number | null;
  readonly criterios: number;
  /** `input_tokens + output_tokens` de su `## Consumo de IA`; `null` sin entradas con números. */
  readonly tokensSubagentes: number | null;
  /** Suma de `estimated_cost_usd`; `null` si alguna entrada no lo trae o no hay entradas. */
  readonly costeUsd: number | null;
}

/** Una mediana por unidad (línea o criterio). `usd` es `null` sin muestras con USD. */
export interface RazonPorUnidad {
  readonly duracionMs: number;
  readonly tokensSubagentes: number;
  readonly costeUsd: number | null;
}

export interface CalibracionDeTipo {
  readonly muestras: number;
  readonly porLinea: RazonPorUnidad | null;
  readonly porCriterio: RazonPorUnidad | null;
}

export type Calibracion = Readonly<Record<string, CalibracionDeTipo>>;

export interface EstimacionDeTicket {
  readonly duracionMs: number;
  readonly tokensSubagentes: number;
  readonly costeUsd: number | null;
  readonly calibrado: boolean;
}

const mediana = (valores: readonly number[]): number | null => {
  if (valores.length === 0) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 === 1
    ? (orden[medio] as number)
    : ((orden[medio - 1] as number) + (orden[medio] as number)) / 2;
};

const numero = (valor: unknown): number | null =>
  typeof valor === "number" && Number.isFinite(valor) ? valor : null;

/** Los criterios con casilla de «## Criterios de aceptación». */
function contarCriterios(seccion: string): number {
  return seccion.split("\n").filter((l) => /^\s*[-*+]\s+\[[ xX]\]/.test(l)).length;
}

/**
 * Las muestras: tickets con filas `medida` y `duracionMs > 0` (D-003). La duración de un ticket es
 * la suma de sus fases medidas; el ticket se lee del registro y solo cuenta si existe.
 */
export function leerMuestrasDeCalibracion(
  paths: RegistryPaths,
  root: string,
): MuestraDeCalibracion[] {
  const duracion = new Map<string, number>();
  for (const fila of leerFases(root)) {
    if (fila.medicion !== "medida" || !(fila.duracionMs > 0)) continue;
    duracion.set(fila.ticketId, (duracion.get(fila.ticketId) ?? 0) + fila.duracionMs);
  }
  const muestras: MuestraDeCalibracion[] = [];
  for (const [ticketId, duracionMs] of duracion) {
    const ticket = readTicket(paths, ticketId);
    if (ticket === null) continue;
    const lineas = lineasPrevistas(ticket.sections["Plan"] ?? "");
    let tokens: number | null = null;
    let usd: number | null = 0;
    for (const uso of ticket.usage) {
      const entrada = numero(uso["input_tokens"]);
      const salida = numero(uso["output_tokens"]);
      if (entrada !== null && salida !== null) tokens = (tokens ?? 0) + entrada + salida;
      const coste = numero(uso["estimated_cost_usd"]);
      usd = coste === null || usd === null ? null : usd + coste;
    }
    muestras.push({
      ticketId,
      type: ticket.type,
      duracionMs,
      lineas: lineas === null || Number.isNaN(lineas) || lineas <= 0 ? null : lineas,
      criterios: contarCriterios(ticket.sections["Criterios de aceptación"] ?? ""),
      tokensSubagentes: tokens,
      costeUsd: ticket.usage.length === 0 ? null : usd,
    });
  }
  return muestras;
}

function razon(
  muestras: readonly MuestraDeCalibracion[],
  unidades: (m: MuestraDeCalibracion) => number | null,
  lineasPorUnidad: number,
): RazonPorUnidad | null {
  const con = muestras.flatMap((m) => {
    const u = unidades(m);
    return u === null || u <= 0 ? [] : [{ m, u }];
  });
  const duracion = mediana(con.map(({ m, u }) => m.duracionMs / u));
  if (duracion === null) return null;
  const tokens = mediana(
    con.flatMap(({ m, u }) =>
      m.tokensSubagentes === null ? [] : [m.tokensSubagentes / u],
    ),
  );
  const usd = mediana(
    con.flatMap(({ m, u }) => (m.costeUsd === null ? [] : [m.costeUsd / u])),
  );
  return {
    duracionMs: duracion,
    tokensSubagentes:
      tokens ?? ESTIMACION_POR_DEFECTO.tokensSubagentesPorLinea * lineasPorUnidad,
    costeUsd: usd,
  };
}

const porLinea = (m: MuestraDeCalibracion): number | null => m.lineas;
const porCriterio = (m: MuestraDeCalibracion): number | null => m.criterios;

/** La mediana por tipo, por línea y por criterio de respaldo (D-002). Pura. */
export function calibrarPorTipo(muestras: readonly MuestraDeCalibracion[]): Calibracion {
  const tipos = [...new Set(muestras.map((m) => m.type))];
  const salida: Record<string, CalibracionDeTipo> = {};
  for (const type of tipos) {
    const suyas = muestras.filter((m) => m.type === type);
    salida[type] = {
      muestras: suyas.length,
      porLinea: razon(suyas, porLinea, 1),
      porCriterio: razon(suyas, porCriterio, ESTIMACION_POR_DEFECTO.lineasPorCriterio),
    };
  }
  return salida;
}

/** Estima un ticket: líneas, si no criterios, si no el tamaño por defecto; sin muestras, por defecto. */
export function estimacionDeTicket(
  calibracion: Calibracion,
  ticket: {
    readonly type: string;
    readonly estimatedLines?: number | undefined;
    readonly estimatedCriteria?: number | undefined;
  },
): EstimacionDeTicket {
  const d = ESTIMACION_POR_DEFECTO;
  const cal = calibracion[ticket.type];
  const lineas = ticket.estimatedLines;
  const criterios = ticket.estimatedCriteria;
  if (cal !== undefined) {
    if (lineas !== undefined && lineas > 0 && cal.porLinea !== null)
      return {
        duracionMs: cal.porLinea.duracionMs * lineas,
        tokensSubagentes: cal.porLinea.tokensSubagentes * lineas,
        costeUsd: cal.porLinea.costeUsd === null ? null : cal.porLinea.costeUsd * lineas,
        calibrado: true,
      };
    if (criterios !== undefined && criterios > 0 && cal.porCriterio !== null)
      return {
        duracionMs: cal.porCriterio.duracionMs * criterios,
        tokensSubagentes: cal.porCriterio.tokensSubagentes * criterios,
        costeUsd:
          cal.porCriterio.costeUsd === null ? null : cal.porCriterio.costeUsd * criterios,
        calibrado: true,
      };
    if (lineas === undefined && criterios === undefined && cal.porLinea !== null)
      return {
        duracionMs: cal.porLinea.duracionMs * d.lineasPorTicket,
        tokensSubagentes: cal.porLinea.tokensSubagentes * d.lineasPorTicket,
        costeUsd:
          cal.porLinea.costeUsd === null ? null : cal.porLinea.costeUsd * d.lineasPorTicket,
        calibrado: true,
      };
  }
  const tamaño =
    lineas !== undefined && lineas > 0
      ? lineas
      : criterios !== undefined && criterios > 0
        ? criterios * d.lineasPorCriterio
        : d.lineasPorTicket;
  return {
    duracionMs: d.duracionMsPorLinea * tamaño,
    tokensSubagentes: d.tokensSubagentesPorLinea * tamaño,
    costeUsd: null,
    calibrado: false,
  };
}
