/**
 * El E2E visual por ticket de pantalla (R-E2V-001, R-E2V-002): qué tickets tocaron la interfaz y
 * qué capturas cita su evidencia `x-e2e-visual`. Todo es de solo lectura: el paso de la jornada
 * lo pide, no anexa nada.
 */
import { type ParsedTicket } from "@valmen/core";

import { configList } from "./discovery.js";
import { rutasDeLaEntrega } from "./tamano-entrega.js";

/** El `kind` de la evidencia con las capturas en claro, oscuro y 390 px de un ticket de pantalla. */
export const KIND_E2E_VISUAL = "x-e2e-visual";

/** Las capturas que pide la evidencia, con la palabra que la descripción debe citar. */
const CAPTURAS: readonly { readonly nombre: string; readonly cita: string }[] = [
  { nombre: "claro", cita: "claro" },
  { nombre: "oscuro", cita: "oscuro" },
  { nombre: "390 px", cita: "390" },
];

/** Los patrones de `e2e-visual-paths` de `.valmen/config.yaml`; vacío si el proyecto no los declara. */
export function patronesDeE2EVisual(root: string): string[] {
  return configList(root, "e2e-visual-paths");
}

/** `true` si `ruta` coincide con el glob: `**` cruza segmentos, `*` no cruza una barra. */
export function coincideConGlob(ruta: string, patron: string): boolean {
  let regex = "";
  for (let i = 0; i < patron.length; i++) {
    const c = patron[i] as string;
    if (c === "*" && patron[i + 1] === "*") {
      if (patron[i + 2] === "/") {
        regex += "(?:.*/)?"; // `**/` también casa con cero segmentos
        i += 2;
      } else {
        regex += ".*";
        i += 1;
      }
    } else if (c === "*") regex += "[^/]*";
    else regex += c.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${regex}$`).test(ruta);
}

/**
 * Las rutas de interfaz de un ticket: las del `delivery-size` más reciente que las trae y, si
 * ninguno las trae, las citadas entre comillas invertidas en el `## Plan` (sin el sufijo `:línea`).
 * Ordenadas y sin repetir.
 */
export function rutasDeInterfaz(doc: ParsedTicket, patrones: readonly string[]): string[] {
  const entrega = rutasDeLaEntrega(
    (doc.blocks.Eventos ?? []) as readonly { action?: unknown; details?: unknown }[],
  );
  let candidatas: string[];
  if (entrega !== null) candidatas = [...entrega];
  else {
    candidatas = [];
    for (const cita of (doc.sections["Plan"] ?? "").matchAll(/`([^`\n]+)`/g))
      candidatas.push((cita[1] as string).replace(/:\d+(?:-\d+)?$/, ""));
  }
  const coinciden = candidatas.filter((ruta) =>
    patrones.some((patron) => coincideConGlob(ruta, patron)),
  );
  return [...new Set(coinciden)].sort();
}

export interface EvidenciaVisual {
  /** La descripción de la última evidencia `x-e2e-visual`. */
  readonly descripcion: string;
  /** Las capturas que la descripción no cita: «claro», «oscuro», «390 px». */
  readonly faltan: readonly string[];
}

/** La última evidencia `x-e2e-visual` del ticket y lo que le falta; `null` si no tiene ninguna. */
export function evidenciaVisual(doc: ParsedTicket): EvidenciaVisual | null {
  const entradas = (doc.blocks.Evidencia ?? []).filter(
    (e) => e["kind"] === KIND_E2E_VISUAL,
  );
  const ultima = entradas[entradas.length - 1];
  if (ultima === undefined) return null;
  const descripcion = String(ultima["description"] ?? "");
  const minusculas = descripcion.toLowerCase();
  return {
    descripcion,
    faltan: CAPTURAS.filter((c) => !minusculas.includes(c.cita)).map((c) => c.nombre),
  };
}
