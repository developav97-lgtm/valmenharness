/**
 * Enmendar el plan de un ticket en `in_progress` (FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101).
 *
 * Un hallazgo durante la implementación puede obligar a cambiar el plan ya aprobado. Antes se
 * editaba `## Plan` a mano: el hash del plan cambiaba, la aprobación dejaba de valer y nada lo
 * decía. Aquí la enmienda es un hecho registrado: un bloque `### Enmienda E-00N` anexado al
 * final del plan, sin tocar lo anterior, y un evento `plan-amended` con el motivo y los hashes
 * del plan antes y después. Lo que sigue —la compuerta `plan` y la aprobación— lo calculan el
 * resto del motor a partir de `enmiendaPendiente`.
 */
import {
  EXIT_INVARIANT,
  EXIT_SCHEMA,
  MutationLock,
  type ParsedTicket,
  assertWriteAllowed,
  fail,
  parseTicket,
} from "@valmen/core";

import { type RegistryPaths, fechaLocal, findTicket } from "./discovery.js";
import { finalizeMutation, readAndValidate } from "./mutate.js";
import { aprobacionDePlanVigente, hashDelPlan } from "./plan-approval.js";

/** La acción del evento que registra una enmienda del plan. */
export const PLAN_AMENDED_ACTION = "plan-amended";

export interface EnmendarPlanRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly motivo: string;
  readonly texto: string;
  readonly now?: () => Date;
}

export interface EnmiendaRegistrada {
  readonly id: string;
  readonly fecha: string;
  readonly planHashAnterior: string;
  readonly planHash: string;
}

/** Un encabezado de nivel 1 o 2: rompería la estructura de secciones del ticket. */
const ENCABEZADO_RE = /^ {0,3}#{1,2}(?:\s|$)/;
/** La constancia de la compuerta de plan: la escribe el flujo de aprobación, no una enmienda. */
const CONSTANCIA_DE_COMPUERTA_RE = /^gate de plan y aprobaci[oó]n\s*:/i;
const MARCA_DE_LISTA_RE = /^\s*(?:[-*+]\s+|\d+[.)]\s+)/;

function eventosDeEnmienda(documento: ParsedTicket): readonly Record<string, unknown>[] {
  return (documento.blocks.Eventos ?? []).filter(
    (evento) => evento["action"] === PLAN_AMENDED_ACTION,
  ) as unknown as Record<string, unknown>[];
}

/**
 * ¿Hay una enmienda del plan sin aprobación vigente?
 *
 * Verdadero cuando el ticket tiene al menos un evento `plan-amended` y la aprobación del plan
 * ya no vale (el plan enmendado cambió su hash) o no existe. Solo lee eventos.
 */
export function enmiendaPendiente(documento: ParsedTicket): boolean {
  return (
    eventosDeEnmienda(documento).length > 0 &&
    aprobacionDePlanVigente(documento).estado !== "vigente"
  );
}

function validarTexto(texto: string): void {
  for (const linea of texto.split("\n")) {
    if (ENCABEZADO_RE.test(linea)) {
      fail(
        `El texto de la enmienda no puede llevar encabezados \`# \` ni \`## \` (${linea.trim()}): ` +
          "partirían las secciones del ticket. Usa viñetas o `###`.",
        EXIT_SCHEMA,
      );
    }
    if (CONSTANCIA_DE_COMPUERTA_RE.test(linea.replace(MARCA_DE_LISTA_RE, "").trim())) {
      fail(
        "El texto de la enmienda no puede llevar la línea «Gate de plan y aprobación:»: la " +
          "constancia de la aprobación la registra el flujo de aprobación, no una enmienda.",
        EXIT_SCHEMA,
      );
    }
  }
}

/**
 * Inserta el bloque al final del contenido de `## Plan`, antes del comentario HTML que la cierra
 * si lo hay y antes de las líneas en blanco finales de la sección.
 */
function insertarEnPlan(texto: string, bloque: readonly string[]): string {
  const lineas = texto.split("\n");
  const inicio = lineas.findIndex((linea) => linea.trimEnd() === "## Plan");
  if (inicio === -1) fail("El ticket no tiene la sección `## Plan`.", EXIT_SCHEMA);
  let fin = lineas.findIndex((linea, i) => i > inicio && /^## /.test(linea));
  if (fin === -1) fin = lineas.length;

  // Hacia atrás: se salta lo que no es contenido del plan (blancos y comentarios HTML finales).
  let contenidoFin = fin;
  for (;;) {
    while (contenidoFin > inicio + 1 && (lineas[contenidoFin - 1] ?? "").trim() === "") {
      contenidoFin -= 1;
    }
    if (
      contenidoFin > inicio + 1 &&
      (lineas[contenidoFin - 1] ?? "").trimEnd().endsWith("-->")
    ) {
      let apertura = contenidoFin - 1;
      while (apertura > inicio + 1 && !(lineas[apertura] ?? "").includes("<!--"))
        apertura -= 1;
      contenidoFin = apertura;
      continue;
    }
    break;
  }
  return [...lineas.slice(0, contenidoFin), ...bloque, ...lineas.slice(contenidoFin)].join(
    "\n",
  );
}

/**
 * Anexa una enmienda al plan de un ticket en `in_progress` y registra el evento `plan-amended`.
 *
 * Falla **sin escribir** si el ticket no está en `in_progress`, si falta el motivo o el texto, o
 * si el texto trae un encabezado `# `/`## ` o la línea «Gate de plan y aprobación:». Texto y
 * evento se escriben juntos con `finalizeMutation`.
 */
export function enmendarPlan(request: EnmendarPlanRequest): EnmiendaRegistrada {
  assertWriteAllowed("enmendar el plan de un ticket");
  const motivo = request.motivo.replace(/\s+/g, " ").trim();
  const texto = request.texto.replace(/^(?:[ \t]*\n)+/, "").trimEnd();
  if (motivo === "") {
    fail("Enmendar el plan necesita el motivo: falta --reason.", EXIT_SCHEMA);
  }
  if (texto.trim() === "") {
    fail(
      "Enmendar el plan necesita el texto de la enmienda: el texto está vacío.",
      EXIT_SCHEMA,
    );
  }
  validarTexto(texto);

  return MutationLock.run(request.paths.root, () => {
    const located = findTicket(request.paths, request.ticketId);
    if (located === undefined) fail("La ruta canónica solicitada no existe.", EXIT_SCHEMA);
    const documento = readAndValidate(request.paths, located);

    const estado = documento.fields.workflow_status;
    if (estado !== "in_progress") {
      fail(
        `Solo se enmienda el plan de un ticket en \`in_progress\`; ${request.ticketId} está en \`${estado}\`. ` +
          "Antes de aprobar, el plan se corrige en `## Plan`; tras la QA, se pide el cambio con " +
          "`changes_requested`.",
        EXIT_INVARIANT,
      );
    }

    const momento = request.now?.() ?? new Date();
    const fecha = fechaLocal(request.paths.root, momento);
    const id = `E-${String(eventosDeEnmienda(documento).length + 1).padStart(3, "0")}`;
    const planHashAnterior = hashDelPlan(documento);

    const bloque = [
      "",
      `### Enmienda ${id} (${fecha})`,
      "",
      `- Motivo: ${motivo}`,
      "",
      ...texto.split("\n"),
    ];
    const nuevoTexto = insertarEnPlan(documento.text, bloque);
    const planHash = hashDelPlan(parseTicket(nuevoTexto));

    finalizeMutation({
      paths: request.paths,
      located,
      document: documento,
      text: nuevoTexto,
      action: PLAN_AMENDED_ACTION,
      details: JSON.stringify({ id, motivo, fecha, planHashAnterior, planHash }),
      ...(request.now === undefined ? {} : { now: request.now }),
    });
    return { id, fecha, planHashAnterior, planHash };
  });
}
