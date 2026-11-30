/**
 * La proyección completa del proyecto, en un solo sitio.
 *
 * Estaba dentro del comando `sync`. Vive en su propio módulo, y no en
 * `project.ts` ni en `agents.ts`, porque necesita a los dos y crearía un ciclo
 * de importaciones: `agents.ts` ya toma la versión del adaptador de
 * `project.ts`.
 *
 * Mission Control regenera los mismos archivos desde la app. Dos
 * orquestaciones distintas podrían producir un `AGENTS.md` distinto según quién
 * lo genere, que es exactamente lo que una proyección determinista existe para
 * impedir.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { fail } from "@valmen/core";

import { type ConfigMap, readList } from "./config.js";
import { readAgents, renderAllAgents } from "./agents.js";
import {
  type AgentsMdSize,
  agentsMdWarning,
  measureAgentsMd,
  readAgentsMdBudget,
  readSkillBudget,
  readSubagentBudget,
  measureSkill,
  skillWarning,
  subagentAgentsWarning,
} from "./agents-size.js";
import { SUBAGENT_AGENTS_PATH, projectSubagentAgentsMd } from "./subagent-agents.js";
import {
  SUBAGENT_PROFILE_PATH,
  readSubagentProfile,
  renderSubagentProfile,
} from "./subagent-profile.js";
import {
  CLAUDE_MD_PATH,
  CLAUDE_SETTINGS_PATH,
  OUTPUT_STYLE_PATH,
  WORKTREE_INCLUDE_PATH,
  claudeAllowConflicts,
  mergeClaudeMdBlock,
  mergeClaudeSettings,
  mergeWorktreeInclude,
  missingClaudeDenyRules,
  renderOutputStyle,
} from "./claude-code.js";
import {
  CODEX_RULES_PATH,
  OPENCODE_CONFIG_PATH,
  OPENCODE_JSONC_PATH,
  type DenyNotApplied,
  codexRulesText,
  denyNotApplied,
  mergeOpencodeDenyConfig,
  missingOpencodeDenyRules,
} from "./denied-clients.js";
import { CODEX_CONFIG_PATH, mergeCodexVerbosity, readCodexVerbosity } from "./verbosity.js";
import { loadProjectModel, projectAgentsMd } from "./project.js";
import {
  type SkillRuntime,
  RUNTIME_DIRS,
  SKILL_RUNTIME_IDS,
  readSkills,
  renderAllSkills,
  renderSkill,
  withRoutedRules,
} from "./skills.js";

/**
 * Los runtimes a los que este proyecto quiere proyectar.
 *
 * Sin declararlos, se proyecta a todos: es lo que espera quien adopta el harness
 * sin saber todavía con qué agentes va a trabajar, y no rompe nada. Un valor que
 * no corresponda a un runtime conocido **falla** en vez de ignorarse: un nombre
 * mal escrito que se descarta en silencio deja al usuario sin los archivos que
 * pidió y sin ninguna señal de por qué.
 */
function readRuntimes(config: ConfigMap): readonly SkillRuntime[] {
  const declarados = readList(config, "runtimes", SKILL_RUNTIME_IDS);
  if (declarados.length === 0) {
    fail(
      'config.yaml: "runtimes" no puede estar vacío; quite la clave para proyectar a todos.',
    );
  }

  return declarados.map((nombre) => {
    if (!SKILL_RUNTIME_IDS.includes(nombre as SkillRuntime)) {
      fail(
        `config.yaml: "${nombre}" no es un runtime conocido. ` +
          `Los que hay: ${SKILL_RUNTIME_IDS.join(", ")}.`,
      );
    }
    return nombre as SkillRuntime;
  });
}

/** El texto de un archivo, o `null` si no existe. */
function leerSiExiste(ruta: string): string | null {
  try {
    return readFileSync(ruta, "utf8");
  } catch {
    return null;
  }
}

/** Un archivo generado, con su ruta relativa a la raíz. */
export interface ProjectedFile {
  readonly path: string;
  readonly content: string;
}

/** La proyección completa del proyecto, calculada sin tocar el disco. */
export interface Projection {
  readonly files: readonly ProjectedFile[];
  /** Archivos que son fuente de la proyección, para el encabezado generado. */
  readonly sources: readonly string[];
  /** Cuántos archivos se generan por runtime de agente. */
  readonly byRuntime: Readonly<Record<SkillRuntime, number>>;
  /** Cuántas reglas del proyecto entraron en `AGENTS.md`. */
  readonly ruleCount: number;
  /**
   * Los conteos, por separado.
   *
   * `byRuntime` cuenta por prefijo de ruta y por eso mezcla agentes con skills:
   * los dos viven bajo `.codex/`, `.opencode/` y `.claude/`. Sirve para saber
   * cuántos archivos toca cada runtime, pero **no** para informar de cuántos
   * agentes se proyectaron, que es lo que se muestra. Confundirlos dio un
   * «agentes proyectados» que incluía las skills.
   */
  readonly agentCount: number;
  readonly skillCount: number;
  /**
   * Cuánto pesa el `AGENTS.md` proyectado y si pasa del presupuesto del proyecto
   * (`agents-md-budget`). Se mide aquí, sobre el contenido que se va a escribir, y
   * no en quien lo imprime: lo ven igual la CLI y Mission Control.
   */
  readonly agentsMd: AgentsMdSize;
  /**
   * Cuánto pesa `AGENTS.subagente.md` contra `subagent-agents-budget` (8 000 B por defecto).
   * `sync --check` falla si lo pasa; `sync` solo avisa.
   */
  readonly subagentAgentsMd: AgentsMdSize;
  /**
   * Las denegaciones del harness que `.claude/settings.json` no trae hoy en disco, para que
   * `sync --check` diga cuál falta (R-PER-003) y `sync` cuántas agregó. Vacío sin el runtime `claude`.
   */
  readonly claudeDenyMissing: readonly string[];
  /** Los patrones de OpenCode que `.opencode/opencode.json` no trae hoy. Vacío sin el runtime `opencode`. */
  readonly opencodeDenyMissing: readonly string[];
  /** Las reglas del harness que Codex u OpenCode no aplican, con su motivo. */
  readonly denyNotApplied: readonly DenyNotApplied[];
  /** Avisos de la proyección que no la impiden, como pasarse del presupuesto: el de `AGENTS.md` y, uno por skill, el de `skill-budget`. */
  readonly warnings: readonly string[];
}

/**
 * Calcula todos los archivos generados del proyecto.
 *
 * Estaba dentro del comando `sync`. Vive aquí porque Mission Control regenera
 * los mismos archivos desde la app: dos orquestaciones distintas podrían
 * producir un `AGENTS.md` distinto según quién lo genere, que es exactamente lo
 * que la proyección determinista existe para impedir.
 *
 * `configText` permite proyectar un texto que todavía no está en disco.
 */
export function projectFiles(
  root: string,
  projectName: string,
  configText?: string,
): Projection {
  const model = loadProjectModel(root, projectName, configText);
  const agents = readAgents(root);
  // Las reglas que `rules-to-skills` encamina entran aquí a sus skills, con la misma
  // función que usa el prompt MCP: lo que el archivo y el cliente leen no diverge.
  const skills = withRoutedRules(readSkills(root), model);

  // A qué runtimes se proyecta. Un proyecto que trabaja con un solo agente puede
  // declararlo y no recibir los archivos de los otros tres: mantener
  // configuraciones que nadie lee es ruido que se revisa en cada `git status`, y
  // en el caso de `.claude/` puede llegar a ser mucho ruido —el proyecto que
  // originó el harness tenía 235 MB de legado ahí dentro.
  const runtimes = readRuntimes(model.config);
  const enAlcance = (path: string): boolean =>
    runtimes.some((runtime) => path.startsWith(RUNTIME_DIRS[runtime]));

  // El documento, los agentes y las skills salen del mismo modelo, así que se
  // proyectan juntos: un `AGENTS.md` actualizado con agentes viejos sería
  // incoherente, y una skill que contradijera la regla del proyecto también.
  const sources = [
    ".valmen/config.yaml",
    ...model.rules.map((rule) => rule.source),
    ...agents.map((agent) => `.valmen/agents/${agent.id}.md`),
    ...skills.flatMap((skill) => [
      `.valmen/skills/${skill.id}/SKILL.md`,
      ...(skill.referencias ?? []).map(
        (referencia) => `.valmen/skills/${skill.id}/referencias/${referencia.nombre}`,
      ),
    ]),
  ];

  const agentsMd = projectAgentsMd(model);
  const size = measureAgentsMd(agentsMd, readAgentsMdBudget(model.config));
  const warning = agentsMdWarning(size);
  const subagentBudget = readSubagentBudget(model.config);
  const subagente = projectSubagentAgentsMd(model, subagentBudget);
  const subagentSize = measureAgentsMd(subagente.content, subagentBudget);
  const subagentWarning = subagentAgentsWarning(subagentSize);

  // Cada skill se mide como se escribe (reglas encaminadas, marca y `local.md`): el contenido
  // es el mismo en todo runtime, así que se mide una vez. Sin la clave no se mide nada.
  const topeSkill = readSkillBudget(model.config);
  const avisosDeSkills: string[] = [];
  if (topeSkill !== null) {
    for (const skill of skills) {
      const contenido = renderSkill(skill, runtimes[0] ?? "claude").content;
      const publicada = skill.origen === "valmen";
      const medida = measureSkill(skill.id, contenido, publicada, topeSkill);
      const aviso = skillWarning(medida);
      if (aviso !== null) avisosDeSkills.push(aviso);
    }
  }

  // Para Claude Code, el estilo de salida es un archivo propio; `settings.json`, `CLAUDE.md` y
  // `.worktreeinclude` se fusionan con lo que ya hay, porque también los escribe la persona.
  // `.claude/settings.local.json` no se lee ni se escribe: es de la persona y de su máquina.
  const settingsActual = runtimes.includes("claude")
    ? leerSiExiste(join(root, CLAUDE_SETTINGS_PATH))
    : null;
  const claudeCode: ProjectedFile[] = runtimes.includes("claude")
    ? [
        { path: OUTPUT_STYLE_PATH, content: renderOutputStyle() },
        { path: CLAUDE_SETTINGS_PATH, content: mergeClaudeSettings(settingsActual) },
        {
          path: CLAUDE_MD_PATH,
          content: mergeClaudeMdBlock(leerSiExiste(join(root, CLAUDE_MD_PATH))),
        },
        {
          path: WORKTREE_INCLUDE_PATH,
          content: mergeWorktreeInclude(leerSiExiste(join(root, WORKTREE_INCLUDE_PATH))),
        },
      ]
    : [];

  // Codex admite la verbosidad en la configuración del proyecto; OpenCode no.
  const verbosidad = readCodexVerbosity(model.config);
  const codex: ProjectedFile[] =
    runtimes.includes("codex") && verbosidad !== "off"
      ? [
          {
            path: CODEX_CONFIG_PATH,
            content: mergeCodexVerbosity(
              leerSiExiste(join(root, CODEX_CONFIG_PATH)),
              verbosidad,
            ),
          },
        ]
      : [];

  // Las denegaciones: Codex las lee de `.codex/rules/valmen.rules` (archivo del harness) y OpenCode
  // de `.opencode/opencode.json`, que se fusiona porque también lo escribe la persona. Con el JSONC
  // de la persona al lado no se escribe el `.json`: reescribirlo perdería los comentarios.
  const hayJsonc =
    runtimes.includes("opencode") && existsSync(join(root, OPENCODE_JSONC_PATH));
  const opencodeActual = runtimes.includes("opencode")
    ? leerSiExiste(join(root, OPENCODE_CONFIG_PATH))
    : null;
  const denegaciones: ProjectedFile[] = [
    ...(runtimes.includes("codex")
      ? [{ path: CODEX_RULES_PATH, content: codexRulesText() }]
      : []),
    ...(runtimes.includes("opencode") && !hayJsonc
      ? [{ path: OPENCODE_CONFIG_PATH, content: mergeOpencodeDenyConfig(opencodeActual) }]
      : []),
  ];

  // El perfil de subagente (Claude Code) se proyecta con la clave `subagent-profile` en `on`.
  const perfilSubagente: ProjectedFile[] =
    runtimes.includes("claude") && readSubagentProfile(model.config) === "on"
      ? [{ path: SUBAGENT_PROFILE_PATH, content: renderSubagentProfile(sources) }]
      : [];

  const files: ProjectedFile[] = [
    { path: "AGENTS.md", content: agentsMd },
    { path: SUBAGENT_AGENTS_PATH, content: subagente.content },
    ...claudeCode,
    ...perfilSubagente,
    ...codex,
    ...denegaciones,
    ...renderAllAgents(agents, sources).filter((file) => enAlcance(file.path)),
    ...renderAllSkills(skills).filter((file) => enAlcance(file.path)),
  ];

  return {
    files,
    sources,
    // Los conteos se **derivan** de la lista de runtimes y no se escriben a mano.
    // Escritos a mano se desincronizaron en cuanto se agregó `.agents/`: los
    // archivos se proyectaban bien y el informe no los nombraba, que es la peor
    // combinación —el trabajo hecho y el informe diciendo que no—.
    byRuntime: Object.fromEntries(
      SKILL_RUNTIME_IDS.map((runtime) => [
        runtime,
        files.filter((file) => file.path.startsWith(RUNTIME_DIRS[runtime])).length,
      ]),
    ) as Record<SkillRuntime, number>,
    ruleCount: model.rules.length,
    agentCount: agents.length,
    skillCount: skills.length,
    agentsMd: size,
    subagentAgentsMd: subagentSize,
    claudeDenyMissing: runtimes.includes("claude")
      ? missingClaudeDenyRules(settingsActual)
      : [],
    opencodeDenyMissing:
      runtimes.includes("opencode") && !hayJsonc
        ? missingOpencodeDenyRules(opencodeActual)
        : [],
    denyNotApplied: denyNotApplied(runtimes, opencodeActual, hayJsonc),
    warnings: [
      ...(warning === null ? [] : [warning]),
      ...(subagentWarning === null ? [] : [subagentWarning]),
      ...avisosDeSkills,
      ...(runtimes.includes("claude") ? claudeAllowConflicts(settingsActual) : []),
    ],
  };
}
