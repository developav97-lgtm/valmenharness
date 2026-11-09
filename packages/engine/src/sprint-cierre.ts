/**
 * El cierre de un sprint de una feature (R-SPR-002, R-E2N-001).
 *
 * Un sprint está cerrado cuando todos sus tickets están entregados en el registro principal e
 * integrados en la rama base (la misma regla de dependencia cumplida de la ola). De cada sprint se
 * lee qué tickets abiertos aún no traen la suite completa (`x-suite`) ni el E2E del sprint
 * (`x-e2e-sprint`). Es solo lectura: la consulta no escribe en el registro ni corre git más que
 * para saber si una rama está integrada.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { decompositionTickets, parseTicket, previewTicketsYaml } from "@valmen/core";

import { ticketPathFor } from "./create.js";
import { evaluarDependenciaDelRegistro } from "./dependencias.js";
import { type RegistryPaths } from "./discovery.js";
import { resultadoDeSuite } from "./suite-sprint.js";

export const KIND_SUITE = "x-suite";
export const KIND_E2E_SPRINT = "x-e2e-sprint";

export interface SprintDeFeature {
  readonly slug: string;
  readonly id: string;
  /** La posición del sprint en el grafo, desde 0. */
  readonly indice: number;
  readonly tickets: readonly string[];
  /** Todos sus tickets entregados en el principal e integrados en la rama base. */
  readonly cerrado: boolean;
  /** Los tickets del sprint que no están `closed`. */
  readonly abiertos: readonly string[];
  /** Los abiertos sin `x-suite` o con la última en rojo. */
  readonly sinSuite: readonly string[];
  /** Los abiertos sin evidencia `x-e2e-sprint`. */
  readonly sinE2ESprint: readonly string[];
}

export interface LecturaDeSprints {
  /** El `workflow_status` en el registro principal, o `null` si el ticket no existe. */
  estado(id: string): string | null;
  ramaBase(): string;
  /** Los tipos de la evidencia del ticket; vacío si no se puede leer. */
  tipos(id: string): readonly string[];
  /** La última `x-suite` del ticket existe y no está en rojo (la libre cuenta como verde). */
  suiteEnVerde(id: string): boolean;
}

/** Los sprints del grafo de la feature, en su orden; vacío si el grafo no se puede leer. */
export function sprintsDeFeature(
  root: string,
  slug: string,
  lectura: LecturaDeSprints,
): SprintDeFeature[] {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "features", slug, "tickets.yaml"), "utf8");
  } catch {
    return [];
  }
  const vista = previewTicketsYaml(texto, []);
  if (vista === null) return [];
  const todos = decompositionTickets(vista.document.decomposition);

  return vista.document.decomposition.sprints.map((sprint, indice) => {
    const tickets = todos.filter((t) => t.sprint === sprint.id).map((t) => t.id);
    const cerrado =
      tickets.length > 0 &&
      tickets.every(
        (id) =>
          evaluarDependenciaDelRegistro({
            raiz: root,
            ramaBase: lectura.ramaBase(),
            ticketId: id,
            estadoPrincipal: lectura.estado(id),
          }).cumplida,
      );
    const abiertos = tickets.filter((id) => lectura.estado(id) !== "closed");
    return Object.freeze({
      slug,
      id: sprint.id,
      indice,
      tickets: Object.freeze(tickets),
      cerrado,
      abiertos: Object.freeze(abiertos),
      sinSuite: Object.freeze(abiertos.filter((id) => !lectura.suiteEnVerde(id))),
      sinE2ESprint: Object.freeze(
        abiertos.filter((id) => !lectura.tipos(id).includes(KIND_E2E_SPRINT)),
      ),
    });
  });
}

/** `true` si el grafo trae sprints y todos están cerrados. */
export function grafoCerrado(sprints: readonly SprintDeFeature[]): boolean {
  return sprints.length > 0 && sprints.every((sprint) => sprint.cerrado);
}

/**
 * La lectura del registro con caché: los estados que el llamador ya tiene, la rama base (leída
 * solo si hace falta) y la evidencia de cada ticket, leída una vez.
 */
export function lecturaDelRegistro(
  paths: RegistryPaths,
  estados: ReadonlyMap<string, string>,
  ramaBase: () => string,
): LecturaDeSprints {
  const evidencias = new Map<string, readonly { kind: string; description: string }[]>();
  const evidenciaDe = (id: string): readonly { kind: string; description: string }[] => {
    if (!evidencias.has(id)) {
      try {
        const doc = parseTicket(readFileSync(ticketPathFor(paths, id), "utf8"));
        evidencias.set(
          id,
          (doc.blocks.Evidencia ?? []).map((e) => ({
            kind: String(e["kind"]),
            description: String(e["description"]),
          })),
        );
      } catch {
        evidencias.set(id, []);
      }
    }
    return evidencias.get(id) ?? [];
  };
  return {
    estado: (id) => estados.get(id) ?? null,
    ramaBase,
    tipos: (id) => evidenciaDe(id).map((e) => e.kind),
    suiteEnVerde: (id) => {
      const ultima = evidenciaDe(id)
        .filter((e) => e.kind === KIND_SUITE)
        .at(-1);
      return ultima !== undefined && resultadoDeSuite(ultima.description) === "verde";
    },
  };
}
