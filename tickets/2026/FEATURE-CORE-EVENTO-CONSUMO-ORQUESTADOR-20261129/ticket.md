---
schema_version: 2
id: FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129
title: Evento de consumo del orquestador separado del consumo de los tickets
type: FEATURE
module: CORE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129

## Solicitud original

Parte del sprint: Base independiente. `journey plan --tramos` parte la feature sin romper dependencias, el registro acepta el consumo del orquestador como dato aparte y el worktree se retira al integrar, con `worktree prune` en vista previa.
- R-CONS-002: El consumo del orquestador NO DEBE sumarse al de los tickets
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El consumo del orquestador NO DEBE sumarse al de los tickets
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-CONS-002: lo cubre FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 (Registrar el consumo de la sesión orquestadora al cerrar el tramo)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el dato, no el comando. Este ticket define y persiste el evento de consumo de una sesión orquestadora como registro de la jornada —clase propia, sin `ticketId`, con jornada, tramo, referencia de sesión, modelo, entrada, salida, lectura y escritura de caché, fuente y, si no hay números, el motivo `manual:`—, con su validación, su escritura append-only y su lectura por jornada, y garantiza que ninguna suma de consumo por ticket lo incluya. Leer la transcripción en `journey relevo --escribir` y mostrarlo en `journey report` es de FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129, que depende de este.
- Usuario o rol afectado: el PO que lee el costo de una corrida orquestada y la sesión orquestadora (o la administradora) que cierra un tramo.
- Comportamiento actual: el registro no tiene dónde guardar el consumo de la sesión orquestadora. Las únicas dos vías de consumo son por ticket: el bloque `## Consumo de IA` (`kind: ai-usage`, `packages/core/src/blocks.ts:426-470`) y las filas `journey-phase-transcript` de `fases.jsonl`, que llevan `ticketId` y el cierre convierte en entradas del ticket (`packages/engine/src/phase-transcripts.ts:27-35`, `:72-85`). Hoy la sesión orquestadora o no se mide o se declararía `manual:` en algún ticket.
- Comportamiento esperado: el consumo del orquestador queda en la jornada como evento aparte; `ticketValueReport`, el cierre y `transcripcionesDeFase` no lo ven, y una sesión registrada como orquestadora no se puede cargar con números en el `## Consumo de IA` de un ticket (R-CONS-002).

## Diagnóstico

Memoria consultada (`buscar_memoria` «consumo del orquestador jornada sesión que sirvió varios tickets manual reparto»): sin antecedente del orquestador. Precedentes citados: BUGFIX-ENGINE-CONSUMO-FIABLE-20261005 (una sesión con números es de un solo ticket, `tickets/2026/BUGFIX-ENGINE-CONSUMO-FIABLE-20261005/ticket.md:46`) e IMPROVEMENT-ENGINE-CONSUMO-SUBAGENTES-POR-TICKET-20261009 (consumo de subagentes por ticket).

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto con síntoma.
  - El historial de jornadas solo admite tres clases: `parseStoredLine` acepta `journey-closed` y `journey.created`/`journey.revised` y lanza «declara una clase de revisión inválida» ante cualquier otra (`packages/engine/src/journeys.ts:375-379`). Una línea nueva en `.valmen/journeys/events.jsonl` rompe `readJourneyLines` (`:187-211`) y con ella `readJourneys` (`:213`), que consumen al menos 12 módulos (ver consumidores). Además `assertRevisionSequence` (`:480-505`) y `isRevision` (`:182-184`) tratan todo lo que no es cierre como revisión.
  - No hay tipo ni validador para el consumo de una sesión sin ticket: `validateAiUsage` exige `kind: ai-usage` y vive en un bloque de ticket (`packages/core/src/blocks.ts:426-452`); `TokenCounts` separa entrada, escritura y lectura de caché y salida (`packages/engine/src/transcript-usage.ts:15-29`), pero solo lo usa la vía por ticket.
  - La guarda contra contar dos veces una sesión mira solo bloques de tickets (`sessionNumbersFound`, `packages/engine/src/append.ts:388-410`): no sabe de sesiones orquestadoras, así que nada impide cargar la sesión del orquestador con números a un ticket.
- Hipótesis pendientes (las decide el plan, con `valmen agent-decision`):
  - H1, dónde se guarda. (a) Nueva clase en `events.jsonl`: obliga a cambiar `parseStoredLine`, `assertRevisionSequence` y la proyección de `readJourneys`, y un binario anterior (otro worktree o `dist` sin reconstruir) deja de leer todas las jornadas; choca con la restricción de la feature «los registros append-only se leen igual» (`.valmen/features/orquestacion-tramos/feature.md:67`). (b) Archivo propio `.valmen/journeys/consumo.jsonl`: no toca el lector de jornadas, ya es unible al integrar porque `REGISTROS_POR_CARPETA` acepta `^\.valmen\/journeys\/[^/]+\.jsonl$` (`packages/engine/src/worktree-registros.ts:18-21`) y sigue el patrón de `fases.jsonl` (`packages/engine/src/journey-phases.ts:73`). Recomendación conservadora: (b).
  - H2, identidad del evento. La unión de registros deduplica y renumera solo líneas con `eventId` (`packages/engine/src/worktree-registros.ts:110-140`); una línea sin `eventId` se anexa sin renumerar el cursor. El evento debe llevar `eventId` estable (p. ej. jornada + tramo + sesión) para que repetir el registro del mismo tramo sea idempotente y dos ramas no lo dupliquen.
  - H3, dónde va el validador. `@valmen/core` es puro y sin disco salvo `fs.ts` (AGENTS.md, «Stack y arquitectura»); la forma y validación del evento encaja en core (como `validateAiUsage`), y la escritura con `MutationLock` y la lectura en engine (como `journeys.ts:152-180`). El módulo del ticket es CORE por eso; confirmarlo en el plan.
  - H4, guarda cruzada. Extender `sessionNumbersFound` (`packages/engine/src/append.ts:388`) para que también rechace una `session_reference` ya registrada como orquestadora de una jornada; el rechazo inverso (registrar como orquestadora una sesión ya cargada con números en un ticket) también aplica.
- Consumidores afectados: lectores de `readJourneys` que no deben cambiar —`packages/engine/src/journey-report.ts:287`, `journey-wave.ts:287`, `journey-plan.ts:169,175`, `journey-advance.ts:153,180-181`, `journey-handoff.ts:204`, `journey-selection.ts:73`, `journey-preparation.ts:392`, `journey-roadmap.ts:93`, `plan-approval-batch.ts:71,410`, `packages/cli/src/commands.ts:4475`, `packages/server/src/agentes.ts:533,545`— y `ultimaJornadaDelRegistro` (`journeys.ts:260-286`), que ya salta líneas sin `tickets`. Sumas por ticket que no deben verlo: `ticketValueReport` (`packages/engine/src/value.ts:175`), `transcripcionesDeFase` y `guardarConsumoDeFases` (`packages/engine/src/phase-transcripts.ts:72`, `:107`), `addAiUsage` (`packages/engine/src/append.ts:465`). Consumidor futuro: FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 (`journey relevo --transcript`, `journey report`).
- Archivos y flujo investigados: `packages/engine/src/journeys.ts` (completo), `packages/engine/src/transcript-usage.ts:1-60`, `packages/engine/src/phase-transcripts.ts:1-110`, `packages/engine/src/journey-phases.ts:1-75`, `packages/engine/src/worktree-registros.ts:1-140`, `packages/engine/src/append.ts:360-410`, `packages/engine/src/usage.ts:1-200`, `packages/engine/src/journey-report.ts:1-130`, `packages/core/src/blocks.ts:420-470`; spec `.valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md` y `tickets.yaml` (reparto de R-CONS-002). Pruebas vecinas: `tests/journeys.test.ts`, `tests/jornada-cerrada.test.ts`, `tests/consumo-fiable.test.ts`.
- Riesgos y compatibilidad: con H1(b) los registros existentes no cambian y un binario anterior ignora el archivo nuevo; con H1(a) el riesgo es romper la lectura de todas las jornadas en versiones anteriores. La guarda H4 puede rechazar un `add-ai-usage` que hoy pasa: solo si la sesión ya figura como orquestadora, caso que hoy no existe. Sin cambios en el contrato del ticket (`## Consumo de IA` mantiene sus claves exactas, `blocks.ts:431-447`).
- Impactos de sync, migración, Docker o despliegue: ninguno (registro local del harness en `.valmen/journeys/`; sin migración de datos existentes, sin contenedores ni despliegue).

## Plan

- Gate de plan y aprobación: pendiente. Compuerta `plan` con el evaluador `cascade`; con APPROVE la aprueba la política por defecto (`valmen approve-by-authorization --stage plan`), con REVIEW decide el revisor. Decisiones del agente D-001 (archivo propio), D-002 (validador en core) y D-003 (guarda cruzada), por ratificar.
- Alcance: tipo, validación, escritura append-only y lectura del evento de consumo del orquestador, más la guarda que impide cargarlo a un ticket. Exclusiones: leer la transcripción en `journey relevo --escribir --transcript`, la bandera `--session-id` y mostrarlo en `journey report` (FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129); sin comando de CLI ni herramienta MCP nuevos en este ticket.
- Pasos ordenados:
  1. Prueba primero: `tests/consumo-orquestador.test.ts` con un caso por criterio C1–C10, observado en rojo antes de implementar (C1–C10).
  2. `packages/core/src/orchestrator-usage.ts` (nuevo, puro): `ORCHESTRATOR_USAGE_KIND = "journey-orchestrator-usage"`, interfaz `OrchestratorUsageEvent` (`kind`, `version: 1`, `eventId`, `journeyId`, `tramo` entero ≥ 1, `sessionReference`, `model`, `input`, `output`, `cacheRead`, `cacheWrite`, `source`, `occurredAt`, `receivedAt`, `cursor`), `orchestratorUsageEventId(journeyId, tramo, sessionReference)` y `validateOrchestratorUsage(value)` con claves exactas (sin `ticketId`): con números la fuente es la referencia de la transcripción; sin números los cuatro contadores son `null` y `source` empieza por `manual:` con motivo no vacío. Exportarlo en `packages/core/src/index.ts` (C1, C2, C3, C4).
  3. `packages/engine/src/journey-usage.ts` (nuevo): `orchestratorUsagePath(root)` → `.valmen/journeys/consumo.jsonl`; `registrarConsumoDeOrquestador(project, input)` bajo `MutationLock.run`, con `ensureSecurePath`, cursor `líneas + 1`, `eventId` de `orchestratorUsageEventId`, idempotente ante el mismo hecho y con error ante el mismo `eventId` con contenido distinto; `consumoDeOrquestador(project, journeyId?)` lee, valida con `validateOrchestratorUsage` y filtra por jornada; `sesionesDeOrquestador(root)` devuelve las `sessionReference` con números. Exportarlo en `packages/engine/src/index.ts` (C5, C6, C7, C8).
  4. Guarda cruzada en `packages/engine/src/append.ts`: `addAiUsage` (`:465`) rechaza una entrada con números cuya `session_reference` esté en `sesionesDeOrquestador`, con mensaje que nombra la jornada; `registrarConsumoDeOrquestador` rechaza una sesión con números que `sessionNumbersAnywhere` (`:381`) ya encuentra en un ticket (C9, C10).
  5. Regresión de lo tocado: `tests/consumo-fiable.test.ts` (guarda entre tickets de `add-ai-usage`), `tests/journeys.test.ts` (lectura de jornadas) y `tests/jornada-cerrada.test.ts` sin editar (C11, C12, C13).
  6. Tipos: `npx tsc --build tsconfig.build.json` (C14).
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores. `.valmen/journeys/events.jsonl` no cambia de formato.
- Tamaño previsto: unas 330 líneas (150 de producción, 180 de pruebas), 14 criterios.
- Si excede el tope: no excede el tope (900).
- Rollback (obligatorio): `git revert` del commit del ticket. Los dos módulos y el archivo de prueba son nuevos; en archivos existentes solo hay dos exportaciones y la guarda de `addAiUsage`. Un `.valmen/journeys/consumo.jsonl` ya escrito queda huérfano: nadie lo lee y se puede conservar como historial.

## Criterios de aceptación

- [x] C1 R-CONS-002: `validateOrchestratorUsage` acepta un evento con contadores numéricos cuya fuente es la referencia de una transcripción.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C2 R-CONS-002: `validateOrchestratorUsage` rechaza un evento que trae la clave `ticketId`.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C3 R-CONS-002: `validateOrchestratorUsage` rechaza un evento sin contadores cuya fuente no empieza por `manual:`.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C4 R-CONS-002: `validateOrchestratorUsage` acepta un evento sin contadores con fuente `manual:` seguida de un motivo.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C5 R-CONS-002: `registrarConsumoDeOrquestador` anexa el evento a `.valmen/journeys/consumo.jsonl` con cursor consecutivo.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C6 R-CONS-002: registrar dos veces el mismo hecho del mismo tramo deja una sola línea.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C7 R-CONS-002: registrar el mismo `eventId` con otros números falla con un error que nombra el `eventId`.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C8 R-CONS-002: después de registrar consumo, `.valmen/journeys/events.jsonl` conserva sus bytes.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C9 R-CONS-002: `addAiUsage` rechaza una entrada con números cuya `session_reference` ya figura como orquestadora de una jornada.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C10 R-CONS-002: `registrarConsumoDeOrquestador` rechaza con números una sesión que ya tiene números en el `## Consumo de IA` de un ticket.
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C11 Regresión de `add-ai-usage`: la guarda de una sesión con números en dos tickets sigue igual.
      <!-- test: npx vitest run tests/consumo-fiable.test.ts -->
- [x] C12 Regresión de la lectura de jornadas: `readJourneys` devuelve lo mismo que antes del cambio.
      <!-- test: npx vitest run tests/journeys.test.ts -->
- [x] C13 Regresión del cierre de jornada: `journey handoff` sigue anexando un solo `journey-closed`.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C14 El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado: `packages/core/src/orchestrator-usage.ts` (tipo, id del hecho, validador), `packages/engine/src/journey-usage.ts` (registro append-only en `.valmen/journeys/consumo.jsonl`, lectura, `sesionesDeOrquestador`, `jornadaDeSesion`), exportaciones en ambos `index.ts` y la guarda cruzada en `addAiUsage` (`append.ts`). La guarda inversa usa `sessionNumbersAnywhere`. Prueba primero: `tests/consumo-orquestador.test.ts` observado en rojo antes de implementar. Nota: `append.ts` y `journey-usage.ts` se importan mutuamente solo para funciones, sin efecto al cargar; `tsc` compila.

## Pruebas

Directorio: raíz del repositorio (o del worktree). Sin requisitos de ambiente ni validaciones manuales.
- `npx vitest run tests/consumo-orquestador.test.ts` — esperado: 10 pruebas en verde (C1–C10).
- `npx vitest run tests/consumo-fiable.test.ts` — 8 en verde (C11).
- `npx vitest run tests/journeys.test.ts` — 4 en verde (C12).
- `npx vitest run tests/jornada-cerrada.test.ts` — 16 en verde (C13).
- `npx tsc --build tsconfig.build.json` — sin errores (C14).

- Resultado del PO: aprobado. Contrato de Pruebas, E2E por CLI y suite completa en verde; el PO respondió «Apruebo y cierra (Recomendado)» (AskUserQuestion, 2026-11-29).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "commit:00728cac95eb02c44d2ed33ed1ee2e366e811676",
    "environment": "local, checkout principal: contrato de Pruebas, E2E por CLI y suite completa en 9aa86173",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.",
    "reference": "commit:9aa86173e5c29d6318efeab6cc7b3068f584a68d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log",
    "reference": "commit:903f39afa2b9f8440203ff8f9da43f331d3fcb7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "Contrato de Pruebas en verde (consumo-orquestador 10, consumo-fiable 8, journeys 4, jornada-cerrada 16, tsc build), E2E por CLI y suite completa 6363 en verde",
    "reference": "worktree:sha256:3dc94d700b8c8db3f1f4480db0fb7fc9d787fafce09977e399c9268f83794eb6",
    "point_id": null,
    "affected_files": [
      "packages/core/src/index.ts",
      "packages/core/src/orchestrator-usage.ts",
      "packages/engine/src/append.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-usage.ts",
      "tests/consumo-orquestador.test.ts"
    ]
  }
]
```

## Retests

```json
[]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-29",
    "technical_summary": "Evento de consumo del orquestador en .valmen/journeys/consumo.jsonl, con tipo y validador en core, escritura en engine y guarda cruzada en addAiUsage",
    "functional_summary": "El consumo de la sesión orquestadora se registra aparte del de los tickets, sin doble conteo",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "none"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a1d70e2117a85f632",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a1d70e2117a85f632, leído de su transcripción. claude-opus-5-5: entrada 94, escritura de caché 108534, lectura de caché 5359556, salida 20126. El total incluye la caché leída.",
    "input_tokens": 108628,
    "output_tokens": 20126,
    "total_tokens": 5488310,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a1d70e2117a85f632",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a3c7f6c7f6335fab8",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a3c7f6c7f6335fab8, leído de su transcripción. claude-sonnet-5-5: entrada 32, escritura de caché 70918, lectura de caché 1485290, salida 12789. El total incluye la caché leída.",
    "input_tokens": 70950,
    "output_tokens": 12789,
    "total_tokens": 1569029,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a3c7f6c7f6335fab8",
    "confidence": "high",
    "id": "CONSUMO-002"
  }
]
```

## Release

Sin publicar todavía.

## Eventos

```json
[
  {
    "kind": "ticket-event",
    "id": "EVENT-001",
    "date": "2026-11-29",
    "at": "2026-11-29T15:48:25.471Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T15:55:40.089Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T15:56:49.440Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde se guarda el evento de consumo del orquestador?\",\"eleccion\":\"Archivo propio .valmen/journeys/consumo.jsonl con eventId estable (jornada+tramo+sesión)\",\"alternativas\":[\"nueva clase en .valmen/journeys/events.jsonl\"],\"criterio\":\"Conservador y reversible: events.jsonl se sigue leyendo igual en binarios anteriores y el archivo ya es unible al integrar\",\"fuente\":\"packages/engine/src/journeys.ts:375-379; packages/engine/src/worktree-registros.ts:18-21; .valmen/features/orquestacion-tramos/feature.md:67\",\"reversion\":\"Borrar el módulo nuevo; el archivo consumo.jsonl queda huérfano y nadie lo lee\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T15:56:49.957Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Dónde viven la forma y la validación del evento?\",\"eleccion\":\"Tipo y validador puros en @valmen/core (orchestrator-usage.ts); escritura con MutationLock y lectura en @valmen/engine (journey-usage.ts)\",\"alternativas\":[\"todo en engine/journeys.ts\"],\"criterio\":\"core es puro y sin disco salvo fs.ts; replica validateAiUsage (core) + journeys.ts (engine), y el módulo del ticket es CORE\",\"fuente\":\"AGENTS.md Stack y arquitectura; packages/core/src/blocks.ts:426\",\"reversion\":\"Mover el validador a engine sin cambiar el formato del archivo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T15:56:50.390Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cómo se impide que el consumo del orquestador se sume al de un ticket?\",\"eleccion\":\"Guarda cruzada: add-ai-usage rechaza con números una session_reference registrada como orquestadora, y registrar como orquestadora una sesión ya cargada con números en un ticket se rechaza\",\"alternativas\":[\"solo separar el archivo, sin guarda\"],\"criterio\":\"La guarda de doble conteo ya existe entre tickets (R-CTRL-005); extenderla cierra el único camino por el que el número entraría a un ticket\",\"fuente\":\"packages/engine/src/append.ts:388-410\",\"reversion\":\"Quitar la consulta al registro de orquestador en sessionNumbersFound\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T15:57:41.997Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T16:00:04.279Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:30521ca86e7b26184e5601bc6347e9dda8e6b96de769a3de799ed2d977b2237e\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129-plan-1\",\"receiptStateHash\":\"sha256:bbe5e88145eeff2b2c212ae9f7cd9b7709287d3cc63f05b9c7f2c498dfd1d694\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T16:00:05.291Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:30521ca86e7b26184e5601bc6347e9dda8e6b96de769a3de799ed2d977b2237e."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T16:00:05.291Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T16:00:22.439Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T16:01:53.760Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T16:02:07.310Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":444,\"borradas\":0,\"total\":444,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/core/src/index.ts\",\"packages/core/src/orchestrator-usage.ts\",\"packages/engine/src/append.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-usage.ts\",\"tests/consumo-orquestador.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:50.232Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T17:40:51.005Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:17.397Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:51.703Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:19.207Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:19.518Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:21.576Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:22.228Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:22.547Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:22.861Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:23.143Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:23.417Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
