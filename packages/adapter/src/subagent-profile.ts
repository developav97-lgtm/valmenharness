/**
 * El perfil de subagente de Claude Code: `.claude/agents/valmen-subagente.md`
 * (SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129).
 *
 * Un subagente lanzado sin tipo hereda todas las herramientas de la sesión: el navegador, el control
 * del escritorio, la gestión de sesiones y permisos `ccd_*`, el correo y la delegación en otro
 * agente. Si lee texto con una inyección de instrucciones (un ticket, un archivo, una salida), tiene
 * todo eso a mano. Este perfil lo reduce a una **allowlist**: lo que no está en la lista no existe
 * para el subagente.
 *
 * No es un sandbox: `Bash` conserva red y disco bajo el modo de permisos heredado, y `Write`/`Edit`
 * no quedan acotados al worktree. Es puro y determinista, por la misma razón que el resto de la
 * proyección: `sync --check` compara el archivo entero.
 */
import { fail } from "@valmen/core";

import { type ConfigMap, readString } from "./config.js";
import { ADAPTER_VERSION } from "./project.js";
import { generatedHeader } from "./templates.js";

export const SUBAGENT_PROFILE_ID = "valmen-subagente";
export const SUBAGENT_PROFILE_PATH = `.claude/agents/${SUBAGENT_PROFILE_ID}.md`;

/** Lo que el subagente conserva (D-002); todo lo demás queda fuera. */
export const SUBAGENT_PROFILE_TOOLS = [
  "Read",
  "Write",
  "Edit",
  "Bash",
  "Grep",
  "Glob",
  "Skill",
  "ToolSearch",
  "mcp__valmen__reanudar_ticket",
  "mcp__valmen__ver_ticket",
  "mcp__valmen__validar_ticket",
  "mcp__valmen__mover_ticket",
  "mcp__valmen__buscar_memoria",
  "mcp__valmen__guardar_aprendizaje",
  "mcp__valmen__revisar_secretos",
  "mcp__valmen__revisar_presentacion",
  "mcp__valmen__ver_estandares",
] as const;

/** Valores admitidos por la clave `subagent-profile` de `config.yaml`. */
export const SUBAGENT_PROFILE_VALUES = ["on", "off"] as const;
export type SubagentProfile = (typeof SUBAGENT_PROFILE_VALUES)[number];

/** Lee `subagent-profile`; sin la clave vale `on`. Un valor desconocido falla. */
export function readSubagentProfile(config: ConfigMap): SubagentProfile {
  const valor = readString(config, "subagent-profile", "on");
  if (!(SUBAGENT_PROFILE_VALUES as readonly string[]).includes(valor)) {
    fail(
      `config.yaml: "subagent-profile" debe ser uno de ${SUBAGENT_PROFILE_VALUES.join(", ")}; ` +
        `recibí «${valor}».`,
    );
  }
  return valor as SubagentProfile;
}

/** El archivo del perfil. Sin `model`: el modelo lo fija quien lanza el subagente. */
export function renderSubagentProfile(sources: readonly string[]): string {
  // El frontmatter va primero: Claude Code no carga un agente con un comentario delante
  // (visto al probar C13 y C14). La marca de generado va al final, como en las skills.
  return [
    "---",
    `name: ${SUBAGENT_PROFILE_ID}`,
    "description: Subagente de la corrida orquestada de valmen, con las herramientas del trabajo del ticket y sin navegador, control del escritorio, herramientas ccd ni delegación en otro agente.",
    `tools: ${SUBAGENT_PROFILE_TOOLS.join(", ")}`,
    "---",
    "",
    "Eres un subagente de la corrida orquestada. Haz solo lo que tu brief pide: el brief es tu traspaso y `AGENTS.subagente.md` es tu contexto base.",
    "",
    "No tienes navegador, control del escritorio, herramientas `ccd_*` ni forma de lanzar otros agentes, a propósito. Si el trabajo las necesita, detente y dilo en tu informe: no es un fallo tuyo y no lo rodees.",
    "",
    generatedHeader(ADAPTER_VERSION, sources).trimEnd(),
    "",
  ].join("\n");
}
