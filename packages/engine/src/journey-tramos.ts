/**
 * El plan de tramos de una feature (R-TRAMO-001, R-TRAMO-002).
 *
 * Una feature grande no cabe en una sola sesión del orquestador: se parte en tramos que caben en
 * el presupuesto (tickets, olas y tokens) sin romper dependencias ni separar tickets que tocan el
 * mismo archivo. `partirEnTramos` es pura; `planDeTramosDeFeature` la alimenta con el registro y
 * no escribe nada.
 */
import { EXIT_INVARIANT, fail, parseTicket } from "@valmen/core";

import { ordenDelGrafo } from "./delegation.js";
import { findTicket } from "./discovery.js";
import { readDecomposition } from "./materialize.js";
import { declaredFunctionalFiles } from "./references.js";
import { type AuthorizedProject } from "./project-resolution.js";

/** Estimación sin calibrar: la calibración con `fases.jsonl` es de otro ticket. */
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
    for (const d of dependencias.get(id) ?? []) if (dentro.has(d)) n = Math.max(n, calcular(d) + 1);
    nivel.set(id, n);
    return n;
  };
  const porNivel = new Map<number, number>();
  for (const id of ids) {
    const n = calcular(id);
    porNivel.set(n, (porNivel.get(n) ?? 0) + 1);
  }
  let olas = 0;
  for (const cuantos of porNivel.values()) olas += Math.ceil(cuantos / Math.max(1, concurrencia));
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
}): ParticionEnTramos {
  const { tickets, topes, concurrencia, tokensPorTicket } = request;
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
  for (const t of tickets) miembros.set(raiz(t.id), [...(miembros.get(raiz(t.id)) ?? []), t.id]);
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
      (n) => !puestos.has(n) && [...(previos.get(n) as Set<Nodo>)].every((p) => puestos.has(p)),
    );
    const siguiente = listos.sort((a, b) => a.clave - b.clave)[0];
    if (siguiente === undefined) fail("El grafo de tramos tiene un ciclo sin fundir.", EXIT_INVARIANT);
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
        avisos.push(`el sprint ${bloque[0]?.sprint} se corta entre los tramos ${desde} y ${hasta}`);
    }
  }
  cerrar();

  const tramos: Tramo[] = tramosIds.map((ids) => ({
    tickets: ids,
    olas: olasDe(ids, dependencias, concurrencia),
    tokens: ids.length * tokensPorTicket,
    sprints: [...new Set(ids.map((id) => sprintDe.get(id) as string))],
  }));
  return { tramos, avisos };
}

export interface OpcionesDePlanDeTramos {
  readonly topes?: Partial<TopesDeTramo>;
  readonly concurrencia: number;
  /** Deja los tickets cerrados en el plan para que el número de cada tramo no se corra (D-001). */
  readonly incluirCerrados?: boolean;
}

/** Lo que `journey plan --tramos` muestra: el plan de la feature, sin escribir nada. */
export function planDeTramosDeFeature(
  project: AuthorizedProject,
  slug: string,
  opciones: OpcionesDePlanDeTramos,
): { readonly total: number; readonly particion: ParticionEnTramos; readonly texto: string } {
  const sprints = new Map(
    readDecomposition(project.paths, slug).tickets.map((t) => [t.id, t.sprint] as const),
  );
  const entradas: TicketParaTramos[] = [];
  for (const pedido of ordenDelGrafo(project.paths, slug)) {
    const ubicado = findTicket(project.paths, pedido.id);
    let archivos: string[] = [];
    if (ubicado !== undefined) {
      const documento = parseTicket(ubicado.text);
      if (documento.fields.workflow_status === "closed" && opciones.incluirCerrados !== true)
        continue;
      archivos = declaredFunctionalFiles(documento, ubicado.absolutePath, project.root);
    }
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
  });
  return { total: entradas.length, particion, texto: renderPlanDeTramos(slug, entradas.length, particion) };
}

export function renderPlanDeTramos(
  slug: string,
  total: number,
  particion: ParticionEnTramos,
): string {
  const lineas = [`${slug}: ${total} tickets → ${particion.tramos.length} tramos`];
  particion.tramos.forEach((t, i) => {
    lineas.push(
      `Tramo ${i + 1}: ${t.tickets.length} tickets, ${t.olas} olas, ${t.tokens} tokens estimados, ` +
        `sprints ${t.sprints.join(", ")} — ${t.tickets.join(", ")}`,
    );
  });
  for (const aviso of particion.avisos) lineas.push(`Aviso: ${aviso}.`);
  lineas.push(`Estimación sin calibrar: ${TOKENS_POR_TICKET_POR_DEFECTO} tokens por ticket. Vista previa: no se escribió nada.`);
  return `${lineas.join("\n")}\n`;
}
