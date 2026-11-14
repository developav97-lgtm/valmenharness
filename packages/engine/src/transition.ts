/**
 * `transition`: el único comando que mueve el estado de algo.
 *
 * Está transcrito de `cmd_transition` de la implementación de referencia
 * (`ticket.py` L1371-1533), incluido el **orden** de las comprobaciones: la
 * legalidad de la tabla va antes que las precondiciones del destino, y en un
 * punto la existencia del punto va antes que la legalidad. El orden importa
 * porque decide qué error ve quien se equivoca cuando se equivoca en dos cosas.
 *
 * Dos reglas que no son obvias y que se conservan a propósito:
 *
 * 1. **`--reason` no es un campo libre.** Solo vale para reabrir un ticket
 *    cerrado sin publicar, o para declarar terminal un punto. En cualquier otro
 *    caso es un error, no una bandera ignorada: quien la escribe cree que está
 *    dejando un motivo, y perderlo en silencio es peor que rechazarlo.
 * 2. **`qa_approved` tiene dos caminos, y el segundo escribe.** Con un ciclo QA
 *    aprobado el estado ya está en el frontmatter y no se toca; con una exención
 *    válida, el comando escribe `qa_status: waived` él mismo. Es el único punto
 *    donde una transición de ticket modifica otro campo además del suyo.
 *
 * La escritura la cierra `finalizeMutation`, así que el revalidado previo y la
 * atomicidad son los mismos para todos los comandos.
 */
import {
  BLOCKING_POINT_STATES,
  type JsonObject,
  type ParsedTicket,
  SEMVER_RE,
  TERMINAL_POINT_STATES,
  EXIT_INVARIANT,
  EXIT_SCHEMA,
  MutationLock,
  assertTransition,
  assertWriteAllowed,
  fail,
  hasApprovedQaCycle,
  hasPlanGate,
  hasRecordedUserTestOutcome,
  hasStructuredPlan,
  hasSubstantivePlan,
  hasValidQaWaiver,
  isCriticalPlanGate,
  replaceBlock,
  replaceFrontmatterField,
  validateText,
} from "@valmen/core";

import { hashState } from "@valmen/gate";

import { motivoDeArbolNoVigente } from "./arbol-probado.js";
import { verificacionDePantallaPendiente } from "./e2e-visual.js";
import {
  deferredMessage,
  deferredWithoutFollowUp,
  unmarkedCriteria,
  unmarkedMessage,
} from "./criteria-marks.js";
import {
  type RegistryPaths,
  codeReviewExigida,
  fechaLocal,
  findTicket,
} from "./discovery.js";
import { dependenciasEnGrafos } from "./materialize.js";
import {
  decisionesPorRatificar,
  mensajeDeRatificacionPendiente,
} from "./agent-decisions.js";
import { motivoDeAprobacionPorAutorizacionInvalida } from "./approval-eligibility.js";
import { PLAN_AMENDED_ACTION } from "./plan-amendment.js";
import {
  type AprobacionDePlan,
  FUENTE_AUTORIZACION,
  FUENTE_REVISOR,
  aprobacionDePlanVigente,
} from "./plan-approval.js";
import { revisionPendiente } from "./revision-exigida.js";
import { type ReciboConRevisor, motivoDeDecisionDelRevisorInvalida } from "./reviewer.js";
import {
  motivoDeCierrePorPoliticaInvalido,
  motivoDePruebasPorPoliticaInvalido,
} from "./qa-policy-verify.js";
import { finalizeMutation, readAndValidate } from "./mutate.js";
import {
  describirDecisionHumana,
  readReceipts,
  tieneEventoDeDecision,
  veredictoDeCompuerta,
} from "./receipts.js";
import { buildGateState } from "./state.js";

/** Las entidades que se pueden mover. */
export type Entity = "ticket" | "point" | "release";

/** Lo que pide una transición. */
export interface TransitionRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly entity: Entity;
  readonly to: string;
  readonly pointId?: string | undefined;
  readonly reason?: string | undefined;
  readonly version?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

/** Lo que devuelve: la línea que informa del movimiento. */
export interface TransitionOutcome {
  readonly details: string;
}

/** Una entrada del bloque `QA`, con las claves del contrato. */
function qaEntry(id: string, date: string, values: Partial<JsonObject>): JsonObject {
  return {
    id,
    date,
    build_reference: null,
    environment: null,
    result: "pending",
    findings: [],
    correction: null,
    po_confirmation: null,
    ...values,
  };
}

/** El siguiente identificador de una serie, por longitud. */
function nextId(entries: readonly JsonObject[], prefix: string): string {
  return `${prefix}-${String(entries.length + 1).padStart(3, "0")}`;
}

/**
 * Aplica una transición.
 *
 * Todo ocurre bajo el lock del registro, incluida la lectura: sin eso, dos
 * comandos concurrentes podrían leer el mismo estado y escribir dos historias
 * distintas.
 */
export function transition(request: TransitionRequest): TransitionOutcome {
  assertWriteAllowed("mover el estado de un ticket");

  const { paths, ticketId, entity } = request;

  return MutationLock.run(paths.root, () => {
    const located = findTicket(paths, ticketId);
    if (located === undefined) {
      fail("La ruta canónica solicitada no existe.", EXIT_SCHEMA);
    }

    const document = readAndValidate(paths, located);
    const date = fechaLocal(paths.root, new Date(request.now?.() ?? new Date()));

    const plan =
      entity === "ticket"
        ? applyTicket(document, request, date)
        : entity === "release"
          ? applyRelease(document, request)
          : applyPoint(document, request);

    finalizeMutation({
      paths,
      located,
      document,
      text: plan.text,
      action: `${entity}-transition`,
      details: plan.details,
      ...(plan.eventosPrevios === undefined ? {} : { eventosPrevios: plan.eventosPrevios }),
      ...(request.now === undefined ? {} : { now: request.now }),
    });

    return { details: plan.details };
  });
}

/** El texto nuevo y la línea informativa de una transición. */
interface Plan {
  readonly text: string;
  readonly details: string;
  /** Eventos que se anexan antes del de la transición, en la misma escritura. */
  readonly eventosPrevios?: readonly EventoPrevio[] | undefined;
}

/** Un evento que acompaña a una transición sin ser parte de ella. */
interface EventoPrevio {
  readonly action: string;
  readonly details: string;
}

/** Las banderas que no aplican a una entidad son un error, no un olvido. */
function assertNoExtraFlags(request: TransitionRequest): void {
  if (request.entity === "ticket") {
    if (request.pointId !== undefined || request.version !== undefined) {
      fail("--point-id y --version no aplican a una transición de ticket.");
    }
    return;
  }
  if (request.entity === "release") {
    if (request.pointId !== undefined) {
      fail("--point-id solo se usa con --entity point.");
    }
    return;
  }
  if (request.version !== undefined) {
    fail("--version solo se usa con --entity release.");
  }
}

/**
 * La entrega exige que lo declarado se haya corrido.
 *
 * `in_progress → awaiting_user_tests` es el momento en que el trabajo pasa a
 * manos de una persona, y hasta ahora pasaba con la palabra de quien lo hizo. Lo
 * que se exige acá no es una opinión: es **el recibo** de haber corrido los
 * criterios que declaran su test, sobre el estado actual del ticket.
 *
 * Las tres comprobaciones importan y por razones distintas. Que falte el recibo
 * significa que nadie corrió nada; que el recibo sea viejo —su hash de estado no
 * coincide con el ticket de ahora— significa que **lo que se probó no es lo que se
 * entrega**, y ese es el caso que un recibo sin hash dejaría pasar en silencio.
 *
 * Y el texto del ticket no es el código: el hash de estado no ve un archivo funcional
 * editado, creado o borrado después de la compuerta. Por eso el recibo guarda también el
 * árbol de trabajo que probó (`testedTree`) y acá se compara con el de ahora, sin el
 * propio registro (R-REV-001). Fuera de un repositorio git no hay árbol y vale solo el
 * texto; dentro de uno, un recibo sin árbol no prueba qué código se verificó y se repite.
 */
function exigirVerificacionMecanica(document: ParsedTicket, paths: RegistryPaths): void {
  const recibos = readReceipts(paths, document.fields.id).filter(
    (recibo) => recibo.gate === "qa-mechanical",
  );
  const ultimo = recibos[recibos.length - 1];

  if (ultimo === undefined) {
    fail(
      "La entrega requiere correr la verificación mecánica de los criterios:\n" +
        `  valmen gate qa-mechanical --id ${document.fields.id}\n` +
        "Sin eso, los criterios que declaran un test no se ejecutaron, y quien prueba " +
        "recibe trabajo que puede estar fallando.",
      EXIT_INVARIANT,
    );
  }

  if (ultimo.stateHash !== hashState(buildGateState(document.text))) {
    fail(
      "La verificación mecánica es anterior al último cambio del ticket: lo que se " +
        "probó no es lo que se está entregando. Vuelva a correrla.",
      EXIT_INVARIANT,
    );
  }

  const motivoDeArbol = motivoDeArbolNoVigente(
    ultimo,
    paths,
    document.fields.id,
    "qa-mechanical",
  );
  if (motivoDeArbol !== null) fail(motivoDeArbol, EXIT_INVARIANT);

  if (ultimo.outcome === "block") {
    fail(
      `La verificación mecánica bloqueó: ${ultimo.reason}. Corrija lo que falla y ` +
        "vuelva a correrla.",
      EXIT_INVARIANT,
    );
  }
}

/**
 * Con `code-review: exigida`, entregar pide la revisión del diff al día (R-REV-004, R-REV-005):
 * sin recibo, con un recibo de otro árbol, con un `block` o con un `review` sin firma de una
 * persona, se rechaza diciendo qué correr o quién decide. La tabla vive en `revisionPendiente`.
 */
function exigirRevisionDeCodigo(document: ParsedTicket, paths: RegistryPaths): void {
  const id = document.fields.id;
  const pendiente = revisionPendiente(paths, id, readReceipts(paths, id));
  if (pendiente !== null) fail(pendiente.motivo, EXIT_INVARIANT);
}

/**
 * Las compuertas cuyo veredicto hay que respetar al entrar a un estado.
 *
 * Se ata al **destino** y no al par origen→destino porque `blocked` sale hacia
 * `planned` y `approved` desde cualquier origen sin recordar de dónde vino: una
 * regla sobre `analyzed → planned` se esquiva con `analyzed → blocked → planned`, y
 * el registro real lo tiene.
 */
const COMPUERTA_DE_DESTINO: Readonly<Record<string, string>> = {
  planned: "analysis",
  approved: "plan",
};

/** Corta un motivo largo para citarlo en un mensaje. */
function resumir(texto: string): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  return limpio.length > 200 ? `${limpio.slice(0, 197)}...` : limpio;
}

/**
 * Entrar a `planned` o `approved` exige una decisión humana si la compuerta de esa
 * fase no aprobó (R-CDEF-004).
 *
 * Mira el **último** recibo vigente de la compuerta, con la decisión humana ya
 * colapsada sobre su corrida: si el último es `block` o `review` y nadie lo firmó, o
 * una persona lo rechazó, el movimiento se rechaza. Hubo recibos `block` anteriores
 * que se corrigieron y se volvieron a evaluar hasta un `approve`: eso es el flujo
 * sano y no se toca. Sin ningún recibo no hace nada; el hueco de avanzar sin pasar por
 * la compuerta es de otra regla (R-CTRL-001), no de ésta.
 *
 * Rechazar —y no firmar al avanzar— es a propósito: quien mueve el ticket es el
 * agente, y un `transition` que recibiera actor y frase le dejaría firmarse a sí mismo
 * en una sola llamada. La firma es un acto previo de la persona, por el camino que ya
 * existe (`recordHumanDecision`), y el avance la **lee**.
 *
 * Lo que sí deja el avance es la constancia: si procede por una decisión humana y el
 * ticket no tiene el evento que cita ese recibo —la decisión quedó solo en el recibo,
 * o anotar el evento falló—, devuelve el evento para que se anexe en la misma
 * escritura. La decisión vale aunque el ticket haya cambiado después del recibo: tras
 * dos bloqueos, lo normal es un artefacto ya corregido que la persona autoriza sin una
 * tercera corrida.
 */
function exigirDecisionDeCompuerta(
  document: ParsedTicket,
  paths: RegistryPaths,
  to: string,
  ahora: Date = new Date(),
): readonly EventoPrevio[] {
  const compuerta = COMPUERTA_DE_DESTINO[to];
  if (compuerta === undefined) return [];

  const id = document.fields.id;
  const veredicto = veredictoDeCompuerta(readReceipts(paths, id), compuerta);
  if (veredicto.tipo === "sin-recibo") return [];

  if (veredicto.tipo === "aprobada") {
    const decision = veredicto.recibo.humanDecision;
    // Aprobada por el evaluador: no hay firma que dejar, y el ticket lo dice por su
    // ausencia.
    if (decision === null) return [];
    if (tieneEventoDeDecision(document.blocks.Eventos ?? [], veredicto.recibo)) return [];
    return [
      {
        action: "gate-approved",
        details: describirDecisionHumana(veredicto.recibo, decision),
      },
    ];
  }

  const { recibo } = veredicto;
  const decision = recibo.humanDecision;
  // La decisión `approve` del revisor, registrada con las barreras del motor, deja avanzar un
  // `review`; se re-verifica ahora porque una línea del recibo no basta. Un `reject` del revisor no
  // la deja: sigue esperando a una persona. Un `block` nunca (SECURITY-ENGINE-APROBACION-POR-REVISOR).
  const delRevisor = (recibo as ReciboConRevisor).reviewerDecision;
  if (
    decision === null &&
    recibo.outcome === "review" &&
    delRevisor?.decision === "approve"
  ) {
    const motivo = motivoDeDecisionDelRevisorInvalida(
      paths.root,
      document,
      recibo as ReciboConRevisor,
      compuerta,
      ahora,
    );
    if (motivo === null) return [];
    fail(
      `No se puede pasar a \`${to}\`: la decisión del revisor sobre el recibo ${recibo.id} no vale.\n${motivo}`,
      EXIT_INVARIANT,
    );
  }
  if (decision !== null) {
    fail(
      `No se puede pasar a \`${to}\`: ${decision.actor} rechazó la compuerta \`${compuerta}\` ` +
        `(recibo ${recibo.id}): ${decision.reason.trim() === "" ? "sin motivo registrado" : resumir(decision.reason)}.\n` +
        "Corrige lo que pidió y vuelve a evaluar la compuerta.",
      EXIT_INVARIANT,
    );
  }

  fail(
    `No se puede pasar a \`${to}\`: el último recibo de la compuerta \`${compuerta}\` ` +
      `(${recibo.id}) está en \`${recibo.outcome}\` y no tiene una decisión humana registrada` +
      `${recibo.reason.trim() === "" ? "" : ` (${resumir(recibo.reason)})`}.\n` +
      "Ni el modelo ni quien mueve el ticket la sustituyen. Preséntale el veredicto a la persona " +
      "y, con su frase literal, registra su decisión:\n" +
      `  valmen gate-decide --id ${id} --receipt ${recibo.id} --decision approve ` +
      '--actor <nombre> --reason "<frase literal>"\n' +
      (recibo.outcome === "block"
        ? "Un bloqueo también se puede autorizar así: la frase queda en el recibo y en el ticket. "
        : "") +
      "Después repite el movimiento. Solo si quien pidió el trabajo te delegó esa aprobación " +
      "por escrito la registras tú; nunca se escribe como palabras suyas algo que no dijo. Si el " +
      "artefacto ya se corrigió, vuelve a evaluar la compuerta en vez de pedir la firma.",
    EXIT_INVARIANT,
  );
}

// ── Ticket ──────────────────────────────────────────────────────────────────

/**
 * Por qué la fuente de una aprobación del plan no vale, o `null` si vale.
 *
 * Una aprobación de fuente `revisor` o `autorizacion` se re-verifica contra el registro: el
 * evento solo dice que la hubo. La usan `approved` y la entrega de un ticket enmendado.
 */
function motivoDeFuenteDeAprobacionInvalida(
  paths: RegistryPaths,
  document: ParsedTicket,
  aprobacion: AprobacionDePlan,
  ahora: Date,
): string | null {
  if (aprobacion.source === FUENTE_REVISOR) {
    // La fuente `revisor` solo vale con la decisión del revisor en el recibo de plan vigente.
    const veredictoPlan = veredictoDeCompuerta(
      readReceipts(paths, document.fields.id),
      "plan",
    );
    return veredictoPlan.tipo === "sin-recibo"
      ? "El ticket no tiene recibo de la compuerta plan que respalde la decisión del revisor."
      : motivoDeDecisionDelRevisorInvalida(
          paths.root,
          document,
          veredictoPlan.recibo as ReciboConRevisor,
          "plan",
          ahora,
        );
  }
  if (aprobacion.source === FUENTE_AUTORIZACION) {
    return motivoDeAprobacionPorAutorizacionInvalida(
      paths.root,
      document,
      aprobacion,
      ahora,
    );
  }
  return null;
}

/**
 * Un ticket con el plan enmendado (`valmen plan-amend`) no se entrega sin la aprobación vigente
 * del plan enmendado: la enmienda cambió el hash y la aprobación anterior dejó de valer.
 * Un ticket sin enmienda no pasa por aquí.
 */
function exigirAprobacionDeLaEnmienda(
  document: ParsedTicket,
  paths: RegistryPaths,
  ahora: Date,
): void {
  const enmendado = (document.blocks.Eventos ?? []).some(
    (evento) => evento["action"] === PLAN_AMENDED_ACTION,
  );
  if (!enmendado) return;
  const id = document.fields.id;
  const aprobacion = aprobacionDePlanVigente(document);
  if (aprobacion.estado !== "vigente") {
    fail(
      `awaiting_user_tests requiere la aprobación vigente del plan enmendado (${aprobacion.estado}).\n` +
        `${aprobacion.motivo}\n` +
        "Evalúa la compuerta del plan enmendado y apruébala:\n" +
        `  valmen gate plan --id ${id} --evaluator cascade\n` +
        `  valmen approve-by-authorization --id ${id} --stage plan   (si da APPROVE)\n` +
        `  valmen review-agent --id ${id} --stage plan --record      (si da REVIEW)`,
      EXIT_INVARIANT,
    );
  }
  const motivo = motivoDeFuenteDeAprobacionInvalida(
    paths,
    document,
    aprobacion.aprobacion,
    ahora,
  );
  if (motivo !== null) {
    fail(
      `awaiting_user_tests requiere la aprobación vigente del plan enmendado.\n${motivo}`,
      EXIT_INVARIANT,
    );
  }
}

function applyTicket(
  document: ParsedTicket,
  request: TransitionRequest,
  date: string,
): Plan {
  assertNoExtraFlags(request);
  const { to, reason } = request;
  const current = document.fields.workflow_status;

  assertTransition("ticket", current, to);

  // Reabrir un ticket cerrado es la única arista hacia atrás, y solo vale
  // mientras el trabajo no se haya publicado: una release publicada no se
  // despublica, y un ticket dentro de ella tampoco.
  const reopening = current === "closed" && to === "changes_requested";
  let motivo = "";
  if (reopening) {
    if (document.fields.release_status !== "unreleased") {
      fail(
        "Solo se puede reabrir un ticket cerrado que permanezca unreleased.",
        EXIT_INVARIANT,
      );
    }
    motivo = validateText(reason ?? null, "reason");
  } else if (reason !== undefined) {
    fail("--reason solo aplica al reabrir un ticket cerrado no publicado.", EXIT_INVARIANT);
  }

  // Las precondiciones del destino, en el orden de la referencia.
  if (to === "planned" && !hasSubstantivePlan(document.sections.Plan ?? "")) {
    fail("No se puede marcar planned con placeholders o un plan vacío.", EXIT_INVARIANT);
  }
  if (to === "approved" && !hasPlanGate(document)) {
    // El mensaje trae la forma exacta de la línea a propósito. Antes decía qué
    // falta y no cómo escribirlo, así que un agente que ya tenía la aprobación de
    // la persona quedaba adivinando la redacción —y el humano, mirando—.
    fail(
      "approved requiere aprobación explícita del PO o razón de gate no exigible.\n" +
        "En `## Plan`, una línea así:\n" +
        "  - Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan).\n" +
        (isCriticalPlanGate(document)
          ? "Este ticket la exige —su tipo o sus impactos la vuelven crítica—, así que la " +
            "razón de gate no exigible no aplica."
          : "Si la compuerta no se exige, alcanza con una línea `- Gate no exigible: <razón>`."),
      EXIT_INVARIANT,
    );
  }
  if (to === "approved" && !hasStructuredPlan(document.sections.Plan ?? "")) {
    fail(
      "approved requiere un plan proporcional estructurado con al menos dos pasos reales.",
      EXIT_INVARIANT,
    );
  }
  let eventosPrevios: readonly EventoPrevio[] = [];
  if (to === "planned" || to === "approved") {
    eventosPrevios = exigirDecisionDeCompuerta(
      document,
      request.paths,
      to,
      new Date(request.now?.() ?? new Date()),
    );
  }
  if (to === "approved") {
    // La aprobación es un hecho registrado con autor y atado al plan, no una frase del
    // plan (R-CTRL-001). La línea de arriba sigue siendo la constancia legible, pero ya
    // no basta: sin el evento vigente, o con el plan cambiado, no se entra a `approved`.
    const aprobacion = aprobacionDePlanVigente(document);
    if (aprobacion.estado !== "vigente") {
      fail(
        `approved requiere la aprobación del plan registrada.\n${aprobacion.motivo}\n` +
          "Regístrala con las palabras literales de quien aprueba:\n" +
          `  valmen approve-plan --id ${document.fields.id} --actor "<nombre>" --source cli --quote "<frase>"`,
        EXIT_INVARIANT,
      );
    }
    // Una aprobación atribuida a una autorización se re-verifica contra el registro: el evento solo
    // dice que la hubo, y una revocación posterior la anula (R-APRO-002).
    const porRevisor = aprobacion.aprobacion.source === FUENTE_REVISOR;
    const porAutorizacion =
      aprobacion.aprobacion.source === FUENTE_AUTORIZACION || porRevisor;
    const motivoDeFuente = motivoDeFuenteDeAprobacionInvalida(
      request.paths,
      document,
      aprobacion.aprobacion,
      new Date(request.now?.() ?? new Date()),
    );
    if (motivoDeFuente !== null) {
      fail(
        `approved requiere la aprobación del plan vigente.\n${motivoDeFuente}`,
        EXIT_INVARIANT,
      );
    }
    eventosPrevios = [
      ...eventosPrevios,
      {
        action: "plan-approval-verified",
        details: porAutorizacion
          ? `Aprobación del plan vigente: ${aprobacion.aprobacion.actor} (fuente ${aprobacion.aprobacion.source}, ` +
            `hash ${aprobacion.aprobacion.authorizationHash ?? "?"}), plan ${aprobacion.aprobacion.planHash}.`
          : `Aprobación del plan vigente: ${aprobacion.aprobacion.actor} (fuente ${aprobacion.aprobacion.source}), ` +
            `plan ${aprobacion.aprobacion.planHash}.`,
      },
    ];
  }
  if (to === "awaiting_user_tests") {
    exigirAprobacionDeLaEnmienda(
      document,
      request.paths,
      new Date(request.now?.() ?? new Date()),
    );
    exigirVerificacionMecanica(document, request.paths);
    const pantalla = verificacionDePantallaPendiente(request.paths.root, document);
    if (pantalla !== null) fail(pantalla.motivo, EXIT_INVARIANT);
    if (codeReviewExigida(request.paths.root)) {
      exigirRevisionDeCodigo(document, request.paths);
    }
  }

  if (to === "in_qa") {
    // Un resultado «por política» en Pruebas se comprueba contra el registro, no solo por su forma.
    const invalido = motivoDePruebasPorPoliticaInvalido(
      request.paths.root,
      request.ticketId,
      document,
    );
    if (invalido !== null) fail(invalido, EXIT_INVARIANT);
  }

  if (to === "in_qa" && !hasRecordedUserTestOutcome(document)) {
    fail(
      "in_qa requiere resultado del PO u omisión explícita documentada en Pruebas.",
      EXIT_INVARIANT,
    );
  }

  if (to === "changes_requested" && !reopening) {
    const qa = document.blocks.QA ?? [];
    const ultimo = qa[qa.length - 1];
    if (
      qa.length === 0 ||
      (ultimo?.result !== "changes_requested" && ultimo?.result !== "failed")
    ) {
      fail("changes_requested requiere un ciclo QA cerrado con hallazgos.", EXIT_INVARIANT);
    }
  }

  let text = document.text;

  if (to === "qa_approved") {
    // Un cierre por política se comprueba contra el registro, no solo por su forma (R-QAAG-006).
    const invalido = motivoDeCierrePorPoliticaInvalido(
      request.paths.root,
      request.ticketId,
      document,
    );
    if (invalido !== null) fail(invalido, EXIT_INVARIANT);
    if (hasApprovedQaCycle(document.blocks.QA ?? [])) {
      if (document.fields.qa_status !== "approved") {
        fail("El historial QA aprobado no coincide con qa_status.", EXIT_INVARIANT);
      }
    } else if (hasValidQaWaiver(document)) {
      // Camino de exención: aquí el comando sí escribe el estado de QA.
      text = replaceFrontmatterField(text, "qa_status", "waived");
    } else {
      fail(
        "qa_approved requiere ciclo QA confirmado o exención confirmada por el PO.",
        EXIT_INVARIANT,
      );
    }
    const bloqueante = (document.blocks.Puntos ?? []).some((punto) =>
      BLOCKING_POINT_STATES.includes(
        punto.status as (typeof BLOCKING_POINT_STATES)[number],
      ),
    );
    if (bloqueante) {
      fail("qa_approved está bloqueado por puntos pendientes.", EXIT_INVARIANT);
    }
  }

  if (to === "closed") {
    // Un dependiente no se cierra antes que su dependencia (R-DEP-002): el grafo de la feature
    // manda y una dependencia ausente del registro tampoco cuenta como cerrada.
    const dependenciasAbiertas = dependenciasEnGrafos(request.paths, request.ticketId)
      .map((id) => ({ id, estado: estadoEnRegistro(request.paths, id) }))
      .filter(({ estado }) => estado !== "closed");
    if (dependenciasAbiertas.length > 0) {
      fail(
        `closed requiere que sus dependencias estén cerradas: ${dependenciasAbiertas
          .map(({ id, estado }) => `${id} (${estado})`)
          .join(", ")}.`,
        EXIT_INVARIANT,
      );
    }
    const qaStatus = document.fields.qa_status;
    if (qaStatus !== "approved" && qaStatus !== "waived") {
      fail("closed requiere QA aprobada o eximida.", EXIT_INVARIANT);
    }
    if (qaStatus === "approved" && !hasApprovedQaCycle(document.blocks.QA ?? [])) {
      fail("closed requiere un ciclo QA aprobado y confirmado.", EXIT_INVARIANT);
    }
    // Un punto en `verified` es un hallazgo que nadie cerró (R-CIE-001): `qa_approved` lo deja
    // pasar a propósito, pero el ticket no se cierra con él abierto.
    const verificados = (document.blocks.Puntos ?? [])
      .filter((punto) => punto.status === "verified")
      .map((punto) => String(punto.id));
    if (verificados.length > 0) {
      fail(
        `closed requiere que ningún punto siga en verified: ${verificados.join(", ")}. ` +
          "Ciérralo antes con `valmen transition --entity point --point-id <ID> --to closed`.",
        EXIT_INVARIANT,
      );
    }
    // Cada criterio, marcado o declarado «no aplica» con su motivo (R-CTRL-004): un cierre
    // con criterios sin marcar afirma a la vez que el ticket está aprobado y que hay
    // criterios que nadie miró.
    const sinMarcar = unmarkedCriteria(document.text);
    if (sinMarcar.length > 0) fail(unmarkedMessage(sinMarcar), EXIT_INVARIANT);
    // Un «no aplica» que difiere el trabajo cita el ticket que lo retoma, y ese ticket existe
    // (R-CIE-002): si no, el criterio queda aplazado sin que nadie lo vaya a retomar.
    const diferidos = deferredWithoutFollowUp(
      document.text,
      request.ticketId,
      (id) => findTicket(request.paths, id) !== undefined,
    );
    if (diferidos.length > 0) fail(deferredMessage(diferidos), EXIT_INVARIANT);
    const cierreCoherente = (document.blocks.Cierre ?? []).some(
      (entrada) => entrada.qa_status === qaStatus,
    );
    if (!cierreCoherente) {
      fail("closed requiere un intento de cierre coherente con QA.", EXIT_INVARIANT);
    }
    const porRatificar = decisionesPorRatificar(document);
    if (porRatificar.length > 0) {
      fail(
        mensajeDeRatificacionPendiente(document.fields.id, porRatificar),
        EXIT_INVARIANT,
      );
    }
  }

  if (reopening) {
    // La reapertura anexa un ciclo QA completo: uno de arranque, que hereda el
    // build y el ambiente del ciclo anterior, y uno de cierre con el hallazgo
    // como único `findings`. Sin las dos entradas, el bloque quedaría impar y el
    // ciclo siguiente no podría cerrarse.
    const qa = (document.blocks.QA ?? []).map((entrada) => ({ ...entrada }));
    const anterior = qa[qa.length - 2];
    if (anterior === undefined) {
      // La referencia indexa `qa_entries[-2]` sin comprobarlo y revienta con un
      // `IndexError` que nadie captura. Aquí se dice qué pasa.
      fail(
        "No se puede reabrir: el historial QA no tiene un ciclo anterior del que heredar el build.",
        EXIT_INVARIANT,
      );
    }
    qa.push(
      qaEntry(nextId(qa, "QA"), date, {
        build_reference: anterior.build_reference,
        environment: anterior.environment,
        result: "pending",
      }),
    );
    qa.push(
      qaEntry(nextId(qa, "QA"), date, {
        result: "changes_requested",
        findings: [motivo],
      }),
    );
    text = replaceBlock(text, "QA", qa);
    text = replaceFrontmatterField(text, "qa_status", "pending");
  }

  text = replaceFrontmatterField(text, "workflow_status", to);

  let details = `Workflow: ${current} -> ${to}.`;
  if (reopening) details += ` Reapertura por hallazgo: ${motivo}`;
  return { text, details, ...(eventosPrevios.length === 0 ? {} : { eventosPrevios }) };
}

// ── Release ─────────────────────────────────────────────────────────────────

function applyRelease(document: ParsedTicket, request: TransitionRequest): Plan {
  assertNoExtraFlags(request);
  const { to, version } = request;
  const current = document.fields.release_status;

  assertTransition("release", current, to);

  let text = document.text;

  if (to === "planned") {
    if (version === undefined || !SEMVER_RE.test(version)) {
      fail("release planned requiere --version SemVer sin prefijo v.", EXIT_INVARIANT);
    }
    text = replaceFrontmatterField(text, "target_release", version);
  } else if (to === "released") {
    const target = document.fields.target_release;
    const elegida =
      version !== undefined && version !== ""
        ? version
        : target !== "null"
          ? target
          : undefined;
    if (elegida === undefined || !SEMVER_RE.test(elegida)) {
      fail("release released requiere una versión SemVer objetivo.", EXIT_INVARIANT);
    }
    if (target === "null" || elegida !== target) {
      fail("released_in debe coincidir con target_release.", EXIT_INVARIANT);
    }
    text = replaceFrontmatterField(text, "released_in", elegida);
  } else if (version !== undefined) {
    // Ojo: la referencia sale aquí con **2**, no con 3 como el resto de los
    // errores de esta rama. Es una incoherencia suya, y se conserva a propósito:
    // un script que hoy distinga «error de uso» de «transición ilegal» por el
    // código seguiría funcionando. Corregirlo sería una divergencia observable
    // disfrazada de mejora.
    fail("--version no aplica a release not_applicable.", EXIT_SCHEMA);
  }

  if (
    to === "not_applicable" &&
    (document.fields.target_release !== "null" || document.fields.released_in !== "null")
  ) {
    fail("not_applicable exige target_release y released_in null.", EXIT_INVARIANT);
  }

  text = replaceFrontmatterField(text, "release_status", to);
  return { text, details: `Release: ${current} -> ${to}.` };
}

// ── Punto ───────────────────────────────────────────────────────────────────

function applyPoint(document: ParsedTicket, request: TransitionRequest): Plan {
  assertNoExtraFlags(request);
  const { to, pointId, reason } = request;

  if (pointId === undefined || pointId === "") {
    fail("--entity point requiere --point-id.");
  }

  const puntos = (document.blocks.Puntos ?? []).map((punto) => ({ ...punto }));
  const punto = puntos.find((candidato) => candidato.id === pointId);
  if (punto === undefined) {
    fail("El punto indicado no existe.", EXIT_INVARIANT);
  }

  const current = String(punto.status);
  assertTransition("point", current, to);

  const esTerminal = TERMINAL_POINT_STATES.includes(
    to as (typeof TERMINAL_POINT_STATES)[number],
  );

  if (esTerminal) {
    const motivo = reason === undefined ? "" : validateText(reason, "reason");
    if (motivo === "") {
      fail("Los estados terminales del punto requieren --reason.", EXIT_INVARIANT);
    }
    punto.terminal_reason = motivo;
  } else if (reason !== undefined) {
    fail("--reason solo aplica a estados terminales de punto.", EXIT_INVARIANT);
  }

  if (to === "verified") {
    const retests = (document.blocks.Retests ?? []).filter(
      (entrada) => entrada.point_id === pointId,
    );
    const ultimo = retests[retests.length - 1];
    if (retests.length === 0 || ultimo?.result !== "approved" || !ultimo?.po_confirmation) {
      fail("verified requiere un retest aprobado y confirmado por el PO.", EXIT_INVARIANT);
    }
  }

  punto.status = to;
  const text = replaceBlock(document.text, "Puntos", puntos);
  return { text, details: `${pointId}: ${current} -> ${to}.` };
}

/** El `workflow_status` de un ticket del registro, o `ausente` si no existe o no lo declara. */
function estadoEnRegistro(paths: RegistryPaths, ticketId: string): string {
  const texto = findTicket(paths, ticketId)?.text;
  if (texto === undefined) return "ausente";
  const encabezado = texto.split(/\r?\n---\r?\n/)[0] ?? "";
  return /^workflow_status:\s*(\S+)/m.exec(encabezado)?.[1] ?? "ausente";
}
