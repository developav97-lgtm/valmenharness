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
import { totalmem } from "node:os";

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
  findTicket,
  planDeTramosDeFeature,
  readDecomposition,
  readDelegation,
  topeDeLaOla,
} from "@valmen/engine";

import { jornadaVigenteDelProyecto, leerAgentesConHerramientas, recortar } from "./agentes.js";

export interface OpcionesDelResumen {
  readonly project: AuthorizedProject;
  readonly paths: RegistryPaths;
  readonly home?: string;
  readonly ahora?: number;
  readonly topes?: Partial<TopesDeTramo>;
  readonly concurrencia?: number;
}

export interface FeatureEnCurso {
  readonly feature: string;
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
    readonly herramientas: number | null;
    /** La tarea del subagente, recortada; null en el orquestador o sin descripción. */
    readonly descripcion: string | null;
    /** Las 5 herramientas más llamadas y, si hay más, «otras» con el resto. */
    readonly llamadas: readonly { readonly nombre: string; readonly cuenta: number }[];
  }[];
  /** Subagentes terminados de los tickets de la feature. */
  readonly entregas: number;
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

export interface ResumenDeCorrida {
  readonly features: readonly FeatureEnCurso[];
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

  const slugs = featuresDeDelegaciones(root);
  if (featureDeVigente !== null && !slugs.includes(featureDeVigente)) slugs.push(featureDeVigente);
  if (slugs.length === 0) return { features: [] };

  const todos = leerAgentesConHerramientas(root, {
    paths,
    project,
    ahora,
    ...(opciones.home === undefined ? {} : { home: opciones.home }),
  });
  const agentes = todos.filter((a) => a.estado !== "termino");
  const concurrencia =
    opciones.concurrencia ?? topeDeLaOla({ root, memoriaTotal: totalmem() }).tope;

  const features = slugs.map((slug): FeatureEnCurso => {
    const base = {
      feature: slug,
      jornada: slug === featureDeVigente ? vigente : null,
      delegacion: delegacionAbierta(root, slug)?.id ?? null,
    };
    let ids: string[];
    try {
      ids = readDecomposition(paths, slug).tickets.map((t) => t.id);
    } catch (error) {
      return {
        ...base,
        tramo: { actual: 1, total: 1 },
        tickets: SIN_CONTADORES,
        sesiones: [],
        entregas: 0,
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
      const plan = planDeTramosDeFeature(project, slug, {
        concurrencia,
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
      aviso = `El plan de tramos no se puede calcular: ${mensaje(error)}`;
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
    const sesiones = agentes
      .filter((a) =>
        a.principal ? slug === featureDeVigente : a.ticket !== null && estados.has(a.ticket),
      )
      .map((a) => ({
        agente: a.agente,
        principal: a.principal,
        ticket: a.ticket,
        modelo: a.modelo,
        esfuerzo: a.esfuerzo,
        estado: a.estado,
        herramientas: a.herramientas,
        descripcion: a.descripcion === null ? null : recortar(a.descripcion),
        llamadas: llamadasOrdenadas(a.llamadas),
      }));
    const entregas = todos.filter(
      (a) => !a.principal && a.estado === "termino" && a.ticket !== null && estados.has(a.ticket),
    ).length;

    return {
      ...base,
      tramo,
      tickets,
      sesiones,
      entregas,
      esperaAlPo,
      consumo: { medido, restante },
      aviso,
    };
  });
  // Una delegación que nadie terminó no hace «en curso» a una feature ya hecha: con todos sus
  // tickets cerrados, sin sesiones vivas ni nada que espere al PO, sale del resumen. La de la
  // jornada vigente se queda siempre.
  const enCurso = features.filter(
    (f) =>
      f.feature === featureDeVigente ||
      f.aviso !== null ||
      f.tickets.pendientes + f.tickets.enCurso + f.tickets.awaitingUserTests > 0 ||
      f.sesiones.length > 0 ||
      f.esperaAlPo.length > 0,
  );
  return { features: enCurso };
}
