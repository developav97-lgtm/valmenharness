/**
 * El contrato de una feature.
 *
 * Una feature es lo que no cabe en un ticket: un módulo con varias pantallas,
 * reportes y configuración. Su ciclo de vida es **distinto** del de un ticket —se
 * mide en semanas y en varios tickets hijos— así que tiene su propia máquina de
 * estados y sus propios artefactos. Ver `docs/02-MOTOR.md` §3.4–§6.
 *
 * ```
 * .valmen/features/<slug>/
 *   feature.md          el brief y el frontmatter con el estado
 *   spec/<dominio>/spec.md   requisitos RFC 2119 y escenarios
 *   design.md           diseño técnico con alternativas y decisión
 *   tickets.yaml        el grafo: sprints, cobertura y huecos
 *   verify.md           la evidencia al completar
 * ```
 *
 * **La regla que importa** es la de cobertura, y es la razón de que esto exista
 * como módulo y no como una carpeta de documentos: una feature no entra a
 * `decomposed` si algún requisito de su spec no está cubierto por al menos un
 * ticket. Es un check mecánico, no una revisión — y es lo que impide que la
 * promesa de la spec se pierda por el camino al partirla en tickets.
 */
import { fail } from "./errors.js";
import { EXIT_INVARIANT, EXIT_SCHEMA } from "./errors.js";
import { DATE_RE, OWNER_RE } from "./contract.js";

/**
 * Los estados de una feature.
 *
 * `archived` es el único terminal: una feature completa se archiva cuando sus
 * specs se componen en `specs/`, y a partir de ahí no hay vuelta.
 */
export const FEATURE_STATES = [
  "draft",
  "specified",
  "planned",
  "decomposed",
  "in_progress",
  "complete",
  "archived",
  "blocked",
] as const;

export type FeatureState = (typeof FEATURE_STATES)[number];

/**
 * Las transiciones permitidas.
 *
 * `blocked` se alcanza desde cualquier estado no terminal y devuelve al estado
 * del que se entró —no a uno cualquiera—, porque una feature bloqueada sigue
 * teniendo el estado que tenía: lo que cambia es que no puede avanzar.
 *
 * `decomposed → planned` existe a propósito: cambiar el alcance de una feature
 * obliga a rehacer el diseño y a volver a pasar la compuerta de cobertura. Sin
 * esa arista, la única salida sería retroceder a mano por el frontmatter, que es
 * justo lo que el contrato existe para impedir.
 */
export const FEATURE_TRANSITIONS: Readonly<Record<FeatureState, readonly FeatureState[]>> =
  {
    draft: ["specified", "blocked"],
    specified: ["planned", "blocked"],
    planned: ["decomposed", "blocked"],
    decomposed: ["in_progress", "planned", "blocked"],
    in_progress: ["complete", "blocked"],
    complete: ["archived", "blocked"],
    archived: [],
    blocked: ["draft", "specified", "planned", "decomposed", "in_progress", "complete"],
  };

/** El estado del que se puede entrar y salir de `blocked`. */
export const FEATURE_BLOCKED_EXITS = FEATURE_TRANSITIONS.blocked;

/** El frontmatter de una feature, en orden. */
export const FEATURE_FRONTMATTER_FIELDS = [
  "schema_version",
  "id",
  "title",
  "state",
  "created",
  "updated",
] as const;

/** Las claves opcionales de una feature: van al final y solo se escriben con valor. */
export const FEATURE_OPTIONAL_FIELDS = ["owner", "branch"] as const;

/** El bloque de frontmatter, con el cuerpo ya separado. */
const FEATURE_FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
/** Una línea `clave: valor` del frontmatter de una feature. */
const FEATURE_LINE_RE = /^([a-z_]+): ?(.*)$/;

/**
 * Lee el frontmatter de una feature.
 *
 * No reutiliza `parseFrontmatter`, que es el del ticket: aquel exige las 18
 * claves **y su orden**, y una feature tiene seis. Compartir el parser obligaría
 * a relajarlo para los dos, que es exactamente como se pierden las garantías del
 * ticket.
 *
 * Rechaza un campo ajeno igual que rechaza uno que falte: un `workflow_status`
 * colado en una feature significa que alguien copió un ticket, y callarlo deja
 * un archivo que dice dos cosas distintas según quién lo lea.
 */
export function parseFeatureFrontmatter(text: string): Record<string, string> {
  const bloque = FEATURE_FRONTMATTER_RE.exec(text);
  if (bloque === null) {
    fail("feature.md debe empezar con frontmatter delimitado por ---.");
  }

  const campos: Record<string, string> = {};
  for (const linea of (bloque[1] ?? "").split(/\r?\n/)) {
    const match = FEATURE_LINE_RE.exec(linea);
    if (match === null) {
      fail("El frontmatter de la feature solo admite líneas clave: valor.");
    }
    const clave = match[1] as string;
    const validas: readonly string[] = [
      ...FEATURE_FRONTMATTER_FIELDS,
      ...FEATURE_OPTIONAL_FIELDS,
    ];
    if (!validas.includes(clave)) {
      fail(
        `El campo de frontmatter "${clave}" no pertenece a la feature. ` +
          `Los válidos son: ${validas.join(", ")}.`,
      );
    }
    if (Object.hasOwn(campos, clave)) {
      fail(`El campo de frontmatter "${clave}" está duplicado.`);
    }
    campos[clave] = match[2] as string;
  }

  const faltan = FEATURE_FRONTMATTER_FIELDS.filter(
    (clave) => !Object.hasOwn(campos, clave),
  );
  if (faltan.length > 0) {
    fail(`A la feature le faltan campos: ${faltan.join(", ")}.`);
  }
  if (campos["owner"] !== undefined) validateOwner(campos["owner"]);
  if (campos["branch"] !== undefined) validateBranch(campos["branch"]);
  return campos;
}

/** Los caracteres de una rama: los mismos que `execution.base-branch`. */
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

/**
 * La rama de integración de una feature: las reglas de `readBaseBranch`. Sin `..`, sin barra o
 * `.lock` al final y nunca la rama de un ticket (`valmen/ticket-…`), que es de un worktree.
 */
export function validateBranch(rama: string): void {
  if (
    !BRANCH_RE.test(rama) ||
    rama.includes("..") ||
    rama.endsWith("/") ||
    rama.endsWith(".lock") ||
    rama.startsWith("valmen/ticket-")
  ) {
    fail(
      `branch no es un nombre de rama válido: «${rama}». ` +
        "Use letras, números, `.`, `_`, `-` y `/`, sin `..` ni una rama de ticket.",
      EXIT_SCHEMA,
    );
  }
}

/** Un dueño debe ser un slug seguro; lo comparten el ticket y la feature. */
export function validateOwner(owner: string): void {
  if (!OWNER_RE.test(owner)) {
    fail(
      "owner debe ser un slug seguro: minúsculas, dígitos, punto, guion y guion bajo.",
      EXIT_SCHEMA,
    );
  }
}

/**
 * Un identificador de feature: minúsculas, dígitos y guiones.
 *
 * A diferencia del identificador de un ticket, no lleva fecha ni tipo. Una
 * feature se nombra por lo que es —`modulo-inventario`— y sobrevive a las fechas
 * del trabajo que contiene.
 */
export const FEATURE_ID_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Una transición de feature. */
export function canTransitionFeature(from: string, to: string): boolean {
  return (FEATURE_TRANSITIONS[from as FeatureState] ?? []).includes(to as FeatureState);
}

/** Los destinos legales desde un estado. */
export function nextFeatureStates(from: string): readonly string[] {
  return FEATURE_TRANSITIONS[from as FeatureState] ?? [];
}

/** Comprueba la legalidad y falla con el estado actual y el pedido. */
export function assertFeatureTransition(from: string, to: string): void {
  if (canTransitionFeature(from, to)) return;
  fail(`Transición de feature ${from} -> ${to} no permitida.`, EXIT_INVARIANT);
}

// ── La compuerta de cobertura ───────────────────────────────────────────────

/** Un requisito de la spec, tal como lo lee el motor. */
export interface FeatureRequirement {
  /** Identificador estable, como `R-INV-001`. */
  readonly id: string;
  /** El enunciado, con su palabra RFC 2119 (`DEBE`, `DEBERÍA`, `PUEDE`). */
  readonly statement: string;
}

/** Un tramo de la cobertura: qué requisito cubre qué tickets. */
export interface CoverageEntry {
  readonly requirement: string;
  readonly coveredBy: readonly string[];
  /**
   * Qué parte del requisito cubre cada ticket, cuando lo cubren varios.
   *
   * Opcional: sin él, la materialización anota el enunciado como «parte de» ese ticket
   * y nombra a los demás. Con él, cada ticket recibe exactamente su porción
   * (R-CPRE-007). Cada `ticket` debe estar en `coveredBy`.
   */
  readonly portions?: readonly { readonly ticket: string; readonly text: string }[];
}

/**
 * Un ticket hijo de una feature, tal como aparece en un sprint.
 *
 * La forma corta —`- FEATURE-INVENTARIO-API-20260921`, solo el identificador— se
 * sigue admitiendo porque escribir el mapa completo para un ticket sin
 * dependencias es ruido. Las dos formas se normalizan antes de usarlas, así que
 * el resto del motor ve una sola.
 */
export type FeatureTicket =
  | string
  | {
      readonly id: string;
      readonly title?: string;
      /** Los tickets que tienen que estar cerrados antes de empezar este. */
      readonly dependsOn?: readonly string[];
      /** Las líneas que la descomposición estimó para el ticket (R-DIM-001). */
      readonly estimatedLines?: number;
      /** Los criterios de aceptación que la descomposición estimó para el ticket. */
      readonly estimatedCriteria?: number;
    };

/** Un ticket hijo, ya normalizado. */
export interface NormalizedTicket {
  readonly id: string;
  readonly title: string;
  readonly dependsOn: readonly string[];
  /** El sprint al que pertenece. */
  readonly sprint: string;
  /** Las líneas estimadas al descomponer, cuando el grafo las trae. */
  readonly estimatedLines?: number;
  /** Los criterios estimados al descomponer, cuando el grafo los trae. */
  readonly estimatedCriteria?: number;
}

/** Lo que el `tickets.yaml` declara. */
export interface FeatureDecomposition {
  readonly sprints: readonly {
    readonly id: string;
    readonly goal: string;
    readonly tickets: readonly FeatureTicket[];
  }[];
  readonly coverage: readonly CoverageEntry[];
  /** Los huecos declarados. Para pasar la compuerta tiene que estar vacío. */
  readonly gaps: readonly string[];
}

/** Todos los tickets de la descomposición, en el orden en que se declararon. */
export function decompositionTickets(
  decomposition: FeatureDecomposition,
): NormalizedTicket[] {
  return decomposition.sprints.flatMap((sprint) =>
    sprint.tickets.map((ticket) =>
      typeof ticket === "string"
        ? { id: ticket, title: "", dependsOn: [], sprint: sprint.id }
        : {
            id: ticket.id,
            title: ticket.title ?? "",
            dependsOn: [...(ticket.dependsOn ?? [])],
            sprint: sprint.id,
            ...(ticket.estimatedLines === undefined
              ? {}
              : { estimatedLines: ticket.estimatedLines }),
            ...(ticket.estimatedCriteria === undefined
              ? {}
              : { estimatedCriteria: ticket.estimatedCriteria }),
          },
    ),
  );
}

/** Un hueco de cobertura: un requisito que ningún ticket cubre. */
export interface CoverageGap {
  readonly requirement: string;
  readonly statement: string;
}

/**
 * Los requisitos que ningún ticket cubre.
 *
 * Devuelve el enunciado y no solo el identificador: quien lee el error tiene que
 * poder arreglarlo sin abrir la spec, y `R-INV-007` no dice nada por sí solo.
 * Se listan también los tickets que la cobertura menciona y no existen en ningún
 * sprint, porque un ticket fantasma cubre lo mismo que ninguno.
 */
export function coverageGaps(
  requirements: readonly FeatureRequirement[],
  decomposition: FeatureDecomposition,
): CoverageGap[] {
  const porRequisito = new Map(
    decomposition.coverage.map((entrada) => [entrada.requirement, entrada.coveredBy]),
  );
  const enSprints = new Set(decompositionTickets(decomposition).map((ticket) => ticket.id));

  const huecos: CoverageGap[] = [];
  for (const requisito of requirements) {
    const cubren = porRequisito.get(requisito.id) ?? [];
    if (cubren.length === 0) {
      huecos.push({ requirement: requisito.id, statement: requisito.statement });
      continue;
    }
    const reales = cubren.filter((ticket) => enSprints.has(ticket));
    if (reales.length === 0) {
      huecos.push({
        requirement: requisito.id,
        statement:
          `${requisito.statement} (la cobertura menciona ${cubren.join(", ")}, ` +
          "que no está en ningún sprint)",
      });
    }
  }
  return huecos;
}

/**
 * La compuerta: no se entra a `decomposed` con requisitos sin cubrir.
 *
 * Es la regla dura del diseño y la razón de que la descomposición sea un paso
 * verificable en vez de una promesa. Los huecos que el propio `tickets.yaml`
 * declare cuentan igual que los que el motor encuentre: declarar un hueco no es
 * cubrirlo.
 */
export function assertDecompositionComplete(
  requirements: readonly FeatureRequirement[],
  decomposition: FeatureDecomposition,
): void {
  const huecos = coverageGaps(requirements, decomposition);
  const declarados = [...decomposition.gaps];

  if (huecos.length === 0 && declarados.length === 0) return;

  const partes: string[] = [];
  if (huecos.length > 0) {
    partes.push(
      `${huecos.length} requisito(s) sin ticket que los cubra: ` +
        huecos.map((hueco) => `${hueco.requirement} — ${hueco.statement}`).join("; "),
    );
  }
  if (declarados.length > 0) {
    partes.push(`huecos declarados: ${declarados.join("; ")}`);
  }

  fail(
    "No se puede pasar a decomposed: " +
      partes.join(". ") +
      ". Cada requisito necesita al menos un ticket en un sprint.",
    EXIT_INVARIANT,
  );
}

/**
 * Los ciclos del grafo de dependencias.
 *
 * Devuelve cada ciclo como la lista de identificadores que lo forman. Se listan
 * **todos** y no el primero: quien tiene que arreglarlo necesita ver el grafo
 * entero de un vistazo, y arreglar un ciclo para descubrir el siguiente cuesta
 * otra vuelta.
 *
 * Un ticket que no existe cuenta como ciclo. `dependsOn: [ALGO-QUE-NO-ESTA]` no
 * es una dependencia pendiente: es un error de escritura que, si se ignora,
 * produce un grafo que dice estar bien y un sprint que nunca arranca.
 */
export function dependencyCycles(decomposition: FeatureDecomposition): string[][] {
  const tickets = decompositionTickets(decomposition);
  const porId = new Map(tickets.map((ticket) => [ticket.id, ticket]));

  const ciclos: string[][] = [];
  const vistos = new Set<string>();
  const enCamino = new Set<string>();
  const camino: string[] = [];

  const visitar = (id: string): void => {
    if (enCamino.has(id)) {
      // El ciclo es el tramo del camino que va desde la primera aparición.
      ciclos.push([...camino.slice(camino.indexOf(id)), id]);
      return;
    }
    if (vistos.has(id)) return;

    vistos.add(id);
    enCamino.add(id);
    camino.push(id);

    const ticket = porId.get(id);
    if (ticket === undefined) {
      // Una dependencia que no existe: se reporta como un ciclo de un solo
      // elemento, que es lo que es —un ticket que se espera a sí mismo—.
      ciclos.push([id, id]);
    } else {
      for (const dependencia of ticket.dependsOn) visitar(dependencia);
    }

    camino.pop();
    enCamino.delete(id);
  };

  for (const ticket of tickets) visitar(ticket.id);
  return ciclos;
}

/**
 * La compuerta mecánica completa.
 *
 * Cobertura y grafo, en ese orden: sin cobertura no importa si el grafo está
 * bien, porque la descomposición no responde a la spec. Se comprueban las dos y
 * se reportan juntas, para no obligar a dos vueltas.
 */
export function assertDecomposable(
  requirements: readonly FeatureRequirement[],
  decomposition: FeatureDecomposition,
): void {
  const ciclos = dependencyCycles(decomposition);
  if (ciclos.length > 0) {
    fail(
      "No se puede pasar a decomposed: el grafo de dependencias tiene " +
        `${ciclos.length} ciclo(s): ` +
        ciclos.map((ciclo) => ciclo.join(" → ")).join("; ") +
        ".",
      EXIT_INVARIANT,
    );
  }
  assertDecompositionComplete(requirements, decomposition);
}

// ── Validación del documento ────────────────────────────────────────────────

/** Lo mínimo que el motor necesita saber de una feature. */
export interface FeatureFields {
  readonly id: string;
  readonly title: string;
  readonly state: string;
  readonly created: string;
  readonly updated: string;
  readonly owner?: string | undefined;
  /** La rama de integración de la feature (`feature/<persona>/<slug>`), si la declara. */
  readonly branch?: string | undefined;
}

/**
 * Valida los campos de una feature.
 *
 * Sin I/O y sin leer la spec: esto comprueba la **forma**. La compuerta de
 * cobertura necesita los requisitos y el grafo, y se comprueba aparte.
 */
export function validateFeatureFields(fields: FeatureFields): void {
  if (fields.owner !== undefined) validateOwner(fields.owner);
  if (fields.branch !== undefined) validateBranch(fields.branch);
  if (!FEATURE_ID_RE.test(fields.id)) {
    fail(
      `El identificador de la feature "${fields.id}" debe ser un slug en ` +
        "minúsculas: letras, dígitos y guiones.",
      EXIT_SCHEMA,
    );
  }
  if (fields.title.trim() === "") {
    fail("La feature necesita un título.", EXIT_SCHEMA);
  }
  if (!FEATURE_STATES.includes(fields.state as FeatureState)) {
    fail(
      `El estado "${fields.state}" no pertenece al esquema. ` +
        `Los válidos son: ${FEATURE_STATES.join(", ")}.`,
      EXIT_SCHEMA,
    );
  }
  for (const [nombre, valor] of [
    ["created", fields.created],
    ["updated", fields.updated],
  ] as const) {
    if (!DATE_RE.test(valor)) {
      fail(`${nombre} debe usar YYYY-MM-DD.`, EXIT_SCHEMA);
    }
  }
}

/**
 * La plantilla de una feature.
 *
 * Igual que la del ticket, vive aquí y el proyecto la puede adaptar: qué se
 * espera que diga «Restricciones» depende de cómo trabaje cada equipo. La
 * **estructura** —el frontmatter, las secciones y los artefactos— es el contrato.
 *
 * Las secciones del brief son las cuatro que el diseño exige para salir de
 * `draft`: problema, objetivo, alcance y restricciones. Están vacías a propósito:
 * una plantilla con texto de relleno se aprueba sin leerlo.
 */
export const FEATURE_TEMPLATE = `---
schema_version: 2
id: TYPE-SLUG
title: Título de la feature
state: draft
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

# Título de la feature

## Problema

<!-- Qué duele hoy y a quién. Sin esto no hay forma de saber si la feature sirvió. -->

## Objetivo

## Alcance

- Dentro:
- Fuera:

## Restricciones

## Artefactos

- \`spec/<dominio>/spec.md\` — requisitos RFC 2119 y escenarios.
- \`design.md\` — alternativas y decisión técnica.
- \`tickets.yaml\` — el grafo: sprints, cobertura y huecos.
- \`verify.md\` — la evidencia, al completar.`;
