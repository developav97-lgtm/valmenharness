/**
 * El plan de tramos de una feature (R-TRAMO-001, R-TRAMO-002).
 *
 * Una feature grande no cabe en una sola sesión del orquestador: se parte en tramos que caben en
 * el presupuesto (tickets, olas y tokens) sin romper dependencias ni separar tickets que tocan el
 * mismo archivo. `partirEnTramos` es pura; `planDeTramosDeFeature` la alimenta con el registro y
 * no escribe nada.
 */
import { join } from "node:path";

import {
  EXIT_INVARIANT,
  EXIT_SCHEMA,
  TicketError,
  atomicWrite,
  fail,
  parseTicket,
} from "@valmen/core";

import { ordenDelGrafo } from "./delegation.js";
import { findTicket } from "./discovery.js";
import { JOURNEY_ID_RE, readJourneys } from "./journeys.js";
import {
  type Calibracion,
  type EstimacionDeTicket,
  calibrarPorTipo,
  estimacionDeTicket,
  leerMuestrasDeCalibracion,
} from "./journey-tramos-calibracion.js";
import { readDecomposition } from "./materialize.js";
import { declaredFunctionalFiles } from "./references.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { type WorktreeDeGit, listarWorktreesDeGit } from "./journey-wave.js";
import {
  type DisponibilidadDeTramo,
  disponibilidadDeTramo,
  lineasDeDisponibilidad,
} from "./tramo-dependencias.js";

/** El tope sigue en tokens del orquestador, sin calibrar: su medición es de otro ticket (D-001). */
export const TOKENS_POR_TICKET_POR_DEFECTO = 25000;

export interface TopesDeTramo {
  readonly tickets: number;
  readonly olas: number;
  readonly tokens: number;
}

export const TOPES_DE_TRAMO_POR_DEFECTO: TopesDeTramo = {
  tickets: 12,
  olas: 3,
  tokens: 350000,
};

export interface TicketParaTramos {
  readonly id: string;
  readonly dependsOn: readonly string[];
  readonly sprint: string;
  readonly archivos: readonly string[];
}

export interface Tramo {
  readonly tickets: readonly string[];
  readonly olas: number;
  readonly tokens: number;
  readonly sprints: readonly string[];
  /** Estimaciones calibradas de los subagentes (R-TRAMO-003). */
  readonly duracionMs: number;
  readonly tokensSubagentes: number;
  /** `null` si algún ticket del tramo no tiene USD calibrado. */
  readonly costeUsd: number | null;
  /** `true` si todos los tickets del tramo se estimaron con muestras de su tipo. */
  readonly calibrado: boolean;
}

export interface ParticionEnTramos {
  readonly tramos: readonly Tramo[];
  readonly avisos: readonly string[];
}

interface Nodo {
  readonly clave: number;
  readonly sprint: string;
  readonly tickets: readonly string[];
}

/** Las olas de un conjunto: sus niveles de dependencia internos, cada uno partido por `concurrencia`. */
function olasDe(
  ids: readonly string[],
  dependencias: ReadonlyMap<string, readonly string[]>,
  concurrencia: number,
): number {
  const dentro = new Set(ids);
  const nivel = new Map<string, number>();
  const calcular = (id: string): number => {
    const previo = nivel.get(id);
    if (previo !== undefined) return previo;
    nivel.set(id, 0); // corta un ciclo imposible: los ciclos ya están fundidos en un nodo
    let n = 0;
    for (const d of dependencias.get(id) ?? [])
      if (dentro.has(d)) n = Math.max(n, calcular(d) + 1);
    nivel.set(id, n);
    return n;
  };
  const porNivel = new Map<number, number>();
  for (const id of ids) {
    const n = calcular(id);
    porNivel.set(n, (porNivel.get(n) ?? 0) + 1);
  }
  let olas = 0;
  for (const cuantos of porNivel.values())
    olas += Math.ceil(cuantos / Math.max(1, concurrencia));
  return olas;
}

/**
 * Parte los tickets (en el orden de los sprints del grafo) en tramos.
 *
 * Agrupa con unión-búsqueda los que comparten un archivo, funde los grupos con dependencias
 * cruzadas en ciclo, ordena topológicamente y empaqueta: un sprint que cabe en el resto del tramo
 * entra entero; uno que no cabe abre tramo; uno que no cabe ni en un tramo vacío se corta nodo a nodo.
 */
export function partirEnTramos(request: {
  readonly tickets: readonly TicketParaTramos[];
  readonly topes: TopesDeTramo;
  readonly concurrencia: number;
  readonly tokensPorTicket: number;
  readonly estimaciones?: ReadonlyMap<string, EstimacionDeTicket>;
}): ParticionEnTramos {
  const { tickets, topes, concurrencia, tokensPorTicket, estimaciones } = request;
  const orden = new Map(tickets.map((t, i) => [t.id, i]));
  const sprintDe = new Map(tickets.map((t) => [t.id, t.sprint]));
  const dependencias = new Map(
    tickets.map((t) => [t.id, t.dependsOn.filter((d) => orden.has(d))] as const),
  );

  // (a) Unión-búsqueda por archivo compartido.
  const padre = new Map(tickets.map((t) => [t.id, t.id]));
  const raiz = (id: string): string => {
    let actual = id;
    while (padre.get(actual) !== actual) actual = padre.get(actual) as string;
    padre.set(id, actual);
    return actual;
  };
  const unir = (a: string, b: string): void => {
    const ra = raiz(a);
    const rb = raiz(b);
    if (ra === rb) return;
    // La raíz es siempre el de menor orden, para que el resultado no dependa del recorrido.
    if ((orden.get(ra) as number) < (orden.get(rb) as number)) padre.set(rb, ra);
    else padre.set(ra, rb);
  };
  const dueño = new Map<string, string>();
  for (const t of tickets) {
    for (const archivo of t.archivos) {
      const previo = dueño.get(archivo);
      if (previo === undefined) dueño.set(archivo, t.id);
      else unir(previo, t.id);
    }
  }

  // (b) Los ciclos entre grupos se funden (componentes fuertemente conexos, Tarjan).
  const aristas = new Map<string, Set<string>>();
  for (const t of tickets) {
    const origen = raiz(t.id);
    for (const d of dependencias.get(t.id) ?? []) {
      const destino = raiz(d);
      if (destino === origen) continue;
      aristas.set(origen, (aristas.get(origen) ?? new Set()).add(destino));
    }
  }
  const raices = [...new Set(tickets.map((t) => raiz(t.id)))];
  let contador = 0;
  const indice = new Map<string, number>();
  const bajo = new Map<string, number>();
  const pila: string[] = [];
  const enPila = new Set<string>();
  const visitar = (v: string): void => {
    indice.set(v, contador);
    bajo.set(v, contador);
    contador += 1;
    pila.push(v);
    enPila.add(v);
    for (const w of aristas.get(v) ?? []) {
      if (!indice.has(w)) {
        visitar(w);
        bajo.set(v, Math.min(bajo.get(v) as number, bajo.get(w) as number));
      } else if (enPila.has(w)) {
        bajo.set(v, Math.min(bajo.get(v) as number, indice.get(w) as number));
      }
    }
    if (bajo.get(v) === indice.get(v)) {
      let w: string;
      do {
        w = pila.pop() as string;
        enPila.delete(w);
        if (w !== v) unir(w, v);
      } while (w !== v);
    }
  };
  for (const r of raices) if (!indice.has(r)) visitar(r);

  const miembros = new Map<string, string[]>();
  for (const t of tickets)
    miembros.set(raiz(t.id), [...(miembros.get(raiz(t.id)) ?? []), t.id]);
  const nodos: Nodo[] = [...miembros.entries()].map(([r, ids]) => ({
    clave: orden.get(r) as number,
    sprint: sprintDe.get(r) as string,
    tickets: ids,
  }));
  const nodoDe = new Map<string, Nodo>();
  for (const n of nodos) for (const id of n.tickets) nodoDe.set(id, n);

  // (c) Orden topológico; entre los disponibles, el primero en el orden de los sprints.
  const previos = new Map<Nodo, Set<Nodo>>();
  for (const n of nodos) {
    const set = new Set<Nodo>();
    for (const id of n.tickets)
      for (const d of dependencias.get(id) ?? []) {
        const otro = nodoDe.get(d) as Nodo;
        if (otro !== n) set.add(otro);
      }
    previos.set(n, set);
  }
  const ordenados: Nodo[] = [];
  const puestos = new Set<Nodo>();
  while (ordenados.length < nodos.length) {
    const listos = nodos.filter(
      (n) =>
        !puestos.has(n) && [...(previos.get(n) as Set<Nodo>)].every((p) => puestos.has(p)),
    );
    const siguiente = listos.sort((a, b) => a.clave - b.clave)[0];
    if (siguiente === undefined)
      fail("El grafo de tramos tiene un ciclo sin fundir.", EXIT_INVARIANT);
    ordenados.push(siguiente);
    puestos.add(siguiente);
  }

  // (d) Empaquetado.
  const excede = (ids: readonly string[]): boolean =>
    ids.length > topes.tickets ||
    ids.length * tokensPorTicket > topes.tokens ||
    olasDe(ids, dependencias, concurrencia) > topes.olas;
  const avisos: string[] = [];
  const tramosIds: string[][] = [];
  let actual: string[] = [];
  const cerrar = (): void => {
    if (actual.length > 0) tramosIds.push(actual);
    actual = [];
  };
  const poner = (nodos: readonly Nodo[]): void => {
    for (const n of nodos) {
      if (excede([...actual, ...n.tickets])) cerrar();
      actual.push(...n.tickets);
      if (excede(actual)) {
        avisos.push(
          `el grupo de ${n.tickets.join(", ")} pasa el tope y va solo en el tramo ${tramosIds.length + 1}`,
        );
        cerrar();
      }
    }
  };

  // Los bloques de sprint: nodos consecutivos con el mismo sprint.
  const bloques: Nodo[][] = [];
  for (const n of ordenados) {
    const ultimo = bloques[bloques.length - 1];
    if (ultimo !== undefined && ultimo[0]?.sprint === n.sprint) ultimo.push(n);
    else bloques.push([n]);
  }
  for (const bloque of bloques) {
    const ids = bloque.flatMap((n) => n.tickets);
    if (!excede([...actual, ...ids])) {
      actual.push(...ids);
    } else if (!excede(ids)) {
      cerrar();
      actual.push(...ids);
    } else {
      const desde = tramosIds.length + 1;
      poner(bloque);
      const hasta = tramosIds.length + (actual.length > 0 ? 1 : 0);
      if (hasta > desde)
        avisos.push(
          `el sprint ${bloque[0]?.sprint} se corta entre los tramos ${desde} y ${hasta}`,
        );
    }
  }
  cerrar();

  const tramos: Tramo[] = tramosIds.map((ids) => {
    const suyas = ids.map((id) => estimaciones?.get(id));
    let costeUsd: number | null = 0;
    for (const e of suyas)
      costeUsd =
        e === undefined || e.costeUsd === null || costeUsd === null
          ? null
          : costeUsd + e.costeUsd;
    return {
      tickets: ids,
      olas: olasDe(ids, dependencias, concurrencia),
      tokens: ids.length * tokensPorTicket,
      sprints: [...new Set(ids.map((id) => sprintDe.get(id) as string))],
      duracionMs: suyas.reduce((s, e) => s + (e?.duracionMs ?? 0), 0),
      tokensSubagentes: suyas.reduce((s, e) => s + (e?.tokensSubagentes ?? 0), 0),
      costeUsd,
      calibrado: suyas.every((e) => e?.calibrado === true),
    };
  });
  return { tramos, avisos };
}

export interface OpcionesDePlanDeTramos {
  readonly topes?: Partial<TopesDeTramo>;
  readonly concurrencia: number;
  /** Deja los tickets cerrados en el plan para que el número de cada tramo no se corra (D-001). */
  readonly incluirCerrados?: boolean;
  /** Los worktrees de git ya leídos; sin ellos se leen. Costura de prueba. */
  readonly worktrees?: readonly WorktreeDeGit[];
}

export interface PlanDeTramosJson {
  readonly esquema: 1;
  readonly feature: string;
  readonly total: number;
  readonly tramos: readonly {
    readonly numero: number;
    readonly tickets: readonly string[];
    readonly olas: number;
    readonly tokens: number;
    readonly duracionMs: number;
    readonly tokensSubagentes: number;
    readonly costeUsd: number | null;
    readonly calibrado: boolean;
    readonly sprints: readonly string[];
    /** Tickets que pueden empezar: sus dependencias están entregadas e integradas (R-DEP-001). */
    readonly listos?: readonly { readonly ticketId: string; readonly dependencias: readonly string[] }[];
    /** Tickets que esperan, con lo que falta: integrar o entregar (R-DEP-002). */
    readonly enEspera?: readonly {
      readonly ticketId: string;
      readonly falta: "entregar" | "integrar";
      readonly dependencias: readonly string[];
    }[];
  }[];
  readonly avisos: readonly string[];
  readonly calibracion: Calibracion;
}

/** Lo que `journey plan --tramos` muestra: el plan de la feature, sin escribir nada. */
export function planDeTramosDeFeature(
  project: AuthorizedProject,
  slug: string,
  opciones: OpcionesDePlanDeTramos,
): {
  readonly total: number;
  readonly particion: ParticionEnTramos;
  readonly texto: string;
  readonly json: PlanDeTramosJson;
} {
  const grafo = readDecomposition(project.paths, slug).tickets;
  const sprints = new Map(grafo.map((t) => [t.id, t.sprint] as const));
  const tamaños = new Map(grafo.map((t) => [t.id, t] as const));
  const calibracion = calibrarPorTipo(
    leerMuestrasDeCalibracion(project.paths, project.root),
  );
  const estimaciones = new Map<string, EstimacionDeTicket>();
  const tiposSinMediciones = new Set<string>();
  const entradas: TicketParaTramos[] = [];
  for (const pedido of ordenDelGrafo(project.paths, slug)) {
    const ubicado = findTicket(project.paths, pedido.id);
    let archivos: string[] = [];
    let type = pedido.id.split("-")[0] ?? "";
    if (ubicado !== undefined) {
      const documento = parseTicket(ubicado.text);
      if (
        documento.fields.workflow_status === "closed" &&
        opciones.incluirCerrados !== true
      )
        continue;
      archivos = declaredFunctionalFiles(documento, ubicado.absolutePath, project.root);
      const declarado = documento.fields.type;
      if (typeof declarado === "string" && declarado !== "") type = declarado;
    }
    const tamaño = tamaños.get(pedido.id);
    const estimacion = estimacionDeTicket(calibracion, {
      type,
      estimatedLines: tamaño?.estimatedLines,
      estimatedCriteria: tamaño?.estimatedCriteria,
    });
    estimaciones.set(pedido.id, estimacion);
    if (!estimacion.calibrado) tiposSinMediciones.add(type);
    entradas.push({
      id: pedido.id,
      dependsOn: pedido.dependsOn,
      sprint: sprints.get(pedido.id) ?? "",
      archivos,
    });
  }
  // El orden de entrada es el de los sprints del grafo, no el de las dependencias.
  const orden = [...sprints.keys()];
  entradas.sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id));
  const particion = partirEnTramos({
    tickets: entradas,
    topes: { ...TOPES_DE_TRAMO_POR_DEFECTO, ...opciones.topes },
    concurrencia: opciones.concurrencia,
    tokensPorTicket: TOKENS_POR_TICKET_POR_DEFECTO,
    estimaciones,
  });
  const worktrees = opciones.worktrees ?? listarWorktreesDeGit(project.root).worktrees;
  const disponibilidad = particion.tramos.map((t) =>
    disponibilidadDeTramo(project, t.tickets, worktrees),
  );
  return {
    total: entradas.length,
    particion,
    texto: renderPlanDeTramos(
      slug,
      entradas.length,
      particion,
      [...tiposSinMediciones].sort(),
      disponibilidad,
    ),
    json: planDeTramosAJson(slug, entradas.length, particion, calibracion, disponibilidad),
  };
}

const duracionLegible = (ms: number): string => {
  const minutos = Math.round(ms / 60000);
  return `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
};

export function renderPlanDeTramos(
  slug: string,
  total: number,
  particion: ParticionEnTramos,
  tiposSinMediciones: readonly string[] = [],
  disponibilidad: readonly DisponibilidadDeTramo[] = [],
): string {
  const lineas = [`${slug}: ${total} tickets → ${particion.tramos.length} tramos`];
  particion.tramos.forEach((t, i) => {
    const usd = t.costeUsd === null ? "USD sin dato" : `USD ${t.costeUsd.toFixed(2)}`;
    lineas.push(
      `Tramo ${i + 1}: ${t.tickets.length} tickets, ${t.olas} olas, ${t.tokens} tokens estimados, ` +
        `duración ≈ ${duracionLegible(t.duracionMs)}, ` +
        `costo ≈ ${Math.round(t.tokensSubagentes)} tokens de subagentes, ${usd}, ` +
        `sprints ${t.sprints.join(", ")} — ${t.tickets.join(", ")}`,
    );
    const d = disponibilidad[i];
    if (d === undefined) return;
    const { listos, enEspera } = lineasDeDisponibilidad(d, false);
    if (listos.length > 0) lineas.push(`  Listos: ${listos.join(" | ")}`);
    if (enEspera.length > 0) lineas.push(`  En espera: ${enEspera.join(" | ")}`);
  });
  for (const aviso of particion.avisos) lineas.push(`Aviso: ${aviso}.`);
  const sin = particion.tramos.flatMap((t, i) => (t.calibrado ? [] : [i + 1]));
  if (sin.length > 0)
    lineas.push(
      `Estimados sin calibración: tramos ${sin.join(", ")} (tipos sin mediciones: ${tiposSinMediciones.join(", ")}).`,
    );
  lineas.push(
    `Tokens del tope: ${TOKENS_POR_TICKET_POR_DEFECTO} por ticket, sin calibrar: el consumo del orquestador todavía no se mide. Vista previa: no se escribió nada.`,
  );
  return `${lineas.join("\n")}\n`;
}

export function planDeTramosAJson(
  slug: string,
  total: number,
  particion: ParticionEnTramos,
  calibracion: Calibracion,
  disponibilidad: readonly DisponibilidadDeTramo[] = [],
): PlanDeTramosJson {
  return {
    esquema: 1,
    feature: slug,
    total,
    tramos: particion.tramos.map((t, i) => ({
      numero: i + 1,
      tickets: t.tickets,
      olas: t.olas,
      tokens: t.tokens,
      duracionMs: t.duracionMs,
      tokensSubagentes: t.tokensSubagentes,
      costeUsd: t.costeUsd,
      calibrado: t.calibrado,
      sprints: t.sprints,
      ...(disponibilidad[i] === undefined
        ? {}
        : {
            listos: disponibilidad[i]!.listos.map((x) => ({
              ticketId: x.ticketId,
              dependencias: x.dependencias.map((d) => d.ticketId),
            })),
            enEspera: disponibilidad[i]!.enEspera.map((x) => ({
              ticketId: x.ticketId,
              falta: x.falta,
              dependencias: x.dependencias
                .filter((d) => d.falta !== null)
                .map((d) => d.ticketId),
            })),
          }),
    })),
    avisos: particion.avisos,
    calibracion,
  };
}

/** `plan --journey`: deja el plan en `.valmen/journeys/<JOR>/tramos.json` si la jornada existe. */
export function guardarPlanDeTramos(
  project: AuthorizedProject,
  journeyId: string,
  json: PlanDeTramosJson,
): string {
  if (!JOURNEY_ID_RE.test(journeyId))
    throw new TicketError(
      `El identificador de jornada «${journeyId}» no es válido.`,
      EXIT_SCHEMA,
    );
  if (!readJourneys(project).some((j) => j.journeyId === journeyId))
    throw new TicketError(
      `No existe la jornada ${journeyId} en el registro de jornadas.`,
      EXIT_SCHEMA,
    );
  const ruta = join(project.root, ".valmen", "journeys", journeyId, "tramos.json");
  atomicWrite(ruta, `${JSON.stringify(json, null, 2)}\n`);
  return ruta;
}
