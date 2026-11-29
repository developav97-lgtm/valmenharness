/**
 * Los comandos que anexan datos a un ticket.
 *
 * Todos comparten la misma mecánica, y por eso viven juntos: leen el ticket,
 * construyen el objeto con la forma exacta del contrato, lo añaden al bloque que
 * corresponda, y dejan que `finalizeMutation` anexe el evento, revalide y
 * escriba. Ninguno escribe por su cuenta.
 *
 * Tres reglas que se repiten y conviene leer una vez:
 *
 * 1. **Las claves no se omiten.** Un campo opcional que no se pasó se escribe
 *    como `null` explícito, no se deja fuera. La diferencia importa: el contrato
 *    exige el conjunto exacto de claves, así que omitir una produciría un ticket
 *    inválido en vez de un campo vacío.
 * 2. **El orden de las claves es el del contrato.** El bloque se re-serializa
 *    entero al anexar, así que el orden es parte del formato que se conserva.
 * 3. **Las precondiciones de estado se comprueban antes de tocar nada**, con el
 *    mensaje de la referencia. Un comando que escribe y después descubre que no
 *    podía deja el registro peor que antes.
 *
 * Transcrito de `ticket.py` L1327-1903. Verificado contra la referencia.
 */
import { QA_APPROVED_BY_RUN_ACTION, type DetallesDeCierrePorCorrida } from "./qa-corrida-accion.js";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  type JsonObject,
  type ParsedTicket,
  EXIT_INVARIANT,
  MAX_POINTS,
  EXIT_SCHEMA,
  EXIT_REFERENCE,
  assertWriteAllowed,
  fail,
  MutationLock,
  RISK_LEVELS,
  hasApprovedQaCycle,
  replaceBlock,
  replaceFrontmatterField,
  parsePolicyConfirmation,
  validateReference,
  validateText,
  validateTitle,
} from "@valmen/core";

import { markFromReceipt } from "./criteria-marks.js";
import { jornadaDeSesion } from "./journey-usage.js";
import { assertSesionAtendida } from "./plan-approval.js";
import { currentReceipts, readReceipts } from "./receipts.js";
import { type RegistryPaths, fechaLocal, findTicket } from "./discovery.js";
import { documentsForReport, finalizeMutation, readAndValidate } from "./mutate.js";
import {
  declaredFunctionalFiles,
  encuadrarArchivo,
  expandirRutasDeclaradas,
  resolveReference,
  validarRutaDeclarada,
} from "./references.js";
import {
  resolveSubagentTranscript,
  totalTokens,
  usageFromTranscript,
} from "./transcript-usage.js";

/** El estado de un ticket, tal como lo ve un comando de anexado. */
interface Contexto {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly document: ParsedTicket;
  readonly ticketPath: string;
  readonly date: string;
}

/**
 * Prepara el contexto de una mutación.
 *
 * El lock se toma **antes** de leer: sin eso, dos comandos concurrentes leerían
 * el mismo estado y escribirían dos historias distintas.
 */
function conTicket(
  paths: RegistryPaths,
  ticketId: string,
  now: (() => Date) | undefined,
  cuerpo: (contexto: Contexto) => {
    texto: string;
    accion: string;
    detalles: string;
    salida: string;
  },
): string {
  assertWriteAllowed("anexar datos a un ticket");

  return MutationLock.run(paths.root, () => {
    const located = findTicket(paths, ticketId);
    if (located === undefined) {
      fail("La ruta canónica solicitada no existe.", EXIT_SCHEMA);
    }
    const document = readAndValidate(paths, located);
    const date = fechaLocal(paths.root, now?.() ?? new Date());

    const plan = cuerpo({
      paths,
      ticketId,
      document,
      ticketPath: located.absolutePath,
      date,
    });

    finalizeMutation({
      paths,
      located,
      document,
      text: plan.texto,
      action: plan.accion,
      details: plan.detalles,
      ...(now === undefined ? {} : { now }),
    });

    return plan.salida;
  });
}

/** El siguiente identificador de una serie, por longitud. */
function nextId(entries: readonly JsonObject[], prefix: string): string {
  return `${prefix}-${String(entries.length + 1).padStart(3, "0")}`;
}

/** El siguiente número de punto: el mayor registrado más uno. */
function nextPointId(document: ParsedTicket): string {
  const registrados = (document.blocks.Eventos ?? [])
    .filter((evento) => evento.action === "point-added")
    .map((evento) => /^Se agregó (POINT-\d{3})\.$/.exec(String(evento.details))?.[1])
    .filter((id): id is string => id !== undefined);
  const actuales = (document.blocks.Puntos ?? []).map((punto) => String(punto.id));

  const numeros = [...registrados, ...actuales]
    .map((id) => Number.parseInt(id.replace("POINT-", ""), 10))
    .filter((numero) => Number.isInteger(numero));

  const mayor = numeros.length === 0 ? 0 : Math.max(...numeros);
  return `POINT-${String(mayor + 1).padStart(3, "0")}`;
}

// ── add-point ───────────────────────────────────────────────────────────────

export interface AddPointRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly title: string;
  readonly severity: string;
  readonly actual: string;
  readonly expected: string;
  /**
   * Los archivos que este punto toca, relativos a la raíz del proyecto.
   *
   * No son decorativos: son los que entran en el hash de `worktree`, y por eso
   * sin ellos una referencia sin commitear no se puede calcular. Se declaran al
   * anotar el hallazgo porque es cuando se sabe dónde está.
   */
  readonly affectedFiles?: readonly string[] | undefined;
  readonly now?: (() => Date) | undefined;
}

export function addPoint(request: AddPointRequest): string {
  const title = validateTitle(request.title);
  const actual = validateText(request.actual, "actual");
  const expected = validateText(request.expected, "expected");
  const severity = validateText(request.severity, "severity");
  if (!RISK_LEVELS.includes(severity as (typeof RISK_LEVELS)[number])) {
    fail("severity no pertenece al esquema.");
  }

  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    const puntos = (contexto.document.blocks.Puntos ?? []).map((punto) => ({
      ...punto,
    }));
    const pointId = nextPointId(contexto.document);

    if (
      puntos.length >= MAX_POINTS ||
      pointId === `POINT-${String(MAX_POINTS + 1).padStart(3, "0")}`
    ) {
      fail(`El ticket ya alcanzó el máximo de ${MAX_POINTS} puntos.`, EXIT_INVARIANT);
    }

    // El orden de las claves es el del contrato: `id` primero, y los cuatro
    // campos que el comando no puede llenar, vacíos explícitos.
    // Las rutas se validan aquí y no en el borde: la regla es del contrato, y un
    // archivo mal declarado no rompe el alta —rompe el hash de `worktree`, mucho
    // después y en otro comando—.
    const afectados = [
      ...new Set(
        (request.affectedFiles ?? []).map((crudo) =>
          validarRutaDeclarada(crudo, contexto.ticketPath, contexto.paths.root),
        ),
      ),
    ];

    puntos.push({
      id: pointId,
      title,
      status: "open",
      severity,
      actual,
      expected,
      evidence: [],
      affected_files: afectados,
      diagnosis: null,
      solution: null,
      tests: [],
      qa_cycles: [],
      terminal_reason: null,
      related_ticket: null,
    });

    return {
      texto: replaceBlock(contexto.document.text, "Puntos", puntos),
      accion: "point-added",
      detalles: `Se agregó ${pointId}.`,
      salida: `Punto agregado: ${pointId}`,
    };
  });
}

// ── add-evidence ────────────────────────────────────────────────────────────

export interface AddEvidenceRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly kind: string;
  readonly description: string;
  readonly reference?: string | undefined;
  readonly pointId?: string | undefined;
  /** Los archivos de la entrega, cuando ningún punto los declara (R-CIE-003). */
  readonly affectedFiles?: readonly string[] | undefined;
  readonly now?: (() => Date) | undefined;
}

export function addEvidence(request: AddEvidenceRequest): string {
  const kind = validateText(request.kind, "kind");
  const description = validateText(request.description, "description");

  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    const evidencia = (contexto.document.blocks.Evidencia ?? []).map((entrada) => ({
      ...entrada,
    }));
    const evidenceId = nextId(evidencia, "EVIDENCE");

    const puntos = (contexto.document.blocks.Puntos ?? []).map((punto) => ({
      ...punto,
    }));

    // `--point-id ""` no es «sin punto»: es un punto que no existe. La
    // diferencia importa porque el contrato del bloque lo exige.
    if (request.pointId !== undefined) {
      const punto = puntos.find((candidato) => candidato.id === request.pointId);
      if (punto === undefined) {
        fail("La evidencia referencia un punto inexistente.", EXIT_INVARIANT);
      }
    }

    const archivos =
      request.affectedFiles === undefined
        ? undefined
        : request.affectedFiles.map((crudo) =>
            validarRutaDeclarada(crudo, contexto.ticketPath, contexto.paths.root),
          );
    if (archivos !== undefined && archivos.length === 0) {
      fail("affected_files de la evidencia no puede ir vacío.", EXIT_REFERENCE);
    }
    const entrada = {
      id: evidenceId,
      date: contexto.date,
      kind,
      description,
      reference: null as string | null,
      point_id: request.pointId ?? null,
      ...(archivos === undefined ? {} : { affected_files: archivos }),
    };
    // La referencia `worktree` se calcula con los archivos que esta misma evidencia declara.
    const documentoConArchivos =
      archivos === undefined
        ? contexto.document
        : {
            ...contexto.document,
            blocks: { ...contexto.document.blocks, Evidencia: [...evidencia, entrada] },
          };
    entrada.reference = resolveReference(
      request.reference,
      documentoConArchivos,
      contexto.ticketPath,
      contexto.paths.root,
      "La referencia",
    );

    evidencia.push(entrada);

    let texto = replaceBlock(contexto.document.text, "Evidencia", evidencia);

    // La coherencia exige que `Puntos[].evidence` sea exactamente la lista de
    // evidencias que apuntan a ese punto, en orden. Anexar la evidencia sin
    // anotarla en el punto dejaría el ticket inválido.
    if (request.pointId !== undefined) {
      const punto = puntos.find((candidato) => candidato.id === request.pointId);
      const suyas = (punto?.evidence ?? []) as string[];
      punto!.evidence = [...suyas, evidenceId];
      texto = replaceBlock(texto, "Puntos", puntos);
    }

    return {
      texto,
      accion: "evidence-added",
      detalles: `Se agregó ${evidenceId}.`,
      salida: `Evidencia agregada: ${evidenceId}`,
    };
  });
}

// ── add-ai-usage ────────────────────────────────────────────────────────────

export interface AddAiUsageRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  /** Obligatoria salvo que se lea una transcripción, que la deriva. */
  readonly source?: string | undefined;
  readonly confidence: string;
  /** La transcripción de un subagente de Claude Code, de donde se leen los números. */
  readonly transcript?: string | undefined;
  /** El identificador del subagente, que se busca bajo `<home>/.claude/projects`. */
  readonly subagentId?: string | undefined;
  readonly home?: string | undefined;
  readonly sessionReference?: string | undefined;
  readonly model?: string | undefined;
  readonly reasoningEffort?: string | undefined;
  readonly inputTokens?: string | undefined;
  readonly outputTokens?: string | undefined;
  readonly totalTokens?: string | undefined;
  readonly estimatedCostUsd?: string | undefined;
  readonly notes?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

/** Un entero no negativo escrito sin signo, sin ceros a la izquierda. */
function enteroOpcional(valor: string | undefined, label: string): number | null {
  if (valor === undefined) return null;
  if (!/^(?:0|[1-9]\d*)$/.test(valor)) {
    fail(`${label} debe ser un entero no negativo.`);
  }
  return Number.parseInt(valor, 10);
}

/** Un decimal no negativo sin notación exponencial. */
function costoOpcional(valor: string | undefined): number | null {
  if (valor === undefined) return null;
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(valor)) {
    fail("estimated-cost-usd debe ser un decimal no negativo sin notación exponencial.");
  }
  return Number.parseFloat(valor);
}

/**
 * ¿Qué otro ticket ya tiene esta sesión con números? (R-CTRL-005)
 *
 * Una sesión con números de consumo es de **un** ticket: cargarla completa a dos cuenta su
 * costo dos veces. Devuelve el identificador del ticket que ya la tiene con algún número
 * —tokens o costo—, distinto de `ticketId`, o `null`. Las entradas sin números —la
 * declaración `manual:` de una sesión compartida— no cuentan.
 */
export function sessionNumbersOwner(
  paths: RegistryPaths,
  sessionReference: string,
  ticketId: string,
): string | null {
  return sessionNumbersFound(paths, sessionReference, ticketId);
}

/**
 * ¿Algún ticket tiene ya esta sesión con números? Igual que {@link sessionNumbersOwner}
 * pero sin excluir a ningún ticket: sirve para saber si una sesión madre ya quedó
 * registrada con números —que incluyen a sus subagentes— antes de separarlos.
 */
export function sessionNumbersAnywhere(
  paths: RegistryPaths,
  sessionReference: string,
): string | null {
  return sessionNumbersFound(paths, sessionReference, null);
}

function sessionNumbersFound(
  paths: RegistryPaths,
  sessionReference: string,
  excludedTicketId: string | null,
): string | null {
  for (const registro of documentsForReport(paths)) {
    if (registro.document === null || registro.document.fields.id === excludedTicketId)
      continue;
    const tiene = (registro.document.blocks["Consumo de IA"] ?? []).some(
      (entrada) =>
        entrada["session_reference"] === sessionReference &&
        // Una corrida de proceso reparte su gasto a propósito entre los tickets que declara
        // (`process:`): es una imputación en partes, no una carga completa.
        !String(entrada["source"] ?? "").startsWith("process:") &&
        ["input_tokens", "output_tokens", "total_tokens", "estimated_cost_usd"].some(
          (clave) => entrada[clave] !== null && entrada[clave] !== undefined,
        ),
    );
    if (tiene) return registro.document.fields.id;
  }
  return null;
}

/**
 * Lo que `add-ai-usage` deriva de la transcripción de un subagente (R-CON-001).
 *
 * Los números salen del archivo y no del llamador: por eso se rechaza cualquier campo que
 * los escriba a mano, en vez de dejar que uno gane sobre el otro sin decirlo.
 */
function derivadoDeTranscripcion(request: AddAiUsageRequest): AddAiUsageRequest {
  const aMano: [string, unknown][] = [
    ["source", request.source],
    ["session-reference", request.sessionReference],
    ["input-tokens", request.inputTokens],
    ["output-tokens", request.outputTokens],
    ["total-tokens", request.totalTokens],
    ["estimated-cost-usd", request.estimatedCostUsd],
  ];
  const sobran = aMano.filter(([, valor]) => valor !== undefined).map(([nombre]) => nombre);
  if (sobran.length > 0) {
    fail(
      `Con --transcript o --subagent-id los números salen de la transcripción: quita ` +
        `${sobran.map((nombre) => `--${nombre}`).join(", ")}.`,
    );
  }

  const subagente = resolveSubagentTranscript({
    transcript: request.transcript,
    subagentId: request.subagentId,
    home: request.home,
  });
  const uso = usageFromTranscript(readFileSync(subagente.path, "utf8"));
  if (uso.mainModel === null) {
    fail(`La transcripción ${subagente.path} no tiene mensajes del asistente con uso.`);
  }
  const desglose = uso.perModel
    .map(
      (m) =>
        `${m.model}: entrada ${m.input}, escritura de caché ${m.cacheWrite}, ` +
        `lectura de caché ${m.cacheRead}, salida ${m.output}`,
    )
    .join("; ");
  return {
    ...request,
    source: `claude:${subagente.reference}`,
    sessionReference: subagente.reference,
    model: `anthropic/${uso.mainModel}`,
    inputTokens: String(uso.total.input + uso.total.cacheWrite),
    outputTokens: String(uso.total.output),
    totalTokens: String(totalTokens(uso.total)),
    notes:
      `Subagente ${subagente.reference}, leído de su transcripción. ${desglose}. ` +
      `El total incluye la caché leída.` +
      (request.notes === undefined ? "" : ` ${request.notes}`),
  };
}

export function addAiUsage(original: AddAiUsageRequest): string {
  const deTranscripcion =
    original.transcript !== undefined || original.subagentId !== undefined;
  const request = deTranscripcion ? derivadoDeTranscripcion(original) : original;
  if (request.source === undefined) fail("add-ai-usage requiere --source.");
  const source = validateText(request.source, "source");
  const confidence = validateText(request.confidence, "confidence");
  if (!["high", "medium", "low"].includes(confidence)) {
    fail("confidence debe ser high, medium o low.");
  }

  // Los textos opcionales se validan con la etiqueta derivada del nombre de la
  // bandera, para que el error diga `reasoning-effort` y no `reasoningEffort`.
  const opcional = (valor: string | undefined, label: string): string | null =>
    valor === undefined ? null : validateText(valor, label);

  const sessionReference = opcional(request.sessionReference, "session-reference");
  const model = opcional(request.model, "model");
  const reasoningEffort = opcional(request.reasoningEffort, "reasoning-effort");
  const notes = opcional(request.notes, "notes");
  const inputTokens = enteroOpcional(request.inputTokens, "input-tokens");
  const outputTokens = enteroOpcional(request.outputTokens, "output-tokens");
  const totalTokens = enteroOpcional(request.totalTokens, "total-tokens");
  const estimatedCostUsd = costoOpcional(request.estimatedCostUsd);

  // La fuente se comprueba al escribir y no solo al cerrar: un `hermes:` que
  // apunta a la base de OpenCode se corrige en el momento, y no cuando el ticket
  // ya no puede cerrarse. Va **después** de las comprobaciones de la referencia
  // —confianza, enteros, decimal— para que un caso que la referencia rechaza se
  // siga rechazando con su mismo motivo: esta regla es un agregado, no un cambio
  // de las que ya estaban.
  const problema = problemaDeFuente(source);
  if (problema !== null) {
    fail(`source: ${problema}`);
  }

  // Una sesión con números es de un solo ticket: cargarla completa a dos cuenta su costo
  // dos veces (R-CTRL-005). Una sesión compartida se declara sin números.
  const conNumeros =
    inputTokens !== null ||
    outputTokens !== null ||
    totalTokens !== null ||
    estimatedCostUsd !== null;
  if (sessionReference !== null && conNumeros && !source.startsWith("process:")) {
    const dueno = sessionNumbersOwner(request.paths, sessionReference, request.ticketId);
    if (dueno !== null) {
      fail(
        `La sesión «${sessionReference}» ya tiene números de consumo en ${dueno}. Una sesión ` +
          "no se carga completa a más de un ticket: si atendió varios, se declara con `manual:` " +
          "y sin números en cada uno, y los números quedan en el ticket cuya sesión sea propia.",
        EXIT_INVARIANT,
      );
    }
  }

  // La sesión que orquesta una jornada tiene sus números en `consumo.jsonl` (R-CONS-002).
  if (sessionReference !== null && conNumeros && !source.startsWith("process:")) {
    const jornada = jornadaDeSesion(request.paths.root, sessionReference);
    if (jornada !== null) {
      fail(
        `La sesión «${sessionReference}» ya tiene números de consumo como orquestadora de la ` +
          `jornada ${jornada}. No se carga también a un ticket: se declara con \`manual:\` y sin números.`,
        EXIT_INVARIANT,
      );
    }
  }

  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    const consumo = (contexto.document.blocks["Consumo de IA"] ?? []).map((entrada) => ({
      ...entrada,
    }));
    const id = nextId(consumo, "CONSUMO");

    // El orden es el de la referencia, con `id` **al final**: el bloque se
    // re-serializa entero, así que una clave fuera de sitio reformatearía todas
    // las entradas anteriores de este bloque.
    consumo.push({
      kind: "ai-usage",
      date: contexto.date,
      session_reference: sessionReference,
      model,
      reasoning_effort: reasoningEffort,
      notes,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      total_tokens: totalTokens,
      estimated_cost_usd: estimatedCostUsd,
      source,
      confidence,
      id,
    });

    return {
      texto: replaceBlock(contexto.document.text, "Consumo de IA", consumo),
      accion: "ai-usage-added",
      detalles: `Se agregó ${id}.`,
      salida: `Consumo de IA agregado: ${id}`,
    };
  });
}

// ── qa-start ────────────────────────────────────────────────────────────────

export interface QaStartRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly environment?: string | undefined;
  readonly buildReference?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

/**
 * El hash del contrato sobre el contenido **versionado** de los archivos del
 * ticket: el blob de git a través del commit, no el disco. Usa el mismo encuadre
 * que `calculateWorktreeReference` (`encuadrarArchivo`) para que la comparación
 * contra una evidencia `worktree:sha256` compare los mismos bytes.
 *
 * Un archivo de la lista que el commit no tiene entra con el marcador de
 * ausencia, igual que un archivo borrado del disco: es el árbol del ajuste que lo
 * borró. Si la evidencia lo registró presente, los hashes difieren y la igualdad
 * falla, que es lo que tiene que pasar.
 *
 * Devuelve `null` cuando la ruta existe en el commit pero no es un archivo (un
 * directorio, un submódulo) o git no puede leer el blob. El llamador decide qué
 * significa ese vacío.
 */
function hashArbolDeCommit(
  commit: string,
  archivos: readonly string[],
  root: string,
): string | null {
  const hash = createHash("sha256");
  for (const relativa of archivos) {
    let tipo: string;
    try {
      tipo = execFileSync("git", ["cat-file", "-t", `${commit}:${relativa}`], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    } catch {
      // El commit ya se verificó con `rev-parse`: si `cat-file` no encuentra el
      // objeto, la ruta no está en ese árbol.
      encuadrarArchivo(hash, relativa, null);
      continue;
    }
    if (tipo !== "blob") return null;

    let contenido: Buffer;
    try {
      const salida = execFileSync("git", ["show", `${commit}:${relativa}`], {
        cwd: root,
        encoding: "buffer",
        maxBuffer: 64 * 1024 * 1024,
      });
      contenido = Buffer.from(salida);
    } catch {
      return null;
    }
    encuadrarArchivo(hash, relativa, contenido);
  }
  return hash.digest("hex");
}

export function qaStart(request: QaStartRequest): string {
  if (request.environment === undefined || request.buildReference === undefined) {
    fail("qa-start requiere --environment y --build-reference trazables.", EXIT_INVARIANT);
  }
  const environment = validateText(request.environment, "environment");

  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    if (contexto.document.fields.workflow_status !== "in_qa") {
      fail("qa-start solo se permite cuando el ticket está in_qa.", EXIT_INVARIANT);
    }

    const qa = (contexto.document.blocks.QA ?? []).map((entrada) => ({ ...entrada }));
    if (qa.length % 2 !== 0) {
      fail("Ya existe un ciclo QA pendiente de cierre.", EXIT_INVARIANT);
    }

    const buildReferencePedida = request.buildReference ?? "";
    // La forma `commit:<sha>` no se acepta de buena fe: se verifica que el árbol
    // del commit sea byte a byte el árbol que la **última** evidencia
    // `worktree:sha256` registró —la del ajuste, si lo hubo: la primera nombra un
    // árbol que una corrección ya reemplazó—. Con la igualdad probada, la corrida
    // previa es evidencia del ciclo y no hay que re-correrla sobre el commit; con
    // cualquier otra cosa, se rechaza sin escribir el bloque y la corrida se hace.
    // Sin evidencia de worktree la forma no está disponible: la validación solo
    // acepta además `--build-reference worktree`, que calcula el hash (de los
    // archivos declarados, o de los cambiados respecto de HEAD o de la rama base),
    // o un `worktree:sha256:<hex>` literal.
    if (buildReferencePedida.startsWith("commit:")) {
      const sha = buildReferencePedida.slice("commit:".length);
      if (!/^[0-9a-f]{40}$/.test(sha)) {
        fail(
          "build_reference commit:<sha> exige un sha de 40 hex en minúsculas.",
          EXIT_REFERENCE,
        );
      }
      const entradas = contexto.document.blocks.Evidencia ?? [];
      let evidencia: string | null = null;
      for (const entrada of [...entradas].reverse()) {
        const referencia = entrada.reference;
        if (typeof referencia === "string" && referencia.startsWith("worktree:sha256:")) {
          evidencia = referencia;
          break;
        }
      }
      if (evidencia === null) {
        fail(
          "build_reference commit:<sha> exige que el ticket tenga evidencia con " +
            "referencia worktree:sha256:… que nombre el árbol verificado; sin esa " +
            "igualdad probada, la referencia de commit no dice qué se probó.",
          EXIT_REFERENCE,
        );
      }
      // Las carpetas se expanden igual que en el hash del disco, o la igualdad
      // compararía listas distintas.
      const archivos = expandirRutasDeclaradas(
        declaredFunctionalFiles(
          contexto.document,
          contexto.ticketPath,
          contexto.paths.root,
        ),
        contexto.ticketPath,
        contexto.paths.root,
      );
      if (archivos.length === 0) {
        fail(
          "El ticket no declara archivos afectados: sin la lista no hay árbol del " +
            "commit que hashear contra la evidencia.",
          EXIT_REFERENCE,
        );
      }
      let hashDeLaEvidencia: string | null = null;
      try {
        // El rev-parse valida primero que el commit exista; el hasheo lee los
        // blobs por `git show`, y un archivo que el commit no tiene entra ausente.
        execFileSync("git", ["rev-parse", "--verify", `${sha}^{commit}`], {
          cwd: contexto.paths.root,
          encoding: "utf8",
        });
        hashDeLaEvidencia = hashArbolDeCommit(sha, archivos, contexto.paths.root);
      } catch {
        fail(
          `El commit ${sha} no se pudo resolver en el repositorio del registro: ` +
            "sin commit no hay igualdad de árbol que verificar.",
          EXIT_REFERENCE,
        );
      }
      if (
        hashDeLaEvidencia === null ||
        hashDeLaEvidencia !== evidencia.slice("worktree:sha256:".length)
      ) {
        fail(
          "El árbol del commit no coincide con la evidencia worktree:sha256 más " +
            "reciente del ticket: el contenido cambió después de verificarse, o un " +
            "archivo de la lista está en el commit y no en la evidencia (o al revés). " +
            "La corrida de QA se hace de nuevo sobre el contenido actual.",
          EXIT_REFERENCE,
        );
      }
    }

    const buildReference = resolveReference(
      request.buildReference,
      contexto.document,
      contexto.ticketPath,
      contexto.paths.root,
      "build_reference",
    );

    const id = nextId(qa, "QA");
    qa.push({
      id,
      date: contexto.date,
      build_reference: buildReference,
      environment,
      result: "pending",
      findings: [],
      correction: null,
      po_confirmation: null,
    });

    let texto = replaceBlock(contexto.document.text, "QA", qa);
    texto = replaceFrontmatterField(texto, "qa_status", "in_qa");

    return {
      texto,
      accion: "qa-started",
      detalles: `Se inició ${id}.`,
      salida: `Ciclo QA iniciado: ${id}`,
    };
  });
}

// ── qa-close ────────────────────────────────────────────────────────────────

export interface QaCloseRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly result: string;
  readonly poConfirmation?: string | undefined;
  /** Lo que quedó sin cubrir; `[]` = cobertura completa. Sin él, la entrada no lleva `not_covered`. */
  readonly notCovered?: readonly string[] | undefined;
  readonly now?: (() => Date) | undefined;
}

/**
 * La declaración de cobertura de un cierre de QA (R-QAC-001): lo que quedó sin cubrir, o que no
 * quedó nada. Parte el texto por líneas, recorta y descarta las vacías. Falla nombrando el
 * parámetro si no llega ninguna de las dos formas, si llegan ambas o si la lista queda vacía.
 */
export function declaracionDeCobertura(
  lista: string | undefined,
  todoCubierto: boolean,
  nombres: { readonly lista: string; readonly todo: string },
): readonly string[] {
  if (lista !== undefined && todoCubierto) {
    fail(`Declara ${nombres.lista} o ${nombres.todo}, no las dos: se contradicen.`);
  }
  if (todoCubierto) return [];
  if (lista === undefined) {
    fail(
      `Cerrar el ciclo exige declarar lo que quedó sin cubrir: pasa ${nombres.lista} ` +
        `(un elemento por línea) o ${nombres.todo} si no quedó nada.`,
    );
  }
  const elementos = lista
    .split("\n")
    .map((linea) => linea.trim())
    .filter((linea) => linea !== "");
  if (elementos.length === 0) {
    fail(
      `${nombres.lista} no tiene ningún elemento: si no quedó nada sin cubrir, usa ${nombres.todo}.`,
    );
  }
  return elementos;
}

export function qaClose(request: QaCloseRequest): string {
  const result = validateText(request.result, "result");
  if (!["approved", "changes_requested", "failed"].includes(result)) {
    fail("qa-close requiere result approved, changes_requested o failed.");
  }
  const poConfirmation =
    request.poConfirmation === undefined
      ? null
      : validateText(request.poConfirmation, "po-confirmation");
  if (result === "approved" && poConfirmation === null) {
    fail("La aprobación QA requiere confirmación explícita del PO.", EXIT_INVARIANT);
  }
  // Aprobar un ciclo de QA es una decisión de una persona (R-JORN-010): una sesión desatendida no.
  if (result === "approved") assertSesionAtendida("aprobar un ciclo de QA");
  // La atribución «por política» solo la escribe `qaApproveByPolicy`: nadie la declara con una frase.
  if (poConfirmation !== null && /^policy:/i.test(poConfirmation.trim())) {
    fail(
      "Una confirmación «policy:» solo la escribe el cierre por política, no una persona ni el agente.",
      EXIT_INVARIANT,
    );
  }

  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    if (contexto.document.fields.workflow_status !== "in_qa") {
      fail("qa-close solo se permite cuando el ticket está in_qa.", EXIT_INVARIANT);
    }

    const qa = (contexto.document.blocks.QA ?? []).map((entrada) => ({ ...entrada }));
    if (qa.length === 0 || qa.length % 2 === 0) {
      fail("No existe un ciclo QA iniciado para cerrar.", EXIT_INVARIANT);
    }

    const abierto = qa[qa.length - 1];
    if (
      abierto?.build_reference === null ||
      abierto?.build_reference === undefined ||
      abierto.environment === null ||
      abierto.environment === undefined
    ) {
      // El mensaje habla de «aprobación» pero la comprobación aplica a cualquier
      // resultado. Se conserva literal: es el texto que la referencia produce.
      fail(
        "La aprobación QA requiere un ciclo con build y ambiente trazables.",
        EXIT_INVARIANT,
      );
    }

    const id = nextId(qa, "QA");
    qa.push({
      id,
      date: contexto.date,
      build_reference: null,
      environment: null,
      result,
      findings: [],
      correction: null,
      po_confirmation: poConfirmation,
      ...(request.notCovered === undefined ? {} : { not_covered: [...request.notCovered] }),
    });

    let texto = replaceBlock(contexto.document.text, "QA", qa);
    texto = replaceFrontmatterField(
      texto,
      "qa_status",
      result === "approved" ? "approved" : "pending",
    );

    return {
      texto,
      accion: "qa-closed",
      detalles: `Se registró ${id} con resultado ${result}.`,
      salida: `Resultado QA registrado: ${id}`,
    };
  });
}

/**
 * Anota en `## Pruebas` el resultado de una verificación por política: la línea que `in_qa` exige y
 * que aquí no es de una persona. Solo agrega; no reescribe lo que ya dice la sección.
 */
export function anotarResultadoPorPolitica(request: {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly confirmation: string;
  readonly now?: (() => Date) | undefined;
}): string {
  if (parsePolicyConfirmation(request.confirmation) === null) {
    fail(
      "La confirmación por política debe ser policy:<autorización>:<hash>|recibo:<ruta:línea>.",
      EXIT_INVARIANT,
    );
  }
  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    const m = /^## Pruebas\n([\s\S]*?)(?=^## )/m.exec(contexto.document.text);
    if (m === null) fail("El ticket no tiene la sección Pruebas.", EXIT_INVARIANT);
    const cuerpo = (m[1] as string).replace(/\s+$/, "");
    const nuevo = `## Pruebas\n${cuerpo}\n\n- Resultado por política: ${request.confirmation}\n\n`;
    const texto =
      contexto.document.text.slice(0, m.index) +
      nuevo +
      contexto.document.text.slice(m.index + m[0].length);
    return {
      texto,
      accion: "tests-result-by-policy",
      detalles: "Se anotó el resultado por política en Pruebas.",
      salida: "Resultado por política anotado",
    };
  });
}

/** Lo que una persona comunica tras probar la entrega (FEATURE-WEB-TRABAJO-TICKETS-20261014). */
export type ResultadoDelResponsable = "pasaron" | "fallo" | "omitir";

/**
 * Anota en `## Pruebas` el resultado de las pruebas del responsable: la línea que `in_qa` exige
 * (`hasRecordedUserTestOutcome`), con la frase literal de la persona y su nombre. Solo agrega; no
 * mueve el ticket ni aprueba nada: el paso a `in_qa` lo hace quien llama, por `transition`.
 */
export function anotarResultadoDelResponsable(request: {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly resultado: ResultadoDelResponsable;
  readonly actor: string;
  readonly frase: string;
  readonly now?: (() => Date) | undefined;
}): string {
  const actor = request.actor.replace(/\s+/g, " ").trim();
  const frase = request.frase.replace(/\s+/g, " ").trim();
  if (actor === "" || frase === "") {
    fail(
      "El resultado de las pruebas necesita el nombre de quien probó y su frase literal.",
      EXIT_SCHEMA,
    );
  }
  if (!["pasaron", "fallo", "omitir"].includes(request.resultado)) {
    fail("El resultado debe ser pasaron, fallo u omitir.", EXIT_SCHEMA);
  }
  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    if (contexto.document.fields.workflow_status !== "awaiting_user_tests") {
      fail(
        "El resultado de las pruebas solo se anota en un ticket en awaiting_user_tests.",
        EXIT_INVARIANT,
      );
    }
    const m = /^## Pruebas\n([\s\S]*?)(?=^## )/m.exec(contexto.document.text);
    if (m === null) fail("El ticket no tiene la sección Pruebas.", EXIT_INVARIANT);
    const firma = `«${frase}» (${actor}, Mission Control, ${contexto.date})`;
    const linea =
      request.resultado === "omitir"
        ? `- Omisión explícita documentada del PO: ${firma}`
        : `- Resultado del PO: ${request.resultado === "pasaron" ? "pasaron" : "falló"} — ${firma}`;
    const cuerpo = (m[1] as string).replace(/\s+$/, "");
    const nuevo = `## Pruebas\n${cuerpo}\n\n${linea}\n\n`;
    const texto =
      contexto.document.text.slice(0, m.index) +
      nuevo +
      contexto.document.text.slice(m.index + m[0].length);
    return {
      texto,
      accion: "user-tests-result",
      detalles: `${actor} anotó el resultado de sus pruebas: ${request.resultado}.`,
      salida: "Resultado de las pruebas anotado",
    };
  });
}

// ── qa-approve-by-policy ────────────────────────────────────────────────────

export interface QaApproveByPolicyRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  /** `commit:<sha40>` del commit entregado que el recibo de `qa-agent` probó. */
  readonly buildReference: string;
  readonly environment: string;
  /** `policy:<autorización>:<hash>|recibo:<ruta:línea>`. */
  readonly confirmation: string;
  /** Si el cierre lo respaldó la autorización de una corrida: deja su evento propio. */
  readonly corrida?: Omit<DetallesDeCierrePorCorrida, "authorizationId" | "authorizationHash"> & {
    readonly authorizationId: string;
    readonly hash: string;
  };
  readonly now?: (() => Date) | undefined;
}

/**
 * Abre y cierra un ciclo de QA aprobado por política en una sola escritura (R-QAAG-006).
 *
 * Es atómico a propósito: o queda el ciclo completo, o no queda nada. Quien lo llama (el cierre por
 * política) ya comprobó elegibilidad, recibo y autorización; esta función solo exige la forma de la
 * confirmación y el estado `in_qa`, y no pasa por la barrera de sesión atendida de `qaClose`.
 */
export function qaApproveByPolicy(request: QaApproveByPolicyRequest): string {
  if (parsePolicyConfirmation(request.confirmation) === null) {
    fail(
      "La confirmación por política debe ser policy:<autorización>:<hash>|recibo:<ruta:línea>.",
      EXIT_INVARIANT,
    );
  }
  const environment = validateText(request.environment, "environment");
  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    if (contexto.document.fields.workflow_status !== "in_qa") {
      fail(
        "El cierre por política solo se permite cuando el ticket está in_qa.",
        EXIT_INVARIANT,
      );
    }
    const qa = (contexto.document.blocks.QA ?? []).map((entrada) => ({ ...entrada }));
    if (qa.length % 2 !== 0)
      fail("Ya existe un ciclo QA pendiente de cierre.", EXIT_INVARIANT);
    validateReference(request.buildReference, "build_reference");
    const abre = nextId(qa, "QA");
    qa.push({
      id: abre,
      date: contexto.date,
      build_reference: request.buildReference,
      environment,
      result: "pending",
      findings: [],
      correction: null,
      po_confirmation: null,
    });
    const cierra = nextId(qa, "QA");
    qa.push({
      id: cierra,
      date: contexto.date,
      build_reference: null,
      environment: null,
      result: "approved",
      findings: [],
      correction: null,
      po_confirmation: request.confirmation,
    });
    let texto = replaceBlock(contexto.document.text, "QA", qa);
    texto = replaceFrontmatterField(texto, "qa_status", "approved");
    return {
      texto,
      accion: request.corrida === undefined ? "qa-approved-by-policy" : QA_APPROVED_BY_RUN_ACTION,
      detalles:
        request.corrida === undefined
          ? `Se registró ${abre} y ${cierra} aprobado por política.`
          : JSON.stringify({
              authorizationId: request.corrida.authorizationId,
              authorizationHash: request.corrida.hash,
              delegation: request.corrida.delegation,
              quote: request.corrida.quote,
              receipt: request.corrida.receipt,
              ciclo: `${abre}/${cierra}`,
            }),
      salida: `Ciclo QA aprobado por política: ${cierra}`,
    };
  });
}

// ── add-retest ──────────────────────────────────────────────────────────────

export interface AddRetestRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly pointId: string;
  readonly result: string;
  readonly poConfirmation?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

export function addRetest(request: AddRetestRequest): string {
  const pointId = validateText(request.pointId, "point-id");
  const result = validateText(request.result, "result");
  if (!["pending", "approved", "changes_requested", "failed"].includes(result)) {
    fail("result no pertenece al esquema de retest.");
  }
  const poConfirmation =
    request.poConfirmation === undefined
      ? null
      : validateText(request.poConfirmation, "po-confirmation");
  if (result === "approved" && poConfirmation === null) {
    fail("Un retest aprobado requiere confirmación explícita del PO.", EXIT_INVARIANT);
  }
  if (result === "approved") assertSesionAtendida("aprobar un retest");

  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    if (contexto.document.fields.workflow_status !== "in_qa") {
      fail("add-retest solo se permite cuando el ticket está in_qa.", EXIT_INVARIANT);
    }

    const qa = contexto.document.blocks.QA ?? [];
    const ciclo = qa[qa.length - 1];
    if (qa.length === 0 || ciclo?.result !== "pending") {
      fail("add-retest requiere un ciclo QA abierto.", EXIT_INVARIANT);
    }

    const puntos = (contexto.document.blocks.Puntos ?? []).map((punto) => ({
      ...punto,
    }));
    const punto = puntos.find((candidato) => candidato.id === pointId);
    if (punto === undefined) {
      fail("El retest referencia un punto inexistente.", EXIT_INVARIANT);
    }
    if (punto.status !== "awaiting_retest") {
      fail("El punto debe estar awaiting_retest para registrar un retest.", EXIT_INVARIANT);
    }

    const retests = (contexto.document.blocks.Retests ?? []).map((entrada) => ({
      ...entrada,
    }));
    const id = nextId(retests, "RETEST");
    retests.push({
      id,
      date: contexto.date,
      point_id: pointId,
      result,
      evidence: [],
      po_confirmation: poConfirmation,
    });

    // El punto registra el ciclo QA que lo verificó, sin duplicarlo, y cambia de
    // estado: aprobado pasa a verificado, un hallazgo vuelve a trabajo. Un
    // retest `pending` consume identificador y no mueve el punto.
    const ciclos = (punto.qa_cycles ?? []) as string[];
    if (!ciclos.includes(String(ciclo.id))) {
      punto.qa_cycles = [...ciclos, String(ciclo.id)];
    }
    if (result === "approved") punto.status = "verified";
    else if (result === "changes_requested" || result === "failed") {
      punto.status = "in_progress";
    }

    let texto = replaceBlock(contexto.document.text, "Retests", retests);
    texto = replaceBlock(texto, "Puntos", puntos);

    return {
      texto,
      accion: "retest-added",
      detalles: `Se agregó ${id} para ${pointId}.`,
      salida: `Retest agregado: ${id}`,
    };
  });
}

// ── close-attempt ───────────────────────────────────────────────────────────

/**
 * Los orígenes que el registro admite en `source`, y qué referencia espera cada
 * uno.
 *
 * El prefijo dice de dónde salieron los números, y la referencia tiene que
 * permitir llegar ahí: un `hermes:` que apunta a la base de OpenCode dice una
 * cosa y muestra otra, y el costo deja de ser verificable. No se admite un
 * prefijo desconocido —eso es como pasa un `opencodes:` mal escrito, que se lee
 * bien y no verifica nada—; `manual` es el caso declarado de una sesión que no
 * expone agregado, y `process` el de una corrida del propio harness, que reporta
 * su gasto sin base de sesión de por medio. En los dos, el motivo va en `notes`.
 */
const FUENTES_DE_CONSUMO: Readonly<Record<string, string | null>> = {
  opencode: "espera la ruta de su base (`…/opencode/opencode.db`)",
  hermes:
    "espera la ruta de la base de Hermes (`~/.hermes/state.db` o `~/.hermes/profiles/<perfil>/state.db`)",
  codex: null,
  // La referencia es el identificador de la sesión —el nombre de su transcripción
  // `~/.claude/projects/<proyecto>/<id>.jsonl`—, como en `codex`: no hay una base que
  // citar, solo una sesión que se encuentra por su id.
  claude: null,
  manual: null,
  process: null,
};

/** Qué le falta a una fuente, o `null` si está bien formada. */
function problemaDeFuente(fuente: string): string | null {
  const corte = fuente.indexOf(":");
  const prefijo = corte === -1 ? "" : fuente.slice(0, corte);
  const referencia = corte === -1 ? "" : fuente.slice(corte + 1).trim();

  const lista = Object.keys(FUENTES_DE_CONSUMO).join(", ");
  if (corte === -1 || !(prefijo in FUENTES_DE_CONSUMO)) {
    return `tiene que empezar con uno de los orígenes conocidos —${lista}— seguido de dos puntos y la referencia de la sesión.`;
  }
  if (referencia === "") {
    return `\`${prefijo}:\` necesita una referencia: la ruta de la base o el identificador de la sesión.`;
  }

  const espera = FUENTES_DE_CONSUMO[prefijo] ?? null;
  if (prefijo === "opencode" && !referencia.includes("opencode")) {
    return `\`opencode:\` ${espera}, y esta apunta a otra cosa: \`${referencia}\`.`;
  }
  if (prefijo === "hermes" && !referencia.includes(".hermes")) {
    return `\`hermes:\` ${espera}, y esta apunta a otra cosa: \`${referencia}\`.`;
  }
  return null;
}

export interface CloseAttemptRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly technicalSummary: string;
  readonly functionalSummary: string;
  readonly qaStatus: string;
  readonly releaseImpact: string;
  readonly qaWaiverReason?: string | undefined;
  readonly poConfirmation?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

export function closeAttempt(request: CloseAttemptRequest): string {
  const technicalSummary = validateText(request.technicalSummary, "technical-summary");
  const functionalSummary = validateText(request.functionalSummary, "functional-summary");
  const releaseImpact = validateText(request.releaseImpact, "release-impact");
  const qaStatus = validateText(request.qaStatus, "qa-status");
  if (qaStatus !== "approved" && qaStatus !== "waived") {
    fail("qa-status debe ser approved o waived.");
  }

  const qaWaiverReason =
    request.qaWaiverReason === undefined
      ? null
      : validateText(request.qaWaiverReason, "qa-waiver-reason");
  const poConfirmation =
    request.poConfirmation === undefined
      ? null
      : validateText(request.poConfirmation, "po-confirmation");

  if (qaStatus === "waived" && (qaWaiverReason === null || poConfirmation === null)) {
    fail("La exención QA requiere motivo y confirmación explícita del PO.", EXIT_INVARIANT);
  }

  return conTicket(request.paths, request.ticketId, request.now, (contexto) => {
    const workflow = contexto.document.fields.workflow_status;
    const qa = contexto.document.blocks.QA ?? [];

    if (qaStatus === "approved") {
      if (workflow !== "qa_approved" || !hasApprovedQaCycle(qa)) {
        fail(
          "El cierre aprobado requiere workflow qa_approved y un ciclo QA confirmado.",
          EXIT_INVARIANT,
        );
      }
    } else {
      if (workflow !== "in_qa" && workflow !== "qa_approved") {
        fail("La exención QA solo se registra desde in_qa o qa_approved.", EXIT_INVARIANT);
      }
      if (qa.length % 2 !== 0) {
        fail("No se puede eximir QA mientras exista un ciclo abierto.", EXIT_INVARIANT);
      }
    }

    // El consumo de IA se declara obligatorio en las reglas del proyecto, y una
    // regla que nadie comprueba es una recomendación. Acá se comprueba: sin
    // entradas no hay cierre, y cada entrada tiene que decir de dónde salieron
    // sus números —una fuente que no se puede verificar convierte el costo en
    // una afirmación, y el registro no afirma lo que no puede mostrar—.
    const consumo = contexto.document.blocks["Consumo de IA"] ?? [];
    if (consumo.length === 0) {
      fail(
        "El cierre exige el consumo de IA. Registralo con " +
          "`valmen add-ai-usage --id " +
          contexto.document.fields.id +
          ' --source "<opencode|hermes|codex|manual>:<referencia>" --confidence high …` ' +
          "antes de preparar el cierre.",
        EXIT_INVARIANT,
      );
    }
    for (const entrada of consumo) {
      const fuente = entrada["source"];
      const id = typeof entrada["id"] === "string" ? entrada["id"] : "CONSUMO";
      if (typeof fuente !== "string") {
        fail(`${id}.source tiene que decir de dónde salieron los números.`, EXIT_INVARIANT);
      }
      const problema = problemaDeFuente(fuente);
      if (problema !== null) {
        fail(`${id}.source: ${problema}`, EXIT_INVARIANT);
      }
    }

    // Los criterios con `test:` que el último recibo de `qa-mechanical` pasó se marcan
    // aquí, en la misma mutación, y el evento cita el recibo (R-CTRL-004). Un criterio
    // manual no se marca: lo marca quien lo probó.
    let texto = contexto.document.text;
    let marcas = "";
    if (qaStatus === "approved") {
      const recibo = currentReceipts(readReceipts(request.paths, request.ticketId)).find(
        (r) => r.gate === "qa-mechanical",
      );
      const marcado = markFromReceipt(texto, recibo);
      if (marcado.marked.length > 0 && recibo !== undefined) {
        texto = marcado.text;
        marcas =
          ` Criterios marcados desde el recibo ${recibo.id} de qa-mechanical: ` +
          `${marcado.marked.map((m) => `C${m.index}`).join(", ")}.`;
      }
    }

    const cierres = (contexto.document.blocks.Cierre ?? []).map((entrada) => ({
      ...entrada,
    }));
    const id = nextId(cierres, "CLOSE");
    cierres.push({
      kind: "ticket-close",
      id,
      date: contexto.date,
      technical_summary: technicalSummary,
      functional_summary: functionalSummary,
      qa_status: qaStatus,
      qa_waiver_reason: qaWaiverReason,
      po_confirmation: poConfirmation,
      release_impact: releaseImpact,
    });

    return {
      texto: replaceBlock(texto, "Cierre", cierres),
      accion: "close-attempted",
      detalles: `Se agregó ${id}.${marcas}`,
      salida: `Intento de cierre agregado: ${id}`,
    };
  });
}
