/**
 * El brief de un ticket para un subagente de la corrida orquestada.
 *
 * Es el único contexto que recibe el subagente, así que es autocontenido: dónde trabaja, qué toca
 * hacer ahora (lo mismo que `valmen resume`), con qué modelo, qué compuertas corre, qué entrega y
 * qué no puede hacer. Es una consulta de solo lectura: no crea el worktree ni lanza al subagente.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  SUBAGENT_AGENTS_PATH,
  SUBAGENT_PROFILE_ID,
  SUBAGENT_PROFILE_PATH,
  parseConfig,
  readSubagentProfile,
  type ClienteDeSesion,
  type FaseDeSesion,
} from "@valmen/adapter";
import { parseTicket } from "@valmen/core";
import { extractCriteriaSpecs, partirComando } from "@valmen/gate";

import { codeReviewExigida, findTicket, type RegistryPaths } from "./discovery.js";
import { testCommands } from "./gate.js";
import { renderNextStep } from "./next-step.js";
import { type AuthorizedProject } from "./project-resolution.js";
import { buildResumeContext, renderFases, type ResumeContext } from "./resume.js";
import { worktreeDelTicket, type WorktreeSugerido } from "./journey-wave.js";
import { suiteCompletaDelProyecto } from "./suite-completa.js";

/** Estados desde los que un subagente puede arrancar. */
export const ESTADOS_LANZABLES = [
  "intake",
  "analyzed",
  "approved",
  "in_progress",
  "changes_requested",
] as const;

/** Los estados de la fase de implementación: el brief lleva el plan y los criterios (D-003). */
const ESTADOS_CON_TRASPASO: readonly string[] = [
  "approved",
  "in_progress",
  "changes_requested",
];

/** El tope de contexto del subagente, en miles de tokens: la mitad del relevo del orquestador (D-002). */
export const PRESUPUESTO_DE_CONTEXTO_K = 150;

/** La sección del ticket donde el subagente deja el relevo al agotar su presupuesto. */
export function seccionDelRelevo(estado: string): string {
  switch (estado) {
    case "intake":
      return "Diagnóstico";
    case "analyzed":
      return "Plan";
    default:
      return "Implementación";
  }
}

export interface CompuertaDelBrief {
  readonly fase: string;
  /** Los estados del ticket a los que aplica. */
  readonly estados: readonly string[];
  readonly comandos: readonly {
    readonly comando: string;
    readonly evaluador: string | null;
  }[];
  /** Por qué esta fase no lleva compuertas para el subagente, si no las lleva. */
  readonly nota: string | null;
  /** El comando que cierra la fase entera en un paso, o `null` si la fase no lo tiene. */
  readonly pasoCompuesto: string | null;
}

/** Las pruebas puntuales de un ticket: los comandos `test:` de sus criterios y lo que no se corre entero. */
export interface PruebasPuntuales {
  readonly comandos: readonly string[];
  /** Las ampliaciones prohibidas (módulo o app entera de un comando del ticket). */
  readonly ampliaciones: readonly string[];
}

export interface BriefDeSubagente {
  readonly ticketId: string;
  readonly titulo: string;
  readonly tipo: string;
  readonly modulo: string;
  readonly estado: string;
  readonly lanzable: boolean;
  readonly motivoNoLanzable: string | null;
  readonly worktree: WorktreeSugerido;
  /** El comando que el orquestador corre para crear el worktree; el subagente no lo corre. */
  readonly comandoWorktree: string;
  readonly raiz: string;
  /** De qué registro salen el estado y el siguiente paso: el del worktree del ticket o el principal. */
  readonly registro: { readonly origen: "worktree" | "principal"; readonly ruta: string };
  readonly resume: ResumeContext;
  /** La fase del estado, con su modelo, esfuerzo y alias de subagente. */
  readonly fase: FaseDeSesion | null;
  readonly skills: readonly string[];
  /**
   * El contexto base corto que el subagente lee en vez de `AGENTS.md` entero: `AGENTS.subagente.md`
   * si existe en el worktree o en la raíz, `null` si el proyecto no lo proyecta todavía.
   */
  readonly contextoBase: string | null;
  /**
   * El tipo con que se lanza el subagente (`valmen-subagente`, sin navegador ni herramientas ccd):
   * solo con el cliente `claude`, en análisis, plan o implementación, con el archivo proyectado y
   * la clave `subagent-profile` en `on`; `null` si no.
   */
  readonly tipoDeSubagente: string | null;
  readonly compuertas: readonly CompuertaDelBrief[];
  /**
   * El traspaso de la fase de implementación: el plan aprobado y los criterios, para que el
   * subagente no tenga que releerlos del ticket. `null` en las demás fases.
   */
  readonly traspaso: { readonly plan: string; readonly criterios: string } | null;
  /** Los comandos `test:` de los criterios, una vez cada uno; `null` fuera de la fase de implementación. */
  readonly pruebasPuntuales: PruebasPuntuales | null;
  /** El tope de contexto y dónde dejar el relevo; `null` si el ticket no es lanzable. */
  readonly presupuesto: { readonly k: number; readonly seccion: string } | null;
  readonly contratoDeEntrega: readonly string[];
  readonly prohibiciones: readonly string[];
  /** Solo en un ticket SECURITY: lo que queda para una persona. */
  readonly bloqueSecurity: readonly string[];
}

export interface ArmarBriefRequest {
  readonly project: AuthorizedProject;
  readonly ticketId: string;
  readonly cliente?: ClienteDeSesion | undefined;
}

/** Arma el brief; un ticket que no existe lanza un error que nombra el id. */
export function armarBriefDeSubagente(request: ArmarBriefRequest): BriefDeSubagente {
  const { project, ticketId } = request;
  const worktree = worktreeDelTicket(project.root, ticketId);
  // Un ticket que avanzó dentro de su worktree vive allí hasta integrarse: el estado y el paso salen de ese registro.
  const pathsDelWorktree: RegistryPaths = {
    root: worktree.ruta,
    ticketsDir: project.paths.ticketsDir,
  };
  const enWorktree = existsSync(worktree.ruta)
    ? findTicket(pathsDelWorktree, ticketId)
    : undefined;
  const ubicado = enWorktree ?? findTicket(project.paths, ticketId);
  if (ubicado === undefined) {
    throw new Error(`El ticket ${ticketId} no existe en el proyecto ${project.projectId}.`);
  }
  const pathsDelRegistro = enWorktree === undefined ? project.paths : pathsDelWorktree;
  const ticket = parseTicket(ubicado.text);
  const estado = ticket.fields.workflow_status as string;
  const resume = buildResumeContext(
    pathsDelRegistro,
    ticket,
    "compacto",
    request.cliente ?? "claude",
  );
  const motivoNoLanzable = motivoDeNoLanzable(estado);
  const esSecurity = ticket.fields.type === "SECURITY";
  const traspaso = ESTADOS_CON_TRASPASO.includes(estado)
    ? Object.freeze({
        plan: ticket.sections["Plan"].trim(),
        criterios: ticket.sections["Criterios de aceptación"].trim(),
      })
    : null;

  const pruebasPuntuales =
    traspaso === null
      ? null
      : pruebasPuntualesDe(traspaso.criterios, testCommands(project.root));

  return Object.freeze({
    ticketId,
    titulo: ticket.fields.title,
    tipo: ticket.fields.type,
    modulo: ticket.fields.module,
    estado,
    lanzable: motivoNoLanzable === null,
    motivoNoLanzable,
    worktree,
    comandoWorktree: `git -C ${project.root} worktree add -b ${worktree.rama} ${worktree.ruta}`,
    raiz: project.root,
    registro: Object.freeze(
      enWorktree === undefined
        ? { origen: "principal" as const, ruta: project.root }
        : { origen: "worktree" as const, ruta: worktree.ruta },
    ),
    resume,
    fase: resume.fases.fases.find((fase) => fase.fase === resume.fases.faseActual) ?? null,
    skills: resume.nextStep.skills,
    contextoBase:
      existsSync(join(worktree.ruta, SUBAGENT_AGENTS_PATH)) ||
      existsSync(join(project.root, SUBAGENT_AGENTS_PATH))
        ? SUBAGENT_AGENTS_PATH
        : null,
    tipoDeSubagente: tipoDeSubagente(
      project.root,
      worktree.ruta,
      request.cliente ?? "claude",
      resume.fases.faseActual,
    ),
    compuertas: compuertasPorFase(ticketId, codeReviewExigida(project.root)),
    traspaso,
    pruebasPuntuales,
    presupuesto:
      motivoNoLanzable === null
        ? Object.freeze({ k: PRESUPUESTO_DE_CONTEXTO_K, seccion: seccionDelRelevo(estado) })
        : null,
    contratoDeEntrega: contratoDeEntrega(),
    prohibiciones: prohibiciones(project.root, nombreDeLaSuite(project.root)),
    bloqueSecurity: esSecurity ? bloqueSecurity() : [],
  });
}

/** El perfil sin navegador aplica a las fases que escriben o razonan sobre el ticket, no a la verificación. */
const FASES_CON_PERFIL = ["analysis", "plan", "implementation"];

function tipoDeSubagente(
  raiz: string,
  worktree: string,
  cliente: ClienteDeSesion,
  fase: string | null,
): string | null {
  if (cliente !== "claude" || fase === null || !FASES_CON_PERFIL.includes(fase))
    return null;
  if (
    !existsSync(join(worktree, SUBAGENT_PROFILE_PATH)) &&
    !existsSync(join(raiz, SUBAGENT_PROFILE_PATH))
  ) {
    return null;
  }
  try {
    const texto = readFileSync(join(raiz, ".valmen", "config.yaml"), "utf8");
    if (readSubagentProfile(parseConfig(texto)) === "off") return null;
  } catch {
    // Sin config legible no hay clave que apague el perfil: vale el archivo proyectado.
  }
  return SUBAGENT_PROFILE_ID;
}

/** Marca dónde termina el texto común a todo ticket del proyecto y empieza lo propio del ticket. */
export const SEPARADOR_DEL_TICKET = "=== Desde aquí, lo propio del ticket ===";

/**
 * El brief en texto, listo para pegarlo como prompt del subagente. Hasta el separador, el texto es
 * el mismo para todo ticket del proyecto (prefijo estable para la caché de prompts).
 */
export function renderBriefDeSubagente(brief: BriefDeSubagente): string {
  const lineas: string[] = [
    "Brief de subagente de la corrida orquestada: hasta el separador, el texto es el mismo para todo ticket del proyecto.",
    "",
    "Contrato de entrega:",
    ...brief.contratoDeEntrega.map((linea) => `- ${linea}`),
    "",
    "Lo que NO haces:",
    ...brief.prohibiciones.map((linea) => `- ${linea}`),
    "",
    SEPARADOR_DEL_TICKET,
    "",
    `Brief de subagente — ${brief.ticketId}: ${brief.titulo}`,
    ...(brief.traspaso === null
      ? []
      : [
          "Eres un subagente nuevo de la fase implementación: no heredas la conversación del análisis ni del plan; este brief es tu único traspaso.",
        ]),
    `Tipo/Módulo: ${brief.tipo} / ${brief.modulo} · Estado: ${brief.estado}`,
    brief.registro.origen === "worktree"
      ? `Registro: worktree (${brief.registro.ruta}): el estado y el siguiente paso salen de ahí.`
      : "Registro: principal: el ticket no tiene worktree con su ticket.",
  ];
  if (brief.lanzable) {
    lineas.push("Lanzable: sí.");
  } else {
    lineas.push(
      `NO LANZABLE: ${brief.motivoNoLanzable ?? "el estado no admite un subagente"}`,
    );
  }

  lineas.push(
    "",
    "Dónde trabajas:",
    `- Worktree: ${brief.worktree.ruta}`,
    `- Rama: ${brief.worktree.rama}`,
    `- El orquestador lo crea con: ${brief.comandoWorktree}`,
    "  (si la rama ya existe: `git worktree add <ruta> <rama>` sin `-b`). Todo comando corre con ese directorio como cwd.",
    "",
    ...renderNextStep(brief.resume.nextStep),
    "",
    ...renderFases(brief.resume.fases),
  );
  if (brief.fase !== null) {
    lineas.push(
      `Modelo de tu fase (${brief.fase.fase}): ${brief.fase.model}, esfuerzo ${brief.fase.effort}.`,
    );
    if (brief.fase.subagente !== null)
      lineas.push(`Alias de subagente: ${brief.fase.subagente}.`);
    else if (brief.fase.aviso !== null)
      lineas.push(`Aviso de la fase: ${brief.fase.aviso}.`);
    if (brief.tipoDeSubagente !== null)
      lineas.push(
        `Tipo de subagente: ${brief.tipoDeSubagente} (lánzalo con ese subagent_type y el alias de la fase).`,
      );
  } else {
    lineas.push("El estado del ticket no corresponde a una fase con modelo propio.");
  }

  if (brief.traspaso !== null) {
    lineas.push(
      "",
      "Plan aprobado:",
      brief.traspaso.plan,
      "",
      "Criterios de aceptación:",
      brief.traspaso.criterios,
    );
    if (brief.pruebasPuntuales !== null) {
      const { comandos, ampliaciones } = brief.pruebasPuntuales;
      lineas.push(
        "",
        "Pruebas puntuales del ticket (las de sus criterios, una vez cada una):",
      );
      if (comandos.length === 0) {
        lineas.push(
          "- Ningún criterio declara `test:`: no hay comando de prueba que correr.",
        );
      } else {
        for (const comando of comandos) lineas.push(`- ${comando}`);
        if (ampliaciones.length > 0) {
          lineas.push(
            `No corras enteros: ${ampliaciones.map((a) => `\`${a}\``).join(", ")}.`,
          );
        }
      }
    }
  }

  lineas.push(
    "",
    brief.skills.length > 0
      ? `Skills a cargar: ${brief.skills.join(", ")}.`
      : "Skills a cargar: ninguna de proceso en esta fase.",
  );
  if (brief.contextoBase !== null) {
    lineas.push(
      `Contexto base: lee \`${brief.contextoBase}\` (corto, para subagentes) y no \`AGENTS.md\` entero; el texto completo de una regla está en \`.valmen/rules/\`.`,
    );
  }
  if (brief.presupuesto !== null) {
    lineas.push(
      "",
      "Presupuesto de contexto:",
      `- Tope: unos ${brief.presupuesto.k} k de contexto en esta fase.`,
      `- Al alcanzarlo: deja en \`## ${brief.presupuesto.seccion}\` lo hecho junto con lo que falta, haz el commit WIP en la rama del worktree, termina con el informe diciendo «relevo por presupuesto»; el orquestador sigue con un subagente nuevo.`,
      `- Para leer una sección sin abrir el ticket entero: \`valmen show ${brief.ticketId} --section <Sección>\`.`,
    );
  }
  lineas.push(
    "",
    "Comandos por fase, en orden (con el id y las banderas puestas):",
  );
  for (const compuerta of brief.compuertas) {
    const marca = compuerta.estados.includes(brief.estado) ? "→" : "-";
    lineas.push(`${marca} ${compuerta.fase} (${compuerta.estados.join(", ")}):`);
    if (compuerta.pasoCompuesto !== null)
      lineas.push(`    en un paso: ${compuerta.pasoCompuesto}`);
    if (compuerta.comandos.length === 0)
      lineas.push(`    ${compuerta.nota ?? "sin compuertas para el subagente"}`);
    for (const comando of compuerta.comandos) {
      lineas.push(
        `    ${comando.comando}${comando.evaluador === null ? "" : ` (evaluador ${comando.evaluador})`}`,
      );
    }
  }

  if (brief.bloqueSecurity.length > 0) {
    lineas.push("", "Ticket SECURITY — solo persona:");
    for (const linea of brief.bloqueSecurity) lineas.push(`- ${linea}`);
  }

  return `${lineas.join("\n")}\n`;
}

function motivoDeNoLanzable(estado: string): string | null {
  if ((ESTADOS_LANZABLES as readonly string[]).includes(estado)) return null;
  switch (estado) {
    case "planned":
      return "El plan espera la aprobación de una persona; un subagente no la da.";
    case "awaiting_user_tests":
    case "in_qa":
      return "Está en verificación: las pruebas son del responsable, no de un subagente.";
    case "qa_approved":
    case "closed":
      return "Ya está entregado: no queda trabajo para un subagente.";
    case "blocked":
      return "El ticket está bloqueado: una persona decide cómo se desbloquea.";
    default:
      return `El estado ${estado} no admite un subagente.`;
  }
}

function compuertasPorFase(
  ticketId: string,
  revisionExigida: boolean,
): CompuertaDelBrief[] {
  return [
    {
      fase: "análisis",
      estados: ["intake"],
      comandos: [
        {
          comando: `valmen delegation start --id ${ticketId} --phase analysis`,
          evaluador: null,
        },
        { comando: `valmen validate --id ${ticketId}`, evaluador: null },
        {
          comando: `valmen transition --id ${ticketId} --entity ticket --to analyzed`,
          evaluador: null,
        },
        { comando: `valmen precheck analysis --id ${ticketId}`, evaluador: null },
        {
          comando: `valmen gate analysis --id ${ticketId} --evaluator cascade`,
          evaluador: "cascade",
        },
      ],
      nota: null,
      pasoCompuesto: `valmen delegation advance --id ${ticketId} --phase analysis --evaluator cascade`,
    },
    {
      fase: "plan",
      estados: ["analyzed"],
      comandos: [
        {
          comando: `valmen delegation start --id ${ticketId} --phase plan`,
          evaluador: null,
        },
        { comando: `valmen validate --id ${ticketId}`, evaluador: null },
        {
          comando: `valmen transition --id ${ticketId} --entity ticket --to planned`,
          evaluador: null,
        },
        { comando: `valmen precheck plan --id ${ticketId}`, evaluador: null },
        {
          comando: `valmen gate plan --id ${ticketId} --evaluator cascade`,
          evaluador: "cascade",
        },
      ],
      nota: null,
      pasoCompuesto: `valmen delegation advance --id ${ticketId} --phase plan --evaluator cascade`,
    },
    {
      fase: "implementación",
      estados: ["approved", "in_progress", "changes_requested"],
      comandos: [
        {
          comando: `valmen delegation start --id ${ticketId} --phase implementation`,
          evaluador: null,
        },
        {
          comando: `valmen transition --id ${ticketId} --entity ticket --to in_progress`,
          evaluador: null,
        },
        {
          comando: `valmen gate qa-mechanical --id ${ticketId} --evaluator command`,
          evaluador: "command",
        },
        // Su profundidad la decide el riesgo, no un `--evaluator` (R-REV-003).
        ...(revisionExigida
          ? [{ comando: `valmen gate code-review --id ${ticketId}`, evaluador: null }]
          : []),
        { comando: "valmen secrets", evaluador: null },
        {
          comando: `valmen transition --id ${ticketId} --entity ticket --to awaiting_user_tests`,
          evaluador: null,
        },
      ],
      nota: null,
      pasoCompuesto: null,
    },
    {
      fase: "verificación",
      estados: ["awaiting_user_tests", "in_qa"],
      comandos: [],
      nota: "sin compuertas para el subagente: la verificación es del responsable.",
      pasoCompuesto: null,
    },
  ];
}

function contratoDeEntrega(): string[] {
  return [
    "Antes de implementar, el diagnóstico y el plan se escriben en el ticket (no en la conversación) y te detienes en el alto que declare el siguiente paso.",
    "Al implementar, la sección `## Pruebas` del ticket lleva el contrato: comandos exactos, directorio de ejecución, resultado esperado, validaciones manuales y requisitos de ambiente.",
    "Los criterios de aceptación que verificaste quedan marcados con `- [x]`; el que no pudiste verificar queda sin marcar y lo dices.",
    `El consumo de IA no lo escribes tú: el orquestador registra tu transcripción con \`valmen delegation transcript --id <ID> --phase <fase> --subagent-id <agentId>\` (el id está en la primera línea tras el separador) y el cierre lee de ella los números; el \`manual:\` queda solo para un ticket sin transcripción utilizable, y entonces se registra con \`registrar_consumo_ia\`.`,
    "Corre `valmen secrets` antes de commitear.",
    "Al terminar análisis, plan e implementación haz un commit WIP en la rama del worktree con el ticket y sus recibos (`valmen delegation advance --phase` imprime el comando de las dos primeras fases), sin `tickets/index.md`: lo regenera el orquestador al integrar.",
    "Commit solo en la rama del worktree, con `git add` explícito de los archivos del ticket; nunca `git add -A`. Sin push ni merge: integrar es del orquestador.",
    "Informe final de forma fija, de 8 líneas y 900 caracteres como máximo, una por campo: estado, commit (hash), archivos tocados, pruebas (comando y resultado) y decisión (qué decide una persona).",
    "No pegues en el informe salidas de comandos ni recibos completos: quedan en el ticket y en `.valmen/receipts/`; el informe los cita.",
  ];
}

/**
 * Los comandos `test:` de los criterios, sin repetir y en orden, y las ampliaciones que no se
 * corren: el prefijo de `test-commands` con el que empieza cada comando, sin argumentos, y, si el
 * primer argumento es una etiqueta con puntos sin barra, ese prefijo más su primer segmento.
 */
export function pruebasPuntualesDe(
  criterios: string,
  permitidos: readonly string[],
): PruebasPuntuales {
  const comandos: string[] = [];
  const ampliaciones: string[] = [];
  const agregar = (lista: string[], valor: string): void => {
    if (!lista.includes(valor)) lista.push(valor);
  };
  for (const spec of extractCriteriaSpecs(criterios)) {
    if (spec.command === null) continue;
    const comando = spec.command.trim();
    agregar(comandos, comando);
    const partes = partirComando(comando);
    for (const permitido of permitidos) {
      const prefijo = partirComando(permitido);
      if (prefijo.length === 0 || prefijo.length > partes.length) continue;
      if (!prefijo.every((p, i) => p === partes[i])) continue;
      agregar(ampliaciones, prefijo.join(" "));
      const etiqueta = partes[prefijo.length];
      if (etiqueta !== undefined && etiqueta.includes(".") && !etiqueta.includes("/")) {
        agregar(ampliaciones, `${prefijo.join(" ")} ${etiqueta.split(".")[0]}`);
      }
      break;
    }
  }
  return Object.freeze({ comandos, ampliaciones });
}

/** La suite completa del proyecto nombrada; si su configuración es ilegible, de forma genérica. */
function nombreDeLaSuite(raiz: string): string {
  try {
    return suiteCompletaDelProyecto(raiz)
      .comandos.map((c) => `\`${c}\``)
      .join(" y ");
  } catch {
    return "la suite completa del proyecto";
  }
}

function prohibiciones(raiz: string, suite: string): string[] {
  return [
    "No apruebes nada que decida una persona: la aprobación del plan sin autorización vigente, la QA, el cierre, un release ni un despliegue. Si una compuerta da REVIEW o BLOCK, detente y reporta; no la fuerces.",
    `No toques el checkout principal (${raiz}) ni otros worktrees: trabajas solo en el worktree de «Dónde trabajas».`,
    `No corras ${suite} sin archivos ni el módulo o la app entera de un comando del ticket: corre solo los archivos de prueba del ticket, los comandos de sus criterios. La suite completa es del sprint: la corre el orquestador al cerrar el sprint.`,
    "No repitas un comando de prueba sin haber editado archivos desde su última corrida: no prueba nada nuevo, y `valmen gate qa-mechanical` reutiliza el recibo aprobado sobre el mismo árbol de código.",
    "No hagas push, merge, tag ni despliegue.",
    "No edites eventos, puntos, ciclos de QA, evidencia ni cierres ya registrados: son append-only.",
  ];
}

function bloqueSecurity(): string[] {
  return [
    "El plan, la QA y toda aprobación de este ticket son solo de una persona, aun con una autorización vigente.",
    "Prepara el trabajo y la evidencia; no apruebes, no cierres y no marques QA como aprobada.",
  ];
}
