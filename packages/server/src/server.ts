/**
 * Mission Control: servidor local.
 *
 * **Este servidor no tiene lógica de negocio.** Todos sus endpoints llaman al
 * mismo motor que usa el CLI. Si un botón de la interfaz y un comando de
 * terminal pudieran divergir, el sistema sería una mentira: lo que se ve en la
 * pantalla tiene que ser exactamente lo que hace el harness.
 *
 * Por eso la API es fina a propósito. Valida la entrada, llama al motor y
 * serializa el resultado. Nada más.
 *
 * Escucha solo en `127.0.0.1`: la frontera de confianza es la máquina, igual
 * que en cualquier herramienta que maneja credenciales.
 *
 * Ver docs/06-CONTROL-APP.md.
 */
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";
import { type FSWatcher, readFileSync, watch } from "node:fs";
import { extname, join } from "node:path";
import { homedir } from "node:os";
import { listPortfolioRows, portfolioRange, summarizePortfolio } from "./portafolio.js";

import {
  type RegistryPaths,
  type AuthorizedProject,
  advanceFeature,
  materializeFeature,
  renderMaterialization,
  choosePaths,
  closedTickets,
  decomposeFeature,
  decompositionPrompt,
  esquemaDescomposicion,
  sistemaDescomposicion,
  topeDeEntrega,
  defaultReportRange,
  zonaDelProyecto,
  filterReport,
  CAMPOS_ORDENABLES,
  decideProposal,
  isEvaluatorId,
  listProposals,
  standardsFiles,
  type TicketFilters,
  fasesPorTicket,
  type FaseDeTicket,
  filterTickets,
  findTicket,
  featurePorTicket,
  listTickets,
  listAuthorizedProjects,
  readTicket,
  renderReport,
  resolveAuthorizedProject,
  summarize,
  ticketsPath,
  transition,
  createExecutionContract,
  executionEventsPath,
  readReceipts,
  estadoPublicoDelTicket,
  readJourneyRoadmap,
  leerFases,
} from "@valmen/engine";
import { type JsonObject, nextStates, parseTicket, toFailure } from "@valmen/core";
import {
  EJECUTORES_CON_PERFIL,
  type ClienteDeSesion,
  fasesDeSesion,
  PERFILES_INCORPORADOS,
  ROLES,
  type PerfilDeModelos,
  type RoleRoute,
  derivarPerfil,
  listarPerfiles,
  readSeleccionDePerfil,
  architectRoutingFor,
  machineBindingsPath,
  leerEventosDeFaseKanban,
  tareasDeTicketKanban,
} from "@valmen/adapter";
import { apiKeyWithPrecedence, callChat } from "@valmen/credentials";

import {
  credentialsPath,
  listProviderModels,
  listProviders,
  probeProvider,
  testProviderModel,
  updateCredentials,
} from "./providers.js";
import {
  type GateRunOutcome,
  listGateCards,
  listGateDecisions,
  pendingCorrections,
  recordHumanDecision,
  GateEnCursoError,
  runTicketGate,
} from "./gates.js";
import {
  type ApplyRequest,
  ConfigChatError,
  applyChanges,
  proposeConfigChange,
} from "./chat.js";
import {
  type ConfigState,
  checkConfig,
  configPath,
  projectionImpact,
  readConfig,
  readConfigText,
  readProviderCandidates,
  syncProjections,
  writeConfig,
} from "./config.js";
import {
  type RoutingState,
  checkRouting,
  elegirPerfil,
  fetchCatalog,
  guardarPerfil,
  hasRouting,
  porTipoVigente,
  readRouting,
  resetCatalogCache,
  routingFromForm,
  writeRouting,
} from "./routing.js";
import { crearAgrupadorDeAvisos, esRuidoDelRegistro } from "./vigilante-avisos.js";
import { listarOpcionesDeAutorizacion } from "./autorizaciones-opciones.js";
import {
  crearAutorizacionDeAprobacionMc,
  listarAutorizacionesDeAprobacion,
  revocarAutorizacionDeAprobacionMc,
} from "./approval-autorizaciones.js";
import {
  crearAutorizacionQa,
  listarAutorizacionesQa,
  revocarAutorizacionQa,
} from "./qa-autorizaciones.js";
import { listFeatureRows, readFeatureDetail, summarizeFeatures } from "./features.js";
import { guardarFotoEnTicket, leerLineaDeTiempo } from "./timeline.js";
import { readExecutionPanel, readExecutionVisibleMessages } from "./execution-panel.js";
import { readSourceFreshness } from "./source-freshness.js";
import { esSesionValida, jornadaVigenteDelProyecto, leerAgentesDeCorrida } from "./agentes.js";
import { leerResumenDeCorrida } from "./resumen-corrida.js";
import { leerInicio } from "./inicio.js";
import { anotarResultadoDelResponsable, decisionesPorRatificar } from "@valmen/engine";
import {
  type PestanaDeTurno,
  contarPorTurno,
  contratoDePruebas,
  enPestana,
  turnoDelTicket,
  turnoYEstadoPublico,
} from "./turno.js";
import {
  approveGate,
  listGateRows,
  listProcessRows,
  listRunRows,
  summarizeProcesses,
} from "./processes.js";

/** Versión de la API. Un cliente que no la entienda debe fallar, no adivinar. */
export const API_VERSION = 1;

/** Respuesta uniforme de la API. */
interface ApiResponse {
  readonly status: number;
  readonly body: unknown;
}

/** Contexto que los handlers necesitan, inyectable para pruebas. */
export interface ServerContext {
  /** Raíz del proyecto sobre la que opera la interfaz. */
  readonly root: string;
  /**
   * Rutas del registro de tickets.
   *
   * Si no se indica, se detecta el layout del proyecto. Está hardcodeado en
   * ningún sitio a propósito: el registro de un proyecto adoptado vive en
   * `docs/tickets` y la interfaz tiene que mostrar ese, no uno vacío.
   */
  readonly paths?: RegistryPaths;
  /**
   * El token que exige toda escritura (R-CTRL-003).
   *
   * Lo fija `valmen serve` solo cuando escucha fuera de la máquina local. Ausente, el
   * servidor es el de siempre: la frontera de confianza es la máquina.
   */
  readonly writeToken?: string;
  /** Proyecto ya autorizado por el encabezado de esta petición, si lo hubo. */
  readonly authorizedProject?: AuthorizedProject;
  /** Catálogo local inyectable; nunca se toma de una petición. */
  readonly bindingsFile?: string;
  readonly credentialsFile: string;
  readonly env: NodeJS.ProcessEnv;
  /** HOME de donde leer las transcripciones de Claude Code; inyectable para pruebas. */
  readonly home?: string;
  /** Inyectable para que las pruebas no salgan a la red. */
  readonly fetchImpl?: typeof fetch;
  /**
   * Evaluador semántico inyectable, para probar la pantalla de gates sin red.
   *
   * El nombre coincide con el del motor para que un mock se pueda pasar tal
   * cual: un parámetro con otro nombre que el motor ignora en silencio
   * convierte una prueba en una ilusión.
   */
  readonly jev?: NonNullable<Parameters<typeof runTicketGate>[3]>["jev"];
  readonly judge?: NonNullable<Parameters<typeof runTicketGate>[3]>["judge"];
  /**
   * Módulos estáticos a servir, por ruta. El cuerpo es texto, salvo el de un
   * archivo binario (una fuente), que viaja como bytes para no corromperse.
   */
  readonly statics?: Readonly<
    Record<string, { readonly body: string | Uint8Array; readonly type: string }>
  >;
}

/** Construye el contexto por defecto. */
export function defaultContext(root: string): ServerContext {
  return {
    root,
    paths: choosePaths(root),
    credentialsFile: credentialsPath(),
    bindingsFile: machineBindingsPath(homedir()),
    env: process.env,
  };
}

/** ¿Es una dirección de escucha de esta máquina? */
export function esAnfitrionLocal(anfitrion: string): boolean {
  return anfitrion === "localhost" || anfitrion === "::1" || /^127\./.test(anfitrion);
}

/** Los métodos que no escriben: el resto exige token cuando el servidor está abierto a la red. */
const METODOS_DE_LECTURA = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Rechaza una escritura sin el token cuando el servidor escucha fuera de la máquina local
 * (R-CTRL-003). Devuelve el 401 o `null` si la petición puede seguir.
 *
 * Se decide en un solo punto, antes del despacho: repartida por endpoint, la comprobación
 * se olvidaría justo en el que se agregue después. La comparación es de tiempo constante
 * —sobre el hash de ambos, que tienen la misma longitud— y la respuesta no dice nada del
 * token esperado.
 */
export function exigirTokenEnEscritura(
  context: Pick<ServerContext, "writeToken">,
  method: string,
  authorization: string | undefined,
): { readonly status: 401; readonly body: { readonly error: string } } | null {
  if (context.writeToken === undefined || METODOS_DE_LECTURA.has(method.toUpperCase()))
    return null;
  const recibido = /^Bearer (.+)$/.exec(authorization ?? "")?.[1] ?? "";
  const hash = (texto: string): Buffer =>
    createHash("sha256").update(texto, "utf8").digest();
  if (timingSafeEqual(hash(recibido), hash(context.writeToken))) return null;
  return {
    status: 401,
    body: {
      error:
        "Este servidor escucha fuera de la máquina local y las escrituras exigen un token: " +
        "envíalo en `Authorization: Bearer <token>`.",
    },
  };
}

/** Lee el cuerpo de una petición como JSON, con un límite razonable. */
async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = chunk as Buffer;
    total += buffer.length;
    // Un cuerpo enorme en un endpoint local es un error, no un caso a soportar.
    if (total > 64 * 1024) throw new Error("El cuerpo de la petición es demasiado grande.");
    chunks.push(buffer);
  }
  if (total === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

/**
 * Los estados a los que puede ir un ticket, sus puntos y su release.
 *
 * Devuelve `null` para el ticket entero si no se puede leer: un ticket ilegible
 * no tiene transiciones, y fingir que las tiene ofrecería botones que fallan.
 */
function transitionsOf(
  paths: RegistryPaths,
  id: string,
): {
  readonly ticket: readonly string[];
  readonly release: readonly string[];
  readonly points: readonly { readonly id: string; readonly to: readonly string[] }[];
} | null {
  const located = findTicket(paths, id);
  if (located === undefined) return null;
  try {
    const document = parseTicket(located.text);
    return {
      ticket: nextStates("ticket", document.fields.workflow_status),
      release: nextStates("release", document.fields.release_status),
      points: (document.blocks.Puntos ?? []).map((punto: JsonObject) => ({
        id: String(punto.id),
        to: nextStates("point", String(punto.status)),
      })),
    };
  } catch {
    return null;
  }
}

/** Un valor de la query, o `undefined` si no está o viene vacío. */
function valorDeQuery(query: URLSearchParams, nombre: string): string | undefined {
  const valor = query.get(nombre);
  return valor === null || valor === "" ? undefined : valor;
}

/** Convierte el identificador del navegador en un contexto ya autorizado. */
function contextoDeProyecto(
  context: ServerContext,
  projectId: string | undefined,
): ServerContext {
  if (projectId === undefined) return context;
  const project = resolveAuthorizedProject({
    projectId,
    ...(context.bindingsFile === undefined ? {} : { bindingsFile: context.bindingsFile }),
  });
  return {
    ...context,
    root: project.root,
    paths: project.paths,
    authorizedProject: project,
  };
}

function proyectoAutorizadoParaEjecucion(context: ServerContext): AuthorizedProject {
  if (context.authorizedProject !== undefined) return context.authorizedProject;
  const catalogo = listAuthorizedProjects(
    context.bindingsFile === undefined ? {} : { bindingsFile: context.bindingsFile },
  );
  const project = catalogo.projects.find(
    (entry) => entry.available && entry.root === context.root,
  );
  if (project === undefined || !project.available) {
    throw new Error(
      "El proyecto actual debe estar declarado y disponible en los bindings locales para consultar ejecuciones.",
    );
  }
  return project;
}

function enteroDeQuery(query: URLSearchParams, name: string): number | undefined {
  const value = valorDeQuery(query, name);
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0)
    throw new Error(`El parámetro \`${name}\` debe ser un entero no negativo.`);
  return parsed;
}

/** La línea complementaria del board, sin mezclarla con los eventos del registro. */
function fasesDeBoard(
  board: string,
  ticket: string,
): {
  readonly disponible: boolean;
  readonly board: string;
  readonly tarjetas: readonly string[];
  readonly fases: readonly FaseDeTicket[];
  readonly motivo: string | null;
} {
  const tarjetas = tareasDeTicketKanban(board, ticket);
  if (tarjetas === null) {
    return {
      disponible: false,
      board,
      tarjetas: [],
      fases: [],
      motivo: "No hay base legible del board o node:sqlite no está disponible.",
    };
  }

  const eventos: JsonObject[] = [];
  for (const tarjeta of tarjetas) {
    const leidos = leerEventosDeFaseKanban(board, tarjeta);
    if (leidos === null) {
      // Una lectura fallida no puede publicarse como una línea parcial disponible.
      return {
        disponible: false,
        board,
        tarjetas,
        fases: [],
        motivo: `No se pudieron leer los eventos de fase de la tarjeta "${tarjeta}".`,
      };
    }
    eventos.push(...leidos);
  }
  return {
    disponible: true,
    board,
    tarjetas,
    fases: fasesPorTicket(eventos),
    motivo: null,
  };
}

/**
 * Agrupa las sesiones por el tramo de cada fase, por su hora de inicio.
 *
 * La lista vuelve alineada con `fases`: misma longitud y mismo orden, así que
 * `resultado[i]` es lo que corrió durante la fase `i`. Una sesión entra al tramo
 * si su `startedAt` cae en `[inicio, fin)`: el fin pertenece a la fase siguiente
 * —dos marcas consecutivas no se pisan—. La fase en curso, con `fin` en `null`,
 * recibe todas las sesiones desde su inicio.
 *
 * Un tramo con una punta que no se puede parsear no atribuye ninguna sesión: una
 * hora inventada ubicaría trabajo en una fase equivocada, y un cero se leería
 * como un dato. La agrupación es una **vista**: devuelve los mismos objetos que
 * recibe, sin recortarlos ni transformarlos, y no toca el disco.
 */
function sesionesPorTramo<S extends { readonly startedAt: number }>(
  sesiones: readonly S[],
  fases: readonly Pick<FaseDeTicket, "inicio" | "fin">[],
): S[][] {
  return fases.map((fase) => {
    if (fase.inicio === null) return [];
    const inicio = Date.parse(fase.inicio);
    if (Number.isNaN(inicio)) return [];

    // Sin fin declarado la fase corre ahora: todo lo posterior a su inicio entra.
    // Un fin que no parsea invalida el tramo entero, igual que un inicio roto.
    let fin: number | null = null;
    if (fase.fin !== null) {
      fin = Date.parse(fase.fin);
      if (Number.isNaN(fin)) return [];
    }

    return sesiones.filter(
      (sesion) => sesion.startedAt >= inicio && (fin === null || sesion.startedAt < fin),
    );
  });
}

/**
 * El estado público de un ticket (R-EPU-002), o `null` si no se puede leer: un ticket ilegible o
 * inexistente no debe tumbar la respuesta que lo lista.
 */
function estadoPublicoOVacio(paths: RegistryPaths, id: string) {
  try {
    return estadoPublicoDelTicket(paths, id);
  } catch {
    return null;
  }
}

/** Las features que tienen tickets en el registro, con cuántos, por título. */
function featureOptionsDe(
  filas: readonly { readonly id: string }[],
  featureDe: ReadonlyMap<string, { readonly slug: string; readonly title: string }>,
): { slug: string; title: string; count: number }[] {
  const porSlug = new Map<string, { slug: string; title: string; count: number }>();
  for (const fila of filas) {
    const feature = featureDe.get(fila.id);
    if (feature === undefined) continue;
    const opcion = porSlug.get(feature.slug) ?? { ...feature, count: 0 };
    opcion.count += 1;
    porSlug.set(feature.slug, opcion);
  }
  return [...porSlug.values()].sort((a, b) => a.title.localeCompare(b.title, "es"));
}

/**
 * Enrutado de la API.
 *
 * Se separa del servidor HTTP para poder probar cada endpoint llamándolo
 * directamente, sin abrir un puerto.
 */
export async function handleApi(
  method: string,
  path: string,
  body: unknown,
  context: ServerContext,
  search?: URLSearchParams,
): Promise<ApiResponse> {
  const partes = path.split("/").filter((part) => part !== "");
  const query = search ?? new URLSearchParams();
  const paths = context.paths ?? choosePaths(context.root);

  // GET /api/health
  if (method === "GET" && path === "/api/health") {
    return {
      status: 200,
      body: { apiVersion: API_VERSION, root: context.root, ok: true },
    };
  }

  // GET /api/tickets?workflow=&type=&module=&q=&open=&invalid=&limit=
  if (
    method === "GET" &&
    partes.length === 2 &&
    partes[0] === "api" &&
    partes[1] === "tickets"
  ) {
    const params = query ?? new URLSearchParams();
    const registro = listTickets(paths);
    // La feature de cada ticket, de los grafos (`tickets.yaml`). `?feature=` repetido
    // acota la lista —y las cuentas de las pestañas— a esas features; las opciones
    // se cuentan sobre el registro entero para poder sumar otra.
    const featureDe = featurePorTicket(paths.root);
    const featureOptions = featureOptionsDe(registro, featureDe);
    const elegidas = params.getAll("feature").filter((slug) => slug !== "");
    const filas =
      elegidas.length === 0
        ? registro
        : registro.filter((fila) => elegidas.includes(featureDe.get(fila.id)?.slug ?? ""));
    // El turno de cada ticket (R-TRA-001): quién lo tiene y en qué paso de los ocho está. La
    // pestaña elegida filtra antes que el resto, para que el límite cuente sobre ella.
    // El estado público sale de la misma lectura: pedirlo aparte por fila releía el ticket.
    const lecturas = new Map(
      filas.map((fila) => [fila.id, turnoYEstadoPublico(paths, fila.id)]),
    );
    const turnos = new Map([...lecturas].map(([id, lectura]) => [id, lectura.turno]));
    const conTurno = (fila: (typeof filas)[number]) => ({
      workflowStatus: fila.workflowStatus,
      turno: turnos.get(fila.id) ?? null,
    });
    const pestana = params.get("turno");
    const enLaPestana = ["activos", "persona", "agente", "cerrados"].includes(pestana ?? "")
      ? filas.filter((fila) => enPestana(pestana as PestanaDeTurno, conTurno(fila)))
      : filas;
    const filtros: TicketFilters = {
      ...(params.get("workflow") === null
        ? {}
        : { workflowStatus: params.get("workflow") as string }),
      ...(params.get("type") === null ? {} : { type: params.get("type") as string }),
      ...(params.get("module") === null ? {} : { module: params.get("module") as string }),
      ...(params.get("q") === null ? {} : { query: params.get("q") as string }),
      ...(params.get("open") === "1" ? { onlyOpen: true } : {}),
      ...(params.get("empezados") === "1" ? { onlyStarted: true } : {}),
      ...(params.get("invalid") === "1" ? { onlyInvalid: true } : {}),
      ...(params.get("critical") === "1" ? { onlyCritical: true } : {}),
      ...(params.get("con-puntos") === "1" ? { onlyWithOpenPoints: true } : {}),
      ...(params.get("desde") === null ? {} : { desde: params.get("desde") as string }),
      ...(params.get("hasta") === null ? {} : { hasta: params.get("hasta") as string }),
      // Solo los tres campos que el motor conoce. Un nombre inventado se ignora en
      // vez de propagarse: el filtro caería a `updated` sin decirlo.
      ...(["updated", "created", "closedOn"].includes(params.get("fecha") ?? "")
        ? { dateField: params.get("fecha") as "updated" | "created" | "closedOn" }
        : {}),
      // Solo las columnas que el motor conoce: un nombre inventado se ignora en vez
      // de ordenar por algo que la lista no muestra.
      ...(CAMPOS_ORDENABLES.includes(
        params.get("orden") as (typeof CAMPOS_ORDENABLES)[number],
      )
        ? { sortBy: params.get("orden") as (typeof CAMPOS_ORDENABLES)[number] }
        : {}),
      ...(params.get("sentido") === "asc" || params.get("sentido") === "desc"
        ? { sortDir: params.get("sentido") as "asc" | "desc" }
        : {}),
      ...(params.get("limit") === null
        ? {}
        : { limit: Number.parseInt(params.get("limit") as string, 10) }),
    };
    return {
      status: 200,
      body: {
        summary: { ...summarize(filas), porTurno: contarPorTurno(filas.map(conTurno)) },
        tickets: filterTickets(enLaPestana, filtros).map((fila) => ({
          ...fila,
          publicState: lecturas.get(fila.id)?.estadoPublico ?? null,
          turno: turnos.get(fila.id) ?? null,
          feature: featureDe.get(fila.id) ?? null,
        })),
        featureOptions,
      },
    };
  }

  // GET /api/inicio
  //
  // Lo que espera una decisión de la persona, las cifras del registro y lo hecho hoy, para la
  // vista Inicio (R-MARCO-005). Solo lectura: las reglas son las del motor (D-001).
  if (method === "GET" && path === "/api/inicio") {
    return { status: 200, body: leerInicio(paths) };
  }

  // GET /api/providers/:id/models
  //
  // La lista de modelos de un proveedor, para el selector de dos niveles y para
  // los conjuntos —heredoc, args—. Se pide al proveedor y no se inventa: uno que
  // no la publique devuelve 501 y la pantalla ofrece escribir el identificador,
  // que es más honesto que un desplegable que falla al abrirse.
  if (
    method === "GET" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "providers" &&
    partes[3] === "models"
  ) {
    const id = partes[2] as string;
    // Lo declarado en `config.yaml` entra además de lo que el proveedor publique.
    // Es lo que hace usable un proveedor sin catálogo —codex— y lo que permite
    // usar un modelo que el catálogo no lista pero el endpoint acepta.
    const candidatos = readProviderCandidates(readConfig(context.root), id);
    const resultado = await listProviderModels(id, {
      filePath: context.credentialsFile,
      env: context.env,
      candidates: candidatos,
      ...(context.fetchImpl === undefined ? {} : { fetchImpl: context.fetchImpl }),
    });
    if (resultado === null) {
      return {
        status: 501,
        body: {
          error:
            `"${id}" no publica su lista de modelos y el proyecto no declara ` +
            "ninguno. Escríbelos en `.valmen/config.yaml`, bajo " +
            `\`providers.${id}.candidates\`, y aparecerán aquí para elegirlos.`,
          models: [],
          hint: "declara candidates en config.yaml",
        },
      };
    }
    if (!resultado.ok) {
      // 502 con lo declarado incluido: que el catálogo falle no vacía la lista
      // que el usuario escribió.
      return {
        status: 502,
        body: {
          error: resultado.error,
          models: resultado.models,
          ...(resultado.models.length === 0
            ? {}
            : { note: "La lista de abajo es la que declara el proyecto." }),
        },
      };
    }
    return {
      status: 200,
      body: {
        models: resultado.models,
        configured: resultado.configured,
        source: resultado.source,
      },
    };
  }

  // POST /api/providers/:id/models/test
  //
  // Prueba que un identificador de modelo responda con la credencial configurada.
  // Es lo que convierte el selector en algo en lo que se puede confiar: un
  // `gpt-5.6-terrra` con una erre de más pasa la configuración, se guarda, y
  // falla en mitad de un gate con un error del proveedor que no dice qué se
  // escribió mal.
  if (
    method === "POST" &&
    partes.length === 5 &&
    partes[0] === "api" &&
    partes[1] === "providers" &&
    partes[3] === "models" &&
    partes[4] === "test"
  ) {
    const id = partes[2] as string;
    const modelo = (body as { model?: unknown }).model;
    if (typeof modelo !== "string" || modelo.trim() === "") {
      return { status: 400, body: { error: "Falta `model`." } };
    }
    const resultado = await testProviderModel(id, modelo, {
      filePath: context.credentialsFile,
      env: context.env,
      ...(context.fetchImpl === undefined ? {} : { fetchImpl: context.fetchImpl }),
    });
    // Un modelo rechazado no es un error del servidor: la pantalla lo muestra
    // donde el usuario escribió, igual que hace con una clave que no conecta.
    return { status: 200, body: resultado };
  }

  // GET /api/portafolio?desde=&hasta=
  if (method === "GET" && path === "/api/portafolio") {
    for (const key of query.keys()) {
      if (key !== "desde" && key !== "hasta") {
        return {
          status: 400,
          body: {
            error:
              "El portafolio solo admite `desde` y `hasta`; no acepta rutas ni selección de proyecto.",
          },
        };
      }
    }
    const desde = valorDeQuery(query, "desde");
    const hasta = valorDeQuery(query, "hasta");
    const range = portfolioRange({
      ...(desde === undefined ? {} : { desde }),
      ...(hasta === undefined ? {} : { hasta }),
    });
    const validDate = (date: string): boolean =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date;
    if (!validDate(range.desde) || !validDate(range.hasta) || range.desde > range.hasta) {
      return {
        status: 400,
        body: {
          error:
            "El rango debe contener fechas válidas YYYY-MM-DD, con `desde` anterior o igual a `hasta`.",
        },
      };
    }
    const catalog = listAuthorizedProjects({
      bindingsFile: context.bindingsFile ?? machineBindingsPath(homedir()),
    });
    const projects = listPortfolioRows(
      catalog,
      context.root,
      range,
      context.home === undefined ? {} : { home: context.home },
    );
    return {
      status: 200,
      body: {
        available: catalog.available,
        reason: catalog.reason,
        range,
        projects,
        summary: summarizePortfolio(projects),
      },
    };
  }

  // GET /api/processes
  if (
    method === "GET" &&
    partes.length === 2 &&
    partes[0] === "api" &&
    partes[1] === "processes"
  ) {
    const procesos = listProcessRows(context.root);
    const corridas = listRunRows(context.root);
    const gates = listGateRows(context.root);
    return {
      status: 200,
      body: {
        summary: summarizeProcesses(procesos, corridas, gates),
        processes: procesos,
        runs: corridas,
        gates,
      },
    };
  }

  // POST /api/processes/gates/:gate/approve
  //
  // Aprueba un gate de proceso. No retoma nada: decidir y continuar son dos actos
  // distintos, y juntarlos haría que aprobar tuviera efectos que quien aprueba no
  // ve. Retomar es `valmen process resume`.
  if (
    method === "POST" &&
    partes.length === 5 &&
    partes[0] === "api" &&
    partes[1] === "processes" &&
    partes[2] === "gates" &&
    partes[4] === "approve"
  ) {
    const gate = partes[3] as string;
    const datos = body as {
      actor?: unknown;
      reason?: unknown;
      run?: unknown;
      phrase?: unknown;
    };
    const actor = typeof datos.actor === "string" ? datos.actor.trim() : "";
    if (actor === "") {
      return {
        status: 400,
        body: { error: "Aprobar un gate necesita un responsable: falta `actor`." },
      };
    }
    try {
      const aprobacion = approveGate(
        context.root,
        gate,
        actor,
        typeof datos.reason === "string" ? datos.reason : "",
        new Date(),
        {
          ...(typeof datos.run === "string" ? { runId: datos.run } : {}),
          ...(typeof datos.phrase === "string" ? { phrase: datos.phrase } : {}),
        },
      );
      return {
        status: 200,
        body: {
          ok: true,
          gate,
          actor: aprobacion.actor,
          at: aprobacion.at,
          details: `Gate "${gate}" aprobado por ${aprobacion.actor}.`,
        },
      };
    } catch (caught) {
      const failure = toFailure(caught);
      return { status: 400, body: { error: failure.message } };
    }
  }

  // GET /api/features
  if (
    method === "GET" &&
    partes.length === 2 &&
    partes[0] === "api" &&
    partes[1] === "features"
  ) {
    const filas = listFeatureRows(context.root);
    return {
      status: 200,
      body: { summary: summarizeFeatures(filas), features: filas },
    };
  }

  // POST /api/features/:slug/transition
  //
  // Mueve el estado de una feature. Igual que con un ticket, los destinos los
  // calcula el servidor a partir de la tabla del contrato: si la interfaz los
  // dedujera por su cuenta, un cambio en la máquina de estados dejaría a la app
  // ofreciendo movimientos ilegales.
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "features" &&
    partes[3] === "transition"
  ) {
    const slug = partes[2] as string;
    const to = (body as { to?: unknown }).to;
    if (typeof to !== "string" || to === "") {
      return { status: 400, body: { error: "Falta `to`." } };
    }
    try {
      const fila = advanceFeature({ root: context.root, slug, to });
      return {
        status: 200,
        body: {
          ok: true,
          state: fila.state,
          via: fila.via ?? [],
          details:
            `La feature ${slug} pasó a ${fila.state}` +
            (fila.via === undefined || fila.via.length === 0
              ? "."
              : `, pasando por ${fila.via.join(" → ")}.`),
        },
      };
    } catch (caught) {
      const failure = toFailure(caught);
      return { status: 400, body: { error: failure.message } };
    }
  }

  // POST /api/features/:slug/materialize
  //
  // Escribe en el registro los tickets del grafo que falten. Es el paso que
  // convierte el plan en trabajo: hasta ahora se hacía a mano, ticket por ticket,
  // y una feature descomponible podía quedarse semanas con sus tickets planeados
  // sin que nadie los escribiera. `dryRun` dice qué haría sin escribir nada.
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "features" &&
    partes[3] === "materialize"
  ) {
    const slug = partes[2] as string;
    const dryRun = (body as { dryRun?: unknown }).dryRun === true;
    try {
      const resultado = materializeFeature(paths, slug, {
        write: !dryRun,
        allowExternalLinks:
          (body as { allowExternalLinks?: unknown }).allowExternalLinks === true,
      });
      return {
        status: 200,
        body: {
          ok: true,
          created: resultado.created,
          skipped: resultado.skipped,
          details: renderMaterialization(slug, resultado, { dryRun }).trimEnd(),
        },
      };
    } catch (caught) {
      const failure = toFailure(caught);
      return { status: 400, body: { ok: false, error: failure.message } };
    }
  }

  // POST /api/features/:slug/decompose
  //
  // Descompone una feature desde la pantalla, con el modelo del rol `architect`.
  // Es el paso que más valor tiene de la vista de features y el único que obligaba
  // a abrir la terminal para completar el ciclo.
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "features" &&
    partes[3] === "decompose"
  ) {
    const slug = partes[2] as string;
    const datos = body as { dryRun?: unknown; model?: unknown; provider?: unknown };
    const arquitecto = architectRoutingFor(context.root);
    const modelo =
      typeof datos.model === "string" && datos.model !== ""
        ? datos.model
        : arquitecto.model;
    if (modelo === "") {
      return {
        status: 400,
        body: {
          error:
            "No hay modelo para el rol architect. Configúralo en Modelos o en " +
            ".valmen/routing.yaml.",
        },
      };
    }
    const escribir = datos.dryRun !== true;

    // La credencial se resuelve con el archivo de **este** servidor. Sin esto,
    // `callChat` leía el del `$HOME` y la descomposición usaba una clave que el
    // servidor no tenía configurada.
    const proveedor =
      typeof datos.provider === "string" && datos.provider !== ""
        ? datos.provider
        : arquitecto.provider;
    const apiKey = apiKeyWithPrecedence(proveedor, context.credentialsFile, context.env);
    if (apiKey === null) {
      return {
        status: 400,
        body: {
          error:
            `No hay credencial para ${proveedor}. Configúrala en Proveedores antes de ` +
            "descomponer.",
        },
      };
    }

    try {
      const resultado = await decomposeFeature({
        root: context.root,
        slug,
        write: escribir,
        callModel: async (entrada) => {
          const respuesta = await callChat({
            apiKey,
            // El `fetchImpl` del contexto, sin el cual las pruebas de esta ruta
            // salen a la red de verdad y tardan trece segundos en fallar.
            ...(context.fetchImpl === undefined ? {} : { fetchImpl: context.fetchImpl }),
            provider:
              typeof datos.provider === "string" && datos.provider !== ""
                ? datos.provider
                : arquitecto.provider,
            model: modelo,
            // El presupuesto de salida es generoso porque un modelo que razona
            // gasta tokens pensando **antes** de escribir.
            maxTokens: 64_000,
            // Quince minutos: el tope por defecto de una llamada —90 segundos—
            // alcanza para una pregunta y no para un grafo razonado a esfuerzo
            // alto, y una spec de 70 requisitos no cupo en cinco. El fallo, si no,
            // se ve como un timeout del proveedor.
            timeoutMs: 900_000,
            effort: arquitecto.effort,
            messages: [
              {
                role: "system",
                content: sistemaDescomposicion(topeDeEntrega(context.root)),
              },
              { role: "user", content: decompositionPrompt(entrada) },
            ],
            structured: {
              name: "feature_decomposition",
              description: "El grafo de tickets de la feature.",
              schema: esquemaDescomposicion(topeDeEntrega(context.root)),
            },
          });
          return {
            proposal: JSON.parse(respuesta.content) as unknown,
            decomposer: {
              provider:
                typeof datos.provider === "string" && datos.provider !== ""
                  ? datos.provider
                  : arquitecto.provider,
              model: respuesta.model,
              ...(respuesta.usage.costUsd === null
                ? {}
                : { costUsd: respuesta.usage.costUsd }),
            },
          };
        },
      });

      if (escribir) {
        advanceFeature({ root: context.root, slug, to: "decomposed" });
      }
      return { status: 200, body: { ok: true, ...resultado } };
    } catch (caught) {
      const failure = toFailure(caught);
      // Una descomposición que no pasa la compuerta no es un fallo del servidor:
      // la pantalla muestra el motivo donde se pidió.
      return { status: 200, body: { ok: false, error: failure.message } };
    }
  }

  // GET /api/features/:slug
  if (
    method === "GET" &&
    partes.length === 3 &&
    partes[0] === "api" &&
    partes[1] === "features"
  ) {
    const detalle = readFeatureDetail(context.root, partes[2] as string);
    if (detalle === null) {
      return {
        status: 404,
        body: { error: `No existe la feature "${partes[2]}".` },
      };
    }
    return { status: 200, body: detalle };
  }

  // GET /api/ticket/fases?ticket=&directory=&board=
  //
  // La secuencia de fases del ticket —cada tramo con su inicio, su fin y su
  // duración— derivada del bloque `Eventos` que ya lee el detalle del ticket, más
  // la línea de tiempo de sus sesiones. Es solo lectura: no escribe nada del
  // registro ni de la contabilidad.
  //
  // La disponibilidad va declarada como `disponible`, con la misma regla que
  // `GET /api/timeline`: sin base de contabilidad no se finge una línea vacía que
  // se leería como «no costó nada».
  if (method === "GET" && path === "/api/ticket/fases") {
    const ticket = valorDeQuery(query, "ticket");
    const directory = valorDeQuery(query, "directory") ?? paths.root;

    if (ticket === undefined) {
      return { status: 400, body: { error: "Falta el parámetro `ticket`." } };
    }

    const detalle = readTicket(paths, ticket);
    if (detalle === null) {
      return { status: 404, body: { error: `No existe el ticket "${ticket}".` } };
    }

    const linea = leerLineaDeTiempo(directory, { ticketId: ticket });
    const fases = fasesPorTicket(detalle.events);
    const board = valorDeQuery(query, "board") ?? "default";
    return {
      status: 200,
      body: {
        ticket,
        fases,
        kanban: fasesDeBoard(board, ticket),
        timeline: linea === null ? { disponible: false } : { disponible: true, ...linea },
        // La vista por fase de la misma lista de sesiones: la lista plana sigue
        // completa y esto solo dice en qué tramo cayó cada una. Sin base de
        // contabilidad queda una estructura vacía por fase, no una lista
        // recortada que se lea como «no hubo sesiones».
        sesionesPorFase: sesionesPorTramo(linea === null ? [] : linea.sessions, fases),
      },
    };
  }

  // GET /api/timeline?ticket=&directory=
  //
  // Quién intervino, con qué modelo y a qué coste. El dato se **lee** de la
  // contabilidad que el cliente de agentes ya escribe en su propia base —opencode
  // guarda coste por mensaje, tokens, proveedor, modelo y agente—, y no se le
  // pregunta al modelo: un agente que reporta su propio gasto puede reportar de
  // menos y no habría forma de notarlo.
  //
  // `available: false` es distinto de una línea de tiempo vacía: significa que no
  // hay base que leer, y la pantalla tiene que poder decir «no hay datos» en vez de
  // mostrar un cero que se lee como «no costó nada».
  if (method === "GET" && path === "/api/timeline") {
    const ticket = valorDeQuery(query, "ticket");
    const directory = valorDeQuery(query, "directory") ?? paths.root;
    const linea = leerLineaDeTiempo(directory, {
      ...(ticket === undefined ? {} : { ticketId: ticket }),
    });

    // El desglose de compuertas va junto: el costo de decidir también es costo
    // del ticket, y los recibos lo traen de primera mano —el harness lo pagó—.
    // Sin ticket no hay recibos que desglosar; el vacío se declara igual.
    const compuertas =
      ticket === undefined
        ? []
        : readReceipts(choosePaths(directory), ticket).map((recibo) => ({
            gate: recibo.gate,
            outcome: recibo.outcome,
            actor: recibo.actor,
            decidedAt: recibo.decidedAt,
            model:
              recibo.model === null
                ? null
                : `${recibo.model.provider}/${recibo.model.model}`,
            inputTokens: recibo.usage?.inputTokens ?? 0,
            outputTokens: recibo.usage?.outputTokens ?? 0,
            costUsd: recibo.usage?.costUsd ?? 0,
          }));

    return {
      status: 200,
      body:
        linea === null
          ? {
              available: false,
              directory,
              reason:
                "No se encontró la contabilidad de ningún agente (opencode, codex, Claude " +
                "Code ni Hermes). Sin ella no hay forma de saber qué modelo intervino ni " +
                "cuánto costó.",
              // Los recibos no dependen de la contabilidad del cliente: el harness
              // los escribió y la pantalla puede mostrarlos aunque no haya sesiones.
              compuertas,
            }
          : { available: true, directory, ...linea, compuertas },
    };
  }

  // GET /api/journeys
  //
  // Hoja de ruta de solo lectura. La selección del proyecto ya se resolvió al
  // construir el contexto de esta petición: no admite rutas ni perfiles de la
  // query porque esa sería una segunda puerta para saltar el binding autorizado.
  if (method === "GET" && path === "/api/journeys") {
    try {
      const project = proyectoAutorizadoParaEjecucion(context);
      // La vigente: la del avance o, si todas terminaron, la última (R-VIS-001). `?todas=1`
      // devuelve el histórico; en los dos casos la respuesta declara cuál es la vigente.
      const vigente = jornadaVigenteDelProyecto(project, new Date());
      const roadmap =
        valorDeQuery(query, "todas") !== undefined || vigente === null
          ? readJourneyRoadmap(project)
          : readJourneyRoadmap(project, { journeyId: vigente });
      return { status: 200, body: { ...roadmap, vigente } };
    } catch (caught) {
      return { status: 400, body: { error: toFailure(caught).message } };
    }
  }

  // GET /api/corrida/agentes?sesion=
  //
  // Qué hace cada subagente de la corrida orquestada, leído de sus transcripts.
  // Solo lectura y lista blanca de metadatos: nunca texto de prompts ni de
  // herramientas. La única excepción es el texto de la pregunta al usuario y su
  // respuesta (R-DAT-004, decisión escrita del PO), recortados y solo cuando el
  // servidor escucha en la máquina local: `writeToken` solo existe con `--host`
  // fuera de loopback. `sesion` es un identificador simple, no una ruta.
  if (method === "GET" && path === "/api/corrida/agentes") {
    const sesion = valorDeQuery(query, "sesion");
    if (sesion !== undefined && !esSesionValida(sesion)) {
      return {
        status: 400,
        body: { error: "El parámetro `sesion` debe ser un identificador simple." },
      };
    }
    let project: AuthorizedProject | undefined;
    try {
      project = proyectoAutorizadoParaEjecucion(context);
    } catch {
      project = undefined; // sin proyecto autorizado la fase confirmada es null
    }
    return {
      status: 200,
      body: {
        agentes: leerAgentesDeCorrida(context.root, {
          paths,
          ...(context.home === undefined ? {} : { home: context.home }),
          ...(sesion === undefined ? {} : { sesion }),
          ...(project === undefined ? {} : { project }),
          conTexto: context.writeToken === undefined,
        }),
      },
    };
  }

  // GET /api/corrida/resumen
  //
  // El resumen de la corrida por feature en curso: tramo, sesiones vivas, contadores, lo que
  // espera al PO y el consumo del tramo (R-RES-001 a R-RES-003). Solo lectura y sin token: el GET
  // queda fuera de `exigirTokenEnEscritura`. Sin texto de prompts ni de preguntas, porque este
  // endpoint también se sirve fuera de la máquina.
  if (method === "GET" && path === "/api/corrida/resumen") {
    try {
      const project = proyectoAutorizadoParaEjecucion(context);
      return {
        status: 200,
        body: leerResumenDeCorrida(context.root, {
          project,
          paths,
          ...(context.home === undefined ? {} : { home: context.home }),
        }),
      };
    } catch (caught) {
      return { status: 400, body: { error: toFailure(caught).message } };
    }
  }

  // GET /api/execution-freshness
  // La fuente se resuelve por el mismo contexto autorizado que Jornadas; nunca
  // por un perfil o ruta que el navegador pueda elegir.
  if (method === "GET" && path === "/api/execution-freshness") {
    try {
      const project = proyectoAutorizadoParaEjecucion(context);
      return {
        status: 200,
        body: { projectId: project.projectId, sources: readSourceFreshness(project) },
      };
    } catch (caught) {
      return { status: 400, body: { error: toFailure(caught).message } };
    }
  }

  // GET /api/execution-events?after=&limit=
  //
  // Contrato incremental para el cliente que ya resolvió su proyecto mediante
  // X-Valmen-Project. No expone rutas de disco ni sesiones: la frontera y los
  // hechos pertenecen al historial append-only del proyecto autorizado.
  if (method === "GET" && path === "/api/execution-events") {
    try {
      const after = enteroDeQuery(query, "after") ?? 0;
      const limit = enteroDeQuery(query, "limit");
      const options = limit === undefined ? {} : { limit };
      return {
        status: 200,
        body: createExecutionContract(proyectoAutorizadoParaEjecucion(context)).readEvents(
          after,
          options,
        ),
      };
    } catch (caught) {
      return { status: 400, body: { error: toFailure(caught).message } };
    }
  }

  // GET /api/standards
  //
  // Los estándares en vigor y las propuestas pendientes. Es la vista que faltaba:
  // un estándar que solo vive en un archivo del repositorio se lee cuando alguien
  // se acuerda, y el que decide si una propuesta entra en vigor necesita verla
  // junto a lo que ya está en vigor para no duplicar ni contradecir.
  if (method === "GET" && path === "/api/standards") {
    const archivos = standardsFiles(paths.root);
    return {
      status: 200,
      body: {
        standards: archivos.map((archivo) => {
          let content = "";
          try {
            content = readFileSync(join(paths.root, archivo.path), "utf8");
          } catch {
            content = "";
          }
          return { area: archivo.area, path: archivo.path, content };
        }),
        proposals: listProposals(paths),
      },
    };
  }

  // POST /api/standards/:id/decision
  //
  // Aceptar es lo que pone una regla en vigor, y por eso es una decisión de una
  // persona: el agente propone y espera. Al aceptarla se escribe en
  // `.valmen/rules/estandares-<área>.md`, y el `valmen sync` posterior la lleva al
  // `AGENTS.md`.
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "standards" &&
    partes[3] === "decision"
  ) {
    const id = (partes[2] as string).toUpperCase();
    const datos = body as { decision?: unknown };

    if (datos.decision !== "aceptado" && datos.decision !== "descartado") {
      return {
        status: 400,
        body: { error: "La decisión debe ser `aceptado` o `descartado`." },
      };
    }

    try {
      const resultado = decideProposal(paths, id, datos.decision);
      return {
        status: 200,
        body: {
          ok: true,
          propuesta: resultado.propuesta,
          writtenTo: resultado.writtenTo,
          details:
            resultado.writtenTo === null
              ? `${id} descartado.`
              : `${id} aceptado: la regla quedó en ${resultado.writtenTo}. ` +
                "Ejecute `valmen sync` para que entre al AGENTS.md del proyecto.",
        },
      };
    } catch (caught) {
      const failure = toFailure(caught);
      return { status: 409, body: { ok: false, error: failure.message } };
    }
  }

  // GET /api/report?desde=&hasta=&type=&q=
  //
  // El reporte en Markdown, el mismo que produce `valmen report`. Es lo único
  // del visor anterior que la pantalla no cubría, y tiene que salir de aquí y no
  // de la interfaz: si el botón y el comando compusieran el texto por su cuenta,
  // el reporte que se pega en un correo podría no ser el que dice el CLI.
  if (method === "GET" && path === "/api/report") {
    const porDefecto = defaultReportRange(new Date(), zonaDelProyecto(paths.root));
    const desde = valorDeQuery(query, "desde") ?? porDefecto.desde;
    const hasta = valorDeQuery(query, "hasta") ?? porDefecto.hasta;
    const type = valorDeQuery(query, "type");
    const q = valorDeQuery(query, "q");

    const entradas = filterReport(closedTickets(paths), {
      desde,
      hasta,
      ...(type === undefined ? {} : { type }),
      ...(q === undefined ? {} : { query: q }),
    });

    return {
      status: 200,
      body: {
        markdown: renderReport(entradas, desde, hasta),
        count: entradas.length,
        range: { from: desde, to: hasta },
        // El nombre del archivo lo decide el servidor para que el botón y un
        // `curl` produzcan el mismo artefacto con el mismo nombre.
        filename: `tickets-cerrados-${desde}-a-${hasta}.md`,
      },
    };
  }

  // GET /api/tickets/:id/executions
  if (
    method === "GET" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "executions"
  ) {
    const ticket = partes[2] as string;
    if (readTicket(paths, ticket) === null)
      return { status: 404, body: { error: `No existe el ticket "${ticket}".` } };
    try {
      return {
        status: 200,
        body: {
          ticket,
          executions: readExecutionPanel(proyectoAutorizadoParaEjecucion(context), ticket),
        },
      };
    } catch (caught) {
      return { status: 400, body: { error: toFailure(caught).message } };
    }
  }

  // GET /api/tickets/:ticket/executions/:execution/messages?attempt=&session=&after=&limit=
  if (
    method === "GET" &&
    partes.length === 6 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "executions" &&
    partes[5] === "messages"
  ) {
    const ticket = partes[2] as string;
    const attemptId = valorDeQuery(query, "attempt");
    const sessionId = valorDeQuery(query, "session");
    if (attemptId === undefined || sessionId === undefined) {
      return {
        status: 400,
        body: { error: "Faltan los parámetros `attempt` o `session`." },
      };
    }
    try {
      const afterId = enteroDeQuery(query, "after");
      const limit = enteroDeQuery(query, "limit");
      return {
        status: 200,
        body: readExecutionVisibleMessages({
          project: proyectoAutorizadoParaEjecucion(context),
          ticketId: ticket,
          executionId: partes[4] as string,
          attemptId,
          sessionId,
          ...(afterId === undefined ? {} : { afterId }),
          ...(limit === undefined ? {} : { limit }),
        }),
      };
    } catch (caught) {
      return { status: 400, body: { error: toFailure(caught).message } };
    }
  }

  // GET /api/tickets/:id
  if (
    method === "GET" &&
    partes.length === 3 &&
    partes[0] === "api" &&
    partes[1] === "tickets"
  ) {
    const detalle = readTicket(paths, partes[2] as string);
    if (detalle === null) {
      return { status: 404, body: { error: `No existe el ticket "${partes[2]}".` } };
    }
    let porRatificar: string[] = [];
    try {
      const ubicado = findTicket(paths, detalle.id);
      if (ubicado !== undefined) {
        porRatificar = decisionesPorRatificar(parseTicket(ubicado.text)).map((p) => p.resumen);
      }
    } catch {
      porRatificar = [];
    }
    return {
      status: 200,
      body: {
        ...detalle,
        publicState: estadoPublicoOVacio(paths, detalle.id),
        // El ciclo de ocho pasos y «Te toca» (R-TRA-002): campos añadidos, nada se quita.
        turno: turnoDelTicket(paths, detalle.id),
        porRatificar,
        contratoDePruebas: contratoDePruebas(detalle.sections),
      },
    };
  }

  // POST /api/tickets/:id/pruebas-del-responsable
  //
  // El resultado de las pruebas del responsable desde «Te toca» (R-TRA-002). Es una acción de una
  // persona: exige su nombre y su frase literal, anota en `## Pruebas` la línea que `in_qa` pide
  // (`anotarResultadoDelResponsable`) y mueve el ticket con `transition`, que aplica las mismas
  // precondiciones que el CLI. No aprueba la QA ni cierra nada.
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "pruebas-del-responsable"
  ) {
    const id = partes[2] as string;
    const datos = (body ?? {}) as { resultado?: unknown; actor?: unknown; frase?: unknown };
    const actor = typeof datos.actor === "string" ? datos.actor.trim() : "";
    const frase = typeof datos.frase === "string" ? datos.frase.trim() : "";
    if (actor === "" || frase === "") {
      return {
        status: 400,
        body: { ok: false, error: "Falta tu nombre o tu frase literal: sin ellos el resultado no es auditable." },
      };
    }
    if (datos.resultado !== "pasaron" && datos.resultado !== "fallo" && datos.resultado !== "omitir") {
      return { status: 400, body: { ok: false, error: "`resultado` debe ser pasaron, fallo u omitir." } };
    }
    const ubicado = findTicket(paths, id);
    if (ubicado === undefined) {
      return { status: 404, body: { ok: false, error: `No existe el ticket "${id}".` } };
    }
    const estado = parseTicket(ubicado.text).fields.workflow_status;
    if (estado !== "awaiting_user_tests") {
      return {
        status: 409,
        body: { ok: false, error: `El ticket está en ${estado}: el resultado de las pruebas solo se anota en awaiting_user_tests.` },
      };
    }
    try {
      anotarResultadoDelResponsable({ paths, ticketId: id, resultado: datos.resultado, actor, frase });
    } catch (caught) {
      return { status: 409, body: { ok: false, error: toFailure(caught).message } };
    }
    try {
      const movido = transition({ paths, ticketId: id, entity: "ticket", to: "in_qa" });
      return { status: 200, body: { ok: true, details: movido.details } };
    } catch (caught) {
      // La línea ya anotada queda: es el resultado que dio la persona.
      return {
        status: 409,
        body: { ok: false, error: `Resultado anotado, pero el ticket no pasó a in_qa: ${toFailure(caught).message}` },
      };
    }
  }

  // GET /api/tickets/:id/gates
  if (
    method === "GET" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "gates"
  ) {
    const id = partes[2] as string;
    const tarjetas = listGateCards(paths, id);
    if (tarjetas === null) {
      return { status: 404, body: { error: `No existe el ticket "${id}".` } };
    }
    return {
      status: 200,
      body: {
        gates: tarjetas,
        decisions: listGateDecisions(paths, id),
        corrections: pendingCorrections(paths, id),
        // Los estados a los que el ticket puede ir **hoy**, según la tabla.
        // Los calcula el servidor porque la tabla es del contrato: si la
        // interfaz los dedujera por su cuenta, un cambio en la máquina de
        // estados dejaría a la app ofreciendo movimientos ilegales.
        transitions: transitionsOf(paths, id),
      },
    };
  }

  // POST /api/tickets/:id/consumo
  //
  // Guarda en el ticket una foto del consumo de sus sesiones. Es la mitad durable
  // de la línea de tiempo: la pantalla la muestra en vivo, pero un ticket tiene
  // que poder auditarse meses después, y para entonces la contabilidad del cliente
  // puede no existir.
  //
  // Va en el bloque `## Consumo de IA`, que es append-only: guardar dos veces deja
  // dos registros y no reescribe el primero.
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "consumo"
  ) {
    const id = partes[2] as string;
    const foto = guardarFotoEnTicket(paths, id);

    if (foto === null) {
      return {
        status: 409,
        body: {
          error:
            "No hay consumo que registrar para este ticket: no se encontró la " +
            "contabilidad del cliente, o ninguna de sus sesiones lo trabajó.",
        },
      };
    }

    return {
      status: 200,
      body: {
        entradas: foto.entradas,
        detalle: foto.detalle,
        // Se recarga la vista desde el cliente: el ticket cambió y el bloque de
        // consumo tiene que reflejarlo sin recargar la página a mano.
        ticket: readTicket(paths, id),
      },
    };
  }

  // POST /api/tickets/:id/transition
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "transition"
  ) {
    const id = partes[2] as string;
    const datos = body as {
      entity?: unknown;
      to?: unknown;
      pointId?: unknown;
      reason?: unknown;
      version?: unknown;
    };

    if (
      datos.entity !== "ticket" &&
      datos.entity !== "point" &&
      datos.entity !== "release"
    ) {
      return {
        status: 400,
        body: { error: "`entity` debe ser ticket, point o release." },
      };
    }
    if (typeof datos.to !== "string" || datos.to === "") {
      return { status: 400, body: { error: "Falta `to`." } };
    }

    try {
      const resultado = transition({
        paths,
        ticketId: id,
        entity: datos.entity,
        to: datos.to,
        ...(typeof datos.pointId === "string" ? { pointId: datos.pointId } : {}),
        ...(typeof datos.reason === "string" ? { reason: datos.reason } : {}),
        ...(typeof datos.version === "string" ? { version: datos.version } : {}),
      });

      // Cerrar guarda el consumo, igual que desde el CLI y desde el MCP: el
      // ticket tiene que poder auditarse cuando la contabilidad del agente ya no
      // exista, y eso no puede depender de por dónde se cerró.
      const consumo =
        datos.entity === "ticket" && datos.to === "closed"
          ? guardarFotoEnTicket(paths, id)
          : null;

      return {
        status: 200,
        body: {
          ok: true,
          details:
            resultado.details +
            (consumo === null
              ? ""
              : `\nConsumo registrado en el ticket: ${consumo.detalle}`),
        },
      };
    } catch (caught) {
      // El motor explica por qué no se puede —transición ilegal, precondición
      // incumplida— y ese mensaje es el que hay que mostrar.
      const fallo = toFailure(caught);
      return {
        status: 409,
        body: { ok: false, error: fallo.message, exitCode: fallo.exitCode },
      };
    }
  }

  // POST /api/tickets/:id/gates/:gateId/run
  if (
    method === "POST" &&
    partes.length === 6 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "gates" &&
    partes[5] === "run"
  ) {
    const id = partes[2] as string;
    const gateId = partes[4] as string;
    const datos = body as { evaluator?: unknown };
    const evaluador = isEvaluatorId(datos.evaluator) ? datos.evaluator : undefined;
    if (datos.evaluator !== undefined && evaluador === undefined) {
      return {
        status: 400,
        body: { error: `Evaluador desconocido: ${String(datos.evaluator)}.` },
      };
    }

    let resultado: GateRunOutcome;
    try {
      resultado = await runTicketGate(paths, id, gateId, {
        ...(evaluador === undefined || evaluador === "auto" ? {} : { evaluator: evaluador }),
        ...(context.jev === undefined ? {} : { jev: context.jev }),
        ...(context.judge === undefined ? {} : { judge: context.judge }),
        // El archivo del servidor, no el del `$HOME`: es el que el usuario
        // configuró en la pantalla, y la evaluación tiene que usar ese.
        credentialsFile: context.credentialsFile,
      });
    } catch (caught) {
      // Ya corre el mismo gate para este ticket: no se anexa un segundo recibo.
      if (caught instanceof GateEnCursoError) {
        return { status: 409, body: { ok: false, error: caught.message } };
      }
      throw caught;
    }

    // Un bloqueo por checks mecánicos es un resultado, no un error del servidor:
    // se devuelve 200 con el motivo para que la pantalla lo explique.
    return { status: 200, body: resultado };
  }

  // POST /api/tickets/:id/gates/:receiptId/decision
  if (
    method === "POST" &&
    partes.length === 6 &&
    partes[0] === "api" &&
    partes[1] === "tickets" &&
    partes[3] === "gates" &&
    partes[5] === "decision"
  ) {
    const id = partes[2] as string;
    const receiptId = partes[4] as string;
    const datos = body as {
      decision?: unknown;
      actor?: unknown;
      reason?: unknown;
      channel?: unknown;
    };

    if (datos.decision !== "approve" && datos.decision !== "reject") {
      return {
        status: 400,
        body: { error: "La decisión debe ser `approve` o `reject`." },
      };
    }
    if (typeof datos.actor !== "string" || datos.actor.trim() === "") {
      return {
        status: 400,
        body: { error: "Falta `actor`: una decisión humana necesita responsable." },
      };
    }

    const resultado = recordHumanDecision(paths, id, receiptId, {
      decision: datos.decision,
      actor: datos.actor,
      reason: typeof datos.reason === "string" ? datos.reason : "",
      ...(typeof datos.channel === "string" ? { channel: datos.channel } : {}),
    });

    return resultado.ok
      ? { status: 200, body: resultado }
      : { status: 409, body: resultado };
  }

  // GET /api/config
  if (method === "GET" && path === "/api/config") {
    const estado = checkConfig(context.root, readConfigText(context.root));
    return {
      status: 200,
      body: { config: estado, impact: projectionImpact(context.root, estado.text) },
    };
  }

  // POST /api/config/check  — analiza y muestra el efecto, sin escribir
  if (method === "POST" && path === "/api/config/check") {
    const datos = body as { text?: unknown };
    if (typeof datos.text !== "string") {
      return { status: 400, body: { error: "Falta el campo `text`." } };
    }
    const estado: ConfigState = checkConfig(context.root, datos.text);
    return {
      status: 200,
      body: {
        config: estado,
        impact: estado.ok ? projectionImpact(context.root, datos.text) : null,
      },
    };
  }

  // PUT /api/config  — guarda solo si el texto parsea
  if (method === "PUT" && path === "/api/config") {
    const datos = body as { text?: unknown };
    if (typeof datos.text !== "string") {
      return { status: 400, body: { error: "Falta el campo `text`." } };
    }
    const resultado = writeConfig(context.root, datos.text);
    if (!resultado.written) {
      // No es un error del servidor: el archivo no se tocó y el motivo es del
      // texto. Se devuelve 200 con `written: false` para que la pantalla lo
      // explique donde el usuario está mirando.
      return {
        status: 200,
        body: { config: resultado, impact: null, path: configPath(context.root) },
      };
    }
    return {
      status: 200,
      body: {
        config: checkConfig(context.root, readConfigText(context.root)),
        impact: projectionImpact(context.root, resultado.text),
        path: configPath(context.root),
      },
    };
  }

  // GET /api/routing  — roles, preset activo y catálogo de modelos
  if (method === "GET" && path === "/api/routing") {
    // `?refresh=1` fuerza volver a consultar el catálogo: la caché es de una
    // hora, y un modelo recién publicado no debería exigir reiniciar la app.
    if (query.get("refresh") === "1") resetCatalogCache();
    return {
      status: 200,
      body: {
        routing: readRouting(context.root),
        adopted: hasRouting(context.root),
        catalog: await fetchCatalog(context.fetchImpl ?? fetch),
      },
    };
  }

  // POST /api/routing/check  — analiza un texto y muestra la resolución
  if (method === "POST" && path === "/api/routing/check") {
    const datos = body as { text?: unknown };
    if (typeof datos.text !== "string") {
      return { status: 400, body: { error: "Falta el campo `text`." } };
    }
    return { status: 200, body: { routing: checkRouting(context.root, datos.text) } };
  }

  // PUT /api/routing  — guarda solo si el texto parsea
  if (method === "PUT" && path === "/api/routing") {
    const datos = body as {
      preset?: unknown;
      roles?: unknown;
      text?: unknown;
    };

    // Dos formas de guardar: el formulario manda `preset` y `roles`, y el
    // editor de texto manda `text`. El formulario se convierte a texto **con la
    // misma función que usa el CLI para escribir el archivo**, así que las dos
    // vías producen exactamente el mismo formato.
    let texto: string;
    if (typeof datos.text === "string") {
      texto = datos.text;
    } else if (
      typeof datos.preset === "string" &&
      typeof datos.roles === "object" &&
      datos.roles !== null
    ) {
      try {
        const porTipo = porTipoVigente(context.root);
        texto = routingFromForm({
          preset: datos.preset,
          roles: datos.roles as Record<
            string,
            {
              provider?: string;
              model?: string;
              effort?: "auto" | "low" | "medium" | "high";
            }
          >,
          ...(porTipo === undefined ? {} : { porTipo }),
        });
      } catch (caught) {
        return {
          status: 400,
          body: { error: caught instanceof Error ? caught.message : String(caught) },
        };
      }
    } else {
      return {
        status: 400,
        body: { error: "Se espera `text`, o bien `preset` y `roles`." },
      };
    }

    const resultado: RoutingState & { written: boolean } = writeRouting(
      context.root,
      texto,
    );
    return { status: 200, body: { routing: resultado, text: texto } };
  }

  // GET /api/perfiles  — perfiles incorporados y del proyecto, y la elección vigente
  if (method === "GET" && path === "/api/perfiles") {
    try {
      return {
        status: 200,
        body: {
          perfiles: listarPerfiles(context.root),
          seleccion: readSeleccionDePerfil(context.root),
          ejecutores: EJECUTORES_CON_PERFIL,
          roles: ROLES,
        },
      };
    } catch (caught) {
      // Un profiles.yaml ilegible no debe ser un 500 sin cuerpo: la pantalla dice qué falla.
      return {
        status: 200,
        body: {
          error: caught instanceof Error ? caught.message : String(caught),
          perfiles: PERFILES_INCORPORADOS,
          seleccion: { proyecto: null, ejecutores: {} },
          ejecutores: EJECUTORES_CON_PERFIL,
          roles: ROLES,
        },
      };
    }
  }

  // GET /api/modelos/fases?ejecutor=  — el modelo efectivo de cada fase con su origen y el último usado
  //
  // Solo lectura. Une lo que resuelve el perfil (`fasesDeSesion`) con lo que el cliente reportó
  // haber usado (`fases.jsonl`): de cada fase, el registro más reciente —y del ejecutor pedido,
  // si se pidió—. Un `profiles.yaml` ilegible llega como `aviso`, no como 500.
  if (method === "GET" && path === "/api/modelos/fases") {
    const ejecutor = valorDeQuery(query, "ejecutor");
    if (
      ejecutor !== undefined &&
      !(EJECUTORES_CON_PERFIL as readonly string[]).includes(ejecutor)
    ) {
      return {
        status: 400,
        body: {
          error: `"${ejecutor}" no es un ejecutor con perfil. Los vigentes son: ${EJECUTORES_CON_PERFIL.join(", ")}.`,
        },
      };
    }
    const sesion = fasesDeSesion(
      context.root,
      ejecutor === undefined ? {} : { cliente: ejecutor as ClienteDeSesion },
    );
    const registros = leerFases(context.root).filter(
      (r) => ejecutor === undefined || r.ejecutor === ejecutor,
    );
    const fases = sesion.fases.map((fase) => {
      let ultimo: (typeof registros)[number] | null = null;
      for (const registro of registros) {
        if (
          registro.fase === fase.fase &&
          // La fila medida no trae modelo: no dice cuál se usó (R-MED-001).
          registro.modelo !== "" &&
          (ultimo === null || registro.registradoEn >= ultimo.registradoEn)
        )
          ultimo = registro;
      }
      return {
        fase: fase.fase,
        rol: fase.rol,
        provider: fase.provider,
        model: fase.model,
        effort: fase.effort,
        origen: fase.origen,
        usado:
          ultimo === null
            ? null
            : {
                modeloUsado: ultimo.modeloUsado,
                modelo: ultimo.modelo,
                coincide: ultimo.coincide,
                costeUsd: ultimo.costeUsd,
                ticketId: ultimo.ticketId,
                ejecutor: ultimo.ejecutor,
                registradoEn: ultimo.registradoEn,
              },
      };
    });
    return {
      status: 200,
      body: {
        ejecutor: ejecutor ?? null,
        ejecutores: EJECUTORES_CON_PERFIL,
        fases,
        aviso: sesion.fases.length === 0 ? sesion.aviso : null,
      },
    };
  }

  // PUT /api/perfiles/seleccion  — elige (o quita, con null) el perfil del proyecto o de un ejecutor
  if (method === "PUT" && path === "/api/perfiles/seleccion") {
    const datos = (body ?? {}) as { perfil?: unknown; ejecutor?: unknown };
    if (
      (datos.perfil !== null && typeof datos.perfil !== "string") ||
      (datos.ejecutor !== undefined && typeof datos.ejecutor !== "string")
    ) {
      return {
        status: 400,
        body: {
          error: "Se espera `perfil` (texto o null) y, opcional, `ejecutor` (texto).",
        },
      };
    }
    try {
      const resultado = elegirPerfil(context.root, {
        perfil: datos.perfil,
        ...(datos.ejecutor === undefined ? {} : { ejecutor: datos.ejecutor }),
      });
      return { status: 200, body: resultado };
    } catch (caught) {
      return {
        status: 400,
        body: { error: caught instanceof Error ? caught.message : String(caught) },
      };
    }
  }

  // PUT /api/perfiles  — guarda un perfil del proyecto, nuevo o editado, si el catálogo lo respalda
  if (method === "PUT" && path === "/api/perfiles") {
    const datos = (body ?? {}) as {
      id?: unknown;
      description?: unknown;
      base?: unknown;
      roles?: unknown;
    };
    if (
      typeof datos.id !== "string" ||
      typeof datos.description !== "string" ||
      (datos.base !== undefined && typeof datos.base !== "string") ||
      typeof datos.roles !== "object" ||
      datos.roles === null ||
      Array.isArray(datos.roles)
    ) {
      return {
        status: 400,
        body: { error: "Se esperan `id`, `description`, `roles` y, opcional, `base`." },
      };
    }
    const roles = datos.roles as Record<string, RoleRoute>;
    try {
      let perfil: PerfilDeModelos;
      if (datos.base === undefined) {
        perfil = {
          id: datos.id,
          description: datos.description,
          origen: "proyecto",
          roles,
        };
      } else {
        const baseId = datos.base;
        const base = listarPerfiles(context.root).find(
          (candidato) => candidato.id === baseId,
        );
        if (base === undefined) {
          return { status: 400, body: { error: `el perfil base "${baseId}" no existe.` } };
        }
        perfil = derivarPerfil(base, datos.id, datos.description, roles);
      }
      const resultado = await guardarPerfil(context.root, perfil, {
        filePath: context.credentialsFile,
        env: context.env,
        ...(context.fetchImpl === undefined ? {} : { fetchImpl: context.fetchImpl }),
      });
      return { status: 200, body: resultado };
    } catch (caught) {
      return {
        status: 400,
        body: { error: caught instanceof Error ? caught.message : String(caught) },
      };
    }
  }

  // POST /api/routing/preview  — el texto que produciría el formulario
  if (method === "POST" && path === "/api/routing/preview") {
    const datos = body as { preset?: unknown; roles?: unknown };
    if (
      typeof datos.preset !== "string" ||
      typeof datos.roles !== "object" ||
      datos.roles === null
    ) {
      return { status: 400, body: { error: "Se esperan `preset` y `roles`." } };
    }
    try {
      const porTipo = porTipoVigente(context.root);
      const texto = routingFromForm({
        preset: datos.preset,
        roles: datos.roles as Record<
          string,
          { provider?: string; model?: string; effort?: "auto" | "low" | "medium" | "high" }
        >,
        ...(porTipo === undefined ? {} : { porTipo }),
      });
      return {
        status: 200,
        body: { text: texto, routing: checkRouting(context.root, texto) },
      };
    } catch (caught) {
      return {
        status: 400,
        body: { error: caught instanceof Error ? caught.message : String(caught) },
      };
    }
  }

  // POST /api/chat/config  — propone cambios; **nunca** escribe
  if (method === "POST" && path === "/api/chat/config") {
    const datos = body as { message?: unknown };
    if (typeof datos.message !== "string" || datos.message.trim() === "") {
      return { status: 400, body: { error: "Falta el mensaje." } };
    }

    // El modelo lo decide el routing, como todo lo demás: el rol `orchestrator`
    // por defecto, que hasta ahora estaba declarado sin consumidor.
    const rutas = readRouting(context.root);
    // El configurador solo habla con OpenRouter: un rol servido por otro proveedor
    // (el perfil claude-code-completo lo da a `claude-code` con `claude-sonnet-5-5`)
    // trae un id que OpenRouter rechaza con un 400. En ese caso se usa el modelo
    // por defecto del configurador, no se traduce el id a ciegas.
    const rutaDelRol = rutas.roles.find((ruta) => ruta.role === "orchestrator");
    const orquestador = rutaDelRol?.provider === "openrouter" ? rutaDelRol : undefined;

    try {
      const propuesta = await proposeConfigChange(context.root, {
        message: datos.message,
        // El archivo del contexto, no el del `$HOME`: el servidor sabe cuál usa y
        // la clave tiene que salir de ahí.
        credentialsFile: context.credentialsFile,
        ...(orquestador?.model === undefined || orquestador.model === ""
          ? {}
          : { model: orquestador.model }),
        ...(orquestador?.effort === undefined ? {} : { effort: orquestador.effort }),
        ...(context.fetchImpl === undefined ? {} : { fetchImpl: context.fetchImpl }),
      });
      return { status: 200, body: propuesta };
    } catch (caught) {
      // Un fallo del configurador no es un fallo del servidor: la pantalla lo
      // muestra donde el usuario escribió.
      return {
        status: 200,
        body: {
          ok: false,
          error:
            caught instanceof ConfigChatError
              ? caught.message
              : caught instanceof Error
                ? caught.message
                : String(caught),
          code: caught instanceof ConfigChatError ? caught.code : "ERROR",
          summary: "",
          changes: [],
          model: "",
          usage: null,
          latencyMs: 0,
        },
      };
    }
  }

  // POST /api/chat/config/apply  — escribe lo que el usuario aprobó
  if (method === "POST" && path === "/api/chat/config/apply") {
    const datos = body as { changes?: unknown };
    if (!Array.isArray(datos.changes)) {
      return { status: 400, body: { error: "Falta `changes`." } };
    }

    const cambios: ApplyRequest[] = [];
    for (const crudo of datos.changes) {
      const item = crudo as { file?: unknown; text?: unknown; confirm?: unknown };
      if (item.file !== "config" && item.file !== "routing") {
        return {
          status: 400,
          body: { error: "Cada cambio debe declarar `file`: config o routing." },
        };
      }
      if (typeof item.text !== "string") {
        return { status: 400, body: { error: "Cada cambio debe traer su `text`." } };
      }
      cambios.push({
        file: item.file,
        text: item.text,
        ...(typeof item.confirm === "string" ? { confirm: item.confirm } : {}),
      });
    }

    return { status: 200, body: applyChanges(context.root, cambios) };
  }

  // GET/POST /api/qa/authorizations y /revoke  — la autorización de QA por agente (R-QAAG-001).
  // Las escrituras ya pasaron por `exigirTokenEnEscritura`; el motor rechaza una sesión desatendida.
  if (path === "/api/qa/authorizations" && method === "GET") {
    return listarAutorizacionesQa(context.root);
  }
  if (path === "/api/qa/authorizations" && method === "POST") {
    return crearAutorizacionQa(context.root, body, context.env);
  }
  if (path === "/api/qa/authorizations/revoke" && method === "POST") {
    return revocarAutorizacionQa(context.root, body, context.env);
  }

  // GET/POST /api/approval/authorizations y /revoke  — la autorización de aprobación automática (R-APRO-001).
  // Las escrituras ya pasaron por `exigirTokenEnEscritura`; el motor rechaza una sesión desatendida.
  // GET /api/authorizations/options  — opciones del formulario: módulos del proyecto activo, tipos, etapas, modos e impactos.
  if (path === "/api/authorizations/options" && method === "GET") {
    return listarOpcionesDeAutorizacion(
      context.root,
      context.paths ?? choosePaths(context.root),
    );
  }
  if (path === "/api/approval/authorizations" && method === "GET") {
    return listarAutorizacionesDeAprobacion(context.root);
  }
  if (path === "/api/approval/authorizations" && method === "POST") {
    return crearAutorizacionDeAprobacionMc(context.root, body, context.env);
  }
  if (path === "/api/approval/authorizations/revoke" && method === "POST") {
    return revocarAutorizacionDeAprobacionMc(context.root, body, context.env);
  }

  // POST /api/config/sync  — regenera los archivos proyectados
  if (method === "POST" && path === "/api/config/sync") {
    const resultado = syncProjections(context.root);
    return {
      status: 200,
      body: {
        ...resultado,
        impact: projectionImpact(context.root, readConfigText(context.root)),
      },
    };
  }

  // GET /api/providers
  if (method === "GET" && path === "/api/providers") {
    return {
      status: 200,
      body: { providers: listProviders(context.credentialsFile, context.env) },
    };
  }

  // POST /api/providers/:id/probe
  if (
    method === "POST" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "providers" &&
    partes[3] === "probe"
  ) {
    const id = partes[2] as string;
    const resultado = await probeProvider(id, {
      filePath: context.credentialsFile,
      env: context.env,
      ...(context.fetchImpl === undefined ? {} : { fetchImpl: context.fetchImpl }),
    });
    return { status: 200, body: resultado };
  }

  // PUT /api/providers/:id/credential
  if (
    method === "PUT" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "providers" &&
    partes[3] === "credential"
  ) {
    const id = partes[2] as string;
    const datos = body as { apiKey?: unknown };
    if (typeof datos.apiKey !== "string") {
      return { status: 400, body: { error: "Falta el campo `apiKey`." } };
    }

    try {
      // Se prueba **antes** de guardar: una clave mal pegada debe fallar en la
      // pantalla, no en la mitad de un gate.
      const prueba = await probeProvider(id, {
        filePath: context.credentialsFile,
        // La clave nueva se prueba antes de escribirla, sin pasar por el archivo,
        // y se pasa **como valor**: fingir una variable de entorno obligaba a
        // mantener un mapa de nombres paralelo al catálogo, y ese mapa se
        // desincronizó en cuanto opencode se separó en Go y Zen.
        apiKey: datos.apiKey,
        ...(context.fetchImpl === undefined ? {} : { fetchImpl: context.fetchImpl }),
      });

      if (!prueba.ok) {
        return {
          status: 422,
          body: {
            error:
              "La clave no superó la prueba de conexión; no se guardó nada. " +
              // El motivo va en el mensaje: sin él, «no superó la prueba» no
              // distingue una clave mala de un modelo que el proveedor no
              // reconoce, de una cabecera que falta o de un endpoint mal
              // declarado, y las cuatro se arreglan de forma distinta.
              `Respondió: ${prueba.detail}`,
            probe: prueba,
          },
        };
      }

      const resultado = updateCredentials(
        [{ provider: id, apiKey: datos.apiKey }],
        context.credentialsFile,
      );
      return {
        status: 200,
        body: { written: resultado.written, probe: prueba },
      };
    } catch (caught) {
      const mensaje = caught instanceof Error ? caught.message : String(caught);
      return { status: 400, body: { error: mensaje } };
    }
  }

  // DELETE /api/providers/:id/credential
  if (
    method === "DELETE" &&
    partes.length === 4 &&
    partes[0] === "api" &&
    partes[1] === "providers" &&
    partes[3] === "credential"
  ) {
    const id = partes[2] as string;
    try {
      const resultado = updateCredentials(
        [{ provider: id, apiKey: "" }],
        context.credentialsFile,
      );
      return { status: 200, body: { cleared: resultado.written } };
    } catch (caught) {
      const mensaje = caught instanceof Error ? caught.message : String(caught);
      return { status: 400, body: { error: mensaje } };
    }
  }

  return {
    status: 404,
    body: { error: `Ruta no encontrada: ${method} ${path}` },
  };
}

/** Construye el entorno para probar una clave sin escribirla en el archivo. */
/** Tipos MIME de los archivos que sirve la interfaz. */
const MIME: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
};

/**
 * Extensiones que se leen y se envían como bytes. Un `woff2` leído como UTF-8
 * cambia cada secuencia inválida por U+FFFD y el navegador descarta la fuente.
 */
const BINARIOS: ReadonlySet<string> = new Set([".woff2"]);

/** Sirve un archivo estático, o `null` si no corresponde. */
function serveStatic(path: string, context: ServerContext): ApiResponse | null {
  const statics = context.statics;
  if (statics === undefined) return null;

  const nombre = path === "/" ? "index.html" : path.replace(/^\//, "");
  // Sin recorrido de directorios: solo se sirve lo declarado en el mapa.
  const archivo = statics[nombre];
  if (archivo === undefined) return null;

  return {
    status: 200,
    body: { __static: true, body: archivo.body, type: archivo.type },
  };
}

/**
 * Clientes suscritos a los cambios del registro.
 *
 * El estado de Mission Control vive en disco, no en memoria del servidor: el CLI,
 * un agente o un editor pueden cambiarlo en cualquier momento. Empujar el aviso
 * es lo que hace que la pantalla deje de ser una foto.
 */
interface SuscriptorDeEventos {
  readonly response: ServerResponse;
  /** Ausente para conservar el aviso genérico que ya consumen otras vistas. */
  readonly project?: AuthorizedProject;
  /** Último cursor enviado al cliente de un proyecto. */
  cursor: number;
}

const suscriptores = new Set<SuscriptorDeEventos>();

function escribirSse(
  response: ServerResponse,
  input: { readonly event?: string; readonly id?: number; readonly data: unknown },
): void {
  if (input.id !== undefined) response.write(`id: ${input.id}\n`);
  if (input.event !== undefined) response.write(`event: ${input.event}\n`);
  response.write(`data: ${JSON.stringify(input.data)}\n\n`);
}

function publicarReconciliacion(
  subscriber: SuscriptorDeEventos,
  reason: "connected" | "cursor_invalid" | "page_limit",
  after: number,
): void {
  if (subscriber.project === undefined) return;
  const page = createExecutionContract(subscriber.project).readEvents(after);
  escribirSse(subscriber.response, {
    event: "reconcile",
    data: {
      kind: "reconcile",
      reason,
      after,
      latestCursor: page.latestCursor,
      cursorValid: page.cursorValid,
    },
  });
}

/** Emite solo la siguiente página; el cliente pide las restantes por la API. */
function publicarEventosPendientes(
  subscriber: SuscriptorDeEventos,
  emptyReason?: "connected",
): void {
  if (subscriber.project === undefined) return;
  const page = createExecutionContract(subscriber.project).readEvents(subscriber.cursor);
  if (!page.cursorValid) {
    publicarReconciliacion(subscriber, "cursor_invalid", subscriber.cursor);
    subscriber.cursor = page.latestCursor;
    return;
  }
  for (const event of page.events) {
    escribirSse(subscriber.response, { event: "execution", id: event.cursor, data: event });
  }
  subscriber.cursor = page.nextCursor;
  if (page.events.length === 0 && emptyReason !== undefined) {
    publicarReconciliacion(subscriber, emptyReason, subscriber.cursor);
  }
  if (page.hasMore) {
    publicarReconciliacion(subscriber, "page_limit", subscriber.cursor);
    // La foto del consumidor cubre hasta esta frontera; repetir la misma página
    // en cada cambio no sería una lectura incremental.
    subscriber.cursor = page.latestCursor;
  }
}

function cambioTocaEventosDeEjecucion(
  project: AuthorizedProject,
  rutas: readonly string[],
): boolean {
  const events = executionEventsPath(project);
  return rutas.some(
    (ruta) =>
      ruta === events || events.startsWith(`${ruta}/`) || ruta.startsWith(`${events}/`),
  );
}

/**
 * Avisa a todos los suscriptores de que algo cambió, **y qué**.
 *
 * Las rutas importan: sin ellas, la pantalla de un ticket se repinta cada vez que
 * el agente toca **cualquier** ticket. El usuario lo describió como «se refresca y
 * me sube de nuevo»: estaba mirando las compuertas de un ticket mientras el agente
 * escribía en él, y también mientras escribía en otros. Con las rutas, el refresco
 * se decide con el dato: lo que no es de esta pantalla no la toca.
 */
function broadcast(rutas: readonly string[] = []): void {
  const aviso = JSON.stringify({ kind: "changed", paths: [...rutas].slice(0, 50) });
  for (const subscriber of suscriptores) {
    try {
      if (
        subscriber.project !== undefined &&
        cambioTocaEventosDeEjecucion(subscriber.project, rutas)
      ) {
        publicarEventosPendientes(subscriber);
      }
      subscriber.response.write(`data: ${aviso}\n\n`);
    } catch {
      suscriptores.delete(subscriber);
    }
  }
}

/**
 * Vigila lo que puede cambiar el estado que la pantalla muestra.
 *
 * Se vigilan los dos sitios que importan —el registro de tickets y `.valmen/`,
 * donde viven los recibos, la configuración y el routing— y **no** la raíz del
 * proyecto: un `fs.watch` recursivo sobre el repositorio entero incluiría
 * `node_modules`, y cada instalación dispararía un refresco.
 *
 * Los avisos se agrupan: una mutación del harness escribe el ticket, el índice y
 * el recibo en milisegundos, y tres eventos seguidos harían que la pantalla se
 * redibujara tres veces.
 */
function vigilar(context: ServerContext, paths: RegistryPaths): () => void {
  const roots = new Set<string>([context.root]);
  try {
    for (const project of listAuthorizedProjects(
      context.bindingsFile === undefined ? {} : { bindingsFile: context.bindingsFile },
    ).projects) {
      if (project.available) roots.add(project.root);
    }
  } catch {
    // El servidor conserva la vigilancia de su raíz incluso si el catálogo local
    // aún no existe o no se puede leer.
  }
  const objetivos = [...roots].flatMap((root) => [
    ticketsPath(root === context.root ? paths : choosePaths(root)),
    join(root, ".valmen"),
  ]);
  const vigías: FSWatcher[] = [];
  // Una mutación del harness escribe el ticket, el índice y el recibo en
  // milisegundos: se avisa de inmediato el primero y, a lo sumo una vez por
  // segundo, el resto junto. El lock y los temporales del propio motor no cuentan.
  const agrupador = crearAgrupadorDeAvisos(broadcast, { intervaloMs: 1000 });

  const registrarCambio = (objetivo: string, archivo: string | Buffer | null) => {
    if (archivo === null) return;
    const nombre = String(archivo);
    if (esRuidoDelRegistro(nombre)) return;
    agrupador.agregar(join(objetivo, nombre));
  };

  for (const objetivo of objetivos) {
    try {
      vigías.push(
        watch(objetivo, { recursive: true }, (_evento, archivo) =>
          registrarCambio(objetivo, archivo),
        ),
      );
      // La vigía recursiva informa cambios dentro de directorios existentes;
      // esta segunda vigía del raíz cubre la creación inicial de `executions/`
      // en sistemas que no registran todavía sus hijos nuevos en la recursiva.
      if (objetivo.endsWith("/.valmen")) {
        vigías.push(
          watch(objetivo, (_evento, archivo) => registrarCambio(objetivo, archivo)),
        );
      }
    } catch {
      // Un directorio que todavía no existe no es un error: el registro se crea
      // en el primer ticket y `.valmen/` al adoptar. La pantalla simplemente no
      // se actualizará sola hasta que existan, y eso se ve al recargar.
    }
  }

  return () => {
    agrupador.cerrar();
    for (const vigía of vigías) vigía.close();
  };
}

/** Crea el servidor HTTP. */
export function createMissionControl(context: ServerContext): Server {
  const paths = context.paths ?? choosePaths(context.root);
  const cerrarVigías = vigilar(context, paths);

  const server = createServer((request, response) => {
    void handleRequest(request, response, context);
  });

  // Un proceso que vigila el disco no termina solo: hay que soltar los vigías
  // cuando el servidor se cierra, o `valmen serve` no se apagaría nunca.
  server.on("close", cerrarVigías);
  return server;
}

async function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  context: ServerContext,
): Promise<void> {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const method = request.method ?? "GET";

  const sinToken = exigirTokenEnEscritura(
    context,
    method,
    request.headers["authorization"],
  );
  if (sinToken !== null) {
    send(response, sinToken.status, sinToken.body, "application/json; charset=utf-8");
    return;
  }

  // El flujo de eventos no es una respuesta con cuerpo y fin: se queda abierto.
  // Por eso se atiende antes del despacho normal, que siempre responde y cierra.
  if (url.pathname === "/api/events") {
    let project: AuthorizedProject | undefined;
    let cursor = 0;
    try {
      const projectId = valorDeQuery(url.searchParams, "project");
      if (projectId !== undefined) {
        project = proyectoAutorizadoParaEjecucion(contextoDeProyecto(context, projectId));
        const requested =
          request.headers["last-event-id"] ?? valorDeQuery(url.searchParams, "after");
        if (Array.isArray(requested))
          throw new Error("Last-Event-ID debe contener un único cursor.");
        if (requested !== undefined && !/^\d+$/.test(requested)) {
          throw new Error("El cursor SSE debe ser un entero no negativo.");
        }
        cursor = requested === undefined ? 0 : Number(requested);
        if (!Number.isSafeInteger(cursor))
          throw new Error("El cursor SSE es demasiado grande.");
      }
    } catch (caught) {
      const error = caught instanceof Error ? caught.message : String(caught);
      send(response, 403, { error }, "application/json; charset=utf-8");
      return;
    }
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
    });
    // Sin latido, un proxy o el propio navegador pueden cerrar la conexión por
    // inactividad, y la pantalla dejaría de actualizarse en silencio.
    response.write("retry: 3000\n\n");
    const subscriber: SuscriptorDeEventos = {
      response,
      ...(project === undefined ? {} : { project }),
      cursor,
    };
    suscriptores.add(subscriber);
    if (project !== undefined) publicarEventosPendientes(subscriber, "connected");

    const latido = setInterval(() => {
      try {
        response.write(": latido\n\n");
      } catch {
        suscriptores.delete(subscriber);
      }
    }, 25_000);

    request.on("close", () => {
      clearInterval(latido);
      suscriptores.delete(subscriber);
    });
    return;
  }

  try {
    if (url.pathname.startsWith("/api/")) {
      const selected = request.headers["x-valmen-project"];
      if (Array.isArray(selected) || selected === "") {
        send(
          response,
          400,
          { error: "X-Valmen-Project debe contener un único project-id." },
          "application/json; charset=utf-8",
        );
        return;
      }
      if (url.pathname === "/api/portafolio" && selected !== undefined) {
        send(
          response,
          400,
          {
            error: "El portafolio es una vista conjunta y no admite selección de proyecto.",
          },
          "application/json; charset=utf-8",
        );
        return;
      }
      let requestContext: ServerContext;
      try {
        requestContext = contextoDeProyecto(context, selected);
      } catch (caught) {
        const error = caught instanceof Error ? caught.message : String(caught);
        send(response, 403, { error }, "application/json; charset=utf-8");
        return;
      }
      let body: unknown = {};
      if (method === "PUT" || method === "POST") {
        body = await readJson(request);
      }
      const resultado = await handleApi(
        method,
        url.pathname,
        body,
        requestContext,
        url.searchParams,
      );
      send(response, resultado.status, resultado.body, "application/json; charset=utf-8");
      return;
    }

    const estatico = serveStatic(url.pathname, context);
    if (estatico !== null) {
      const payload = estatico.body as { body: string | Uint8Array; type: string };
      send(response, 200, payload.body, payload.type, true);
      return;
    }

    send(
      response,
      404,
      { error: `No encontrado: ${url.pathname}` },
      "application/json; charset=utf-8",
    );
  } catch (caught) {
    const mensaje = caught instanceof Error ? caught.message : String(caught);
    send(response, 500, { error: mensaje }, "application/json; charset=utf-8");
  }
}

/** Escribe una respuesta. */
function send(
  response: ServerResponse,
  status: number,
  body: unknown,
  type: string,
  raw = false,
): void {
  const texto =
    body instanceof Uint8Array
      ? body
      : raw || typeof body === "string"
        ? String(body)
        : JSON.stringify(body, null, 2);
  response.writeHead(status, {
    "Content-Type": type,
    // Una herramienta local no debe ser embebible ni filtrable por un tercero.
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  response.end(texto);
}

/**
 * Los archivos de la interfaz que el servidor local declara como estáticos. Un
 * archivo que no está aquí no se sirve: el servidor no recorre directorios.
 */
export const ARCHIVOS_WEB: readonly string[] = [
  "index.html",
  "agentes/motor.js",
  "agentes/montaje.js",
  "agentes/mundos/index.js",
  "agentes/mundos/pasteleria.js",
  "agentes/mundos/sprites.js",
  "agentes/mundos/control.js",
  "agentes/mundos/invernadero.js",
];

/**
 * Las fuentes del tema (FEATURE-WEB-TEMA-TOKENS-20261014): subconjunto latino de
 * `@fontsource` 5.3.0, licencia SIL OFL 1.1 (`fuentes/OFL.txt`). Van aparte de
 * `ARCHIVOS_WEB` porque son binarias y porque esa lista la fija una prueba.
 */
export const ARCHIVOS_FUENTES: readonly string[] = [
  "fuentes/chakra-petch-latin-500-normal.woff2",
  "fuentes/chakra-petch-latin-600-normal.woff2",
  "fuentes/chakra-petch-latin-700-normal.woff2",
  "fuentes/ibm-plex-sans-latin-400-normal.woff2",
  "fuentes/ibm-plex-sans-latin-500-normal.woff2",
  "fuentes/ibm-plex-sans-latin-600-normal.woff2",
  "fuentes/ibm-plex-mono-latin-400-normal.woff2",
  "fuentes/ibm-plex-mono-latin-500-normal.woff2",
  "fuentes/ibm-plex-mono-latin-600-normal.woff2",
];

/** Carga los estáticos desde un directorio, para el servidor real. */
export function loadStatics(
  directory: string,
  files: readonly string[],
): Readonly<Record<string, { body: string | Uint8Array; type: string }>> {
  const mapa: Record<string, { body: string | Uint8Array; type: string }> = {};
  for (const archivo of files) {
    const ruta = `${directory}/${archivo}`;
    mapa[archivo] = {
      body: BINARIOS.has(extname(archivo)) ? readFileSync(ruta) : readFileSync(ruta, "utf8"),
      type: MIME[extname(archivo)] ?? "application/octet-stream",
    };
  }
  return mapa;
}

export { credentialsPath, listProviders, probeProvider, updateCredentials, MIME };
