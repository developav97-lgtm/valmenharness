/**
 * Delegación del PO: el registro y las reglas que no dependen de un modelo.
 *
 * Una persona puede pedir, en un solo mensaje, que una feature completa o una
 * lista de tickets se trabajen uno tras otro: el agente revisa las compuertas y las
 * aprueba él mismo, ejecuta las pruebas de consola o Docker y, si dan lo esperado,
 * aprueba el QA y cierra. Eso es una **delegación**, y este módulo guarda lo que la
 * hace auditable:
 *
 * - **Las palabras del PO, literales**, con la fecha y el alcance. Cada decisión que
 *   el agente toma en su nombre las cita: la aprobación queda atribuida a la
 *   política humana y nunca al modelo.
 * - **El alcance**: una feature o una lista de tickets. Fuera de él, nada.
 * - **Las paradas duras**: un BLOCK, o un ticket con impactos de sincronización,
 *   migración, contenedores o riesgo crítico, siguen siendo del PO aunque la
 *   compuerta diera REVIEW. Una delegación no amplía la autoridad del agente sobre
 *   lo que protege datos y clientes.
 *
 * Se llama «delegación» y no «autónomo» porque `autonomous-run.ts` ya es otra
 * cosa: un ejecutor externo que escribe el código. Esto corre dentro de la sesión
 * del agente, que escribe y decide; el harness lleva la cuenta.
 *
 * El archivo de una delegación solo recibe líneas: `grant` abre y los eventos
 * siguientes cuentan lo que pasó, igual que los recibos de compuertas.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import {
  EXIT_INVARIANT,
  EXIT_SCHEMA,
  assertWriteAllowed,
  fail,
  impactIdsInFields,
  parseTicket,
} from "@valmen/core";

import { ticketPathFor } from "./create.js";
import { dependenciasDelTicket, evaluarDependenciaDelRegistro } from "./dependencias.js";
import { type RegistryPaths, fechaLocal, fechaLocalCompacta } from "./discovery.js";
import { readDecomposition } from "./materialize.js";
import { ramaBaseDelProyecto } from "./rama-base.js";

/** El alcance de una delegación: una feature o una lista de tickets. */
export interface DelegationScope {
  readonly feature: string | null;
  readonly tickets: readonly string[];
}

export interface Delegation {
  readonly id: string;
  readonly at: string;
  readonly actor: string;
  /** Las palabras del PO, tal como las dijo. */
  readonly quote: string;
  readonly scope: DelegationScope;
}

/** Un hecho posterior al `grant`: una decisión, una parada o un cierre. */
export interface DelegationEvent {
  readonly kind: "decision" | "stop" | "close" | "note" | "finish";
  /** El ticket del hecho; en el cierre de la delegación (`finish`), el id de la delegación. */
  readonly ticketId: string;
  readonly at: string;
  readonly detail: string;
  /** Solo en `finish`: los tickets del alcance que estaban cerrados al terminar. */
  readonly closed?: readonly string[];
  /** Solo en `finish`: los que no, con su estado de entonces. */
  readonly remaining?: readonly { id: string; state: string }[];
  /** Solo en `finish`: los tickets cuya reserva de cupo huérfana se liberó al terminar. */
  readonly releasedReservations?: readonly string[];
}

/**
 * La raíz donde viven las delegaciones: la del checkout principal. Desde un worktree enlazado
 * (`--git-common-dir` distinto de `--git-dir`) los eventos de la corrida no pueden caer en una
 * copia que se descarta al quitar el worktree. Fuera de git, o en un checkout normal, es `root`.
 */
export function raizDelRegistroDeDelegaciones(root: string): string {
  try {
    const git = (arg: string): string =>
      execFileSync("git", ["rev-parse", "--path-format=absolute", arg], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    const comun = git("--git-common-dir");
    if (comun === git("--git-dir")) return root;
    return basename(comun) === ".git" ? dirname(comun) : root;
  } catch {
    return root;
  }
}

/** Dónde viven las delegaciones, relativo a la raíz del proyecto (la del checkout principal). */
export function delegationsDir(root: string): string {
  return join(raizDelRegistroDeDelegaciones(root), ".valmen", "delegations");
}

function delegationPath(root: string, id: string): string {
  return join(delegationsDir(root), `${id}.jsonl`);
}

export interface GrantDelegationRequest {
  readonly paths: RegistryPaths;
  readonly feature?: string | undefined;
  readonly tickets?: readonly string[] | undefined;
  readonly quote: string;
  readonly actor?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

/**
 * Registra una delegación.
 *
 * Sin las palabras del PO no hay delegación: un permiso que nadie dijo no se puede
 * citar. El alcance se comprueba contra el registro antes de escribir, porque una
 * delegación sobre una feature que no existe habilitaría a ciegas.
 */
export function grantDelegation(request: GrantDelegationRequest): Delegation {
  assertWriteAllowed("registrar una delegación");
  const { paths } = request;
  const quote = request.quote.trim();
  if (quote === "") {
    fail(
      "Una delegación necesita las palabras del PO (--quote): sin ellas no se puede citar " +
        "quién autorizó qué.",
      EXIT_SCHEMA,
    );
  }
  const feature = request.feature?.trim() ?? "";
  const tickets = (request.tickets ?? []).map((id) => id.trim()).filter((id) => id !== "");
  if ((feature === "") === (tickets.length === 0)) {
    fail(
      "Una delegación lleva --feature <slug> o --tickets A,B, una de las dos.",
      EXIT_SCHEMA,
    );
  }

  if (feature !== "") {
    // Lee el grafo: falla con el motivo si la feature no existe o está a medias.
    readDecomposition(paths, feature);
  } else {
    for (const id of tickets) {
      if (!existsSync(ticketPathFor(paths, id))) {
        fail(`El ticket ${id} no existe en el registro: no se puede delegar.`, EXIT_SCHEMA);
      }
    }
  }

  const compacta = fechaLocalCompacta(paths.root, request.now?.() ?? new Date());
  mkdirSync(delegationsDir(paths.root), { recursive: true });
  const previas = readdirSync(delegationsDir(paths.root)).filter((n) =>
    n.startsWith(`DEL-${compacta}-`),
  ).length;
  const id = `DEL-${compacta}-${String(previas + 1).padStart(3, "0")}`;

  const delegation: Delegation = {
    id,
    at: (request.now?.() ?? new Date()).toISOString(),
    actor: request.actor?.trim() || "PO",
    quote,
    scope: { feature: feature === "" ? null : feature, tickets },
  };
  appendFileSync(
    delegationPath(paths.root, id),
    `${JSON.stringify({ kind: "grant", ...delegation })}\n`,
    "utf8",
  );
  return delegation;
}

/**
 * Las líneas legibles de una delegación, o `null` si no existe. Una línea que no es JSON (un
 * evento partido por un salto de línea sin escapar, visto en SaiOpenCloud el 2026-12-10) se
 * salta: el registro es append-only y no se reescribe, y una línea rota no debe tumbar la corrida.
 */
function lines(root: string, id: string): Record<string, unknown>[] | null {
  const ruta = delegationPath(root, id);
  if (!existsSync(ruta)) return null;
  const legibles: Record<string, unknown>[] = [];
  for (const l of readFileSync(ruta, "utf8").split("\n")) {
    if (l.trim() === "") continue;
    try {
      const valor: unknown = JSON.parse(l);
      if (valor !== null && typeof valor === "object" && !Array.isArray(valor)) {
        legibles.push(valor as Record<string, unknown>);
      }
    } catch {
      // Línea ilegible: se salta.
    }
  }
  return legibles;
}

/** Lee una delegación por su identificador. */
export function readDelegation(root: string, id: string): Delegation | null {
  const todas = lines(root, id);
  const grant = todas?.[0];
  if (grant === undefined || grant["kind"] !== "grant") return null;
  const scope = grant["scope"] as { feature: string | null; tickets: string[] };
  return {
    id: String(grant["id"]),
    at: String(grant["at"]),
    actor: String(grant["actor"]),
    quote: String(grant["quote"]),
    scope: { feature: scope.feature, tickets: scope.tickets },
  };
}

/** La delegación a usar: la pedida o, sin pedir, la más reciente. */
export function resolveDelegation(root: string, id: string | undefined): Delegation {
  if (id !== undefined) {
    const encontrada = readDelegation(root, id);
    if (encontrada === null)
      fail(`No existe la delegación ${id} en .valmen/delegations/.`, EXIT_SCHEMA);
    return encontrada;
  }
  const dir = delegationsDir(root);
  const archivos = existsSync(dir)
    ? readdirSync(dir)
        .filter((n) => n.endsWith(".jsonl"))
        .sort()
    : [];
  const ultimo = archivos[archivos.length - 1];
  if (ultimo === undefined) {
    fail(
      "No hay ninguna delegación. La registra el PO con «valmen delegation grant --feature <slug> " +
        '--quote "<sus palabras>"».',
      EXIT_SCHEMA,
    );
  }
  const encontrada = readDelegation(root, ultimo.replace(/\.jsonl$/, ""));
  if (encontrada === null)
    fail(`La delegación ${ultimo} no se puede leer.`, EXIT_INVARIANT);
  return encontrada;
}

/** Los eventos de una delegación, sin el `grant`. */
export function delegationEvents(root: string, id: string): DelegationEvent[] {
  return (lines(root, id) ?? []).slice(1).map((l) => l as unknown as DelegationEvent);
}

/** Si la delegación existe en `.valmen/delegations/`. */
export function delegationExists(root: string, id: string): boolean {
  return lines(root, id) !== null;
}

/**
 * Cuándo deja de valer una delegación para la autorización de su corrida: un `finish` o un `stop`.
 * `"ilegible"` es una línea corrupta (se trata como vencida); `"inexistente"` si no hay archivo.
 */
export function delegationCierre(
  root: string,
  id: string,
):
  | { readonly estado: "viva" | "inexistente" | "ilegible" }
  | { readonly estado: "terminada"; readonly at: string } {
  const ruta = delegationPath(root, id);
  if (!existsSync(ruta)) return { estado: "inexistente" };
  let eventos: Record<string, unknown>[];
  try {
    eventos = readFileSync(ruta, "utf8")
      .split("\n")
      .filter((l) => l.trim() !== "")
      .map((l) => JSON.parse(l) as Record<string, unknown>);
  } catch {
    return { estado: "ilegible" };
  }
  const fin = eventos.slice(1).find((l) => l["kind"] === "finish" || l["kind"] === "stop");
  return fin === undefined
    ? { estado: "viva" }
    : { estado: "terminada", at: String(fin["at"]) };
}

/**
 * La delegación viva para la regla de REVIEW que cubre al ticket, o `null`. Es la condición para
 * que la regla de aprobación de REVIEW apruebe sin una persona (E-002); si varias lo cubren,
 * la primera por orden de id.
 *
 * Para esta regla la delegación termina con su `finish` (o un registro ilegible), y un `stop` solo
 * cuenta para su propio ticket: la parada de un ticket deja ese ticket a una persona, no a los
 * demás. La autorización de QA de la corrida sigue usando `delegationCierre`, que vence con
 * cualquier `stop` (SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129, POINT-003).
 */
export function delegacionVivaQueCubre(
  paths: RegistryPaths,
  ticketId: string,
): Delegation | null {
  const dir = delegationsDir(paths.root);
  if (!existsSync(dir)) return null;
  for (const archivo of readdirSync(dir)
    .filter((n) => n.endsWith(".jsonl"))
    .sort()) {
    const id = archivo.replace(/\.jsonl$/, "");
    try {
      if (!vivaParaLaReglaDeReview(paths.root, id, ticketId)) continue;
      const d = readDelegation(paths.root, id);
      if (d === null) continue;
      if (delegatedTickets(paths, d).some((t) => t.id === ticketId)) return d;
    } catch {
      continue;
    }
  }
  return null;
}

/** Sin `finish`, legible y sin un `stop` del mismo ticket. */
function vivaParaLaReglaDeReview(root: string, id: string, ticketId: string): boolean {
  const cierre = delegationCierre(root, id);
  if (cierre.estado === "viva") return true;
  if (cierre.estado !== "terminada") return false;
  const eventos = delegationEvents(root, id);
  if (eventos.some((e) => e.kind === "finish")) return false;
  return !eventos.some((e) => e.kind === "stop" && e.ticketId === ticketId);
}

/** Si el ticket está en el alcance de alguna delegación viva para la regla de REVIEW. */
export function ticketEnDelegacionViva(paths: RegistryPaths, ticketId: string): boolean {
  return delegacionVivaQueCubre(paths, ticketId) !== null;
}

/** El evento que terminó la delegación, o `null` si sigue abierta. */
export function delegationFinish(root: string, id: string): DelegationEvent | null {
  const linea = (lines(root, id) ?? []).slice(1).find((l) => l["kind"] === "finish");
  return linea === undefined ? null : (linea as unknown as DelegationEvent);
}

/** Anexa un hecho a la delegación. */
export function appendDelegationEvent(
  root: string,
  id: string,
  event: Omit<DelegationEvent, "at"> & { readonly at?: string },
): void {
  appendFileSync(
    delegationPath(root, id),
    `${JSON.stringify({ ...event, at: event.at ?? new Date().toISOString() })}\n`,
    "utf8",
  );
}

/** Los tickets del alcance, en el orden en que hay que trabajarlos. */
export function delegatedTickets(
  paths: RegistryPaths,
  delegation: Delegation,
): { id: string; dependsOn: readonly string[] }[] {
  if (delegation.scope.feature === null) {
    return delegation.scope.tickets.map((id) => ({ id, dependsOn: [] }));
  }
  return ordenDelGrafo(paths, delegation.scope.feature);
}

/**
 * Termina la delegación: anota cuántos tickets del alcance se cerraron y cuáles quedan.
 *
 * Es el cierre de la corrida entera, no de un ticket. El archivo solo recibe líneas, así que una
 * delegación terminada no se reabre ni se termina dos veces: el segundo intento falla sin escribir.
 */
export function finishDelegation(
  paths: RegistryPaths,
  delegation: Delegation,
  now: Date = new Date(),
  releasedReservations?: readonly string[],
): DelegationEvent {
  assertWriteAllowed("cerrar una delegación");
  const previo = delegationFinish(paths.root, delegation.id);
  if (previo !== null) {
    fail(
      `La delegación ${delegation.id} ya terminó el ${fechaLocal(paths.root, new Date(previo.at))}.`,
      EXIT_INVARIANT,
    );
  }
  const closed: string[] = [];
  const remaining: { id: string; state: string }[] = [];
  const del = delegatedTickets(paths, delegation);
  for (const { id } of del) {
    const ruta = ticketPathFor(paths, id);
    const state = existsSync(ruta)
      ? parseTicket(readFileSync(ruta, "utf8")).fields.workflow_status
      : "missing";
    if (state === "closed") closed.push(id);
    else remaining.push({ id, state });
  }
  const quedan =
    remaining.length === 0
      ? "ninguno"
      : remaining.map((r) => `${r.id} (${r.state})`).join(", ");
  const evento = {
    kind: "finish" as const,
    ...(releasedReservations === undefined ? {} : { releasedReservations }),
    ticketId: delegation.id,
    at: now.toISOString(),
    detail: `${closed.length} de ${del.length} tickets cerrados; quedan: ${quedan}`,
    closed,
    remaining,
  };
  appendDelegationEvent(paths.root, delegation.id, evento);
  return evento;
}

/**
 * Los tickets del grafo de una feature, ordenados por dependencias.
 *
 * El grafo ya viene en el orden de los sprints; se ordena por dependencias para que un
 * ticket nunca salga antes de uno del que depende, aunque el plan lo haya declarado así.
 */
export function ordenDelGrafo(
  paths: RegistryPaths,
  feature: string,
): { id: string; dependsOn: readonly string[] }[] {
  const { tickets } = readDecomposition(paths, feature);
  const pendientes = tickets.map((t) => ({ id: t.id, dependsOn: [...t.dependsOn] }));
  const ordenados: { id: string; dependsOn: readonly string[] }[] = [];
  const puestos = new Set<string>();
  const enGrafo = new Set(pendientes.map((t) => t.id));
  while (pendientes.length > 0) {
    const i = pendientes.findIndex((t) =>
      t.dependsOn.every((d) => puestos.has(d) || !enGrafo.has(d)),
    );
    if (i === -1) {
      fail(
        `El grafo de ${feature} tiene dependencias circulares entre: ` +
          pendientes.map((t) => t.id).join(", "),
        EXIT_INVARIANT,
      );
    }
    const [siguiente] = pendientes.splice(i, 1);
    if (siguiente === undefined) break;
    ordenados.push(siguiente);
    puestos.add(siguiente.id);
  }
  return ordenados;
}

/** Falla si el ticket no está en el alcance de la delegación. */
export function assertInScope(
  paths: RegistryPaths,
  delegation: Delegation,
  ticketId: string,
): void {
  if (!delegatedTickets(paths, delegation).some((t) => t.id === ticketId)) {
    fail(
      `El ticket ${ticketId} está fuera del alcance de la delegación ${delegation.id} ` +
        `(${delegation.scope.feature === null ? "tickets " + delegation.scope.tickets.join(", ") : "feature " + delegation.scope.feature}). ` +
        "Una delegación no se extiende a otro trabajo: pedile al PO una nueva.",
      EXIT_INVARIANT,
    );
  }
}

/**
 * La razón por la que este ticket es del PO aunque haya delegación, o `null`.
 *
 * Son los impactos que la regla del proyecto reserva a una persona: sincronización,
 * migración y contenedores, y el riesgo crítico. Se mira el frontmatter, que es lo
 * que el contrato obliga a declarar y lo que el gate compara con el diagnóstico.
 */
export function hardGateStop(ticketText: string): string | null {
  const ticket = parseTicket(ticketText);
  const impactos = impactIdsInFields(ticket.fields);
  const razones: string[] = [];
  if (impactos.length > 0) razones.push(`declara ${impactos.join(", ")}`);
  if (ticket.fields.risk_level === "critical") razones.push("su riesgo es crítico");
  if (ticket.fields.type === "SECURITY") razones.push("es de seguridad");
  return razones.length === 0
    ? null
    : `gate humano duro: ${razones.join(" y ")}. Una delegación no cubre despliegue, migraciones, ` +
        "seguridad ni cambios de sincronización o contenedores: lo decide una persona.";
}

/** Dónde está cada ticket del alcance, para decidir qué sigue. */
export interface DelegationProgress {
  readonly next: { readonly id: string; readonly state: string } | null;
  readonly closed: readonly string[];
  readonly waitingPo: readonly string[];
  /** Tickets que no se pueden trabajar y por qué (bloqueado, dependencia sin entregar o sin integrar, parada dura). */
  readonly stopped: readonly { readonly id: string; readonly reason: string }[];
  /**
   * Tickets en `qa_approved` que esperan a que cierre una dependencia del grafo: ya están
   * listos, no hay nada que hacer en ellos y no detienen la corrida.
   */
  readonly waitingDependencies: readonly {
    readonly id: string;
    readonly dependsOn: readonly string[];
  }[];
  readonly done: boolean;
}

/**
 * Qué ticket sigue.
 *
 * Un ticket cerrado o en `awaiting_user_tests` no se vuelve a tocar. Que uno espere al PO **no**
 * frena a los que dependen de él —así se trabajó la corrida real, con los tickets visuales a la
 * espera—, pero uno bloqueado o con una dependencia que no está cumplida sí se salta, y se dice
 * por qué. «Cumplida» es la regla única de `dependencias.ts`: entregada e integrada en la rama
 * base, venga la dependencia del grafo o de la lista, esté o no en el alcance de la delegación.
 */
export function delegationProgress(
  paths: RegistryPaths,
  delegation: Delegation,
): DelegationProgress {
  const ordenados = delegatedTickets(paths, delegation).map(({ id, dependsOn }) => ({
    id,
    dependsOn: dependenciasDelTicket(paths, id, dependsOn),
  }));
  const estado = new Map<string, string>();
  const textos = new Map<string, string>();
  for (const { id } of ordenados) {
    const ruta = ticketPathFor(paths, id);
    if (!existsSync(ruta)) {
      estado.set(id, "missing");
      continue;
    }
    const texto = readFileSync(ruta, "utf8");
    textos.set(id, texto);
    estado.set(id, parseTicket(texto).fields.workflow_status);
  }

  // El estado de una dependencia: el que ya se leyó si está en el alcance; si no, el del registro.
  const estadoDeDependencia = (d: string): string | null => {
    const leido = estado.get(d);
    if (leido !== undefined) return leido === "missing" ? null : leido;
    const ruta = ticketPathFor(paths, d);
    if (!existsSync(ruta)) return null;
    return parseTicket(readFileSync(ruta, "utf8")).fields.workflow_status;
  };
  let ramaBaseLeida: string | null = null;
  const ramaBase = (): string => (ramaBaseLeida ??= ramaBaseDelProyecto(paths.root));

  const closed: string[] = [];
  const waitingPo: string[] = [];
  const stopped: { id: string; reason: string }[] = [];
  const waitingDependencies: { id: string; dependsOn: string[] }[] = [];
  let next: { id: string; state: string } | null = null;

  for (const { id, dependsOn } of ordenados) {
    const e = estado.get(id) ?? "missing";
    if (e === "closed") {
      closed.push(id);
      continue;
    }
    if (e === "awaiting_user_tests") {
      waitingPo.push(id);
      continue;
    }
    if (e === "missing") {
      stopped.push({
        id,
        reason: "no existe en el registro (¿falta materializar la feature?)",
      });
      continue;
    }
    if (e === "blocked") {
      stopped.push({ id, reason: "está bloqueado" });
      continue;
    }
    if (e === "qa_approved") {
      const abiertas = dependsOn.filter((d) => estadoDeDependencia(d) !== "closed");
      if (abiertas.length > 0) {
        waitingDependencies.push({ id, dependsOn: abiertas });
        continue;
      }
    }
    const sinCumplir = dependsOn
      .map((d) =>
        evaluarDependenciaDelRegistro({
          raiz: paths.root,
          ramaBase: ramaBase(),
          ticketId: d,
          estadoPrincipal: estadoDeDependencia(d),
        }),
      )
      .filter((d) => !d.cumplida);
    if (sinCumplir.length > 0) {
      stopped.push({
        id,
        reason: sinCumplir
          .map((d) =>
            d.falta === "integrar"
              ? `depende de ${d.ticketId} (${d.estado}), entregado sin integrar en ${ramaBase()}`
              : `depende de ${d.ticketId} (${d.estado}), que no está entregado`,
          )
          .join("; "),
      });
      continue;
    }
    const dura = hardGateStop(textos.get(id) ?? "");
    if (dura !== null) {
      stopped.push({ id, reason: dura });
      continue;
    }
    if (next === null) next = { id, state: e };
  }

  return {
    next,
    closed,
    waitingPo,
    stopped,
    waitingDependencies,
    done: next === null && stopped.length === 0,
  };
}
