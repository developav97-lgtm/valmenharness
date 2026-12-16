---
schema_version: 2
id: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215
title: Recibo con la fila de cada comando y la marca de recheck tras la entrega
type: IMPROVEMENT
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

# IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando
- R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El recibo DEBE decir en qué fila corrió cada comando Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-LIV-004: lo cubre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 (Fila de pruebas livianas con prefijos y cupos propios en el carril)
- R-CTE-002: lo cubre FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215 (Recheck de qa-mechanical sobre un ticket en awaiting_user_tests)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: solo el **recibo** de la compuerta. Dos campos aditivos: la fila (`heavy` o `light`) en el resultado de cada comando del carril (R-LIV-004, parte del recibo) y la marca de verificación posterior a la entrega en el recibo (R-CTE-002, parte del recibo). La fila de livianas con su clave y sus cupos (`test-lane-light`, `cupos-livianos`) es de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; el `--recheck` del gate, la guarda de estado y el `POINT` del recheck en rojo son de FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215. Ambos dependen de este.
- Usuario o rol afectado: quien mide esperas por fila a partir de los recibos y quien audita un recibo emitido tras la entrega; el orquestador y el PO, indirectamente.
- Comportamiento actual: el resultado de un comando del carril guarda `laneDestination`, `laneSlot` y `laneWaitMs`, pero no la fila; con una sola fila hoy no hace falta, con dos no se podrían separar las esperas. El recibo no distingue una compuerta corrida antes de entregar de una corrida después (tampoco existe `--recheck`).
- Comportamiento esperado: cada resultado de un comando que pasó por el carril lleva `laneRow` (`"heavy"` hoy, porque `test-lane` solo declara pesados; `"light"` lo escribirá el ticket de la fila de livianas). Un recibo emitido con la marca de recheck guarda `recheck: { afterDelivery: true }`; sin la marca, el recibo no cambia ni un byte. Los recibos anteriores siguen válidos (campos opcionales, `receiptVersion` no sube).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el carril marca cada resultado en `envolverConCarril` (`packages/engine/src/test-lane.ts:236` torre, `:256-257` espera agotada, `:262-264` ejecución local) con `laneWaitMs`, `laneDestination` y `laneSlot`, y ningún sitio pone la fila. Los tipos que lo llevan no tienen el campo: `CommandCheckResult` (`packages/gate-command/src/command.ts:127-134`) y `CommandResultRecord` (`packages/gate/src/receipt.ts:132-139`). El motor pasa `evaluation.commandResults` tal cual al recibo (`packages/engine/src/gate.ts:1266-1268`), así que un campo nuevo en el resultado llega al recibo sin más cambios. Para la marca de recheck, `GateReceipt` (`packages/gate/src/receipt.ts:~235-300`), `ReceiptInput` (`:~480-530`) y `buildReceipt` (`:~553-585`) no tienen un campo de verificación posterior a la entrega, y `GateRunOptions` (`packages/engine/src/gate.ts:202`) no tiene la opción que lo pida; el `buildReceipt` del motor está en `gate.ts:1238-1290`.
- Hipótesis pendientes: (1) si el ticket de la fila de livianas necesita que `laneRow` salga también del tipo de salida de `gate.ts:1423-1432` (la línea de texto de cada comando); se deja fuera salvo que el plan lo pida, porque no es un criterio. (2) Nombre exacto del campo de la marca: se decide en el plan; el diseño (D5) solo exige que quede «la marca de verificación posterior a la entrega».
- Consumidores afectados: `envolverConCarril` (`test-lane.ts`) como productor; `evaluators.ts:295` y `test-setup.ts:62`, que lo usan sin leer los campos de carril; `packages/engine/src/gate.ts` y `packages/gate/src/receipt.ts` como escritores del recibo; lectores de recibos (`packages/engine/src/arbol-probado.ts:252-264`, `precision.ts:58`) que ignoran campos desconocidos. Pruebas existentes que tocan el carril o el recibo: `tests/carril-pruebas.test.ts`, `tests/carril-cupos-destino.test.ts`, `tests/recibo-destino-cupo.test.ts`, `tests/receipts-compat.test.ts`, `tests/receipt-identity.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/test-lane.ts` (envoltorio y candados), `packages/gate-command/src/command.ts` (tipo del resultado y agrupación de comandos, `:520-540`), `packages/gate/src/receipt.ts` (tipos y `buildReceipt`), `packages/engine/src/gate.ts` (construcción del recibo y salida de texto), spec `.valmen/features/mejoras-corrida-pruebas/spec/m1-fila-livianas` y `m5-correccion`, y `design.md` (D1 y D5). Memoria: `buscar_memoria` no devolvió un caso de este síntoma; los precedentes que añadieron campos aditivos al recibo (FEATURE-GATE-ARBOL-QA-RECIBO-20261010, IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210) mantienen `receiptVersion` y usan campos opcionales: se sigue su patrón.
- Riesgos y compatibilidad: bajo. Los campos son opcionales y solo se escriben cuando hay valor, así que un recibo sin carril o sin recheck queda idéntico (hay que comprobarlo con una prueba de regresión del recibo existente). `gateHash` y `stateHash` no cambian porque `laneRow` y la marca no entran en la política ni en el estado. El valor `light` queda declarado en el tipo pero no se produce hasta el ticket de la fila de livianas. Si ese ticket cambia el nombre del campo, se coordina con el orquestador: el nombre de este ticket es el que usa el grafo (S2 depende de este).
- Impactos de sync, migración, Docker o despliegue: ninguno; no hay datos sincronizados, migración, imagen ni despliegue, y los recibos viejos siguen leyéndose.

## Plan

- Gate de plan y aprobación:
- Alcance: solo el recibo. Dos campos aditivos y opcionales, con los nombres de D-001: `laneRow` (`"heavy" | "light"`) en el resultado de cada comando del carril y `recheckAfterDelivery: true` en el recibo. Exclusiones: la fila de livianas y sus cupos (FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215), el `--recheck` del CLI, la guarda de estado y el POINT del recheck en rojo (FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215), la línea de texto de `gate.ts:1423-1432`, y `receiptVersion` (no sube).
- Pasos ordenados:
  1. Pruebas primero en `tests/recibo-fila-recheck.test.ts` (nuevo), vistas en rojo antes de tocar producción: fila en comando del carril local y en torre (patrón de `tests/recibo-destino-cupo.test.ts`), sin `laneRow` fuera del carril, recibo con `recheckAfterDelivery`, y recibo sin la marca idéntico al actual (C1 a C5).
  2. `packages/gate-command/src/command.ts`, interfaz `CommandCheckResult` (:127-134): añadir `readonly laneRow?: "heavy" | "light"` con su comentario (C1, C2).
  3. `packages/gate/src/receipt.ts`, interfaz `CommandResultRecord` (:132-139): añadir el mismo `laneRow?` para que el recibo lo conserve (C1, C2).
  4. `packages/engine/src/test-lane.ts`, `envolverConCarril` (:236, :256-257, :262-264): añadir `laneRow: "heavy"` en las tres ramas (torre, espera agotada, ejecución local); `test-lane` solo declara pesados, así que `light` queda en el tipo sin producirse (C1, C2, C3).
  5. `packages/gate/src/receipt.ts`: añadir `recheckAfterDelivery?: true` a `GateReceipt` (~:267), a `ReceiptInput` (~:501) y a `buildReceipt` (~:558) escrito solo si es `true`, con el patrón de `reuseKey` (C4, C5).
  6. `packages/engine/src/gate.ts`: añadir `recheckAfterDelivery?: boolean` a `GateRunOptions` (:202) y pasarlo al `buildReceipt` (:1238-1290) solo cuando es `true` (C4, C5).
  7. Regresión de lo tocado: correr `tests/carril-pruebas.test.ts`, `tests/carril-cupos-destino.test.ts`, `tests/recibo-destino-cupo.test.ts`, `tests/receipts-compat.test.ts` y `tests/receipt-identity.test.ts` sin editarlas (C6); `npx tsc` queda como control de la entrega.
- Impactos declarados: sincronización, migración y contenedores: ninguno. No hay datos sincronizados ni clientes por actualizar, no hay migración (campos opcionales; los recibos viejos se leen igual) y no hay imagen ni publicación. `gateHash` y `stateHash` no cambian porque los campos no entran en la política ni en el estado.
- Tamaño previsto: unas 190 líneas (40 de producción, 150 de pruebas), 6 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket (`git revert`); los campos son opcionales y ningún recibo anterior los tiene, así que los recibos emitidos con ellos siguen leyéndose porque los lectores ignoran campos desconocidos. Sin migración ni datos que deshacer.

## Criterios de aceptación

- [x] El resultado de un comando del carril ejecutado en esta máquina lleva `laneRow: "heavy"` en `commandResults` del recibo
      <!-- test: npx vitest run tests/recibo-fila-recheck.test.ts -t "fila local" -->
- [x] El resultado de un comando del carril ejecutado en la torre, o con la espera agotada, lleva `laneRow: "heavy"`
      <!-- test: npx vitest run tests/recibo-fila-recheck.test.ts -t "fila torre y espera" -->
- [x] Un comando fuera del carril no lleva `laneRow`
      <!-- test: npx vitest run tests/recibo-fila-recheck.test.ts -t "sin fila fuera del carril" -->
- [x] Un recibo emitido con la marca de recheck guarda `recheckAfterDelivery: true`
      <!-- test: npx vitest run tests/recibo-fila-recheck.test.ts -t "marca de recheck" -->
- [x] Un recibo emitido sin la marca queda idéntico al de hoy: sin `recheckAfterDelivery` y con el mismo `receiptVersion`
      <!-- test: npx vitest run tests/recibo-fila-recheck.test.ts -t "sin marca" -->
- [x] Las pruebas existentes del carril y del recibo siguen en verde
      <!-- test: npx vitest run tests/carril-pruebas.test.ts tests/carril-cupos-destino.test.ts tests/recibo-destino-cupo.test.ts tests/receipts-compat.test.ts tests/receipt-identity.test.ts -->

## Puntos

```json
[]
```

## Implementación

Pruebas primero: `tests/recibo-fila-recheck.test.ts` (nuevo, 5 pruebas), vistas en rojo (3 fallaban: fila local, fila torre y espera, marca de recheck; las otras dos son de control y ya pasaban). Luego:
- `packages/gate-command/src/command.ts` y `packages/gate/src/receipt.ts`: `laneRow?: "heavy" | "light"` en `CommandCheckResult` y `CommandResultRecord`.
- `packages/engine/src/test-lane.ts`: `laneRow: "heavy"` en las tres ramas de `envolverConCarril`.
- `packages/gate/src/receipt.ts`: `recheckAfterDelivery?: true` en `GateReceipt`, `ReceiptInput` y `buildReceipt` (solo si es `true`).
- `packages/engine/src/gate.ts`: `recheckAfterDelivery?` en `GateRunOptions`, pasado al recibo solo si es `true`.
`receiptVersion` no sube.

## Pruebas

Directorio: raíz del repositorio. Ambiente: Node 24, `npx tsc --build tsconfig.build.json` previo si el CLI resuelve por `dist`.
- `npx vitest run tests/recibo-fila-recheck.test.ts` → 5 de 5 en verde (cada criterio con `-t` por su nombre).
- `npx vitest run tests/carril-pruebas.test.ts tests/carril-cupos-destino.test.ts tests/recibo-destino-cupo.test.ts tests/receipts-compat.test.ts tests/receipt-identity.test.ts` → 36 de 36 en verde, sin editarlas.
- `npx tsc` → sin errores.
Validaciones manuales: ninguna.

- Resultado del PO: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/recibo-fila-recheck.test.ts 5/5, regresión del carril y del recibo 36/36, npx tsc 0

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
    "description": "tests/recibo-fila-recheck.test.ts 5/5, regresión del carril y del recibo 36/36, npx tsc 0",
    "reference": "worktree:sha256:7c0f38b1a12e3770cb0a3a1e41bc840c1fe596c322a01a095da4a4f7252ae6d6",
    "point_id": null,
    "affected_files": [
      "packages/gate-command/src/command.ts",
      "packages/gate/src/receipt.ts",
      "packages/engine/src/test-lane.ts",
      "packages/engine/src/gate.ts",
      "tests/recibo-fila-recheck.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_03 (0,86)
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
    "technical_summary": "laneRow en cada comando del carril y recheckAfterDelivery en el recibo",
    "functional_summary": "El recibo dice en qué fila corrió cada prueba y marca las verificaciones posteriores a la entrega",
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
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ac8e7b43f138457d0",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ac8e7b43f138457d0, leído de su transcripción. claude-sonnet-5-5: entrada 38, escritura de caché 83266, lectura de caché 1085467, salida 8587. El total incluye la caché leída.",
    "input_tokens": 83304,
    "output_tokens": 8587,
    "total_tokens": 1177358,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ac8e7b43f138457d0",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-afc58fc67d8dca357",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-afc58fc67d8dca357, leído de su transcripción. claude-sonnet-5-5: entrada 26, escritura de caché 59013, lectura de caché 615540, salida 5886. El total incluye la caché leída.",
    "input_tokens": 59039,
    "output_tokens": 5886,
    "total_tokens": 680465,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-afc58fc67d8dca357",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a5db5499a5d437ad3",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a5db5499a5d437ad3, leído de su transcripción. claude-sonnet-5-5: entrada 26, escritura de caché 56033, lectura de caché 659780, salida 7008. El total incluye la caché leída.",
    "input_tokens": 56059,
    "output_tokens": 7008,
    "total_tokens": 722847,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a5db5499a5d437ad3",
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
    "at": "2026-12-16T03:52:38.799Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T03:54:26.141Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T03:55:26.854Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se llaman la fila del carril y la marca de verificación posterior a la entrega en el recibo?\",\"eleccion\":\"laneRow (heavy | light) en el resultado de cada comando del carril, y recheckAfterDelivery: true en GateReceipt, opcional y solo presente cuando vale true\",\"alternativas\":[\"laneClass\",\"postDelivery\"],\"criterio\":\"Sigue el prefijo lane* de laneDestination, laneSlot y laneWaitMs; el nombre de la marca dice qué es sin ambigüedad. Lo usa también FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215\",\"fuente\":\"packages/gate-command/src/command.ts:127-134; .valmen/features/mejoras-corrida-pruebas/design.md D5\",\"reversion\":\"renombrar los campos opcionales; ningún recibo anterior los tiene\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T03:56:05.021Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:30.677Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:1ac73e061e341d13791a69f4fc944380c54150352a820854b4e8755014a822c9\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215-plan-1\",\"receiptStateHash\":\"sha256:a5da74c340e65533394701e4ada388246517ab4d7f566f55523bc80cee887557\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:30.677Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:1ac73e061e341d13791a69f4fc944380c54150352a820854b4e8755014a822c9."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:30.677Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:42.555Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T03:59:12.077Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T04:00:18.109Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":158,\"borradas\":1,\"total\":159,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/gate.ts\",\"packages/engine/src/test-lane.ts\",\"packages/gate-command/src/command.ts\",\"packages/gate/src/receipt.ts\",\"tests/recibo-fila-recheck.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T04:23:40.093Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:38.118Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T04:29:13.305Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:10.163Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:07.934Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:19.849Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:20.011Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:20.165Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:20.290Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:20.496Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:20.823Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:20.944Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:21.065Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:21.191Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:21.322Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
