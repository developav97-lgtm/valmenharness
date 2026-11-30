/**
 * El relevo del tramo como comando (R-RELEVO-001, R-RELEVO-002, R-RELEVO-003).
 *
 * Una feature grande se trabaja en tramos y cada tramo lo corre una sesión del orquestador. Lo que
 * la sesión que termina sabe tiene que sobrevivir al relevo sin la conversación: `escribirRelevo`
 * deja el estado del tramo en `.valmen/journeys/<JOR>/tramo-<N>.{json,md}` leyéndolo del registro,
 * y `leerRelevo` arma con él el brief del tramo siguiente.
 *
 * Todo lo que no es `escribirRelevo` es de solo lectura. `tramo-<N>` es el único archivo del
 * registro que se reescribe a propósito: el historial sigue en los registros append-only.
 */
import { readdirSync, readFileSync } from "node:fs";
import { totalmem } from "node:os";
import { join } from "node:path";

import {
  EXIT_AMBIGUOUS,
  EXIT_INVARIANT,
  EXIT_SCHEMA,
  MutationLock,
  TicketError,
  atomicWrite,
  parseTicket,
} from "@valmen/core";

import { rutasDelProyecto } from "@valmen/adapter";

import { decisionesPorRatificar } from "./agent-decisions.js";
import {
  delegationEvents,
  delegationFinish,
  delegationsDir,
  readDelegation,
} from "./delegation.js";
import { findTicket } from "./discovery.js";
import { ESTADOS_ENTREGADOS } from "./dependencias.js";
import { JOURNEY_ID_RE, altaDeJornada, readJourneys } from "./journeys.js";
import { registrarConsumoDeOrquestador } from "./journey-usage.js";
import {
  type WorktreeDeGit,
  esWorktreeDelTicket,
  listarWorktreesDeGit,
  topeDeLaOla,
} from "./journey-wave.js";
import { type TopesDeTramo, planDeTramosDeFeature } from "./journey-tramos.js";
import {
  type DisponibilidadDeTramo,
  disponibilidadDeTramo,
  lineasDeDisponibilidad,
} from "./tramo-dependencias.js";
import { listLearnings } from "./learnings.js";
import { type EjecutorDeGit } from "./integration-rules.js";
import { type RetiroDeJornada, renderRetiroDeJornada, retirarWorktreesDeLaJornada } from "./jornada-retiro.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { featurePorTicket } from "./provenance.js";
import { scanSecrets } from "./secrets.js";
import { type SessionTranscript, usageFromTranscript } from "./transcript-usage.js";

/** Un worktree de git, leído como lo da `listarWorktreesDeGit`; inyectable para probar. */
export type LectorDeWorktrees = (raiz: string) => {
  readonly worktrees: readonly WorktreeDeGit[];
  readonly aviso: string | null;
};

export interface OpcionesDelRelevo {
  readonly git?: LectorDeWorktrees;
  readonly topes?: Partial<TopesDeTramo>;
  readonly concurrencia?: number;
  readonly ahora?: () => Date;
  /** Cómo se retiran los worktrees integrados al escribir el relevo; costuras de prueba. */
  readonly retiro?: {
    readonly git?: EjecutorDeGit;
    readonly home?: string;
    readonly procesoVivo?: (pid: number) => boolean;
  };
}

export interface PendienteDelPo {
  readonly tipo: "plan-sin-aprobar" | "parada" | "sin-ratificar";
  readonly ticketId: string;
  readonly detalle: string;
}

export interface TramoGuardado {
  readonly esquema: 1;
  readonly jornada: string;
  readonly feature: string;
  readonly tramo: number;
  readonly escritoEn: string;
  /** Desde cuándo cuentan las decisiones del agente y las lecciones (D-003). */
  readonly ventanaDesde: string;
  readonly tickets: {
    readonly cerrados: readonly string[];
    readonly entregados: readonly { readonly id: string; readonly estado: string }[];
    readonly bloqueados: readonly string[];
    readonly pendientes: readonly { readonly id: string; readonly estado: string }[];
  };
  readonly worktrees: readonly { readonly ticketId: string; readonly ruta: string; readonly rama: string }[];
  readonly avisoWorktrees: string | null;
  /** Lo que el relevo retiró al escribirse; ausente en un tramo escrito antes de que lo retirara. */
  readonly retiro?: RetiroDeJornada;
  readonly delegacion: string | null;
  readonly decisionesDelPo: readonly {
    readonly delegacion: string;
    readonly at: string;
    readonly ticketId: string | null;
    readonly frase: string;
  }[];
  readonly decisionesDelAgente: readonly {
    readonly ticketId: string;
    readonly id: string;
    readonly pregunta: string;
    readonly eleccion: string;
    readonly at: string;
  }[];
  readonly lecciones: readonly { readonly id: string; readonly title: string; readonly date: string }[];
  readonly pendientesDelPo: readonly PendienteDelPo[];
  /** El plan de tramos con los cerrados dentro, para que el número de cada tramo no se corra. */
  readonly plan: {
    readonly total: number;
    readonly tramos: readonly {
      readonly tickets: readonly string[];
      readonly olas: number;
      readonly tokens: number;
      readonly sprints: readonly string[];
    }[];
  };
}

function ticketsDeLaJornada(project: AuthorizedProject, journeyId: string): string[] {
  if (!JOURNEY_ID_RE.test(journeyId))
    throw new TicketError(`El identificador de jornada «${journeyId}» no es válido.`, EXIT_SCHEMA);
  const jornada = readJourneys(project).find((j) => j.journeyId === journeyId);
  if (jornada === undefined)
    throw new TicketError(`No existe la jornada ${journeyId} en el registro de jornadas.`, EXIT_SCHEMA);
  return [...jornada.tickets].sort((a, b) => a.order - b.order).map((t) => t.ticketId);
}

/**
 * La feature de la jornada, deducida de sus tickets. Solo lectura.
 *
 * La jornada no sabe de qué feature es: se cruza con el grafo de cada una. Con tickets de dos o más
 * features el relevo no elige una (D-005): es el único sitio donde vive ese error (D-006).
 */
export function featureDeLaJornada(project: AuthorizedProject, journeyId: string): string {
  const ids = ticketsDeLaJornada(project, journeyId);
  const mapa = featurePorTicket(project.root);
  const porFeature = new Map<string, string[]>();
  for (const id of ids) {
    const slug = mapa.get(id)?.slug;
    if (slug !== undefined) porFeature.set(slug, [...(porFeature.get(slug) ?? []), id]);
  }
  const slugs = [...porFeature.keys()].sort();
  if (slugs.length === 0)
    throw new TicketError(
      `La jornada ${journeyId} no es de una feature: ninguno de sus tickets está en el grafo de una.`,
      EXIT_SCHEMA,
    );
  if (slugs.length > 1) {
    const partes = slugs.map((s) => `${s} (${(porFeature.get(s) ?? []).join(", ")})`);
    throw new TicketError(
      `La jornada ${journeyId} mezcla tickets de varias features: ${partes.join(", ")}; el relevo no elige una.`,
      EXIT_AMBIGUOUS,
    );
  }
  return slugs[0] as string;
}

const carpetaDelRelevo = (project: AuthorizedProject, journeyId: string): string =>
  join(project.root, ".valmen", "journeys", journeyId);

/** Los números de los tramos escritos de la jornada, de menor a mayor. */
function tramosEscritos(project: AuthorizedProject, journeyId: string): number[] {
  let nombres: string[];
  try {
    nombres = readdirSync(carpetaDelRelevo(project, journeyId));
  } catch {
    return [];
  }
  return nombres
    .map((n) => /^tramo-(\d+)\.json$/.exec(n))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
}

function leerTramo(project: AuthorizedProject, journeyId: string, n: number): TramoGuardado | null {
  try {
    return JSON.parse(
      readFileSync(join(carpetaDelRelevo(project, journeyId), `tramo-${n}.json`), "utf8"),
    ) as TramoGuardado;
  } catch {
    return null;
  }
}

/** D-002: sin `--tramo`, el último tramo escrito de la jornada, o el 1 si no hay ninguno. */
export function tramoPorDefecto(project: AuthorizedProject, journeyId: string): number {
  return tramosEscritos(project, journeyId).at(-1) ?? 1;
}

function estadoDe(project: AuthorizedProject, ticketId: string): string | null {
  const ubicado = findTicket(project.paths, ticketId);
  if (ubicado === undefined) return null;
  return String(parseTicket(ubicado.text).fields.workflow_status ?? "");
}

type Evento = Record<string, unknown>;

function detallesDe(evento: Evento): Record<string, unknown> {
  try {
    const d = JSON.parse(String(evento["details"] ?? "")) as unknown;
    return typeof d === "object" && d !== null ? (d as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** La delegación abierta más reciente cuyo alcance es la feature, o `null`. */
export function delegacionAbierta(root: string, slug: string) {
  let archivos: string[];
  try {
    archivos = readdirSync(delegationsDir(root))
      .filter((n) => n.endsWith(".jsonl"))
      .sort();
  } catch {
    return null;
  }
  for (const archivo of archivos.reverse()) {
    const id = archivo.replace(/\.jsonl$/, "");
    const d = readDelegation(root, id);
    if (d !== null && d.scope.feature === slug && delegationFinish(root, id) === null) return d;
  }
  return null;
}

/** Desde cuándo cuenta la ventana del tramo (D-003). */
function ventanaDelTramo(project: AuthorizedProject, journeyId: string, tramo: number): string {
  const anterior = tramo > 1 ? leerTramo(project, journeyId, tramo - 1) : null;
  return anterior?.escritoEn ?? altaDeJornada(project, journeyId) ?? "1970-01-01T00:00:00.000Z";
}

/**
 * El estado del tramo, leído del registro. Solo lectura: lanza el error de D-005 antes de leer
 * nada más, así que `--escribir` sobre una jornada mixta falla sin escribir archivos.
 */
export function estadoDelTramo(
  request: { readonly project: AuthorizedProject; readonly journeyId: string; readonly tramo: number } & OpcionesDelRelevo,
): TramoGuardado {
  const { project, journeyId, tramo } = request;
  const feature = featureDeLaJornada(project, journeyId);
  const ids = ticketsDeLaJornada(project, journeyId);
  const ahora = request.ahora?.() ?? new Date();

  const cerrados: string[] = [];
  const entregados: { id: string; estado: string }[] = [];
  const bloqueados: string[] = [];
  const pendientes: { id: string; estado: string }[] = [];
  for (const id of ids) {
    const estado = estadoDe(project, id);
    if (estado === "closed") cerrados.push(id);
    else if (estado !== null && (ESTADOS_ENTREGADOS as readonly string[]).includes(estado))
      entregados.push({ id, estado });
    else if (estado === "blocked") bloqueados.push(id);
    else pendientes.push({ id, estado: estado ?? "sin-ticket" });
  }

  const lector: LectorDeWorktrees = request.git ?? listarWorktreesDeGit;
  const { worktrees: vivos, aviso } = lector(project.root);
  const worktrees = ids.flatMap((ticketId) =>
    vivos
      .filter((w) => esWorktreeDelTicket(w, project.root, ticketId))
      .map((w) => ({ ticketId, ruta: w.path, rama: w.branch ?? "" })),
  );

  const delegacion = delegacionAbierta(project.root, feature);
  const eventosDelPo = delegacion === null ? [] : delegationEvents(project.root, delegacion.id);
  const decisionesDelPo =
    delegacion === null
      ? []
      : [
          { delegacion: delegacion.id, at: delegacion.at, ticketId: null, frase: delegacion.quote },
          ...eventosDelPo
            .filter((e) => e.kind === "decision")
            .map((e) => ({ delegacion: delegacion.id, at: e.at, ticketId: e.ticketId, frase: e.detail })),
        ];

  const desde = ventanaDelTramo(project, journeyId, tramo);
  const decisionesDelAgente: TramoGuardado["decisionesDelAgente"][number][] = [];
  const pendientesDelPo: PendienteDelPo[] = [];
  for (const id of ids) {
    const ubicado = findTicket(project.paths, id);
    if (ubicado === undefined) continue;
    const documento = parseTicket(ubicado.text);
    for (const e of (documento.blocks.Eventos ?? []) as unknown as Evento[]) {
      if (e["action"] !== "agent-decision" || String(e["at"] ?? "") < desde) continue;
      const d = detallesDe(e);
      decisionesDelAgente.push({
        ticketId: id,
        id: String(d["id"] ?? ""),
        pregunta: String(d["pregunta"] ?? ""),
        eleccion: String(d["eleccion"] ?? ""),
        at: String(e["at"] ?? ""),
      });
    }
    if (String(documento.fields.workflow_status) === "planned")
      pendientesDelPo.push({ tipo: "plan-sin-aprobar", ticketId: id, detalle: "El plan espera su aprobación." });
    for (const p of decisionesPorRatificar(documento))
      pendientesDelPo.push({ tipo: "sin-ratificar", ticketId: id, detalle: p.resumen });
  }
  for (const e of eventosDelPo.filter((x) => x.kind === "stop"))
    pendientesDelPo.push({ tipo: "parada", ticketId: e.ticketId, detalle: e.detail });

  const lecciones = listLearnings(project.paths)
    .filter((l) => l.date !== "" && l.date >= desde.slice(0, 10))
    .map((l) => ({ id: l.id, title: l.title, date: l.date }));

  const concurrencia =
    request.concurrencia ?? topeDeLaOla({ root: project.root, memoriaTotal: totalmem() }).tope;
  const { total, particion } = planDeTramosDeFeature(project, feature, {
    concurrencia,
    incluirCerrados: true,
    worktrees: vivos,
    ...(request.topes === undefined ? {} : { topes: request.topes }),
  });

  return {
    esquema: 1,
    jornada: journeyId,
    feature,
    tramo,
    escritoEn: ahora.toISOString(),
    ventanaDesde: desde,
    tickets: { cerrados, entregados, bloqueados, pendientes },
    worktrees,
    avisoWorktrees: aviso,
    delegacion: delegacion?.id ?? null,
    decisionesDelPo,
    decisionesDelAgente,
    lecciones,
    pendientesDelPo,
    plan: {
      total,
      tramos: particion.tramos.map((t) => ({
        tickets: [...t.tickets],
        olas: t.olas,
        tokens: t.tokens,
        sprints: [...t.sprints],
      })),
    },
  };
}

const lista = (items: readonly string[]): string[] =>
  items.length === 0 ? ["Ninguno."] : items.map((i) => `- ${i}`);

/** El resumen en md: un apartado por grupo, sin fechas de anexado (R-RELEVO-002). */
export function renderResumenDelTramo(estado: TramoGuardado): string {
  const t = estado.tickets;
  const lineas = [
    `# Relevo del tramo ${estado.tramo} — ${estado.jornada} (${estado.feature})`,
    "",
    `Escrito: ${estado.escritoEn}. Este archivo se reescribe entero cada vez: lleva solo el estado actual.`,
    "",
    "## Cerrados",
    ...lista(t.cerrados),
    "",
    "## Entregados",
    ...lista(t.entregados.map((e) => `${e.id} (${e.estado})`)),
    "",
    "## Bloqueados",
    ...lista(t.bloqueados),
    "",
    "## Pendientes",
    ...lista(t.pendientes.map((p) => `${p.id} (${p.estado})`)),
    "",
    "## Worktrees vivos",
    ...lista(estado.worktrees.map((w) => `${w.ticketId}: ${w.ruta} (${w.rama})`)),
    ...(estado.avisoWorktrees === null ? [] : ["", `Aviso: ${estado.avisoWorktrees}`]),
    ...(estado.retiro === undefined
      ? []
      : ["", "## Worktrees retirados", ...renderRetiroDeJornada(estado.retiro)]),
    "",
    "## Decisiones del PO",
    ...lista(estado.decisionesDelPo.map((d) => `${d.delegacion}${d.ticketId === null ? "" : ` · ${d.ticketId}`}: «${d.frase}»`)),
    "",
    `## Decisiones del agente (desde ${estado.ventanaDesde})`,
    ...lista(
      estado.decisionesDelAgente.map((d) => `${d.ticketId} ${d.id}: ${d.pregunta} → ${d.eleccion}`),
    ),
    "",
    "## Lecciones",
    ...lista(estado.lecciones.map((l) => `${l.id}: ${l.title} (${l.date})`)),
    "",
    "## Pendientes del PO",
    ...lista(estado.pendientesDelPo.map((p) => `${p.tipo} · ${p.ticketId}: ${p.detalle}`)),
    "",
  ];
  return lineas.join("\n");
}

/**
 * Escribe `tramo-<N>.json` y `tramo-<N>.md` en `.valmen/journeys/<JOR>/`, reemplazando los previos.
 * Sin `tramo` toma el de D-002. Si el texto trae un secreto, no escribe nada.
 */
export function escribirRelevo(
  request: { readonly project: AuthorizedProject; readonly journeyId: string; readonly tramo?: number } & OpcionesDelRelevo,
): {
  readonly tramo: number;
  readonly json: string;
  readonly md: string;
  readonly estado: TramoGuardado;
  readonly retiro: RetiroDeJornada;
} {
  const { project, journeyId } = request;
  return MutationLock.run(project.root, () => {
    const tramo = request.tramo ?? tramoPorDefecto(project, journeyId);
    // Valida la jornada (D-005) antes de tocar nada; después retira, y el estado lista lo que quedó.
    featureDeLaJornada(project, journeyId);
    const retiro = retirarWorktreesDeLaJornada({
      project,
      journeyId,
      ...(request.retiro?.git === undefined ? {} : { git: request.retiro.git }),
      ...(request.retiro?.home === undefined ? {} : { home: request.retiro.home }),
      ...(request.retiro?.procesoVivo === undefined ? {} : { procesoVivo: request.retiro.procesoVivo }),
      ...(request.ahora === undefined ? {} : { ahora: request.ahora() }),
    });
    const estado = { ...estadoDelTramo({ ...request, tramo }), retiro };
    const md = renderResumenDelTramo(estado);
    const texto = `${JSON.stringify(estado, null, 2)}\n`;
    const hallazgos = [...scanSecrets(md), ...scanSecrets(texto)];
    if (hallazgos.length > 0) {
      const tipos = [...new Set(hallazgos.map((h) => h.kind))].join(", ");
      throw new TicketError(
        `El relevo no se escribió: el texto trae algo que parece un secreto (${tipos}).`,
        EXIT_INVARIANT,
      );
    }
    const carpeta = carpetaDelRelevo(project, journeyId);
    const json = join(carpeta, `tramo-${tramo}.json`);
    const mdRuta = join(carpeta, `tramo-${tramo}.md`);
    atomicWrite(json, texto);
    atomicWrite(mdRuta, md);
    return { tramo, json, md: mdRuta, estado, retiro };
  });
}

/** El brief del tramo siguiente, armado con el último tramo escrito. Solo lectura. */
export function renderBriefDelTramo(
  guardado: TramoGuardado,
  vivos: readonly { readonly id: string; readonly estado: string }[],
  disponibilidad?: DisponibilidadDeTramo,
  /** El modelo del rol `orchestrator`, para decir en qué corre el tramo. */
  orquestador?: string,
): string {
  const siguiente = guardado.plan.tramos[guardado.tramo];
  if (siguiente === undefined) return "";
  const n = guardado.tramo + 1;
  const jor = guardado.jornada;
  const lineas = [
    `# Tramo ${n} de ${guardado.feature} — brief (jornada ${jor})`,
    "",
    `Sale del relevo del tramo ${guardado.tramo}, escrito el ${guardado.escritoEn}. El plan tiene ${guardado.plan.tramos.length} tramos.`,
    "",
    "## Tickets del tramo",
    ...lista(vivos.map((v) => `${v.id} (${v.estado})`)),
    "",
    ...(disponibilidad === undefined
      ? []
      : [
          "## Listos para empezar",
          ...lista(lineasDeDisponibilidad(disponibilidad).listos),
          "",
          "## En espera",
          ...lista(lineasDeDisponibilidad(disponibilidad).enEspera),
          "",
        ]),
    "## Heredado del tramo anterior",
    "",
    "### Pendientes del PO",
    ...lista(guardado.pendientesDelPo.map((p) => `${p.tipo} · ${p.ticketId}: ${p.detalle}`)),
    "",
    "### Worktrees vivos",
    ...lista(guardado.worktrees.map((w) => `${w.ticketId}: ${w.ruta} (${w.rama})`)),
    "",
    "### Lecciones",
    ...lista(guardado.lecciones.map((l) => `${l.id}: ${l.title}`)),
    "",
    "## Para arrancar",
    ...(orquestador === undefined || orquestador === ""
      ? []
      : [`- El orquestador del tramo corre en ${orquestador}.`]),
    ...(guardado.delegacion === null
      ? []
      : [`- \`valmen delegation status --delegation ${guardado.delegacion}\``]),
    ...guardado.worktrees.map((w) => `- \`valmen resume --id ${w.ticketId}\``),
    `- \`valmen journey next --journey ${jor} --wave\``,
    ...vivos.map((v) => `- \`valmen journey brief --id ${v.id}\``),
    "",
  ];
  return lineas.join("\n");
}

/**
 * Lee el último tramo escrito y devuelve el brief del siguiente. Sin tramo siguiente, lo dice y no
 * es un error. No confía en la feature guardada: la deduce otra vez (D-006).
 */
export function leerRelevo(request: {
  readonly project: AuthorizedProject;
  readonly journeyId: string;
}): { readonly haySiguiente: boolean; readonly texto: string } {
  const { project, journeyId } = request;
  const feature = featureDeLaJornada(project, journeyId);
  const ultimo = tramosEscritos(project, journeyId).at(-1);
  if (ultimo === undefined)
    throw new TicketError(
      `La jornada ${journeyId} no tiene ningún tramo escrito: corre antes ` +
        `\`valmen journey relevo --journey ${journeyId} --escribir\`.`,
      EXIT_SCHEMA,
    );
  const guardado = leerTramo(project, journeyId, ultimo);
  if (guardado === null)
    throw new TicketError(`El archivo tramo-${ultimo}.json de ${journeyId} no se puede leer.`, EXIT_INVARIANT);
  if (guardado.feature !== feature)
    throw new TicketError(
      `El tramo ${ultimo} de ${journeyId} se escribió para la feature ${guardado.feature}, pero la jornada ` +
        `es hoy de ${feature}: el relevo no elige una; vuelve a correr --escribir.`,
      EXIT_AMBIGUOUS,
    );
  const siguiente = guardado.plan.tramos[ultimo];
  if (siguiente === undefined)
    return {
      haySiguiente: false,
      texto: `No hay tramo siguiente: el plan guardado en el tramo ${ultimo} de ${feature} termina ahí.\n`,
    };
  const vivos = siguiente.tickets
    .map((id) => ({ id, estado: estadoDe(project, id) ?? "sin-ticket" }))
    .filter((t) => t.estado !== "closed");
  const disponibilidad = disponibilidadDeTramo(
    project,
    vivos.map((v) => v.id),
  );
  const orquestador = rutasDelProyecto(project.root, { ejecutor: "claude" }).find(
    (ruta) => ruta.role === "orchestrator",
  )?.model;
  return {
    haySiguiente: true,
    texto: renderBriefDelTramo(guardado, vivos, disponibilidad, orquestador),
  };
}

/** El último `timestamp` de la transcripción: hace que escribir dos veces el mismo tramo sea el mismo hecho. */
function ultimaMarca(contenido: string): string | null {
  let marca: string | null = null;
  for (const linea of contenido.split("\n")) {
    if (linea.trim() === "") continue;
    try {
      const t = (JSON.parse(linea) as { timestamp?: unknown }).timestamp;
      if (typeof t === "string" && !Number.isNaN(Date.parse(t))) marca = t;
    } catch {
      // Una línea cortada no cuenta.
    }
  }
  return marca;
}

/**
 * Registra el consumo de la sesión orquestadora al cerrar el tramo (R-CONS-001): un evento en
 * `consumo.jsonl` con los números de su transcripción, o `manual:` sin números si no hay archivo.
 * El evento es append-only: con otros números para el mismo tramo y sesión no se anexa y se avisa.
 * Va fuera del candado de `escribirRelevo`, que no es reentrante.
 */
export function registrarConsumoDelTramo(request: {
  readonly project: AuthorizedProject;
  readonly journeyId: string;
  readonly tramo: number;
  readonly transcripcion: SessionTranscript;
  readonly ahora?: () => Date;
}): {
  readonly appended: boolean;
  readonly aviso: string | null;
  readonly event: { readonly input: number | null; readonly output: number | null } | null;
} {
  const { project, journeyId, tramo, transcripcion } = request;
  const ahora = (request.ahora?.() ?? new Date()).toISOString();
  let entrada: Parameters<typeof registrarConsumoDeOrquestador>[1];
  if (transcripcion.path === null) {
    entrada = {
      journeyId,
      tramo,
      sessionReference: transcripcion.sessionId,
      model: null,
      input: null,
      output: null,
      cacheRead: null,
      cacheWrite: null,
      source: `manual: ${transcripcion.motivo ?? "sin transcripción"}`,
      occurredAt: ahora,
    };
  } else {
    const contenido = readFileSync(transcripcion.path, "utf8");
    const uso = usageFromTranscript(contenido);
    entrada = {
      journeyId,
      tramo,
      sessionReference: transcripcion.sessionId,
      model: uso.mainModel,
      input: uso.total.input,
      output: uso.total.output,
      cacheRead: uso.total.cacheRead,
      cacheWrite: uso.total.cacheWrite,
      source: transcripcion.path,
      occurredAt: ultimaMarca(contenido) ?? ahora,
    };
  }
  try {
    const r = registrarConsumoDeOrquestador(project, entrada);
    return { appended: r.appended, aviso: null, event: r.event };
  } catch (caught) {
    if (
      caught instanceof TicketError &&
      caught.message.includes("ya existe con contenido distinto")
    ) {
      return {
        appended: false,
        aviso:
          `El tramo ${tramo} de ${journeyId} ya tiene su medición con otros números: ` +
          "el consumo es append-only y no se reescribe; no se anexó nada.",
        event: null,
      };
    }
    throw caught;
  }
}
