/**
 * @valmen/engine — ejecución de gates.
 *
 * Esta capa une las piezas: localiza el ticket en disco, congela el estado que
 * verá el evaluador, elige el evaluador por capacidades, aplica los checks
 * mecánicos y emite el recibo. No decide nada por su cuenta: la decisión la toma
 * `@valmen/gate` comparando probabilidades contra umbrales.
 *
 * Vive en su propio paquete, y no en el CLI, porque el CLI y Mission Control
 * tienen que ejecutar **el mismo** gate. Dos implementaciones de este flujo
 * podrían dar dos veredictos distintos sobre el mismo ticket, que es justo lo
 * que el harness existe para impedir.
 */
export * from "./result.js";
export * from "./etapas.js";
export * from "./fases.js";
export * from "./discovery.js";
export * from "./lectura-texto.js";
export * from "./plan-approval-batch.js";
export * from "./qa-authorization.js";
export * from "./qa-eligibility.js";
export * from "./review-risk.js";
export * from "./plan-approval.js";
export * from "./approval-register.js";
export * from "./plan-amendment.js";
export * from "./project-resolution.js";
export * from "./execution-events.js";
export * from "./journeys.js";
export * from "./journey-windows.js";
export * from "./journey-authorization.js";
export * from "./journey-selection.js";
export * from "./journey-dirty-tree.js";
export * from "./http-criterion.js";
export * from "./integration-commit.js";
export * from "./tamano-entrega.js";
export * from "./e2e-visual.js";
export * from "./tope-descomposicion.js";
export * from "./integration-rules.js";
export * from "./rama-base.js";
export * from "./suite-completa.js";
export * from "./worktree-git.js";
export * from "./limpieza-git.js";
export * from "./limpieza.js";
export * from "./recibo-limpieza.js";
export * from "./barrido-docker.js";
export * from "./codegraph-cierre.js";
export * from "./worktree.js";
export * from "./worktree-integracion-git.js";
export * from "./worktree-integrar.js";
export * from "./worktree-registros.js";
export * from "./journey-advance.js";
export * from "./journey-limits.js";
export * from "./journey-phases.js";
export * from "./phase-transcripts.js";
export * from "./journey-passes.js";
export * from "./journey-plan.js";
export * from "./journey-tramos.js";
export * from "./journey-tramos-calibracion.js";
export * from "./journey-relevo.js";
export * from "./jornada-retiro.js";
export * from "./journey-preparation.js";
export * from "./machine-capacity.js";
export * from "./journey-roadmap.js";
export * from "./journey-wave.js";
export * from "./tramo-dependencias.js";
export * from "./journey-next-step.js";
export * from "./sprint-cierre.js";
export * from "./suite-sprint.js";
export * from "./journey-brief.js";
export * from "./journey-handoff.js";
export * from "./guion-pruebas.js";
export * from "./journey-report.js";
export * from "./execution-activity.js";
export * from "./execution-sessions.js";
export * from "./execution-models.js";
export * from "./execution-contract.js";
export * from "./execution-status.js";
export * from "./diff.js";
export * from "./rutas-tocadas.js";
export { motivoDeArbolNoVigente } from "./arbol-probado.js";
export {
  criteriosE2EAmbiente,
  evidenciaE2EVigente,
  e2ePropioPendiente,
} from "./e2e-ticket.js";
export { revisionPendiente } from "./revision-exigida.js";
export * from "./drift.js";
export * from "./secrets.js";
export * from "./presentation.js";
export * from "./ux-review.js";
export * from "./standards.js";
export * from "./memory.js";
export * from "./persona-id.js";
export * from "./memoria-tickets.js";
export * from "./learnings.js";
export * from "./materialize.js";
export * from "./provenance.js";
export * from "./notify.js";
export * from "./approval.js";
export * from "./usage.js";
export * from "./budget.js";
export * from "./value.js";
export * from "./tickets.js";
export * from "./state.js";
export * from "./receipts.js";
export * from "./public-state.js";
export * from "./index-file.js";
export * from "./mutate.js";
export * from "./transition.js";
export * from "./references.js";
export * from "./manuales.js";
export * from "./interfaz.js";
export * from "./manuales-auditar.js";
export * from "./corpus.js";
export * from "./append.js";
export * from "./create.js";
export * from "./features.js";
export * from "./feature-assets.js";
export * from "./feature-verify.js";
export * from "./feature-rama.js";
export * from "./feature-pr.js";
export * from "./feature-report.js";
export * from "./delegation.js";
export {
  dependenciasDelTicket,
  esEstadoEntregado,
  evaluarDependencia,
  evaluarDependenciaDelRegistro,
  ramaDelTicket,
  ramaIntegrada,
  type DependenciaEvaluada,
  type FaltaDeDependencia,
} from "./dependencias.js";
export * from "./test-setup.js";
export * from "./test-lane.js";
export * from "./revision-previa.js";
export * from "./thresholds.js";
export * from "./precision.js";
export * from "./umbrales-propuestos.js";
export * from "./banda-revision.js";
export * from "./criteria-marks.js";
export * from "./spec.js";
export * from "./decompose.js";
export * from "./report.js";
export * from "./manifest.js";
export * from "./process.js";
export * from "./run-state.js";
export * from "./autonomous-run.js";
export * from "./autonomous-stops.js";
export * from "./autonomous-collisions.js";
export * from "./calibration.js";
export * from "./release.js";
export * from "./evaluators.js";
export * from "./cascade.js";
export * from "./reviewer.js";
export * from "./gate.js";
export * from "./gate-promotion.js";
export * from "./simulate.js";
export * from "./next-step.js";
export * from "./resume.js";
export * from "./ask.js";
export * from "./qa-agent-git.js";
export * from "./qa-agent-receipt.js";
export * from "./qa-agent.js";
export * from "./qa-authorization-link.js";
export * from "./qa-policy-verify.js";
export * from "./qa-policy-close.js";
export * from "./qa-shadow.js";
export * from "./qa-corrida-accion.js";
export * from "./approval-authorization.js";
export * from "./agent-decisions.js";
export * from "./authorization-options.js";
export * from "./external-skills.js";
export * from "./approval-authorization-link.js";
export * from "./approval-eligibility.js";
export * from "./transcript-usage.js";
export * from "./journey-usage.js";
export * from "./review-approval.js";
export * from "./contexto.js";
export * from "./registro-git.js";
export * from "./owner.js";
