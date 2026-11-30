/**
 * Qué hace cada subagente de la corrida orquestada, leído de sus transcripts.
 *
 * La sesión de Claude Code que abre el PO es el orquestador; cada subagente deja
 * `<sesión>/subagents/agent-<id>.jsonl` y `agent-<id>.meta.json`. Este lector es
 * **solo de lectura** y devuelve una lista blanca de metadatos por agente: nunca
 * copia texto de prompts, entradas ni resultados de herramientas, solo el
 * **nombre** de la última herramienta. La única excepción es la pregunta al
 * usuario (`AskUserQuestion`), bajo la decisión escrita del PO (R-DAT-004): su
 * `question` y los valores de `toolUseResult.answers`, recortados, y solo si el
 * llamador pasa `conTexto: true`. Nada más del transcript entra a la lista.
 *
 * La **sesión principal** (la del orquestador) viaja como la primera fila, con
 * `principal: true`; su `ticket`, `descripcion` y fases son null porque no se
 * consulta el registro para ella.
 *
 * El estado se deduce con un reloj inyectable (`ahora`) para ser determinista:
 * `termino` si el último mensaje del asistente cerró con `end_turn` o, en un
 * subagente, si la sesión principal registró su `<task-notification>` de fin
 * (completed, failed, killed, stopped) sin eventos posteriores; `esperando`
 * si pasaron más de 60 s sin eventos o hay una herramienta sin resultado (un
 * permiso pedido); `trabajando` en otro caso.
 *
 * La **fase confirmada** sale del registro de actividad de ejecución
 * (`registrar_actividad_ejecucion`): el último estado de actividad registrado para
 * el ticket. La **inferida** solo aparece cuando el registro no trae una, y se
 * deduce del nombre de la última herramienta.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

import {
  choosePaths,
  altaDeJornada,
  createExecutionContract,
  jornadaVigente,
  nombresDeWorktree,
  readJourneys,
  readExecutionActivity,
  readTicket,
  type AuthorizedProject,
  type RegistryPaths,
} from "@valmen/engine";

import { archivosDeSubagentes, carpetasDelProyecto, claudeProjectsPath } from "./claude.js";
import { ticketsDeTexto } from "./hermes.js";

/** Pasados estos milisegundos sin eventos, un agente que no terminó está esperando. */
export const ESPERA_MAXIMA_MS = 60_000;
/** Largo máximo, en caracteres, de `pregunta.texto` y de `pregunta.respuesta`. */
export const LARGO_MAXIMO_TEXTO = 500;
/** Cuánto tiempo después de contestada se sigue declarando la pregunta (propia: no mueve ESPERA_MAXIMA_MS). */
export const VENTANA_RESPUESTA_MS = 60_000;
/** Solo se consideran sesiones con subagentes modificadas dentro de esta ventana. */
const VENTANA_MS = 24 * 60 * 60 * 1000;

export type EstadoDeAgente = "trabajando" | "esperando" | "termino";

/**
 * La pregunta al usuario (`AskUserQuestion`) de un agente: horas ISO y, solo si
 * se pidió `conTexto` (R-DAT-004), el texto de la pregunta y el de la respuesta,
 * recortados a LARGO_MAXIMO_TEXTO. Sin `conTexto` solo lleva las horas.
 */
export interface PreguntaPendiente {
  readonly desde: string;
  readonly respondidaEn: string | null;
  readonly texto?: string | null;
  readonly respuesta?: string | null;
}

/** El texto tal cual hasta LARGO_MAXIMO_TEXTO caracteres; más largo, los primeros 499 y `…`. */
export function recortar(texto: string): string {
  const letras = Array.from(texto);
  if (letras.length <= LARGO_MAXIMO_TEXTO) return texto;
  return `${letras.slice(0, LARGO_MAXIMO_TEXTO - 1).join("")}…`;
}

/** La fila pública de un agente: lista blanca, sin contenido del transcript. */
export interface AgenteDeCorrida {
  readonly agente: string;
  /** true solo en la fila de la sesión principal (la del orquestador). */
  readonly principal: boolean;
  readonly ticket: string | null;
  readonly descripcion: string | null;
  readonly modelo: string | null;
  readonly esfuerzo: string | null;
  readonly rama: string | null;
  readonly carpeta: string | null;
  readonly ultimaHerramienta: string | null;
  readonly ultimaHerramientaEn: string | null;
  readonly estado: EstadoDeAgente;
  readonly ticketEstado: string | null;
  readonly faseConfirmada: string | null;
  readonly faseInferida: string | null;
  /** La pregunta abierta, o contestada hace menos de VENTANA_RESPUESTA_MS; null si no hay. */
  readonly pregunta: PreguntaPendiente | null;
}

/** La fila pública más el conteo de herramientas, que solo usa el resumen de la corrida. */
export type AgenteConHerramientas = AgenteDeCorrida & {
  /** El `agentType` del meta.json del subagente; null si falta o en la sesión principal. Solo lo usa el resumen. */
  readonly tipo: string | null;
  readonly herramientas: number;
  /** Llamadas por nombre de herramienta; solo lo usa el resumen de la corrida. */
  readonly llamadas: Readonly<Record<string, number>>;
};

/** Un identificador de sesión simple: sin separadores de ruta ni puntos. */
const SESION_RE = /^[A-Za-z0-9_-]{1,128}$/;

export function esSesionValida(sesion: string): boolean {
  return SESION_RE.test(sesion);
}

/** Lo que se extrae del transcript; no depende del reloj y por eso se cachea. */
interface Lectura {
  ticket: string | null;
  modelo: string | null;
  esfuerzo: string | null;
  rama: string | null;
  carpeta: string | null;
  ultimaHerramienta: string | null;
  ultimaHerramientaEn: number | null;
  ultimoEventoEn: number | null;
  /** Hora (ms) del primer evento con marca de tiempo: cuándo arrancó el agente. */
  primerEventoEn: number | null;
  cerro: boolean;
  pendiente: boolean;
  /** Hora absoluta (ms) de la pregunta elegida, o null. */
  preguntaDesde: number | null;
  /** Hora absoluta (ms) en que se contestó, o null si sigue abierta. */
  preguntaRespondidaEn: number | null;
  /** Las `question` de la pregunta elegida, unidas por `\n` y recortadas; null sin ellas. */
  preguntaTexto: string | null;
  /** Las respuestas de la pregunta elegida, en el orden de las preguntas, recortadas; null sin ellas. */
  preguntaRespuesta: string | null;
  /** Bloques `tool_use` del transcript: cuántas herramientas llamó. */
  herramientas: number;
  /** Las mismas llamadas, contadas por nombre de herramienta. */
  llamadas: Record<string, number>;
}

const CACHE = new Map<string, Lectura>();

function objeto(valor: unknown): Record<string, unknown> | null {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null;
}

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor !== "" ? valor : null;
}

/** El texto de un mensaje de usuario, sin resultados de herramientas. */
function textoDeUsuario(contenido: unknown): string {
  if (typeof contenido === "string") return contenido;
  if (!Array.isArray(contenido)) return "";
  const partes: string[] = [];
  for (const bloque of contenido) {
    const dato = objeto(bloque);
    if (dato !== null && dato["type"] === "text" && typeof dato["text"] === "string") {
      partes.push(dato["text"]);
    }
  }
  return partes.join("\n");
}

/** Une con salto de línea y recorta; null si no hay nada. El recorte ocurre al leer, antes de la caché. */
function unir(partes: string[] | undefined): string | null {
  if (partes === undefined || partes.length === 0) return null;
  return recortar(partes.join("\n"));
}

/** Recorre el transcript tolerando líneas cortadas. */
function leerTranscript(contenido: string): Lectura {
  const lectura: Lectura = {
    ticket: null,
    modelo: null,
    esfuerzo: null,
    rama: null,
    carpeta: null,
    ultimaHerramienta: null,
    ultimaHerramientaEn: null,
    ultimoEventoEn: null,
    primerEventoEn: null,
    cerro: false,
    pendiente: false,
    preguntaDesde: null,
    preguntaRespondidaEn: null,
    preguntaTexto: null,
    preguntaRespuesta: null,
    herramientas: 0,
    llamadas: {},
  };
  const abiertas = new Set<string>();
  /** Solo las `AskUserQuestion`: id del tool_use → hora del evento. Nunca su entrada. */
  const preguntas = new Map<string, number>();
  const respondidas = new Map<string, number>();
  /** Solo `input.questions[].question` de cada `AskUserQuestion` (R-DAT-004): nada de header ni options. */
  const textos = new Map<string, string[]>();
  /** Solo los valores de `toolUseResult.answers` que corresponden a esas preguntas. */
  const respuestas = new Map<string, string[]>();
  let primerMensajeVisto = false;

  for (const linea of contenido.split("\n")) {
    if (linea.trim() === "") continue;
    let evento: Record<string, unknown>;
    try {
      evento = JSON.parse(linea) as Record<string, unknown>;
    } catch {
      continue; // línea cortada: la sesión se está escribiendo
    }

    const marca =
      typeof evento["timestamp"] === "string" ? Date.parse(evento["timestamp"]) : NaN;
    const tieneMarca = Number.isFinite(marca);
    if (tieneMarca && (lectura.primerEventoEn === null || marca < lectura.primerEventoEn)) {
      lectura.primerEventoEn = marca;
    }
    if (tieneMarca && (lectura.ultimoEventoEn === null || marca > lectura.ultimoEventoEn)) {
      lectura.ultimoEventoEn = marca;
    }
    lectura.carpeta ??= texto(evento["cwd"]);
    lectura.rama ??= texto(evento["gitBranch"]);

    const tipo = evento["type"];
    const mensaje = objeto(evento["message"]);

    if (tipo === "user" && mensaje !== null) {
      const cuerpo = mensaje["content"];
      if (Array.isArray(cuerpo)) {
        for (const bloque of cuerpo) {
          const dato = objeto(bloque);
          if (
            dato !== null &&
            dato["type"] === "tool_result" &&
            typeof dato["tool_use_id"] === "string"
          ) {
            abiertas.delete(dato["tool_use_id"]);
            // De una pregunta se toma la hora y, sin error, `toolUseResult.answers`; nunca `content`.
            const idPregunta = dato["tool_use_id"];
            if (tieneMarca && preguntas.has(idPregunta)) {
              respondidas.set(idPregunta, marca);
              if (dato["is_error"] !== true) {
                const answers = objeto(objeto(evento["toolUseResult"])?.["answers"]);
                const lista: string[] = [];
                if (answers !== null) {
                  for (const pregunta of textos.get(idPregunta) ?? []) {
                    const valor = answers[pregunta];
                    if (typeof valor === "string" && valor !== "") lista.push(valor);
                  }
                }
                respuestas.set(idPregunta, lista);
              }
            }
          }
        }
      }
      if (!primerMensajeVisto && evento["isMeta"] !== true) {
        const t = textoDeUsuario(cuerpo);
        if (t !== "") {
          primerMensajeVisto = true;
          const primero = ticketsDeTexto(t).keys().next();
          lectura.ticket = primero.done === true ? null : primero.value;
        }
      }
      // Un mensaje del usuario después de un end_turn reabre al agente.
      lectura.cerro = false;
      continue;
    }

    if (tipo === "assistant" && mensaje !== null) {
      const modelo = texto(mensaje["model"]);
      if (modelo !== null && modelo !== "<synthetic>") lectura.modelo = modelo;
      lectura.esfuerzo =
        texto(evento["effort"]) ?? texto(evento["perTurnEffort"]) ?? lectura.esfuerzo;
      if (Array.isArray(mensaje["content"])) {
        for (const bloque of mensaje["content"]) {
          const dato = objeto(bloque);
          if (dato !== null && dato["type"] === "tool_use") {
            lectura.herramientas += 1;
            const nombre = texto(dato["name"]);
            if (nombre !== null) {
              lectura.llamadas[nombre] = (lectura.llamadas[nombre] ?? 0) + 1;
              lectura.ultimaHerramienta = nombre;
              lectura.ultimaHerramientaEn = tieneMarca
                ? marca
                : lectura.ultimaHerramientaEn;
            }
            if (typeof dato["id"] === "string") {
              abiertas.add(dato["id"]);
              if (nombre === "AskUserQuestion" && tieneMarca) {
                preguntas.set(dato["id"], marca);
                const lista: string[] = [];
                const questions = objeto(dato["input"])?.["questions"];
                if (Array.isArray(questions)) {
                  for (const q of questions) {
                    const pregunta = objeto(q)?.["question"];
                    if (typeof pregunta === "string" && pregunta !== "")
                      lista.push(pregunta);
                  }
                }
                textos.set(dato["id"], lista);
              }
            }
          }
        }
      }
      lectura.cerro = mensaje["stop_reason"] === "end_turn";
    }
  }

  lectura.pendiente = abiertas.size > 0;

  // Manda la abierta más reciente; sin abiertas, la última respondida.
  let elegida: string | null = null;
  for (const [id, desde] of preguntas) {
    if (!abiertas.has(id)) continue;
    if (elegida === null || desde >= (preguntas.get(elegida) ?? 0)) elegida = id;
  }
  if (elegida !== null) {
    lectura.preguntaDesde = preguntas.get(elegida) ?? null;
    lectura.preguntaTexto = unir(textos.get(elegida));
  } else {
    for (const [id, desde] of preguntas) {
      if (!respondidas.has(id)) continue;
      if (elegida === null || desde >= (preguntas.get(elegida) ?? 0)) elegida = id;
    }
    if (elegida !== null) {
      lectura.preguntaDesde = preguntas.get(elegida) ?? null;
      lectura.preguntaRespondidaEn = respondidas.get(elegida) ?? null;
      lectura.preguntaTexto = unir(textos.get(elegida));
      lectura.preguntaRespuesta = unir(respuestas.get(elegida));
    }
  }
  return lectura;
}

function leerConCache(ruta: string): Lectura | null {
  let firma: string;
  try {
    const info = statSync(ruta);
    firma = `${info.mtimeMs}:${info.size}`;
  } catch {
    return null;
  }
  const clave = `${ruta}|${firma}`;
  const guardada = CACHE.get(clave);
  if (guardada !== undefined) return guardada;
  let contenido: string;
  try {
    contenido = readFileSync(ruta, "utf8");
  } catch {
    return null;
  }
  const lectura = leerTranscript(contenido);
  // Una firma nueva del mismo archivo reemplaza a la anterior.
  for (const existente of CACHE.keys()) {
    if (existente.startsWith(`${ruta}|`)) CACHE.delete(existente);
  }
  CACHE.set(clave, lectura);
  return lectura;
}

const ESTADOS_DE_FIN = new Set(["completed", "failed", "killed", "stopped"]);
const CACHE_FINES = new Map<string, Map<string, number>>();

/**
 * Cuándo terminó cada subagente según la sesión principal: de cada evento
 * `queue-operation` o `user` con un `<task-notification>` se toma solo `<task-id>`,
 * `<status>` y la hora (lista blanca; nunca `summary`, `result` ni `output-file`).
 * Vale la hora más reciente con `completed`, `failed`, `killed` o `stopped`;
 * `running` se ignora. Tolera líneas cortadas.
 */
export function finesDeSubagentes(contenido: string): Map<string, number> {
  const fines = new Map<string, number>();
  for (const linea of contenido.split("\n")) {
    if (!linea.includes("<task-notification>")) continue;
    let evento: Record<string, unknown>;
    try {
      evento = JSON.parse(linea) as Record<string, unknown>;
    } catch {
      continue;
    }
    const tipo = evento["type"];
    let cuerpo = "";
    if (tipo === "queue-operation") {
      cuerpo = typeof evento["content"] === "string" ? evento["content"] : "";
    } else if (tipo === "user") {
      cuerpo = textoDeUsuario(objeto(evento["message"])?.["content"]);
    }
    if (!cuerpo.includes("<task-notification>")) continue;
    const id = /<task-id>([A-Za-z0-9_-]{1,128})<\/task-id>/.exec(cuerpo)?.[1];
    const estado = /<status>([a-z_]+)<\/status>/.exec(cuerpo)?.[1];
    const marca =
      typeof evento["timestamp"] === "string" ? Date.parse(evento["timestamp"]) : NaN;
    if (
      id === undefined ||
      estado === undefined ||
      !ESTADOS_DE_FIN.has(estado) ||
      !Number.isFinite(marca)
    )
      continue;
    if (marca > (fines.get(id) ?? -Infinity)) fines.set(id, marca);
  }
  return fines;
}

function finesConCache(ruta: string): Map<string, number> {
  let firma: string;
  try {
    const info = statSync(ruta);
    firma = `${info.mtimeMs}:${info.size}`;
  } catch {
    return new Map();
  }
  const clave = `${ruta}|${firma}`;
  const guardada = CACHE_FINES.get(clave);
  if (guardada !== undefined) return guardada;
  let fines: Map<string, number>;
  try {
    fines = finesDeSubagentes(readFileSync(ruta, "utf8"));
  } catch {
    return new Map();
  }
  for (const existente of CACHE_FINES.keys()) {
    if (existente.startsWith(`${ruta}|`)) CACHE_FINES.delete(existente);
  }
  CACHE_FINES.set(clave, fines);
  return fines;
}

/**
 * El estado del ticket para la fila de un subagente: el de su copia en el worktree
 * (`nombresDeWorktree`) si existe, porque ahí escribe el subagente; si no, el del
 * checkout principal. Solo lectura.
 */
export function estadoDelTicket(paths: RegistryPaths, ticket: string): string | null {
  try {
    const carpeta = join(paths.root, nombresDeWorktree(ticket).carpeta);
    if (existsSync(carpeta)) {
      const estado = readTicket(choosePaths(carpeta), ticket)?.workflowStatus;
      if (estado !== undefined) return estado;
    }
  } catch {
    // sin worktree legible: se usa el principal
  }
  try {
    return readTicket(paths, ticket)?.workflowStatus ?? null;
  } catch {
    return null;
  }
}

/** La descripción y el tipo (`agentType`) del `meta.json` del subagente; null donde falten. */
function metaDe(rutaJsonl: string): { description: string | null; agentType: string | null } {
  try {
    const meta = objeto(
      JSON.parse(readFileSync(rutaJsonl.replace(/\.jsonl$/, ".meta.json"), "utf8")),
    );
    return {
      description: meta === null ? null : texto(meta["description"]),
      agentType: meta === null ? null : texto(meta["agentType"]),
    };
  } catch {
    return { description: null, agentType: null };
  }
}

/** La ruta de la sesión orquestadora: la forzada, o la más reciente con subagentes. */
function sesionOrquestadora(
  root: string,
  home: string,
  ahora: number,
  sesion: string | undefined,
): string | null {
  const base = claudeProjectsPath(home);
  if (!existsSync(base)) return null;
  let mejor: { ruta: string; mtime: number } | null = null;

  for (const carpeta of carpetasDelProyecto(base, root)) {
    if (sesion !== undefined) {
      const ruta = join(carpeta, `${sesion}.jsonl`);
      if (archivosDeSubagentes(ruta).length > 0) return ruta;
      continue;
    }
    let nombres: string[];
    try {
      nombres = readdirSync(carpeta);
    } catch {
      continue;
    }
    for (const nombre of nombres) {
      if (!nombre.endsWith(".jsonl")) continue;
      const ruta = join(carpeta, nombre);
      if (archivosDeSubagentes(ruta).length === 0) continue;
      let mtime: number;
      try {
        mtime = statSync(ruta).mtimeMs;
      } catch {
        continue;
      }
      if (ahora - mtime > VENTANA_MS) continue;
      if (mejor === null || mtime > mejor.mtime) mejor = { ruta, mtime };
    }
  }
  return mejor === null ? null : mejor.ruta;
}

/** La fase que sugiere el nombre de la última herramienta, solo si falta la confirmada. */
export function inferirFase(herramienta: string | null): string | null {
  if (herramienta === null) return null;
  if (/^(Edit|Write|NotebookEdit)$/.test(herramienta)) return "implementando";
  if (/^(Read|Grep|Glob|WebFetch|WebSearch)$/.test(herramienta)) return "analizando";
  if (
    /^mcp__valmen[A-Za-z0-9_-]*__(evaluar_compuerta|simular_compuerta|cascada_verificada)$/.test(
      herramienta,
    )
  ) {
    return "compuerta";
  }
  if (herramienta === "Bash") return "ejecutando";
  return null;
}

export interface OpcionesDeLectura {
  readonly home?: string;
  /** Reloj inyectable, en milisegundos. */
  readonly ahora?: number;
  /** Fuerza la sesión orquestadora (identificador simple). */
  readonly sesion?: string;
  /** Registro para unir el estado real del ticket. */
  readonly paths?: RegistryPaths;
  /** Proyecto autorizado para leer la actividad; sin él la fase confirmada es null. */
  readonly project?: AuthorizedProject;
  /**
   * Expone `pregunta.texto` y `pregunta.respuesta` (R-DAT-004). Por defecto no:
   * el llamador decide, y el servidor solo lo activa cuando escucha en la máquina local.
   */
  readonly conTexto?: boolean;
}

/**
 * La jornada vigente que muestran la API y los agentes: la del avance (`jornadaVigente`) o, si
 * todas terminaron, la última registrada (spec s2). `null` si no hay ninguna.
 */
export function jornadaVigenteDelProyecto(
  project: AuthorizedProject,
  ahora: Date,
): string | null {
  return jornadaVigente(project, ahora) ?? readJourneys(project).at(-1)?.journeyId ?? null;
}

/** La vigente y su alta, o `null` si no se puede decidir (sin proyecto, sin jornadas o historial ilegible). */
function jornadaVigenteConAlta(
  project: AuthorizedProject | undefined,
  ahora: number,
): { readonly journeyId: string; readonly tickets: ReadonlySet<string>; readonly alta: number | null } | null {
  if (project === undefined) return null;
  try {
    const journeyId = jornadaVigenteDelProyecto(project, new Date(ahora));
    if (journeyId === null) return null;
    const jornada = readJourneys(project).find((j) => j.journeyId === journeyId);
    const alta = Date.parse(altaDeJornada(project, journeyId) ?? "");
    return {
      journeyId,
      tickets: new Set((jornada?.tickets ?? []).map((t) => t.ticketId)),
      alta: Number.isFinite(alta) ? alta : null,
    };
  } catch {
    return null;
  }
}

/** Último estado de actividad registrado por ticket (por cursor), o vacío sin proyecto. */
function actividadPorTicket(project: AuthorizedProject | undefined): Map<string, string> {
  const resultado = new Map<string, { cursor: number; estado: string }>();
  if (project === undefined) return new Map();
  try {
    for (const replay of createExecutionContract(project).replay()) {
      for (const actividad of readExecutionActivity(project, replay.identity)) {
        const previa = resultado.get(replay.identity.ticketId);
        if (previa === undefined || actividad.cursor > previa.cursor) {
          resultado.set(replay.identity.ticketId, {
            cursor: actividad.cursor,
            estado: actividad.state,
          });
        }
      }
    }
  } catch {
    return new Map();
  }
  return new Map([...resultado].map(([ticket, dato]) => [ticket, dato.estado]));
}

/** La regla de estado, igual para la sesión principal y para los subagentes. */
function estadoDe(lectura: Lectura, ahora: number): EstadoDeAgente {
  if (lectura.cerro && !lectura.pendiente) return "termino";
  if (
    lectura.pendiente ||
    lectura.ultimoEventoEn === null ||
    ahora - lectura.ultimoEventoEn > ESPERA_MAXIMA_MS
  ) {
    return "esperando";
  }
  return "trabajando";
}

/** La pregunta a declarar: abierta, contestada dentro de la ventana, o null. */
function preguntaDe(
  lectura: Lectura,
  ahora: number,
  conTexto: boolean,
): PreguntaPendiente | null {
  if (lectura.preguntaDesde === null) return null;
  const desde = new Date(lectura.preguntaDesde).toISOString();
  let respondidaEn: string | null = null;
  if (lectura.preguntaRespondidaEn !== null) {
    if (ahora - lectura.preguntaRespondidaEn > VENTANA_RESPUESTA_MS) return null;
    respondidaEn = new Date(lectura.preguntaRespondidaEn).toISOString();
  }
  if (!conTexto) return { desde, respondidaEn };
  return {
    desde,
    respondidaEn,
    texto: lectura.preguntaTexto,
    respuesta: lectura.preguntaRespuesta,
  };
}

/**
 * Si el subagente es de la jornada vigente: su ticket está en ella, o arrancó en o después de su
 * alta. Sin hora de arranque solo cuenta el ticket.
 */
function esDeLaVigente(
  lectura: Lectura,
  vigente: { readonly tickets: ReadonlySet<string>; readonly alta: number | null },
): boolean {
  if (lectura.ticket !== null && vigente.tickets.has(lectura.ticket)) return true;
  return (
    vigente.alta !== null &&
    lectura.primerEventoEn !== null &&
    lectura.primerEventoEn >= vigente.alta
  );
}

/**
 * Una fila por la sesión principal y otra por cada subagente; vacío si no hay subagentes.
 * La fila pública no cambia: el conteo de herramientas va aparte (`leerAgentesConHerramientas`).
 */
export function leerAgentesDeCorrida(
  root: string,
  opciones: OpcionesDeLectura = {},
): AgenteDeCorrida[] {
  return leerAgentesConHerramientas(root, opciones).map(
    ({ herramientas: _herramientas, llamadas: _llamadas, tipo: _tipo, ...fila }) => fila,
  );
}

/** Lo mismo que `leerAgentesDeCorrida`, con cuántas herramientas llamó cada agente. */
export function leerAgentesConHerramientas(
  root: string,
  opciones: OpcionesDeLectura = {},
): AgenteConHerramientas[] {
  const ahora = opciones.ahora ?? Date.now();
  if (opciones.sesion !== undefined && !esSesionValida(opciones.sesion)) return [];
  const ruta = sesionOrquestadora(root, opciones.home ?? homedir(), ahora, opciones.sesion);
  if (ruta === null) return [];

  const conTexto = opciones.conTexto === true;
  const actividad = actividadPorTicket(opciones.project);
  const vigente = jornadaVigenteConAlta(opciones.project, ahora);
  const filas: AgenteConHerramientas[] = [];

  const principal = leerConCache(ruta);
  if (principal !== null) {
    filas.push({
      agente: basename(ruta, ".jsonl"),
      principal: true,
      ticket: null,
      descripcion: null,
      modelo: principal.modelo,
      esfuerzo: principal.esfuerzo,
      rama: principal.rama,
      carpeta: principal.carpeta,
      ultimaHerramienta: principal.ultimaHerramienta,
      ultimaHerramientaEn:
        principal.ultimaHerramientaEn === null
          ? null
          : new Date(principal.ultimaHerramientaEn).toISOString(),
      estado: estadoDe(principal, ahora),
      ticketEstado: null,
      faseConfirmada: null,
      faseInferida: null,
      pregunta: preguntaDe(principal, ahora, conTexto),
      tipo: null,
      herramientas: principal.herramientas,
      llamadas: principal.llamadas,
    });
  }

  const fines = finesConCache(ruta);
  for (const archivo of archivosDeSubagentes(ruta)) {
    const lectura = leerConCache(archivo);
    if (lectura === null) continue;
    // R-VIS-003: un subagente de una corrida anterior no se muestra aunque la sesión se reutilice.
    if (vigente !== null && !esDeLaVigente(lectura, vigente)) continue;

    const fin = fines.get(basename(archivo, ".jsonl").replace(/^agent-/, ""));
    const estado: EstadoDeAgente =
      fin !== undefined &&
      (lectura.ultimoEventoEn === null || fin >= lectura.ultimoEventoEn)
        ? "termino"
        : estadoDe(lectura, ahora);

    const ticketEstado =
      lectura.ticket !== null && opciones.paths !== undefined
        ? estadoDelTicket(opciones.paths, lectura.ticket)
        : null;
    const faseConfirmada =
      lectura.ticket === null ? null : (actividad.get(lectura.ticket) ?? null);

    const meta = metaDe(archivo);
    filas.push({
      agente: basename(archivo, ".jsonl").replace(/^agent-/, ""),
      principal: false,
      ticket: lectura.ticket,
      descripcion: meta.description,
      modelo: lectura.modelo,
      esfuerzo: lectura.esfuerzo,
      rama: lectura.rama,
      carpeta: lectura.carpeta,
      ultimaHerramienta: lectura.ultimaHerramienta,
      ultimaHerramientaEn:
        lectura.ultimaHerramientaEn === null
          ? null
          : new Date(lectura.ultimaHerramientaEn).toISOString(),
      estado,
      ticketEstado,
      faseConfirmada,
      faseInferida: faseConfirmada === null ? inferirFase(lectura.ultimaHerramienta) : null,
      pregunta: preguntaDe(lectura, ahora, conTexto),
      tipo: meta.agentType,
      herramientas: lectura.herramientas,
      llamadas: lectura.llamadas,
    });
  }
  return filas;
}
