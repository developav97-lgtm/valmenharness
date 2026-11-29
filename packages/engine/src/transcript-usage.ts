/**
 * El consumo de un subagente de Claude Code, leído de su transcripción
 * (`<madre>/subagents/agent-<id>.jsonl`), con la misma regla que la foto del cierre:
 * un mensaje cuenta una vez por `message.id` (el máximo de cada campo), el modelo
 * `<synthetic>` no tiene gasto y una línea cortada no se lee. Puro salvo la búsqueda
 * en disco de `resolveSubagentTranscript`.
 */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

import { fail } from "@valmen/core";

/** Los contadores de tokens de una sesión, separados como los separa cada origen. */
export interface TokenCounts {
  readonly input: number;
  readonly cacheWrite: number;
  readonly cacheRead: number;
  readonly output: number;
  readonly reasoning: number;
}

/**
 * El total de tokens: entrada + escritura de caché + lectura de caché + salida
 * (+ razonamiento cuando el origen lo separa). La única fórmula del harness.
 */
export function totalTokens(c: TokenCounts): number {
  return c.input + c.cacheWrite + c.cacheRead + c.output + c.reasoning;
}

/** Los contadores de un modelo dentro de una transcripción. */
export interface TranscriptModelUsage extends TokenCounts {
  readonly model: string;
}

/** Lo que una transcripción dice haber gastado. */
export interface TranscriptUsage {
  /** Un renglón por modelo, en el orden en que aparecen. */
  readonly perModel: readonly TranscriptModelUsage[];
  readonly total: TokenCounts;
  /** El modelo que más salida produjo; `null` si no hubo mensajes con uso. */
  readonly mainModel: string | null;
}

function numero(valor: unknown): number {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : 0;
}

function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null;
}

/** Suma el uso de los mensajes únicos del asistente de una transcripción. */
export function usageFromTranscript(contenido: string): TranscriptUsage {
  const mensajes = new Map<
    string,
    { model: string; input: number; cacheWrite: number; cacheRead: number; output: number }
  >();
  let sinId = 0;

  for (const linea of contenido.split("\n")) {
    if (linea.trim() === "") continue;
    let evento: Record<string, unknown> | null;
    try {
      evento = objeto(JSON.parse(linea));
    } catch {
      continue;
    }
    if (evento === null || evento["type"] !== "assistant") continue;
    const mensaje = objeto(evento["message"]);
    if (mensaje === null) continue;
    const modelo = typeof mensaje["model"] === "string" ? mensaje["model"] : "";
    if (modelo === "<synthetic>") continue;

    const clave =
      typeof mensaje["id"] === "string"
        ? mensaje["id"]
        : `${typeof evento["uuid"] === "string" ? evento["uuid"] : "sin-id"}:${(sinId += 1)}`;
    const uso = objeto(mensaje["usage"]) ?? {};
    const previo = mensajes.get(clave);
    mensajes.set(clave, {
      model: modelo !== "" ? modelo : (previo?.model ?? ""),
      input: Math.max(previo?.input ?? 0, numero(uso["input_tokens"])),
      cacheWrite: Math.max(
        previo?.cacheWrite ?? 0,
        numero(uso["cache_creation_input_tokens"]),
      ),
      cacheRead: Math.max(previo?.cacheRead ?? 0, numero(uso["cache_read_input_tokens"])),
      output: Math.max(previo?.output ?? 0, numero(uso["output_tokens"])),
    });
  }

  const porModelo = new Map<
    string,
    { -readonly [K in keyof TranscriptModelUsage]: TranscriptModelUsage[K] }
  >();
  for (const mensaje of mensajes.values()) {
    const acumulado = porModelo.get(mensaje.model) ?? {
      model: mensaje.model,
      input: 0,
      cacheWrite: 0,
      cacheRead: 0,
      output: 0,
      reasoning: 0,
    };
    acumulado.input += mensaje.input;
    acumulado.cacheWrite += mensaje.cacheWrite;
    acumulado.cacheRead += mensaje.cacheRead;
    acumulado.output += mensaje.output;
    porModelo.set(mensaje.model, acumulado);
  }

  const perModel = [...porModelo.values()];
  const suma = (campo: keyof TokenCounts): number =>
    perModel.reduce((acumulado, m) => acumulado + m[campo], 0);
  const principal = perModel.reduce<TranscriptModelUsage | null>(
    (mejor, m) => (mejor === null || m.output > mejor.output ? m : mejor),
    null,
  );
  return {
    perModel,
    total: {
      input: suma("input"),
      cacheWrite: suma("cacheWrite"),
      cacheRead: suma("cacheRead"),
      output: suma("output"),
      reasoning: 0,
    },
    mainModel: principal === null || principal.model === "" ? null : principal.model,
  };
}

/** La transcripción de un subagente ya resuelta. */
export interface SubagentTranscript {
  readonly path: string;
  /** El identificador de la sesión madre (la carpeta que contiene `subagents/`). */
  readonly parentId: string;
  /** El identificador del subagente, sin el prefijo `agent-`. */
  readonly agentId: string;
  /** `<madre>/agent-<id>`: la referencia con la que se registra el consumo. */
  readonly reference: string;
}

const FORMA = "<…>/<madre>/subagents/agent-<id>.jsonl";
const IDENTIFICADOR = /^[A-Za-z0-9_-]+$/;

function deRuta(ruta: string): SubagentTranscript | null {
  const nombre = basename(ruta);
  const coincide = /^agent-([A-Za-z0-9_-]+)\.jsonl$/.exec(nombre);
  const carpeta = dirname(ruta);
  if (coincide === null || basename(carpeta) !== "subagents") return null;
  const parentId = basename(dirname(carpeta));
  if (parentId === "" || parentId === "." || parentId === "/") return null;
  const agentId = coincide[1] as string;
  return { path: ruta, parentId, agentId, reference: `${parentId}/agent-${agentId}` };
}

/**
 * Resuelve la transcripción de un subagente, por su ruta o por su identificador.
 *
 * Con la ruta acepta solo la forma `<…>/<madre>/subagents/agent-<id>.jsonl`: cualquier otra no es de un subagente y su
 * número no se puede atribuir. Con el identificador (con o sin el prefijo `agent-`) la
 * busca en `<home>/.claude/projects/<proyecto>/<madre>/subagents/` y exige que haya
 * exactamente una.
 */
export function resolveSubagentTranscript(opciones: {
  readonly transcript?: string | undefined;
  readonly subagentId?: string | undefined;
  readonly home?: string | undefined;
}): SubagentTranscript {
  if (opciones.transcript !== undefined && opciones.subagentId !== undefined) {
    fail(
      "Indica la transcripción del subagente con --transcript o con --subagent-id, no con las dos.",
    );
  }

  if (opciones.transcript !== undefined) {
    const encontrada = deRuta(opciones.transcript);
    if (encontrada === null) {
      fail(
        `--transcript debe ser la transcripción de un subagente (${FORMA}): ` +
          `«${opciones.transcript}» no lo es.`,
      );
    }
    if (!existsSync(encontrada.path)) {
      fail(`La transcripción del subagente no existe: ${encontrada.path}`);
    }
    return encontrada;
  }

  const pedido = opciones.subagentId ?? "";
  const agentId = pedido.replace(/^agent-/, "");
  if (!IDENTIFICADOR.test(agentId)) {
    fail(`--subagent-id «${pedido}» no es un identificador de subagente válido.`);
  }
  const proyectos = join(opciones.home ?? homedir(), ".claude", "projects");
  const candidatas: string[] = [];
  const hijos = (ruta: string): string[] => {
    try {
      return readdirSync(ruta);
    } catch {
      return [];
    }
  };
  for (const proyecto of hijos(proyectos)) {
    for (const madre of hijos(join(proyectos, proyecto))) {
      const ruta = join(proyectos, proyecto, madre, "subagents", `agent-${agentId}.jsonl`);
      if (existsSync(ruta)) candidatas.push(ruta);
    }
  }
  if (candidatas.length !== 1) {
    fail(
      candidatas.length === 0
        ? `No hay transcripción del subagente «${agentId}» bajo ${proyectos}. ` +
            "Pasa la ruta con --transcript."
        : `Hay ${candidatas.length} transcripciones del subagente «${agentId}» bajo ${proyectos}: ` +
            `${candidatas.join(", ")}. Pasa la ruta con --transcript.`,
    );
  }
  return deRuta(candidatas[0] as string) as SubagentTranscript;
}

/** La transcripción de la sesión madre (la orquestadora) ya resuelta. */
export interface SessionTranscript {
  /** La ruta del archivo, o `null` cuando solo se conoce el identificador y no hay archivo. */
  readonly path: string | null;
  /** El identificador de la sesión: el nombre del archivo sin `.jsonl`. */
  readonly sessionId: string;
  /** Por qué no hay archivo; solo con `path` en `null`. */
  readonly motivo?: string;
}

/**
 * Resuelve la transcripción de la sesión que orquesta, por su ruta o por su identificador.
 *
 * Con la ruta acepta un `<…>/<id>.jsonl` que exista y que no sea de un subagente. Con el
 * identificador lo busca en `<home>/.claude/projects/<proyecto>/<id>.jsonl`: con una sola la devuelve, sin
 * ninguna devuelve `path: null` y el motivo (el consumo queda `manual:`), con varias falla.
 */
export function resolveSessionTranscript(opciones: {
  readonly transcript?: string | undefined;
  readonly sessionId?: string | undefined;
  readonly home?: string | undefined;
}): SessionTranscript {
  if (opciones.transcript !== undefined && opciones.sessionId !== undefined) {
    fail(
      "Indica la transcripción de la sesión con --transcript o con --session-id, no con las dos.",
    );
  }
  if (opciones.transcript !== undefined) {
    const ruta = opciones.transcript;
    if (basename(dirname(ruta)) === "subagents" || /^agent-/.test(basename(ruta))) {
      fail(
        `--transcript «${ruta}» es la transcripción de un subagente, no la de la sesión que ` +
          "orquesta (<…>/<sesión>.jsonl).",
      );
    }
    const coincide = /^([A-Za-z0-9_-]+)\.jsonl$/.exec(basename(ruta));
    if (coincide === null) {
      fail(`--transcript debe ser un archivo <…>/<sesión>.jsonl: «${ruta}» no lo es.`);
    }
    if (!existsSync(ruta)) fail(`La transcripción de la sesión no existe: ${ruta}`);
    return { path: ruta, sessionId: (coincide as RegExpExecArray)[1] as string };
  }

  const sessionId = opciones.sessionId ?? "";
  if (!IDENTIFICADOR.test(sessionId)) {
    fail(`--session-id «${sessionId}» no es un identificador de sesión válido.`);
  }
  const proyectos = join(opciones.home ?? homedir(), ".claude", "projects");
  const candidatas: string[] = [];
  let carpetas: string[] = [];
  try {
    carpetas = readdirSync(proyectos);
  } catch {
    carpetas = [];
  }
  for (const carpeta of carpetas) {
    const ruta = join(proyectos, carpeta, `${sessionId}.jsonl`);
    if (existsSync(ruta)) candidatas.push(ruta);
  }
  if (candidatas.length > 1) {
    fail(
      `Hay ${candidatas.length} transcripciones de la sesión «${sessionId}» bajo ${proyectos}: ` +
        `${candidatas.join(", ")}. Pasa la ruta con --transcript.`,
    );
  }
  if (candidatas.length === 0) {
    return {
      path: null,
      sessionId,
      motivo: `no hay transcripción de la sesión ${sessionId} bajo ${proyectos}`,
    };
  }
  return { path: candidatas[0] as string, sessionId };
}
