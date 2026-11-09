/**
 * El E2E propio de un ticket: se pide solo si el ticket lo declara y no se repite sobre el mismo
 * código (R-E2N-002, R-E2N-003).
 *
 * Un criterio con `<!-- verify: e2e-ambiente -->` declara que su ticket se prueba de punta a punta
 * en el ambiente. Con esa anotación, el siguiente paso del ticket y el de la jornada piden el E2E
 * y la evidencia `x-e2e`; sin ella no piden nada. Una `x-e2e` cuya referencia es `commit:<sha>`
 * sobre un commit con el mismo código que el árbol de trabajo sigue vigente: no se pide otra vez.
 *
 * Es de solo lectura: git solo se consulta, sin shell, y un fallo de git se trata como «no vigente».
 */
import { spawnSync } from "node:child_process";

import type { ParsedTicket } from "@valmen/core";
import { extractCriteriaSpecs } from "@valmen/gate";

import type { RegistryPaths } from "./discovery.js";
import { esRepositorioGit } from "./integration-commit.js";
import { KIND_E2E } from "./journey-report.js";

const SALIDA_MAXIMA = 256 * 1024 * 1024;
const REFERENCIA_COMMIT = /^commit:([0-9a-f]{7,40})$/i;

export interface E2EPropioPendiente {
  /** Las etiquetas `Cn` de los criterios que declaran `verify: e2e-ambiente`. */
  readonly criterios: readonly string[];
  /** Por qué no hay evidencia vigente. */
  readonly motivo: string;
}

interface SalidaDeGit {
  readonly status: number | null;
  readonly stdout: string;
}

function git(root: string, argumentos: readonly string[]): SalidaDeGit {
  const r = spawnSync("git", [...argumentos], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: SALIDA_MAXIMA,
  });
  return { status: r.error === undefined ? r.status : null, stdout: r.stdout ?? "" };
}

/** Los criterios que declaran `verify: e2e-ambiente`, con su etiqueta `Cn` (la del texto o su posición). */
export function criteriosE2EAmbiente(doc: ParsedTicket): string[] {
  const criterios = extractCriteriaSpecs(doc.sections["Criterios de aceptación"] ?? "");
  const etiquetas: string[] = [];
  criterios.forEach((criterio, indice) => {
    if (criterio.e2eAmbiente !== true) return;
    const propia = /^\s*(C\d+)\s*:/i.exec(criterio.text);
    etiquetas.push(propia?.[1] !== undefined ? propia[1].toUpperCase() : `C${indice + 1}`);
  });
  return etiquetas;
}

/** ¿Es la ruta parte del registro y no código? */
function esDelRegistro(ruta: string, paths: RegistryPaths): boolean {
  return (
    ruta === ".valmen.lock" ||
    ruta.startsWith(`${paths.ticketsDir}/`) ||
    ruta.startsWith(".valmen/")
  );
}

/**
 * `true` si el árbol de trabajo tiene el mismo código que el commit `sha` (D-001): sin `tickets/`,
 * `.valmen/` ni `.valmen.lock`, y sin archivos nuevos de código. `null` si git no pudo contestar.
 */
function mismoCodigo(paths: RegistryPaths, sha: string): boolean | null {
  const { root } = paths;
  const existe = git(root, ["rev-parse", "--verify", "-q", `${sha}^{commit}`]);
  if (existe.status !== 0) return null;
  const diff = git(root, [
    "diff",
    "--quiet",
    sha,
    "--",
    ".",
    `:(exclude)${paths.ticketsDir}`,
    ":(exclude).valmen",
    ":(exclude).valmen.lock",
  ]);
  if (diff.status === 1) return false;
  if (diff.status !== 0) return null;
  const nuevos = git(root, ["ls-files", "-z", "--others", "--exclude-standard"]);
  if (nuevos.status !== 0) return null;
  return !nuevos.stdout
    .split("\0")
    .filter((ruta) => ruta !== "")
    .some((ruta) => !esDelRegistro(ruta, paths));
}

/**
 * La primera evidencia `x-e2e` vigente (de la última a la primera), o `null` con el motivo.
 * Sin repositorio git cualquier `x-e2e` cuenta (D-003).
 */
export function evidenciaE2EVigente(
  paths: RegistryPaths,
  doc: ParsedTicket,
): { readonly evidencia: Record<string, unknown> } | { readonly motivo: string } {
  const e2e = (doc.blocks.Evidencia ?? []).filter((e) => e["kind"] === KIND_E2E);
  if (e2e.length === 0) return { motivo: "el ticket no tiene evidencia `x-e2e`" };

  const toplevel = git(paths.root, ["rev-parse", "--show-toplevel"]);
  if (toplevel.status !== 0 && !esRepositorioGit(paths.root)) {
    return { evidencia: e2e[e2e.length - 1] as Record<string, unknown> };
  }

  let motivo = "ninguna evidencia `x-e2e` cita `commit:<sha>`";
  for (let i = e2e.length - 1; i >= 0; i -= 1) {
    const evidencia = e2e[i] as Record<string, unknown>;
    const referencia = typeof evidencia["reference"] === "string" ? evidencia["reference"] : "";
    const coincidencia = REFERENCIA_COMMIT.exec(referencia.trim());
    if (coincidencia?.[1] === undefined) continue;
    const igual = mismoCodigo(paths, coincidencia[1]);
    if (igual === true) return { evidencia };
    motivo =
      igual === false
        ? `el código cambió desde el commit ${coincidencia[1]} de la última \`x-e2e\``
        : `git no resuelve el commit ${coincidencia[1]} de la \`x-e2e\``;
    // Solo la última con referencia válida explica el motivo; las anteriores se siguen probando.
  }
  return { motivo };
}

/** Lo que falta del E2E propio, o `null` si el ticket no lo declara o ya tiene evidencia vigente. */
export function e2ePropioPendiente(
  paths: RegistryPaths,
  doc: ParsedTicket,
): E2EPropioPendiente | null {
  const criterios = criteriosE2EAmbiente(doc);
  if (criterios.length === 0) return null;
  try {
    const vigente = evidenciaE2EVigente(paths, doc);
    if ("evidencia" in vigente) return null;
    return { criterios, motivo: vigente.motivo };
  } catch (caught) {
    return {
      criterios,
      motivo: `no se pudo leer la evidencia (${caught instanceof Error ? caught.message : String(caught)})`,
    };
  }
}

/** La frase del paso: qué criterios lo piden, por qué y el comando que anexa la evidencia. */
export function textoDelPasoE2EPropio(id: string, pendiente: E2EPropioPendiente): string {
  return (
    `Corre el E2E propio de ${id}: ${pendiente.criterios.join(", ")} declara` +
    `${pendiente.criterios.length === 1 ? "" : "n"} \`verify: e2e-ambiente\` y ${pendiente.motivo}. ` +
    `Anéxalo con \`valmen add-evidence --id ${id} --kind ${KIND_E2E} ` +
    "--description <ruta o pasos> --reference commit:<sha>`."
  );
}
