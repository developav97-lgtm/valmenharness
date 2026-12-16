---
schema_version: 2
id: BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215
title: Delegación pide escribir el plan en vez de correr la compuerta y anotar stop
type: BUGFIX
module: ENGINE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-PAR-001: Al aprobar un análisis, la delegación NO DEBE correr la compuerta plan si el plan no está escrito
- R-PAR-002: Un `stop` DEBE seguir anotándose cuando la parada es real
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Al aprobar un análisis, la delegación NO DEBE correr la compuerta plan si el plan no está escrito Un `stop` DEBE seguir anotándose cuando la parada es real
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen delegation advance` (`advanceDelegated`, `packages/cli/src/delegation.ts:189`) cuando el análisis se aprueba y el ticket pasa a `planned` con la sección `## Plan` o los criterios todavía en plantilla.
- Usuario o rol afectado: el orquestador y el PO de una corrida delegada; cada parada falsa queda como `stop` en `.valmen/delegations/DEL-*.jsonl` y vence autorizaciones ligadas a la delegación.
- Comportamiento actual: tras aprobar el análisis (REVIEW decidido por la regla) la cadena sigue sola a `planned` y pide la compuerta `plan` sobre un plan sin escribir; la revisión previa la rechaza («No se llamó al evaluador»), no deja recibo y `resolverCompuerta` lo convierte en un `stop` («la compuerta plan no dejó recibo…»). Caso real: `.valmen/delegations/DEL-20261215-001.jsonl:3`, FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215.
- Comportamiento esperado: si el plan o los criterios son la plantilla, `delegation advance` termina en `planned` con el siguiente paso «escribir el plan», sin llamar a la compuerta y sin anexar `stop` (R-PAR-001). Un BLOCK, un gate humano o una compuerta que falla con el plan escrito siguen anotando `stop` (R-PAR-002).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `advanceDelegated` encadena sin mirar el contenido del plan: tras `mover("planned")` (`packages/cli/src/delegation.ts:225`) entra en la rama `planned` (`:228`) y llama a `resolverPorDelegacion(... "plan" ...)`. `resolverCompuerta` corre la compuerta (`packages/cli/src/ceremony.ts:137-139`); `runGate` termina con la revisión previa de `packages/engine/src/gate.ts:850-862` (marcadores vacíos, pasos vacíos, criterio sin anotación) sin escribir recibo, y `ceremony.ts:149-151` devuelve «no dejó recibo». `advanceDelegated` lo pasa a `parada` (`delegation.ts:131`), que anexa el `stop`. No hay ninguna comprobación previa de que el plan esté escrito; el docstring (`delegation.ts:183-188`) la da por supuesta («se llama con el análisis y el plan ya escritos»).
- Hipótesis pendientes: el caso real de DEL-20261215-001 mostró un hallazgo `criterio_sin_anotacion` (plan con criterios sin anotación) y no solo plantilla pura: se decide en el plan si «plan sin escribir» cubre también un plan a medias o solo la plantilla (pasos vacíos, Rollback vacío, sin criterios). Lo conservador y acorde con R-PAR-002: solo la plantilla pura; un plan escrito con hallazgos sigue siendo parada real.
- Consumidores afectados: `valmen delegation advance` (CLI), la corrida orquestada que lo invoca y el MCP (`packages/mcp/src/tools.ts` usa `advanceDelegated`); `delegationCierre` no cambia y sigue venciendo la autorización de QA con cualquier `stop` real (D3 de `.valmen/features/mejoras-corrida-pruebas/design.md`). Pruebas vecinas: `tests/delegation.test.ts`, `tests/advance-review-vigente.test.ts`, `tests/autoaprobar-review-corrida.test.ts`.
- Archivos y flujo investigados: `packages/cli/src/delegation.ts:131,189-262`; `packages/cli/src/ceremony.ts:129-152`; `packages/engine/src/gate.ts:830-862`; `packages/engine/src/revision-previa.ts` (`reviewBeforeGate`, `marcadoresVacios`, `pasosDelPlan`); `.valmen/delegations/DEL-20261215-001.jsonl:3`; spec `.valmen/features/mejoras-corrida-pruebas/spec/m3-paradas/spec.md`. Memoria: BUGFIX-CLI-ADVANCE-REVIEW-REPETIDO-20261210 corrigió otra parada falsa en la misma cadena (REVIEW vigente), con la misma lección: decidir antes de correr la compuerta.
- Riesgos y compatibilidad: una detección demasiado amplia ocultaría un stop real (R-PAR-002), por eso solo la plantilla pura; el resultado «falta el plan» no debe salir con código 0 engañoso ni avanzar a `approved`. Sin cambio de formato de eventos ni de recibos. Compatible con delegaciones existentes.
- Impactos de sync, migración, Docker o despliegue: ninguno

## Plan

- Gate de plan y aprobación: pendiente (política por defecto de la delegación; un REVIEW lo decide la regla).
- Pasos ordenados:
  1. Prueba primero: crear `tests/delegation-plan-sin-escribir.test.ts` con el montaje de `tests/advance-review-vigente.test.ts` (laboratorio, delegación, ticket en `analyzed` con plan en plantilla como en DEL-20261215-001) y verla en rojo antes del arreglo (C1, C2, C3, C4).
  2. En `advanceDelegated` (`packages/cli/src/delegation.ts`), rama `analyzed`: tras `mover("planned")` con éxito, salir de la función en esa misma llamada con `ok(...)` que dice «<id>: planned (pasó por …). Siguiente paso: escribir el plan; luego vuelve a llamar a `delegation advance`», anotando un `note` en la delegación (nunca `stop`) y sin llamar a `resolverPorDelegacion(... "plan" ...)` (C1, C2).
  3. Dejar intacta la rama `planned` para una llamada posterior: corre la compuerta, anota `stop` si falla y aprueba y avanza si pasa (C3, C4).
  4. Actualizar el docstring de `advanceDelegated` (`delegation.ts:183-188`) con el comportamiento nuevo; sin cambio de formato de eventos ni de recibos.
  5. Correr `npx vitest run tests/delegation-plan-sin-escribir.test.ts tests/delegation.test.ts tests/advance-review-vigente.test.ts tests/autoaprobar-review-corrida.test.ts` y `npx tsc` (C5).
- Impactos declarados: ninguno de sincronización, migración ni contenedores; solo el flujo de `valmen delegation advance` (CLI y MCP, que usa `advanceDelegated`).
- Tamaño previsto: unas 150 líneas (20 de producción, 130 de pruebas), 5 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit; equivale a volver a encadenar la compuerta plan tras aprobar el análisis (D-001), sin datos ni formatos que deshacer.

### Enmienda E-001 (2026-12-15)

- Motivo: D-001 rompía 4 pruebas existentes que encadenan con razón; D-002 conserva ese encadenamiento y sigue evitando la parada falsa del caso real

D-002 reemplaza a D-001, porque D-001 rompía 4 pruebas existentes que encadenan a propósito análisis y plan ya escritos en una sola llamada (`tests/delegation.test.ts`, «con las dos compuertas en APPROVE llega a in_progress…» y «un BLOCK nunca se aprueba, ni con motivo»; `tests/autoaprobar-review-corrida.test.ts`, «aprueba el review del plan» y «sin duplicar el evento ni la entrada al repetir»). Esas 4 pruebas no se tocan y deben seguir en verde (C5).

Cambia el paso de `advanceDelegated` (`packages/cli/src/delegation.ts`):
1. En la misma llamada que aprueba el análisis y pasa a `planned`, la compuerta plan se sigue pidiendo.
2. Si `resolverCompuerta` devuelve «la compuerta plan no dejó recibo» (la revisión previa rechazó el plan: sin escribir, o con criterios sin anotar), la llamada termina con el siguiente paso «escribir o corregir el plan» y la salida del precheck. Anota un evento `note`, no un `stop`, y sale con código 0.
3. En una llamada posterior, con el ticket que ya estaba en `planned` al empezar, la misma falla sigue anotando `stop`, como hoy (R-PAR-002).

Las pruebas nuevas (`tests/delegation-plan-sin-escribir.test.ts`) cubren:
- C1: el caso de DEL-20261215-001, un análisis aprobado con criterios sin anotar, termina en `note`, sin `stop`;
- C2: un análisis aprobado con el plan sin escribir, mismo resultado;
- C3: en una llamada posterior en `planned`, la falla anota `stop`;
- C4: un BLOCK del plan escrito anota `stop`.

## Criterios de aceptación

- [x] C1: con el ticket en `analyzed` y el plan sin escribir, `delegation advance` aprueba el análisis, deja el ticket en `planned` y no corre la compuerta plan (no hay recibo `plan`), como en DEL-20261215-001
<!-- test: npx vitest run tests/delegation-plan-sin-escribir.test.ts -t "no corre la compuerta plan" -->
- [x] C2: esa llamada no anexa ningún `stop` a la delegación y su salida indica «escribir el plan» como siguiente paso
<!-- test: npx vitest run tests/delegation-plan-sin-escribir.test.ts -t "sin stop" -->
- [x] C3: en una llamada posterior con el ticket en `planned`, una compuerta plan que falla sigue anotando `stop`
<!-- test: npx vitest run tests/delegation-plan-sin-escribir.test.ts -t "stop real" -->
- [x] C4: en una llamada posterior con el plan escrito y la compuerta aprobada, el ticket llega a `in_progress` como antes
<!-- test: npx vitest run tests/delegation-plan-sin-escribir.test.ts -t "plan escrito" -->
- [x] C5: las pruebas vecinas de la delegación siguen en verde
<!-- test: npx vitest run tests/delegation.test.ts tests/advance-review-vigente.test.ts tests/autoaprobar-review-corrida.test.ts -->

## Puntos

```json
[]
```

## Implementación

D-002 (enmienda E-001): `advanceDelegated` conserva el encadenamiento; si la compuerta plan no deja recibo en la misma llamada que aprueba el análisis, anota `note` y sale con 0 pidiendo «escribir o corregir el plan». Con el ticket ya en `planned` al empezar, la falla sigue anotando `stop`. Pruebas nuevas en `tests/delegation-plan-sin-escribir.test.ts` (C1 y C2 en rojo sin el arreglo). Nota: los criterios C1/C2 del ticket conservan el texto de D-001; los nombres de las pruebas conservan sus filtros `-t`.

## Pruebas

Directorio: raíz del worktree. Requisitos: Node 24, `npx tsc --build tsconfig.build.json` previo.

- `npx vitest run tests/delegation-plan-sin-escribir.test.ts tests/delegation*.test.ts tests/advance-review-vigente.test.ts tests/autoaprobar-review-*.test.ts tests/cli-tabla-comandos.test.ts` → 9 archivos, 103 pruebas en verde.
- `npx tsc` → sin errores.
- Validación manual: ninguna.

- Resultado del PO: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: delegation-plan-sin-escribir y regresión de delegación y ceremonia: 103/103; npx tsc 0

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-15",
    "build_reference": "commit:503c11668180d20baceb895595bd6f20079adf9b",
    "environment": "Mac del PO, Node 24; suites completas de S1 (179d621b) y S2 (840a224c) en verde",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-15",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`",
    "reference": "commit:581f8c9ee06651065b8d80de3714b13f95085b2f",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`",
    "reference": "commit:179d621bce7e42aa6bbaffb06d63fcaf52279771",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.",
    "reference": "commit:81e36c249add26a819fe153d1138b3a74bc2ee74",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-15",
    "kind": "x-e2e",
    "description": "E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.",
    "reference": "commit:0520fe0e05db95a5a84862291e027ee1d7f1e8e8",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-12-15",
    "kind": "automated-test",
    "description": "delegation-plan-sin-escribir y regresión de delegación y ceremonia: 103/103; npx tsc 0",
    "reference": "worktree:sha256:c240134ddbe7dc79ae5ec89ecc52b461f2f50a4e89100b401d2389c386724319",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/delegation.ts",
      "tests/delegation-plan-sin-escribir.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_01 (0,9), criterio_02 (0,9), criterio_03 (0,86), criterio_04 (0,86), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,86), compatibilidad_hacia_atras (0,13)
  - autorización: POLITICA-POR-DEFECTO
- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215-plan-2 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_01 (0,85), criterio_03 (0,87), criterio_04 (0,83), criterio_05 (0,88), cubre_todos_los_criterios (0,66), corresponde_a_la_investigacion (0,79), compatibilidad_hacia_atras (0,54)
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
    "date": "2026-12-15",
    "technical_summary": "Si la compuerta plan no deja recibo en la misma llamada que aprobó el análisis, delegation advance anota note y no stop",
    "functional_summary": "La delegación ya no se da por detenida cuando el plan todavía no está escrito",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: harness local hasta el push"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a075827f3131d2565",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a075827f3131d2565, leído de su transcripción. claude-sonnet-5-5: entrada 32, escritura de caché 73958, lectura de caché 830788, salida 7701. El total incluye la caché leída.",
    "input_tokens": 73990,
    "output_tokens": 7701,
    "total_tokens": 912479,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a075827f3131d2565",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a3016daeb32e606da",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a3016daeb32e606da, leído de su transcripción. claude-sonnet-5-5: entrada 20, escritura de caché 53391, lectura de caché 412225, salida 3994. El total incluye la caché leída.",
    "input_tokens": 53411,
    "output_tokens": 3994,
    "total_tokens": 469630,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a3016daeb32e606da",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a1e6d655cc998c666",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a1e6d655cc998c666, leído de su transcripción. claude-sonnet-5-5: entrada 40, escritura de caché 69608, lectura de caché 1176649, salida 11946. El total incluye la caché leída.",
    "input_tokens": 69648,
    "output_tokens": 11946,
    "total_tokens": 1258243,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a1e6d655cc998c666",
    "confidence": "high",
    "id": "CONSUMO-003"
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
    "date": "2026-12-15",
    "at": "2026-12-16T03:52:39.426Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T03:54:17.619Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T03:55:51.896Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cuándo no se corre la compuerta plan en delegation advance?\",\"eleccion\":\"Cuando la misma llamada acaba de aprobar el análisis y pasar el ticket a planned: el plan todavía no lo escribió nadie, así que la llamada termina con el siguiente paso «escribir el plan» y no pide la compuerta ni anota stop. En una llamada posterior, con el ticket ya en planned, la compuerta corre como hoy y una falla real sigue anotando stop\",\"alternativas\":[\"Detectar solo la plantilla pura (pasos y rollback vacíos, sin criterios)\"],\"criterio\":\"El caso real de DEL-20261215-001 tenía criterios de la materialización sin anotar, no la plantilla pura: el criterio de plantilla no lo habría evitado. Saber que la fase de plan no ocurrió es un hecho del flujo, no una heurística sobre el texto\",\"fuente\":\"packages/cli/src/delegation.ts:225-228; .valmen/delegations/DEL-20261215-001.jsonl\",\"reversion\":\"volver a encadenar la compuerta plan tras aprobar el análisis\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T03:56:33.992Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:58.819Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:c86ccdcde1f3a3217c29378018bbdfb6091e24284459099e39c0a1957071e392\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215-plan-1\",\"receiptStateHash\":\"sha256:e2d75725c11b30244eb95a955de16cbb79d0df0d62903981a24f39139aab7fbf\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:58.819Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:c86ccdcde1f3a3217c29378018bbdfb6091e24284459099e39c0a1957071e392."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:58.819Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T04:00:01.301Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"D-001 rompe 4 pruebas que encadenan con razón análisis y plan escritos en una sola llamada. ¿Qué regla reemplaza a D-001?\",\"eleccion\":\"En la misma llamada que aprueba el análisis, la compuerta plan se sigue pidiendo; si no deja recibo (la revisión previa la rechaza: plan sin escribir o criterios sin anotar), la llamada termina con «escribir o corregir el plan», anota una note y no un stop. En una llamada posterior, con el ticket ya en planned, la misma falla sigue anotando stop\",\"alternativas\":[\"Mantener D-001 y cambiar las 4 pruebas\",\"Salir solo si el plan es la plantilla pura\"],\"criterio\":\"Conserva el encadenamiento legítimo de análisis y plan ya escritos (delegation.test.ts y autoaprobar-review-corrida.test.ts siguen en verde sin tocarlas) y evita el caso real de DEL-20261215-001, cuyo stop fue de la revisión previa; la plantilla pura no lo cubría\",\"fuente\":\"packages/cli/src/ceremony.ts:149-151; packages/cli/src/delegation.ts:131; .valmen/delegations/DEL-20261215-001.jsonl\",\"reversion\":\"volver a anotar stop cuando la compuerta plan no deja recibo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T04:00:06.570Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T04:00:07.022Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"D-001 rompía 4 pruebas existentes que encadenan con razón; D-002 conserva ese encadenamiento y sigue evitando la parada falsa del caso real\",\"fecha\":\"2026-12-15\",\"planHashAnterior\":\"sha256:c86ccdcde1f3a3217c29378018bbdfb6091e24284459099e39c0a1957071e392\",\"planHash\":\"sha256:ec989ede006c59d3e84beb16ce8b5b9c24e0185b9487f69b7c0f041863a6ca0f\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T04:00:08.378Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:ec989ede006c59d3e84beb16ce8b5b9c24e0185b9487f69b7c0f041863a6ca0f\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215-plan-2\",\"receiptStateHash\":\"sha256:be76167f478d310691437d4087bcbb840cb0b6e00e07ac5502ec6daaffb84925\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T04:01:45.508Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T04:02:03.797Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"C1 y C2 conservan el texto de D-001 («no corre la compuerta plan»). ¿Cómo se leen después de la enmienda E-001 (D-002)?\",\"eleccion\":\"Se leen con D-002: la compuerta se pide, pero la revisión previa la rechaza sin evaluador ni recibo, así que no corre una evaluación; la llamada termina en note sin stop. Las pruebas de C1 y C2 verifican eso (fallan sin el arreglo). No se reescribe el texto tras entregar, para no cambiar el ticket después de qa-mechanical\",\"alternativas\":[\"Reescribir C1 y C2 y repetir qa-mechanical\"],\"criterio\":\"El efecto observable que piden C1 y C2 (sin stop, siguiente paso escribir/corregir el plan) es el mismo; la diferencia es interna\",\"fuente\":\"tickets/2026/BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215/ticket.md (## Plan, Enmienda E-001)\",\"reversion\":\"reescribir C1 y C2 con el texto de D-002\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T04:02:04.736Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":237,\"borradas\":1,\"total\":238,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/delegation.ts\",\"tests/delegation-plan-sin-escribir.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T04:23:40.482Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:38.383Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T04:29:14.058Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:10.839Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:08.316Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-005\",\"D-002\",\"EVENT-011\",\"D-003\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:42.184Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:42.332Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:42.484Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:42.608Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:42.761Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:42.987Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:43.112Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:43.231Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:43.351Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:43.476Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
