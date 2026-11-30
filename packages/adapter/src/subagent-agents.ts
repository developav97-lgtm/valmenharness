/**
 * `AGENTS.subagente.md`: el contexto base corto de los subagentes de la corrida.
 *
 * `AGENTS.md` pesa decenas de KB y cada subagente lo carga entero aunque solo necesite la regla de
 * respuesta, lo que dice cada estándar y los comandos que va a correr. Este documento lleva
 * exactamente eso: el contrato de respuesta, una viñeta por sección de cada archivo de reglas, la
 * tabla de comandos y el puntero al texto completo. No lleva el flujo, los invariantes ni la
 * entrega —el brief del subagente ya trae lo suyo— ni el «Por qué» de los estándares.
 *
 * Es puro y determinista, por la misma razón que `projectAgentsMd`: `sync --check` compara el
 * archivo entero.
 */
import { ADAPTER_VERSION, type ProjectModel, type RuleFile } from "./project.js";
import { isStandardRule, routedRules } from "./rule-projection.js";
import {
  RESPONSE_CONTRACT_TEMPLATE,
  SUBAGENT_AGENTS_TITLE,
  SUBAGENT_COMMANDS,
  generatedHeader,
} from "./templates.js";

/** La ruta del archivo proyectado, relativa a la raíz. */
export const SUBAGENT_AGENTS_PATH = "AGENTS.subagente.md";

/** El tope de caracteres de una viñeta de regla. */
export const SUBAGENT_BULLET_MAX = 240;

/** Cuánto se dejó de la regla: sus viñetas completas o solo los títulos. */
export type SubagentLevel = "completo" | "titulos";

export interface SubagentAgents {
  readonly content: string;
  readonly nivel: SubagentLevel;
}

interface Seccion {
  readonly titulo: string;
  readonly resumen: string;
}

const CERCA = /^\s*(```|~~~)/;

/** El primer párrafo de un cuerpo, en una línea: sin cercos, encabezados ni la evidencia («Por qué»). */
function primerParrafo(lineas: readonly string[]): string {
  let cercado = false;
  let parrafo: string[] = [];
  for (const linea of lineas) {
    if (CERCA.test(linea)) {
      cercado = !cercado;
      continue;
    }
    if (cercado) continue;
    if (linea.trim() === "" || /^#{1,6}\s/.test(linea)) {
      if (parrafo.length > 0) break;
      continue;
    }
    if (/^\*\*(Por qué|Visto en|Cambio del)[^*]*:?\*\*/.test(linea.trim())) {
      if (parrafo.length > 0) break;
      continue;
    }
    parrafo.push(linea.trim());
  }
  return parrafo.join(" ").replace(/\s+/g, " ").trim();
}

/** Corta una viñeta al tope en una palabra entera y lo marca con «…». */
function acortar(titulo: string, resumen: string): string {
  const base = `**${titulo}:** `;
  const cabe = SUBAGENT_BULLET_MAX - base.length;
  if (resumen.length <= cabe) return `${base}${resumen}`;
  let corte = resumen.slice(0, Math.max(cabe - 1, 0));
  const espacio = corte.lastIndexOf(" ");
  if (espacio > 0 && resumen[corte.length] !== " ") corte = corte.slice(0, espacio);
  // No se deja un fragmento de código abierto.
  if ((corte.match(/`/g) ?? []).length % 2 === 1) corte = corte.slice(0, corte.lastIndexOf("`"));
  return `${base}${corte.trimEnd().replace(/[,;:—-]+$/, "")}…`;
}

/** Las secciones `##` de una regla y, aparte, el título `#` con su introducción. */
function seccionesDe(rule: RuleFile): { titulo: string; intro: string; secciones: Seccion[] } {
  const lineas = rule.content.replace(/\r\n/g, "\n").split("\n");
  let titulo = rule.name;
  const introLineas: string[] = [];
  const secciones: Seccion[] = [];
  let actual: { titulo: string; cuerpo: string[] } | null = null;
  let cercado = false;

  const cerrar = (): void => {
    if (actual !== null) {
      secciones.push({ titulo: actual.titulo, resumen: primerParrafo(actual.cuerpo) });
    }
  };

  for (const linea of lineas) {
    if (CERCA.test(linea)) cercado = !cercado;
    const h1 = !cercado ? /^#\s+(.+?)\s*$/.exec(linea) : null;
    const h2 = !cercado ? /^##\s+(.+?)\s*$/.exec(linea) : null;
    if (h1 !== null && actual === null && introLineas.length === 0 && titulo === rule.name) {
      titulo = (h1[1] as string).trim();
    } else if (h2 !== null) {
      cerrar();
      actual = { titulo: (h2[1] as string).trim(), cuerpo: [] };
    } else if (actual === null) {
      introLineas.push(linea);
    } else {
      actual.cuerpo.push(linea);
    }
  }
  cerrar();
  return { titulo, intro: primerParrafo(introLineas), secciones };
}

function nombreDeSeccion(rule: RuleFile, titulo: string): string {
  if (isStandardRule(rule)) {
    const area = rule.name.replace(/^estandares-/, "");
    return /^Est[aá]ndares/i.test(titulo) ? titulo : `Estándares de ${area}`;
  }
  return titulo;
}

function tabla(): string {
  return [
    "## Comandos que usarás",
    "",
    "| Comando | Para qué |",
    "| --- | --- |",
    ...SUBAGENT_COMMANDS.map((c) => `| \`${c.comando}\` | ${c.paraQue} |`),
    "",
  ].join("\n");
}

function render(model: ProjectModel, nivel: SubagentLevel): string {
  const sources = [".valmen/config.yaml", ...model.rules.map((rule) => rule.source)];
  const partes: string[] = [
    generatedHeader(ADAPTER_VERSION, sources),
    `# ${SUBAGENT_AGENTS_TITLE} — ${model.name}\n`,
    RESPONSE_CONTRACT_TEMPLATE,
  ];

  const encaminadas = routedRules(model.config);
  for (const rule of model.rules) {
    if ((encaminadas[rule.name] ?? []).length > 0) continue;
    const { titulo, intro, secciones } = seccionesDe(rule);
    const lineas: string[] = [];
    if (nivel === "completo") {
      if (intro !== "" && !isStandardRule(rule)) lineas.push(`- ${acortar("Alcance", intro)}`);
      for (const s of secciones) {
        lineas.push(`- ${s.resumen === "" ? `**${s.titulo}**` : acortar(s.titulo, s.resumen)}`);
      }
    } else {
      for (const s of secciones) lineas.push(`- ${s.titulo}`);
      if (secciones.length === 0 && intro !== "") lineas.push(`- ${titulo}`);
    }
    if (lineas.length === 0) continue;
    partes.push(`## ${nombreDeSeccion(rule, titulo)}\n\n${lineas.join("\n")}\n`);
  }

  partes.push(tabla());
  partes.push(
    "## Dónde está el resto\n\n" +
      "El texto completo de cada regla y su «Por qué» están en `.valmen/rules/`; el flujo, los " +
      "invariantes y la entrega, en `AGENTS.md`. Se leen bajo demanda, no al arrancar.\n",
  );

  return partes.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

/**
 * Proyecta el contexto base del subagente.
 *
 * Escalera: las viñetas completas; si pasan del tope, solo los títulos con el puntero. Lo que
 * quede por encima del tope lo informa quien mide (`measureAgentsMd`), no esta función.
 */
export function projectSubagentAgentsMd(model: ProjectModel, budget: number): SubagentAgents {
  const completo = render(model, "completo");
  if (Buffer.byteLength(completo, "utf8") <= budget) return { content: completo, nivel: "completo" };
  return { content: render(model, "titulos"), nivel: "titulos" };
}
