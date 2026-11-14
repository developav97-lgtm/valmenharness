/**
 * El guion único de pruebas del PO por sprint y el registro de sus resultados en lote.
 *
 * `armarGuionDePruebas` junta los contratos de `## Pruebas` de los tickets que esperan al PO,
 * agrupa los pasos por módulo y no repite un paso que varios tickets comparten. Es de solo
 * lectura. `registrarResultadosEnLote` anota lo que el PO declaró, ticket por ticket, con las
 * mismas funciones que el camino por ticket; es una acción de una persona, no de una sesión
 * desatendida.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  EXIT_SCHEMA,
  TicketError,
  decompositionTickets,
  parseTicket,
  previewTicketsYaml,
} from "@valmen/core";

import { addPoint, anotarResultadoDelResponsable, type ResultadoDelResponsable } from "./append.js";
import { delegatedTickets, resolveDelegation } from "./delegation.js";
import { type RegistryPaths, findTicket } from "./discovery.js";
import { leerContrato } from "./journey-handoff.js";
import { assertSesionAtendida } from "./plan-approval.js";
import { scanSecrets } from "./secrets.js";
import { transition } from "./transition.js";

export interface PasoDelGuion {
  readonly texto: string;
  readonly tipo: "probar" | "manual";
  /** Los tickets cuyo contrato trae este paso, en el orden en que se leyeron. */
  readonly tickets: readonly string[];
}

export interface ModuloDelGuion {
  readonly modulo: string;
  readonly directorios: readonly string[];
  readonly pasos: readonly PasoDelGuion[];
}

export interface TicketOmitidoDelGuion {
  readonly ticketId: string;
  /** Los tipos de hallazgo; nunca el valor. */
  readonly tipos: readonly string[];
}

export interface GuionDePruebas {
  readonly modulos: readonly ModuloDelGuion[];
  readonly omitidos: readonly TicketOmitidoDelGuion[];
  /** Los tickets que entraron al guion (en awaiting_user_tests y sin secreto). */
  readonly tickets: readonly string[];
}

const normalizar = (texto: string): string => texto.replace(/\s+/g, " ").trim().toLowerCase();

/** Los tickets de un sprint del grafo de la feature, en el orden del grafo. */
export function ticketsDelSprint(root: string, slug: string, sprintId: string): string[] {
  const ruta = join(root, ".valmen", "features", slug, "tickets.yaml");
  if (!existsSync(ruta)) {
    throw new TicketError(`La feature ${slug} no tiene tickets.yaml.`, EXIT_SCHEMA);
  }
  const vista = previewTicketsYaml(readFileSync(ruta, "utf8"), []);
  if (vista === null) {
    throw new TicketError(`El grafo de la feature ${slug} no se puede leer.`, EXIT_SCHEMA);
  }
  if (!vista.document.decomposition.sprints.some((s) => s.id === sprintId)) {
    throw new TicketError(`La feature ${slug} no tiene el sprint ${sprintId}.`, EXIT_SCHEMA);
  }
  return decompositionTickets(vista.document.decomposition)
    .filter((t) => t.sprint === sprintId)
    .map((t) => t.id);
}

/** Los tickets del alcance de una delegación; falla si la delegación no existe. */
export function ticketsDeLaDelegacion(paths: RegistryPaths, delegacionId: string): string[] {
  const delegacion = resolveDelegation(paths.root, delegacionId);
  return delegatedTickets(paths, delegacion).map((t) => t.id);
}

/** Arma el guion de los tickets dados que están en `awaiting_user_tests`. No escribe nada. */
export function armarGuionDePruebas(request: {
  readonly paths: RegistryPaths;
  readonly ticketIds: readonly string[];
}): GuionDePruebas {
  interface Acumulado {
    modulo: string;
    directorios: string[];
    pasos: Map<string, { texto: string; tipo: "probar" | "manual"; tickets: string[] }>;
  }
  const porModulo = new Map<string, Acumulado>();
  const omitidos: TicketOmitidoDelGuion[] = [];
  const incluidos: string[] = [];

  for (const id of request.ticketIds) {
    const ubicado = findTicket(request.paths, id);
    if (ubicado === undefined) continue;
    let leido: ReturnType<typeof parseTicket>;
    try {
      leido = parseTicket(ubicado.text);
    } catch {
      continue;
    }
    if (leido.fields.workflow_status !== "awaiting_user_tests") continue;

    const seccion = leido.sections["Pruebas"] ?? "";
    const hallazgos = scanSecrets(seccion);
    if (hallazgos.length > 0) {
      omitidos.push({ ticketId: id, tipos: [...new Set(hallazgos.map((h) => h.kind))] });
      continue;
    }
    incluidos.push(id);
    const modulo = String(leido.fields.module ?? "SIN MÓDULO");
    const grupo: Acumulado = porModulo.get(modulo) ?? { modulo, directorios: [], pasos: new Map() };
    porModulo.set(modulo, grupo);
    const contrato = leerContrato(seccion);
    if (contrato.directorio !== null && !grupo.directorios.includes(contrato.directorio)) {
      grupo.directorios.push(contrato.directorio);
    }
    const pasos = [
      ...contrato.probar.map((texto) => ({ texto, tipo: "probar" as const })),
      ...contrato.manuales.map((texto) => ({ texto, tipo: "manual" as const })),
    ];
    for (const paso of pasos) {
      const clave = `${paso.tipo}:${normalizar(paso.texto)}`;
      const previo = grupo.pasos.get(clave);
      if (previo === undefined) grupo.pasos.set(clave, { ...paso, tickets: [id] });
      else if (!previo.tickets.includes(id)) previo.tickets.push(id);
    }
  }

  return {
    modulos: [...porModulo.values()].map((g) => ({
      modulo: g.modulo,
      directorios: g.directorios,
      pasos: [...g.pasos.values()],
    })),
    omitidos,
    tickets: incluidos,
  };
}

/** El guion como texto para la persona. */
export function renderGuionDePruebas(guion: GuionDePruebas): string {
  if (guion.tickets.length === 0 && guion.omitidos.length === 0) {
    return "No hay nada que probar: ningún ticket está en awaiting_user_tests.";
  }
  const lineas = [`Guion de pruebas del PO: ${guion.tickets.length} ticket(s) esperan tus pruebas.`];
  for (const m of guion.modulos) {
    lineas.push("", `## ${m.modulo}`);
    for (const d of m.directorios) lineas.push(`Directorio: ${d}`);
    m.pasos.forEach((p, i) => {
      lineas.push(`${i + 1}. [${p.tipo}] ${p.texto} (${p.tickets.join(", ")})`);
    });
  }
  if (guion.omitidos.length > 0) {
    lineas.push("");
    for (const o of guion.omitidos) {
      lineas.push(`${o.ticketId}: contrato omitido: se encontró ${o.tipos.join(", ")}; léelo en el ticket`);
    }
  }
  return lineas.join("\n");
}

export interface EntradaDeLote {
  readonly id: string;
  readonly resultado: ResultadoDelResponsable;
  readonly frase: string;
}

export interface ResultadoDeLote {
  readonly id: string;
  readonly estado: "registrado" | "rechazado";
  readonly motivo?: string;
}

const RESULTADOS = ["pasaron", "fallo", "omitir"];

function validarLote(entradas: readonly unknown[]): EntradaDeLote[] {
  if (!Array.isArray(entradas) || entradas.length === 0) {
    throw new TicketError("El lote no trae ninguna entrada.", EXIT_SCHEMA);
  }
  const vistas = new Set<string>();
  return entradas.map((bruta, i) => {
    const e = (bruta ?? {}) as Record<string, unknown>;
    const id = typeof e["id"] === "string" ? e["id"].trim() : "";
    if (id === "") throw new TicketError(`La entrada ${i + 1} no trae id.`, EXIT_SCHEMA);
    if (vistas.has(id)) throw new TicketError(`El ticket ${id} aparece dos veces en el lote.`, EXIT_SCHEMA);
    vistas.add(id);
    if (typeof e["resultado"] !== "string" || !RESULTADOS.includes(e["resultado"])) {
      throw new TicketError(`${id}: el resultado debe ser pasaron, fallo u omitir.`, EXIT_SCHEMA);
    }
    const frase = typeof e["frase"] === "string" ? e["frase"].trim() : "";
    if (frase === "") {
      throw new TicketError(`${id}: falta la frase literal del PO.`, EXIT_SCHEMA);
    }
    return { id, resultado: e["resultado"] as ResultadoDelResponsable, frase };
  });
}

/**
 * Registra los resultados que el PO declaró para varios tickets. Valida todo el lote y la sesión
 * antes de escribir; después cada ticket va por separado y un rechazo no deshace los ya anotados.
 */
export function registrarResultadosEnLote(request: {
  readonly paths: RegistryPaths;
  readonly actor: string;
  readonly entradas: readonly unknown[];
  readonly env?: Readonly<Record<string, string | undefined>> | undefined;
}): ResultadoDeLote[] {
  const actor = request.actor.replace(/\s+/g, " ").trim();
  if (actor === "") {
    throw new TicketError("El lote necesita el nombre de quien probó (--actor).", EXIT_SCHEMA);
  }
  const entradas = validarLote(request.entradas);
  assertSesionAtendida("registrar el resultado de las pruebas del PO en lote", request.env);

  return entradas.map((entrada): ResultadoDeLote => {
    try {
      anotarResultadoDelResponsable({
        paths: request.paths,
        ticketId: entrada.id,
        resultado: entrada.resultado,
        actor,
        frase: entrada.frase,
      });
      if (entrada.resultado === "fallo") {
        addPoint({
          paths: request.paths,
          ticketId: entrada.id,
          title: "Falló una prueba del PO",
          severity: "normal",
          actual: entrada.frase,
          expected: "La prueba del guion pasa.",
        });
      }
      try {
        transition({ paths: request.paths, ticketId: entrada.id, entity: "ticket", to: "in_qa" });
      } catch (caught) {
        // La línea ya anotada queda: es el resultado que dio la persona.
        const motivo = caught instanceof Error ? caught.message : String(caught);
        return { id: entrada.id, estado: "rechazado", motivo: `Resultado anotado, pero no pasó a in_qa: ${motivo}` };
      }
      return { id: entrada.id, estado: "registrado" };
    } catch (caught) {
      const motivo = caught instanceof Error ? caught.message : String(caught);
      return { id: entrada.id, estado: "rechazado", motivo };
    }
  });
}
