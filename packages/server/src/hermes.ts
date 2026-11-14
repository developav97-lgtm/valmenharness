/**
 * Las sesiones de Hermes: el cuarto agente que trabaja el registro.
 *
 * Hermes es el puente al celular —se le pide por Slack y ejecuta—, y ejecuta con
 * **su propio agente**, no con opencode: llama a las herramientas del harness por
 * MCP (`mcp__valmen_...__mover_ticket`). El primer ticket que trabajó así quedó
 * con la línea de tiempo vacía, y no era un fallo de la pantalla: el harness leía
 * la contabilidad de opencode y de codex, y Hermes no estaba en ninguna de las
 * dos. Un registro que no ve al agente que hizo el trabajo mide mal el trabajo.
 *
 * De dónde sale el dato: Hermes guarda cada sesión en SQLite —`state.db`, y un
 * archivo por perfil en `profiles/<nombre>/state.db`—, con la tabla `sessions`
 * trayendo lo que hace falta: directorio, título, llamadas, tokens de entrada y
 * salida, caché, razonamiento, y **coste estimado y real** con su procedencia.
 *
 * La atribución al ticket se hace por las llamadas a herramientas: el
 * identificador está en los argumentos de `ver_ticket`, `mover_ticket`, etc. Una
 * sesión puede mencionar varios —el que trabaja y los que consulta—, así que se
 * queda con **el que más aparece**: es el que trabajó.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { createRequire } from "node:module";

/**
 * `node:sqlite` se carga dentro de una función y no en la cúpula.
 *
 * El empaquetador de las pruebas solo quita el prefijo `node:` y busca `sqlite`
 * en el disco, así que un import arriba rompe la carga del módulo —y con él la de
 * todos los tests que lo importen—. Con `createRequire` la carga ocurre en Node
 * de verdad, y quien no tenga ese módulo simplemente no lee esta contabilidad.
 */
type BaseDeDatos = import("node:sqlite").DatabaseSync;

function cargarSqlite():
  (new (ruta: string, opciones?: { readOnly?: boolean }) => BaseDeDatos) | null {
  try {
    const requerir = createRequire(import.meta.url);
    const modulo = requerir("node:sqlite") as {
      DatabaseSync: new (ruta: string, opciones?: { readOnly?: boolean }) => BaseDeDatos;
    };
    return modulo.DatabaseSync;
  } catch {
    return null;
  }
}

/** Cuánto pesó un ticket dentro de una sesión. */
export interface TicketDeSesion {
  readonly id: string;
  /** Apariciones ponderadas: una escritura vale más que una lectura o un texto. */
  readonly peso: number;
  /** `true` si la sesión **escribió** sobre este ticket, no solo lo consultó. */
  readonly trabajado: boolean;
}

/** Una sesión de Hermes, con lo que el registro necesita de ella. */
export interface SesionDeHermes {
  readonly id: string;
  readonly source: "hermes";
  /** De dónde salió: `slack`, `desktop`, `oneshot`… */
  readonly origin: string;
  readonly title: string;
  readonly model: string;
  readonly provider: string;
  /** La base de Hermes de la que salió esta sesión. */
  readonly dbPath: string;
  readonly startedAt: number;
  readonly apiCalls: number;
  readonly toolCalls: number;
  /** Cuántos mensajes tiene la sesión. */
  readonly mensajes: number;
  /** Cuántos de esos mensajes tocaron el harness: leyeron o escribieron el registro. */
  readonly intervencionesDelHarness: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly reasoningTokens: number;
  readonly cacheReadTokens: number;
  /** El coste, o `null` cuando Hermes no lo sabe. */
  readonly costUsd: number | null;
  /**
   * El ticket dominante, o `null` si la sesión sirvió a varios.
   *
   * `null` **no** es «no se sabe»: es «no se puede atribuir». Una sesión que
   * atendió cinco tickets tiene un solo costo y ningún modo de repartirlo, y
   * quedarse con el más mencionado le adjudicaría el gasto de los otros cuatro.
   */
  readonly ticket: string | null;
  /** Los tickets que la sesión mencionó, de mayor a menor peso. */
  readonly tickets: readonly TicketDeSesion[];
  /** `true` si ningún ticket domina: la sesión sirvió a más de uno. */
  readonly compartida: boolean;
  /** `true` si la sesión falló o quedó sin cerrar. */
  readonly failed: boolean;
}

/** La ruta de la base de Hermes, o `null` si no está. */
export function hermesDbPath(home: string = homedir()): string {
  return join(home, ".hermes", "state.db");
}

/** Las bases de Hermes: la principal y la de cada perfil. */
export function hermesDbs(home: string = homedir()): string[] {
  const base = join(home, ".hermes");
  const rutas: string[] = [];
  if (existsSync(join(base, "state.db"))) rutas.push(join(base, "state.db"));

  let perfiles: string[];
  try {
    perfiles = readdirSync(join(base, "profiles"));
  } catch {
    perfiles = [];
  }
  for (const perfil of perfiles) {
    const ruta = join(base, "profiles", perfil, "state.db");
    if (existsSync(ruta)) rutas.push(ruta);
  }
  return rutas;
}

/**
 * El identificador de ticket de un texto.
 *
 * Se exige la forma completa del contrato —`<TIPO>-<MODULO>-<DESC>-<YYYYMMDD>`—
 * y **que sea un tipo conocido**: así una cadena en mayúsculas con guiones y ocho
 * dígitos que no es un ticket no cuenta como uno.
 */
const TIPOS = [
  "FEATURE",
  "BUGFIX",
  "IMPROVEMENT",
  "SYNC",
  "INTEGRATION",
  "AGENT",
  "SECURITY",
  "CHORE",
  "DOCS",
];
const TICKET_RE = new RegExp(
  `\\b((?:${TIPOS.join("|")})-[A-Z0-9]+(?:-[A-Z0-9]+)*-(\\d{8}))\\b`,
  "g",
);

/**
 * Las herramientas que **solo leen** el registro, y las que lo escriben.
 *
 * La distinción decide de quién es una sesión: trabajar un ticket es escribirlo
 * —moverlo, anotarle algo, evaluarle una compuerta—, y una sesión que además
 * consultó otros diez no trabajó diez. Sin esto, contar menciones le adjudica el
 * gasto al ticket que más se nombró, que puede ser el que solo se miró.
 *
 * Las dos listas replican el catálogo MCP —`readOnlyHint` y su complemento—, y un
 * test las contrasta contra él: una herramienta nueva se agrega allá y el test
 * dice si acá falta.
 *
 * Una herramienta que no es del harness —`patch`, `read_file`, `execute_code`,
 * los del propio agente— no clasifica: no escribe el registro, así que no dice
 * que la sesión haya trabajado el ticket. Las que sí, se reconocen por el nombre
 * sin prefijo: `mcp__valmen_saicloud__mover_ticket` es `mover_ticket`.
 */
export const HERRAMIENTAS_DE_LECTURA: readonly string[] = [
  "ver_ticket",
  "ver_autorizaciones_qa",
  "ver_autorizaciones_aprobacion",
  "ver_recibo",
  "listar_tickets",
  "validar_ticket",
  "reanudar_ticket",
  "ver_features",
  "ver_procesos",
  "estado_proceso",
  "reporte_cierres",
  "revisar_secretos",
  "reporte_consumo",
  "revisar_drift",
  "reporte_valor",
  "buscar_memoria",
  "ver_estandares",
  "revisar_presentacion",
  "ver_actividad_ejecucion",
  "ver_jornadas",
  "ver_delegacion",
  "revision_previa",
  "precision_compuertas",
  "ver_perfiles",
  "guion_pruebas_po",
];

/** Las que escriben el registro, que son las que convierten una sesión en trabajo. */
export const HERRAMIENTAS_QUE_ESCRIBEN: readonly string[] = [
  "crear_ticket",
  "armar_jornada",
  "mover_ticket",
  "anotar_punto",
  "mover_punto",
  "anotar_evidencia",
  "revisar_ux",
  "registrar_consumo_ia",
  "evaluar_compuerta",
  "cascada_verificada",
  "simular_compuerta",
  "descomponer_feature",
  "materializar_feature",
  "ejecutar_proceso",
  "calibrar_compuerta",
  "manifiesto_entrega",
  "indexar_registro",
  "guardar_aprendizaje",
  "revisar_aprendizajes",
  "proponer_estandar",
  "decidir_estandar",
  "iniciar_qa",
  "anotar_retest",
  "cerrar_qa",
  "preparar_cierre",
  "anexar_ticket_a_feature",
  "anexar_adjunto_a_feature",
  "avanzar_feature",
  "delegar_corrida",
  "avanzar_ticket_delegado",
  "cerrar_ticket_delegado",
  "registrar_actividad_ejecucion",
];

/**
 * El nombre de una herramienta sin el prefijo de la página que la llama.
 *
 * `mcp__valmen_saicloud__mover_ticket`, `mcp__valmen__mover_ticket` y
 * `valmen_mover_ticket` son la misma herramienta, y compararlas por sufijo no
 * sirve: `mover_ticket` termina en `ver_ticket`, y una herramienta que escribe
 * pasaría por lectura.
 */
export function nombreDeHerramienta(nombre: string): string {
  const corte = nombre.lastIndexOf("__");
  const base = corte === -1 ? nombre : nombre.slice(corte + 2);
  return base.replace(/^valmen_/, "");
}

/**
 * El nombre de una herramienta del harness, o `null` si la llamada no lo es.
 *
 * Las dos convenciones son la misma herramienta: opencode nombra
 * `valmen_mover_ticket` y Hermes `mcp__valmen__mover_ticket` o
 * `mcp__valmen_<perfil>__mover_ticket`. Se normaliza con `nombreDeHerramienta`,
 * que quita el prefijo de la página, y se compara contra el catálogo exacto y no
 * por sufijo: `mover_ticket` termina en `ver_ticket`, y comparar por sufijo
 * tomaría una escritura por una lectura.
 */
function herramientaDelHarness(nombre: string): string | null {
  const base = nombreDeHerramienta(nombre);
  if (HERRAMIENTAS_QUE_ESCRIBEN.includes(base)) return base;
  return HERRAMIENTAS_DE_LECTURA.includes(base) ? base : null;
}

/**
 * Dónde empieza una invocación del CLI del harness.
 *
 * Dos formas, y las dos cuentan: el comando instalado (`valmen`) y el del propio
 * repositorio (`…/packages/cli/dist/main.js`), que es como se lo ejecuta mientras
 * se lo desarrolla. Sin lo segundo, trabajar el harness desde su repositorio
 * quedaba invisible: la sesión nombraba el ticket ciento treinta veces, ninguna
 * contaba como escritura —la palabra `valmen` no aparecía en ninguna parte del
 * comando— y el ticket no se atribuía a la sesión.
 *
 * Se exige una invocación seguida de algo, para no contar una ruta que lleve la
 * palabra —`…/valmen/x.ts` no es una invocación— ni el nombre del repositorio, que
 * se escribe `ValmenHarness` y no casa.
 */
const INVOCACION_DEL_CLI_RE =
  /(?:^|[\s;&|()"'])(?:valmen|[^\s;&|()"']*main\.js)[\s;&|()"']+/g;

/**
 * El subcomando de la primera invocación del CLI que aparezca, o `null`.
 *
 * Se salta las banderas y las rutas —van antes del subcomando— y toma la primera
 * palabra suelta, y no cruza un `;` ni un `&&`: lo que sigue es otro comando. El
 * valor de una bandera que sea una palabra suelta se leería como subcomando; esto
 * cuenta mensajes y no decide nada, así que lo más que puede pasar es sumar un
 * mensaje de más al conteo del registro.
 */
export function subcomandoDeValmen(texto: string): string | null {
  for (const match of texto.matchAll(INVOCACION_DEL_CLI_RE)) {
    const resto = texto.slice((match.index ?? 0) + match[0].length);
    const segmento = resto.split(/[;&|()"']/)[0] ?? "";
    for (const token of segmento.split(/\s+/)) {
      if (token === "" || token.startsWith("-")) continue;
      if (token.includes("/") || token.includes(".")) continue;
      if (/^[a-z][a-z0-9-]*$/.test(token)) return token;
    }
  }
  return null;
}

/** Las llamadas de un mensaje, con las comillas desescapadas. */
function textoDeLlamadas(llamadas: string): string {
  return llamadas.replace(/\\"/g, '"');
}

/**
 * `true` si las llamadas de un mensaje usaron el harness.
 *
 * Cuenta igual una herramienta por MCP —con cualquiera de las dos
 * convenciones— que una llamada de shell que ejecuta el CLI. Es el criterio que
 * la línea de tiempo necesita para no llamar «exploración» a lo que fue trabajo
 * sobre el registro, y se lee de los argumentos porque el nombre del ticket y el
 * comando viajan ahí.
 */
export function esIntervencionDelHarness(llamadas: string): boolean {
  if (llamadas === "") return false;
  const texto = textoDeLlamadas(llamadas);
  for (const match of texto.matchAll(/"name"\s*:\s*"([A-Za-z_0-9]+)"/g)) {
    if (herramientaDelHarness(match[1] as string) !== null) return true;
  }
  return subcomandoDeValmen(texto) !== null;
}

/**
 * `true` si las llamadas de un mensaje escribieron el registro desde el CLI.
 *
 * Es la mitad que faltaba para atribuir una sesión a su ticket: una sesión que
 * trabaja el harness por la shell no llama ninguna herramienta con nombre del
 * harness —llama a `terminal` con un comando—, así que el ticket no contaba como
 * trabajado y su línea de tiempo quedaba vacía aunque la sesión hubiera hecho el
 * ticket entero. Contar la intervención y no atribuir la sesión dejaba el arreglo
 * a medias.
 */
export function escribePorCli(llamadas: string): boolean {
  return subcomandoDeValmen(textoDeLlamadas(llamadas)) !== null;
}

/**
 * Cuántos mensajes tiene una sesión y cuántos de ellos tocaron el harness.
 *
 * La sesión de Hermes no trae coste por mensaje —solo el agregado de la
 * sesión—, así que esto **no** sirve para repartir su coste: sirve para decir
 * cuántos mensajes de cuántos fueron trabajo sobre el registro, que es lo que sí
 * se puede afirmar sin inventar un número.
 */
function intervencionesDeSesion(
  db: BaseDeDatos,
  sessionId: string,
): { mensajes: number; delHarness: number } {
  let filas: { data: string | null }[] = [];
  try {
    filas = db
      .prepare(
        `SELECT tool_calls AS data
           FROM messages
          WHERE session_id = ?`,
      )
      .all(sessionId) as unknown as typeof filas;
  } catch {
    return { mensajes: 0, delHarness: 0 };
  }

  let delHarness = 0;
  for (const fila of filas) {
    if (esIntervencionDelHarness(fila.data ?? "")) delHarness += 1;
  }
  return { mensajes: filas.length, delHarness };
}

/** Los tickets que menciona un texto, con cuántas veces cada uno. */
export function ticketsDeTexto(texto: string): Map<string, number> {
  const cuenta = new Map<string, number>();
  for (const match of texto.matchAll(TICKET_RE)) {
    const id = match[1] as string;
    cuenta.set(id, (cuenta.get(id) ?? 0) + 1);
  }
  return cuenta;
}

/** Una fila de la tabla `sessions`. */
interface FilaSesion {
  readonly id: string;
  readonly source: string | null;
  readonly title: string | null;
  readonly display_name: string | null;
  readonly model: string | null;
  readonly billing_provider: string | null;
  readonly cwd: string | null;
  readonly git_repo_root: string | null;
  readonly api_call_count: number | null;
  readonly tool_call_count: number | null;
  readonly input_tokens: number | null;
  readonly output_tokens: number | null;
  readonly reasoning_tokens: number | null;
  readonly cache_read_tokens: number | null;
  readonly estimated_cost_usd: number | null;
  readonly actual_cost_usd: number | null;
  readonly cost_status: string | null;
  readonly started_at: number | null;
  readonly ended_at: number | null;
  readonly end_reason: string | null;
}

/**
 * `true` cuando una ruta declarada por Hermes está dentro del proyecto pedido.
 *
 * No basta con `startsWith`: `/proyectos/tienda-extra` comparte el prefijo de
 * `/proyectos/tienda` y no por eso es parte de su línea de tiempo. Una ruta
 * ausente tampoco prueba pertenencia; incluirla haría que una sesión sin `cwd`
 * apareciera en todos los proyectos que consulten la misma base.
 */
function estaDentroDelProyecto(ruta: string | null, directorio: string): boolean {
  if (ruta === null || ruta.trim() === "") return false;

  const diferencia = relative(resolve(directorio), resolve(ruta));
  return (
    diferencia === "" ||
    (!isAbsolute(diferencia) && diferencia !== ".." && !diferencia.startsWith(`..${sep}`))
  );
}

/** El número de una columna que puede venir nula. */
function n(valor: number | null | undefined): number {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : 0;
}

/**
 * Las sesiones de Hermes que intervinieron en un proyecto.
 *
 * `directory` acota por directorio de trabajo cuando la sesión lo declara —las
 * viejas no lo guardan—, y el ticket se atribuye por el uso de las herramientas
 * del harness. Una base que no se puede abrir —bloqueada, de otra versión— se
 * salta: es la contabilidad de otra herramienta, y no poder leerla no puede
 * romper la línea de tiempo del proyecto.
 */
export function leerSesionesDeHermes(
  directory: string,
  options: {
    readonly home?: string;
    readonly ticketId?: string;
    readonly dias?: number;
  } = {},
): SesionDeHermes[] {
  const home = options.home ?? homedir();
  const dias = options.dias ?? 30;
  const desde = Date.now() - dias * 24 * 60 * 60 * 1000;
  const sesiones: SesionDeHermes[] = [];

  const Abrir = cargarSqlite();
  if (Abrir === null) return [];

  for (const ruta of hermesDbs(home)) {
    let db: BaseDeDatos;
    try {
      // En solo lectura: es la base de otra herramienta y leerla no puede
      // modificarla ni bloquearla.
      db = new Abrir(ruta, { readOnly: true });
    } catch {
      continue;
    }

    try {
      const filas = db
        .prepare(
          `SELECT id, source, title, display_name, model, billing_provider, cwd,
                  git_repo_root, api_call_count, tool_call_count, input_tokens,
                  output_tokens, reasoning_tokens, cache_read_tokens,
                  estimated_cost_usd, actual_cost_usd, cost_status,
                  started_at, ended_at, end_reason
             FROM sessions
            WHERE started_at IS NULL OR started_at >= ?`,
        )
        .all(desde / 1000) as unknown as FilaSesion[];

      for (const fila of filas) {
        const delProyecto =
          estaDentroDelProyecto(fila.cwd, directory) ||
          estaDentroDelProyecto(fila.git_repo_root, directory);
        if (!delProyecto) continue;

        const tickets = ticketsDeSesion(db, fila.id);
        const { ticket, compartida } = atribucionDeSesion(tickets);
        const { mensajes, delHarness } = intervencionesDeSesion(db, fila.id);
        // Al pedir un ticket, una sesión compartida **entra** —trabajó ese
        // ticket— pero marcada: esconderla dejaría la vista diciendo que nadie
        // de Hermes la tocó, y contarla sin marca le adjudicaría a este ticket el
        // gasto de los otros. Entra si lo **trabajó**; haberlo consultado no
        // alcanza, o la vista de un ticket se llenaría con las sesiones que
        // alguna vez lo nombraron.
        if (
          options.ticketId !== undefined &&
          ticket !== options.ticketId &&
          !tickets.some((t) => t.id === options.ticketId && t.trabajado)
        ) {
          continue;
        }

        const estimado = n(fila.estimated_cost_usd);
        const real = n(fila.actual_cost_usd);
        const coste = real > 0 ? real : estimado > 0 ? estimado : null;

        sesiones.push({
          id: fila.id,
          source: "hermes",
          origin: fila.source ?? "",
          title: fila.title ?? fila.display_name ?? "",
          model: fila.model ?? "",
          provider: fila.billing_provider ?? "",
          dbPath: ruta,
          startedAt: n(fila.started_at) * 1000,
          apiCalls: n(fila.api_call_count),
          toolCalls: n(fila.tool_call_count),
          mensajes,
          intervencionesDelHarness: delHarness,
          inputTokens: n(fila.input_tokens),
          outputTokens: n(fila.output_tokens),
          reasoningTokens: n(fila.reasoning_tokens),
          cacheReadTokens: n(fila.cache_read_tokens),
          costUsd: coste,
          ticket,
          tickets,
          compartida,
          failed: (fila.end_reason ?? "").toLowerCase().includes("error"),
        });
      }
    } catch {
      // Una base sin las columnas esperadas —otra versión de Hermes— no aporta
      // nada y tampoco puede tumbar el resto.
    } finally {
      db.close();
    }
  }

  return sesiones.sort((a, b) => b.startedAt - a.startedAt);
}

/** Las herramientas de shell, por las que también viaja una invocación del CLI. */
const HERRAMIENTAS_DE_SHELL: readonly string[] = ["terminal", "shell", "bash", "execute"];

/**
 * `true` si el segmento de un comando invoca el CLI del harness.
 *
 * No se distingue lectura de escritura, y es una decisión con caso real detrás:
 * el validador corrido desde el propio repositorio —`main.js … validate --id X`—
 * es un comando de lectura que **apunta** al ticket, y validar un ticket es
 * trabajar en él. Lo que se abandona del criterio viejo es el grano: el comando
 * responde por los tickets que **nombra su propio segmento** (`;`, `&&`, `|`
 * separan), no por los que el mensaje entero menciona.
 */
export function segmentoInvocaCli(segmento: string): boolean {
  return segmento.match(INVOCACION_DEL_CLI_RE) !== null;
}

/**
 * Las llamadas de un mensaje de Hermes, con su nombre y sus argumentos.
 *
 * Se parsea el texto **crudo** de la base: las comillas escapadas son las que
 * hacen del texto un JSON válido, y desescaparlo primero rompe el parseo —
 * `arguments` queda con llaves sueltas y el arreglo entero deja de leerse. El
 * valor de `arguments`, ya desescapado por el parseo, es donde viaja el ticket.
 * Un `tool_calls` que no es un arreglo —un objeto suelto, texto libre— no
 * produce llamadas: quien llama cuenta sus menciones como texto.
 */
function llamadasDeTexto(texto: string): {
  readonly nombre: string;
  readonly argumentos: string;
}[] {
  try {
    const arreglo = JSON.parse(texto) as unknown;
    if (!Array.isArray(arreglo)) return [];
    const salidas: { nombre: string; argumentos: string }[] = [];
    for (const llamada of arreglo) {
      if (llamada === null || typeof llamada !== "object") continue;
      const funcion = (llamada as Record<string, unknown>)["function"];
      if (funcion === null || typeof funcion !== "object") continue;
      const f = funcion as Record<string, unknown>;
      salidas.push({
        nombre: typeof f["name"] === "string" ? (f["name"] as string) : "",
        argumentos: typeof f["arguments"] === "string" ? (f["arguments"] as string) : "",
      });
    }
    return salidas;
  } catch {
    return [];
  }
}

/**
 * El peso de cada ticket dentro de una sesión, y si se trabajó o solo se miró.
 *
 * Se mira lo que la sesión **hizo**, y el grano es **la llamada**, no el mensaje:
 * un turno de orquestador mezcla la escritura del ticket propio con lecturas que
 * citan otros —el grafo de la feature, los checks de estado—, y atribuir por
 * mensaje le adjudica a cada ticket citado un trabajo que no hubo. Una llamada
 * MCP de escritura marca los tickets de sus argumentos; una invocación CLI marca
 * los del **segmento** escrito del comando (`;`, `&&`, `|` separan); las
 * herramientas ajenas y los comandos de lectura pesan pero no marcan trabajo.
 */
function ticketsDeSesion(db: BaseDeDatos, sessionId: string): TicketDeSesion[] {
  const cuenta = new Map<string, { peso: number; trabajado: boolean }>();
  let filas: { data: string | null; content: string | null }[] = [];
  try {
    filas = db
      .prepare(
        `SELECT tool_calls AS data, content AS content
           FROM messages
          WHERE session_id = ? AND (tool_calls IS NOT NULL OR content IS NOT NULL)`,
      )
      .all(sessionId) as unknown as typeof filas;
  } catch {
    return [];
  }

  const sumar = (id: string, peso: number, trabajado: boolean): void => {
    const actual = cuenta.get(id) ?? { peso: 0, trabajado: false };
    cuenta.set(id, {
      peso: actual.peso + peso,
      trabajado: actual.trabajado || trabajado,
    });
  };

  for (const fila of filas) {
    const llamadas = fila.data ?? "";

    const parseadas = llamadasDeTexto(llamadas);
    for (const llamada of parseadas) {
      const base = nombreDeHerramienta(llamada.nombre);
      if (herramientaDelHarness(base) !== null) {
        // Llamada MCP del harness: el ticket viaja en los argumentos de ESTA
        // llamada, y escribir lo decide esta herramienta y no las hermanas.
        const escribe = HERRAMIENTAS_QUE_ESCRIBEN.includes(base);
        for (const [id, veces] of ticketsDeTexto(llamada.argumentos)) {
          sumar(id, veces * (escribe ? 3 : 1), escribe);
        }
        continue;
      }
      if (!HERRAMIENTAS_DE_SHELL.includes(base)) {
        // Herramienta ajena (read_file, patch…): puede citar tickets, nunca
        // los trabaja.
        for (const [id, veces] of ticketsDeTexto(llamada.argumentos)) {
          sumar(id, veces, false);
        }
        continue;
      }
      // Shell: cada segmento del comando —`;`, `&&`, `|` separan— responde por
      // los tickets que su propio segmento nombra. La escritura del ticket propio
      // deja de arrastrar a los que citan los comandos vecinos de lectura.
      for (const segmento of llamada.argumentos.split(/[;&|]/)) {
        if (!segmentoInvocaCli(segmento)) continue;
        for (const [id, veces] of ticketsDeTexto(segmento)) {
          sumar(id, veces * 3, true);
        }
      }
    }
    // Un `tool_calls` que no se pudo leer como arreglo de llamadas no se
    // descarta: sus menciones pesan como texto, que es lo que eran.
    if (parseadas.length === 0) {
      for (const [id, veces] of ticketsDeTexto(llamadas)) {
        sumar(id, veces, false);
      }
    }

    for (const [id, veces] of ticketsDeTexto(fila.content ?? "")) {
      sumar(id, veces, false);
    }
  }

  return [...cuenta.entries()]
    .map(([id, datos]) => ({ id, peso: datos.peso, trabajado: datos.trabajado }))
    .sort((a, b) => b.peso - a.peso || a.id.localeCompare(b.id));
}

/**
 * Si la sesión tiene un dueño claro, y cuál.
 *
 * Gana el ticket más pesado **si es el único que la sesión trabajó**. Dos tickets
 * escritos por la misma sesión son dos trabajos con un solo gasto, y elegir al más
 * mencionado le adjudicaría a uno el costo del otro: es el caso real que motivó la
 * regla —una sesión de Slack de dos horas y media que movió dos tickets, cuyo
 * costo entero quedó registrado en el primero—. Leer otros diez no la hace
 * compartida: consultar no es trabajar.
 */
function atribucionDeSesion(tickets: readonly TicketDeSesion[]): {
  ticket: string | null;
  compartida: boolean;
} {
  const trabajados = tickets.filter((t) => t.trabajado);
  if (trabajados.length > 1) return { ticket: null, compartida: true };
  if (trabajados.length === 1)
    return { ticket: trabajados[0]?.id ?? null, compartida: false };

  // Ninguna escritura: una sesión de conversación. El más mencionado es lo único
  // que hay, y no se marca compartida porque no hay trabajo que repartir.
  return { ticket: tickets[0]?.id ?? null, compartida: false };
}

/** `true` si el directorio tiene una contabilidad de Hermes que leer. */
export function hayDatosDeHermes(home: string = homedir()): boolean {
  return hermesDbs(home).some((ruta) => {
    try {
      return statSync(ruta).size > 0;
    } catch {
      return false;
    }
  });
}
