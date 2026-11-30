/**
 * El resumen de la corrida por feature (FEATURE-SERVER-RESUMEN-CORRIDA-20261129, R-RES-001,
 * R-RES-002 y R-RES-003), lo que sirve `GET /api/corrida/resumen`.
 *
 * Por cada feature en curso —con una delegación abierta o con la jornada vigente— junta lo que hoy
 * vive repartido: el tramo actual y el total del plan, las sesiones vivas, los contadores de
 * tickets, lo que espera al PO y el consumo del tramo. Es de solo lectura: reutiliza lectores del
 * motor y de `agentes.ts` y no escribe nada.
 *
 * Privacidad: este endpoint se sirve también fuera de la máquina, así que de las sesiones solo
 * sale la lista blanca de metadatos (agente, ticket, modelo, estado y conteo de herramientas);
 * nunca texto de prompts ni de preguntas.
 */
import { readdirSync } from "node:fs";
import { homedir, totalmem } from "node:os";
import { join } from "node:path";

import { parseTicket } from "@valmen/core";
import {
  type AuthorizedProject,
  type RegistryPaths,
  type TopesDeTramo,
  consumoDeOrquestador,
  decisionesPorRatificar,
  delegacionAbierta,
  delegationEvents,
  delegationFinish,
  delegationsDir,
  featureDeLaJornada,
  featurePorTicket,
  findTicket,
  planDeTramosDeFeature,
  readDecomposition,
  readDelegation,
  readJourneys,
  topeDeLaOla,
} from "@valmen/engine";

import {
  type AgenteConHerramientas,
  jornadaVigenteDelProyecto,
  leerAgentesConHerramientas,
  recortar,
} from "./agentes.js";

export interface OpcionesDelResumen {
  readonly project: AuthorizedProject;
  readonly paths: RegistryPaths;
  readonly home?: string;
  readonly ahora?: number;
  readonly topes?: Partial<TopesDeTramo>;
  readonly concurrencia?: number;
}

export interface FeatureEnCurso {
  /** El slug de la feature; null en el grupo de los tickets sueltos de la jornada vigente. */
  readonly feature: string | null;
  readonly jornada: string | null;
  readonly delegacion: string | null;
  readonly tramo: { readonly actual: number; readonly total: number };
  readonly tickets: {
    readonly pendientes: number;
    readonly enCurso: number;
    readonly awaitingUserTests: number;
    readonly cerrados: number;
  };
  readonly sesiones: readonly {
    readonly agente: string;
    readonly principal: boolean;
    readonly ticket: string | null;
    readonly modelo: string | null;
    readonly esfuerzo: string | null;
    readonly estado: string;
    /** El `agentType` del subagente; null si falta y en el orquestador. */
    readonly tipo: string | null;
    /** Avance del ticket del subagente (0 a 100) según su estado real; null sin ticket. */
    readonly avance: number | null;
    /** El nombre de la última herramienta llamada, nunca su entrada. */
    readonly ultimaHerramienta: string | null;
    readonly herramientas: number | null;
    /** La tarea del subagente, recortada; null en el orquestador o sin descripción. */
    readonly descripcion: string | null;
    /** Las 5 herramientas más llamadas y, si hay más, «otras» con el resto. */
    readonly llamadas: readonly { readonly nombre: string; readonly cuenta: number }[];
  }[];
  /** Subagentes terminados de los tickets de la feature. */
  readonly entregas: number;
  /** Los agentes disponibles por origen (proyecto, usuario, vistos en la sesión) con sus invocaciones. */
  readonly catalogo: readonly {
    readonly origen: "proyecto" | "usuario" | "vistos";
    readonly agentes: readonly { readonly nombre: string; readonly invocaciones: number }[];
  }[];
  /** Hasta 12 hechos de la corrida, el más reciente primero; solo nombres y ids, sin texto de prompts. */
  readonly registro: readonly { readonly hora: string; readonly agente: string; readonly evento: string }[];
  readonly esperaAlPo: readonly {
    readonly tipo: "plan-sin-aprobar" | "pruebas" | "sin-ratificar" | "bloqueado" | "parada";
    readonly ticket: string;
    readonly accion: string;
  }[];
  readonly consumo: {
    readonly medido: {
      readonly input: number;
      readonly output: number;
      readonly cacheRead: number;
      readonly cacheWrite: number;
      readonly sesiones: number;
    };
    readonly restante: { readonly tokensSubagentes: number; readonly costeUsd: number | null };
  };
  readonly aviso: string | null;
}

/** La última corrida terminada (FEATURE-SERVER-ULTIMA-CORRIDA-20261129): el mismo grupo y cuándo cerró. */
export interface UltimaCorrida extends FeatureEnCurso {
  readonly terminada: { readonly jornada: string; readonly cerradaEn: string };
}

export interface ResumenDeCorrida {
  readonly features: readonly FeatureEnCurso[];
  /** Solo sin features en curso y con alguna jornada cerrada (R-ULT-001); aditivo. */
  readonly ultima?: UltimaCorrida;
}

const MAXIMO_DE_LLAMADAS = 5;

/** Las mayores llamadas por herramienta y, si sobran, «otras» con la suma del resto. */
function llamadasOrdenadas(
  llamadas: Readonly<Record<string, number>>,
): { nombre: string; cuenta: number }[] {
  const lista = Object.entries(llamadas)
    .map(([nombre, cuenta]) => ({ nombre, cuenta }))
    .sort((a, b) => b.cuenta - a.cuenta || a.nombre.localeCompare(b.nombre));
  const mayores = lista.slice(0, MAXIMO_DE_LLAMADAS);
  const resto = lista.slice(MAXIMO_DE_LLAMADAS).reduce((t, l) => t + l.cuenta, 0);
  return resto > 0 ? [...mayores, { nombre: "otras", cuenta: resto }] : mayores;
}

const AVANCE_POR_ESTADO: Readonly<Record<string, number>> = {
  intake: 0,
  analyzed: 20,
  planned: 40,
  approved: 50,
  in_progress: 60,
  awaiting_user_tests: 80,
  in_qa: 90,
  qa_approved: 100,
  closed: 100,
};

/** El avance (0 a 100) de un subagente según el estado de su ticket; null sin ticket o con un estado desconocido. */
export function avanceDeTicket(estado: string | null): number | null {
  if (estado === null) return null;
  return AVANCE_POR_ESTADO[estado] ?? null;
}

const MAXIMO_DEL_REGISTRO = 12;

/** El grupo de tickets sueltos no tiene plan de tramos: no es un aviso. */
class SinPlanDeTramos extends Error {}

/** Los nombres de los agentes `*.md` de una carpeta, ordenados; vacío si no existe. */
function agentesDeCarpeta(carpeta: string): string[] {
  try {
    return readdirSync(carpeta)
      .filter((n) => n.endsWith(".md"))
      .map((n) => n.replace(/\.md$/, ""))
      .sort();
  } catch {
    return [];
  }
}

const SIN_CONTADORES = { pendientes: 0, enCurso: 0, awaitingUserTests: 0, cerrados: 0 };
const SIN_CONSUMO = {
  medido: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, sesiones: 0 },
  restante: { tokensSubagentes: 0, costeUsd: 0 },
};
/** Los estados de un ticket que aún no empezó a implementarse. */
const SIN_EMPEZAR = new Set(["intake", "analyzed", "planned", "approved"]);

function mensaje(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Las features con una delegación abierta, de la más antigua a la más reciente. */
function featuresDeDelegaciones(root: string): string[] {
  let archivos: string[];
  try {
    archivos = readdirSync(delegationsDir(root))
      .filter((n) => n.endsWith(".jsonl"))
      .sort();
  } catch {
    return [];
  }
  const slugs: string[] = [];
  for (const archivo of archivos) {
    const id = archivo.replace(/\.jsonl$/, "");
    const d = readDelegation(root, id);
    const slug = d?.scope.feature ?? null;
    if (slug !== null && delegationFinish(root, id) === null && !slugs.includes(slug)) slugs.push(slug);
  }
  return slugs;
}

function documentoDe(paths: RegistryPaths, id: string) {
  const ubicado = findTicket(paths, id);
  return ubicado === undefined ? null : parseTicket(ubicado.text);
}

/** Lo que un grupo necesita de la lectura de la corrida; lo comparten las features en curso y la última. */
interface ContextoDeGrupo {
  readonly root: string;
  readonly project: AuthorizedProject;
  readonly paths: RegistryPaths;
  readonly opciones: OpcionesDelResumen;
  /** Los tickets del grupo suelto (`feature: null`). */
  readonly sueltos: readonly string[];
  readonly concurrencia: number;
  /** Todas las sesiones leídas y las vivas más la principal en reposo. */
  readonly todos: readonly AgenteConHerramientas[];
  readonly agentes: readonly AgenteConHerramientas[];
  readonly jornadaDe: (slug: string | null) => string | null;
  readonly esDelOrquestador: (slug: string | null) => boolean;
}

/** El grupo de una feature (o de los tickets sueltos): contadores, tramo, sesiones, registro y consumo. */
function construirGrupo(slug: string | null, c: ContextoDeGrupo): FeatureEnCurso {
  const { root, project, paths, opciones } = c;
  const base = {
    feature: slug,
    jornada: c.jornadaDe(slug),
    delegacion: slug === null ? null : (delegacionAbierta(root, slug)?.id ?? null),
  };
  let ids: string[];
  try {
    ids = slug === null ? [...c.sueltos] : readDecomposition(paths, slug).tickets.map((t) => t.id);
  } catch (error) {
    return {
      ...base,
      tramo: { actual: 1, total: 1 },
      tickets: SIN_CONTADORES,
      sesiones: [],
      entregas: 0,
      catalogo: [],
      registro: [],
      esperaAlPo: [],
      consumo: SIN_CONSUMO,
      aviso: `El registro de la feature no se puede leer: ${mensaje(error)}`,
    };
  }

  // Contadores y lo que espera al PO, ticket por ticket.
  const estados = new Map<string, string>();
  const tickets = { ...SIN_CONTADORES };
  const esperaAlPo: { tipo: FeatureEnCurso["esperaAlPo"][number]["tipo"]; ticket: string; accion: string }[] = [];
  for (const id of ids) {
    let estado = "sin-ticket";
    try {
      const documento = documentoDe(paths, id);
      if (documento !== null) {
        estado = String(documento.fields.workflow_status ?? "");
        for (const p of decisionesPorRatificar(documento))
          esperaAlPo.push({ tipo: "sin-ratificar", ticket: id, accion: `Ratificar: ${p.resumen}` });
      }
    } catch {
      estado = "sin-ticket";
    }
    estados.set(id, estado);
    if (estado === "closed") tickets.cerrados += 1;
    else if (estado === "awaiting_user_tests") tickets.awaitingUserTests += 1;
    else if (estado === "sin-ticket" || SIN_EMPEZAR.has(estado)) tickets.pendientes += 1;
    else tickets.enCurso += 1;
    if (estado === "planned")
      esperaAlPo.push({ tipo: "plan-sin-aprobar", ticket: id, accion: "Aprobar el plan." });
    else if (estado === "awaiting_user_tests")
      esperaAlPo.push({ tipo: "pruebas", ticket: id, accion: "Correr las pruebas y dar el resultado." });
    else if (estado === "blocked")
      esperaAlPo.push({ tipo: "bloqueado", ticket: id, accion: "Decidir cómo se desbloquea." });
  }
  if (base.delegacion !== null) {
    // Solo la última parada de cada ticket que sigue abierto: la de un ticket cerrado ya se
    // resolvió, y una parada anterior de un ticket que volvió a pararse quedó superada.
    const ultima = new Map<string, string>();
    for (const e of delegationEvents(root, base.delegacion))
      if (e.kind === "stop" && estados.get(e.ticketId) !== "closed") ultima.set(e.ticketId, e.detail);
    for (const [ticket, accion] of ultima) esperaAlPo.push({ tipo: "parada", ticket, accion });
  }

  // El tramo: el primero del plan con algún ticket sin cerrar; sin plan, 1 de 1.
  let tramo = { actual: 1, total: 1 };
  let restante = { tokensSubagentes: 0, costeUsd: 0 as number | null };
  let aviso: string | null = null;
  try {
    if (slug === null) throw new SinPlanDeTramos();
    const plan = planDeTramosDeFeature(project, slug, {
      concurrencia: c.concurrencia,
      incluirCerrados: true,
      ...(opciones.topes === undefined ? {} : { topes: opciones.topes }),
    });
    const tramos = plan.json.tramos;
    const total = Math.max(tramos.length, 1);
    const primero = tramos.findIndex((t) => t.tickets.some((id) => estados.get(id) !== "closed"));
    const actual = primero < 0 ? total : primero + 1;
    tramo = { actual, total };
    for (const t of tramos.filter((x) => x.numero > actual)) {
      restante = {
        tokensSubagentes: restante.tokensSubagentes + t.tokensSubagentes,
        costeUsd: restante.costeUsd === null || t.costeUsd === null ? null : restante.costeUsd + t.costeUsd,
      };
    }
  } catch (error) {
    if (!(error instanceof SinPlanDeTramos)) aviso = `El plan de tramos no se puede calcular: ${mensaje(error)}`;
  }

  // El consumo medido del orquestador en el tramo actual de la jornada de la feature.
  const medido = { ...SIN_CONSUMO.medido };
  if (base.jornada !== null) {
    try {
      for (const e of consumoDeOrquestador({ root, paths }, base.jornada).filter(
        (x) => x.tramo === tramo.actual,
      )) {
        medido.input += e.input ?? 0;
        medido.output += e.output ?? 0;
        medido.cacheRead += e.cacheRead ?? 0;
        medido.cacheWrite += e.cacheWrite ?? 0;
        medido.sesiones += 1;
      }
    } catch (error) {
      aviso ??= `El consumo del tramo no se puede leer: ${mensaje(error)}`;
    }
  }

  // El orquestador es de la feature de la jornada vigente; cada subagente, de la de su ticket.
  const sesiones = c.agentes
    .filter((a) =>
      a.principal ? c.esDelOrquestador(slug) : a.ticket !== null && estados.has(a.ticket),
    )
    .map((a) => ({
      agente: a.agente,
      principal: a.principal,
      ticket: a.ticket,
      modelo: a.modelo,
      esfuerzo: a.esfuerzo,
      estado: a.estado,
      tipo: a.tipo,
      avance: a.principal ? null : avanceDeTicket(a.ticketEstado),
      ultimaHerramienta: a.ultimaHerramienta,
      herramientas: a.herramientas,
      descripcion: a.descripcion === null ? null : recortar(a.descripcion),
      llamadas: llamadasOrdenadas(a.llamadas),
    }));
  const entregados = c.todos.filter(
    (a) => !a.principal && a.estado === "termino" && a.ticket !== null && estados.has(a.ticket),
  );
  const entregas = entregados.length;

  // El catálogo: los agentes de `.claude/agents` del proyecto y del usuario, y los tipos vistos
  // en la sesión que no están en ninguno, cada uno con sus invocaciones en esta feature.
  const invocaciones = new Map<string, number>();
  for (const a of c.todos)
    if (!a.principal && a.tipo !== null && a.ticket !== null && estados.has(a.ticket))
      invocaciones.set(a.tipo, (invocaciones.get(a.tipo) ?? 0) + 1);
  const conocidos = new Set<string>();
  const catalogo: FeatureEnCurso["catalogo"][number][] = [];
  for (const [origen, carpeta] of [
    ["proyecto", join(root, ".claude", "agents")],
    ["usuario", join(opciones.home ?? homedir(), ".claude", "agents")],
  ] as const) {
    const nombres = agentesDeCarpeta(carpeta);
    nombres.forEach((n) => conocidos.add(n));
    if (nombres.length > 0)
      catalogo.push({ origen, agentes: nombres.map((n) => ({ nombre: n, invocaciones: invocaciones.get(n) ?? 0 })) });
  }
  const vistos = [...invocaciones].filter(([n]) => !conocidos.has(n)).sort(([a], [b]) => a.localeCompare(b));
  if (vistos.length > 0)
    catalogo.push({ origen: "vistos", agentes: vistos.map(([nombre, n]) => ({ nombre, invocaciones: n })) });

  // El registro: los eventos de la delegación y las entregas de los subagentes, sin sus textos.
  const hechos: { hora: string; agente: string; evento: string }[] = [];
  if (base.delegacion !== null)
    for (const e of delegationEvents(root, base.delegacion))
      if (Number.isFinite(Date.parse(e.at)))
        hechos.push({ hora: e.at, agente: "orquestador", evento: `${e.kind} · ${e.ticketId}` });
  for (const a of entregados)
    if (a.ultimaHerramientaEn !== null)
      hechos.push({ hora: a.ultimaHerramientaEn, agente: a.tipo ?? a.agente, evento: `entregó · ${a.ticket}` });
  const registro = hechos
    .sort((x, y) => Date.parse(y.hora) - Date.parse(x.hora))
    .slice(0, MAXIMO_DEL_REGISTRO);

  return {
    ...base,
    tramo,
    tickets,
    sesiones,
    entregas,
    catalogo,
    registro,
    esperaAlPo,
    consumo: { medido, restante },
    aviso,
  };
}

/** Los tickets de una jornada que ninguna feature tiene en su grafo. */
function ticketsSueltos(root: string, project: AuthorizedProject, journeyId: string | null): string[] {
  if (journeyId === null) return [];
  try {
    const deFeature = featurePorTicket(root);
    const jornada = readJourneys(project).find((j) => j.journeyId === journeyId);
    return (jornada?.tickets ?? []).map((t) => t.ticketId).filter((id) => !deFeature.has(id));
  } catch {
    return [];
  }
}

/** El resumen de la corrida. Solo lee: no escribe ni el registro ni la caché de nadie. */
export function leerResumenDeCorrida(root: string, opciones: OpcionesDelResumen): ResumenDeCorrida {
  const { project, paths } = opciones;
  const ahora = opciones.ahora ?? Date.now();

  // La jornada vigente y su feature (puede mezclar features: entonces no aporta ninguna).
  let vigente: string | null = null;
  let featureDeVigente: string | null = null;
  try {
    vigente = jornadaVigenteDelProyecto(project, new Date(ahora));
    if (vigente !== null) featureDeVigente = featureDeLaJornada(project, vigente);
  } catch {
    featureDeVigente = null;
  }

  // Las sesiones se leen una vez y solo si algún grupo las necesita: vivos y, si la principal ya
  // cerró su turno, esa última sesión principal «en reposo»; los subagentes terminados no entran.
  let lecturaDeSesiones: Pick<ContextoDeGrupo, "todos" | "agentes" | "concurrencia"> | null = null;
  const sesiones = () => {
    if (lecturaDeSesiones === null) {
      const todos = leerAgentesConHerramientas(root, {
        paths,
        project,
        ahora,
        ...(opciones.home === undefined ? {} : { home: opciones.home }),
      });
      lecturaDeSesiones = {
        todos,
        agentes: todos.filter((a) => a.estado !== "termino" || a.principal),
        concurrencia: opciones.concurrencia ?? topeDeLaOla({ root, memoriaTotal: totalmem() }).tope,
      };
    }
    return lecturaDeSesiones;
  };
  const contexto = (
    sueltos: readonly string[],
    jornadaDe: ContextoDeGrupo["jornadaDe"],
    esDelOrquestador: ContextoDeGrupo["esDelOrquestador"],
  ): ContextoDeGrupo => ({ root, project, paths, opciones, sueltos, jornadaDe, esDelOrquestador, ...sesiones() });

  const slugs: (string | null)[] = featuresDeDelegaciones(root);
  if (featureDeVigente !== null && !slugs.includes(featureDeVigente)) slugs.push(featureDeVigente);
  // Los tickets de la jornada vigente que ninguna feature tiene en su grafo: un grupo propio.
  const sueltos = ticketsSueltos(root, project, vigente);
  if (sueltos.length > 0) slugs.push(null);

  let enCurso: FeatureEnCurso[] = [];
  if (slugs.length > 0) {
    const c = contexto(
      sueltos,
      (slug) => (slug === null || slug === featureDeVigente ? vigente : null),
      (slug) => slug === featureDeVigente,
    );
    const features = slugs.map((slug) => construirGrupo(slug, c));
    // Una delegación que nadie terminó no hace «en curso» a una feature ya hecha: con todos sus
    // tickets cerrados, sin sesiones vivas ni nada que espere al PO, sale del resumen. La de la
    // jornada vigente se queda siempre.
    enCurso = features.filter(
      (f) =>
        (f.feature !== null && f.feature === featureDeVigente) ||
        f.aviso !== null ||
        f.tickets.pendientes + f.tickets.enCurso + f.tickets.awaitingUserTests > 0 ||
        f.sesiones.some((s) => s.estado !== "termino") ||
        f.esperaAlPo.length > 0,
    );
  }
  if (enCurso.length > 0) return { features: enCurso };

  const ultima = ultimaCorrida(project, vigente, contexto);
  return ultima === null ? { features: [] } : { features: [], ultima };
}

/**
 * La última corrida terminada (R-ULT-001 y R-ULT-002): la jornada con el `journey-closed` más
 * reciente, con su feature —o los tickets sueltos si la jornada no es de una sola feature— y el
 * orquestador en reposo solo si esa jornada sigue siendo la vigente. Solo lee.
 */
function ultimaCorrida(
  project: AuthorizedProject,
  vigente: string | null,
  contexto: (
    sueltos: readonly string[],
    jornadaDe: ContextoDeGrupo["jornadaDe"],
    esDelOrquestador: ContextoDeGrupo["esDelOrquestador"],
  ) => ContextoDeGrupo,
): UltimaCorrida | null {
  let cerrada: { journeyId: string; closedAt: string; tickets: readonly string[] } | null = null;
  try {
    for (const j of readJourneys(project)) {
      if (j.closedAt === undefined) continue;
      const t = Date.parse(j.closedAt);
      if (!Number.isFinite(t)) continue;
      if (cerrada === null || t >= Date.parse(cerrada.closedAt))
        cerrada = { journeyId: j.journeyId, closedAt: j.closedAt, tickets: j.tickets.map((x) => x.ticketId) };
    }
  } catch {
    return null;
  }
  if (cerrada === null) return null;
  const { journeyId, closedAt } = cerrada;

  let slug: string | null = null;
  try {
    slug = featureDeLaJornada(project, journeyId);
  } catch {
    slug = null;
  }
  const sueltos = slug === null ? cerrada.tickets : [];
  const grupo = construirGrupo(
    slug,
    contexto(
      sueltos,
      () => journeyId,
      () => journeyId === vigente,
    ),
  );
  return { ...grupo, terminada: { jornada: journeyId, cerradaEn: closedAt } };
}
