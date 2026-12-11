/**
 * Las herramientas que el harness le ofrece a un agente.
 *
 * Es la pieza que faltaba para que el flujo no empiece en una terminal: alguien
 * abre una sesión de opencode o de codex como siempre, describe un problema, y
 * el agente **llama a estas herramientas** en vez de dictarle comandos a una
 * persona.
 *
 * Tres reglas gobiernan este archivo:
 *
 * 1. **Cada herramienta llama a la misma función que el comando del CLI.** No
 *    hay una segunda implementación de nada: las de validar, listar, mostrar y
 *    reanudar son literalmente las de `@valmen/cli`. Si el agente creara un
 *    ticket de una forma y el comando de otra, el registro dejaría de ser el
 *    mismo registro — y ese es justo el problema que el harness existe para
 *    resolver.
 * 2. **Un agente no puede aprobarse a sí mismo.** No hay herramienta para
 *    aprobar una compuerta: eso es una decisión humana, vive en la pantalla y
 *    en `gate-decide`. Un agente puede evaluar y puede leer el veredicto; la
 *    aprobación no se la puede dar.
 * 3. **Los errores se devuelven tal cual los produjo el motor.** Dicen qué falta
 *    y con qué código de salida, y parafrasearlos aquí le quitaría al agente
 *    exactamente lo que necesita para corregir.
 */
import { existsSync } from "node:fs";

import {
  EVIDENCE_KINDS,
  POINT_STATES,
  SEVERITIES,
  TICKET_TYPES,
  WORKFLOW_STATES,
  parseTicket,
  toFailure,
  createExecutionIdentity,
} from "@valmen/core";
import {
  CAMPOS_ORDENABLES,
  EVALUATOR_IDS,
  isEvaluatorId,
  type RegistryPaths,
  type TicketFilters,
  type TicketRow,
  type ResumeMode,
  addEvidence,
  attachFeatureAsset,
  refreshAfterAttach,
  renderDesignReferencesRefresh,
  renderPreReview,
  reviewBeforeGate,
  precisionReport,
  proposeThresholds,
  readCurrentReceipts,
  renderPrecision,
  renderProposal,
  attachTicketToFeature,
  advanceFeature,
  completeFeature,
  grantDelegation,
  resolveDelegation,
  armarGuionDePruebas,
  renderGuionDePruebas,
  ticketsDeLaDelegacion,
  ticketsDelSprint,
  writeFeatureVerify,
  detachTicketFromFeature,
  renderAttachedTicket,
  addPoint,
  addRetest,
  closeAttempt,
  createTicket,
  filterTickets,
  findTicket,
  AREAS,
  type EstandarPropuesto,
  decideProposal,
  listProposals,
  renderColorReport,
  scanPendingColors,
  revisarUx,
  listTickets,
  loadMemory,
  loadTicketMemory,
  addAiUsage,
  proposeStandard,
  budgetRouting,
  renderProposals,
  standardsFiles,
  qaClose,
  declaracionDeCobertura,
  qaStart,
  scanSecrets,
  readReceipts,
  runGate,
  simulateGate,
  renderHits,
  renderUsage,
  renderValue,
  ticketValueReport,
  renderDrift,
  scanDrift,
  materializeFeature,
  renderMaterialization,
  DECISIONES_APRENDIZAJE,
  classifyLearning,
  listLearnings,
  renderLearnings,
  saveLearning,
  searchMemory,
  renderTicketHits,
  summarize,
  usageReport,
  ticketsPath,
  transition,
  CASCADE_TASK_IDS,
  isCascadeTaskId,
  renderCascadeTask,
  runCascadeTask,
  createExecutionContract,
  armarJornada,
  leerAutorizaciones,
  comandoDeRevocacionDeAprobacion,
  leerAutorizacionesDeAprobacion,
  hermesSendChannel,
  readJourneyRoadmap,
  resolveAuthorizedProject,
  EXECUTION_ACTIVITY_STATES,
  type ExecutionActivityState,
  anotarFaseTrasTransicion,
} from "@valmen/engine";
import { GATES, gateFor, gateById, SIN_INTERFAZ } from "@valmen/gate";
import {
  EJECUTORES_CON_PERFIL,
  architectRoutingFor,
  cascadeRoutingFor,
  gateRoutingFor,
} from "@valmen/adapter";
import { apiKeyWithPrecedence, transportById } from "@valmen/credentials";
import {
  advanceDelegated,
  buildIndex,
  closeDelegated,
  delegationDeps,
  statusDelegated,
  guardarConsumoDeSesiones,
  calibrateReport,
  deliverManifest,
  featureDecompose,
  featureList,
  featureShow,
  listProcesses,
  listProcessRuns,
  ownerParaCrear,
  perfilesCommand,
  resolverIdentidad,
  reportClosed,
  resumeTicket,
  scanPendingSecretsCommand,
  runProcessCommand,
  showProcess,
  showProcessRun,
  showTicket,
  validateAll,
  validateOne,
} from "@valmen/cli";

import type { ToolAnnotations, ToolDefinition, ToolResult } from "./protocol.js";

/** Lo que necesita una herramienta para trabajar. */
export interface ToolContext {
  readonly paths: RegistryPaths;
  /**
   * El archivo de credenciales de este servidor.
   *
   * El servidor MCP lo recibe por argumento al arrancar. Sin esto, la
   * evaluación de compuertas leería el del `$HOME` del proceso que lo lanzó
   * —que en un agente de código es el del usuario, pero no necesariamente el
   * que el proyecto configuró— y usaría una clave distinta sin decirlo.
   */
  readonly credentialsFile?: string | undefined;
  /**
   * Costura de inyección para las pruebas.
   *
   * Evaluar una compuerta de verdad cuesta una llamada a un proveedor, así que
   * sin esto la mitad del camino —la que escribe el recibo— no se podría probar
   * jamás de forma determinista, y una herramienta que solo se prueba en su
   * camino de error es una herramienta sin probar. Es la misma costura que
   * `runGate` expone y que usa Mission Control, con los mismos nombres, para que
   * no haya dos maneras de sustituir al evaluador.
   */
  readonly jev?: Parameters<typeof runGate>[1]["jev"];
  readonly judge?: Parameters<typeof runGate>[1]["judge"];
  readonly now?: (() => Date) | undefined;
  /** Casa inyectable para resolver el binding local en pruebas. */
  readonly home?: string | undefined;
}

function bien(texto: string, data?: Record<string, unknown>): ToolResult {
  return {
    text: texto.trimEnd(),
    isError: false,
    // Con la forma que exige `exactOptionalPropertyTypes`: una propiedad
    // opcional no se asigna `undefined`, se omite. Un `data: undefined` explícito
    // y una ausencia no son lo mismo para el protocolo, que decide con la
    // presencia del campo si emite `structuredContent`.
    ...(data === undefined ? {} : { data }),
  };
}

function mal(texto: string): ToolResult {
  return { text: texto.trimEnd(), isError: true };
}

/** Un texto obligatorio, o deja pasar el `undefined` si no lo es. */
function texto(
  args: Record<string, unknown>,
  nombre: string,
  obligatorio = true,
): string | undefined {
  const valor = args[nombre];
  if (typeof valor === "string" && valor.trim() !== "") return valor.trim();
  if (obligatorio) throw new Error(`Falta \`${nombre}\`, y es obligatorio.`);
  return undefined;
}

/**
 * El argumento que permite apuntar a otro proyecto.
 *
 * Se declara aquí y se inyecta en los ocho esquemas con `conRoot`, en vez de
 * repetirlo ocho veces. La repetición no era solo ruido: el `root` se leía en
 * `main.ts` desde el principio y **no estaba declarado en ninguno de los ocho**,
 * así que un cliente que validara el esquema lo rechazaba antes de llamar y el
 * agente concluía que no podía trabajar sobre otro repositorio. Un texto copiado
 * ocho veces se desincroniza; una función que lo inyecta, no.
 */
const ROOT = {
  type: "string",
  description:
    "Raíz del proyecto sobre el que operar. Existe para la sesión que trabaja " +
    "sobre dos repositorios a la vez: gana sobre el directorio de trabajo con el " +
    "que se lanzó el servidor. En el caso normal no hace falta.",
} as const;

/**
 * Arma el esquema de entrada de una herramienta.
 *
 * `additionalProperties: false` y `root` viven aquí, en un solo sitio: una
 * herramienta no puede quedar sin admitir otro proyecto por olvido, porque no
 * hay forma de declararla sin pasar por esta función.
 */
function conRoot(esquema: {
  readonly properties: Record<string, unknown>;
  readonly required?: readonly string[];
}): Record<string, unknown> {
  return {
    type: "object",
    properties: { ...esquema.properties, root: ROOT },
    ...(esquema.required === undefined ? {} : { required: [...esquema.required] }),
    additionalProperties: false,
  };
}

/**
 * Las cuatro formas que tiene una herramienta de este catálogo.
 *
 * Son cuatro constantes con nombre y no un objeto escrito treinta y cinco veces
 * por la misma razón que `ROOT` se inyecta en vez de copiarse: un criterio
 * repetido se desincroniza, y el que se desincroniza es el que nadie revisa. Acá
 * el criterio se escribe una vez y las herramientas lo **eligen**, así que
 * discrepar de él exige escribir un objeto entero a mano, que es exactamente el
 * acto deliberado que se busca.
 *
 * El criterio, en una línea cada uno:
 *
 * - **`SOLO_LEE`** — no escribe y no gasta. Es la única que un cliente puede
 *   auto-aprobar sin mirar, y por eso la segunda condición importa tanto como la
 *   primera: `simular_compuerta` no toca un archivo y sin embargo cuesta una
 *   llamada por ticket.
 * - **`ANEXA`** — solo agrega: un archivo nuevo o un bloque append-only. Es el
 *   invariante 4 del harness visto desde afuera, y es la razón por la que
 *   `destructiveHint` puede ser `false` sin mentir.
 * - **`REESCRIBE`** — cambia algo que ya existía: mueve un estado, reescribe un
 *   índice, cierra una decisión.
 * - **`GASTA`** — no toca el registro y sale del proyecto: llama a un proveedor
 *   de modelo. Separada de `SOLO_LEE` justamente para que «de solo lectura» no
 *   signifique «gratis».
 *
 * Las tres que no encajan en ninguna —`descomponer_feature`, `ejecutar_proceso`
 * e `indexar_registro`— declaran su objeto completo, y eso también dice algo: son
 * las que combinan cosas que las otras separan.
 */
const SOLO_LEE: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const ANEXA: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

const REESCRIBE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
};

const GASTA: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};

const DEFINICIONES: readonly ToolDefinition[] = [
  {
    name: "registrar_actividad_ejecucion",
    annotations: ANEXA,
    title: "Registrar actividad de una ejecución",
    description:
      "Anexa un hecho de actividad de una ejecución directa al proyecto autorizado. No modifica el workflow, gates ni QA del ticket.",
    inputSchema: {
      type: "object",
      properties: {
        proyecto: {
          type: "string",
          description: "project-id declarado en el binding local.",
        },
        ticket: { type: "string", description: "Identificador del ticket ejecutado." },
        ejecucion: {
          type: "string",
          description: "Identificador portable de la ejecución.",
        },
        intento: { type: "string", description: "Identificador del intento." },
        evento: { type: "string", description: "Identificador idempotente del evento." },
        estado: { type: "string", enum: [...EXECUTION_ACTIVITY_STATES] },
        fuente: { type: "string", description: "Origen que observó la actividad." },
        ocurrido_en: { type: "string", description: "Fecha ISO 8601 del hecho." },
      },
      required: [
        "proyecto",
        "ticket",
        "ejecucion",
        "intento",
        "evento",
        "estado",
        "fuente",
        "ocurrido_en",
      ],
      additionalProperties: false,
    },
  },
  {
    name: "ver_actividad_ejecucion",
    annotations: SOLO_LEE,
    title: "Ver actividad de una ejecución",
    description:
      "Lee la actividad persistida de una ejecución directa en el proyecto autorizado.",
    inputSchema: {
      type: "object",
      properties: {
        proyecto: { type: "string" },
        ticket: { type: "string" },
        ejecucion: { type: "string" },
        intento: { type: "string", description: "Limita la lectura a un intento." },
      },
      required: ["proyecto", "ticket", "ejecucion"],
      additionalProperties: false,
    },
  },
  {
    name: "ver_jornadas",
    annotations: SOLO_LEE,
    title: "Ver hoja de ruta de jornadas",
    description:
      "Lee las jornadas persistidas del proyecto autorizado sin iniciar ni autorizar despacho.",
    inputSchema: {
      type: "object",
      properties: {
        proyecto: {
          type: "string",
          description: "project-id declarado en el binding local.",
        },
      },
      required: ["proyecto"],
      additionalProperties: false,
    },
  },
  {
    name: "ver_autorizaciones_qa",
    annotations: SOLO_LEE,
    title: "Ver las autorizaciones de QA por agente",
    description:
      "Lista las autorizaciones persistidas de QA por agente con su estado (vigente, revocada, vencida) " +
      "y la frase literal de quien las dio. Es de **solo lectura**: no existe una herramienta que cree, " +
      "amplíe ni revoque una autorización; eso lo hace una persona por el CLI o Mission Control.",
    inputSchema: conRoot({ properties: {}, required: [] }),
  },
  {
    name: "ver_autorizaciones_aprobacion",
    annotations: SOLO_LEE,
    title: "Ver las autorizaciones de aprobación automática",
    description:
      "Lista las autorizaciones persistidas de aprobación automática de planes y análisis con su estado " +
      "(vigente, revocada, vencida) y la frase literal de quien las dio. Es de **solo lectura**: no existe " +
      "una herramienta que cree, amplíe ni revoque una autorización; eso lo hace una persona por el CLI o " +
      "Mission Control.",
    inputSchema: conRoot({ properties: {}, required: [] }),
  },
  {
    name: "armar_jornada",
    annotations: ANEXA,
    title: "Armar la jornada del día",
    description:
      "Arma la jornada del día en el registro de jornadas del proyecto: elige los tickets de una " +
      "feature (en orden de dependencias) o de una lista, descarta los cerrados y escribe la " +
      "jornada `JOR-<AAAAMMDD>` (con `valmen journey plan`, `JOR-<AAAAMMDD>[-<persona>]`); repetirla el mismo día la revisa y no la duplica. Con `destino` " +
      "envía el plan del día por el canal de avisos (por ejemplo `telegram`). **No despacha, no " +
      "reserva capacidad ni concede permisos**: sin un ejecutor autorizado en la política del " +
      "proyecto no arma nada y dice qué declarar. Programar un día no crea jobs de cron por ticket.",
    inputSchema: {
      type: "object",
      properties: {
        proyecto: {
          type: "string",
          description: "project-id declarado en el binding local.",
        },
        feature: {
          type: "string",
          description: "Slug de la feature cuyos tickets entran, en orden de dependencias.",
        },
        tickets: {
          type: "array",
          items: { type: "string" },
          description: "Alternativa a `feature`: ids de tickets en el orden dado.",
        },
        maximo: { type: "number", description: "Cuántos tickets entran al día." },
        destino: {
          type: "string",
          description: "Canal del aviso del plan, por ejemplo `telegram`.",
        },
      },
      required: ["proyecto"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        jornada: { type: "string", description: "Id de la jornada armada." },
        revisada: {
          type: "boolean",
          description: "`true` si ya existía la del día y se revisó.",
        },
        tickets: {
          type: "array",
          description: "Los tickets del día, en orden, con sus dependencias.",
        },
        aviso: {
          type: ["object", "null"],
          description: "El resultado del envío, o `null` si no se pidió.",
        },
        heredados: {
          type: ["object", "null"],
          description: "Los tickets pendientes heredados de la jornada anterior, o `null`.",
        },
      },
      required: ["jornada", "revisada", "tickets", "aviso"],
      additionalProperties: false,
    },
  },
  {
    name: "crear_ticket",
    annotations: ANEXA,
    title: "Crear un ticket",
    description:
      "Da de alta un ticket en el registro del proyecto, en estado `intake`, a partir " +
      "de lo que la persona acaba de contar. Úsala cuando el pedido sea un cambio de " +
      "comportamiento, un arreglo o una funcionalidad — no para preguntas ni para " +
      "explorar código, que no dejan registro. Devuelve la ruta del archivo, que hay " +
      "que rellenar con el diagnóstico antes de evaluar la compuerta de análisis. El " +
      "identificador no se inventa: `<TIPO>-<MODULO>-<DESC>-<YYYYMMDD>`.",
    inputSchema: conRoot({
      properties: {
        id: {
          type: "string",
          description:
            "Identificador completo, en mayúsculas y sin tildes: " +
            "BUGFIX-POS-FILTRO-PARCIAL-20260922.",
        },
        title: { type: "string", description: "Título en una línea." },
        type: {
          type: "string",
          description: "Tipo del ticket. Tiene que ser el primer segmento del id.",
          enum: [
            "FEATURE",
            "BUGFIX",
            "IMPROVEMENT",
            "SYNC",
            "INTEGRATION",
            "AGENT",
            "SECURITY",
            "CHORE",
            "DOCS",
          ],
        },
        module: {
          type: "string",
          description: "Módulo afectado. Tiene que ser el segundo segmento del id.",
        },
        request: {
          type: "string",
          description:
            "La solicitud **literal** de quien la hizo, con sus palabras. Es lo que " +
            "después se compara con la investigación: no la resumas ni la mejores.",
        },
      },
      required: ["id", "title", "type", "module", "request"],
    }),
  },
  {
    name: "ver_ticket",
    annotations: SOLO_LEE,
    title: "Ver un ticket",
    description:
      "Devuelve el resumen del ticket: frontmatter, secciones y bloques. Es lo que hay " +
      "que leer antes de escribir el diagnóstico o el plan, y lo que dice si la " +
      "compuerta ya se evaluó. No lo confundas con el archivo: para editar secciones " +
      "se abre la ruta que devuelve `crear_ticket`. El frontmatter va **además** como " +
      "dato, para ramificar por estado sin interpretar prosa.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        seccion: {
          type: "string",
          description:
            "Opcional: el nombre de una sección (`Plan`, `Diagnóstico`…). Devuelve solo su " +
            "cuerpo, sin abrir el ticket entero; una inexistente lista las disponibles.",
        },
      },
      required: ["id"],
    }),
    // Esta es una de las dos herramientas con `outputSchema`, y la razón es la
    // del archivo entero: el frontmatter no se proyecta aquí, se lee con el
    // **mismo** `parseTicket` de `@valmen/core` que usa el motor. No hay una
    // segunda lectura del contrato que pueda discrepar de la primera.
    outputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        ruta: {
          type: "string",
          description: "Ruta absoluta del `ticket.md`, para abrirlo y editarlo.",
        },
        campos: {
          type: "object",
          description:
            "Los campos del frontmatter, tal cual están en disco y sin normalizar.",
        },
      },
      required: ["id", "ruta", "campos"],
      additionalProperties: false,
    },
  },
  {
    name: "listar_tickets",
    annotations: SOLO_LEE,
    title: "Listar tickets",
    description:
      "Lista los tickets del registro con su estado, su módulo y su título. Sin filtros " +
      "devuelve los activos, que es lo que hay que mirar antes de crear uno para no " +
      "duplicar trabajo. Con filtros contesta lo que antes había que ir a ver a la " +
      "pantalla: qué está bloqueado, qué toca este módulo, qué tiene puntos abiertos, " +
      "qué se cerró en un rango de fechas. Los filtros se combinan entre sí.",
    inputSchema: conRoot({
      properties: {
        estado: {
          type: "string",
          enum: [...WORKFLOW_STATES],
          description:
            "Estado del flujo de trabajo. `closed` es «cerrado», no «publicado».",
        },
        tipo: { type: "string", enum: [...TICKET_TYPES], description: "Tipo del ticket." },
        modulo: {
          type: "string",
          description: "Módulo, tal como está escrito en el ticket.",
        },
        texto: {
          type: "string",
          description:
            "Busca en identificador, título y módulo. No busca dentro de los bloques " +
            "JSON: encontrar una palabra en un bloque no significa que el ticket trate " +
            "de eso.",
        },
        incluir_cerrados: {
          type: "boolean",
          description:
            "Incluye los cerrados. Por defecto no: una lista de trabajo que empieza por " +
            "lo terminado esconde lo que falta.",
        },
        solo_criticos: {
          type: "boolean",
          description: "Solo los que declaran algún impacto crítico.",
        },
        solo_con_puntos: {
          type: "boolean",
          description: "Solo los que tienen puntos abiertos o en curso.",
        },
        desde: {
          type: "string",
          description: "Fecha inicial `YYYY-MM-DD`, incluida. Se usa con `hasta`.",
        },
        hasta: { type: "string", description: "Fecha final `YYYY-MM-DD`, incluida." },
        fecha: {
          type: "string",
          enum: ["updated", "created", "closedOn"],
          description:
            "Qué fecha se compara contra el rango. `closedOn` es la del cierre y es la " +
            "que hay que usar para contar lo que se terminó; `updated`, para lo que se " +
            "tocó. Un ticket cerrado el lunes y retocado el jueves aparece en los dos " +
            "rangos distintos, y ninguno de los dos está mal.",
        },
        orden: {
          type: "string",
          enum: [...CAMPOS_ORDENABLES],
          description: "Columna por la que ordenar. Por defecto, lo tocado hace menos.",
        },
        sentido: {
          type: "string",
          enum: ["asc", "desc"],
          description: "Sentido del orden.",
        },
        limite: { type: "number", description: "Devuelve solo los primeros n." },
      },
    }),
    outputSchema: {
      type: "object",
      properties: {
        total: { type: "number", description: "Cuántos cumplen el filtro." },
        enElRegistro: { type: "number", description: "Cuántos hay en total." },
        resumen: { type: "object", description: "El desglose de los que se devuelven." },
        tickets: {
          type: "array",
          items: { type: "object" },
          description: "Las filas, tal como se leen del motor.",
        },
      },
      required: ["total", "enElRegistro", "resumen", "tickets"],
      additionalProperties: false,
    },
  },
  {
    name: "validar_ticket",
    annotations: SOLO_LEE,
    title: "Validar un ticket",
    description:
      "Comprueba el ticket contra el contrato y devuelve el error exacto si no lo " +
      "cumple. Es determinista y no cuesta nada, así que hay que llamarlo **antes** de " +
      "evaluar una compuerta: una compuerta sobre un ticket inválido gasta una llamada " +
      "y su veredicto no dice nada.",
    inputSchema: conRoot({
      properties: {
        id: {
          type: "string",
          description: "Identificador del ticket. Sin él se validan todos.",
        },
      },
    }),
  },
  {
    name: "mover_ticket",
    annotations: REESCRIBE,
    title: "Mover el estado de un ticket",
    description:
      "Mueve el estado de un ticket según la tabla del contrato. Los movimientos " +
      "legales los decide el motor, no quien llama: un salto que la máquina no permite " +
      "se rechaza con el motivo. Mover un ticket **no** lo aprueba: para entrar a " +
      "`approved` tiene que existir antes la aprobación de una persona registrada.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string" },
        to: {
          type: "string",
          description:
            "Estado destino: intake → analyzed → planned → approved → in_progress → " +
            "awaiting_user_tests → in_qa → qa_approved → closed.",
        },
        motivo: {
          type: "string",
          description:
            "Por qué se reabre. **Obligatorio** para volver de `closed` a " +
            "`changes_requested` —la única arista hacia atrás, y solo mientras el ticket " +
            "siga `unreleased`: una release publicada no se despublica— y rechazado en " +
            "cualquier otro movimiento, donde no significa nada.",
        },
      },
      required: ["id", "to"],
    }),
  },
  {
    name: "anotar_punto",
    annotations: ANEXA,
    title: "Anotar un hallazgo en el ticket",
    description:
      "Registra un punto en el ticket: algo que no coincide con lo que debía pasar. Sirve " +
      "para dejar constancia **cuando se descubre**, sin esperar al informe final, y es lo " +
      "que después se retestea. `actual` y `expected` van separados a propósito: juntos en " +
      "una frase, nadie puede decidir más tarde si el arreglo distingue los dos casos. El " +
      "identificador lo asigna el motor y lo devuelve; no se inventa.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        title: { type: "string", description: "El hallazgo en una línea." },
        severity: {
          type: "string",
          enum: [...SEVERITIES],
          description:
            "Gravedad. `critical` es lo que rompe producción o pierde datos, y es lo que " +
            "después dispara el aviso de impacto.",
        },
        actual: {
          type: "string",
          description:
            "Lo que pasa hoy, observado. El valor que salió, el error exacto, el archivo " +
            "y la línea. Un hallazgo sin el dato concreto no se puede reproducir.",
        },
        expected: { type: "string", description: "Lo que debía pasar." },
        archivos: {
          type: "array",
          items: { type: "string" },
          description:
            "Los archivos que este hallazgo toca, relativos a la raíz del proyecto " +
            "(`BackEnd/pos/filters.py`). No son decorativos: son los que entran en el " +
            "hash de `worktree` que la referencia de QA puede usar, así que sin ellos " +
            "una prueba sobre trabajo sin commitear no se puede referenciar. Se " +
            "declaran al anotar porque es cuando se sabe dónde está.",
        },
      },
      required: ["id", "title", "severity", "actual", "expected"],
    }),
  },
  {
    name: "mover_punto",
    annotations: REESCRIBE,
    title: "Mover un punto por su máquina de estados",
    description:
      "Un punto tiene su propio ciclo, independiente del ticket: `open → analyzed → " +
      "in_progress → awaiting_retest → verified → closed`. No se cierra porque se " +
      "corrigió, se cierra cuando el retest lo confirma — y por eso `verified` no se " +
      "puede forzar: el motor exige un retest aprobado y confirmado por el PO. Los tres " +
      "estados terminales —`not_reproducible`, `deferred`, `duplicate`— están para no " +
      "dejar un punto abierto para siempre, y exigen `motivo`: sin él el registro dice " +
      "que algo se descartó sin decir por qué.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        punto: { type: "string", description: "Identificador del punto, `POINT-001`." },
        to: { type: "string", enum: [...POINT_STATES], description: "Estado destino." },
        motivo: {
          type: "string",
          description:
            "Por qué se descarta. **Obligatorio** en los estados terminales y rechazado " +
            "en el resto: un motivo en un punto que sigue vivo no significa nada.",
        },
      },
      required: ["id", "punto", "to"],
    }),
  },
  {
    name: "anotar_evidencia",
    annotations: ANEXA,
    title: "Anotar evidencia de algo ya hecho",
    description:
      "Registra la prueba de algo que se hizo: el resultado de una prueba, una inspección " +
      "de código, un build, un despliegue. Es lo que convierte una afirmación en algo " +
      "verificable meses después —sin evidencia, «ya está probado» es solo una frase— y lo " +
      "que la compuerta de QA mira. Con `punto`, la evidencia queda además enlazada al " +
      "hallazgo que la originó, que es lo que mantiene coherente el bloque.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        kind: {
          type: "string",
          enum: [...EVIDENCE_KINDS],
          description:
            "De qué clase es la prueba. `user-report` es lo que contó una persona; " +
            "`code-inspection` es lo que se leyó, no lo que se ejecutó. La lista es la " +
            "canónica del contrato a propósito: el contrato admite además extensiones " +
            "con prefijo `x-`, y esas se registran por el CLI " +
            "(`valmen add-evidence --kind x-…`), porque una extensión se justifica una " +
            "vez y no cada vez que alguien escribe una prueba.",
        },
        description: {
          type: "string",
          description:
            "Qué se hizo y qué dio, con el comando y su resultado. «Funciona» no es una " +
            "descripción: dentro de seis meses no dice qué se comprobó.",
        },
        reference: {
          type: "string",
          description:
            "La referencia que respalda la evidencia, con la forma que exige el contrato: " +
            "`commit:<sha40>`, o `worktree:sha256:<sha256>` en minúsculas, o la palabra " +
            "`worktree` para que la calcule el motor sobre los archivos que declaren los " +
            "puntos —así que sola exige que haya puntos con archivos—. Una ruta suelta no " +
            "sirve: no dice qué estado del código se probó.",
        },
        punto: {
          type: "string",
          description:
            "Punto al que pertenece, `POINT-001`. Opcional: hay evidencia del " +
            "ticket entero que no es de ningún punto.",
        },
      },
      required: ["id", "kind", "description"],
    }),
  },
  {
    name: "registrar_consumo_ia",
    annotations: ANEXA,
    title: "Registrar el consumo de IA de un ticket",
    description:
      "Anota en `## Consumo de IA` lo que costó una sesión que trabajó el ticket: sus " +
      "tokens y su costo, con la referencia que permite verificarlos. **El cierre no se " +
      "prepara sin esto**, así que es el último dato que falta antes de cerrar y el " +
      "primero que se olvida. Una entrada por sesión: si el ticket lo trabajó el " +
      "ejecutor y además lo verificó otro agente, van dos.\n\n" +
      "La fuente dice de dónde salieron los números y tiene que apuntar de verdad ahí: " +
      "`opencode:<ruta de opencode.db>`, `hermes:<ruta de su state.db>`, " +
      "`codex:<identificador de la sesión>`, `claude:<identificador de la sesión de " +
      "Claude Code>` o `manual:<motivo>`, que es el caso " +
      "declarado de una sesión que no expone agregado de tokens. Un `hermes:` que " +
      "apunta a la base de OpenCode se rechaza: diría una cosa y mostraría otra.\n\n" +
      "Si una sesión sirvió **varios** tickets, se registra con `manual:` y sin " +
      "números, diciendo en las notas cuáles y dónde quedó su costo completo: repartir " +
      "a ojo sería un número inventado con forma de medición.\n\n" +
      "Un subagente de Claude Code se registra con `transcripcion`, la ruta de su " +
      "`<madre>/subagents/agent-<id>.jsonl`: los números, el modelo, la fuente y la " +
      "referencia salen de ella (una vez por mensaje) y no se pasan a mano.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        source: {
          type: "string",
          description:
            "`<origen>:<referencia>` — por ejemplo " +
            "`opencode:/Users/quien/.local/share/opencode/opencode.db`. Se omite con " +
            "`transcripcion`, que la deriva.",
        },
        transcripcion: {
          type: "string",
          description:
            "La ruta de la transcripción de un subagente de Claude Code " +
            "(`…/<madre>/subagents/agent-<id>.jsonl`). Con ella no se pasan `source`, " +
            "`session_reference` ni los números.",
        },
        confidence: {
          type: "string",
          enum: ["high", "medium", "low"],
          description:
            "`high` cuando el número sale de la contabilidad de la herramienta —es un " +
            "registro—, `medium` cuando es una estimación. Un dato de sesión no es " +
            "`low`: si no hay número, se deja fuera y se explica en las notas.",
        },
        session_reference: {
          type: "string",
          description: "El identificador de la sesión, tal como lo nombra su herramienta.",
        },
        model: { type: "string", description: "`<proveedor>/<modelo>`." },
        input_tokens: { type: "number", description: "Tokens de entrada." },
        output_tokens: { type: "number", description: "Tokens de salida." },
        total_tokens: {
          type: "number",
          description:
            "Entrada + escritura de caché + lectura de caché + salida " +
            "(+ razonamiento cuando el origen lo separa).",
        },
        estimated_cost_usd: {
          type: "number",
          description:
            "El costo en dólares. Se omite —no se pone cero— cuando el proveedor es " +
            "por suscripción: un cero se leería como «gratis».",
        },
        notes: {
          type: "string",
          description:
            "De qué agente es la sesión, cuántas intervenciones hizo y cualquier cosa " +
            "que haga falta para leer el número dentro de seis meses.",
        },
      },
      required: ["id", "confidence"],
    }),
  },
  {
    name: "reanudar_ticket",
    annotations: SOLO_LEE,
    title: "Reanudar un ticket",
    description:
      "Empieza SIEMPRE por aquí cuando te pidan continuar, retomar o trabajar un ticket " +
      "existente. Devuelve el contexto para retomarlo —estado, plan, puntos abiertos y " +
      "último recibo— y, justo debajo del estado, el **siguiente paso** que calcula el " +
      "motor: qué escribir en el ticket, qué skill cargar, qué compuerta correr y dónde " +
      "detenerse a esperar una decisión humana. Después de hacer ese paso, vuelve a " +
      "llamarla para el siguiente. Por defecto entrega un resumen compacto y determinista; " +
      "usa `modo: completo` para leer el ticket entero. Sin `id`, si hay más de un ticket " +
      "activo **no elige**: devuelve la lista y hay que decidir cuál. Con `cliente`, el " +
      "contexto dice si la fase se delega a un subagente con el modelo del perfil y " +
      "cómo; la sesión no cambia su modelo.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        modo: {
          type: "string",
          enum: ["compacto", "completo"],
          description: "`compacto` por defecto; `completo` devuelve el ticket íntegro.",
        },
        cliente: {
          type: "string",
          enum: [...EJECUTORES_CON_PERFIL],
          description:
            "El cliente de esta sesión. Con él, el contexto lista el modelo de cada fase y el " +
            "subagente con que el cliente la lanzaría, o avisa si no los admite.",
        },
      },
    }),
    outputSchema: {
      type: "object",
      properties: {
        modo: { type: "string", enum: ["compacto", "completo"] },
        id: { type: "string" },
        title: { type: "string" },
        type: { type: "string" },
        module: { type: "string" },
        status: {
          type: "object",
          properties: {
            workflow: { type: "string" },
            qa: { type: "string" },
            release: { type: "string" },
          },
          required: ["workflow", "qa", "release"],
          additionalProperties: false,
        },
        plan: { type: "string" },
        openPoints: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              status: { type: "string" },
              title: { type: "string" },
              severity: { type: "string" },
            },
            required: ["id", "status", "title", "severity"],
            additionalProperties: false,
          },
        },
        lastReceipt: {
          anyOf: [
            {
              type: "object",
              properties: {
                id: { type: "string" },
                gate: { type: "string" },
                outcome: { type: "string" },
                reason: { type: "string" },
                decidedAt: { type: "string" },
              },
              required: ["id", "gate", "outcome", "reason", "decidedAt"],
              additionalProperties: false,
            },
            { type: "null" },
          ],
        },
        readInstruction: { type: "string" },
        provenance: { anyOf: [{ type: "object" }, { type: "null" }] },
        fases: { type: "object" },
        delegacion: { type: "object" },
        documentoCompleto: { type: "string" },
      },
      required: [
        "modo",
        "id",
        "title",
        "type",
        "module",
        "status",
        "plan",
        "openPoints",
        "lastReceipt",
        "readInstruction",
        "provenance",
      ],
      additionalProperties: false,
    },
  },
  {
    name: "evaluar_compuerta",
    annotations: GASTA,
    title: "Evaluar una compuerta",
    description:
      "Evalúa una compuerta contra un ticket y devuelve el veredicto con su recibo: " +
      "aprobado, bloqueado, o en revisión humana. **No mueve el estado del ticket** — " +
      "un gate no cambia estados, esa es la regla — y no sustituye a la decisión de una " +
      "persona cuando el veredicto cae en la banda de revisión. Cuesta una llamada al " +
      "evaluador configurado en el routing del proyecto. El recibo va **además** como " +
      "dato, así que el veredicto se puede leer sin interpretar el informe.\n\n" +
      "**El ticket tiene que estar ya en el estado que la compuerta protege**, porque " +
      "cada una evalúa un artefacto terminado: `analysis` exige el ticket en `analyzed` " +
      "(con el diagnóstico escrito) y `plan` lo exige en `planned` (con el plan escrito). " +
      "Si se evalúa antes, se rechaza y no se gasta nada. La secuencia es: escribir la " +
      "sección, `validar_ticket`, `mover_ticket` al estado, y entonces evaluar.",
    inputSchema: conRoot({
      properties: {
        gate: {
          type: "string",
          description:
            "Compuerta a evaluar. `analysis` valida el diagnóstico y protege " +
            "`analyzed → planned`; `plan` valida el plan y protege `planned → approved`.",
          enum: ["analysis", "plan", "qa-mechanical", "code-review"],
        },
        id: { type: "string", description: "Identificador del ticket." },
        evaluator: {
          type: "string",
          description:
            "Evaluador. `auto` usa el del routing del proyecto, que es lo normal. " +
            "`command` no llama a ningún modelo y solo corre los checks mecánicos. " +
            "`cascade` es la cascada verificada: produce el rol producer, verifica " +
            "el rol verifier y solo lo no respaldado se escala al rol escalation.",
          enum: EVALUATOR_IDS,
        },
        forzar: {
          type: "string",
          description:
            "El motivo para repetir una compuerta ya evaluada por un modelo sobre el mismo " +
            "estado del ticket y con el mismo evaluador. Sin él la repetición se rechaza sin " +
            "llamar al modelo; con él se evalúa y el motivo queda escrito en el recibo nuevo.",
        },
      },
      required: ["gate", "id"],
    }),
    // El recibo ya está en disco: el motor lo acaba de anexar. El dato es un **resumen**
    // de menos de un kilobyte (R-RESP-006): el recibo entero pesa varios kilobytes por
    // compuerta y casi nunca hace falta; quien lo necesite lo pide con `ver_recibo`.
    outputSchema: {
      type: "object",
      properties: {
        resultado: {
          type: "string",
          description: "`approve`, `review` o `block`.",
        },
        motivo: { type: "string", description: "Por qué, en una línea." },
        en_banda: {
          type: "array",
          description:
            "Las proposiciones en banda de revisión, con su valor (hasta cinco).",
        },
        recibo_id: {
          type: ["string", "null"],
          description:
            "El id del recibo, para pedirlo con `ver_recibo`. `null` si no se pudo leer.",
        },
      },
      required: ["resultado", "motivo", "en_banda", "recibo_id"],
      additionalProperties: false,
    },
  },
  {
    name: "ver_recibo",
    annotations: SOLO_LEE,
    title: "Ver un recibo de compuerta",
    description:
      "Devuelve el recibo completo de una compuerta —proposiciones, respuestas del " +
      "modelo, evidencia y coste— por su id, o el último del ticket si no se indica. " +
      "`evaluar_compuerta` devuelve solo un resumen para no cargar el contexto con un " +
      "recibo que casi nunca hace falta; esta es la forma de pedirlo.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        recibo: {
          type: "string",
          description:
            "Id del recibo (`recibo_id` del resumen). Sin él, el último del ticket.",
        },
      },
      required: ["id"],
    }),
    outputSchema: {
      type: "object",
      properties: {
        recibo: {
          type: ["object", "null"],
          description: "El recibo completo, o `null` si no existe.",
        },
      },
      required: ["recibo"],
      additionalProperties: false,
    },
  },
  {
    name: "cascada_verificada",
    annotations: GASTA,
    title: "Correr una tarea de la cascada verificada",
    description:
      "Corre una tarea de la cascada verificada —el modelo barato produce, el " +
      "verificador comprueba cada respuesta contra el mismo estado, y sólo lo no " +
      "respaldado se vuelve a preguntar al modelo superior— y **no escribe el " +
      "registro**: devuelve la propuesta con lo que la respalda y deja su recibo en " +
      "`.valmen/cascada/`. Cuando la verificación respalda todo, el modelo caro no se " +
      "llama, y eso es lo que el recibo deja ver.\\n\\n" +
      "Las tareas son las de R-S1-002: `clasificacion` propone el tipo, el módulo y el " +
      "riesgo de una solicitud (`solicitud`), y `exploracion` propone dónde buscar, qué " +
      "ticket ya habla del tema y qué módulo toca (`pregunta`). Lo que el código puede " +
      "decidir contra el registro —el módulo propuesto, el ticket propuesto— se decide " +
      "ahí y no se le pregunta al verificador.\\n\\n" +
      "Una propuesta no es un ticket: no concede permisos ni salta ninguna compuerta, y " +
      "se registra con las herramientas de siempre.",
    inputSchema: conRoot({
      properties: {
        tarea: {
          type: "string",
          description:
            "Tarea a correr. `clasificacion` clasifica una solicitud; `exploracion` " +
            "explora el registro para responder una pregunta.",
          enum: CASCADE_TASK_IDS,
        },
        solicitud: {
          type: "string",
          description: "Lo que hay que clasificar (tarea `clasificacion`).",
        },
        pregunta: {
          type: "string",
          description: "Lo que hay que responder (tarea `exploracion`).",
        },
      },
      required: ["tarea"],
    }),
    outputSchema: {
      type: "object",
      properties: {
        recibo: {
          type: "string",
          description: "La ruta del recibo de la corrida, relativa a la raíz.",
        },
        escalamientos: {
          type: "number",
          description:
            "Cuántas proposiciones volvieron al modelo superior. Cero significa que " +
            "la verificación respaldó todo y el modelo caro no se llamó.",
        },
      },
      required: ["recibo", "escalamientos"],
      additionalProperties: false,
    },
  },
  {
    name: "simular_compuerta",
    annotations: GASTA,
    title: "Medir una compuerta sobre el histórico",
    description:
      "Corre una compuerta sobre los tickets del registro y devuelve la distribución de " +
      "sus proposiciones y el coste. Sirve para **calibrar** —ver si una proposición " +
      "discrimina o si el gate manda todo a revisión—, no para decidir sobre un ticket " +
      "concreto. Cuesta una llamada por ticket evaluado.",
    inputSchema: conRoot({
      properties: {
        gate: { type: "string", enum: ["analysis", "plan", "qa-mechanical"] },
        limit: {
          type: "number",
          description: "Evalúa solo los primeros n tickets. Sin él, todos.",
        },
      },
      required: ["gate"],
    }),
  },
  {
    name: "ver_features",
    annotations: SOLO_LEE,
    title: "Ver las features del proyecto",
    description:
      "Sin `slug`, lista las features con su estado y su progreso. Con uno, devuelve " +
      "el brief y los artefactos: spec, diseño y el grafo de tickets si ya se " +
      "descompuso. Una feature es el registro de lo que excede a un ticket, así que " +
      "mirarla antes de trabajar es lo que evita descomponer a mano algo que ya está " +
      "descompuesto, o duplicar un ticket que ya existe en el grafo.",
    inputSchema: conRoot({
      properties: {
        slug: { type: "string", description: "Identificador de la feature. Opcional." },
      },
    }),
  },
  {
    name: "descomponer_feature",
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
    title: "Descomponer una feature en tickets",
    description:
      "Propone el grafo de tickets de una feature con el modelo del rol `architect` y " +
      "escribe `tickets.yaml`. Es la única herramienta que le pide a un modelo que " +
      "**escriba** un artefacto del registro, así que comprueba de más: los requisitos " +
      "salen de la spec y no del modelo, la respuesta se reescribe desde la estructura " +
      "validada, y el archivo resultante se relee con el mismo parser que leería uno " +
      "escrito a mano. Si algo no cuadra, no escribe nada. Cuesta una llamada al modelo " +
      "del rol `architect` —distinto del que evalúa las compuertas, a propósito—, así " +
      "que `dry_run` sirve para ver la propuesta sin gastarla dos veces.",
    inputSchema: conRoot({
      properties: {
        slug: { type: "string", description: "Identificador de la feature." },
        dry_run: {
          type: "boolean",
          description: "Muestra la descomposición sin escribirla ni avanzar el estado.",
        },
      },
      required: ["slug"],
    }),
  },
  {
    name: "ver_procesos",
    annotations: SOLO_LEE,
    title: "Ver los procesos declarados",
    description:
      "Sin `proceso`, lista los procesos que el proyecto declara en " +
      "`.valmen/processes/`. Con uno, muestra sus pasos y sus parámetros. Un proceso " +
      "es trabajo repetible con sus gates: mirarlo antes de correrlo es lo que dice si " +
      "va a hacer falta una persona en el medio y en qué paso.",
    inputSchema: conRoot({
      properties: {
        proceso: { type: "string", description: "Identificador del proceso. Opcional." },
      },
    }),
  },
  {
    name: "estado_proceso",
    annotations: SOLO_LEE,
    title: "Ver las corridas de procesos",
    description:
      "Sin `corrida`, lista las últimas: las detenidas van primero, que son las únicas " +
      "sobre las que hay algo que hacer. Con una, muestra su detalle paso a paso, " +
      "incluido dónde se detuvo y qué gate está esperando. Una corrida detenida no " +
      "está fallando: está esperando una decisión.",
    inputSchema: conRoot({
      properties: {
        corrida: { type: "string", description: "Identificador de la corrida. Opcional." },
      },
    }),
  },
  {
    name: "ejecutar_proceso",
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
    title: "Ejecutar un proceso",
    description:
      "Corre un proceso con sus parámetros y **se detiene en el primer gate sin " +
      "aprobar**: desde acá no hay forma de saltearlo. Los pasos son los que el " +
      "proyecto declaró en `.valmen/processes/`, no los que decide el agente, y la " +
      "decisión del gate la registra una persona en la pantalla. Si el proceso tiene " +
      "pasos que despliegan, esto los prepara y se detiene antes de ejecutarlos.",
    inputSchema: conRoot({
      properties: {
        proceso: { type: "string", description: "Identificador del proceso." },
        parametros: {
          type: "object",
          description:
            "Los parámetros del proceso, por nombre. Los que declara y no vengan acá " +
            "usan su valor por defecto.",
        },
      },
      required: ["proceso"],
    }),
  },
  {
    name: "reporte_cierres",
    annotations: SOLO_LEE,
    title: "Reporte de los tickets cerrados",
    description:
      "El reporte Markdown de lo cerrado en un rango, con el problema, la solución y " +
      "el rol afectado de cada ticket. El rango se cuenta por **fecha de cierre**, no " +
      "por última edición: un ticket cerrado el lunes y retocado el jueves pertenece " +
      "al lunes, y contarlo por edición lo movería de semana. Sin fechas, los últimos " +
      "treinta días.",
    inputSchema: conRoot({
      properties: {
        desde: { type: "string", description: "Fecha inicial `YYYY-MM-DD`, incluida." },
        hasta: { type: "string", description: "Fecha final `YYYY-MM-DD`, incluida." },
        tipo: { type: "string", enum: [...TICKET_TYPES], description: "Filtra por tipo." },
        texto: {
          type: "string",
          description: "Busca en título, problema, solución y rol afectado.",
        },
      },
    }),
  },
  {
    name: "calibrar_compuerta",
    annotations: GASTA,
    title: "Calibrar una compuerta contra el histórico",
    description:
      "Mide una compuerta sobre el registro y la contrasta con lo que registraron las " +
      "personas: cuántas veces coincidió, cuántos falsos aprobados y cuántos falsos " +
      "bloqueos. Es lo que convierte «el umbral está mal» en un número, y por eso es " +
      "una herramienta de decisión, no de trabajo: sirve para promover un gate de " +
      "híbrido a automático con evidencia. Cuesta una llamada al modelo por ticket " +
      "evaluado, así que `limite` no es un detalle.",
    inputSchema: conRoot({
      properties: {
        gate: {
          type: "string",
          enum: ["analysis", "plan", "qa-mechanical"],
          description: "Compuerta a medir.",
        },
        limite: {
          type: "number",
          description: "Evalúa solo los primeros n tickets. Sin él, todo el registro.",
        },
        umbrales: {
          type: "boolean",
          description:
            "En vez de simular con un modelo, propone umbrales a partir de las decisiones " +
            "humanas ya registradas en los recibos: no cuesta una llamada ni aplica nada. " +
            "Con pocas decisiones o pocos rechazos dice que la evidencia es insuficiente. " +
            "Aplicar un umbral lo decide una persona, firmándolo en la configuración.",
        },
        evaluator: {
          type: "string",
          description:
            "Con `umbrales`, el evaluador a calibrar: command, jev, llm-judge o cascade.",
        },
      },
      required: ["gate"],
    }),
  },
  {
    name: "manifiesto_entrega",
    annotations: ANEXA,
    title: "Escribir el manifiesto de una entrega",
    description:
      "Registra la versión y los tickets que entran en una entrega. Cada ticket tiene " +
      "que estar cerrado, ser visible al usuario y **no estar publicado todavía**: el " +
      "manifiesto describe lo que se va a entregar, y un ticket ya publicado pertenece " +
      "a otra entrega. No publica nada — eso exige el tag anotado sobre producción y " +
      "una persona—, así que es la mitad preparable del despliegue.",
    inputSchema: conRoot({
      properties: {
        version: { type: "string", description: "Versión SemVer, sin la `v`." },
        tickets: {
          type: "array",
          items: { type: "string" },
          description:
            "Los identificadores que entran. La lista es explícita: no se adivina.",
        },
        fecha: {
          type: "string",
          description: "Fecha de entrega `YYYY-MM-DD`. Por defecto, hoy.",
        },
        dry_run: { type: "boolean", description: "Muestra el manifiesto sin escribirlo." },
      },
      required: ["version", "tickets"],
    }),
  },
  {
    name: "indexar_registro",
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
    title: "Regenerar el índice del registro",
    description:
      "Regenera `index.md`, o comprueba con `comprobar` si está al día. El motor " +
      "reescribe el índice en cada mutación, así que esto repara la deriva que no vino " +
      "de él: un archivo copiado a mano, una operación interrumpida, o el índice " +
      "editado por alguien. Un índice viejo se lee como si fuera el estado, que es peor " +
      "que no tenerlo; la fuente de verdad sigue siendo cada ticket.",
    inputSchema: conRoot({
      properties: {
        comprobar: {
          type: "boolean",
          description: "No escribe: dice si está al día y sale con error si no lo está.",
        },
      },
    }),
  },
  {
    name: "revisar_secretos",
    annotations: SOLO_LEE,
    title: "Revisar secretos antes de commitear",
    description:
      "Busca credenciales en lo que está por entrar al repositorio —las líneas que el " +
      "cambio agrega, más los archivos nuevos— y en el texto que se le pase. Corra esto " +
      "**antes de commitear**: un secreto commiteado no se descommitea, queda en el " +
      "historial aunque el commit siguiente lo borre. El reporte ubica el hallazgo por " +
      "archivo, línea y tipo, y **nunca imprime el valor**: un detector que lo copia lo " +
      "multiplica. Si el hallazgo es legítimo —una prueba, un ejemplo, la documentación " +
      "de un formato— la línea se marca con `valmen:allow-secret` y deja de aparecer.",
    inputSchema: conRoot({
      properties: {
        staged: {
          type: "boolean",
          description:
            "Mira solo lo que está en el índice (`git add`), en vez de todo lo pendiente.",
        },
        texto: {
          type: "string",
          description:
            "Revisa este texto en vez del repositorio. Sirve para lo que se está por " +
            "escribir en un ticket o en un plan: ese texto viaja al proveedor del modelo " +
            "en la próxima evaluación, así que un secreto ahí ya salió.",
        },
      },
    }),
  },
  {
    name: "reporte_consumo",
    annotations: SOLO_LEE,
    title: "Cuánto costó y cuánto se decidió en código",
    description:
      "Cuenta lo que el harness ya escribió en sus recibos: evaluaciones, coste, " +
      "latencia, veredicto por compuerta, modelo usado y —lo que importa de verdad— " +
      "**cuánto se decidió en código y cuánto preguntándole a un modelo**. También " +
      "compara lo que dijo cada compuerta con lo que terminó diciendo una persona, que " +
      "es el número que permite promover un gate de híbrido a automático con evidencia " +
      "y no con opinión. Sin fechas, cuenta todo el registro.",
    inputSchema: conRoot({
      properties: {
        desde: { type: "string", description: "Fecha inicial `YYYY-MM-DD`, incluida." },
        hasta: { type: "string", description: "Fecha final `YYYY-MM-DD`, incluida." },
      },
    }),
    outputSchema: {
      type: "object",
      properties: {
        evaluaciones: { type: "number" },
        tickets: { type: "number" },
        costeUsd: { type: "number" },
        decididasEnCodigo: { type: "number" },
        calibracion: {
          type: "array",
          items: { type: "object" },
          description: "Un informe por compuerta, con su coincidencia y sus falsos.",
        },
      },
      required: ["evaluaciones", "tickets", "costeUsd", "decididasEnCodigo", "calibracion"],
      additionalProperties: false,
    },
  },
  {
    name: "revisar_drift",
    annotations: SOLO_LEE,
    title: "Lo que el ticket dice del código, contra el código",
    description:
      "Contrasta lo que un ticket cita —archivos, símbolos como `Modelo.campo`, y otros " +
      "tickets— contra lo que hay en el proyecto. **Sin modelo y sin adivinar**: mira las " +
      "secciones donde el ticket habla del código y comprueba cada cita. Sirve para lo que " +
      "más caro sale: un plan que apunta a un archivo que no existe o a un campo que el " +
      "modelo no tiene produce el cambio equivocado, y el error aparece al implementarlo o, " +
      "peor, al probarlo. Corré esto **antes de implementar**, con el ticket delante. Por " +
      "defecto mira los tickets en curso; `todos` incluye el histórico. No bloquea: avisa.",
    inputSchema: conRoot({
      properties: {
        id: {
          type: "string",
          description:
            "Un ticket concreto. Sin `id`, se revisan todos los que estén en curso.",
        },
        todos: {
          type: "boolean",
          description:
            "Incluir los tickets cerrados. Ahí lo que aparece es historia —un archivo que " +
            "el plan citaba y que después se renombró—, que se quiere poder ver pero no en " +
            "cada corrida.",
        },
      },
    }),
    outputSchema: {
      type: "object",
      properties: {
        hallazgos: { type: "number" },
        tickets: { type: "number" },
        revisados: { type: "number" },
        detalle: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ticket: { type: "string" },
              clase: { type: "string" },
              cita: { type: "string" },
              seccion: { type: "string" },
            },
            required: ["ticket", "clase", "cita", "seccion"],
            additionalProperties: false,
          },
        },
      },
      required: ["hallazgos", "tickets", "revisados", "detalle"],
      additionalProperties: false,
    },
  },
  {
    name: "reporte_valor",
    annotations: SOLO_LEE,
    title: "Qué costó y qué dejó cada ticket cerrado",
    description:
      "El consumo agregado dice cuánto se gastó; esto dice **en qué**. Toma los tickets " +
      "cerrados en un rango y pone, ticket por ticket, lo que costó —los recibos de " +
      "compuerta más las sesiones que el ticket registró al cerrarse— junto a lo que " +
      "dejó: compuertas aprobadas, ciclos de QA, y **cuántas veces el trabajo volvió " +
      "atrás**, que es la señal más barata de que el análisis se hizo a las prisas. " +
      "Ordenado por coste: el de arriba es el que hay que mirar. Es el informe para " +
      "responder «¿esto está sirviendo?» con números en vez de con impresiones.",
    inputSchema: conRoot({
      properties: {
        desde: { type: "string", description: "Fecha inicial `YYYY-MM-DD`, incluida." },
        hasta: { type: "string", description: "Fecha final `YYYY-MM-DD`, incluida." },
        limite: { type: "number", description: "Cuántas filas mostrar. Por defecto, 20." },
      },
    }),
    outputSchema: {
      type: "object",
      properties: {
        tickets: { type: "number" },
        costeTotalUsd: { type: "number" },
        costeMedioUsd: { type: ["number", "null"] },
        conVueltasAtras: { type: "array", items: { type: "string" } },
        costeParcial: { type: "array", items: { type: "string" } },
        aprobadasEnCodigo: { type: "number" },
        revertidasPorPersona: { type: "number" },
      },
      required: [
        "tickets",
        "costeTotalUsd",
        "costeMedioUsd",
        "conVueltasAtras",
        "costeParcial",
        "aprobadasEnCodigo",
        "revertidasPorPersona",
      ],
      additionalProperties: false,
    },
  },
  {
    name: "buscar_memoria",
    annotations: SOLO_LEE,
    title: "Buscar en la memoria del proyecto",
    description:
      "Busca en lo que el proyecto ya decidió y ya falló: sus documentos de decisiones y " +
      "de errores, más lo que el harness haya aprendido. **Usala antes de diagnosticar** " +
      "un ticket, con el módulo y el síntoma: el problema que estás por investigar puede " +
      "estar resuelto desde hace meses, con la causa raíz escrita y el porqué de la " +
      "decisión. Buscar acá cuesta una llamada; no buscar cuesta rediagnosticar algo que " +
      "alguien ya pagó por entender. Devuelve candidatos con su archivo y su línea —el " +
      "identificador y el título pesan más que el cuerpo—, y no exige que aparezcan todas " +
      "las palabras: leé los que salgan y decidí. También busca precedentes en los " +
      "**tickets cerrados** del registro (bloque «Tickets parecidos», con la ruta y la " +
      "línea de su diagnóstico); `excluir` deja afuera el ticket que estás diagnosticando.",
    inputSchema: conRoot({
      properties: {
        consulta: {
          type: "string",
          description:
            "Qué se busca, en las palabras del dominio: «bulk_create pierde registros en " +
            "la cola», «natural keys en sync». Una descripción del problema funciona mejor " +
            "que una sola palabra.",
        },
        limite: { type: "number", description: "Cuántos resultados. Por defecto, 5." },
        excluir: {
          type: "string",
          description:
            "Identificador de un ticket que no debe salir en «Tickets parecidos».",
        },
      },
      required: ["consulta"],
    }),
  },
  {
    name: "guardar_aprendizaje",
    annotations: ANEXA,
    title: "Guardar un aprendizaje en la memoria",
    description:
      "Anexa un aprendizaje al registro del proyecto —lo que este trabajo enseñó y no " +
      "estaba escrito en ninguna parte: una causa raíz que costó encontrar, una decisión " +
      "con su porqué, un patrón que se repite—. Guardalo **cuando lo descubrís**, no al " +
      "final: lo que se escribe tres días después pierde el detalle que lo hacía útil. " +
      "No reemplaza al ticket: el ticket cuenta qué pasó con un pedido, y esto cuenta qué " +
      "hay que saber para el próximo.",
    inputSchema: conRoot({
      properties: {
        titulo: {
          type: "string",
          description: "El aprendizaje en una línea, como se busca después.",
        },
        cuerpo: {
          type: "string",
          description:
            "Qué se aprendió y por qué importa. Con las palabras del dominio —archivos, " +
            "síntomas, causas— porque es lo que después se busca.",
        },
        tickets: {
          type: "array",
          items: { type: "string" },
          description: "Los tickets donde se aprendió, si los hay.",
        },
      },
      required: ["titulo", "cuerpo"],
    }),
  },
  {
    name: "revisar_aprendizajes",
    annotations: REESCRIBE,
    title: "La cola de aprendizajes: qué hacer con lo aprendido",
    description:
      "La memoria tiene entrada y salida. **Entrada**: guardás lo que el trabajo te enseñó con " +
      "`guardar_aprendizaje`, cuando lo descubrís. **Salida**: esto. Sin id, devuelve la cola " +
      "de lo que espera clasificación; con id y decisión, la clasifica. Las tres salidas no " +
      "son lo mismo: `regla` convierte el aprendizaje en una **propuesta de estándar** —no " +
      "escribe ninguna regla: eso lo decide una persona con sus palabras, igual que " +
      "cualquier propuesta—; `caso` lo deja como documentación de algo que pasó; y " +
      "`descartar` lo marca y lo conserva, para que el próximo agente no vuelva a proponer " +
      "lo mismo. Clasificar es triaje, es reversible y no pone nada en vigor: podés hacerlo " +
      "vos. No lo dejes crecer: una cola que nadie mira es una memoria sin criterio.",
    inputSchema: conRoot({
      properties: {
        id: {
          type: "string",
          description:
            "El aprendizaje (`AP-001` o `AP-<persona>-001`). Sin `id`, se devuelve la cola.",
        },
        decision: {
          type: "string",
          enum: [...DECISIONES_APRENDIZAJE],
          description: "Qué se hace con él. Obligatoria cuando hay `id`.",
        },
        area: {
          type: "string",
          enum: [...AREAS],
          description:
            "Para `regla`: a qué área pertenece el estándar que sale. Por defecto, `proceso`.",
        },
      },
    }),
  },
  {
    name: "ver_estandares",
    annotations: SOLO_LEE,
    title: "Los estándares del proyecto",
    description:
      "Las reglas que el proyecto ya decidió sobre cómo se ve y cómo se escribe: " +
      "alineación, formato de montos, tema claro y oscuro, qué campo usa autocompletado, " +
      "convenciones de código. Están en el `AGENTS.md` que leés al empezar, así que esto " +
      "es para consultarlas enteras cuando el trabajo toque una pantalla o un modelo. " +
      "Devuelve además las propuestas pendientes: una regla sin aprobar no está en vigor.",
    inputSchema: conRoot({ properties: {} }),
  },
  {
    name: "proponer_estandar",
    annotations: ANEXA,
    title: "Proponer un estándar",
    description:
      "Propone una convención para que el proyecto la adopte. **Usala cuando el trabajo " +
      "enseñe algo que no está escrito**: porque hubo que aclararlo dos veces, porque una " +
      "corrección reveló que la regla existía solo en la cabeza de alguien, o porque " +
      "apareció un caso que ninguna regla cubre. Escribí la regla en imperativo y el " +
      "motivo con el caso concreto que la originó —el motivo es lo que permite discutirla " +
      "después— y pasá los tickets donde apareció. **La propuesta no está en vigor**: la " +
      "aprueba una persona —desde Mission Control, o pidiéndote que la aceptes, con " +
      "`decidir_estandar`— y al aprobarla entra al `AGENTS.md`. No la apliques como si ya " +
      "fuera una regla del proyecto.",
    inputSchema: conRoot({
      properties: {
        titulo: {
          type: "string",
          description: "La convención en una línea, como se busca después.",
        },
        regla: {
          type: "string",
          description:
            "La regla en imperativo y sin ambigüedad: «los montos llevan siempre dos " +
            "decimales», no «convendría revisar los montos».",
        },
        motivo: {
          type: "string",
          description:
            "El caso que la motivó. Es lo que permite decidir si sigue teniendo sentido " +
            "dentro de un año.",
        },
        area: {
          type: "string",
          enum: [...AREAS],
          description:
            "Dónde aplica: `presentacion` (cómo se ve), `backend` (cómo se escribe), " +
            "`datos` (modelos y migraciones), `proceso` (cómo se trabaja).",
        },
        tickets: {
          type: "array",
          items: { type: "string" },
          description: "Los tickets donde apareció la necesidad.",
        },
      },
      required: ["titulo", "regla", "motivo", "area"],
    }),
  },
  {
    name: "decidir_estandar",
    annotations: REESCRIBE,
    title: "Aceptar o descartar un estándar propuesto",
    description:
      "Cierra una propuesta de estándar: `aceptado` escribe la regla en " +
      "`.valmen/rules/estandares-<área>.md` y la **pone en vigor** —el próximo `valmen " +
      "sync` la lleva al `AGENTS.md`—; `descartado` la saca de la cola dejándola escrita " +
      "con su estado. **La decisión es de la persona, no tuya**: `instruccion` lleva sus " +
      "palabras literales, tal como las dijo («aceptá las que propusiste»), y queda " +
      "escrita junto a la decisión. Si no te dio una frase —porque no lo pidió, porque " +
      "no contestó, porque insinuó— no la escribas: pedile que lo decida. Un estándar " +
      "aceptado sin que nadie lo haya pedido es una regla que el proyecto nunca decidió. " +
      "Con `pendientes` como id se aplican todas las que estén sin decidir, que es lo que " +
      "quien dice «aceptalos» está pidiendo.",
    inputSchema: conRoot({
      properties: {
        id: {
          type: "string",
          description:
            "El identificador de la propuesta (`EST-001`), o `pendientes` para todas " +
            "las que falten decidir.",
        },
        decision: {
          type: "string",
          enum: ["aceptado", "descartado"],
          description: "`aceptado` la pone en vigor; `descartado` la deja sin efecto.",
        },
        instruccion: {
          type: "string",
          description:
            "Las palabras **literales** de quien decidió. Obligatoria en las dos " +
            "direcciones: sin la frase de la persona, la decisión no ocurrió.",
        },
      },
      required: ["id", "decision", "instruccion"],
    }),
  },
  {
    name: "revisar_ux",
    annotations: ANEXA,
    title: "Anexar la revisión de UX de un cambio con pantallas",
    description:
      "Anexa al ticket una evidencia `ux-review` con los archivos de interfaz del cambio, los " +
      "colores fijos y el estado de UI UX Pro Max (diseño) e Impeccable (revisión): " +
      "habilitada, sin revisión, deshabilitada o no declarada. Si se pasa el informe de " +
      "Impeccable, queda como referencia. Es evidencia, **no bloquea**; si el cambio no toca " +
      "pantallas no escribe nada. No instala ni habilita skills.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        informe: {
          type: "string",
          description: "Ruta del informe de Impeccable, guardado junto al ticket.",
        },
        staged: {
          type: "boolean",
          description:
            "Mirar solo lo que está en el índice (`git add`), no todo el cambio.",
        },
      },
      required: ["id"],
    }),
  },
  {
    name: "revisar_presentacion",
    annotations: SOLO_LEE,
    title: "Colores fijos en lo que estás por entregar",
    description:
      "Revisa las líneas que el cambio agrega a los archivos de interfaz y avisa de los " +
      "colores escritos a mano —hexadecimales, `rgb()/hsl()`, nombres de color, clases de " +
      "paleta—. Existe porque un color fijo es lo que rompe el modo oscuro: la tarjeta " +
      "blanca se ve perfecta en claro y deja un rectángulo cegador en oscuro, y quien la " +
      "escribió no lo vio porque probó en claro. **No bloquea**: hay colores legítimos " +
      "(marca, impresión, el negro translúcido de una sombra). Los que lo sean se marcan " +
      "en la línea con `valmen:allow-color` y su motivo. Corré esto antes de entregar " +
      "cuando el cambio toque pantallas, no solo cuando alguien lo pida.",
    inputSchema: conRoot({
      properties: {
        staged: {
          type: "boolean",
          description:
            "Mirar solo lo que está en el índice (`git add`), no todo el cambio.",
        },
      },
    }),
  },
  {
    name: "materializar_feature",
    // No encaja en ningún preset: escribe, pero **solo agrega** —un ticket que ya
    // existe no se toca— y repetirla deja el mismo registro. Las tres cosas a la
    // vez no las declara ninguna de las cuatro constantes, y forzarla en `ANEXA`
    // diría que no es idempotente cuando sí lo es.
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    title: "Escribir los tickets de una feature en el registro",
    description:
      "Descomponer una feature deja un **plan**: un `tickets.yaml` con sprints, " +
      "identificadores, dependencias y qué requisito cubre cada ticket. Un plan no es " +
      "trabajo. Esta herramienta escribe en el registro los tickets del grafo que falten, " +
      "para que existan, estén en `intake` y se puedan trabajar. **Un ticket que ya existe " +
      "no se toca** —volver a correrlo no pisa nada— y un grafo con requisitos sin cubrir " +
      "se rechaza: escribir esa descomposición dejaría tickets con la cobertura a medias. " +
      "Con enlaces externos de diseño sin copia local también se detiene, salvo " +
      "`permitirEnlacesExternos`. Lo único que sí actualiza en un ticket existente es su " +
      "bloque `### Referencias de diseño`, mientras no empezó la implementación. " +
      "La solicitud de cada ticket se arma con las palabras de la spec —los requisitos que " +
      "el grafo dice que cubre— y el objetivo de su sprint.",
    inputSchema: conRoot({
      properties: {
        slug: { type: "string", description: "El identificador de la feature." },
        dryRun: {
          type: "boolean",
          description: "Decir qué crearía, sin escribir nada.",
        },
        permitirEnlacesExternos: {
          type: "boolean",
          description:
            "Crear los tickets aunque la spec cite enlaces externos sin copia local; sin esto se detiene.",
        },
      },
      required: ["slug"],
    }),
    outputSchema: {
      type: "object",
      properties: {
        creados: { type: "array", items: { type: "string" } },
        yaEstaban: { type: "array", items: { type: "string" } },
      },
      required: ["creados", "yaEstaban"],
      additionalProperties: false,
    },
  },
  {
    name: "anexar_ticket_a_feature",
    // Anexar y quitar son la misma operación sobre el mismo archivo y ninguna de
    // las dos es destructiva para el ticket: sacarlo del grafo no lo borra del
    // registro.
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    title: "Anexar un ticket a una feature (o sacarlo)",
    description:
      "Mete en el grafo de una feature un ticket que **ya existe** en el registro, para que " +
      "cuente en su tablero, herede su spec y no quede suelto. Es lo que hace falta cuando " +
      "los hallazgos de una pantalla desbordan el tope de puntos de su ticket y hay que " +
      "abrir otro: el trabajo es de la misma funcionalidad y tiene que seguir viéndose " +
      "junto. **No toca el ticket**: el grafo dice qué tickets son de la feature y el " +
      "registro dice en qué estado está cada uno. Con `sprint` que no exista hace falta " +
      "`goal`: un sprint sin objetivo es una fila vacía en el tablero. Con `quitar: true` " +
      "lo saca del grafo —y falla si algún otro ticket declara depender de él—.",
    inputSchema: conRoot({
      properties: {
        slug: { type: "string", description: "El identificador de la feature." },
        ticket: { type: "string", description: "El identificador del ticket." },
        sprint: {
          type: "string",
          description:
            "El sprint al que entra, `S6`. Sin él va al último. Uno que no exista se " +
            "crea, y entonces `goal` es obligatorio.",
        },
        goal: {
          type: "string",
          description: "El objetivo del sprint, si hay que crearlo.",
        },
        depends_on: {
          type: "array",
          items: { type: "string" },
          description:
            "Los tickets de los que depende, que tienen que estar ya en el grafo.",
        },
        quitar: {
          type: "boolean",
          description: "Sacarlo del grafo en vez de anexarlo.",
        },
      },
      required: ["slug", "ticket"],
    }),
  },
  {
    name: "iniciar_qa",
    annotations: ANEXA,
    title: "Abrir un ciclo de QA",
    description:
      "Abre el ciclo de QA de un ticket que está `in_qa`, con el ambiente y la referencia " +
      "de lo que se va a probar. Los dos son obligatorios y trazables porque el ciclo no " +
      "se puede cerrar sin ellos: «lo probé en mi máquina» no es un ambiente, y una " +
      "prueba sin referencia no dice qué código se probó. Se abre una vez y se cierra una " +
      "vez, en ese orden.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        ambiente: {
          type: "string",
          description: "Dónde se prueba: sistema, versión, datos. Concreto y repetible.",
        },
        referencia: {
          type: "string",
          description:
            "Qué se prueba, con la forma que exige el contrato: `commit:<sha40>`, o " +
            "`worktree:sha256:<sha256>`, o la palabra `worktree` para que la calcule el " +
            "motor sobre los archivos que declaren los puntos. Esa última es la " +
            "referencia del trabajo que todavía no es un commit, y exige dos cosas: que " +
            "algún punto declare `archivos`, y que git los conozca. Con el trabajo ya " +
            "commiteado, el commit es más directo.",
        },
      },
      required: ["id", "ambiente", "referencia"],
    }),
  },
  {
    name: "anotar_retest",
    annotations: ANEXA,
    title: "Anotar el resultado de un retest",
    description:
      "Registra el retest de un punto dentro del ciclo de QA abierto. El punto tiene que " +
      "estar `awaiting_retest`. Un resultado `approved` lo mueve a `verified` y exige la " +
      "confirmación literal de quien lo aprobó; un hallazgo lo devuelve a `in_progress`. " +
      "`pending` no mueve el punto: deja constancia de que se retestó sin veredicto " +
      "todavía, que es distinto de no haberlo probado.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        punto: { type: "string", description: "Identificador del punto, `POINT-001`." },
        resultado: {
          type: "string",
          enum: ["pending", "approved", "changes_requested", "failed"],
          description: "Quién retestó no se declara aparte: va en la confirmación.",
        },
        confirmacion_po: {
          type: "string",
          description:
            "Las palabras literales de quien aprobó el retest. **Obligatoria** si el " +
            "resultado es `approved`, y no la escribas vos: si no la tenés, el retest " +
            "todavía no está aprobado.",
        },
      },
      required: ["id", "punto", "resultado"],
    }),
  },
  {
    name: "cerrar_qa",
    annotations: ANEXA,
    title: "Cerrar el ciclo de QA",
    description:
      "Cierra el ciclo abierto con su resultado. `changes_requested` y `failed` son " +
      "hallazgos, y lo que se encontró va **además** como punto con `anotar_punto`: el " +
      "ciclo registra el veredicto, el punto registra el defecto. `approved` es el " +
      "veredicto de que el ticket quedó bien y no lo emite un agente — exige " +
      "`confirmacion_po` con las palabras literales de quien aprobó. Si no tenés esa " +
      "frase, la aprobación no ocurrió: pedila, no la escribas.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        resultado: {
          type: "string",
          enum: ["approved", "changes_requested", "failed"],
          description: "Veredicto del ciclo.",
        },
        confirmacion_po: {
          type: "string",
          description:
            "Las palabras literales de quien aprobó. **Obligatoria** con `approved`.",
        },
        sin_cubrir: {
          type: "string",
          description:
            "Lo que quedó sin cubrir en este ciclo, un elemento por línea. Exige esto " +
            "**o** `todo_cubierto`, no las dos.",
        },
        todo_cubierto: {
          type: "boolean",
          description: "`true` si no quedó nada sin cubrir. Alternativa a `sin_cubrir`.",
        },
      },
      required: ["id", "resultado"],
    }),
  },
  {
    name: "preparar_cierre",
    annotations: ANEXA,
    title: "Registrar el intento de cierre",
    description:
      "Escribe el intento de cierre: los dos resúmenes, el estado de QA y el impacto de " +
      "release. Es lo que habilita `mover_ticket` a `closed`, y no lo sustituye — el " +
      "motor exige además que el cierre sea coherente con QA. Los resúmenes son para " +
      "quien lea el ticket dentro de un año: dicen qué cambió y qué gana quien lo usa, no " +
      "qué archivos se tocaron. `qa: waived` exime la prueba y por eso exige motivo y " +
      "confirmación literal del PO.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "Identificador del ticket." },
        resumen_tecnico: {
          type: "string",
          description: "Qué se cambió y cómo, en términos de quien mantiene el código.",
        },
        resumen_funcional: {
          type: "string",
          description: "Qué gana quien usa el sistema, en sus términos.",
        },
        qa: {
          type: "string",
          enum: ["approved", "waived"],
          description:
            "`approved` cuando hay ciclo cerrado y confirmado; `waived` para eximir la " +
            "prueba, que es una decisión de la persona y no del agente.",
        },
        impacto_release: {
          type: "string",
          description:
            "Qué pasa con la release: si queda `unreleased` o entra en cuál. Es lo que " +
            "después decide si el ticket se puede reabrir.",
        },
        motivo_exencion: {
          type: "string",
          description: "Por qué se exime la prueba. **Obligatorio** con `qa: waived`.",
        },
        confirmacion_po: {
          type: "string",
          description:
            "Las palabras literales de quien autoriza. **Obligatoria** con `qa: waived`.",
        },
      },
      required: ["id", "resumen_tecnico", "resumen_funcional", "qa", "impacto_release"],
    }),
  },
  {
    name: "anexar_adjunto_a_feature",
    // Repetir el mismo archivo con el mismo nombre no escribe nada, y el manifiesto
    // solo recibe entradas: no reescribe nada que ya existiera.
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    title: "Anexar un archivo de diseño o referencia a una feature",
    description:
      "Copia un archivo local (prototipo exportado, captura, listado de requisitos, documento " +
      "del cliente) a `.valmen/features/<slug>/assets/` y lo anota en el manifiesto con su " +
      "sha256. Es lo que hace que los agentes que implementan los tickets de la feature " +
      "puedan **abrir el original**: un enlace privado no es evidencia y ellos no lo abren. " +
      "No descarga nada: `archivo` es una ruta local; si el diseño solo existe como enlace, " +
      "se exporta primero. `origen` guarda el enlace del que salió, y con eso la spec deja " +
      "de avisar de un enlace sin copia local. Los tickets que `materializar_feature` crea " +
      "después heredan las rutas, y los ya escritos que no empezaron la implementación " +
      "reciben la sección `### Referencias de diseño` al anexar. Un `.dc.html` (fuente del " +
      "lienzo de diseño) se rechaza: hay que exportar la versión autónoma.",
    inputSchema: conRoot({
      properties: {
        slug: { type: "string", description: "El identificador de la feature." },
        archivo: { type: "string", description: "Ruta local del archivo que se copia." },
        descripcion: {
          type: "string",
          description: "Qué es y para qué lo usa quien implementa o valida.",
        },
        nombre: {
          type: "string",
          description: "Nombre dentro de assets/; por defecto el del archivo.",
        },
        origen: { type: "string", description: "El enlace del que salió, si lo hubo." },
      },
      required: ["slug", "archivo", "descripcion"],
    }),
  },
  {
    name: "avanzar_feature",
    annotations: ANEXA,
    title: "Avanzar el estado de una feature o escribir su verify.md",
    description:
      "Con `a` mueve el estado de la feature por el camino más corto —`decomposed` a " +
      "`complete` pasa por `in_progress`— y dice por dónde pasó. `complete` exige `verify.md` " +
      "y todos los tickets del grafo cerrados; `pendientes_del_po: true` acepta los que " +
      "esperan en `awaiting_user_tests` y los deja anotados como pendientes suyos. Con " +
      "`verify: true` escribe `verify.md` desde el registro de tickets (una fila por " +
      "ticket); no pisa uno existente salvo con `rewrite: true`.",
    inputSchema: conRoot({
      properties: {
        slug: { type: "string", description: "El identificador de la feature." },
        a: {
          type: "string",
          description: "El estado destino, como `in_progress` o `complete`.",
        },
        verify: { type: "boolean", description: "Escribir verify.md en vez de avanzar." },
        rewrite: { type: "boolean", description: "Regenerar un verify.md existente." },
        pendientes_del_po: {
          type: "boolean",
          description: "Aceptar tickets en awaiting_user_tests al completar.",
        },
      },
      required: ["slug"],
    }),
  },
  {
    name: "delegar_corrida",
    annotations: ANEXA,
    title: "Registrar la delegación del PO para una corrida",
    description:
      "Registra que el PO delegó una feature completa (`feature`) o una lista de tickets " +
      "(`tickets`) para que se trabajen uno tras otro: el agente decide las compuertas en " +
      "REVIEW con motivo, ejecuta las pruebas de consola o Docker y, si dan lo esperado, " +
      "aprueba el QA y cierra. **Guarda las palabras literales del PO** (`palabras`) y cada " +
      "decisión posterior las cita. Solo la registra quien las recibió del PO: un agente no " +
      "se delega a sí mismo. No cubre despliegue, migraciones en producción, seguridad ni " +
      "force-push, que siguen siendo de una persona.",
    inputSchema: conRoot({
      properties: {
        feature: { type: "string", description: "La feature delegada." },
        tickets: {
          type: "array",
          items: { type: "string" },
          description: "Los tickets delegados, en orden.",
        },
        palabras: {
          type: "string",
          description: "Las palabras del PO, tal como las dijo.",
        },
        actor: { type: "string", description: "Quién es el PO que delega." },
      },
      required: ["palabras"],
    }),
  },
  {
    name: "guion_pruebas_po",
    annotations: SOLO_LEE,
    title: "Guion único de pruebas del PO",
    description:
      "Arma el guion de pruebas del PO: los pasos de los tickets de un sprint de una feature " +
      "(`feature` y `sprint`) o del alcance de una delegación (`delegacion`) que están en " +
      "`awaiting_user_tests`, agrupados por módulo y sin repetir los pasos que varios tickets " +
      "comparten. Solo lee: el resultado del PO se registra con `valmen journey tests-result`, " +
      "no con una herramienta.",
    inputSchema: conRoot({
      properties: {
        feature: { type: "string", description: "El slug de la feature; va con `sprint`." },
        sprint: { type: "string", description: "El id del sprint, por ejemplo S1." },
        delegacion: {
          type: "string",
          description: "El identificador DEL-…; alternativa a feature y sprint.",
        },
      },
    }),
  },
  {
    name: "ver_delegacion",
    annotations: SOLO_LEE,
    title: "Ver dónde va una delegación y qué ticket sigue",
    description:
      "Dice el alcance y las palabras del PO, qué tickets están cerrados, cuáles esperan al " +
      "PO, cuál sigue —en el orden de dependencias del grafo— y cuáles están detenidos y por " +
      "qué (bloqueado, dependencia sin cerrar, gate humano duro). Sin `delegacion` usa la " +
      "más reciente.",
    inputSchema: conRoot({
      properties: {
        delegacion: {
          type: "string",
          description: "El identificador DEL-…; por defecto, la última.",
        },
        solo_siguiente: {
          type: "boolean",
          description: "Devolver únicamente el ticket que sigue.",
        },
      },
    }),
  },
  {
    name: "avanzar_ticket_delegado",
    annotations: GASTA,
    title: "Llevar un ticket delegado del análisis a in_progress",
    description:
      "Con el análisis y el plan **ya escritos en el ticket**, valida, corre las compuertas " +
      "`analysis` y `plan`, decide una REVIEW por delegación con `motivo` —que viaja al " +
      "recibo junto a las palabras del PO— o, sin `motivo`, cuando la regla de aprobación de un " +
      "REVIEW dice que lo aprueba el agente (la deja escrita en `### Aprobaciones del agente` para " +
      "ratificar); si la regla frena, se detiene citando sus motivos. Avanza hasta `in_progress`, atribuyendo la " +
      "aprobación del plan a la delegación. **Nunca aprueba un BLOCK**, y se detiene ante un " +
      "ticket con impacto de sincronización, migración, contenedores, riesgo crítico o " +
      "seguridad. Declará el evaluador (`cascade` cuando el artefacto tiene sustancia): el " +
      "recibo lo guarda. Fuera del alcance de la delegación se niega.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "El identificador del ticket." },
        delegacion: { type: "string", description: "El DEL-…; por defecto, la última." },
        motivo: {
          type: "string",
          description:
            "Por qué una REVIEW no debe bloquear; sin él, aplica la regla de aprobación de REVIEW.",
        },
        evaluator: { type: "string", description: `Uno de: ${EVALUATOR_IDS.join(", ")}.` },
      },
      required: ["id"],
    }),
  },
  {
    name: "cerrar_ticket_delegado",
    annotations: ANEXA,
    title: "Cerrar un ticket delegado tras sus pruebas",
    description:
      "Cuando las pruebas del ticket ya se ejecutaron y dieron lo esperado (`pruebas_ok: true`) " +
      "y la implementación está commiteada, corre la verificación mecánica, anota el punto " +
      "**con sus archivos**, arranca el QA con el **HEAD vigente**, aprueba, declara el consumo " +
      "`manual:` y cierra. Un ticket `visual` o con criterios `verify: manual` sin marcar " +
      "queda en `awaiting_user_tests` y se sigue con el siguiente. Un ticket que ya espera al " +
      "PO se cierra solo con `confirmacion_po`, sus palabras literales.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "El identificador del ticket." },
        delegacion: { type: "string", description: "El DEL-…; por defecto, la última." },
        archivos: {
          type: "array",
          items: { type: "string" },
          description: "Archivos de la implementación.",
        },
        ambiente: { type: "string", description: "Dónde se probó." },
        pruebas: { type: "string", description: "Qué se ejecutó y qué dio, en una línea." },
        pruebas_ok: {
          type: "boolean",
          description: "Las pruebas dieron el resultado esperado.",
        },
        resumen_tecnico: { type: "string" },
        resumen_funcional: { type: "string" },
        impacto_release: { type: "string" },
        visual: {
          type: "boolean",
          description: "Es una revisión visual: queda esperando al PO.",
        },
        confirmacion_po: {
          type: "string",
          description: "Las palabras literales del PO al confirmar.",
        },
      },
      required: [
        "id",
        "ambiente",
        "pruebas",
        "resumen_tecnico",
        "resumen_funcional",
        "impacto_release",
      ],
    }),
  },
  {
    name: "revision_previa",
    annotations: SOLO_LEE,
    title: "Revisar un ticket antes de pedir su compuerta",
    description:
      "La misma revisión que el motor corre **sin modelo** antes de llamar al evaluador de la " +
      "compuerta `analysis` o `plan`, para que se pueda correr a mano y sin gastar una llamada. " +
      "Dice qué falta: marcadores de plantilla vacíos, `Rollback:` vacío, archivos que el " +
      "diagnóstico cita y no existen (solo en un repositorio git), criterios sin anotación " +
      "`test:` o `verify:`, más criterios que el tope y pasos del plan sin ruta, símbolo ni " +
      "comando. Si algo falta, la compuerta no llamaría al evaluador. No escribe nada.",
    inputSchema: conRoot({
      properties: {
        gate: {
          type: "string",
          enum: ["analysis", "plan"],
          description: "La compuerta que se va a pedir.",
        },
        id: { type: "string", description: "Identificador del ticket." },
      },
      required: ["gate", "id"],
    }),
  },
  {
    name: "ver_perfiles",
    annotations: SOLO_LEE,
    title: "Ver los perfiles de modelos",
    description:
      "Solo lee. Sin `id` lista los perfiles de modelos (incorporados y del proyecto) con su " +
      "origen y la elección vigente, y el modelo efectivo de cada fase con su origen; con `id` " +
      "muestra ese perfil rol por rol con proveedor, modelo y esfuerzo; `cliente` resuelve las " +
      "fases para ese ejecutor. No elige ni cambia nada: elegir un perfil lo hace una persona " +
      "con `valmen perfiles elegir <id> [--cliente <ejecutor>]`.",
    inputSchema: conRoot({
      properties: {
        id: { type: "string", description: "El perfil a mostrar. Sin él, la lista." },
        cliente: {
          type: "string",
          enum: [...EJECUTORES_CON_PERFIL],
          description: "El ejecutor para el que se resuelven las fases.",
        },
        tipo: {
          type: "string",
          enum: [...TICKET_TYPES],
          description:
            "El tipo de ticket: aplica la excepción `por-tipo:` del routing de ese tipo a las fases.",
        },
      },
    }),
  },
  {
    name: "precision_compuertas",
    annotations: SOLO_LEE,
    title: "Medir la precisión de las compuertas",
    description:
      "Lee los recibos del registro y dice, por compuerta y por evaluador: cuántas corridas " +
      "aprobaron, fueron a revisión o bloquearon; la **tasa de banda**; qué parte de las " +
      "revisiones que una persona decidió se aprobó sin cambios; y los bloqueos por tipo de " +
      "ticket. No llama a ningún modelo ni cuesta nada. `desde` y `hasta` (YYYY-MM-DD) acotan " +
      "el período.",
    inputSchema: conRoot({
      properties: {
        desde: { type: "string", description: "Fecha YYYY-MM-DD desde la que se cuenta." },
        hasta: { type: "string", description: "Fecha YYYY-MM-DD hasta la que se cuenta." },
      },
    }),
  },
];

/**
 * El catálogo de herramientas.
 *
 * Todo `outputSchema` declara `siguiente_paso` (R-RESP-006): lo agrega `callTool` a
 * todo dato estructurado, y un esquema con `additionalProperties: false` que no lo
 * declarara rechazaría la respuesta de su propia herramienta.
 */
export const TOOLS: readonly ToolDefinition[] = DEFINICIONES.map((definicion) => {
  const esquema = definicion.outputSchema;
  if (esquema === undefined) return definicion;
  const propiedades = (esquema["properties"] ?? {}) as Record<string, unknown>;
  return {
    ...definicion,
    outputSchema: {
      ...esquema,
      properties: {
        ...propiedades,
        siguiente_paso: {
          type: "string",
          description:
            "Qué hacer a continuación; un cliente que solo lee este dato lo tiene aquí.",
        },
      },
    },
  };
});

/**
 * El `CommandResult` del motor, traducido a resultado de herramienta.
 *
 * Un código distinto de cero **no siempre es un fallo**, y confundirlos costó un
 * fallo real en producción: el gate de análisis devolvía `3` con el informe
 * completo en `stdout` y el `stderr` vacío —el 3 significa «bloquea», no «se
 * rompió»—, y esta función devolvía el `stderr` vacío como resultado. El agente
 * recibía un error sin texto y se quedaba sin el informe, sin el veredicto y sin
 * poder explicarle nada a quien preguntaba.
 *
 * La regla ahora es la del motor: **si hay algo que leer, se devuelve**. Un
 * `stderr` con contenido es un fallo de verdad —dice qué salió mal y con qué
 * código—; un `stderr` vacío con salida en `stdout` es un resultado que además
 * trae una señal en el código de salida, y esa señal se conserva por escrito para
 * que un agente que ramifique por ella la vea.
 */
function delMotor(resultado: {
  stdout: string;
  stderr: string;
  exitCode: number;
}): ToolResult {
  if (resultado.stderr.trim() !== "") return mal(resultado.stderr);

  const texto = resultado.stdout.trim();
  if (texto === "") {
    return mal(
      `La operación terminó con el código ${resultado.exitCode} y sin ningún mensaje. ` +
        "Es un fallo del harness: no hay nada que el agente pueda corregir por su cuenta.",
    );
  }

  if (resultado.exitCode === 0) return bien(texto);

  return bien(
    `${texto}\n\n[código de salida ${resultado.exitCode}: la operación no aprobó. ` +
      "El informe de arriba es el resultado, no un fallo del harness.]",
  );
}

/** El `CommandResult` del CLI, traducido a resultado de herramienta. */
function delCli(resultado: {
  stdout: string;
  stderr: string;
  exitCode: number;
}): ToolResult {
  return delMotor(resultado);
}

/** Un argumento de texto, o `undefined` si no vino. Sin obligatoriedad. */
function opcional(args: Record<string, unknown>, nombre: string): string | undefined {
  const valor = args[nombre];
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : undefined;
}

/**
 * Los filtros de la lista, armados desde los argumentos.
 *
 * Los tres enumerados se validan aquí además de declararse en el esquema, y no
 * es redundante: un cliente que no valide el esquema —o un agente que escriba el
 * argumento a mano— produciría un filtro que no filtra. `estado: "cerrado"`
 * devuelve cero tickets y se lee como «no hay nada», que es la conclusión
 * contraria a la verdad. Un valor que no existe se contesta con los que sí.
 */
function filtrosDe(args: Record<string, unknown>): TicketFilters {
  const estado = opcional(args, "estado");
  const tipo = opcional(args, "tipo");
  const modulo = opcional(args, "modulo");
  const consulta = opcional(args, "texto");
  const desde = opcional(args, "desde");
  const hasta = opcional(args, "hasta");
  const fecha = opcional(args, "fecha");
  const orden = opcional(args, "orden");
  const sentido = opcional(args, "sentido");
  const limite = args["limite"];

  if (estado !== undefined && !(WORKFLOW_STATES as readonly string[]).includes(estado)) {
    throw new Error(
      `\`estado\` no admite "${estado}". Los estados son: ${WORKFLOW_STATES.join(", ")}.`,
    );
  }
  if (tipo !== undefined && !(TICKET_TYPES as readonly string[]).includes(tipo)) {
    throw new Error(
      `\`tipo\` no admite "${tipo}". Los tipos son: ${TICKET_TYPES.join(", ")}.`,
    );
  }
  if (
    fecha !== undefined &&
    !(["updated", "created", "closedOn"] as readonly string[]).includes(fecha)
  ) {
    throw new Error(
      `\`fecha\` no admite "${fecha}". Los valores son: updated, created, closedOn.`,
    );
  }
  if (orden !== undefined && !(CAMPOS_ORDENABLES as readonly string[]).includes(orden)) {
    throw new Error(
      `\`orden\` no admite "${orden}". Las columnas son: ${CAMPOS_ORDENABLES.join(", ")}.`,
    );
  }

  return {
    // El defecto es «activos», que es lo que esta herramienta devolvía antes de
    // tener filtros. Cambiarlo habría hecho que la misma llamada contestara otra
    // cosa, y eso rompe a quien ya la usaba.
    ...(args["incluir_cerrados"] === true ? {} : { onlyOpen: true }),
    ...(estado === undefined ? {} : { workflowStatus: estado }),
    ...(tipo === undefined ? {} : { type: tipo }),
    ...(modulo === undefined ? {} : { module: modulo }),
    ...(consulta === undefined ? {} : { query: consulta }),
    ...(args["solo_criticos"] === true ? { onlyCritical: true } : {}),
    ...(args["solo_con_puntos"] === true ? { onlyWithOpenPoints: true } : {}),
    ...(desde === undefined ? {} : { desde }),
    ...(hasta === undefined ? {} : { hasta }),
    ...(fecha === undefined
      ? {}
      : { dateField: fecha as NonNullable<TicketFilters["dateField"]> }),
    ...(orden === undefined
      ? {}
      : { sortBy: orden as NonNullable<TicketFilters["sortBy"]> }),
    ...(sentido === "asc" || sentido === "desc" ? { sortDir: sentido } : {}),
    ...(typeof limite === "number" ? { limit: limite } : {}),
  };
}

/** En palabras, qué se filtró. Se imprime para que la lista explique su propio tamaño. */
function describirFiltros(args: Record<string, unknown>): string {
  const partes: string[] = [];
  const campos: readonly (readonly [string, string])[] = [
    ["estado", "estado"],
    ["tipo", "tipo"],
    ["modulo", "módulo"],
    ["texto", "texto"],
  ];
  for (const [nombre, etiqueta] of campos) {
    const valor = opcional(args, nombre);
    if (valor !== undefined) partes.push(`${etiqueta}=${valor}`);
  }
  if (args["incluir_cerrados"] === true) partes.push("incluye cerrados");
  if (args["solo_criticos"] === true) partes.push("solo con impacto crítico");
  if (args["solo_con_puntos"] === true) partes.push("solo con puntos abiertos");
  const desde = opcional(args, "desde");
  const hasta = opcional(args, "hasta");
  if (desde !== undefined || hasta !== undefined) {
    const campo = opcional(args, "fecha") ?? "updated";
    partes.push(`${campo} entre ${desde ?? "el principio"} y ${hasta ?? "hoy"}`);
  }
  return partes.join(", ");
}

/**
 * La lista en texto, en el formato que esta herramienta ya devolvía.
 *
 * Las cuatro columnas —`id | estado | módulo | título`— no cambiaron: un agente
 * que ya las leía no debería tener que aprender otro formato para seguir
 * leyendo lo mismo. Lo que se añade es el encabezado, que es lo que faltaba: sin
 * él, una lista de tres y una de sesenta se ven iguales, y un filtro que no
 * encontró nada es indistinguible de un registro vacío.
 *
 * Detrás del título van solo las señales que cambian la decisión de por dónde
 * empezar: puntos abiertos, impacto crítico y un ticket que no valida. Esconderlas
 * obligaría a una segunda llamada para saber lo que ya se sabía al listar.
 */
function renderLista(
  visibles: readonly TicketRow[],
  enElRegistro: number,
  args: Record<string, unknown>,
): string {
  const filtros = describirFiltros(args);
  const encabezado =
    filtros === ""
      ? `${visibles.length} de ${enElRegistro} ticket(s).`
      : `${visibles.length} de ${enElRegistro} ticket(s) — ${filtros}.`;

  if (visibles.length === 0) {
    return filtros === ""
      ? `${encabezado}\nNo hay tickets activos.`
      : `${encabezado}\nNingún ticket cumple el filtro.`;
  }

  const lineas = visibles.map((fila) => {
    let linea = `${fila.id} | ${fila.workflowStatus} | ${fila.module} | ${fila.title}`;
    if (fila.openPoints > 0) linea += ` | ${fila.openPoints} punto(s) abierto(s)`;
    if (fila.criticalImpacts.length > 0) {
      linea += ` | impacto crítico: ${fila.criticalImpacts.join(", ")}`;
    }
    if (fila.invalid !== null) linea += ` | INVÁLIDO: ${fila.invalid}`;
    return linea;
  });

  return [encabezado, ...lineas].join("\n");
}

/**
 * Corre una compuerta con el routing del proyecto.
 *
 * Es el cuerpo de `evaluar_compuerta`, extraído para que las herramientas de la
 * delegación evalúen **por el mismo camino**: una compuerta evaluada con otro modelo
 * según quién la pida no sería la misma compuerta.
 */
function correrCompuerta(
  contexto: ToolContext,
  gateId: string,
  id: string,
  evaluator: Parameters<typeof runGate>[1]["evaluator"],
  forceReason?: string,
): ReturnType<typeof runGate> {
  const paths = contexto.paths;
  // El routing del proyecto decide el modelo del rol `gate-evaluator`. Es
  // la misma resolución que hace Mission Control, porque una compuerta
  // evaluada con otro modelo según quién la pida no sería la misma
  // compuerta.
  // El presupuesto del ticket decide el preset con el que se evalúa (R-S1-003),
  // y la nota del corte queda en el recibo: es la misma decisión que toman el
  // CLI y la pantalla.
  const presupuesto = budgetRouting(paths, id);
  const preset = presupuesto.preset === null ? {} : { preset: presupuesto.preset };
  const routing = gateRoutingFor(paths.root, preset);
  const apiKey = apiKeyDe(contexto, routing.evaluatorProvider);
  // La cascada suma los roles de ejecución: su cadena se resuelve donde se
  // lee el routing, igual que en el CLI y en la pantalla.
  const cascade =
    evaluator === "cascade" ? cascadeRoutingFor(paths.root, preset) : undefined;
  const credentialResolver =
    cascade === undefined && GATES[gateId]?.diffReview !== true
      ? undefined
      : credentialForCascade(contexto);

  return runGate(paths, {
    gateId,
    ticketId: id,
    ...(apiKey === null ? {} : { apiKey }),
    ...(credentialResolver === undefined
      ? {}
      : { credentialForProvider: credentialResolver }),
    ...(evaluator === undefined ? {} : { evaluator }),
    ...(contexto.jev === undefined ? {} : { jev: contexto.jev }),
    ...(contexto.judge === undefined ? {} : { judge: contexto.judge }),
    ...(contexto.now === undefined ? {} : { now: contexto.now }),
    ...(routing.evaluatorModel === "" ? {} : { model: routing.evaluatorModel }),
    ...(routing.evaluatorProvider === "" ? {} : { provider: routing.evaluatorProvider }),
    ...(routing.probabilistic ? {} : { semantic: "llm-judge" as const }),
    ...(routing.evaluatorEffort === "auto" ? {} : { effort: routing.evaluatorEffort }),
    ...(routing.judgeModel === "" ? {} : { judgeModel: routing.judgeModel }),
    ...(cascade === undefined ? {} : { cascade }),
    ...(presupuesto.note === null ? {} : { notes: [presupuesto.note] }),
    ...(forceReason === undefined || forceReason.trim() === "" ? {} : { forceReason }),
  });
}

/** Lo máximo que se cuenta de proposiciones en banda en el resumen de una compuerta. */
const MAX_EN_BANDA = 5;
const MAX_MOTIVO = 240;

/** El siguiente paso tras una compuerta, según el veredicto. */
function siguientePasoDeCompuerta(resultado: string): string {
  if (resultado === "approve") {
    return "mover_ticket al estado siguiente; si es `approved`, falta la aprobación explícita de una persona en `## Plan`.";
  }
  if (resultado === "review") {
    return "La decisión es de una persona: llévale `motivo` y `en_banda`; no hay herramienta que la sustituya.";
  }
  if (resultado === "block") {
    return "Corrige lo que dice `motivo`, valida el ticket y vuelve a evaluar; el recibo completo está en `ver_recibo`.";
  }
  return "Revisa el informe de texto; el recibo no se pudo leer.";
}

/**
 * El resumen de un recibo para el dato estructurado de `evaluar_compuerta` (R-RESP-006).
 *
 * Acotado a propósito: el motivo se corta y las proposiciones en banda se limitan,
 * porque el límite de un kilobyte es lo que hace que el dato valga en clientes que
 * lo pasan entero al modelo.
 */
function resumenDeRecibo(recibo: {
  readonly id: string;
  readonly outcome: string;
  readonly reason: string;
  readonly propositions: readonly {
    readonly id: string;
    readonly value: number;
    readonly inBand: boolean;
  }[];
}): Record<string, unknown> {
  const motivo = recibo.reason.replace(/\s+/g, " ").trim();
  return {
    resultado: recibo.outcome,
    motivo: motivo.length > MAX_MOTIVO ? `${motivo.slice(0, MAX_MOTIVO - 1)}…` : motivo,
    en_banda: recibo.propositions
      .filter((proposicion) => proposicion.inBand)
      .slice(0, MAX_EN_BANDA)
      .map((proposicion) => ({
        id: proposicion.id,
        valor: Number(proposicion.value.toFixed(2)),
      })),
    siguiente_paso: siguientePasoDeCompuerta(recibo.outcome),
    recibo_id: recibo.id,
  };
}

/** El siguiente paso de las herramientas cuyo dato no lo decide el resultado. */
const SIGUIENTE_PASO: Readonly<Record<string, string>> = {
  crear_ticket:
    "Abre la ruta del ticket y escribe `## Descripción funcional` y `## Diagnóstico`.",
  ver_ticket: "Lee las secciones que faltan y continúa con `reanudar_ticket`.",
  listar_tickets: "Elige un ticket y llama a `reanudar_ticket` con su id.",
  reanudar_ticket: "Haz el paso que devuelve y vuelve a llamar a `reanudar_ticket`.",
  mover_ticket: "Llama a `reanudar_ticket` para el paso del estado nuevo.",
  cascada_verificada:
    "Usa el resultado de la cascada y, si cierra una transición, evalúa la compuerta.",
  simular_compuerta:
    "Si la simulación sale bien, evalúa la compuerta con `evaluar_compuerta`.",
  revision_previa:
    "Corrige los hallazgos y evalúa la compuerta; sin hallazgos, evalúala tal cual.",
  precision_compuertas:
    "Si hace falta ajustar un umbral, propónlo con `valmen thresholds`; lo decide una persona.",
  iniciar_qa: "Registra el retest con `anotar_retest` y cierra con `cerrar_qa`.",
  anotar_retest: "Cierra el ciclo con `cerrar_qa`.",
  cerrar_qa: "Prepara el cierre con `preparar_cierre`.",
  preparar_cierre:
    "Registra el consumo con `registrar_consumo_ia` y pasa el ticket a cerrado.",
  registrar_consumo_ia: "Mueve el ticket a `closed` con `mover_ticket`.",
  materializar_feature: "Recorre los tickets de la feature con `reanudar_ticket`.",
  avanzar_feature: "Llama a `ver_features` para el siguiente tramo.",
  delegar_corrida: "Avanza con `avanzar_ticket_delegado` sobre el siguiente ticket.",
};

const SIGUIENTE_PASO_GENERICO =
  "Sin acción pendiente derivada de esta respuesta; continúa con `reanudar_ticket` para el paso del ticket.";

/**
 * Ejecuta una herramienta por nombre y garantiza el `siguiente_paso` en su dato.
 *
 * Hay clientes que solo le pasan al modelo el dato estructurado, así que lo que solo
 * dice el texto no existe para ellos (R-RESP-006). El punto común es este, no cada
 * herramienta: una nueva sin entrada en la tabla recibe el paso genérico en vez de
 * quedarse sin ninguno.
 */
export async function callTool(
  contexto: ToolContext,
  nombre: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const resultado = await ejecutarHerramienta(contexto, nombre, args);
  if (
    resultado.data === undefined ||
    typeof resultado.data["siguiente_paso"] === "string"
  ) {
    return resultado;
  }
  return {
    ...resultado,
    data: {
      ...resultado.data,
      siguiente_paso: SIGUIENTE_PASO[nombre] ?? SIGUIENTE_PASO_GENERICO,
    },
  };
}

async function ejecutarHerramienta(
  contexto: ToolContext,
  nombre: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const { paths } = contexto;

  try {
    switch (nombre) {
      case "registrar_actividad_ejecucion": {
        const projectId = texto(args, "proyecto") as string;
        const project = resolveAuthorizedProject({
          projectId,
          ...(contexto.home === undefined ? {} : { home: contexto.home }),
        });
        const state = texto(args, "estado") as string;
        if (!EXECUTION_ACTIVITY_STATES.includes(state as ExecutionActivityState))
          throw new Error(
            `estado debe ser uno de: ${EXECUTION_ACTIVITY_STATES.join(", ")}.`,
          );
        const event = createExecutionContract(project).recordActivity({
          eventId: texto(args, "evento") as string,
          identity: createExecutionIdentity({
            projectId,
            ticketId: texto(args, "ticket") as string,
            executionId: texto(args, "ejecucion") as string,
          }),
          attemptId: texto(args, "intento") as string,
          state: state as ExecutionActivityState,
          source: texto(args, "fuente") as string,
          occurredAt: texto(args, "ocurrido_en") as string,
        });
        return bien(
          event.appended
            ? `Actividad registrada: ${state}.`
            : `Actividad ya registrada: ${state}.`,
          { cursor: event.event.cursor },
        );
      }
      case "ver_actividad_ejecucion": {
        const projectId = texto(args, "proyecto") as string;
        const project = resolveAuthorizedProject({
          projectId,
          ...(contexto.home === undefined ? {} : { home: contexto.home }),
        });
        const activity = createExecutionContract(project).readActivity(
          createExecutionIdentity({
            projectId,
            ticketId: texto(args, "ticket") as string,
            executionId: texto(args, "ejecucion") as string,
          }),
          texto(args, "intento", false),
        );
        return bien(
          activity.length === 0
            ? "No hay actividad registrada."
            : activity
                .map((item) => `${item.cursor}\t${item.state}\t${item.attemptId}`)
                .join("\n"),
          { actividad: [...activity] },
        );
      }
      case "ver_jornadas": {
        const projectId = texto(args, "proyecto") as string;
        const project = resolveAuthorizedProject({
          projectId,
          ...(contexto.home === undefined ? {} : { home: contexto.home }),
        });
        const roadmap = readJourneyRoadmap(project);
        return bien(
          roadmap.journeys.length === 0
            ? "No hay jornadas registradas."
            : `Jornadas: ${roadmap.journeys.length}.`,
          { jornadas: roadmap },
        );
      }
      case "ver_autorizaciones_qa": {
        const todas = leerAutorizaciones(paths.root, contexto.now?.() ?? new Date());
        return bien(
          todas.length === 0
            ? "No hay autorizaciones de QA por agente."
            : todas
                .map(
                  (a) =>
                    `${a.id} · ${a.estado} · ${a.types.join(",")} · ${a.modules.join(",")} · ${a.actor}: «${a.quote}»`,
                )
                .join("\n"),
        );
      }
      case "ver_autorizaciones_aprobacion": {
        const todas = leerAutorizacionesDeAprobacion(
          paths.root,
          contexto.now?.() ?? new Date(),
        );
        return bien(
          todas.length === 0
            ? "No hay autorizaciones de aprobación automática."
            : todas
                .map(
                  (a) =>
                    `${a.id} · ${a.estado} · ${a.types.join(",")} · ${a.modules.join(",")} · modo ${a.mode} · ${a.actor}: «${a.quote}»` +
                    (a.estado === "vigente"
                      ? `\n    revertir: ${comandoDeRevocacionDeAprobacion(a.id)}`
                      : ""),
                )
                .join("\n"),
        );
      }
      case "armar_jornada": {
        const projectId = texto(args, "proyecto") as string;
        const project = resolveAuthorizedProject({
          projectId,
          ...(contexto.home === undefined ? {} : { home: contexto.home }),
        });
        const destino = texto(args, "destino", false);
        const lista = Array.isArray(args["tickets"])
          ? (args["tickets"] as unknown[]).map(String)
          : undefined;
        const jornada = armarJornada({
          project,
          ...(texto(args, "feature", false) === undefined
            ? {}
            : { feature: texto(args, "feature", false) as string }),
          ...(lista === undefined ? {} : { tickets: lista }),
          ...(typeof args["maximo"] === "number" ? { maximo: args["maximo"] } : {}),
          ...(contexto.now === undefined ? {} : { ahora: contexto.now }),
          ...(destino === undefined
            ? {}
            : {
                notificar: (cuerpo: string) => {
                  const entrega = hermesSendChannel({ target: destino }).notify({
                    subject: "Plan del día",
                    body: cuerpo,
                    key: `journey-plan:${cuerpo.split(":")[0] ?? ""}`,
                  });
                  return { delivered: entrega.delivered, detail: entrega.detail };
                },
              }),
        });
        return bien(
          `${jornada.plan}\n` +
            (jornada.omitidos.length === 0
              ? ""
              : `Omitidos: ${jornada.omitidos.join("; ")}.\n`) +
            (jornada.aviso === null
              ? "Sin destino: no se envió ningún aviso."
              : jornada.aviso.delivered
                ? `Aviso enviado. ${jornada.aviso.detail}`
                : `La jornada quedó escrita, pero el aviso falló: ${jornada.aviso.detail}`),
          {
            jornada: jornada.journeyId,
            revisada: jornada.revisada,
            tickets: jornada.tickets.map((t) => ({ ...t })),
            aviso: jornada.aviso === null ? null : { ...jornada.aviso },
            heredados:
              jornada.heredados === null
                ? null
                : {
                    desde: jornada.heredados.desde,
                    tickets: [...jornada.heredados.tickets],
                  },
            siguiente_paso:
              "La jornada está escrita: lista la ola con `valmen journey next --wave` (la sesión orquestadora la reparte) o revisa la hoja de ruta con `ver_jornadas`.",
          },
        );
      }
      case "crear_ticket": {
        const alta = createTicket({
          paths,
          id: texto(args, "id") as string,
          title: texto(args, "title") as string,
          type: texto(args, "type") as string,
          module: texto(args, "module") as string,
          request: texto(args, "request") as string,
          owner: ownerParaCrear(paths.root, texto(args, "module") as string),
        });
        // La ruta se devuelve explícita y no solo la línea de alta: el paso que
        // sigue es escribir en ese archivo, y el agente no debería tener que
        // deducir dónde quedó.
        const destino = findTicket(paths, texto(args, "id") as string);
        return bien(
          `${alta}\narchivo: ${destino?.absolutePath ?? "(no se pudo localizar)"}\n\n` +
            "Siguiente paso, en este orden:\n" +
            "  1. Escribe el diagnóstico en `## Diagnóstico` **y los criterios de " +
            "aceptación con texto** en `## Criterios de aceptación`. La plantilla deja " +
            "la casilla vacía y sin criterios la compuerta no evalúa nada: los rechaza " +
            "el check mecánico, que es determinista y no cuesta.\n" +
            "  2. `validar_ticket`.\n" +
            "  3. `mover_ticket` a `analyzed`. La compuerta solo aplica en ese estado.\n" +
            "  4. `evaluar_compuerta` con `analysis`.",
        );
      }

      case "ver_ticket": {
        const id = texto(args, "id") as string;
        const seccion = texto(args, "seccion", false);
        const informe = delCli(
          showTicket(paths, id, seccion === undefined ? {} : { section: seccion }),
        );
        // Si el resumen falló, la herramienta es un error y el protocolo no pide
        // contenido estructurado. Devolver `data` igualmente obligaría a inventar
        // una forma para un ticket que no se pudo leer.
        if (informe.isError) return informe;

        const ubicado = findTicket(paths, id);
        if (ubicado === undefined) {
          return mal(
            `El ticket ${id} no está en el registro, aunque el resumen se pudo ` +
              "construir. Es una incoherencia del registro: revísalo antes de seguir.",
          );
        }

        // El mismo parser que usa el motor. Los valores van tal cual están en
        // disco: aquí no se normaliza ni se reinterpreta nada.
        const parseado = parseTicket(ubicado.text);
        return bien(informe.text, {
          id,
          ruta: ubicado.absolutePath,
          campos: { ...parseado.fields },
        });
      }

      case "listar_tickets": {
        // Un registro que todavía no existe no es un error: es un proyecto
        // recién adoptado, que es el caso normal la primera vez. El comando del
        // CLI sí falla ahí, y con razón —quien lo escribe a mano espera que le
        // digan que la ruta está mal—, pero a un agente eso le llega como un
        // fallo opaco y lo más probable es que concluya que el harness está
        // roto. Se distingue el caso y se contesta la verdad: no hay nada.
        if (!existsSync(ticketsPath(paths))) {
          return bien("No hay tickets: el registro todavía no existe.", {
            total: 0,
            enElRegistro: 0,
            resumen: summarize([]),
            tickets: [],
          });
        }

        // Se lee el registro entero y se filtra en memoria. El registro de un
        // proyecto son decenas de archivos, y el filtro sobre las filas ya
        // parseadas es el mismo que usa la pantalla: una segunda forma de
        // contar los tickets sería una segunda respuesta a la misma pregunta.
        const filas = listTickets(paths);
        const visibles = filterTickets(filas, filtrosDe(args));

        return bien(renderLista(visibles, filas.length, args), {
          total: visibles.length,
          enElRegistro: filas.length,
          resumen: { ...summarize(visibles) },
          tickets: visibles.map((fila) => ({ ...fila })),
        });
      }

      case "anotar_punto": {
        const crudos = args["archivos"];
        const salida = addPoint({
          paths,
          ticketId: texto(args, "id") as string,
          title: texto(args, "title") as string,
          severity: texto(args, "severity") as string,
          actual: texto(args, "actual") as string,
          expected: texto(args, "expected") as string,
          affectedFiles: Array.isArray(crudos)
            ? crudos.filter((ruta): ruta is string => typeof ruta === "string")
            : [],
          now: contexto.now,
        });
        return bien(
          `${salida}\nEl punto queda abierto y no se cierra con la corrección, sino con ` +
            "el retest. Anota lo que hagas con `anotar_evidencia`, pasando `punto`.",
        );
      }

      case "anotar_evidencia": {
        const salida = addEvidence({
          paths,
          ticketId: texto(args, "id") as string,
          kind: texto(args, "kind") as string,
          description: texto(args, "description") as string,
          reference: texto(args, "reference", false),
          pointId: texto(args, "punto", false),
          now: contexto.now,
        });
        return bien(salida);
      }

      case "mover_punto": {
        const movimiento = transition({
          paths,
          ticketId: texto(args, "id") as string,
          entity: "point",
          to: texto(args, "to") as string,
          pointId: texto(args, "punto") as string,
          reason: texto(args, "motivo", false),
        });
        return bien(movimiento.details);
      }

      case "ver_features": {
        const slug = texto(args, "slug", false);
        return delCli(
          slug === undefined ? featureList(paths.root) : featureShow(paths.root, slug),
        );
      }

      case "descomponer_feature": {
        // El modelo del rol `architect` es el que escribe, y la clave se resuelve
        // acá porque este proceso es el único que sabe con qué archivo de
        // credenciales se lo lanzó.
        const routing = architectRoutingFor(paths.root);
        const apiKey = apiKeyDe(contexto, routing.provider);
        return delCli(
          await featureDecompose(
            paths.root,
            texto(args, "slug") as string,
            args["dry_run"] === true ? { "dry-run": true } : {},
            apiKey === null ? undefined : apiKey,
          ),
        );
      }

      case "ver_procesos": {
        const proceso = texto(args, "proceso", false);
        return delCli(
          proceso === undefined
            ? listProcesses(paths.root)
            : showProcess(paths.root, proceso),
        );
      }

      case "estado_proceso": {
        const corrida = texto(args, "corrida", false);
        return delCli(
          corrida === undefined
            ? listProcessRuns(paths.root)
            : showProcessRun(paths.root, corrida),
        );
      }

      case "ejecutar_proceso": {
        // Los parámetros se pasan por `--set` y no como banderas sueltas: una
        // bandera del CLI que se llame como un parámetro del proceso se pisaría
        // con ella, y el proceso correría con otro valor sin decirlo.
        const crudos = args["parametros"];
        const partes =
          crudos !== null && typeof crudos === "object" && !Array.isArray(crudos)
            ? Object.entries(crudos as Record<string, unknown>).map(
                ([nombre, valor]) => `${nombre}=${String(valor)}`,
              )
            : [];
        // El avance de los pasos se recoge en vez de dejarlo salir: en el CLI va a
        // stdout, y acá stdout **es** el protocolo. Un renglón suelto entre dos
        // mensajes JSON-RPC rompe la sesión del agente, y el síntoma —«el servidor
        // MCP dejó de responder»— no dice nada de la causa.
        const pasos: string[] = [];
        const informe = delCli(
          runProcessCommand(
            paths.root,
            texto(args, "proceso") as string,
            partes.length === 0 ? {} : { set: partes.join(";") },
            (linea) => pasos.push(linea.trimEnd()),
          ),
        );
        return {
          ...informe,
          text: [pasos.join("\n"), informe.text]
            .filter((parte) => parte.trim() !== "")
            .join("\n"),
        };
      }

      case "reporte_cierres": {
        const tipo = texto(args, "tipo", false);
        const desde = texto(args, "desde", false);
        const hasta = texto(args, "hasta", false);
        const busqueda = texto(args, "texto", false);
        return delCli(
          reportClosed(
            paths,
            {
              ...(tipo === undefined ? {} : { type: tipo }),
              ...(desde === undefined ? {} : { desde }),
              ...(hasta === undefined ? {} : { hasta }),
              ...(busqueda === undefined ? {} : { q: busqueda }),
            },
            contexto.now?.() ?? new Date(),
          ),
        );
      }

      case "calibrar_compuerta": {
        const gateId = texto(args, "gate") as string;
        // Proponer umbrales desde las decisiones humanas no simula ni gasta: lee los recibos.
        if (args["umbrales"] === true) {
          return bien(
            renderProposal(
              proposeThresholds(
                readCurrentReceipts(paths),
                gateId,
                texto(args, "evaluator", false),
              ),
            ),
          );
        }
        const limite = args["limite"];
        // Medir y contrastar son dos pasos del mismo acto: la simulación produce
        // el informe y la calibración lo lee contra lo que decidieron las
        // personas. Separarlos en dos herramientas dejaría el número a medias.
        const simulacion = await simulateGate(paths, {
          // El gate **sin expandir**: `simulateGate` lo expande por ticket, con
          // los criterios y los impactos de cada uno. Expandirlo aquí con listas
          // vacías daría el mismo objeto y sugeriría lo contrario. La interfaz
          // tampoco se calcula acá: `SIN_INTERFAZ` declara que este sitio no la
          // mide, porque el gate viaja sin expandir a propósito.
          gate: gateFor(gateById(gateId), {
            criteria: [],
            impacts: [],
            interfaz: SIN_INTERFAZ,
          }),
          ...(typeof limite === "number" ? { limit: limite } : {}),
        });
        return delCli(calibrateReport(paths, gateId, simulacion));
      }

      case "manifiesto_entrega": {
        const crudos = args["tickets"];
        const tickets = Array.isArray(crudos)
          ? crudos.filter((id): id is string => typeof id === "string" && id.trim() !== "")
          : [];
        if (tickets.length === 0) {
          throw new Error(
            "`tickets` no puede ir vacío: la lista de lo que entra en la entrega es " +
              "explícita y no se adivina.",
          );
        }
        const fecha = texto(args, "fecha", false);
        return delCli(
          deliverManifest(
            paths,
            {
              version: texto(args, "version") as string,
              tickets: tickets.join(","),
              ...(fecha === undefined ? {} : { "released-at": fecha }),
              ...(args["dry_run"] === true ? { "dry-run": true as const } : {}),
            },
            contexto.now?.() ?? new Date(),
          ),
        );
      }

      case "indexar_registro": {
        return delCli(buildIndex(paths, args["comprobar"] === true));
      }

      case "revisar_secretos": {
        const texto = opcional(args, "texto");
        if (texto !== undefined) {
          const hallazgos = scanSecrets(texto);
          if (hallazgos.length === 0) return bien("Sin secretos en el texto.");
          return bien(
            hallazgos
              .map(
                (hallazgo) =>
                  `línea ${hallazgo.line}: ${hallazgo.kind} — ${hallazgo.description}\n` +
                  `  ${hallazgo.preview}`,
              )
              .join("\n") +
              "\n\nEl valor no se imprime a propósito. Si es un ejemplo legítimo, " +
              "marque la línea con `valmen:allow-secret`.",
          );
        }
        // El mismo comando que el CLI: un hallazgo sale por stdout con código
        // distinto de cero, así que llega como resultado y no como error del
        // harness. `delMotor` ya sabe leer esa señal.
        return delCli(
          scanPendingSecretsCommand(
            paths.root,
            args["staged"] === true ? { staged: true } : {},
          ),
        );
      }

      case "reporte_consumo": {
        const desde = texto(args, "desde", false);
        const hasta = texto(args, "hasta", false);
        const informe = usageReport(paths, {
          ...(desde === undefined ? {} : { desde }),
          ...(hasta === undefined ? {} : { hasta }),
        });
        return bien(renderUsage(informe), {
          evaluaciones: informe.evaluations,
          tickets: informe.tickets,
          costeUsd: informe.costUsd,
          decididasEnCodigo: informe.byCode,
          calibracion: informe.calibration.map((fila) => ({ ...fila, rows: undefined })),
        });
      }

      case "revisar_drift": {
        const id = texto(args, "id", false);
        const informe = scanDrift(paths, {
          ...(id === undefined ? {} : { ticketId: id }),
          ...(args["todos"] === true ? { todos: true } : {}),
        });
        return bien(renderDrift(informe), {
          hallazgos: informe.findings.length,
          tickets: new Set(informe.findings.map((uno) => uno.ticketId)).size,
          revisados: informe.scanned,
          detalle: informe.findings.map((uno) => ({
            ticket: uno.ticketId,
            clase: uno.kind,
            cita: uno.cited,
            seccion: uno.section,
          })),
        });
      }

      case "reporte_valor": {
        const desde = texto(args, "desde", false);
        const hasta = texto(args, "hasta", false);
        const limite = args["limite"];
        const informe = ticketValueReport(paths, {
          ...(desde === undefined ? {} : { desde }),
          ...(hasta === undefined ? {} : { hasta }),
        });
        return bien(renderValue(informe, typeof limite === "number" ? { limite } : {}), {
          tickets: informe.tickets.length,
          costeTotalUsd: informe.totalUsd,
          costeMedioUsd: informe.meanUsd,
          conVueltasAtras: [...informe.withReturns],
          costeParcial: [...informe.partial],
          aprobadasEnCodigo: informe.byCode,
          revertidasPorPersona: informe.reversedByHuman,
        });
      }

      case "buscar_memoria": {
        const limite = args["limite"];
        const consulta = texto(args, "consulta") as string;
        const tope = typeof limite === "number" ? limite : 5;
        const excluir = args["excluir"];
        const tickets = searchMemory(
          loadTicketMemory(paths, typeof excluir === "string" ? { excluir } : {}),
          consulta,
          tope,
        );
        return bien(
          `${renderHits(searchMemory(loadMemory(paths), consulta, tope), consulta)}\n${renderTicketHits(tickets)}`,
        );
      }

      case "guardar_aprendizaje": {
        const crudos = args["tickets"];
        // Con identidad de git o de `people:` el id lleva la persona (`AP-<persona>-NNN`).
        const persona = resolverIdentidad({ root: paths.root });
        const guardado = saveLearning(paths, {
          title: texto(args, "titulo") as string,
          body: texto(args, "cuerpo") as string,
          ...(persona === undefined ? {} : { persona }),
          tickets: Array.isArray(crudos)
            ? crudos.filter(
                (id): id is string => typeof id === "string" && id.trim() !== "",
              )
            : [],
          now: contexto.now,
        });
        return bien(
          `Aprendizaje guardado: ${guardado.id} en ${guardado.path}\n` +
            "Queda en la memoria del proyecto: la próxima búsqueda que toque este tema lo " +
            "va a encontrar.",
        );
      }

      case "revisar_aprendizajes": {
        const id = texto(args, "id", false);
        if (id === undefined) {
          return bien(renderLearnings(listLearnings(paths)));
        }
        const decision = texto(args, "decision");
        if (
          !DECISIONES_APRENDIZAJE.includes(
            decision as (typeof DECISIONES_APRENDIZAJE)[number],
          )
        ) {
          return mal(`\`decision\` debe ser una de: ${DECISIONES_APRENDIZAJE.join(", ")}.`);
        }
        const area = texto(args, "area", false);
        const resultado = classifyLearning(
          paths,
          id.toUpperCase(),
          decision as (typeof DECISIONES_APRENDIZAJE)[number],
          area === undefined ? {} : { area: area as (typeof AREAS)[number] },
        );
        if (resultado.propuestaId === null) {
          return bien(
            `${id.toUpperCase()} → ${resultado.aprendizaje.state}. Queda escrito en ` +
              "`.valmen/memory/aprendizajes.md` con su clasificación.",
          );
        }
        return bien(
          `${id.toUpperCase()} → regla. Se creó la propuesta ${resultado.propuestaId}, que ` +
            "**todavía no está en vigor**: la decide una persona. Decile que la acepte " +
            "—citando sus palabras— cuando quiera que entre.",
        );
      }

      case "ver_estandares": {
        const archivos = standardsFiles(paths.root);
        const propuestas = listProposals(paths);
        const lineas = [
          `Estándares en vigor — ${archivos.length} archivo(s)`,
          "",
          ...archivos.map((archivo) => `  ${archivo.path}`),
          "",
          renderProposals(propuestas).trimEnd(),
        ];
        return bien(lineas.join("\n"));
      }

      case "proponer_estandar": {
        const crudos = args["tickets"];
        const propuesta = proposeStandard(paths, {
          title: texto(args, "titulo") as string,
          rule: texto(args, "regla") as string,
          why: texto(args, "motivo") as string,
          area: texto(args, "area") as EstandarPropuesto["area"],
          tickets: Array.isArray(crudos)
            ? crudos.filter(
                (id): id is string => typeof id === "string" && id.trim() !== "",
              )
            : [],
          now: contexto.now,
        });
        return bien(
          `Estándar propuesto: ${propuesta.id} (${propuesta.area})\n` +
            "Queda pendiente de decisión: **no está en vigor** hasta que una persona lo " +
            "acepte —desde Mission Control, o pidiéndote que lo aceptes con " +
            "`decidir_estandar`— y al aceptarlo entra al `AGENTS.md`.",
        );
      }

      case "decidir_estandar": {
        const decision = texto(args, "decision") as "aceptado" | "descartado";
        if (decision !== "aceptado" && decision !== "descartado") {
          return mal("`decision` debe ser `aceptado` o `descartado`.");
        }

        // La frase se exige acá, en la puerta por la que habla un agente, y no en
        // el motor: la pantalla decide con un clic y no tiene palabras que citar.
        const instruccion = (texto(args, "instruccion", false) ?? "").trim();
        if (instruccion === "") {
          return mal(
            "Falta `instruccion`: las palabras literales de quien decidió.\n" +
              "Aceptar un estándar lo pone en vigor, y esa decisión es de la persona.\n" +
              "Si no te dio una frase, pedísela: no la escribas vos.",
          );
        }

        const objetivo = (texto(args, "id") as string).toUpperCase();
        const ids =
          objetivo === "PENDIENTES" || objetivo === "TODOS"
            ? listProposals(paths)
                .filter((propuesta) => propuesta.state === "propuesto")
                .map((propuesta) => propuesta.id)
            : [objetivo];

        if (ids.length === 0)
          return bien("No hay estándares pendientes: nada que decidir.");

        const lineas: string[] = [];
        for (const uno of ids) {
          const resultado = decideProposal(paths, uno, decision, {
            instruccion,
            now: contexto.now,
          });
          lineas.push(
            resultado.writtenTo === null
              ? `${uno} descartado. Queda escrito en las propuestas con su estado.`
              : `${uno} aceptado: la regla quedó en ${resultado.writtenTo}`,
          );
        }
        if (decision === "aceptado") {
          lineas.push(
            "",
            "Corré `valmen sync` para que entren al `AGENTS.md`: hasta entonces la regla",
            "está en vigor en `.valmen/rules/` pero el agente todavía no la lee al empezar.",
          );
        }
        lineas.push(`Decisión registrada con la frase: «${instruccion}»`);
        return bien(lineas.join("\n"));
      }

      case "revisar_ux": {
        const revision = revisarUx({
          paths,
          ticketId: texto(args, "id") as string,
          informe: texto(args, "informe", false),
          staged: args["staged"] === true,
          now: contexto.now,
        });
        return bien(
          `${revision.descripcion}\n${revision.evidencia ?? "No se anexó evidencia."}`,
        );
      }

      case "revisar_presentacion": {
        const revision = scanPendingColors(paths.root, args["staged"] === true);
        // El informe ya está escrito para que lo lea una persona; el agente es
        // una más, y devolverle otra cosa sería tener dos verdades del mismo
        // chequeo. Si hay avisos, se dice qué hacer con cada uno: el de un color
        // legítimo se marca, y el otro se cambia.
        const informe = renderColorReport(revision);
        return bien(
          revision.findings.length === 0
            ? informe
            : `${informe}\nRevisá cada uno: si el color es legítimo, marcá la línea con ` +
                "`valmen:allow-color` y escribí por qué; si no, usá la variable del tema. " +
                "No es un gate: no impide entregar, avisa antes de que lo vea la persona.",
        );
      }

      case "materializar_feature": {
        const slug = texto(args, "slug") as string;
        const dryRun = args["dryRun"] === true;
        const resultado = materializeFeature(paths, slug, {
          write: !dryRun,
          allowExternalLinks: args["permitirEnlacesExternos"] === true,
        });
        return bien(renderMaterialization(slug, resultado, { dryRun }), {
          creados: [...resultado.created],
          yaEstaban: [...resultado.skipped],
        });
      }

      case "anexar_ticket_a_feature": {
        const slug = texto(args, "slug") as string;
        const ticket = texto(args, "ticket") as string;
        if (args["quitar"] === true) {
          const fuera = detachTicketFromFeature({ paths, slug, ticketId: ticket });
          return bien(
            `${fuera.ticketId} salió del grafo de ${fuera.slug} (estaba en ${fuera.sprint}). ` +
              "El ticket sigue en el registro: esto no lo toca.",
          );
        }
        const anexado = attachTicketToFeature({
          paths,
          slug,
          ticketId: ticket,
          sprint: texto(args, "sprint", false),
          goal: texto(args, "goal", false),
          ...(Array.isArray(args["depends_on"])
            ? { dependsOn: (args["depends_on"] as unknown[]).map(String) }
            : {}),
        });
        return bien(renderAttachedTicket(anexado));
      }

      case "precision_compuertas": {
        const opciones = {
          desde: texto(args, "desde", false),
          hasta: texto(args, "hasta", false),
        };
        return bien(
          renderPrecision(precisionReport(readCurrentReceipts(paths), opciones), opciones),
        );
      }

      case "revision_previa": {
        const ticket = findTicket(paths, texto(args, "id") as string);
        if (ticket === undefined) return mal("La ruta canónica solicitada no existe.");
        const gateId = texto(args, "gate") as string;
        const revision = reviewBeforeGate({
          root: paths.root,
          ticketText: ticket.text,
          gateId,
        });
        return bien(renderPreReview(gateId, texto(args, "id") as string, revision), {
          hallazgos: revision.findings.length,
        });
      }

      case "anexar_adjunto_a_feature": {
        const { asset, alreadyPresent } = attachFeatureAsset({
          root: paths.root,
          slug: texto(args, "slug") as string,
          source: texto(args, "archivo") as string,
          description: texto(args, "descripcion") as string,
          name: texto(args, "nombre", false),
          originUrl: texto(args, "origen", false),
        });
        if (alreadyPresent) {
          return bien(
            `${asset.path} ya estaba con el mismo contenido: no se escribió nada.`,
          );
        }
        const slugAnexo = texto(args, "slug") as string;
        const refresco = refreshAfterAttach(paths, slugAnexo);
        return bien(
          `Adjunto anexado: ${asset.path} (${asset.kind}, ${asset.bytes} bytes, sha256 ${asset.sha256}).` +
            (refresco === null
              ? ""
              : `\n${renderDesignReferencesRefresh(slugAnexo, refresco)}`),
        );
      }

      case "avanzar_feature": {
        const slug = texto(args, "slug") as string;
        if (args["verify"] === true) {
          return bien(
            `verify.md escrito: ${writeFeatureVerify({ paths, slug, rewrite: args["rewrite"] === true })}`,
          );
        }
        const destino = texto(args, "a") as string;
        const fila =
          destino === "complete"
            ? completeFeature({
                paths,
                slug,
                allowPendingPo: args["pendientes_del_po"] === true,
              })
            : advanceFeature({ root: paths.root, slug, to: destino });
        return bien(
          `Feature ${slug}: ${fila.state}${fila.via === undefined || fila.via.length === 0 ? "" : ` (pasó por ${fila.via.join(", ")})`}.`,
        );
      }

      case "delegar_corrida": {
        const d = grantDelegation({
          paths,
          feature: texto(args, "feature", false),
          tickets: Array.isArray(args["tickets"])
            ? (args["tickets"] as unknown[]).map(String)
            : undefined,
          quote: texto(args, "palabras") as string,
          actor: texto(args, "actor", false),
        });
        return bien(
          `Delegación ${d.id} registrada en .valmen/delegations/${d.id}.jsonl. ` +
            "No se creó autorización de QA por agente: ninguna herramienta MCP la crea; " +
            "se habilita con `valmen delegation grant` en el CLI de una persona.",
        );
      }

      case "guion_pruebas_po": {
        const feature = texto(args, "feature", false);
        const sprint = texto(args, "sprint", false);
        const delegacion = texto(args, "delegacion", false);
        const porSprint = feature !== undefined && sprint !== undefined;
        if (porSprint === (delegacion !== undefined)) {
          return mal("Pasa `feature` y `sprint`, o `delegacion` (una de las dos formas).");
        }
        const ids = porSprint
          ? ticketsDelSprint(paths.root, feature, sprint)
          : ticketsDeLaDelegacion(paths, delegacion as string);
        return bien(renderGuionDePruebas(armarGuionDePruebas({ paths, ticketIds: ids })));
      }

      case "ver_delegacion": {
        const d = resolveDelegation(paths.root, texto(args, "delegacion", false));
        return delCli(statusDelegated(paths, d, args["solo_siguiente"] === true));
      }

      case "avanzar_ticket_delegado": {
        const d = resolveDelegation(paths.root, texto(args, "delegacion", false));
        const bruto = texto(args, "evaluator", false);
        if (bruto !== "" && bruto !== undefined && !isEvaluatorId(bruto)) {
          return mal(
            `Evaluador desconocido: ${String(bruto)}. Use ${EVALUATOR_IDS.join(", ")}.`,
          );
        }
        const evaluator = isEvaluatorId(bruto) ? bruto : undefined;
        const resultado = await advanceDelegated(
          paths,
          d,
          texto(args, "id") as string,
          { reason: texto(args, "motivo", false) },
          delegationDeps(async (gateId, ticketId) => {
            const corrida = await correrCompuerta(
              contexto,
              gateId,
              ticketId,
              // La cascada solo en análisis y plan: qa-mechanical lo decide el código.
              gateId === "analysis" || gateId === "plan" ? evaluator : undefined,
            );
            return corrida;
          }),
        );
        return delCli(resultado);
      }

      case "cerrar_ticket_delegado": {
        const d = resolveDelegation(paths.root, texto(args, "delegacion", false));
        const lista = (v: unknown): string[] =>
          Array.isArray(v) ? (v as unknown[]).map(String) : [];
        const resultado = await closeDelegated(
          paths,
          d,
          texto(args, "id") as string,
          {
            files: lista(args["archivos"]),
            environment: texto(args, "ambiente", false),
            tests: texto(args, "pruebas", false),
            testsPassed: args["pruebas_ok"] === true,
            technicalSummary: texto(args, "resumen_tecnico", false),
            functionalSummary: texto(args, "resumen_funcional", false),
            releaseImpact: texto(args, "impacto_release", false),
            visual: args["visual"] === true,
            poConfirmation: texto(args, "confirmacion_po", false),
            usageSource: undefined,
            confidence: undefined,
            model: undefined,
            notes: undefined,
          },
          delegationDeps(async (gateId, ticketId) =>
            correrCompuerta(contexto, gateId, ticketId, undefined),
          ),
        );
        return delCli(resultado);
      }

      case "iniciar_qa": {
        const salida = qaStart({
          paths,
          ticketId: texto(args, "id") as string,
          environment: texto(args, "ambiente") as string,
          buildReference: texto(args, "referencia") as string,
          now: contexto.now,
        });
        return bien(
          `${salida}\nEl ciclo queda abierto: se cierra con \`cerrar_qa\`, y un ciclo ` +
            "abierto impide mover el ticket o eximir la prueba.",
        );
      }

      case "anotar_retest": {
        const salida = addRetest({
          paths,
          ticketId: texto(args, "id") as string,
          pointId: texto(args, "punto") as string,
          result: texto(args, "resultado") as string,
          poConfirmation: texto(args, "confirmacion_po", false),
          now: contexto.now,
        });
        return bien(salida);
      }

      case "cerrar_qa": {
        const salida = qaClose({
          paths,
          ticketId: texto(args, "id") as string,
          result: texto(args, "resultado") as string,
          poConfirmation: texto(args, "confirmacion_po", false),
          notCovered: declaracionDeCobertura(
            typeof args["sin_cubrir"] === "string" ? args["sin_cubrir"] : undefined,
            args["todo_cubierto"] === true,
            { lista: "sin_cubrir", todo: "todo_cubierto" },
          ),
          now: contexto.now,
        });
        return bien(salida);
      }

      case "preparar_cierre": {
        const id = texto(args, "id") as string;
        // El consumo se guarda antes de preparar el cierre: el motor no prepara
        // un cierre sin él, y el guardado de la transición a `closed` llegaría
        // tarde. Es idempotente, así que no duplica lo ya registrado.
        const consumo = guardarConsumoDeSesiones(
          paths,
          id,
          contexto.now ? { now: contexto.now } : {},
        );
        const salida = closeAttempt({
          paths,
          ticketId: id,
          technicalSummary: texto(args, "resumen_tecnico") as string,
          functionalSummary: texto(args, "resumen_funcional") as string,
          qaStatus: texto(args, "qa") as string,
          releaseImpact: texto(args, "impacto_release") as string,
          qaWaiverReason: texto(args, "motivo_exencion", false),
          poConfirmation: texto(args, "confirmacion_po", false),
          now: contexto.now,
        });
        return bien(
          `${salida}\nEl cierre queda preparado. \`mover_ticket\` a \`closed\` lo aplica, ` +
            "y el motor va a exigir que sea coherente con QA." +
            (consumo === null ? "" : `\nConsumo guardado en el ticket: ${consumo}`),
        );
      }

      case "validar_ticket": {
        const id = texto(args, "id", false);
        return delCli(id === undefined ? validateAll(paths) : validateOne(paths, id));
      }

      case "registrar_consumo_ia": {
        // Los números llegan como número y el motor los quiere como texto decimal
        // sin notación exponencial: la conversión vive acá, en la puerta, para no
        // obligar al agente a escribir `1e3`, que el contrato rechaza.
        const numero = (nombre: string): string | undefined => {
          const valor = args[nombre];
          if (typeof valor !== "number" || !Number.isFinite(valor)) return undefined;
          return String(valor);
        };
        const salida = addAiUsage({
          paths,
          ticketId: texto(args, "id") as string,
          source: texto(args, "source", false),
          transcript: texto(args, "transcripcion", false),
          confidence: texto(args, "confidence") as string,
          sessionReference: texto(args, "session_reference", false),
          model: texto(args, "model", false),
          reasoningEffort: texto(args, "reasoning_effort", false),
          inputTokens: numero("input_tokens"),
          outputTokens: numero("output_tokens"),
          totalTokens: numero("total_tokens"),
          estimatedCostUsd: numero("estimated_cost_usd"),
          notes: texto(args, "notes", false),
          now: contexto.now,
        });
        return bien(salida);
      }

      case "ver_perfiles": {
        const id = texto(args, "id", false);
        const cliente = texto(args, "cliente", false);
        const tipo = texto(args, "tipo", false);
        return delCli(
          perfilesCommand(
            paths,
            {
              ...(cliente === undefined ? {} : { cliente }),
              ...(tipo === undefined ? {} : { tipo }),
            },
            id === undefined ? "list" : "show",
            id,
          ),
        );
      }

      case "reanudar_ticket": {
        const modo = texto(args, "modo", false);
        if (modo !== undefined && modo !== "compacto" && modo !== "completo") {
          return mal("`modo` debe ser `compacto` o `completo`.");
        }
        const resultado = resumeTicket(
          paths,
          texto(args, "id", false),
          modo as ResumeMode | undefined,
          texto(args, "cliente", false),
        );
        // "Hay varios activos, indique uno" no es un fallo del comando: es una
        // pregunta, y el agente tiene que poder leerla como algo que puede
        // resolver llamando otra vez con `id`.
        if (resultado.exitCode === 0 && resultado.data !== undefined) {
          return { text: resultado.stdout, isError: false, data: resultado.data };
        }
        return delCli(resultado);
      }

      case "mover_ticket": {
        const id = texto(args, "id") as string;
        const to = texto(args, "to") as string;
        const movimiento = transition({
          paths,
          ticketId: id,
          entity: "ticket",
          to,
          reason: texto(args, "motivo", false),
        });

        // La fila medida de la fase que este movimiento cierra (R-MED-001).
        const { aviso: avisoDeFase } = anotarFaseTrasTransicion(paths, id, to);
        if (avisoDeFase !== null) process.stderr.write(`${avisoDeFase}\n`);

        // Cerrar guarda el consumo en el ticket, igual que desde el CLI y desde la
        // pantalla: el ticket tiene que poder auditarse cuando la contabilidad del
        // agente ya no exista, y eso no puede depender de quién cerró.
        const consumo =
          to === "closed"
            ? guardarConsumoDeSesiones(paths, id, contexto.now ? { now: contexto.now } : {})
            : null;

        return bien(
          movimiento.details +
            (consumo === null ? "" : `\nConsumo registrado en el ticket: ${consumo}`),
        );
      }

      case "evaluar_compuerta": {
        const gateId = texto(args, "gate") as string;
        const id = texto(args, "id") as string;
        const bruto = texto(args, "evaluator", false);
        if (bruto !== "" && bruto !== undefined && !isEvaluatorId(bruto)) {
          return mal(
            `Evaluador desconocido: ${String(bruto)}. Use ${EVALUATOR_IDS.join(", ")}.`,
          );
        }
        const evaluator = isEvaluatorId(bruto) ? bruto : undefined;

        const resultado = await correrCompuerta(
          contexto,
          gateId,
          id,
          evaluator,
          texto(args, "forzar", false),
        );

        // El veredicto no cambia el estado del ticket —esa es la regla—, así que
        // el informe se devuelve tal cual venga: aprobado, bloqueado o en
        // revisión. Un `review` no es un fallo de la herramienta.
        // La repetición idéntica devuelve el recibo vigente (R-CTX-004): su aviso viaja en
        // stderr pero no es un fallo, así que no pasa por `delMotor`.
        const informe =
          resultado.reusedReceiptId === undefined
            ? delMotor(resultado)
            : bien(`${resultado.stdout.trim()}\n\n${resultado.stderr.trim()}`);
        if (informe.isError) return informe;

        // El recibo que se acaba de anexar, leído de donde el motor lo escribió.
        // Es la última línea del registro, que es append-only y cronológico: no
        // hay que adivinar cuál es el vigente. Con una repetición no se anexó nada:
        // es el recibo que el motor devolvió.
        const recibos = readReceipts(paths, id);
        const ultimo =
          resultado.reusedReceiptId === undefined
            ? recibos[recibos.length - 1]
            : recibos.find((recibo) => recibo.id === resultado.reusedReceiptId);

        return bien(
          informe.text +
            "\nLa compuerta **no** movió el ticket. Según el veredicto:\n" +
            "  · `APPROVE` → `mover_ticket` al estado siguiente. Si el estado siguiente " +
            "es `approved`, el motor lo va a rechazar aunque la compuerta haya aprobado: " +
            "esa transición exige además la **aprobación explícita de una persona** " +
            "registrada en `## Plan`. Una compuerta aprobada no es un ticket aprobado, y " +
            "ninguna herramienta sustituye esa firma. Pídela y regístrala con la frase " +
            "literal de quien aprueba.\n" +
            "  · `REVIEW` → la decisión es de una persona. Llévale el motivo del informe; " +
            "no hay herramienta que la sustituya.\n" +
            "  · `BLOCK` → hay algo que corregir. El motivo dice qué proposición y con " +
            "qué valor; corrige el artefacto y vuelve a evaluar.",
          ultimo === undefined
            ? {
                resultado: "desconocido",
                motivo: "No se pudo leer el recibo que acaba de escribir el motor.",
                en_banda: [],
                recibo_id: null,
              }
            : resumenDeRecibo(ultimo),
        );
      }

      case "ver_recibo": {
        const id = texto(args, "id") as string;
        const pedido = texto(args, "recibo", false);
        const recibos = readReceipts(paths, id);
        const recibo =
          pedido === undefined
            ? recibos[recibos.length - 1]
            : recibos.find((candidato) => candidato.id === pedido);
        if (recibo === undefined) {
          return bien(
            pedido === undefined
              ? `El ticket ${id} no tiene recibos.`
              : `El ticket ${id} no tiene un recibo con id ${pedido}.`,
            { recibo: null },
          );
        }
        return bien(JSON.stringify(recibo, null, 2), { recibo: { ...recibo } });
      }

      case "cascada_verificada": {
        const brutaTarea = texto(args, "tarea");
        if (!isCascadeTaskId(brutaTarea)) {
          return mal(
            `Tarea desconocida: ${String(brutaTarea)}. Use ${CASCADE_TASK_IDS.join(", ")}.`,
          );
        }
        const solicitud = texto(args, "solicitud", false);
        const pregunta = texto(args, "pregunta", false);
        // La entrada de cada tarea es obligatoria, y decirlo acá evita una corrida
        // que gaste tres llamadas para clasificar la nada.
        if (brutaTarea === "clasificacion" && solicitud === undefined) {
          return mal(
            "La tarea `clasificacion` necesita `solicitud`: lo que hay que clasificar.",
          );
        }
        if (brutaTarea === "exploracion" && pregunta === undefined) {
          return mal(
            "La tarea `exploracion` necesita `pregunta`: lo que hay que responder.",
          );
        }

        // La cadena sale del routing del proyecto, igual que en la compuerta y en el
        // CLI: si el MCP y el comando usaran modelos distintos, el recibo de una
        // corrida no describiría la otra.
        const chain = cascadeRoutingFor(paths.root);
        const corrida = await runCascadeTask({
          paths,
          task: brutaTarea,
          entrada: {
            ...(solicitud === undefined ? {} : { solicitud }),
            ...(pregunta === undefined ? {} : { pregunta }),
          },
          chain,
          credentialForProvider: credentialForCascade(contexto),
          ...(contexto.judge === undefined ? {} : { judge: contexto.judge }),
          ...(contexto.jev === undefined ? {} : { jev: contexto.jev }),
          ...(contexto.now === undefined ? {} : { now: contexto.now }),
        });

        return bien(renderCascadeTask(corrida), {
          recibo: corrida.recibo,
          escalamientos: corrida.escalations.length,
        });
      }

      case "simular_compuerta": {
        const gateId = texto(args, "gate") as string;
        const limite = args["limit"];
        const informe = await simulateGate(paths, {
          // El gate **sin expandir**: `simulateGate` lo expande por ticket, con
          // los criterios y los impactos de cada uno. Expandirlo aquí con listas
          // vacías daría el mismo objeto y sugeriría lo contrario. La interfaz
          // tampoco se calcula acá: `SIN_INTERFAZ` declara que este sitio no la
          // mide, porque el gate viaja sin expandir a propósito.
          gate: gateFor(gateById(gateId), {
            criteria: [],
            impacts: [],
            interfaz: SIN_INTERFAZ,
          }),
          ...(typeof limite === "number" ? { limit: limite } : {}),
        });
        return bien(
          `Compuerta ${informe.gate}: ${informe.evaluated} evaluado(s), ` +
            `${informe.failed} fallido(s), coste $${informe.totalCostUsd.toFixed(6)}, ` +
            `latencia media ${Math.round(informe.meanLatencyMs)} ms.\n` +
            `Veredictos: ${Object.entries(informe.outcomes)
              .map(([outcome, cuenta]) => `${outcome}=${cuenta}`)
              .join(", ")}\n` +
            "Proposiciones (las de menor discriminación primero: las que no separan " +
            "nada no aportan y solo cuestan):\n" +
            informe.propositions
              .map(
                (p) =>
                  `  ${p.id}: ${p.samples} muestra(s), media ${p.mean.toFixed(2)}, ` +
                  `discrimina ${p.discrimination.toFixed(2)}, aprueba ${p.approved}, ` +
                  `bloquea ${p.blocked}, banda ${p.inBand}`,
              )
              .join("\n") +
            (informe.errors.length === 0
              ? ""
              : `\nNo se pudieron evaluar: ${informe.errors
                  .map((e) => `${e.id} (${e.message})`)
                  .join("; ")}`),
        );
      }

      default:
        return mal(`Herramienta desconocida: "${nombre}".`);
    }
  } catch (caught) {
    return mal(toFailure(caught).message);
  }
}

/**
 * La clave del proveedor, resuelta en el borde.
 *
 * Se resuelve aquí y no dentro de los evaluadores porque el archivo de
 * credenciales lo tiene este proceso: es el mismo reparto que el CLI y Mission
 * Control, donde quien arranca resuelve y el motor recibe el valor ya resuelto.
 */
function apiKeyDe(contexto: ToolContext, provider: string): string | null {
  if (provider === "") return null;
  return apiKeyWithPrecedence(provider, contexto.credentialsFile);
}

/** Las suscripciones llevan su token en el transporte, no en el YAML del proyecto. */
function credentialForCascade(
  contexto: ToolContext,
): (provider: string) => string | undefined {
  return (provider) => {
    if (transportById(provider).credential !== undefined) return undefined;
    return apiKeyDe(contexto, provider) ?? undefined;
  };
}
