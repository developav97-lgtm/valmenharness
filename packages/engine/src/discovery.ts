/**
 * Descubrimiento de tickets en disco.
 *
 * El core no toca el sistema de archivos: esta capa le entrega el texto y las
 * rutas. Separa la política (dónde viven los tickets) del contrato (qué forma
 * tienen), que es lo que permite mover el registro sin tocar el validador.
 *
 * Las rutas son configurables porque un proyecto adoptado puede tener el
 * registro en `docs/tickets/` y un proyecto nuevo en `tickets/`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { leerTextoEnCopia } from "./lectura-texto.js";

import {
  EXIT_SCHEMA,
  fechaCompacta,
  fechaDelDia,
  type YamlMap,
  type YamlValue,
  fail,
  parseYamlSubset,
} from "@valmen/core";
import {
  type ConfigMap,
  type AutonomousConfig,
  type PlaywrightConfig,
  type TestSetupConfig,
  type VerifyDevConfig,
  readAutonomousConfig,
  readAllowedSchemas,
  readGateThresholds,
  readPlanApprovalSources,
  readApprovalAuthorizationSources,
  readAuthorizationModules,
  readQaAuthorizationSources,
  readQaRunAuthorization,
  type ThresholdOverride,
  readPlaywrightConfig,
  readTestSetupConfig,
  readVerifyDevConfig,
} from "@valmen/adapter";

import { git } from "./diff.js";

/** Un ticket leído de disco, con su ruta relativa a la raíz del proyecto. */
export interface LocatedTicket {
  /** Identificador del ticket, tomado del nombre del directorio. */
  readonly id: string;
  /** Ruta absoluta del `ticket.md`. */
  readonly absolutePath: string;
  /** Ruta relativa a la raíz del proyecto, con separadores POSIX. */
  readonly relativePath: string;
  /** Contenido íntegro del archivo. */
  readonly text: string;
}

/**
 * Rutas del registro de tickets.
 *
 * `root` es la raíz del proyecto; `ticketsDir` es relativa a ella.
 */
export interface RegistryPaths {
  readonly root: string;
  readonly ticketsDir: string;
}

/** Rutas por defecto: el proyecto gestionado con el harness. */
export function defaultPaths(root: string): RegistryPaths {
  return { root, ticketsDir: "tickets" };
}

/** Rutas del layout anterior, el que usa un proyecto adoptado sin migrar. */
export function legacyPaths(root: string): RegistryPaths {
  return { root, ticketsDir: "docs/tickets" };
}

/**
 * Elige el directorio del registro mirando el proyecto.
 *
 * Se prefiere `docs/tickets` si ya existe: un proyecto adoptado no debe tener que
 * mover su registro para empezar a usar el harness. Vive aquí, y no en el
 * adaptador, porque es una decisión sobre el registro —el adaptador proyecta
 * configuración a archivos de agentes y no tiene por qué saber dónde viven los
 * tickets—. Mission Control la usa para no hardcodear `tickets/` y mostrar el
 * registro vacío en un proyecto adoptado.
 */
export function chooseTicketsDir(root: string): string {
  const anterior = join(root, "docs", "tickets");
  const nuevo = join(root, "tickets");

  // Primero se busca **dónde hay tickets**, y solo después dónde hay un
  // directorio. La diferencia importa: un `docs/tickets` vacío —creado por error
  // o dejado por una prueba— desviaba el registro al layout anterior en silencio,
  // y el harness mostraba un registro vacío con los tickets a la vista.
  if (contieneTickets(anterior)) return "docs/tickets";
  if (contieneTickets(nuevo)) return "tickets";

  if (existsSync(anterior)) return "docs/tickets";
  if (existsSync(nuevo)) return "tickets";
  return "tickets";
}

/**
 * Una lista de textos declarada en `.valmen/config.yaml`.
 *
 * Es la forma que tienen las declaraciones del proyecto que el motor necesita
 * leer —qué comandos puede correr, qué documentos son su memoria— y estaba
 * escrita dos veces: una por lista. Dos lectores del mismo archivo se separan, y
 * el que se separa es el que deja de ver una clave que sí está.
 *
 * Sin archivo, sin la clave, o con un archivo que no parsea, devuelve vacío: no es
 * un fallo del motor, y quien pregunte decide qué hacer con la ausencia.
 */
export function configList(root: string, clave: string): string[] {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return [];
  }

  let documento: YamlValue;
  try {
    documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
  } catch {
    return [];
  }

  if (typeof documento !== "object" || Array.isArray(documento)) return [];
  const lista = (documento as YamlMap)[clave];
  if (!Array.isArray(lista)) return [];
  return lista.filter((entrada): entrada is string => typeof entrada === "string");
}

/**
 * Cuánto se espera a un comando de verificación declarado en un criterio.
 *
 * El tope por defecto son 30 segundos, que alcanzan para un test unitario y no
 * para lo que tarda una suite dentro de `docker compose` —el primer proyecto real
 * que usó el gate mecánico con contenedores lo pasó y el gate respondió «El
 * comando "docker" superó el tiempo máximo de 30000 ms»—. El proyecto lo declara
 * en `test-timeout` (segundos), y sin esa clave se mantiene el valor de siempre.
 */
export function testTimeout(root: string): number {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return POR_DEFECTO;
  }

  let documento: YamlValue;
  try {
    documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
  } catch {
    return POR_DEFECTO;
  }
  if (typeof documento !== "object" || Array.isArray(documento)) return POR_DEFECTO;

  const bruto = (documento as YamlMap)["test-timeout"];
  const segundos = typeof bruto === "number" ? bruto : Number.parseInt(String(bruto), 10);
  if (!Number.isFinite(segundos) || segundos <= 0) return POR_DEFECTO;
  return Math.round(segundos * 1000);
}

/** El tope de siempre para un comando de verificación: 30 segundos. */
const POR_DEFECTO = 30_000;

/**
 * La capacidad de pruebas de interfaz declarada por el proyecto, o `null`.
 *
 * Vive junto a los otros lectores del mismo archivo —`configList` y
 * `testTimeout`— para que no aparezca un tercer parser de `config.yaml`: el
 * análisis del submapa lo hace `readPlaywrightConfig` en el adaptador, con el
 * mismo parser estricto que el resto. A diferencia de los otros dos, una sección
 * mal formada **no se interpreta**: `readPlaywrightConfig` falla y el error sube,
 * porque interpretar «casi bien» una capacidad es resolver algo distinto de lo
 * que el proyecto escribió.
 */
export function playwrightConfig(root: string): PlaywrightConfig | null {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return null;
  }

  const documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
  if (typeof documento !== "object" || Array.isArray(documento)) return null;
  return readPlaywrightConfig(documento as ConfigMap);
}

/**
 * ¿El proyecto exige la revisión del diff para entregar? (`code-review: exigida`, R-REV-004)
 *
 * La clave se lee del árbol de trabajo **y** del `HEAD`, y basta que una diga `exigida`: quitarla
 * sin commitear, o romper el YAML, no apaga la exigencia; apagarla es un commit. Del `HEAD` se lee
 * `./.valmen/config.yaml` —la forma relativa resuelve desde la raíz del proyecto y no desde el
 * tope del repositorio, que en un subdirectorio sería otro archivo—. Un archivo ausente, un YAML
 * que no parsea o un `git` que falla cuentan como «no lo dice»: no lanza.
 */
export function codeReviewExigida(root: string): boolean {
  const exige = (texto: string | null): boolean => {
    if (texto === null) return false;
    try {
      const documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
      return (
        typeof documento === "object" &&
        !Array.isArray(documento) &&
        (documento as YamlMap)["code-review"] === "exigida"
      );
    } catch {
      return false;
    }
  };
  let arbol: string | null = null;
  try {
    arbol = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    arbol = null;
  }
  return exige(arbol) || exige(git(root, ["show", "HEAD:./.valmen/config.yaml"]));
}

/** Lee `config.yaml` del proyecto como mapa, o `null` si no existe o la raíz no es un mapa. */
function configDelProyecto(root: string): ConfigMap | null {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return null;
  }
  const documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
  if (typeof documento !== "object" || Array.isArray(documento)) return null;
  return documento as ConfigMap;
}

/** La preparación del ambiente de pruebas declarada por el proyecto, o `null`. */
export function testSetupConfig(root: string): TestSetupConfig | null {
  const config = configDelProyecto(root);
  return config === null ? null : readTestSetupConfig(config);
}

/** Los esquemas contra los que el proyecto permite migrar; vacía si no los declara. */
export function allowedSchemas(root: string): string[] {
  const config = configDelProyecto(root);
  return config === null ? [] : readAllowedSchemas(config);
}

/** Los umbrales que el proyecto declara por compuerta, evaluador y proposición; vacía si no declara. */
export function gateThresholds(root: string): readonly ThresholdOverride[] {
  const config = configDelProyecto(root);
  return config === null
    ? []
    : readGateThresholds(config, ["analysis", "plan", "qa-mechanical"]);
}

/** Las fuentes desde las que el proyecto acepta aprobar un plan. */
export function planApprovalSources(root: string): readonly string[] {
  const config = configDelProyecto(root);
  return readPlanApprovalSources(config ?? {});
}

/** Los canales desde los que se acepta crear o revocar una autorización de aprobación. */
export function approvalAuthorizationSources(root: string): readonly string[] {
  return readApprovalAuthorizationSources(configDelProyecto(root) ?? {});
}

/** Los módulos que el proyecto declara para la pantalla de autorizaciones, o `null` si ofrece los del registro. */
export function authorizationModules(root: string): readonly string[] | null {
  return readAuthorizationModules(configDelProyecto(root) ?? {});
}

/** Los canales desde los que se acepta crear o revocar una autorización de QA. */
export function qaAuthorizationSources(root: string): readonly string[] {
  return readQaAuthorizationSources(configDelProyecto(root) ?? {});
}

/** Si la persona declaró `qa-run-authorization: true` en `.valmen/config.yaml` (POINT-001). */
export function qaRunAuthorizationDeclarada(root: string): boolean {
  return readQaRunAuthorization(configDelProyecto(root) ?? {});
}

/** El ambiente desplegado que respalda criterios `verify: dev`, o `null`. */
export function verifyDevConfig(root: string): VerifyDevConfig | null {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return null;
  }

  const documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
  if (typeof documento !== "object" || Array.isArray(documento)) return null;
  return readVerifyDevConfig(documento as ConfigMap);
}

/**
 * La zona horaria del proyecto (`time-zone` de `.valmen/config.yaml`, IANA) con la que se nombra
 * la jornada del día (R-LIM-002). Sin la clave, o sin config, es `"UTC"`: el nombre de siempre.
 * Una zona que `Intl` no reconoce falla al leerla, en vez de nombrar en UTC sin decirlo.
 */
export function zonaDelProyecto(root: string): string {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return "UTC";
  }
  const documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
  if (typeof documento !== "object" || Array.isArray(documento)) return "UTC";
  const bruto = (documento as YamlMap)["time-zone"];
  if (bruto === undefined || bruto === null || String(bruto).trim() === "") return "UTC";
  const zona = String(bruto).trim();
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zona }).format(0);
  } catch {
    fail(
      `config.yaml: "time-zone" no es una zona horaria IANA reconocida («${zona}»); ` +
        "use, por ejemplo, America/Bogota, o quite la clave para nombrar la jornada en UTC.",
      EXIT_SCHEMA,
    );
  }
  return zona;
}

/**
 * El día de `ahora` en la zona del proyecto, como `AAAA-MM-DD` (R-FEC-001).
 *
 * Es lo que escribe el registro cuando anota una fecha de día: eventos, `created`, aprendizajes,
 * estándares. Los instantes (`at`, `usedAt`…) no pasan por acá: siguen en ISO UTC (R-FEC-002).
 */
export function fechaLocal(root: string, ahora: Date): string {
  return fechaDelDia(ahora, zonaDelProyecto(root));
}

/** Lo mismo que {@link fechaLocal}, como `AAAAMMDD`: la forma que llevan los ids. */
export function fechaLocalCompacta(root: string, ahora: Date): string {
  return fechaCompacta(ahora, zonaDelProyecto(root));
}

/** Política declarada para ejecutores autónomos, apagada si falta la sección. */
export function autonomousConfig(root: string): AutonomousConfig {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return readAutonomousConfig({});
  }
  const documento = parseYamlSubset(texto, { fileName: ".valmen/config.yaml" });
  if (typeof documento !== "object" || Array.isArray(documento))
    return readAutonomousConfig({});
  return readAutonomousConfig(documento as ConfigMap);
}

/** `true` si el directorio tiene al menos un `ticket.md` en su segundo nivel. */
function contieneTickets(base: string): boolean {
  let anios: string[];
  try {
    anios = readdirSync(base);
  } catch {
    return false;
  }
  for (const anio of anios) {
    let ids: string[];
    try {
      ids = readdirSync(join(base, anio));
    } catch {
      continue;
    }
    for (const id of ids) {
      if (existsSync(join(base, anio, id, "ticket.md"))) return true;
    }
  }
  return false;
}

/**
 * Rutas del registro para un proyecto, detectando el layout.
 *
 * Es lo que permite que `valmen serve` funcione sobre un proyecto adoptado sin
 * que nadie tenga que recordar `--legacy-layout`.
 */
export function choosePaths(root: string): RegistryPaths {
  return { root, ticketsDir: chooseTicketsDir(root) };
}

/** Ruta absoluta del directorio de tickets. */
export function ticketsPath(paths: RegistryPaths): string {
  return join(paths.root, paths.ticketsDir);
}

/** Ruta del índice derivado. */
export function indexPath(paths: RegistryPaths): string {
  return join(ticketsPath(paths), "index.md");
}

/** Convierte una ruta absoluta en relativa a la raíz, con separadores POSIX. */
export function toRelative(paths: RegistryPaths, absolute: string): string {
  return relative(paths.root, absolute).split(sep).join("/");
}

/**
 * Comprueba que una ruta no contenga enlaces simbólicos.
 *
 * El registro de tickets es append-only y auditable: un enlace simbólico
 * permitiría que un ticket apunte fuera del repositorio y rompería esa
 * garantía. El CLI de referencia lo rechaza y el harness conserva la regla.
 */
function assertNoSymlink(paths: RegistryPaths, absolute: string): void {
  try {
    if (statSync(absolute).isSymbolicLink()) {
      fail("La ruta canónica contiene un enlace simbólico.");
    }
  } catch {
    // Si no existe, el error lo reporta quien intenta leerlo.
  }
}

/**
 * Recorre el registro y devuelve todos los `ticket.md` encontrados.
 *
 * El orden es por ruta relativa como texto, para que dos ejecuciones produzcan
 * siempre la misma salida. Sin esa garantía, un índice generado no sería
 * reproducible y el check de frescura daría falsos positivos.
 */
export function findAllTickets(
  paths: RegistryPaths,
  opciones: { readonly copia?: boolean } = {},
): LocatedTicket[] {
  const base = ticketsPath(paths);

  let years: string[] = [];
  try {
    years = readdirSync(base);
  } catch {
    fail(`No se encontró el directorio de tickets: ${paths.ticketsDir}`);
  }

  const found: LocatedTicket[] = [];

  for (const year of years) {
    const yearPath = join(base, year);
    if (!statSync(yearPath).isDirectory()) continue;

    for (const id of readdirSync(yearPath)) {
      const ticketDir = join(yearPath, id);
      if (!statSync(ticketDir).isDirectory()) continue;

      const file = join(ticketDir, "ticket.md");
      let text: string;
      try {
        const info = statSync(file);
        if (info.isSymbolicLink()) {
          fail(`El ticket ${id} es un enlace simbólico no permitido.`);
        }
        if (!info.isFile()) continue;
        text = opciones.copia === true ? leerTextoEnCopia(file) : readFileSync(file, "utf8");
      } catch {
        continue;
      }

      found.push({
        id,
        absolutePath: file,
        relativePath: toRelative(paths, file),
        text,
      });
    }
  }

  found.sort((a, b) =>
    a.relativePath < b.relativePath ? -1 : a.relativePath > b.relativePath ? 1 : 0,
  );
  return found;
}

/** Localiza un ticket por identificador. */
export function findTicket(paths: RegistryPaths, id: string): LocatedTicket | undefined {
  const year = id.slice(-8, -4);
  const file = join(ticketsPath(paths), year, id, "ticket.md");
  assertNoSymlink(paths, file);
  try {
    if (!statSync(file).isFile()) return undefined;
    return {
      id,
      absolutePath: file,
      relativePath: toRelative(paths, file),
      text: readFileSync(file, "utf8"),
    };
  } catch {
    return undefined;
  }
}

export { EXIT_SCHEMA };
