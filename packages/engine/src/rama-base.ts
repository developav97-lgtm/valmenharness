/**
 * La rama base del proyecto: de ella nacen los worktrees de ticket y la rama de trabajo de la
 * jornada autónoma, contra ella se integran y se quitan, contra ella mide la limpieza qué está
 * integrado y code-review su diff por defecto, y contra ella se mide lo que la rama de un ticket
 * cambió (hash de QA).
 *
 * Sale de `execution.base-branch` de `.valmen/config.yaml`; sin el archivo o sin la clave es `main`,
 * así que un proyecto que ya trabaja sobre `main` no declara nada.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { DEFAULT_BASE_BRANCH, parseConfig, readBaseBranch } from "@valmen/adapter";
import { EXIT_INVARIANT, fail, toFailure } from "@valmen/core";

import { readFeature } from "./features.js";
import { procedenciaDeTicket } from "./provenance.js";

export function ramaBaseDelProyecto(root: string): string {
  const ruta = join(root, ".valmen", "config.yaml");
  if (!existsSync(ruta)) return DEFAULT_BASE_BRANCH;
  try {
    return readBaseBranch(parseConfig(readFileSync(ruta, "utf8")));
  } catch (caught) {
    return fail(toFailure(caught).message, EXIT_INVARIANT);
  }
}

/**
 * La rama base de un ticket: la `branch` de su feature si la declara y, si no, la del proyecto.
 *
 * Un ticket sin feature, o de una feature sin rama, no cambia de comportamiento. Una feature
 * inválida no frena la creación del worktree: se cae a la base del proyecto, y `valmen feature
 * show` es quien dice qué le pasa.
 */
export function ramaBaseDelTicket(root: string, ticketId: string): string {
  const procedencia = procedenciaDeTicket(root, ticketId);
  if (procedencia !== null) {
    const rama = readFeature(root, procedencia.slug)?.row.branch;
    if (rama !== undefined) return rama;
  }
  return ramaBaseDelProyecto(root);
}
