/**
 * La rama de integración de una feature: `feature/<persona>/<slug>` (R-RAMA-001).
 *
 * Nace de la rama base del proyecto, se anota en el frontmatter de la feature y desde entonces es
 * la base de los worktrees de sus tickets (`ramaBaseDelTicket`). El PR de la rama a `dev` no es de
 * este módulo.
 */
import { EXIT_HISTORY, EXIT_INVARIANT, fail } from "@valmen/core";

import { anotarRamaDeFeature, readFeature } from "./features.js";
import { ramaBaseDelProyecto } from "./rama-base.js";
import { type EjecutorDeGit } from "./integration-rules.js";
import { ejecutarGitDeWorktree } from "./worktree-git.js";

export interface RamaDeFeatureRequest {
  readonly root: string;
  readonly slug: string;
  /** La persona de `whoami`; se usa solo si la feature no declara `owner`. */
  readonly persona?: string | undefined;
  readonly git?: EjecutorDeGit | undefined;
}

/** Crea la rama de la feature desde la base del proyecto y la anota. Devuelve su nombre. */
export function crearRamaDeFeature(request: RamaDeFeatureRequest): string {
  const { root, slug, git } = request;
  const leida = readFeature(root, slug);
  if (leida === null) fail(`No existe la feature "${slug}" en .valmen/features/.`);
  if (leida.row.invalid !== null) {
    fail(`La feature "${slug}" no es válida: ${leida.row.invalid}`);
  }
  if (leida.row.branch !== undefined) {
    fail(`La feature "${slug}" ya declara la rama ${leida.row.branch}.`, EXIT_HISTORY);
  }
  const persona = leida.row.owner ?? request.persona;
  if (persona === undefined || persona === "") {
    fail(
      `No hay persona para la rama de "${slug}": la feature no declara owner y whoami no se resolvió ` +
        "(declárala en `people:` de config.yaml o configura user.email en git).",
      EXIT_INVARIANT,
    );
  }

  const rama = `feature/${persona}/${slug}`;
  const base = ramaBaseDelProyecto(root);
  const existe = ejecutarGitDeWorktree(root, ["branch", "--list", rama], git, base);
  if (existe.status === 0 && existe.stdout.trim() !== "") {
    fail(`La rama ${rama} ya existe: no se sobrescribe.`, EXIT_HISTORY);
  }
  const creada = ejecutarGitDeWorktree(root, ["branch", rama, base], git, base);
  if (creada.status !== 0) {
    fail(`git branch ${rama} ${base} falló: ${creada.stderr.trim()}`, EXIT_INVARIANT);
  }
  anotarRamaDeFeature(root, slug, rama);
  return rama;
}
