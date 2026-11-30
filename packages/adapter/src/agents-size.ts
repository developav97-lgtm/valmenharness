/**
 * El tamaño de lo que se carga entero —el `AGENTS.md` proyectado y cada skill
 * proyectada—, y el presupuesto que el proyecto le pone.
 *
 * `AGENTS.md` se carga entero en cada sesión y una skill entera cuando se invoca. Un documento que crece sin tope se
 * paga en cada conversación, y crece por acumulación —una regla más, un «Por qué»
 * más largo— sin que nadie decida que pese 54 KB. El presupuesto vuelve ese número
 * una decisión: el proyecto declara cuánto está dispuesto a cargar y `sync` avisa
 * cuando se pasa.
 *
 * Avisa y **no** bloquea: un documento pasado de tamaño sigue siendo el que el
 * proyecto declaró, y negarse a escribirlo dejaría a los agentes con el anterior.
 */
import { fail } from "@valmen/core";

import { type ConfigMap, readString } from "./config.js";

/** El menor presupuesto que se acepta, en bytes. */
export const AGENTS_MD_BUDGET_MIN = 1000;

/** El menor presupuesto de skill que se acepta, en bytes. */
export const SKILL_BUDGET_MIN = 1000;

/** El tamaño de un `AGENTS.md` proyectado. */
export interface AgentsMdSize {
  /** Bytes en UTF-8: lo que ocupa el archivo en disco. */
  readonly bytes: number;
  /**
   * Tokens estimados, `ceil(bytes / 4)`.
   *
   * Es una estimación y se muestra con `~`: no hay un tokenizador sin red, y lo que
   * importa es comparar un documento con él mismo antes y después, no el número
   * absoluto.
   */
  readonly estimatedTokens: number;
  /** El presupuesto declarado en bytes, o `null` si el proyecto no declara ninguno. */
  readonly budget: number | null;
  /** `true` si hay presupuesto y el documento lo supera. */
  readonly exceeded: boolean;
}

/**
 * Lee `agents-md-budget` de la configuración, en bytes.
 *
 * Sin la clave no hay presupuesto y no hay aviso. Un valor que no sea un entero de al
 * menos `AGENTS_MD_BUDGET_MIN` **falla**: un presupuesto mal escrito que se ignora
 * deja al proyecto creyendo que lo vigila.
 */
export function readAgentsMdBudget(config: ConfigMap): number | null {
  return leerPresupuesto(config, "agents-md-budget", AGENTS_MD_BUDGET_MIN, 24000);
}

/** El presupuesto de una clave, en bytes: `null` sin la clave, y falla si no es válido. */
function leerPresupuesto(
  config: ConfigMap,
  clave: string,
  minimo: number,
  ejemplo: number,
): number | null {
  const crudo = readString(config, clave, "");
  if (crudo === "") return null;

  const valor = /^\d+$/.test(crudo) ? Number(crudo) : Number.NaN;
  if (!Number.isSafeInteger(valor) || valor < minimo) {
    fail(
      `config.yaml: "${clave}" debe ser un entero de bytes de al menos ` +
        `${minimo} (por ejemplo ${ejemplo}); recibí «${crudo}».`,
    );
  }
  return valor;
}

/** La estimación de tokens del repositorio: un token cada cuatro bytes, redondeado hacia arriba. */
export function estimarTokens(bytes: number): number {
  return Math.ceil(bytes / 4);
}

/** Mide un `AGENTS.md` ya proyectado contra el presupuesto, si lo hay. */
export function measureAgentsMd(content: string, budget: number | null): AgentsMdSize {
  const bytes = Buffer.byteLength(content, "utf8");
  return {
    bytes,
    estimatedTokens: estimarTokens(bytes),
    budget,
    exceeded: budget !== null && bytes > budget,
  };
}

/** Un entero con espacios entre miles: 54425 → «54 425». */
function conMiles(valor: number): string {
  return String(valor).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** La línea que dice cuánto pesa el documento. */
export function describeAgentsMdSize(size: AgentsMdSize): string {
  const base = `${conMiles(size.bytes)} B (~${conMiles(size.estimatedTokens)} tokens)`;
  return size.budget === null ? base : `${base}, presupuesto ${conMiles(size.budget)} B`;
}

/**
 * El aviso cuando el documento pasa del presupuesto, o `null` si no lo pasa.
 *
 * Dice **cuánto** se pasa y **qué hacer**: un aviso que solo dijera «es grande»
 * obligaría a adivinar por dónde empezar a recortar.
 */
export function agentsMdWarning(size: AgentsMdSize): string | null {
  if (!size.exceeded || size.budget === null) return null;
  const sobra = size.bytes - size.budget;
  return (
    `AGENTS.md pasa del presupuesto: ${conMiles(size.bytes)} B (~${conMiles(size.estimatedTokens)} ` +
    `tokens) contra ${conMiles(size.budget)} B, ${conMiles(sobra)} B de más. ` +
    "Para bajarlo: encamina las reglas que solo aplican a un tipo de trabajo a sus skills " +
    "con `rules-to-skills` en .valmen/config.yaml, o acorta el texto de .valmen/rules/."
  );
}

/** El tope por defecto de `AGENTS.subagente.md`, en bytes. */
export const SUBAGENT_AGENTS_BUDGET_DEFAULT = 8000;

/** El menor tope de `AGENTS.subagente.md` que se acepta, en bytes. */
export const SUBAGENT_AGENTS_BUDGET_MIN = 1000;

/**
 * Lee `subagent-agents-budget`, en bytes: 8 000 sin la clave. Un valor que no sea un entero de
 * al menos 1 000 **falla** nombrando la clave, como los demás presupuestos.
 */
export function readSubagentBudget(config: ConfigMap): number {
  return (
    leerPresupuesto(
      config,
      "subagent-agents-budget",
      SUBAGENT_AGENTS_BUDGET_MIN,
      SUBAGENT_AGENTS_BUDGET_DEFAULT,
    ) ?? SUBAGENT_AGENTS_BUDGET_DEFAULT
  );
}

/** La línea de tamaño de `AGENTS.subagente.md`: dice «tope», no «presupuesto», que es el de `AGENTS.md`. */
export function describeSubagentAgentsSize(size: AgentsMdSize): string {
  const base = `${conMiles(size.bytes)} B (~${conMiles(size.estimatedTokens)} tokens)`;
  return size.budget === null ? base : `${base}, tope ${conMiles(size.budget)} B`;
}

/** El aviso de que `AGENTS.subagente.md` pasa de su tope, o `null`; dice cuánto y cómo bajarlo. */
export function subagentAgentsWarning(size: AgentsMdSize): string | null {
  if (!size.exceeded || size.budget === null) return null;
  return (
    `AGENTS.subagente.md pasa del tope: ${conMiles(size.bytes)} B (~${conMiles(size.estimatedTokens)} ` +
    `tokens) contra ${conMiles(size.budget)} B, ${conMiles(size.bytes - size.budget)} B de más. ` +
    "Para bajarlo: acorta los títulos de las secciones de .valmen/rules/ o sube " +
    "`subagent-agents-budget` en .valmen/config.yaml."
  );
}

/** Lee `skill-budget` de la configuración, en bytes: `null` sin la clave. */
export function readSkillBudget(config: ConfigMap): number | null {
  return leerPresupuesto(config, "skill-budget", SKILL_BUDGET_MIN, 6500);
}

/** El tamaño de una skill proyectada, con lo que hace falta para decir dónde recortar. */
export interface SkillSize extends AgentsMdSize {
  readonly id: string;
  /** `true` si la publica el harness (`origen: valmen`): `sync` reescribe su copia. */
  readonly publicada: boolean;
}

/** Mide una skill ya proyectada —con reglas encaminadas, marca y `local.md`— contra el presupuesto. */
export function measureSkill(
  id: string,
  content: string,
  publicada: boolean,
  budget: number | null,
): SkillSize {
  return { ...measureAgentsMd(content, budget), id, publicada };
}

/** El aviso de una skill que pasa del presupuesto, o `null`; dice cuánto y dónde recortar. */
export function skillWarning(size: SkillSize): string | null {
  if (!size.exceeded || size.budget === null) return null;
  const sobra = size.bytes - size.budget;
  const dondeRecortar = size.publicada
    ? `Es una skill publicada por el harness y \`sync\` reescribe su copia: recórtala en el catálogo del harness (skills/${size.id}/SKILL.md) y deja lo propio en .valmen/skills/${size.id}/local.md.`
    : `Para bajarla: acorta .valmen/skills/${size.id}/SKILL.md o lo propio en .valmen/skills/${size.id}/local.md.`;
  return (
    `La skill \`${size.id}\` pasa del presupuesto: ${conMiles(size.bytes)} B ` +
    `(~${conMiles(size.estimatedTokens)} tokens) contra ${conMiles(size.budget)} B, ` +
    `${conMiles(sobra)} B de más. ${dondeRecortar}`
  );
}
