/**
 * La autorización persistida de QA por agente (R-QAAG-001).
 *
 * Cerrar un ticket sin una persona delante es una autoridad permanente, y lo que la hace segura
 * no es una frase ni una clave de configuración que el agente pueda editar: es **quién puede
 * escribir este registro**. Solo se crea o revoca por un canal que el agente no controla (el CLI
 * de una persona o Mission Control autenticado), nunca por una herramienta MCP, y una sesión
 * desatendida no puede. Es append-only: ampliar es crear otra autorización con su propia frase, y
 * revocar es otro renglón que vale desde ese instante.
 */
import { createHash, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { EXIT_INVARIANT, EXIT_SCHEMA, fail } from "@valmen/core";

import { delegationCierre } from "./delegation.js";
import { fechaLocal, fechaLocalCompacta, qaAuthorizationSources } from "./discovery.js";
import { UNATTENDED_ENV } from "./plan-approval.js";

/** La fuente de la autorización de una corrida: solo la escribe `valmen delegation grant`. */
export const DELEGACION_FUENTE = "delegacion";

/** La vigencia de respaldo de la autorización de una corrida, en días (D4). */
export const VIGENCIA_DE_CORRIDA_DIAS = 30;

/** Los tipos que una autorización puede cubrir: nunca SECURITY, SYNC, INTEGRATION ni AGENT. */
export const TIPOS_AUTORIZABLES = ["BUGFIX", "IMPROVEMENT", "CHORE", "FEATURE"] as const;

/** El riesgo máximo que una autorización puede cubrir. */
export const RIESGOS_AUTORIZABLES = ["low", "normal"] as const;

export interface QaAuthorization {
  readonly kind: "qa-authorization-created";
  /** 1: la autorización permanente de una persona; 2: la de una corrida, ligada a su `DEL-…`. */
  readonly version: 1 | 2;
  readonly id: string;
  readonly types: readonly string[];
  readonly modules: readonly string[];
  readonly maxRisk: string;
  readonly dailyQuota: number;
  readonly validFrom: string;
  readonly validUntil: string;
  /** Quién autoriza, con la frase literal con la que lo hizo. */
  readonly actor: string;
  readonly quote: string;
  readonly source: string;
  readonly createdAt: string;
  /** Solo v2: la delegación a la que está ligada; vence cuando ella termina. */
  readonly delegation?: string;
  /** Solo v2: los tickets de la delegación que cubre, y ninguno más. */
  readonly tickets?: readonly string[];
  /** sha256 de los campos de arriba: quien lea el registro detecta una edición a mano. */
  readonly hash: string;
}

export interface QaAuthorizationRevoked {
  readonly kind: "qa-authorization-revoked";
  readonly version: 1;
  readonly id: string;
  readonly actor: string;
  readonly reason: string;
  readonly source: string;
  readonly revokedAt: string;
}

export type EstadoDeAutorizacion = "vigente" | "revocada" | "vencida" | "futura";

export interface AutorizacionConEstado extends QaAuthorization {
  readonly estado: EstadoDeAutorizacion;
  readonly revocacion: QaAuthorizationRevoked | null;
}

export function qaAuthorizationsPath(root: string): string {
  return join(root, ".valmen", "qa", "authorizations.jsonl");
}

/** El hash de una autorización: sobre sus campos en un orden fijo, sin el propio hash. */
export function hashDeAutorizacion(a: Omit<QaAuthorization, "hash">): string {
  const base = [
    a.id,
    a.types,
    a.modules,
    a.maxRisk,
    a.dailyQuota,
    a.validFrom,
    a.validUntil,
    a.actor,
    a.quote,
    a.source,
    a.createdAt,
  ];
  // El renglón v1 queda byte a byte igual; el v2 añade la delegación y sus tickets al final.
  const canonico = JSON.stringify(
    a.version === 2 ? [...base, a.delegation ?? null, a.tickets ?? null] : base,
  );
  return `sha256:${createHash("sha256").update(canonico, "utf8").digest("hex")}`;
}

function leerRegistro(root: string): (QaAuthorization | QaAuthorizationRevoked)[] {
  const ruta = qaAuthorizationsPath(root);
  if (!existsSync(ruta)) return [];
  const entradas: (QaAuthorization | QaAuthorizationRevoked)[] = [];
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    if (linea.trim() === "") continue;
    try {
      const v = JSON.parse(linea) as QaAuthorization | QaAuthorizationRevoked;
      if (v.kind === "qa-authorization-created" || v.kind === "qa-authorization-revoked")
        entradas.push(v);
    } catch {
      // Un renglón truncado no borra los anteriores: el registro es un diario.
    }
  }
  return entradas;
}

function anexar(root: string, entrada: QaAuthorization | QaAuthorizationRevoked): void {
  const ruta = qaAuthorizationsPath(root);
  mkdirSync(dirname(ruta), { recursive: true });
  appendFileSync(ruta, `${JSON.stringify(entrada)}\n`, "utf8");
}

/** Falla si el canal no es uno aceptado o la sesión es desatendida. */
function exigirCanalHumano(
  root: string,
  source: string,
  accion: string,
  env: Readonly<Record<string, string | undefined>>,
): void {
  const marca = env[UNATTENDED_ENV];
  if (marca !== undefined && marca !== "") {
    fail(
      `Una sesión desatendida no puede ${accion}: esa autoridad es de una persona.`,
      EXIT_INVARIANT,
    );
  }
  const fuentes = qaAuthorizationSources(root);
  if (!fuentes.includes(source)) {
    fail(
      `La fuente «${source}» no está entre las que el proyecto acepta para ${accion}: ${fuentes.join(", ")}. ` +
        "Se declaran con `qa-authorization-sources` en .valmen/config.yaml.",
      EXIT_INVARIANT,
    );
  }
}

export interface CrearAutorizacionRequest {
  readonly root: string;
  readonly actor: string;
  readonly quote: string;
  readonly types: readonly string[];
  readonly modules: readonly string[];
  readonly maxRisk: string;
  readonly dailyQuota: number;
  readonly validDays: number;
  readonly source: string;
  readonly ahora?: Date;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/** Crea una autorización: anexa un renglón con la frase literal de quien autoriza. */
export function crearAutorizacion(request: CrearAutorizacionRequest): QaAuthorization {
  if (request.source === DELEGACION_FUENTE) {
    fail(
      `La fuente «${DELEGACION_FUENTE}» es la de la autorización de una corrida: la crea ` +
        "`valmen delegation grant`, no `qa-authorize create`.",
      EXIT_INVARIANT,
    );
  }
  exigirCanalHumano(
    request.root,
    request.source,
    "crear una autorización de QA",
    request.env ?? process.env,
  );
  const actor = request.actor.trim();
  const quote = request.quote.trim();
  if (actor === "")
    fail("Crear una autorización necesita un responsable: falta --actor.", EXIT_SCHEMA);
  if (quote === "")
    fail(
      "Crear una autorización necesita la frase literal de quien autoriza: falta --quote.",
      EXIT_SCHEMA,
    );

  const types = [
    ...new Set(request.types.map((t) => t.trim().toUpperCase()).filter((t) => t !== "")),
  ];
  if (types.length === 0)
    fail("Una autorización declara al menos un tipo de ticket.", EXIT_SCHEMA);
  const prohibidos = types.filter(
    (t) => !(TIPOS_AUTORIZABLES as readonly string[]).includes(t),
  );
  if (prohibidos.length > 0) {
    fail(
      `Los tipos ${prohibidos.join(", ")} no se pueden autorizar: solo ${TIPOS_AUTORIZABLES.join(", ")} ` +
        "(nunca SECURITY, SYNC, INTEGRATION ni AGENT).",
      EXIT_INVARIANT,
    );
  }
  const modules = [
    ...new Set(request.modules.map((m) => m.trim().toLowerCase()).filter((m) => m !== "")),
  ];
  if (modules.length === 0 || modules.includes("*")) {
    fail(
      "Una autorización declara módulos concretos: ni vacía ni con comodín.",
      EXIT_SCHEMA,
    );
  }
  if (modules.includes("todos") || modules.includes("all")) {
    fail(
      "Los módulos `todos` y `all` no existen: elige los módulos en la lista.",
      EXIT_SCHEMA,
    );
  }
  if (!(RIESGOS_AUTORIZABLES as readonly string[]).includes(request.maxRisk)) {
    fail(
      `El riesgo máximo autorizable es ${RIESGOS_AUTORIZABLES.join(" o ")}; recibí «${request.maxRisk}».`,
      EXIT_INVARIANT,
    );
  }
  if (!Number.isSafeInteger(request.dailyQuota) || request.dailyQuota < 1) {
    fail("El cupo diario debe ser un entero de al menos 1.", EXIT_SCHEMA);
  }
  if (
    !Number.isFinite(request.validDays) ||
    request.validDays < 1 ||
    request.validDays > 365
  ) {
    fail("La vigencia debe ser de 1 a 365 días.", EXIT_SCHEMA);
  }

  const ahora = request.ahora ?? new Date();
  const base = {
    kind: "qa-authorization-created" as const,
    version: 1 as const,
    id: `QAA-${fechaLocalCompacta(request.root, ahora)}-${randomBytes(3).toString("hex")}`,
    types,
    modules,
    maxRisk: request.maxRisk,
    dailyQuota: request.dailyQuota,
    validFrom: ahora.toISOString(),
    validUntil: new Date(ahora.getTime() + request.validDays * 86_400_000).toISOString(),
    actor,
    quote,
    source: request.source,
    createdAt: ahora.toISOString(),
  };
  const autorizacion: QaAuthorization = { ...base, hash: hashDeAutorizacion(base) };
  anexar(request.root, autorizacion);
  return autorizacion;
}

export interface CrearAutorizacionDeCorridaRequest {
  readonly root: string;
  readonly delegation: string;
  readonly tickets: readonly string[];
  readonly actor: string;
  readonly quote: string;
  readonly ahora?: Date;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/**
 * Crea la autorización v2 de una corrida: ligada a su `DEL-…`, solo para sus tickets y vigente
 * mientras la delegación no termine. No pasa por `exigirCanalHumano` (su fuente no es configurable)
 * y a cambio solo la llama el CLI de una persona: ninguna herramienta MCP la crea.
 */
export function crearAutorizacionDeCorrida(
  request: CrearAutorizacionDeCorridaRequest,
): QaAuthorization {
  const marca = (request.env ?? process.env)[UNATTENDED_ENV];
  if (marca !== undefined && marca !== "") {
    fail(
      "Una sesión desatendida no puede crear una autorización de QA: esa autoridad es de una persona.",
      EXIT_INVARIANT,
    );
  }
  const quote = request.quote.trim();
  if (quote === "")
    fail("La autorización de una corrida necesita la frase literal del PO.", EXIT_SCHEMA);
  const tickets = [
    ...new Set(request.tickets.map((t) => t.trim()).filter((t) => t !== "")),
  ];
  if (tickets.length === 0)
    fail("La autorización de una corrida cubre al menos un ticket.", EXIT_SCHEMA);
  const ahora = request.ahora ?? new Date();
  const base = {
    kind: "qa-authorization-created" as const,
    version: 2 as const,
    id: `QAA-${fechaLocalCompacta(request.root, ahora)}-${randomBytes(3).toString("hex")}`,
    types: [...TIPOS_AUTORIZABLES],
    modules: [] as string[],
    maxRisk: "normal",
    dailyQuota: Math.max(1, tickets.length),
    validFrom: ahora.toISOString(),
    validUntil: new Date(
      ahora.getTime() + VIGENCIA_DE_CORRIDA_DIAS * 86_400_000,
    ).toISOString(),
    actor: request.actor.trim() || "PO",
    quote,
    source: DELEGACION_FUENTE,
    createdAt: ahora.toISOString(),
    delegation: request.delegation,
    tickets,
  };
  const autorizacion: QaAuthorization = { ...base, hash: hashDeAutorizacion(base) };
  anexar(request.root, autorizacion);
  return autorizacion;
}

export interface RevocarAutorizacionRequest {
  readonly root: string;
  readonly id: string;
  readonly actor: string;
  readonly reason: string;
  readonly source: string;
  readonly ahora?: Date;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/** Revoca una autorización: vale desde este instante. Mismo canal y misma barrera que crearla. */
export function revocarAutorizacion(
  request: RevocarAutorizacionRequest,
): QaAuthorizationRevoked {
  exigirCanalHumano(
    request.root,
    request.source,
    "revocar una autorización de QA",
    request.env ?? process.env,
  );
  if (request.actor.trim() === "")
    fail("Revocar necesita un responsable: falta --actor.", EXIT_SCHEMA);
  if (request.reason.trim() === "")
    fail("Revocar necesita un motivo: falta --reason.", EXIT_SCHEMA);
  const existe = leerRegistro(request.root).some(
    (e) => e.kind === "qa-authorization-created" && e.id === request.id,
  );
  if (!existe) fail(`No existe la autorización ${request.id}.`, EXIT_SCHEMA);
  const revocacion: QaAuthorizationRevoked = {
    kind: "qa-authorization-revoked",
    version: 1,
    id: request.id,
    actor: request.actor.trim(),
    reason: request.reason.trim(),
    source: request.source,
    revokedAt: (request.ahora ?? new Date()).toISOString(),
  };
  anexar(request.root, revocacion);
  return revocacion;
}

/** Todas las autorizaciones con su estado a `ahora`; una con el hash roto no se lista como vigente. */
export function leerAutorizaciones(
  root: string,
  ahora: Date = new Date(),
): AutorizacionConEstado[] {
  const registro = leerRegistro(root);
  return registro
    .filter((e): e is QaAuthorization => e.kind === "qa-authorization-created")
    .map((a) => {
      const { hash, ...resto } = a;
      const integra = hashDeAutorizacion(resto) === hash;
      const revocacion =
        registro.find(
          (e): e is QaAuthorizationRevoked =>
            e.kind === "qa-authorization-revoked" &&
            e.id === a.id &&
            new Date(e.revokedAt).getTime() <= ahora.getTime(),
        ) ?? null;
      // Una corrida vence cuando su delegación termina; sin delegación legible, cerrada por defecto.
      const corridaVencida =
        a.version === 2 &&
        ((): boolean => {
          if (a.delegation === undefined) return true;
          const c = delegationCierre(root, a.delegation);
          if (c.estado === "viva") return false;
          if (c.estado === "terminada") return new Date(c.at).getTime() <= ahora.getTime();
          return true; // inexistente o ilegible: cerrada por defecto
        })();
      const estado: EstadoDeAutorizacion =
        !integra || revocacion !== null
          ? "revocada"
          : corridaVencida || new Date(a.validUntil).getTime() <= ahora.getTime()
            ? "vencida"
            : new Date(a.validFrom).getTime() > ahora.getTime()
              ? "futura"
              : "vigente";
      return { ...a, estado, revocacion };
    });
}

/** Las autorizaciones vigentes ahora. */
export function autorizacionesVigentes(
  root: string,
  ahora: Date = new Date(),
): AutorizacionConEstado[] {
  return leerAutorizaciones(root, ahora).filter((a) => a.estado === "vigente");
}

const ORDEN_DE_RIESGO = ["low", "normal", "high", "critical"];

/** La autorización vigente que cubre este ticket (tipo, módulo y riesgo), o `null`. */
export function autorizacionQueCubre(
  root: string,
  ticket: {
    readonly type: string;
    readonly module: string;
    readonly riskLevel: string;
    /** Para una autorización de corrida: el id del ticket, su riesgo real y sus impactos. */
    readonly id?: string;
    readonly riesgoReal?: string;
    readonly impactos?: readonly string[];
  },
  ahora: Date = new Date(),
): AutorizacionConEstado | null {
  const cubre = (a: AutorizacionConEstado): boolean => {
    if (!a.types.includes(ticket.type.toUpperCase())) return false;
    if (a.version === 2) {
      // La de una corrida cubre solo los tickets de su delegación, con riesgo normal o menor y
      // sin impactos; lo que no se puede comprobar no se cubre.
      return (
        ticket.id !== undefined &&
        (a.tickets ?? []).includes(ticket.id) &&
        ticket.riesgoReal !== undefined &&
        ORDEN_DE_RIESGO.indexOf(ticket.riesgoReal) !== -1 &&
        ORDEN_DE_RIESGO.indexOf(ticket.riesgoReal) <= ORDEN_DE_RIESGO.indexOf(a.maxRisk) &&
        (ticket.impactos ?? []).length === 0
      );
    }
    return (
      a.modules.includes(ticket.module.toLowerCase()) &&
      ORDEN_DE_RIESGO.indexOf(ticket.riskLevel) <= ORDEN_DE_RIESGO.indexOf(a.maxRisk)
    );
  };
  // Una v2 vigente cuyo alcance nombra al ticket tiene prioridad sobre cualquier v1 (POINT-002).
  const vigentes = autorizacionesVigentes(root, ahora);
  return (
    vigentes.find((a) => a.version === 2 && cubre(a)) ??
    vigentes.find((a) => cubre(a)) ??
    null
  );
}

// ── El cupo diario (R-QAAG-002) ──────────────────────────────────────────────

export interface UsoDeCupo {
  readonly kind: "qa-quota-use";
  readonly authorizationId: string;
  readonly ticketId: string;
  readonly usedAt: string;
}

export function qaQuotaUsesPath(root: string): string {
  return join(root, ".valmen", "qa", "uses.jsonl");
}

function leerUsos(root: string): UsoDeCupo[] {
  const ruta = qaQuotaUsesPath(root);
  if (!existsSync(ruta)) return [];
  const usos: UsoDeCupo[] = [];
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    if (linea.trim() === "") continue;
    try {
      const v = JSON.parse(linea) as UsoDeCupo;
      if (v.kind === "qa-quota-use") usos.push(v);
    } catch {
      // Un renglón truncado no borra los anteriores.
    }
  }
  return usos;
}

/** Anota que un ticket usó un cupo de la autorización. */
export function registrarUsoDeCupo(request: {
  readonly root: string;
  readonly authorizationId: string;
  readonly ticketId: string;
  readonly ahora?: Date;
}): UsoDeCupo {
  const uso: UsoDeCupo = {
    kind: "qa-quota-use",
    authorizationId: request.authorizationId,
    ticketId: request.ticketId,
    usedAt: (request.ahora ?? new Date()).toISOString(),
  };
  const ruta = qaQuotaUsesPath(request.root);
  mkdirSync(dirname(ruta), { recursive: true });
  appendFileSync(ruta, `${JSON.stringify(uso)}\n`, "utf8");
  return uso;
}

/** Cuántos cierres por política le quedan hoy (día del proyecto) a la autorización. */
export function cupoRestante(
  root: string,
  autorizacion: QaAuthorization,
  ahora: Date = new Date(),
): number {
  const dia = fechaLocal(root, ahora);
  const usados = leerUsos(root).filter(
    (u) =>
      u.authorizationId === autorizacion.id && fechaLocal(root, new Date(u.usedAt)) === dia,
  ).length;
  return Math.max(0, autorizacion.dailyQuota - usados);
}
