---
schema_version: 2
id: FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215
title: Fila de pruebas livianas con prefijos y cupos propios en el carril
type: FEATURE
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

# FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215

## Solicitud original

Parte del sprint: Segunda fila de pruebas livianas con cupos propios y recheck de qa-mechanical sobre un ticket entregado.
- R-LIV-001: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados
- R-LIV-002: El binding DEBE poder declarar cuántas pruebas livianas caben a la vez
- R-LIV-003: Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento
- R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando
Depende de: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados El binding DEBE poder declarar cuántas pruebas livianas caben a la vez Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento El recibo DEBE decir en qué fila corrió cada comando
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-LIV-004: lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 (Recibo con la fila de cada comando y la marca de recheck tras la entrega)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el carril de pruebas de la máquina (`packages/engine/src/test-lane.ts`), el bloque `pruebas` del binding (`packages/adapter/src/machine-bindings.ts`) y la clave `test-lane-light` de `.valmen/config.yaml`. R-LIV-004 (campo `laneRow` del recibo) ya está en main por IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215; este ticket solo lo llena con `light`.
- Usuario o rol afectado: quien corre los gates de pruebas en una máquina con varios proyectos (caso real: TORRE-LAB con `pruebas: { destino: local, cupos: 1 }` y SaiOpenCloud con `test-lane` solo para los pesados) y los subagentes de una corrida que lanzan pruebas livianas a la vez.
- Comportamiento actual: el carril tiene una sola fila. `envolverConCarril` solo conoce `test-lane` (`test-lane.ts:238-239`) y marca todo con `laneRow: "heavy"` (`:248,:262,:270`). Un comando liviano no está en `test-lane`, así que corre sin tope: con tres livianas a la vez en TORRE-LAB no hay forma de limitarlas a 3 sin mezclarlas con los pesados (cupos: 1).
- Comportamiento esperado: una segunda fila. `test-lane-light` lista los prefijos livianos; `cupos-livianos` (entero >= 1) en `pruebas` fija cuántos caben a la vez; candados propios (`test-lane-light.lock`, `test-lane-light.<n>.lock`), sin esperarse con los pesados; el recibo guarda `laneRow: "light"`. Sin `test-lane-light` o sin `cupos-livianos`, todo queda como hoy.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta, por diseño de una sola fila. (1) `testLanePath(home, cupo)` solo produce `test-lane.lock` / `test-lane.<n>.lock` (`packages/engine/src/test-lane.ts:36-38`); no hay parámetro de fila. (2) `TestLaneRequest` y `withTestLane` toman `cupos` pero no fila (`:83-91`, `:128-137`), y `withTestLane` abre los candados con `testLanePath(request.home, cupo)` (`:143`). (3) `envolverConCarril` lee solo `configList(root, "test-lane")` y devuelve `undefined` si está vacío (`:238-239`), clasifica con `isLaneCommand(prefijos, invocation)` (`:243`) y pasa `cupos: pruebas.cupos` (`:249`). (4) `ResolvedMachineTests`/`MachineTestsBlock` no tienen `cuposLivianos` (`packages/adapter/src/machine-bindings.ts:24-37`); `resolveMachineTests` (`:167-174`), `parseTestsBlock` con `assertOnlyKeys(map, ["destino","cupos","paralelo"], ...)` (`:278`) y la serialización (`:152-158`) rechazarían `cupos-livianos` hoy. (5) `laneRow?: "heavy" | "light"` ya existe en `packages/gate/src/receipt.ts:141` y `packages/gate-command/src/command.ts:136`; solo se escribe `"heavy"`.
- Decisión de diseño ya tomada (design.md D1, opción B): clave nueva `test-lane-light` y `cupos-livianos`, sin tocar `test-lane` ni `cupos`; candados en archivos propios con el mismo mecanismo de N cupos. Interpretación de R-LIV-003: la fila de livianas solo actúa si están declarados `test-lane-light` Y `cupos-livianos`; si falta cualquiera, los livianos corren sin fila (como hoy) y `envolverConCarril` sigue devolviendo `undefined` si tampoco hay `test-lane`. Si un prefijo coincide con ambas listas, gana la pesada (la conservadora: no relaja un tope existente). En destino torre el cupo lo gobierna la torre: no se toma candado local, y el recibo lleva la fila que corresponda.
- Hipótesis pendientes: (a) `variablesDePruebas` exporta `VALMEN_PRUEBAS_CUPOS`; no se sabe si los scripts livianos necesitan `VALMEN_PRUEBAS_CUPOS_LIVIANOS`; no se agrega (no lo pide ninguna R-LIV) y se anota como decisión por defecto conservadora. (b) `valmen test-lane run --` toma siempre el carril pesado (D-003, `commands.ts:4937-4960`); no se le agrega opción de fila, porque ningún R-LIV lo pide. (c) El caso de TORRE-LAB no tiene datos reales reproducibles aquí: se cubre con una prueba determinista de 4 livianos y 2 pesados con candados reales en un `home` temporal.
- Consumidores afectados: `envolverConCarril` lo usan `evaluators.ts:295` (gate qa-mechanical/command) y `test-setup.ts:62` (preparación del ambiente); `pruebasDeLaMaquina`/`variablesDePruebas` los usa `qa-agent.ts:29`; `testLaneRunCommand` (`packages/cli/src/commands.ts:4944`) llama a `withTestLane` con la firma actual (debe seguir compilando y comportándose igual, fila pesada). Pruebas existentes que no deben cambiar: `tests/carril-pruebas.test.ts`, `tests/carril-cupos-destino.test.ts`, `tests/machine-bindings.test.ts`. Documentación: `docs/08-ADOPCION.md` §8 describe `pruebas`.
- Archivos y flujo investigados: `packages/engine/src/test-lane.ts` completo (270 líneas); `packages/adapter/src/machine-bindings.ts:20-37,145-175,270-295`; `packages/cli/src/commands.ts:4935-4983`; `packages/engine/src/evaluators.ts:285-300`; `packages/engine/src/test-setup.ts:50-80`; `packages/gate/src/receipt.ts:141`; spec m1 y design.md D1; memoria: FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215 y FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215 (mismo diseño de N cupos y bloque `pruebas`).
- Riesgos y compatibilidad: `withTestLane` y `testLanePath` son exportados por `@valmen/engine`; la fila nueva entra como parámetro opcional con defecto pesada para no romper llamadores. `cupos-livianos` debe validarse como entero >= 1 con el mismo `optionalPositiveInteger`; un binding existente sin la clave no cambia. Riesgo de cruce: los nombres `test-lane-light*.lock` no deben colisionar con `test-lane.<n>.lock` (no colisionan). Un cambio en `config.yaml` del proyecto requiere reiniciar nada: se lee en cada corrida.
- Impactos de sync, migración, Docker o despliegue: ninguno
- Supuestos: sin decisiones pendientes que requieran al PO; lo decidido arriba (D1, precedencia pesada, torre) se registra con `valmen agent-decision` al planificar.

## Plan

Alcance: segunda fila de pruebas livianas en el carril (`packages/engine/src/test-lane.ts`) y `cupos-livianos` en el bloque `pruebas` del binding (`packages/adapter/src/machine-bindings.ts`), más la clave `test-lane-light` de `config.yaml` (se lee con `configList`, sin cambio de código) y la nota en `docs/08-ADOPCION.md` §8. Decisiones del agente D-001 a D-004: la fila actúa solo con `test-lane-light` y `cupos-livianos` declarados; un prefijo en ambas listas va a la pesada; no se agrega `VALMEN_PRUEBAS_CUPOS_LIVIANOS`; no se agrega opción de fila a `test-lane run`.

Exclusiones: R-LIV-004 salvo llenar `laneRow: "light"` (el campo ya existe); `commands.ts` no se toca (`withTestLane` conserva su firma con fila opcional); `variablesDePruebas` no cambia. Las pruebas existentes `tests/carril-pruebas.test.ts`, `tests/carril-cupos-destino.test.ts` y `tests/machine-bindings.test.ts` no se editan y ninguna cambia a propósito su comportamiento; las nuevas van en archivos nuevos.

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261215-002 del 2026-12-15 («te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/carril-fila-liviana.test.ts` (candados con `home` temporal: 4 livianos y 2 pesados con cupos 1 y 3; sin `cupos-livianos` o sin `test-lane-light` todo igual que hoy; prefijo en ambas listas va a pesada; destino torre sin candado y con `laneRow: "light"`) y `tests/machine-bindings-livianos.test.ts` (parseo, validación entero >= 1, resolución y serialización de `cupos-livianos`). (C1 a C9; C8 también cubre el pesado con `laneRow: "heavy"`, C2 los 2 pesados con cupo 1)
  2. `packages/adapter/src/machine-bindings.ts`: agregar `cuposLivianos` a `MachineTestsBlock` y `ResolvedMachineTests` (opcional, sin defecto), `"cupos-livianos"` en `assertOnlyKeys` de `parseTestsBlock` con `optionalPositiveInteger`, y propagarlo en `resolveMachineTests` y en la serialización. (C3, C4, C5)
  3. `packages/engine/src/test-lane.ts`: `testLanePath(home, cupo = 1, fila = "heavy")` con `test-lane-light.lock` / `test-lane-light.<n>.lock` para la liviana; `TestLaneRequest.fila?` y `withTestLane` la pasa a `testLanePath`, defecto pesada. (C1, C2, C6)
  4. `packages/engine/src/test-lane.ts`, `envolverConCarril`: leer `test-lane` y `test-lane-light`; devolver `undefined` si ambas están vacías; clasificar (pesada primero; liviana solo si `pruebas.cuposLivianos` está declarado); la liviana toma `cupos: cuposLivianos` con `fila: "light"` y escribe `laneRow: "light"` en éxito, tiempo agotado y torre; lo demás queda igual. (C1, C2, C6, C7, C8, C9)
  5. `docs/08-ADOPCION.md` §8: documentar `cupos-livianos` y `test-lane-light`. (C11)
  6. Correr los archivos de prueba del ticket y `npx tsc`; `valmen secrets`; WIP en la rama del worktree.
- Impactos declarados: sincronización, migración y contenedores: ninguno; un binding o config sin las claves nuevas se comporta como hoy.
- Tamaño previsto: unas 330 líneas (80 de producción, 250 de pruebas), 11 criterios.
- Si excede el tope: no excede el tope (delivery-budget 900).
- Rollback (obligatorio): revertir el commit del ticket; las claves nuevas quedan ignoradas por no estar leídas, y los candados `test-lane-light*.lock` de `<home>/.valmen/` se borran a mano si quedó alguno.

## Criterios de aceptación

- [x] C1: Un comando liviano con la fila declarada toma el candado `test-lane-light.lock`
      <!-- test: npx vitest run tests/carril-fila-liviana.test.ts -->
- [x] C2: Con `cupos-livianos: 3`, de 4 livianos simultáneos corren 3 a la vez
      <!-- test: npx vitest run tests/carril-fila-liviana.test.ts -->
- [x] C3: El bloque `pruebas` acepta `cupos-livianos` entero >= 1 en la lectura del binding
      <!-- test: npx vitest run tests/machine-bindings-livianos.test.ts -->
- [x] C4: `cupos-livianos` con un valor inválido se rechaza con un mensaje que nombra la clave
      <!-- test: npx vitest run tests/machine-bindings-livianos.test.ts -->
- [x] C5: Un binding sin `cupos-livianos` se resuelve sin cupo liviano, igual que antes
      <!-- test: npx vitest run tests/machine-bindings.test.ts tests/machine-bindings-livianos.test.ts -->
- [x] C6: Sin la fila liviana declarada completa, un comando liviano corre sin crear candado
      <!-- test: npx vitest run tests/carril-fila-liviana.test.ts -->
- [x] C7: Un prefijo presente en ambas listas toma el candado de la fila pesada
      <!-- test: npx vitest run tests/carril-fila-liviana.test.ts -->
- [x] C8: El resultado de un comando liviano guarda `laneRow: "light"`
      <!-- test: npx vitest run tests/carril-fila-liviana.test.ts -->
- [x] C9: En destino torre un comando liviano no toma candado local
      <!-- test: npx vitest run tests/carril-fila-liviana.test.ts -->
- [x] C10: El carril de pesados conserva su comportamiento anterior
      <!-- test: npx vitest run tests/carril-pruebas.test.ts tests/carril-cupos-destino.test.ts -->
- [x] C11: `docs/08-ADOPCION.md` §8 documenta las claves nuevas
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

- `packages/adapter/src/machine-bindings.ts`: `cuposLivianos` opcional (sin defecto) en `MachineTestsBlock` y `ResolvedMachineTests`; la clave `cupos-livianos` se lee con `optionalPositiveInteger`, se resuelve y se serializa.
- `packages/engine/src/test-lane.ts`: `testLanePath(home, cupo, fila)` con `test-lane-light[.<n>].lock`; `TestLaneRequest.fila`; `envolverConCarril` lee `test-lane` y `test-lane-light`, clasifica (pesada primero; liviana solo con `cuposLivianos` declarado), usa los cupos de la fila y guarda `laneRow` `light` o `heavy` (éxito, espera agotada y torre).
- `docs/08-ADOPCION.md` §8: documenta `cupos-livianos` y `test-lane-light` (C11, verificación manual: pendiente de ojo del responsable, queda sin marcar).
- Pruebas nuevas: `tests/carril-fila-liviana.test.ts` (10) y `tests/machine-bindings-livianos.test.ts` (6); vistas en rojo antes de implementar.
- `npx tsc` da 6 errores en `packages/cli/src/commands.ts` y `worktree.ts` que ya existen sin mis cambios (verificado con stash); no se tocan.

## Pruebas

Directorio: raíz del worktree. Sin requisitos de ambiente. Resultado esperado: todo en verde.

- `npx vitest run tests/carril-fila-liviana.test.ts` (C1, C2, C6-C9): 10 pasan.
- `npx vitest run tests/machine-bindings-livianos.test.ts` (C3-C5): 6 pasan.
- `npx vitest run tests/machine-bindings.test.ts tests/machine-bindings-livianos.test.ts` (C5).
- `npx vitest run tests/carril-pruebas.test.ts tests/carril-cupos-destino.test.ts` (C10): sin editar, en verde.
- Además en verde: `tests/recibo-fila-recheck.test.ts`, `tests/recibo-destino-cupo.test.ts`, `tests/puesta-en-marcha.test.ts`.
- Manual (C11): leer `docs/08-ADOPCION.md` §8, párrafo «Segunda fila».

- Resultado del PO: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: carril-fila-liviana 10, machine-bindings-livianos 6 y regresión del carril y el binding: 95/95; recheck en vivo approve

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
    "kind": "x-test",
    "description": "C11 verificado por el orquestador leyendo docs/08-ADOPCION.md §8: documenta test-lane-light, cupos-livianos, los candados test-lane-light[.<n>].lock, la regla de las dos claves, la prioridad de la fila pesada, el destino torre y laneRow.",
    "reference": "commit:7aa01c60f9356d3dafa2fe7ca481790ed415aac7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de mejoras-corrida-pruebas en verde: `npx vitest run`",
    "reference": "commit:840a224ce7a86a025c9f7258cfda9e5b04925ed1",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S2: valmen gate qa-mechanical --id FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 --recheck sobre el ticket en awaiting_user_tests dio approve (GR-…-qa-mechanical-2) con recheckAfterDelivery: true y el ticket siguió en awaiting_user_tests; la fila de livianas se ejerce en tests/carril-fila-liviana.test.ts (10) y machine-bindings-livianos (6). Suite completa verde en 840a224c.",
    "reference": "commit:0520fe0e05db95a5a84862291e027ee1d7f1e8e8",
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
    "description": "carril-fila-liviana 10, machine-bindings-livianos 6 y regresión del carril y el binding: 95/95; recheck en vivo approve",
    "reference": "worktree:sha256:669a1057ac787a3a6629058061963d0c2d6423fb9c2bcc2d4a3a332a05f0ddc6",
    "point_id": null,
    "affected_files": [
      "packages/adapter/src/machine-bindings.ts",
      "packages/engine/src/test-lane.ts",
      "docs/08-ADOPCION.md",
      "tests/carril-fila-liviana.test.ts",
      "tests/machine-bindings-livianos.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215-plan-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_10 (0,79); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_10 (0,79)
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
    "technical_summary": "Fila de livianas: test-lane-light en config y cupos-livianos en el binding, con candados propios; sin las dos claves todo queda como antes",
    "functional_summary": "Una máquina puede correr, por ejemplo, 3 pruebas livianas y 1 pesada a la vez",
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
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a4552f6cee55e3274",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a4552f6cee55e3274, leído de su transcripción. claude-sonnet-5-5: entrada 36, escritura de caché 65421, lectura de caché 942268, salida 7630. El total incluye la caché leída.",
    "input_tokens": 65457,
    "output_tokens": 7630,
    "total_tokens": 1015355,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a4552f6cee55e3274",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a6848f3ca93cb2529",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a6848f3ca93cb2529, leído de su transcripción. claude-sonnet-5-5: entrada 40, escritura de caché 67172, lectura de caché 1121558, salida 10888. El total incluye la caché leída.",
    "input_tokens": 67212,
    "output_tokens": 10888,
    "total_tokens": 1199658,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a6848f3ca93cb2529",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a6ec69f2b9573771e",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a6ec69f2b9573771e, leído de su transcripción. claude-sonnet-5-5: entrada 28, escritura de caché 76379, lectura de caché 831860, salida 13161. El total incluye la caché leída.",
    "input_tokens": 76407,
    "output_tokens": 13161,
    "total_tokens": 921428,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a6ec69f2b9573771e",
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
    "at": "2026-12-16T03:52:40.102Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:07.253Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T04:06:46.094Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cuándo actúa la fila de livianas?\",\"eleccion\":\"Solo si están declarados test-lane-light y cupos-livianos; si falta cualquiera, todo queda como hoy\",\"alternativas\":[\"Basta test-lane-light con cupos-livianos=1 por defecto\",\"Basta cupos-livianos\"],\"criterio\":\"R-LIV-003: sin la fila declarada el carril no cambia; es la opción conservadora\",\"fuente\":\".valmen/features/mejoras-corrida-pruebas/spec/m1-fila-livianas:R-LIV-003; packages/engine/src/test-lane.ts:238\",\"reversion\":\"Quitar la rama de livianas en envolverConCarril; las claves nuevas se ignoran\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T04:06:46.475Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿A qué fila va un prefijo presente en ambas listas?\",\"eleccion\":\"A la pesada\",\"alternativas\":[\"A la liviana\",\"Error de configuración\"],\"criterio\":\"No relaja un tope existente\",\"fuente\":\"packages/engine/src/test-lane.ts:243\",\"reversion\":\"Invertir el orden de clasificación en envolverConCarril\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T04:06:46.803Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Se agrega VALMEN_PRUEBAS_CUPOS_LIVIANOS a variablesDePruebas?\",\"eleccion\":\"No\",\"alternativas\":[\"Sí, exportarla a los scripts\"],\"criterio\":\"Ninguna R-LIV lo pide; conservador\",\"fuente\":\"packages/engine/src/test-lane.ts:56-64\",\"reversion\":\"Agregarla después en variablesDePruebas sin afectar lo existente\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T04:06:47.136Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Se agrega una opción de fila a valmen test-lane run?\",\"eleccion\":\"No; sigue tomando la fila pesada\",\"alternativas\":[\"Agregar --row heavy\",\"light\"],\"criterio\":\"Ningún R-LIV lo pide; evita ampliar la superficie del CLI\",\"fuente\":\"packages/cli/src/commands.ts:4937-4960\",\"reversion\":\"Agregar la opción más adelante con defecto pesada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T04:07:14.957Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T04:08:54.393Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Claude Code por delegación del PO (recibo GR-20261215-FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215-plan-1, canal delegation, decidida 2026-12-16T04:08:54.391Z): por delegación DEL-20261215-002 del PO develop.av97: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_10 (0,79); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición) — palabras del PO: «te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T04:08:54.604Z",
    "action": "review-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"politica\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215-plan-1\",\"receiptStateHash\":\"sha256:0a8515863eba7d3c5d21f522584c12b16595ee2ccc875f34c4e8f17dd2f5da4c\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T04:08:54.765Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"source\":\"delegacion\",\"quote\":\"te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado\",\"planHash\":\"sha256:b126aa3ba4cf422749e5dab17e5069fd1c8deb415050b4c62049ceed397f4c24\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T04:08:54.898Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: develop.av97 (fuente delegacion), plan sha256:b126aa3ba4cf422749e5dab17e5069fd1c8deb415050b4c62049ceed397f4c24."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T04:08:54.898Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T04:08:55.026Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T04:31:31.697Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T04:32:02.472Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T04:32:05.542Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":307,\"borradas\":11,\"total\":318,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"docs/08-ADOPCION.md\",\"packages/adapter/src/machine-bindings.ts\",\"packages/engine/src/test-lane.ts\",\"tests/carril-fila-liviana.test.ts\",\"tests/machine-bindings-livianos.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T04:39:38.836Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:09.382Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:11.842Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:08.691Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\",\"EVENT-009\",\"EVENT-010\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:46.170Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:46.307Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:46.433Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:46.557Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:46.753Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:47.062Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:47.176Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:47.289Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:47.407Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:47.529Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
