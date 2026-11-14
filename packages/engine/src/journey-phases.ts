/**
 * El registro por fase de las sesiones del agente de la jornada (R-JORN-006).
 *
 * Una jornada lanza varias sesiones por ticket —preparación y ejecución— y no cuestan igual.
 * Para saber cuánto pesa cada fase hace falta que cada sesión deje lo que el motor **sabe**:
 * ticket, fase, ejecutor, modelo, esfuerzo, de dónde salió el modelo, cuánto duró y cómo
 * terminó. El costo en dólares no lo mide el harness —lo reportan los clientes y se une por
 * la referencia de sesión—, así que aquí no se inventa un número: el parte diario lo une.
 *
 * Es un archivo append-only, un renglón por sesión; un renglón truncado no borra los demás.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { parseTicket } from "@valmen/core";
import {
  type DespachoDeFase,
  FASES_DEL_AGENTE,
  type FaseDelAgente,
  type ModeloDeFase,
  despachoDeFase,
  mismoModelo,
  modeloDeFase,
  parseConfig,
  readExecutionCapabilities,
  rutasDelProyecto,
} from "@valmen/adapter";

import { ticketPathFor } from "./create.js";
import { type RegistryPaths, autonomousConfig } from "./discovery.js";
import { fasesPorTicket } from "./fases.js";

export interface RegistroDeFase {
  readonly kind: "journey-phase";
  readonly version: 1;
  readonly ticketId: string;
  readonly fase: FaseDelAgente;
  readonly ejecutor: string;
  /** El modelo que el harness pidió (declarado por el despacho). */
  readonly modelo: string;
  /** El modelo que el cliente reportó haber usado; `null` = sin reportar. */
  readonly modeloUsado: string | null;
  /** ¿El usado es el declarado? `null` si el cliente no reportó el modelo. */
  readonly coincide: boolean | null;
  /** El costo que reportó el cliente (equivalente, no factura); `null` = sin reportar. */
  readonly costeUsd: number | null;
  readonly esfuerzo: string;
  /** De dónde salió el modelo: el rol de la fase o la política, y el motivo. */
  readonly origenDelModelo: string;
  readonly duracionMs: number;
  readonly resultado: string;
  readonly registradoEn: string;
  /** Cuándo empezó la fase; `null` en una fila anterior, que no lo guardaba. */
  readonly inicio: string | null;
  /** Cuándo terminó la fase; `null` en una fila anterior. */
  readonly fin: string | null;
  /** «medida» si el motor la midió con las marcas del ticket; «declarada» si alguien la dijo. */
  readonly medicion: "medida" | "declarada";
  /** De dónde salió el inicio de una fila medida; `null` si no se midió. */
  readonly origenDelInicio: string | null;
}

/** La marca que deja `valmen delegation start`: la hora en que un subagente o una sesión empezó. */
export interface MarcaDeInicioDeFase {
  readonly kind: "journey-phase-start";
  readonly version: 1;
  readonly ticketId: string;
  readonly fase: FaseDelAgente;
  readonly at: string;
}

export function fasesPath(root: string): string {
  return join(root, ".valmen", "journeys", "fases.jsonl");
}

/** Anexa el registro de una sesión. */
export function registrarFase(
  root: string,
  registro: Omit<
    RegistroDeFase,
    | "kind"
    | "version"
    | "registradoEn"
    | "modeloUsado"
    | "coincide"
    | "costeUsd"
    | "inicio"
    | "fin"
    | "medicion"
    | "origenDelInicio"
  > & {
    readonly registradoEn?: string;
    readonly modeloUsado?: string | null;
    readonly costeUsd?: number | null;
    readonly inicio?: string | null;
    readonly fin?: string | null;
    readonly medicion?: "medida" | "declarada";
    readonly origenDelInicio?: string | null;
  },
): RegistroDeFase {
  if (!(FASES_DEL_AGENTE as readonly string[]).includes(registro.fase)) {
    throw new Error(`Fase desconocida: ${registro.fase}.`);
  }
  const modeloUsado = registro.modeloUsado ?? null;
  const registradoEn = registro.registradoEn ?? new Date().toISOString();
  const fin = registro.fin ?? registradoEn;
  const finMs = Date.parse(fin);
  const completo: RegistroDeFase = {
    kind: "journey-phase",
    version: 1,
    ...registro,
    modeloUsado,
    coincide: modeloUsado === null ? null : mismoModelo(modeloUsado, registro.modelo),
    costeUsd: registro.costeUsd ?? null,
    registradoEn,
    fin,
    inicio:
      registro.inicio ??
      (Number.isNaN(finMs) ? null : new Date(finMs - registro.duracionMs).toISOString()),
    medicion:
      registro.medicion ?? (registro.resultado === "declarado" ? "declarada" : "medida"),
    origenDelInicio: registro.origenDelInicio ?? null,
  };
  const ruta = fasesPath(root);
  mkdirSync(dirname(ruta), { recursive: true });
  appendFileSync(ruta, `${JSON.stringify(completo)}\n`, "utf8");
  return completo;
}

/** Lee todos los registros; un renglón ilegible se ignora. */
export function leerFases(root: string): RegistroDeFase[] {
  const ruta = fasesPath(root);
  if (!existsSync(ruta)) return [];
  const registros: RegistroDeFase[] = [];
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    if (linea.trim() === "") continue;
    try {
      const valor = JSON.parse(linea) as Partial<RegistroDeFase>;
      if (
        valor.kind === "journey-phase" &&
        valor.version === 1 &&
        typeof valor.ticketId === "string"
      ) {
        // Un renglón anterior no trae los campos nuevos: se lee como «sin reportar».
        registros.push({
          ...(valor as RegistroDeFase),
          modeloUsado: typeof valor.modeloUsado === "string" ? valor.modeloUsado : null,
          coincide: typeof valor.coincide === "boolean" ? valor.coincide : null,
          costeUsd: typeof valor.costeUsd === "number" ? valor.costeUsd : null,
          inicio: typeof valor.inicio === "string" ? valor.inicio : null,
          fin: typeof valor.fin === "string" ? valor.fin : null,
          medicion:
            valor.medicion === "medida" || valor.medicion === "declarada"
              ? valor.medicion
              : valor.resultado === "declarado"
                ? "declarada"
                : "medida",
          origenDelInicio:
            typeof valor.origenDelInicio === "string" ? valor.origenDelInicio : null,
        });
      }
    } catch {
      // Un renglón truncado no borra los hechos anteriores.
    }
  }
  return registros;
}

/**
 * El modelo con el que se lanza el ejecutor de una fase, resuelto por el enrutamiento del
 * proyecto y el ejecutor de su política; `null` si la autonomía no declara ejecutor.
 */
export function resolverModeloDeFase(
  root: string,
  fase: FaseDelAgente,
  tipo?: string,
): ModeloDeFase | null {
  const politica = autonomousConfig(root);
  if (politica.executor === null) return null;
  return modeloDeFase(
    rutasDelProyecto(root, {
      ejecutor: politica.executor.id,
      ...(tipo === undefined ? {} : { tipo }),
    }),
    fase,
    politica.executor,
  );
}

/**
 * El despacho de una fase (R-PERF-004): ejecutor del proveedor del perfil, su modelo, y la
 * comprobación contra `execution.dispatch-executors` en el momento de lanzar. `null` si la
 * autonomía no declara ejecutor.
 */
export function resolverDespachoDeFase(
  root: string,
  fase: FaseDelAgente,
  tipo?: string,
): DespachoDeFase | null {
  const politica = autonomousConfig(root);
  if (politica.executor === null) return null;
  const ruta = join(root, ".valmen", "config.yaml");
  const autorizados = existsSync(ruta)
    ? readExecutionCapabilities(parseConfig(readFileSync(ruta, "utf8"))).dispatchExecutors
    : [];
  return despachoDeFase(
    rutasDelProyecto(root, {
      ejecutor: politica.executor.id,
      ...(tipo === undefined ? {} : { tipo }),
    }),
    fase,
    politica.executor,
    autorizados,
  );
}

/** Anexa la marca de inicio de una fase: lo que `valmen delegation start` deja al empezar. */
export function registrarInicioDeFase(
  root: string,
  marca: { readonly ticketId: string; readonly fase: string; readonly at: string },
): MarcaDeInicioDeFase {
  if (!(FASES_DEL_AGENTE as readonly string[]).includes(marca.fase)) {
    throw new Error(`Fase desconocida: ${marca.fase}.`);
  }
  if (Number.isNaN(Date.parse(marca.at))) {
    throw new Error(`Hora de inicio ilegible: ${marca.at}.`);
  }
  const completa: MarcaDeInicioDeFase = {
    kind: "journey-phase-start",
    version: 1,
    ticketId: marca.ticketId,
    fase: marca.fase as FaseDelAgente,
    at: marca.at,
  };
  const ruta = fasesPath(root);
  mkdirSync(dirname(ruta), { recursive: true });
  appendFileSync(ruta, `${JSON.stringify(completa)}\n`, "utf8");
  return completa;
}

/** Las marcas de inicio del archivo; un renglón ilegible o de otra clase se ignora. */
function leerMarcasDeInicio(root: string): MarcaDeInicioDeFase[] {
  const ruta = fasesPath(root);
  if (!existsSync(ruta)) return [];
  const marcas: MarcaDeInicioDeFase[] = [];
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    if (linea.trim() === "") continue;
    try {
      const valor = JSON.parse(linea) as Partial<MarcaDeInicioDeFase>;
      if (
        valor.kind === "journey-phase-start" &&
        typeof valor.ticketId === "string" &&
        typeof valor.fase === "string" &&
        typeof valor.at === "string"
      ) {
        marcas.push(valor as MarcaDeInicioDeFase);
      }
    } catch {
      // Un renglón truncado no borra los hechos anteriores.
    }
  }
  return marcas;
}

const FASE_QUE_CIERRA: Readonly<Record<string, FaseDelAgente>> = {
  analyzed: "analysis",
  planned: "plan",
  awaiting_user_tests: "implementation",
};

export interface CierreDeFase {
  readonly root: string;
  readonly ticketId: string;
  /** El texto del ticket **ya movido**: su último evento es la transición que cierra la fase. */
  readonly ticketText: string;
  /** El estado al que acaba de pasar el ticket. */
  readonly to: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly ahora?: () => Date;
}

/**
 * La fila medida de la fase que una transición acaba de cerrar (R-MED-001).
 *
 * `analyzed` cierra el análisis, `planned` el plan y `awaiting_user_tests` la implementación.
 * La duración sale de las marcas del ticket —las mismas que la línea de fases—: el inicio es la
 * última marca de `valmen delegation start` dentro del tramo, o la apertura del tramo; el fin, la
 * transición de ahora. Un hueco no se rellena: sin hora en alguna punta no se escribe nada.
 * Con `VALMEN_UNATTENDED` la sesión es de un ejecutor que ya deja su propia fila.
 */
export function registrarFaseDeCierre(req: CierreDeFase): RegistroDeFase | null {
  const fase = FASE_QUE_CIERRA[req.to];
  if (fase === undefined) return null;
  const sinPersona = req.env["VALMEN_UNATTENDED"];
  if (sinPersona !== undefined && sinPersona !== "") return null;

  const tramos = fasesPorTicket(parseTicket(req.ticketText).blocks["Eventos"]);
  const cerrado = tramos[tramos.length - 2];
  if (cerrado === undefined || cerrado.inicio === null || cerrado.fin === null) return null;
  const aperturaMs = Date.parse(cerrado.inicio);
  const finMs = Date.parse(cerrado.fin);
  if (Number.isNaN(aperturaMs) || Number.isNaN(finMs)) return null;

  let marca: MarcaDeInicioDeFase | null = null;
  for (const candidata of leerMarcasDeInicio(req.root)) {
    if (candidata.ticketId !== req.ticketId || candidata.fase !== fase) continue;
    const ms = Date.parse(candidata.at);
    if (Number.isNaN(ms) || ms < aperturaMs || ms > finMs) continue;
    if (marca === null || ms >= Date.parse(marca.at)) marca = candidata;
  }

  const inicio = marca === null ? cerrado.inicio : marca.at;
  const origenDelInicio =
    marca !== null
      ? "marca de delegation start"
      : cerrado.estado === "intake"
        ? "creación del ticket"
        : `transición a ${cerrado.estado}`;
  return registrarFase(req.root, {
    ticketId: req.ticketId,
    fase,
    ejecutor: "sesion",
    modelo: "",
    esfuerzo: "",
    origenDelModelo: "medido por el motor desde las marcas del ticket",
    duracionMs: finMs - Date.parse(inicio),
    resultado: "medido",
    registradoEn: (req.ahora?.() ?? new Date()).toISOString(),
    inicio,
    fin: cerrado.fin,
    medicion: "medida",
    origenDelInicio,
  });
}

/**
 * La fila de cierre tras una transición, para los puntos de entrada (D-002).
 *
 * Un error al anexar la fila no deshace la transición, que ya ocurrió: se devuelve como aviso
 * para que quien llama lo diga por stderr, y la salida del comando sigue igual.
 */
export function anotarFaseTrasTransicion(
  paths: RegistryPaths,
  ticketId: string,
  to: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): { readonly fila: RegistroDeFase | null; readonly aviso: string | null } {
  try {
    const fila = registrarFaseDeCierre({
      root: paths.root,
      ticketId,
      ticketText: readFileSync(ticketPathFor(paths, ticketId), "utf8"),
      to,
      env,
    });
    return { fila, aviso: null };
  } catch (caught) {
    const motivo = caught instanceof Error ? caught.message : String(caught);
    return {
      fila: null,
      aviso: `No se pudo anexar la fila de fase de ${ticketId}: ${motivo}`,
    };
  }
}
