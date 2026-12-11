/**
 * La rama base del proyecto: de ella nacen los worktrees de ticket y la rama de trabajo de la
 * jornada autónoma, contra ella se integran y se quitan, contra ella mide la limpieza qué está
 * integrado y code-review su diff por defecto, y contra ella se mide lo que la rama de un ticket
 * cambió (hash de QA).
 *
 * Sale de `execution.base-branch` de `.valmen/config.yaml`; sin el archivo o sin la clave es `main`,
 * así que un proyecto que ya trabaja sobre `main` no declara nada.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { DEFAULT_BASE_BRANCH, parseConfig, readBaseBranch } from "@valmen/adapter";
import {
  EXIT_INVARIANT,
  decompositionTickets,
  fail,
  parseFeatureFrontmatter,
  previewTicketsYaml,
  toFailure,
} from "@valmen/core";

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

/** Lee un archivo de la base del proyecto sin tocar el árbol de trabajo; `null` si no está. */
function leerDeLaBase(root: string, base: string, ruta: string): string | null {
  try {
    return execFileSync("git", ["show", `${base}:${ruta}`], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

/**
 * La rama de la feature que lista al ticket en su grafo **de la base del proyecto**: el caso del
 * ticket anexado a la feature después de `feature branch`, que el árbol de trabajo (en la rama de
 * la feature) todavía no lista. Solo lectura de git; cualquier fallo es «no hay feature».
 */
function ramaDeFeatureEnLaBase(root: string, ticketId: string): string | null {
  const base = ramaBaseDelProyecto(root);
  try {
    const listado = execFileSync(
      "git",
      ["ls-tree", "--name-only", base, ".valmen/features/"],
      { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    for (const entrada of listado.split("\n").filter((l) => l.trim() !== "")) {
      const grafo = leerDeLaBase(root, base, `${entrada}/tickets.yaml`);
      if (grafo === null) continue;
      const vista = previewTicketsYaml(grafo, []);
      if (vista === null) continue;
      if (
        !decompositionTickets(vista.document.decomposition).some((t) => t.id === ticketId)
      )
        continue;
      const slug = entrada.split("/").pop() as string;
      const propia = readFeature(root, slug)?.row.branch;
      if (propia !== undefined) return propia;
      const texto = leerDeLaBase(root, base, `${entrada}/feature.md`);
      const rama = texto === null ? undefined : parseFeatureFrontmatter(texto)["branch"];
      return typeof rama === "string" ? rama : null;
    }
  } catch {
    return null;
  }
  return null;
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
  } else {
    const anexada = ramaDeFeatureEnLaBase(root, ticketId);
    if (anexada !== null) return anexada;
  }
  return ramaBaseDelProyecto(root);
}
