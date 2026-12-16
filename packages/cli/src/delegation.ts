/**
 * `valmen delegation`: el modo de corrida delegada.
 *
 * El PO delega en un mensaje una feature o una lista de tickets; el agente los
 * trabaja uno tras otro. Esto es lo que antes se reescribía con scripts en cada
 * corrida (`docs/referencia-corrida-autonoma/`): los pasos mecánicos que se
 * repiten por ticket, con las cinco fricciones medidas resueltas en código.
 *
 * Lo que **no** hace: escribir el análisis, el plan o el código —eso es del
 * agente—, decidir un BLOCK ni un gate humano duro, ni commitear o publicar.
 *
 * Vive en el CLI y no en el motor porque necesita la decisión humana sobre un
 * recibo (`recordHumanDecision`, del servidor) y el routing de modelos del
 * proyecto; el motor guarda el registro y las reglas puras (`engine/delegation`).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { relative, sep } from "node:path";

import { EXIT_INVARIANT, EXIT_SCHEMA, parseTicket, toFailure } from "@valmen/core";
import { extractCriteriaSpecs } from "@valmen/gate";
import {
  escribirInformeDeCierre,
  type Delegation,
  type RegistryPaths,
  FUENTE_DELEGACION,
  anotarFaseTrasTransicion,
  appendDelegationEvent,
  assertInScope,
  codeReviewExigida,
  computeNextStep,
  delegationEvents,
  delegationFinish,
  UNATTENDED_ENV,
  qaRunAuthorizationDeclarada,
  crearAutorizacionDeCorrida,
  delegatedTickets,
  decisionesPorRatificar,
  delegationProgress,
  dependenciasDelTicket,
  evaluarDependenciaDelRegistro,
  fechaLocal,
  inventarioDelCierre,
  ramaBaseDelProyecto,
  finishDelegation,
  grantDelegation,
  hardGateStop,
  markManualCriteria,
  fasesPath,
  readReceipts,
  receiptsPath,
  guardarConsumoDeFases,
  registrarInicioDeFase,
  registrarTranscripcionDeFase,
  renderPreReview,
  resolveDelegation,
  revisionPendiente,
  reviewBeforeGate,
  ticketPathFor,
  transition,
  veredictoDeCompuerta,
  verificacionDePantallaPendiente,
} from "@valmen/engine";
import { recordHumanDecision } from "@valmen/server";

import { type CommandResult, validateOne } from "./commands.js";
import {
  aprobarPlanConFrase,
  cerrarConQaDelPo,
  editarTicket,
  leer,
  resolverCompuerta,
} from "./ceremony.js";

type Flags = Readonly<Record<string, string | true>>;

const ACTOR = "Claude Code por delegación del PO";

function ok(stdout: string): CommandResult {
  return { stdout, stderr: "", exitCode: 0 };
}
function error(stderr: string, exitCode: number): CommandResult {
  return { stdout: "", stderr: stderr.endsWith("\n") ? stderr : `${stderr}\n`, exitCode };
}
function texto(flags: Flags, nombre: string): string | undefined {
  const v = flags[nombre];
  return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;
}

/** Lo que el orquestador necesita de fuera: se inyecta para poder probarlo sin red ni git. */
export interface DelegationDeps {
  readonly runGate: (gateId: string, ticketId: string) => Promise<CommandResult>;
  readonly decide: typeof recordHumanDecision;
  /** Carpeta personal donde viven las transcripciones del cliente; se inyecta para probar. */
  readonly home?: string;
  /** El HEAD vigente: es lo que `qa-start` compara, no el commit de la implementación. */
  readonly head: (root: string) => string;
  /** Los archivos con cambios sin commitear entre los dados. */
  readonly dirty: (root: string, files: readonly string[]) => string[];
  /**
   * La revisión previa de la compuerta, en código y sin modelo. Opcional: por defecto es la
   * misma `reviewBeforeGate` que corre la compuerta, y quien no la pasa (el MCP) no cambia.
   */
  readonly precheck?: (input: {
    readonly root: string;
    readonly ticketText: string;
    readonly gateId: string;
  }) => ReturnType<typeof reviewBeforeGate>;
}

export const REAL_GIT: Pick<DelegationDeps, "head" | "dirty"> = {
  head: (root) =>
    execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
  dirty: (root, files) =>
    execFileSync("git", ["status", "--porcelain", "--", ...files], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
      .split("\n")
      .filter((l) => l.trim() !== "")
      .map((l) => l.slice(3)),
};

/** Las dependencias de siempre: la decisión humana del servidor y git de verdad. */
export function delegationDeps(runGate: DelegationDeps["runGate"]): DelegationDeps {
  return { runGate, decide: recordHumanDecision, ...REAL_GIT };
}

/** Una parada: lo que se dice, y a quién le toca. Queda anotada en la delegación. */
function parada(
  paths: RegistryPaths,
  delegation: Delegation,
  ticketId: string,
  motivo: string,
): CommandResult {
  appendDelegationEvent(paths.root, delegation.id, {
    kind: "stop",
    ticketId,
    detail: motivo,
  });
  return error(`DETENIDO en ${ticketId}: ${motivo}`, EXIT_INVARIANT);
}

/** La compuerta resuelta por delegación: la cadena es la común de `ceremony.ts`. */
function resolverPorDelegacion(
  paths: RegistryPaths,
  delegation: Delegation,
  ticketId: string,
  gateId: string,
  motivo: string | undefined,
  deps: DelegationDeps,
  siempre = false,
): Promise<string | null> {
  return resolverCompuerta(
    paths,
    ticketId,
    gateId,
    motivo,
    deps,
    {
      via: "delegación",
      actor: ACTOR,
      canal: "delegation",
      descripcion: `por delegación ${delegation.id} del PO ${delegation.actor}`,
      frase: delegation.quote,
      anotar: (detail) =>
        appendDelegationEvent(paths.root, delegation.id, {
          kind: "decision",
          ticketId,
          detail,
        }),
      reglaDeReview: true,
    },
    siempre,
  );
}

export interface AdvanceOptions {
  readonly reason?: string | undefined;
}

/**
 * `delegation advance`: de la fase de análisis a `in_progress`.
 *
 * Se llama con el análisis y el plan **ya escritos** en el ticket. Retoma donde
 * esté el ticket: `intake`, `analyzed`, `planned` o `approved`.
 *
 * Si en la misma llamada que aprueba el análisis la compuerta plan no deja recibo (la revisión
 * previa rechazó el plan: sin escribir o con criterios sin anotar), la llamada termina con un
 * `note` y el siguiente paso «escribir o corregir el plan», sin `stop`. Con el ticket ya en
 * `planned` al empezar, la misma falla anota `stop` (R-PAR-002).
 */
export async function advanceDelegated(
  paths: RegistryPaths,
  delegation: Delegation,
  ticketId: string,
  options: AdvanceOptions,
  deps: DelegationDeps,
): Promise<CommandResult> {
  assertInScope(paths, delegation, ticketId);
  const dura = hardGateStop(leer(paths, ticketId));
  if (dura !== null) return parada(paths, delegation, ticketId, dura);

  const pasos: string[] = [];
  const mover = (to: string): CommandResult | null => {
    const v = validateOne(paths, ticketId);
    if (v.exitCode !== 0) return v;
    transition({ paths, ticketId, entity: "ticket", to });
    pasos.push(to);
    return null;
  };
  const estado = (): string => parseTicket(leer(paths, ticketId)).fields.workflow_status;
  const empezoEnPlanned = estado() === "planned";

  try {
    if (estado() === "intake") {
      const fallo = mover("analyzed");
      if (fallo !== null) return fallo;
    }
    if (estado() === "analyzed") {
      const stop = await resolverPorDelegacion(
        paths,
        delegation,
        ticketId,
        "analysis",
        options.reason,
        deps,
      );
      if (stop !== null) return parada(paths, delegation, ticketId, stop);
      const fallo = mover("planned");
      if (fallo !== null) return fallo;
    }
    if (estado() === "planned") {
      const stop = await resolverPorDelegacion(
        paths,
        delegation,
        ticketId,
        "plan",
        options.reason,
        deps,
      );
      if (stop !== null) {
        // Plan aún sin escribir o corregir, recién llegado a `planned`: no es una parada.
        if (!empezoEnPlanned && stop.startsWith("la compuerta plan no dejó recibo")) {
          appendDelegationEvent(paths.root, delegation.id, {
            kind: "note",
            ticketId,
            detail: `avanzó a planned (${pasos.join(" → ")}); falta escribir o corregir el plan: ${stop}`,
          });
          return ok(
            `${ticketId}: planned (pasó por ${pasos.join(" → ")}). ` +
              "Siguiente paso: escribir o corregir el plan; luego vuelve a llamar a " +
              `\`delegation advance\`.\n${stop}\n`,
          );
        }
        return parada(paths, delegation, ticketId, stop);
      }
      // La aprobación del plan se atribuye a la política humana —la delegación— y
      // cita sus palabras: nunca al modelo. El motor exige la aprobación registrada para
      // entrar a `approved` (R-CTRL-001).
      aprobarPlanConFrase(paths, ticketId, {
        actor: delegation.actor,
        source: FUENTE_DELEGACION,
        quote: delegation.quote,
        viaDelegacion: true,
        linea:
          `- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por ` +
          `delegación ${delegation.id} del ${fechaLocal(paths.root, new Date(delegation.at))} («${delegation.quote.replaceAll("\n", " ")}»); ` +
          "compuerta `plan` decidida y registrada en su recibo.",
      });
      const fallo = mover("approved");
      if (fallo !== null) return fallo;
    }
    if (estado() === "approved") {
      const fallo = mover("in_progress");
      if (fallo !== null) return fallo;
    }
  } catch (caught) {
    const f = toFailure(caught);
    return error(f.message, f.exitCode);
  }

  appendDelegationEvent(paths.root, delegation.id, {
    kind: "note",
    ticketId,
    detail: `avanzó a ${estado()}${pasos.length > 0 ? ` (${pasos.join(" → ")})` : ""}`,
  });
  return ok(
    `${ticketId}: ${estado()}${pasos.length > 0 ? ` (pasó por ${pasos.join(" → ")})` : ""}. ` +
      "Listo para implementar.\n",
  );
}

/** Las fases del subagente que el paso compuesto cierra, con el estado donde aplica su compuerta. */
const FASES_COMPUESTAS = {
  analysis: { entrada: ["intake", "analyzed"], destino: "analyzed" },
  plan: { entrada: ["analyzed", "planned"], destino: "planned" },
} as const;

/** Las fases que un subagente o una sesión marca al empezar; la verificación es del responsable. */
const FASES_CON_INICIO: readonly string[] = ["analysis", "plan", "implementation"];

export type FaseCompuesta = keyof typeof FASES_COMPUESTAS;

export function esFaseCompuesta(valor: string): valor is FaseCompuesta {
  return Object.hasOwn(FASES_COMPUESTAS, valor);
}

/** Anexa la fila medida de la fase que la transición cerró; un error se dice, no deshace nada. */
function avisarFase(paths: RegistryPaths, ticketId: string, to: string): void {
  const { aviso } = anotarFaseTrasTransicion(paths, ticketId, to);
  if (aviso !== null) process.stderr.write(`${aviso}\n`);
}

/** El nombre de una ruta como la espera `git add`: relativa al registro y con barras. */
function rutaDeGit(root: string, ruta: string): string {
  return relative(root, ruta).split(sep).join("/");
}

/**
 * La línea del commit WIP de una fase: el ticket y su recibo, con lo que `git status` ve sucio.
 *
 * Nunca nombra `tickets/index.md` —lo comparten todas las ramas y lo regenera el orquestador al
 * integrar— ni usa `-A`. El CLI no commitea: imprime el comando y lo corre quien cerró la fase.
 */
function lineaWip(
  paths: RegistryPaths,
  ticketId: string,
  fase: string,
  resultado: string,
  deps: Pick<DelegationDeps, "dirty">,
): string {
  const candidatos = [
    rutaDeGit(paths.root, ticketPathFor(paths, ticketId)),
    rutaDeGit(paths.root, receiptsPath(paths, ticketId)),
    // La fila medida de la fase (R-MED-001) va al final: es lo último que se agrega.
    rutaDeGit(paths.root, fasesPath(paths.root)),
  ];
  let sucios: string[];
  try {
    sucios = deps.dirty(paths.root, candidatos);
  } catch {
    return "WIP: este registro no es un repositorio git, no hay rama donde commitear.";
  }
  const archivos = candidatos.filter((c) => sucios.includes(c));
  if (archivos.length === 0) return "WIP: nada que commitear.";
  return (
    `WIP: valmen secrets && git add ${archivos.join(" ")} && ` +
    `git commit -m "wip(${ticketId}): ${fase} ${resultado}"`
  );
}

/**
 * `delegation advance --phase analysis|plan`: cierra **una** fase del subagente en un paso.
 *
 * Es la secuencia que el brief listaba en cuatro comandos —validar, mover al estado donde aplica
 * la compuerta, revisión previa, compuerta— con una salida de cuatro líneas: el resultado, el
 * recibo, el siguiente paso que calcula `valmen resume` y el comando del commit WIP.
 *
 * Lo que **no** hace: aprobar el plan, decidir una REVIEW o un BLOCK, commitear, ni leer o
 * escribir la delegación. Sale con 0 si la compuerta aprobó y con 3 si queda en manos de alguien.
 */
export async function cerrarFase(
  paths: RegistryPaths,
  ticketId: string,
  fase: FaseCompuesta,
  deps: DelegationDeps,
): Promise<CommandResult> {
  const { entrada, destino } = FASES_COMPUESTAS[fase];
  const estado = (): string => parseTicket(leer(paths, ticketId)).fields.workflow_status;
  try {
    const inicial = estado();
    if (!(entrada as readonly string[]).includes(inicial)) {
      return error(
        `${ticketId} está en ${inicial}: la fase ${fase} se cierra desde ${entrada.join(" o ")}.`,
        EXIT_INVARIANT,
      );
    }

    // La revisión previa corre antes de mover: con hallazgos el ticket no cambia de estado.
    const revision = (deps.precheck ?? reviewBeforeGate)({
      root: paths.root,
      ticketText: leer(paths, ticketId),
      gateId: fase,
    });
    if (revision.findings.length > 0) {
      const informe = renderPreReview(fase, ticketId, revision).split("\n").filter(Boolean);
      const dicho = informe.slice(0, 8);
      if (informe.length > dicho.length) {
        dicho.push(`  … y ${informe.length - dicho.length} más.`);
      }
      return error(
        [...dicho, `Detalle: valmen precheck ${fase} --id ${ticketId}`].join("\n"),
        EXIT_INVARIANT,
      );
    }

    if (inicial !== destino) {
      const v = validateOne(paths, ticketId);
      if (v.exitCode !== 0) return v;
      transition({ paths, ticketId, entity: "ticket", to: destino });
      avisarFase(paths, ticketId, destino);
    }

    // Mismo criterio que `resolverCompuerta`: un veredicto aprobado vigente no se vuelve a pedir.
    let veredicto = veredictoDeCompuerta(readReceipts(paths, ticketId), fase);
    if (veredicto.tipo !== "aprobada") {
      const corrida = await deps.runGate(fase, ticketId);
      veredicto = veredictoDeCompuerta(readReceipts(paths, ticketId), fase);
      if (veredicto.tipo === "sin-recibo") {
        return error(
          `${ticketId}: la compuerta ${fase} no dejó recibo (estado ${estado()}): ` +
            `${(corrida.stderr || corrida.stdout).trim().slice(-300)}`,
          EXIT_INVARIANT,
        );
      }
    }

    const resultado =
      veredicto.tipo === "aprobada"
        ? "APPROVE"
        : veredicto.tipo === "bloqueada"
          ? "BLOCK"
          : "REVIEW";
    const recibo = veredicto.recibo;
    const motivo = recibo.reason.replace(/\s+/g, " ").trim().slice(0, 160);
    const siguiente = computeNextStep(
      paths,
      parseTicket(leer(paths, ticketId)),
      readReceipts(paths, ticketId),
    );
    const que = (siguiente.alto ?? siguiente.pasos[0] ?? "—").replace(/\s+/g, " ").trim();
    const salida =
      [
        `${ticketId}: ${fase} ${resultado} · estado ${estado()}`,
        `Recibo: ${recibo.id}${motivo === "" ? "" : ` — ${motivo}`}`,
        `Siguiente: ${siguiente.fase} — ${que}`,
        lineaWip(paths, ticketId, fase, resultado, deps),
      ].join("\n") + "\n";
    return resultado === "APPROVE"
      ? ok(salida)
      : { stdout: salida, stderr: "", exitCode: EXIT_INVARIANT };
  } catch (caught) {
    const f = toFailure(caught);
    return error(f.message, f.exitCode);
  }
}

export interface CloseOptions {
  readonly files: readonly string[];
  readonly environment: string | undefined;
  /** Qué se ejecutó y qué dio, en una línea: es la descripción de la evidencia. */
  readonly tests: string | undefined;
  readonly testsPassed: boolean;
  readonly technicalSummary: string | undefined;
  readonly functionalSummary: string | undefined;
  readonly releaseImpact: string | undefined;
  readonly visual: boolean;
  /** Las palabras del PO al confirmar un ticket que esperaba su validación. */
  readonly poConfirmation: string | undefined;
  readonly usageSource: string | undefined;
  readonly confidence: string | undefined;
  readonly model: string | undefined;
  readonly notes: string | undefined;
}

/** Criterios que solo puede verificar una persona y siguen sin marcar. */
function criteriosDelPo(textoTicket: string): string[] {
  const seccion = parseTicket(textoTicket).sections["Criterios de aceptación"];
  const abiertos = seccion.split("\n").filter((l) => /^\s*-\s+\[ \]/.test(l));
  return extractCriteriaSpecs(seccion)
    .filter((c) => c.manual)
    .map((c) => c.text)
    .filter((t) => abiertos.some((l) => l.includes(t.slice(0, 40))));
}

/**
 * `delegation close`: de `in_progress` a `closed`, o a `awaiting_user_tests`.
 *
 * Las cinco fricciones de la corrida real, en código: el punto lleva `--files`
 * (1), el QA arranca con el HEAD vigente (2 y 3), la feature se avanza con
 * `feature advance` (4) y el consumo se declara `manual:` sin números (5).
 */
export async function closeDelegated(
  paths: RegistryPaths,
  delegation: Delegation,
  ticketId: string,
  o: CloseOptions,
  deps: DelegationDeps,
): Promise<CommandResult> {
  assertInScope(paths, delegation, ticketId);
  const inicial = leer(paths, ticketId);
  const dura = hardGateStop(inicial);
  if (dura !== null) return parada(paths, delegation, ticketId, dura);

  const estado = parseTicket(inicial).fields.workflow_status;
  if (
    estado !== "in_progress" &&
    estado !== "awaiting_user_tests" &&
    estado !== "qa_approved"
  ) {
    return error(
      `${ticketId} está en ${estado}: el cierre delegado parte de in_progress, de awaiting_user_tests o de qa_approved.`,
      EXIT_INVARIANT,
    );
  }
  const faltan = [
    ["--environment", o.environment],
    ["--tests", o.tests],
    ["--technical-summary", o.technicalSummary],
    ["--functional-summary", o.functionalSummary],
    ["--release-impact", o.releaseImpact],
  ].filter(([, v]) => v === undefined);
  if (faltan.length > 0) {
    return error(
      `delegation close requiere ${faltan.map(([n]) => n).join(", ")}.`,
      EXIT_SCHEMA,
    );
  }
  const environment = o.environment as string;
  const tests = (o.tests as string).replace(/`/g, "");

  try {
    let palabrasDelPo: string;
    if (estado === "in_progress") {
      if (!o.testsPassed) {
        return error(
          "delegation close requiere --tests-passed: el agente declara que ejecutó las pruebas del " +
            "ticket y dieron el resultado esperado. Sin eso no se cierra nada.",
          EXIT_SCHEMA,
        );
      }
      if (o.files.length === 0) {
        return error(
          "delegation close requiere --files con los archivos de la implementación.",
          EXIT_SCHEMA,
        );
      }
      const sucios = deps.dirty(paths.root, o.files);
      if (sucios.length > 0) {
        return parada(
          paths,
          delegation,
          ticketId,
          `hay cambios sin commitear en ${sucios.join(", ")}. El QA se ancla al HEAD: commiteá la ` +
            "implementación (tras valmen secrets) y repetí.",
        );
      }
      // Los criterios con comando declarado se marcan: las pruebas ya corrieron.
      editarTicket(paths, ticketId, (t) =>
        t.replace(/^- \[ \] (.*)(?=\n\s+<!-- test:)/gm, "- [x] $1"),
      );
      const v = validateOne(paths, ticketId);
      if (v.exitCode !== 0) return v;
      const stop = await resolverPorDelegacion(
        paths,
        delegation,
        ticketId,
        "qa-mechanical",
        undefined,
        deps,
        true,
      );
      if (stop !== null) return parada(paths, delegation, ticketId, stop);
      // Con `code-review: exigida` el diff se revisa antes de entregar (R-REV-004). Un recibo
      // aprobado del árbol de ahora se respeta (también la firma de una persona); un `review`
      // lo decide una persona, no la delegación (R-REV-005), y no se vuelve a correr.
      if (codeReviewExigida(paths.root)) {
        const revision = revisionPendiente(paths, ticketId, readReceipts(paths, ticketId));
        if (revision?.persona === true)
          return parada(paths, delegation, ticketId, revision.motivo);
        if (revision !== null) {
          const stopRevision = await resolverPorDelegacion(
            paths,
            delegation,
            ticketId,
            "code-review",
            undefined,
            deps,
            true,
          );
          if (stopRevision !== null)
            return parada(paths, delegation, ticketId, stopRevision);
        }
      }
      const pantalla = verificacionDePantallaPendiente(
        paths.root,
        parseTicket(leer(paths, ticketId)),
      );
      if (pantalla !== null) return parada(paths, delegation, ticketId, pantalla.motivo);
      transition({ paths, ticketId, entity: "ticket", to: "awaiting_user_tests" });
      avisarFase(paths, ticketId, "awaiting_user_tests");

      const delPo = criteriosDelPo(leer(paths, ticketId));
      if (o.visual || delPo.length > 0) {
        appendDelegationEvent(paths.root, delegation.id, {
          kind: "note",
          ticketId,
          detail: `queda en awaiting_user_tests: ${o.visual ? "revisión visual" : "criterios manuales del PO"}`,
        });
        return ok(
          `${ticketId} queda en awaiting_user_tests: ${o.visual ? "es una revisión visual" : "tiene criterios que solo verifica el PO"}.` +
            (delPo.length > 0
              ? `\nSuyos:\n${delPo.map((c) => `  · ${c}`).join("\n")}`
              : "") +
            "\nSigue con el siguiente ticket de la delegación.\n",
        );
      }
      palabrasDelPo = `«${delegation.quote.replaceAll("\n", " ")}» — delegación ${delegation.id} del PO ${delegation.actor}`;
    } else if (estado === "qa_approved") {
      // El QA ya está aprobado: solo falta cerrar. Retoma `cerrarConQaDelPo`, que parte del estado.
      palabrasDelPo = `«${delegation.quote.replaceAll("\n", " ")}» — delegación ${delegation.id} del PO ${delegation.actor}`;
    } else {
      if (o.poConfirmation === undefined) {
        return error(
          `${ticketId} espera al PO: delegation close pide --po-confirmation con las palabras literales ` +
            "con que confirmó. El agente no confirma por él lo que solo el PO puede verificar.",
          EXIT_SCHEMA,
        );
      }
      palabrasDelPo = o.poConfirmation;
      // Los criterios manuales los verificó el PO: se marcan con sus palabras literales,
      // que quedan en el evento. El agente no marca por su cuenta lo que solo el PO verifica.
      markManualCriteria(paths, ticketId, o.poConfirmation);
    }

    // El consumo de cada subagente registrado entra antes del cierre, que solo escribe el
    // `manual:` si el ticket sigue sin entradas.
    const deFases = guardarConsumoDeFases(paths, ticketId, { home: deps.home });
    const motivosOmitidos = deFases.omitidas.map((o) => `${o.subagente}: ${o.motivo}`);
    const cierre = cerrarConQaDelPo(paths, ticketId, {
      palabrasDelPo,
      files: o.files,
      environment,
      tests,
      technicalSummary: o.technicalSummary as string,
      functionalSummary: o.functionalSummary as string,
      releaseImpact: o.releaseImpact as string,
      head: deps.head,
      usageSource:
        o.usageSource ?? `manual:sesión de Claude Code por delegación ${delegation.id}`,
      confidence: o.confidence ?? "medium",
      model: o.model,
      notes:
        o.notes ??
        "Sesión que atendió varios tickets de la delegación; sin números por ticket para no " +
          "repartir a ojo un costo que no se midió por ticket. Sin transcripción utilizable en " +
          "el registro de fases" +
          (motivosOmitidos.length === 0 ? "." : ` (${motivosOmitidos.join("; ")}).`),
    });
    if (!cierre.cerrado) {
      const ratificacion = esperaPorRatificacion(paths, delegation, ticketId, cierre.paso);
      if (ratificacion !== null) return ratificacion;
      const espera = esperaPorDependencia(paths, delegation, ticketId, cierre.paso);
      if (espera !== null) return espera;
      return cierre.resultado ?? parada(paths, delegation, ticketId, cierre.mensaje);
    }
  } catch (caught) {
    const f = toFailure(caught);
    return parada(paths, delegation, ticketId, f.message);
  }

  appendDelegationEvent(paths.root, delegation.id, {
    kind: "close",
    ticketId,
    detail: "QA aprobado y ticket cerrado",
  });
  return ok(
    `${ticketId} cerrado por delegación ${delegation.id}. Falta, de tu lado: valmen secrets y el ` +
      "commit local del cierre (el push solo cuando el PO lo ordene).\n",
  );
}

/** Los datos que `delegation close` necesita, tomados de las secciones del ticket. */
export function resumenesDelTicket(
  texto: string,
): { opciones: Omit<CloseOptions, "poConfirmation">; motivo: null } | { motivo: string } {
  const secciones = parseTicket(texto).sections;
  const vacia = (s: string | undefined): boolean =>
    s === undefined || s.trim() === "" || /^pendiente\b/i.test(s.trim());
  const implementacion = secciones["Implementación"];
  const pruebas = secciones["Pruebas"];
  if (vacia(implementacion)) return { motivo: "sin resumen: `## Implementación` sin escribir" };
  if (vacia(pruebas)) return { motivo: "sin resumen: `## Pruebas` sin escribir" };
  const linea = (implementacion as string)
    .trim()
    .split(/\n\s*\n/)[0]!
    .replace(/\s+/g, " ")
    .trim();
  const files = [
    ...new Set(
      [...(implementacion as string).matchAll(/`([^`\s]+\.[A-Za-z0-9]+)`/g)].map((m) => m[1] as string),
    ),
  ];
  if (files.length === 0)
    return { motivo: "sin resumen: `## Implementación` no nombra archivos con extensión" };
  const primeraDePruebas = (pruebas as string)
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l !== "") as string;
  const impacto = /release-impact:\s*(.+)/i.exec(secciones["Release"] ?? "")?.[1]?.trim();
  return {
    motivo: null,
    opciones: {
      files,
      environment: "local",
      tests: primeraDePruebas,
      testsPassed: false,
      technicalSummary: linea,
      functionalSummary: linea,
      releaseImpact: impacto ?? "unreleased: sin cambio de despliegue",
      visual: false,
      usageSource: undefined,
      confidence: undefined,
      model: undefined,
      notes: undefined,
    },
  };
}

/**
 * Cierra en lote los tickets de la feature que esperan al PO, la dependencia antes que su
 * dependiente, con la frase literal del PO. Lo que no se puede cerrar se omite con su motivo y el
 * lote sigue; un gate humano duro se omite sin anotar un `stop` en la delegación.
 */
export async function closeFeatureBatch(
  paths: RegistryPaths,
  delegation: Delegation,
  poConfirmation: string,
  deps: DelegationDeps,
): Promise<CommandResult> {
  const cerrados: string[] = [];
  const omitidos: { id: string; motivo: string }[] = [];
  for (const { id } of delegatedTickets(paths, delegation)) {
    const antes = leer(paths, id);
    const estado = parseTicket(antes).fields.workflow_status;
    if (estado !== "awaiting_user_tests" && estado !== "qa_approved") continue;
    const dura = hardGateStop(antes);
    if (dura !== null) {
      omitidos.push({ id, motivo: dura });
      continue;
    }
    const datos = resumenesDelTicket(antes);
    if (datos.motivo !== null) {
      omitidos.push({ id, motivo: datos.motivo });
      continue;
    }
    const r = await closeDelegated(
      paths,
      delegation,
      id,
      { ...datos.opciones, poConfirmation },
      deps,
    );
    if (parseTicket(leer(paths, id)).fields.workflow_status === "closed") {
      cerrados.push(id);
      continue;
    }
    const salida = (r.exitCode === 0 ? r.stdout : r.stderr).trim().split("\n")[0] ?? "";
    omitidos.push({ id, motivo: salida === "" ? "no quedó cerrado" : salida });
  }
  const texto =
    `Cerrados (${cerrados.length}): ${cerrados.join(", ") || "ninguno"}\n` +
    `Omitidos (${omitidos.length}): ${omitidos.map((o) => `${o.id} — ${o.motivo}`).join("; ") || "ninguno"}\n`;
  return omitidos.length === 0 ? ok(texto) : { stdout: texto, stderr: "", exitCode: EXIT_INVARIANT };
}

/**
 * El ticket quedó en `qa_approved` y solo lo frena una ratificación pendiente: lo aprobó el agente
 * (la política o esta delegación) y `closed` espera a una persona. No es una parada de la corrida:
 * un `stop` vencería la autorización de QA de la corrida y apagaría la aprobación sin `--reason`
 * de los demás tickets. Se anota como `note` y la delegación sigue viva.
 */
function esperaPorRatificacion(
  paths: RegistryPaths,
  delegation: Delegation,
  ticketId: string,
  paso: string,
): CommandResult | null {
  if (paso !== "paso a closed") return null;
  const documento = parseTicket(leer(paths, ticketId));
  if (documento.fields.workflow_status !== "qa_approved") return null;
  const pendientes = decisionesPorRatificar(documento);
  if (pendientes.length === 0) return null;
  const feature = delegation.scope.feature;
  const comando =
    `valmen ratify --id ${ticketId} --actor <tú> --quote "<tus palabras>"` +
    (feature === null
      ? ""
      : ` (o en lote: valmen ratify --feature ${feature} --actor <tú> --quote "<tus palabras>")`);
  const detalle =
    `${ticketId} queda en qa_approved, pendiente de ratificar (${pendientes.length}): ` +
    "una persona ratifica lo que aprobó o decidió el agente antes de `closed`.";
  appendDelegationEvent(paths.root, delegation.id, {
    kind: "note",
    ticketId,
    detail: detalle,
  });
  return ok(`${detalle}\nSe ratifica con ${comando}.\nSigue con el siguiente ticket de la delegación.\n`);
}

/**
 * El ticket quedó en `qa_approved` y solo lo frena el cierre de su dependencia (R-DEP-002): si
 * cada dependencia abierta del grafo está entregada e integrada, no es un alto, es una espera y
 * se anota como `note`. Si alguna no lo está, `null`: el cierre sigue como una parada.
 */
function esperaPorDependencia(
  paths: RegistryPaths,
  delegation: Delegation,
  ticketId: string,
  paso: string,
): CommandResult | null {
  if (paso !== "paso a closed") return null;
  if (parseTicket(leer(paths, ticketId)).fields.workflow_status !== "qa_approved")
    return null;
  const dependsOn =
    delegatedTickets(paths, delegation).find((t) => t.id === ticketId)?.dependsOn ?? [];
  const abiertas = dependenciasDelTicket(paths, ticketId, dependsOn).filter((d) => {
    const ruta = ticketPathFor(paths, d);
    return !(
      existsSync(ruta) &&
      parseTicket(readFileSync(ruta, "utf8")).fields.workflow_status === "closed"
    );
  });
  if (abiertas.length === 0) return null;
  const ramaBase = ramaBaseDelProyecto(paths.root);
  const sinCumplir = abiertas
    .map((d) => {
      const ruta = ticketPathFor(paths, d);
      return evaluarDependenciaDelRegistro({
        raiz: paths.root,
        ramaBase,
        ticketId: d,
        estadoPrincipal: existsSync(ruta)
          ? parseTicket(readFileSync(ruta, "utf8")).fields.workflow_status
          : null,
      });
    })
    .filter((d) => !d.cumplida);
  if (sinCumplir.length > 0) {
    return parada(
      paths,
      delegation,
      ticketId,
      sinCumplir
        .map((d) =>
          d.falta === "integrar"
            ? `depende de ${d.ticketId} (${d.estado}), entregado sin integrar en ${ramaBase}`
            : `depende de ${d.ticketId} (${d.estado}), que no está entregado`,
        )
        .join("; "),
    );
  }
  const detalle = `${ticketId} queda en qa_approved hasta que cierre ${abiertas.join(", ")}.`;
  appendDelegationEvent(paths.root, delegation.id, {
    kind: "note",
    ticketId,
    detail: detalle,
  });
  return ok(`${detalle}\nSigue con el siguiente ticket de la delegación.\n`);
}

/** Un tamaño legible: «512 B», «12.3 KB», «4.1 MB». */
function tamanoLegible(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * `delegation finish`: la corrida terminó; anota los tickets cerrados y los que quedan, y dice qué
 * worktrees y reservas de cupo quedan. No borra nada: la limpieza es de `valmen cleanup`.
 */
export function finishDelegated(
  paths: RegistryPaths,
  delegation: Delegation,
  home?: string,
): CommandResult {
  const inventario = inventarioDelCierre({ paths, home });
  const evento = finishDelegation(
    paths,
    delegation,
    new Date(),
    inventario.reservas.filter((r) => r.liberada).map((r) => r.ticketId),
  );
  const cerrados = evento.closed?.length ?? 0;
  const quedan = evento.remaining ?? [];
  const lineas = [
    `${delegation.id} terminada: ${cerrados} de ${cerrados + quedan.length} tickets cerrados.`,
    quedan.length === 0
      ? "Quedan: —"
      : `Quedan (${quedan.length}): ${quedan.map((r) => `${r.id} (${r.state})`).join(", ")}`,
    `Worktrees (${inventario.worktrees.length}):`,
    ...inventario.worktrees.map(
      (w) => `  · ${w.ruta} — ${tamanoLegible(w.bytes)} — ${w.estado}`,
    ),
    `Reservas de cupo (${inventario.reservas.length}):`,
    ...inventario.reservas.map(
      (r) =>
        `  · ${r.ticketId} — ${r.liberada ? "liberada (proceso muerto y sin carpeta)" : "se conserva"}`,
    ),
  ];
  if (inventario.motivo !== null) lineas.push(`Sin leer: ${inventario.motivo}`);
  lineas.push("Limpieza: `valmen cleanup` (vista previa) y `valmen cleanup --confirm`.");
  if (delegation.scope.feature !== null) {
    // El informe es un DEBERÍA: si falla, el cierre ya se anotó y solo se dice el fallo.
    try {
      const ruta = escribirInformeDeCierre(paths, delegation.scope.feature);
      lineas.push(`Informe de cierre: ${relative(paths.root, ruta).split(sep).join("/")}`);
    } catch (caught) {
      lineas.push(`Informe de cierre: no se pudo escribir (${toFailure(caught).message}).`);
    }
  }
  return ok(`${lineas.join("\n")}\n`);
}

/** La línea `Estado:` de `delegation status`: abierta, o terminada con lo que guardó el cierre. */
function estadoDeLaDelegacion(root: string, id: string): string {
  const fin = delegationFinish(root, id);
  return fin === null
    ? "Estado: abierta"
    : `Estado: terminada el ${fechaLocal(root, new Date(fin.at))} — ${fin.detail}`;
}

/** `delegation status` / `next`: dónde va la delegación. */
export function statusDelegated(
  paths: RegistryPaths,
  delegation: Delegation,
  soloSiguiente: boolean,
): CommandResult {
  const p = delegationProgress(paths, delegation);
  if (soloSiguiente) {
    if (p.next !== null) return ok(`${p.next.id} (${p.next.state})\n`);
    return ok(
      p.done
        ? "Nada pendiente: todos los tickets del alcance están cerrados o esperan al PO.\n"
        : `Ningún ticket se puede trabajar ahora:\n${p.stopped.map((s) => `  · ${s.id}: ${s.reason}`).join("\n")}\n`,
    );
  }
  const alcance =
    delegation.scope.feature === null
      ? `tickets ${delegation.scope.tickets.join(", ")}`
      : `feature ${delegation.scope.feature}`;
  const lineas = [
    `${delegation.id} — ${alcance}`,
    `PO ${delegation.actor}, ${fechaLocal(paths.root, new Date(delegation.at))}: «${delegation.quote}»`,
    estadoDeLaDelegacion(paths.root, delegation.id),
    `Cerrados (${p.closed.length}): ${p.closed.join(", ") || "—"}`,
    `Esperan al PO (${p.waitingPo.length}): ${p.waitingPo.join(", ") || "—"}`,
    `Sigue: ${p.next === null ? "—" : `${p.next.id} (${p.next.state})`}`,
  ];
  if (p.waitingDependencies.length > 0) {
    lineas.push(
      `Esperan su dependencia (${p.waitingDependencies.length}): ${p.waitingDependencies
        .map((w) => `${w.id} (espera ${w.dependsOn.join(", ")})`)
        .join(", ")}`,
    );
  }
  if (p.stopped.length > 0) {
    lineas.push("Detenidos:", ...p.stopped.map((s) => `  · ${s.id}: ${s.reason}`));
  }
  const eventos = delegationEvents(paths.root, delegation.id);
  lineas.push(`Eventos registrados: ${eventos.length}`);
  return ok(`${lineas.join("\n")}\n`);
}

/** El despachador de `valmen delegation <sub>`. */
export async function runDelegation(
  paths: RegistryPaths,
  args: readonly string[],
  flags: Flags,
  deps: DelegationDeps,
): Promise<CommandResult> {
  const [sub] = args;
  try {
    if (sub === "grant") {
      const tickets = texto(flags, "tickets");
      const d = grantDelegation({
        paths,
        feature: texto(flags, "feature"),
        tickets: tickets === undefined ? undefined : tickets.split(","),
        quote: texto(flags, "quote") ?? "",
        actor: texto(flags, "actor"),
      });
      const registrada = `Delegación ${d.id} registrada en .valmen/delegations/${d.id}.jsonl.\n`;
      if (!qaRunAuthorizationDeclarada(paths.root)) {
        return ok(
          `${registrada}No se creó la autorización de QA por agente de la corrida: la persona la ` +
            "habilita declarando `qa-run-authorization: true` en .valmen/config.yaml.\n",
        );
      }
      const marca = process.env[UNATTENDED_ENV];
      if (marca !== undefined && marca !== "") {
        return ok(
          `${registrada}Sesión desatendida: no se creó la autorización de QA por agente de la corrida; ` +
            "esa autoridad es de una persona (`valmen delegation grant` en una sesión atendida).\n",
        );
      }
      const a = crearAutorizacionDeCorrida({
        root: paths.root,
        delegation: d.id,
        tickets: delegatedTickets(paths, d).map((t) => t.id),
        actor: d.actor,
        quote: d.quote,
      });
      return ok(
        `${registrada}Autorización de QA por agente ${a.id} creada para la corrida ${d.id}: ` +
          `cubre ${(a.tickets ?? []).length} ticket(s) y vence cuando la delegación termine.\n`,
      );
    }
    // `advance --phase` cierra una sola fase del subagente y no pide delegación: se despacha
    // antes de buscarla.
    if (sub === "advance" && flags["phase"] !== undefined) {
      const fase = texto(flags, "phase");
      const id = texto(flags, "id");
      if (fase === undefined || !esFaseCompuesta(fase)) {
        return error("delegation advance --phase acepta analysis|plan.", EXIT_SCHEMA);
      }
      if (id === undefined) {
        return error("delegation advance requiere --id <TICKET-ID>.", EXIT_SCHEMA);
      }
      return await cerrarFase(paths, id, fase, deps);
    }
    // `start --phase` deja la marca de inicio de una fase y tampoco pide delegación.
    if (sub === "start") {
      const fase = texto(flags, "phase");
      const id = texto(flags, "id");
      if (fase === undefined || !FASES_CON_INICIO.includes(fase)) {
        return error(
          "delegation start --phase acepta analysis|plan|implementation.",
          EXIT_SCHEMA,
        );
      }
      if (id === undefined) {
        return error("delegation start requiere --id <TICKET-ID>.", EXIT_SCHEMA);
      }
      const marca = registrarInicioDeFase(paths.root, {
        ticketId: id,
        fase,
        at: new Date().toISOString(),
      });
      return ok(`Inicio de ${fase} de ${id} registrado a las ${marca.at}.\n`);
    }
    // `transcript` registra la transcripción de un subagente de fase y tampoco pide delegación.
    if (sub === "transcript") {
      const id = texto(flags, "id");
      if (id === undefined) {
        return error("delegation transcript requiere --id <TICKET-ID>.", EXIT_SCHEMA);
      }
      const subagentId = texto(flags, "subagent-id");
      const transcript = texto(flags, "transcript");
      if (subagentId === undefined && transcript === undefined) {
        return error(
          "delegation transcript requiere --subagent-id <id> o --transcript <ruta>.",
          EXIT_SCHEMA,
        );
      }
      const fila = registrarTranscripcionDeFase(paths.root, {
        ticketId: id,
        fase: texto(flags, "phase") ?? "",
        subagentId,
        transcript,
        home: deps.home,
      });
      return ok(`Transcripción de ${fila.fase} de ${id} registrada: ${fila.subagente}.\n`);
    }
    const delegation = resolveDelegation(paths.root, texto(flags, "delegation"));
    if (sub === "status") return statusDelegated(paths, delegation, false);
    if (sub === "next") return statusDelegated(paths, delegation, true);
    if (sub === "finish") return finishDelegated(paths, delegation, deps.home);

    const id = texto(flags, "id");
    const feature = texto(flags, "feature");
    if (sub === "close" && feature !== undefined) {
      if (id !== undefined)
        return error("delegation close no admite --feature junto con --id.", EXIT_SCHEMA);
      const po = texto(flags, "po-confirmation");
      if (po === undefined) {
        return error(
          "delegation close --feature requiere --po-confirmation con las palabras literales del PO.",
          EXIT_SCHEMA,
        );
      }
      if (delegation.scope.feature !== feature) {
        return error(
          `La delegación ${delegation.id} no es de la feature ${feature}.`,
          EXIT_SCHEMA,
        );
      }
      return await closeFeatureBatch(paths, delegation, po, deps);
    }
    if ((sub === "advance" || sub === "close") && id === undefined) {
      return error(`delegation ${sub} requiere --id <TICKET-ID>.`, EXIT_SCHEMA);
    }
    if (sub === "advance") {
      return await advanceDelegated(
        paths,
        delegation,
        id as string,
        { reason: texto(flags, "reason") },
        deps,
      );
    }
    if (sub === "close") {
      return await closeDelegated(
        paths,
        delegation,
        id as string,
        {
          files: (texto(flags, "files") ?? "")
            .split(",")
            .map((f) => f.trim())
            .filter((f) => f !== ""),
          environment: texto(flags, "environment"),
          tests: texto(flags, "tests"),
          testsPassed: flags["tests-passed"] === true,
          technicalSummary: texto(flags, "technical-summary"),
          functionalSummary: texto(flags, "functional-summary"),
          releaseImpact: texto(flags, "release-impact"),
          visual: flags["visual"] === true,
          poConfirmation: texto(flags, "po-confirmation"),
          usageSource: texto(flags, "source"),
          confidence: texto(flags, "confidence"),
          model: texto(flags, "model"),
          notes: texto(flags, "notes"),
        },
        deps,
      );
    }
    return error(
      "delegation requiere un subcomando: grant, status, next, advance, close o finish.",
      EXIT_SCHEMA,
    );
  } catch (caught) {
    const f = toFailure(caught);
    return error(f.message, f.exitCode);
  }
}
