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

/**
 * La verificación de pantalla que un ticket de pantalla debe traer antes de entregarse
 * (R-CTX-005): `null` si no aplica (sin `e2e-visual-paths` o sin rutas de interfaz) o si ya está;
 * si no, las rutas y el motivo. Vigente es la última `x-e2e-visual` con las tres capturas y anexada
 * después del último punto agregado.
 */
export function verificacionDePantallaPendiente(
  root: string,
  doc: ParsedTicket,
): { rutas: string[]; motivo: string } | null {
  const patrones = patronesDeE2EVisual(root);
  if (patrones.length === 0) return null;
  const rutas = rutasDeInterfaz(doc, patrones);
  if (rutas.length === 0) return null;
  const listado = rutas.map((r) => `\`${r}\``).join(", ");
  const evidencia = evidenciaVisual(doc);
  if (evidencia === null) {
    return {
      rutas,
      motivo:
        `El ticket toca la interfaz (${listado}) y falta la verificación de pantalla de un ` +
        "subagente `agent-verification`: evidencia `x-e2e-visual` con capturas en tema claro, " +
        "tema oscuro y 390 px.",
    };
  }
  if (evidencia.faltan.length > 0) {
    return {
      rutas,
      motivo:
        `La última evidencia \`${KIND_E2E_VISUAL}\` no cita ${evidencia.faltan.join(", ")}: ` +
        `repite las capturas de ${listado} en tema claro, tema oscuro y 390 px.`,
    };
  }
  const eventos = (doc.blocks.Eventos ?? []) as readonly { action?: unknown; details?: unknown }[];
  const evidencias = (doc.blocks.Evidencia ?? []).filter((e) => e["kind"] === KIND_E2E_VISUAL);
  const idUltima = String(evidencias[evidencias.length - 1]?.["id"] ?? "");
  let posEvidencia = -1;
  let posPunto = -1;
  let punto = "";
  eventos.forEach((evento, i) => {
    const detalle = String(evento.details ?? "");
    if (evento.action === "evidence-added" && detalle.includes(idUltima)) posEvidencia = i;
    if (evento.action === "point-added") {
      posPunto = i;
      punto = /POINT-\d{3}/.exec(detalle)?.[0] ?? "un punto";
    }
  });
  if (posPunto > posEvidencia) {
    return {
      rutas,
      motivo:
        `Se agregó ${punto} después de la última verificación de pantalla: repite las capturas ` +
        `de ${listado} en tema claro, tema oscuro y 390 px y anexa una evidencia \`${KIND_E2E_VISUAL}\` nueva.`,
    };
  }
  return null;
}
