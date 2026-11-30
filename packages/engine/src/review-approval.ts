/**
 * La lectura del registro que arma la entrada de la regla de aprobación de un REVIEW
 * (FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129).
 *
 * `decidirAprobacionDeReview` (en `@valmen/gate`) es pura y no sabe de archivos; esta función
 * la alimenta con lo que dicen el ticket, sus recibos y las autorizaciones **en el instante de
 * decidir**: la política se lee cada vez, sin caché, así que revocarla surte efecto sin reiniciar
 * nada. Reutiliza las comprobaciones de `elegibilidadDeAprobacion` —SECURITY, despliegue— en vez
 * de copiarlas, para que lo que dice la elegibilidad y lo que dice esta regla no diverjan.
 *
 * No escribe nada: ni el ticket ni los recibos ni el registro de autorizaciones.
 */
import { EXIT_SCHEMA, declaredImpactIds, fail, parseTicket } from "@valmen/core";
import {
  type DecisionDeAprobacionDeReview,
  type EntradaDeAprobacionDeReview,
  type GateReceipt,
  type EstadoDelRevisor,
  PISO_DE_APROBACION_DE_REVIEW,
  type PoliticaParaReview,
  decidirAprobacionDeReview,
} from "@valmen/gate";

import {
  autorizacionDeAprobacionQueCubre,
  politicaPorDefectoVigente,
} from "./approval-authorization.js";
import { proposicionesEnDuda } from "./approval-register.js";
import { elegibilidadDeAprobacion } from "./approval-eligibility.js";
import { type RegistryPaths, findTicket } from "./discovery.js";
import { currentReceipts, readReceipts } from "./receipts.js";
import type { ReciboConRevisor } from "./reviewer.js";

/** Un supuesto del ticket que sigue sin respuesta. */
export interface SupuestoPendiente {
  readonly id: string;
  readonly pregunta: string;
}

/**
 * La marca de resolución como tal: «Resuelto», «Decidido» o «Respuesta del PO» (con `**`, una
 * fecha entre paréntesis o «por el PO» de por medio) seguida de `:`, `—`, `–`, `-` o del cierre
 * del negrita. Nombrar la palabra en una frase («Pendiente de respuesta del PO.», «Aún no
 * decidido por el PO.») no la resuelve: sin separador no hay marca, y un «no», «sin» o
 * «pendiente de» justo antes la anula.
 */
const RESUELTO_RE =
  /(?<!\b(?:no|sin|pendiente de|falta)\s+)\b(?:resuelt[oa]|decidid[oa](?:\s+por\s+el\s+po)?|respuesta\s+del\s+po)\b(?:\*\*|\s*\([^)]*\))?\s*(?:[:—–-]|\*\*|$)/i;
const SIN_ELEMENTOS_RE = /^(ninguno|ninguna|sin decisiones pendientes)\.?$/i;
const VINETA_RE = /^\s*(?:[-*+]|\d+[.)])\s+/;
const ID_RE = /^([A-Z]{1,3}-\d+)\s*[:.)-]\s*/;

/**
 * Los supuestos pendientes de un ticket (D-001).
 *
 * Un elemento está resuelto solo si lleva la marca «Decidido», «Respuesta del PO», «decidido por
 * el PO» o «Resuelto» como tal (ver `RESUELTO_RE`); una negación o un «pendiente de…» sigue pendiente. Una sección vacía, un comentario, «Ninguno» o «Sin decisiones pendientes» no son
 * elementos. Todo lo demás es pendiente: ante la duda, frena.
 */
export function supuestosPendientes(ticketText: string): SupuestoPendiente[] {
  const inicio = /^### Supuestos y decisiones pendientes[ \t]*$/m.exec(ticketText);
  if (inicio === null) return [];
  const resto = ticketText.slice(inicio.index + inicio[0].length);
  const fin = /^#{1,3} /m.exec(resto);
  const cuerpo = (fin === null ? resto : resto.slice(0, fin.index)).replace(/<!--[\s\S]*?-->/g, "");

  // Un elemento es una viñeta con sus líneas de continuación; un párrafo suelto también lo es.
  const elementos: string[] = [];
  for (const linea of cuerpo.split("\n")) {
    if (linea.trim() === "") continue;
    if (VINETA_RE.test(linea) || elementos.length === 0 || !/^\s/.test(linea)) {
      elementos.push(linea.replace(VINETA_RE, "").trim());
    } else {
      elementos[elementos.length - 1] += ` ${linea.trim()}`;
    }
  }

  const pendientes: SupuestoPendiente[] = [];
  elementos.forEach((texto, indice) => {
    if (SIN_ELEMENTOS_RE.test(texto) || RESUELTO_RE.test(texto)) return;
    const conId = ID_RE.exec(texto);
    pendientes.push({
      id: conId?.[1] ?? `S-${indice + 1}`,
      pregunta: conId === null ? texto : texto.slice(conId[0].length),
    });
  });
  return pendientes;
}

/**
 * Lee el registro y decide quién aprueba el REVIEW de la compuerta `etapa` del ticket.
 * Solo lectura: devuelve la decisión y no la registra.
 */
export function leerDecisionDeAprobacionDeReview(
  paths: RegistryPaths,
  ticketId: string,
  etapa: string,
  ahora: Date = new Date(),
): DecisionDeAprobacionDeReview {
  const ubicado = findTicket(paths, ticketId);
  if (ubicado === undefined) fail(`No existe el ticket ${ticketId}.`, EXIT_SCHEMA);
  const ticket = parseTicket(ubicado.text);
  const { type: tipo, module: modulo, risk_level: riesgo } = ticket.fields;
  const impactos = declaredImpactIds(ticket);

  // El despliegue se lee de la elegibilidad: una sola definición de «declara despliegue».
  const elegibilidad = elegibilidadDeAprobacion({ paths, ticketId, etapa, ahora });
  const declaraDespliegue =
    elegibilidad.reglas.find((r) => r.regla === "despliegue")?.cumple === false;

  // La política se lee en este instante: sea cual sea su versión y esté o no revocada.
  const cubre = autorizacionDeAprobacionQueCubre(
    paths.root,
    { type: tipo, module: modulo, riskLevel: riesgo, impacts: impactos, stage: etapa },
    ahora,
  );
  const politica: PoliticaParaReview =
    cubre !== null
      ? "vigente"
      : politicaPorDefectoVigente(paths.root, ahora)?.estado === "revocada"
        ? "revocada"
        : "no-cubre";

  // `currentReceipts` devuelve del más nuevo al más viejo, con la decisión humana ya colapsada.
  const recibos = currentReceipts(readReceipts(paths, ticketId)).filter((r) => r.gate === etapa);
  const ultimo = recibos[0];
  const previo = recibos[1];
  const decisionHumana = ultimo?.humanDecision ?? null;
  const decisionRevisor = (ultimo as ReciboConRevisor | undefined)?.reviewerDecision?.decision;
  const revisor: EstadoDelRevisor =
    decisionRevisor === "approve" ? "aprobo" : decisionRevisor === "reject" ? "rechazo" : "sin-revisar";

  const entrada: EntradaDeAprobacionDeReview = {
    proposiciones: (ultimo?.propositions ?? []).map((p) => ({
      id: p.id,
      value: p.value,
      verdict: p.verdict,
    })),
    outcome: ultimo === undefined ? null : decisionHumana?.decision === "approve" ? "approve" : ultimo.outcome,
    stateHash: ultimo?.stateHash ?? null,
    anterior: previo === undefined ? null : { outcome: previo.outcome, stateHash: previo.stateHash },
    tipo,
    riesgo,
    impactos,
    declaraDespliegue,
    politica,
    rechazoHumano: decisionHumana?.decision === "reject",
    supuestos: supuestosPendientes(ubicado.text),
    revisor,
  };
  return decidirAprobacionDeReview(entrada);
}

/**
 * El motivo, en español, con que la política aprobó un REVIEW: lo que queda en el recibo y en
 * `### Aprobaciones del agente` para que la persona que ratifica lo lea sin abrir el recibo.
 * Pura: nombra las proposiciones en banda con su puntaje (coma decimal) y lo que la regla comprobó.
 */
export function motivoDeAprobacionDeReview(
  recibo: GateReceipt,
  decision: DecisionDeAprobacionDeReview,
  politicaId: string,
): string {
  const coma = (valor: number): string => String(Math.round(valor * 100) / 100).replace(".", ",");
  const enBanda = proposicionesEnDuda(recibo);
  const lista =
    enBanda.length === 0
      ? "ninguna proposición quedó en la banda de revisión"
      : `proposiciones en la banda de revisión: ${enBanda.map((p) => `${p.id} (${coma(p.valor)})`).join(", ")}`;
  return (
    `REVIEW aprobado por la política ${politicaId}: ${lista}; ninguna con veredicto bajo ` +
    `${coma(PISO_DE_APROBACION_DE_REVIEW)}, sin supuestos pendientes ni REVIEW repetido` +
    (decision.motivos.length > 0 ? ` (${decision.motivos.join("; ")})` : "")
  );
}
