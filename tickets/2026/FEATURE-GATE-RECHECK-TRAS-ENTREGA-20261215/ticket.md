---
schema_version: 2
id: FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215
title: Recheck de qa-mechanical sobre un ticket en awaiting_user_tests
type: FEATURE
module: GATE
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

# FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215

## Solicitud original

Parte del sprint: Segunda fila de pruebas livianas con cupos propios y recheck de qa-mechanical sobre un ticket entregado.
- R-CTE-001: Un ticket en `awaiting_user_tests` DEBE poder volver a correr `qa-mechanical` sobre su árbol corregido
- R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Depende de: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Un ticket en `awaiting_user_tests` DEBE poder volver a correr `qa-mechanical` sobre su árbol corregido Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-CTE-002: lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 (Recibo con la fila de cada comando y la marca de recheck tras la entrega)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen gate qa-mechanical --id <ID> --recheck` corre la compuerta mecánica sobre un ticket en `awaiting_user_tests` sin cambiar su estado; el recibo nuevo lleva el árbol actual y la marca `recheckAfterDelivery`. Si el recheck sale en rojo, el ticket recibe un `POINT` abierto con la salida del comando y `valmen resume` lo nombra como el siguiente paso.
- Usuario o rol afectado: el orquestador y el agente que corrige un ticket ya entregado, y el responsable que prueba (ve el aviso en vez de una entrega que parece sana).
- Comportamiento actual: la compuerta `qa-mechanical` solo aplica a `in_progress` (`packages/gate/src/definitions.ts:381`) y el motor rechaza cualquier otro estado (`packages/engine/src/gate.ts:592-606`). Una corrección tras entregar no tiene cómo repetir la compuerta: quedó como evidencia `x-test` en FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215, y SaiOpenCloud vio «La verificación mecánica es anterior al último cambio del ticket» (`packages/engine/src/transition.ts:244-247`). En `awaiting_user_tests` el siguiente paso solo dice «espera a la persona» y no mira los puntos (`packages/engine/src/next-step.ts:597-609`).
- Comportamiento esperado: R-CTE-001 y R-CTE-002 de `.valmen/features/mejoras-corrida-pruebas/spec/m5-correccion`. Sin `--recheck` la guarda de hoy no cambia.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): faltan cuatro piezas, comprobadas leyendo el código.
  1. No hay bandera: `DE_LA_COMPUERTA` (`packages/cli/src/command-table.ts:67-70`) solo declara `--evaluator`, `--force-reason` y `--dry-run`; `runGateFromFlags` (`packages/cli/src/main.ts:1723-1782`) no pasa nada parecido a `runGate`. `GateRunOptions.recheckAfterDelivery` ya existe (`packages/engine/src/gate.ts:207-208`) y `runGate` ya lo escribe en el recibo (`gate.ts:1274`, `packages/gate/src/receipt.ts:565`; dependencia IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215), pero ningún llamador lo activa.
  2. La guarda de estado rechaza `awaiting_user_tests`: `definition.appliesTo.includes(workflow)` (`gate.ts:592`) con `appliesTo: ["in_progress"]` (`definitions.ts:381`). Hay un precedente de excepción puntual, `esEnmiendaPendiente` para `plan` en `in_progress` (`gate.ts:584-591`); el recheck sigue el mismo patrón sin tocar `appliesTo`.
  3. Un recheck en rojo no deja rastro en el ticket: `runGate` solo escribe el recibo y devuelve exit 3 (`gate.ts:1543`); `addPoint` (`packages/engine/src/append.ts:165`) crea el `POINT` pero nadie lo llama desde la compuerta, y `gate.ts` no importa `append.ts`. No hay ciclo de importación: `append.ts` no importa `gate.ts`.
  4. El siguiente paso ignora los puntos en `awaiting_user_tests`: solo `changes_requested` lee `PUNTOS_ABIERTOS` (`next-step.ts:128, 617-628`).
- Hipótesis pendientes: (a) el `POINT` lleva `severity` obligatoria dentro de `RISK_LEVELS` (`append.ts:171-173`): se usa `high`, a confirmar con la lista real al implementar; (b) `affected_files` puede ir vacío porque el recibo ya cita los criterios; (c) un recheck repetido sobre el mismo árbol y el mismo estado reutiliza el recibo aprobado (`reuso-arbol.ts`, `gate.ts:649-700` solo corta a los evaluadores de modelo): se comprueba con una prueba que no abra un punto doble sobre el mismo recibo rojo.
- Consumidores afectados: `valmen gate` (`main.ts:2387`) y `runGateFromFlags` (también lo usa `packages/cli/src/delegation.ts`, que no pasa la bandera: sin cambio); `next-step.ts` / `valmen resume` / `reanudar_ticket`; la tabla de banderas (`command-table.ts:564-567`) y la ayuda (`main.ts`); `exigirVerificacionMecanica` (`transition.ts:227-266`) no cambia: el recibo del recheck es el más reciente y por eso queda vigente al pasar a `in_qa` si hubiera. Pruebas vecinas: `tests/gate-mecanico.test.ts`, `tests/next-step.test.ts`.
- Archivos y flujo investigados: `packages/cli/src/main.ts:1723`, `packages/cli/src/command-table.ts:67,560-567`, `packages/engine/src/gate.ts:201-215,565-606,1130-1180,1255-1280,1536-1545`, `packages/gate/src/definitions.ts:372-385`, `packages/gate/src/receipt.ts:270,506,565`, `packages/engine/src/append.ts:140-230`, `packages/engine/src/next-step.ts:128,497-545,597-628`, `packages/engine/src/transition.ts:227-266,591`. Memoria: `buscar_memoria` devolvió FEATURE-GATE-ARBOL-QA-RECIBO-20261010 (recibo atado al árbol, causa del aviso de SaiOpenCloud) y nada que ya resuelva el recheck.
- Riesgos y compatibilidad: la bandera es aditiva y sin ella el comportamiento no cambia; `--recheck` fuera de `awaiting_user_tests` o con otra compuerta se rechaza con un mensaje claro (no se amplía la guarda). El recheck no mueve el estado ni marca criterios (esas marcas salen del cierre, `append.ts:1281-1296`). Riesgo: un punto abierto en `awaiting_user_tests` podría estorbar `in_qa`; se verifica que ninguna transición lea `Puntos` abiertos en esa arista. Un recheck en rojo no revierte la entrega: la decisión de devolver el ticket es de una persona. Los recibos son append-only: el recheck agrega, nunca edita.
- Impactos de sync, migración, Docker o despliegue: ninguno (solo CLI y motor; el recibo y el punto usan campos que ya existen; sin migración ni imagen).

## Plan

- Gate de plan y aprobación: política por defecto (la compuerta `plan` decide; el REVIEW lo aprueba el agente dentro de la delegación y se ratifica antes de cerrar). Sin SECURITY ni despliegue.
- Alcance: solo `qa-mechanical` en `awaiting_user_tests` y solo con `--recheck`. Exclusiones: el recibo con la fila de cada comando (lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215); mover el ticket de estado; marcar criterios; `appliesTo` de la definición del gate; `delegation advance`, que no pasa la bandera.
- Decisiones del agente (`valmen agent-decision`): D-001 severidad del punto `high`, válida en `RISK_LEVELS` (`packages/core/src/contract.ts:131`, `packages/engine/src/append.ts:171-173`); D-002 un recheck repetido sobre el mismo árbol en rojo no abre un punto doble: `esReutilizable` solo admite recibos `approve` (`packages/gate/src/receipt.ts:700-709`) y la repetición del mismo estado excluye al evaluador `command` (`packages/engine/src/gate.ts:643-650`), así que un rojo repetido vuelve a correr y escribe otro recibo, pero el punto se deduplica por título.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/gate-recheck.test.ts` (C1-C7) y ampliar `tests/next-step.test.ts` (C8) y `tests/cli-tabla-comandos.test.ts` (C9); observarlas fallar antes de tocar código de producción.
  2. `packages/engine/src/gate.ts`, `runGate`: calcular `esRecheck = options.recheckAfterDelivery === true && definition.id === "qa-mechanical" && workflow === "awaiting_user_tests"` junto a `esEnmiendaPendiente` y dejarlo pasar la guarda de `definition.appliesTo` (sin tocarla); si `recheckAfterDelivery` llega en otra compuerta u otro estado, rechazar con `EXIT_INVARIANT` y un mensaje que nombre el estado y la compuerta válidos (C1, C5, C6).
  3. `packages/engine/src/gate.ts`, `runGate`, tras `appendReceipt` y solo si `esRecheck`, no `dryRun` y `decision.outcome !== "approve"`: llamar al nuevo `abrirPuntoDeRecheck` y añadir a `stdout` el id del punto; el código de salida sigue siendo 3 y el estado del ticket no cambia (C2, C3).
  4. `packages/engine/src/recheck-punto.ts` (archivo nuevo), `abrirPuntoDeRecheck(paths, ticketId, receipt)`: título `Recheck de qa-mechanical en rojo: árbol <12 hex del testedTree.hash, o del stateHash si no hay árbol>`; `actual` con el comando, el código de salida y la cola de stdout/stderr de cada `commandResults` que no pasó (recortada); `expected` «cada criterio con comando sale con su código esperado»; severidad `high`; `affected_files` vacío porque el recibo ya cita los criterios; llama a `addPoint` (`packages/engine/src/append.ts:165`) salvo que ya exista un punto abierto con ese mismo título (deduplicación); si `addPoint` falla (por ejemplo el máximo de puntos) el aviso se imprime y el recibo ya escrito no se pierde (C2, C3).
  5. `packages/engine/src/next-step.ts`, `siguientePaso`, caso `awaiting_user_tests`: si `PUNTOS_ABIERTOS` contiene algún punto, el paso se llama «corrección tras la entrega», nombra los puntos, manda corregir y repetir `valmen gate qa-mechanical --id <ID> --recheck`, y declara el alto (devolver el ticket o seguir es de una persona); sin puntos abiertos el paso es el de hoy, palabra por palabra (C8).
  6. `packages/cli/src/command-table.ts`, entrada `gate`: añadir `"--recheck"` a `booleanas` solo ahí, no a `DE_LA_COMPUERTA`, para que `approve` y `delegation advance` sigan rechazándola (C9); `packages/cli/src/main.ts`: `runGateFromFlags` pasa `recheckAfterDelivery: flags["recheck"] === true` (omitido si falso) y el `USAGE` de `gate` gana la línea de `--recheck` (C9).
  7. Documentar la bandera en la tabla de comandos del README (`README.md`, junto a `valmen gate plan --id <TICKET> --dry-run`) y llevar el contrato de `## Pruebas` al ticket.
  8. Correr solo los archivos de prueba del ticket, `npx tsc`, `valmen gate qa-mechanical --id FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215 --evaluator command` y `valmen secrets`; commit WIP con `git add` explícito.
- Impactos declarados: sincronización: ninguno (no toca datos ya sincronizados ni clientes); migración: ninguna (no hay orden de aplicación ni reversión: el recibo y el punto usan campos que ya existen); contenedores: ninguno (sin imagen ni publicación). Compatibilidad: la bandera es aditiva y sin `--recheck` la guarda de estado de hoy no cambia (C5).
- Tamaño previsto: unas 330 líneas (80 de producción, 250 de pruebas), 9 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket (`git revert <hash>`); no hay migración ni datos que deshacer. Los recibos y los puntos ya escritos son append-only y quedan como evidencia; un punto de recheck abierto por error se cierra como `not_reproducible` con motivo.

### Enmienda E-001 (2026-12-15)

- Motivo: La guarda de --recheck (C6) choca a propósito con una prueba del ticket del recibo escrita antes de la guarda; se declara antes de tocarla

Una prueba existente cambia a propósito: `tests/recibo-fila-recheck.test.ts`, en el caso «marca de recheck».

- **Por qué cambia.** IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 la escribió antes de que existiera la guarda de este ticket. Por eso pasa `recheckAfterDelivery: true` a `runGate` sobre un ticket en `in_progress`. Este ticket decide (C6, paso 2) que la marca solo vale en `awaiting_user_tests`.
- **Cómo cambia.** La prueba arma el ticket en `awaiting_user_tests` y sigue afirmando lo mismo que antes: el recibo lleva `recheckAfterDelivery: true`. No se quita ni se debilita ninguna aserción.
- **Pasos.** Se suma al paso de las pruebas de regresión (C6). Los demás pasos y criterios no cambian.

Desviación del texto del plan: el título del punto es `Recheck de qa-mechanical en rojo (árbol <12 hex>)`, sin los dos puntos, porque `validateTitle` rechaza `: `.

## Criterios de aceptación

- [x] C1: `valmen gate qa-mechanical --id <ID> --recheck` sobre un ticket en `awaiting_user_tests` escribe un recibo nuevo con `recheckAfterDelivery` y el ticket sigue en `awaiting_user_tests` (R-CTE-001)
      <!-- test: npx vitest run tests/gate-recheck.test.ts -t "C1" -->
- [x] C2: un recheck en rojo abre un `POINT` con estado `open`, severidad `high` y la salida del comando que falló, y la compuerta sale con 3 (R-CTE-002)
      <!-- test: npx vitest run tests/gate-recheck.test.ts -t "C2" -->
- [x] C3: un segundo recheck en rojo sobre el mismo árbol escribe su recibo pero no abre un punto doble
      <!-- test: npx vitest run tests/gate-recheck.test.ts -t "C3" -->
- [x] C4: un recheck en verde no abre ningún punto
      <!-- test: npx vitest run tests/gate-recheck.test.ts -t "C4" -->
- [x] C5: sin `--recheck`, `qa-mechanical` sobre un ticket en `awaiting_user_tests` se rechaza con el mensaje de hoy y el comportamiento en `in_progress` no cambia (regresión de `valmen gate`)
      <!-- test: npx vitest run tests/gate-recheck.test.ts tests/gate-mecanico.test.ts -t "C5|mecánic" -->
- [x] C6: `--recheck` con otra compuerta o con un ticket fuera de `awaiting_user_tests` se rechaza con un mensaje que nombra el estado y la compuerta válidos
      <!-- test: npx vitest run tests/gate-recheck.test.ts -t "C6" -->
- [x] C7: `valmen resume` de un ticket en `awaiting_user_tests` con un punto abierto de recheck lo nombra y manda repetir `--recheck` (R-CTE-002)
      <!-- test: npx vitest run tests/next-step.test.ts -t "recheck" -->
- [x] C8: `valmen resume` de un ticket en `awaiting_user_tests` sin puntos abiertos devuelve el mismo paso de hoy (regresión de `valmen resume`)
      <!-- test: npx vitest run tests/next-step.test.ts -->
- [x] C9: la tabla de comandos declara `--recheck` solo en `gate`, `approve` la sigue rechazando con código 2 y la ayuda de `gate` la lista
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho: pasos 1 a 7 del plan (pruebas en rojo primero; `gate.ts`, `recheck-punto.ts`, `next-step.ts`, `command-table.ts`, `main.ts`, README). Desviación: el título del punto es `Recheck de qa-mechanical en rojo (árbol <12 hex>)` y no con `: `, porque `validateTitle` rechaza `: ` (escalar plano YAML). Detenido: la prueba existente `tests/recibo-fila-recheck.test.ts` («marca de recheck») corre `runGate` con `recheckAfterDelivery: true` sobre un ticket en `in_progress`, y C6 del plan manda rechazar la bandera fuera de `awaiting_user_tests`: choque directo, sin edición de la prueba; decide una persona.

## Pruebas

Directorio: raíz del repositorio (worktree). Sin requisitos de ambiente ni validaciones manuales.
- `npx vitest run tests/gate-recheck.test.ts` (C1-C6) — esperado: 7 pruebas en verde.
- `npx vitest run tests/next-step.test.ts` (C7, C8) y `npx vitest run tests/cli-tabla-comandos.test.ts` (C9) — esperado: verde.
- `npx vitest run tests/gate-mecanico.test.ts tests/recibo-fila-recheck.test.ts` — hoy `recibo-fila-recheck` («marca de recheck») queda en rojo por el choque descrito en Implementación.
- `npx tsc` — los 3 errores de `packages/cli/src/worktree.ts` (`configAprobada`) ya existían en la rama antes del cambio.

- Resultado del PO: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: gate, next-step, recibo y tabla de comandos: 494/494; recheck en vivo sobre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215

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
    "description": "Suite del sprint S2 de mejoras-corrida-pruebas en verde: `npx vitest run`",
    "reference": "commit:840a224ce7a86a025c9f7258cfda9e5b04925ed1",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S2: valmen gate qa-mechanical --id FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 --recheck sobre el ticket en awaiting_user_tests dio approve (GR-…-qa-mechanical-2) con recheckAfterDelivery: true y el ticket siguió en awaiting_user_tests; la fila de livianas se ejerce en tests/carril-fila-liviana.test.ts (10) y machine-bindings-livianos (6). Suite completa verde en 840a224c.",
    "reference": "commit:0520fe0e05db95a5a84862291e027ee1d7f1e8e8",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-15",
    "kind": "x-e2e",
    "description": "E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.",
    "reference": "commit:0520fe0e05db95a5a84862291e027ee1d7f1e8e8",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-15",
    "kind": "automated-test",
    "description": "gate, next-step, recibo y tabla de comandos: 494/494; recheck en vivo sobre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215",
    "reference": "worktree:sha256:2802698c33ca3077853a8789168ca763c112c5fa2f962c306c0baf9b4fd2a83e",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/gate.ts",
      "packages/engine/src/recheck-punto.ts",
      "packages/engine/src/next-step.ts",
      "packages/cli/src/command-table.ts",
      "packages/cli/src/main.ts",
      "README.md",
      "tests/gate-recheck.test.ts",
      "tests/next-step.test.ts",
      "tests/cli-tabla-comandos.test.ts",
      "tests/recibo-fila-recheck.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_04 (0,9), criterio_07 (0,87), criterio_08 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,72)
  - autorización: POLITICA-POR-DEFECTO
- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215-plan-2 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_05 (0,86), cubre_todos_los_criterios (0,79), corresponde_a_la_investigacion (0,59), compatibilidad_hacia_atras (0,86)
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
    "technical_summary": "valmen gate qa-mechanical --recheck corre en awaiting_user_tests sin mover el estado; un rojo abre un POINT high sin duplicarlo",
    "functional_summary": "Una corrección hecha después de entregar vuelve a pasar la compuerta de pruebas",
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
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a880f5ca1dd8b5aa3",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a880f5ca1dd8b5aa3, leído de su transcripción. claude-sonnet-5-5: entrada 42, escritura de caché 75765, lectura de caché 1214315, salida 8765. El total incluye la caché leída.",
    "input_tokens": 75807,
    "output_tokens": 8765,
    "total_tokens": 1298887,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a880f5ca1dd8b5aa3",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a53b51b06e4d82bc8",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a53b51b06e4d82bc8, leído de su transcripción. claude-sonnet-5-5: entrada 34, escritura de caché 76296, lectura de caché 1053954, salida 10763. El total incluye la caché leída.",
    "input_tokens": 76330,
    "output_tokens": 10763,
    "total_tokens": 1141047,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a53b51b06e4d82bc8",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a5c1c98ef4cc5d112",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a5c1c98ef4cc5d112, leído de su transcripción. claude-sonnet-5-5: entrada 74, escritura de caché 105763, lectura de caché 3033118, salida 21915. El total incluye la caché leída.",
    "input_tokens": 105837,
    "output_tokens": 21915,
    "total_tokens": 3160870,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a5c1c98ef4cc5d112",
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
    "at": "2026-12-16T03:52:40.320Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T04:13:37.810Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T04:15:17.368Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué severidad lleva el POINT que abre un recheck en rojo?\",\"eleccion\":\"high\",\"alternativas\":[\"low\",\"normal\",\"critical\"],\"criterio\":\"RISK_LEVELS admite low, normal, high, critical; un criterio roto tras entregar es serio pero no bloquea a la persona (critical se reserva a seguridad/datos); high es reversible y editable\",\"fuente\":\"packages/core/src/contract.ts:131; packages/engine/src/append.ts:171-173\",\"reversion\":\"Cambiar la constante de severidad en el helper del recheck; los puntos ya abiertos no se reescriben\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T04:15:17.713Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Un recheck repetido sobre el mismo árbol en rojo abre un segundo POINT?\",\"eleccion\":\"No: antes de addPoint se busca un punto abierto con el mismo título (lleva el hash del árbol probado) y no se duplica; el recibo rojo nuevo sí se anexa\",\"alternativas\":[\"Abrir un punto por cada recibo rojo\",\"Impedir el segundo recheck sobre el mismo árbol\"],\"criterio\":\"La opción conservadora: no duplica avisos y no oculta evidencia. Comprobado en el código que esReutilizable solo admite recibos approve (packages/gate/src/receipt.ts:700-709) y esRepeticion excluye al evaluador command (gate.ts:~646), así que un rojo repetido vuelve a correr y generaría un punto doble sin esta guarda\",\"fuente\":\"packages/engine/src/gate.ts:643-650; packages/gate/src/receipt.ts:700-709; packages/engine/src/append.ts:165\",\"reversion\":\"Quitar la comprobación de punto abierto en el helper; vuelve a un punto por recibo rojo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T04:15:56.963Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T04:17:52.465Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:0281611ae60a95bdcdafb19d1973bb3accd08a8fa7c40d5c88b24674bcc42459\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215-plan-1\",\"receiptStateHash\":\"sha256:7ee7510d49f170ae0585321d89d009db5bd5475c60390bb84aa18b4b2054e27f\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T04:17:52.465Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:0281611ae60a95bdcdafb19d1973bb3accd08a8fa7c40d5c88b24674bcc42459."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T04:17:52.465Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T04:29:37.651Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T04:32:56.941Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"La guarda de --recheck (C6) choca a propósito con una prueba del ticket del recibo escrita antes de la guarda; se declara antes de tocarla\",\"fecha\":\"2026-12-15\",\"planHashAnterior\":\"sha256:0281611ae60a95bdcdafb19d1973bb3accd08a8fa7c40d5c88b24674bcc42459\",\"planHash\":\"sha256:fa3b2c70bfd656a552b872a1ae802c055e7f6568f23eb5f036591ab3204cea28\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T04:32:58.433Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:fa3b2c70bfd656a552b872a1ae802c055e7f6568f23eb5f036591ab3204cea28\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215-plan-2\",\"receiptStateHash\":\"sha256:1892d7e4235467053843a3193ca3d4ed02f4c55dd97ac54c7cbb41f7a74cb432\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T04:34:12.146Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T04:34:25.154Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":298,\"borradas\":201,\"total\":499,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"README.md\",\"packages/cli/src/command-table.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/gate.ts\",\"packages/engine/src/next-step.ts\",\"packages/engine/src/recheck-punto.ts\",\"tests/cli-tabla-comandos.test.ts\",\"tests/gate-recheck.test.ts\",\"tests/next-step.test.ts\",\"tests/recibo-fila-recheck.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T04:39:38.983Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:09.826Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:12.181Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:08.812Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-006\",\"EVENT-011\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:48.091Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:48.226Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:48.361Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:48.483Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:48.756Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:49.226Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:49.338Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:49.453Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:49.569Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:49.690Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
