---
schema_version: 2
id: BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210
title: delegation advance vuelve a correr una compuerta en REVIEW vigente y termina la delegación
type: BUGFIX
module: CLI
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-10
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210

## Solicitud original

Si dale y lo ejecutas de una vez (respuesta a «¿Abro un ticket para el defecto de `delegation advance`?»: advance vuelve a evaluar un plan o análisis que ya dio REVIEW, el motor lo ve como REVIEW repetido, anota un stop y eso termina la delegación)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `resolverCompuerta` (`packages/cli/src/ceremony.ts:127`), que usan `valmen delegation advance` y la herramienta MCP `avanzar_ticket_delegado`, para las compuertas `analysis` y `plan`.
- Usuario o rol afectado: el orquestador o el subagente de una corrida delegada, y el PO, a quien se le pide reabrir la delegación.
- Comportamiento actual: si la compuerta ya dejó un recibo REVIEW sobre el estado vigente del ticket, `advance` la vuelve a correr. El recibo nuevo sale con el mismo `stateHash`, la regla de aprobación lo lee como «REVIEW repetido» y frena. `parada` anota un `stop`, y ese `stop` termina la delegación y vence su QAA.
- Comportamiento esperado: un REVIEW cuyo `stateHash` coincide con el estado vigente del ticket se decide con la regla de aprobación, sin volver a correr la compuerta. Si el ticket cambió desde ese recibo, la compuerta se corre de nuevo, como hasta ahora. Si ya hay dos REVIEW sobre el mismo estado, se sigue deteniendo.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `packages/cli/src/ceremony.ts:137` corre `deps.runGate` siempre que el veredicto no sea `aprobada`. Eso incluye `espera-persona`, aunque el recibo REVIEW sea del estado actual. Después, `leerDecisionDeAprobacionDeReview` (`packages/engine/src/review-approval.ts:131-141`) compara el recibo nuevo con el anterior, y `decidirAprobacionDeReview` (`packages/gate/src/review-approval.ts:124-133`) frena con «REVIEW repetido». `parada` (`packages/cli/src/delegation.ts:131`) anota el `stop`, y `delegationCierre` (`packages/engine/src/delegation.ts:236`) da la delegación por terminada. Se reprodujo dos veces en la corrida de rendimiento-del-cierre: DEL-20261210-002 y DEL-20261210-003 terminaron así.
- Hipótesis pendientes: ninguna.
- Consumidores afectados: `advanceDelegated` (`packages/cli/src/delegation.ts:216` y `:229`), la herramienta MCP `avanzar_ticket_delegado` y el atajo `approve` de `ceremony.ts`, que también llama a `resolverCompuerta`. Las llamadas con `siempre = true` (`qa-mechanical` y `code-review`) no cambian.
- Archivos y flujo investigados: `packages/cli/src/ceremony.ts`, `packages/cli/src/delegation.ts`, `packages/engine/src/review-approval.ts`, `packages/gate/src/review-approval.ts`, `packages/engine/src/receipts.ts:125` (`veredictoDeCompuerta`), `packages/engine/src/transition.ts:243`, que usa el mismo `hashState(buildGateState(texto))` para decidir si un recibo es vigente, y `tests/autoaprobar-review-corrida.test.ts:236`.
- Riesgos y compatibilidad: la prueba existente «review repetido sobre el mismo estado» (`tests/autoaprobar-review-corrida.test.ts:236`) describe justo el comportamiento defectuoso: un solo REVIEW previo, y `advance` lo repite. El plan la cambia a propósito para que deje dos REVIEW previos sobre el mismo estado, de modo que el freno siga cubierto. Ver el paso 3. El freno de la regla no cambia.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica del CLI del harness.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261210-005 del 2026-12-10 («Si dale y lo ejecutas de una vez»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Escribir `tests/advance-review-vigente.test.ts`, con el andamiaje de `tests/autoaprobar-review-corrida.test.ts`, y verlo en rojo. Cubre (C1, C2, C3, C4).
  2. En `resolverCompuerta` (`packages/cli/src/ceremony.ts`), no llamar a `deps.runGate` cuando `siempre` es falso, el veredicto es `espera-persona`, el recibo es `review` y su `stateHash` es igual a `hashState(buildGateState(leer(paths, ticketId)))`. Cubre (C1, C2, C3).
  3. Cambiar la prueba `review repetido sobre el mismo estado` (`tests/autoaprobar-review-corrida.test.ts:236`) para que deje dos recibos REVIEW previos sobre el mismo estado. Este ticket cambia a propósito el comportamiento con un solo REVIEW previo. Cubre (C4).
  4. Correr `npx vitest run` y `npx tsc --noEmit -p .`. Cubre (C5, C6).
- Impactos declarados: ninguno.
- Tamaño previsto: unas 160 líneas (15 de producción y 145 de pruebas), 6 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket. No deja datos ni migraciones.

## Criterios de aceptación

- [x] C1. Con un recibo REVIEW de `analysis` sobre el estado vigente, `delegation advance` sin `--reason` no vuelve a correr la compuerta y aprueba ese recibo por la regla.
  <!-- test: npx vitest run tests/advance-review-vigente.test.ts -->
- [x] C2. Con un recibo REVIEW de `plan` sobre el estado vigente, `delegation advance` sin `--reason` no vuelve a correr la compuerta, aprueba ese recibo y deja el ticket en `in_progress`.
  <!-- test: npx vitest run tests/advance-review-vigente.test.ts -->
- [x] C3. Con un recibo REVIEW de un estado anterior del ticket, `delegation advance` corre la compuerta una vez.
  <!-- test: npx vitest run tests/advance-review-vigente.test.ts -->
- [x] C4. Con dos recibos REVIEW previos sobre el mismo estado, `delegation advance` se detiene con «REVIEW repetido» y no decide ningún recibo.
  <!-- test: npx vitest run tests/advance-review-vigente.test.ts tests/autoaprobar-review-corrida.test.ts -->
- [x] C5. La suite completa pasa.
  <!-- test: npx vitest run -->
- [x] C6. El chequeo de tipos pasa sin errores.
  <!-- test: npx tsc --noEmit -p . -->

## Puntos

```json
[]
```

## Implementación

- `packages/cli/src/ceremony.ts` (`resolverCompuerta`): si el último recibo de la compuerta es un REVIEW sin decidir y su `stateHash` es igual a `hashState(buildGateState(texto))` del ticket, no se vuelve a correr la compuerta y ese recibo se decide con la regla. Con `siempre`, o si el ticket cambió, se corre como antes. Además se agregó un retorno explícito para el caso `sin-recibo`, porque `tsc` ya no lo podía descartar.
- `tests/advance-review-vigente.test.ts` (nueva): C1 a C4.
- `tests/autoaprobar-review-corrida.test.ts:236` («review repetido sobre el mismo estado»): ahora deja dos REVIEW previos en vez de uno. Es el cambio que declara el paso 3 del plan: con un solo REVIEW vigente, el comportamiento cambia a propósito.

## Pruebas

- Prueba primero: sin el arreglo, `npx vitest run tests/advance-review-vigente.test.ts` da 3 en rojo (C1, C2 y C4) y 1 en verde (C3, la regresión). Con el arreglo, 4 de 4 en verde.
- Pruebas de delegación (`autoaprobar-review-corrida`, `delegation`, `delegacion-cierre-ratificacion` y `code-review-exigida-entregas`): 49 de 49.
- `npx tsc --noEmit -p .`: 0 errores.
- `npx vitest run`: 403 archivos y 6 759 pruebas en verde, 49 omitidas.

- Resultado del PO: «Si dale y lo ejecutas de una vez» — delegación DEL-20261210-005 del PO PO. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run (6759 en verde), npx tsc --noEmit -p . (0 errores), tests/advance-review-vigente.test.ts (4/4)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:865a94e261b6229e2d5042f094048afac4d8c48b",
    "environment": "local, Node 24, macOS",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-10",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "«Si dale y lo ejecutas de una vez» — delegación DEL-20261210-005 del PO PO"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run (6759 en verde), npx tsc --noEmit -p . (0 errores), tests/advance-review-vigente.test.ts (4/4)",
    "reference": "worktree:sha256:2925ec04586ec98595623455f010d91b1013395ca79ce7b0e45e9759aa9ae871",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/ceremony.ts",
      "tests/advance-review-vigente.test.ts",
      "tests/autoaprobar-review-corrida.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-10 · compuerta plan · etapa plan · recibo GR-20261210-BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210-plan-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_01 (0,88), criterio_02 (0,77), criterio_03 (0,89), cubre_todos_los_criterios (0,85), corresponde_a_la_investigacion (0,64), compatibilidad_hacia_atras (0,5); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_01 (0,88), criterio_02 (0,77), criterio_03 (0,89), cubre_todos_los_criterios (0,85), corresponde_a_la_investigacion (0,64), compatibilidad_hacia_atras (0,5)
  - autorización: POLITICA-POR-DEFECTO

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
    "date": "2026-12-10",
    "technical_summary": "resolverCompuerta no vuelve a correr una compuerta cuyo último recibo es un REVIEW sin decidir del estado vigente: lo decide con la regla.",
    "functional_summary": "delegation advance ya no termina la delegación por un REVIEW repetido artificial; aprueba el REVIEW que la regla permite.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: lógica del CLI del harness, sin datos ni migraciones."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión que atendió varios tickets de la delegación; sin números por ticket para no repartir a ojo un costo que no se midió por ticket. Sin transcripción utilizable en el registro de fases.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:sesión de Claude Code por delegación DEL-20261210-005",
    "confidence": "medium",
    "id": "CONSUMO-001"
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
    "date": "2026-12-10",
    "at": "2026-12-10T12:31:21.182Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:12.214Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:13.233Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:13.780Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Claude Code por delegación del PO (recibo GR-20261210-BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210-plan-1, canal delegation, decidida 2026-12-10T12:32:13.779Z): por delegación DEL-20261210-005 del PO PO: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_01 (0,88), criterio_02 (0,77), criterio_03 (0,89), cubre_todos_los_criterios (0,85), corresponde_a_la_investigacion (0,64), compatibilidad_hacia_atras (0,5); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición) — palabras del PO: «Si dale y lo ejecutas de una vez»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:13.888Z",
    "action": "review-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"politica\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"stage\":\"plan\",\"receiptId\":\"GR-20261210-BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210-plan-1\",\"receiptStateHash\":\"sha256:9ce10dffe66fcaebb299e9016e08a6f0d2702716e1b283898878ac7bb39d7f21\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:14.007Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Si dale y lo ejecutas de una vez\",\"planHash\":\"sha256:600f54ae022858f5c1c1a28b7e1facdfeca981fdff46e89f1c1def7dec449d41\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:14.142Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:600f54ae022858f5c1c1a28b7e1facdfeca981fdff46e89f1c1def7dec449d41."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:14.142Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-10T12:32:14.264Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:18.538Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:18.831Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:19.065Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:19.373Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:19.498Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:19.631Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:19.764Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-10T12:43:19.913Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-10T12:45:25.358Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"quote\":\"Ratifico y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\",\"EVENT-005\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-10T12:45:25.869Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
