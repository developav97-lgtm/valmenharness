---
schema_version: 2
id: IMPROVEMENT-SERVER-GATE-FUERA-DEL-HILO-20261210
title: Los gates lanzados desde la interfaz corren sin bloquear las consultas
type: IMPROVEMENT
module: SERVER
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

# IMPROVEMENT-SERVER-GATE-FUERA-DEL-HILO-20261210

## Solicitud original

Parte del sprint: Escrituras del motor con una sola lectura del registro, recibos con cola de salida limpia y Mission Control que sigue respondiendo mientras un agente escribe.
- R-MC-004: Un gate lanzado desde la interfaz NO DEBE bloquear las demás consultas
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Un gate lanzado desde la interfaz NO DEBE bloquear las demás consultas
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el endpoint `POST /api/tickets/:id/gates/:gateId/run` de Mission Control (`packages/server/src/server.ts:1647`) y `runTicketGate` (`packages/server/src/gates.ts:423`). No cambia el CLI ni el contrato de la respuesta.
- Usuario o rol afectado: quien usa Mission Control. Mientras un gate con comandos corre desde el botón, toda la interfaz (tablero, SSE `/api/events`, fichas) deja de responder.
- Comportamiento actual: el gate `qa-mechanical` ejecuta los comandos de los criterios con `spawnSync` dentro del proceso del servidor; el bucle de eventos queda detenido hasta que terminan (hasta `test-timeout`, 420 s en este proyecto, `.valmen/config.yaml:31`).
- Comportamiento esperado (R-MC-004): un gate lanzado desde la interfaz no bloquea las demás consultas: el servidor sigue atendiendo `GET` y SSE mientras el gate corre, y el resultado devuelto es el mismo.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la ruta hace `await runTicketGate(...)` (`server.ts:1667`), pero el `await` no libera el hilo porque lo costoso es síncrono. Cadena: `runTicketGate` → `runGate` (`packages/engine/src/gate.ts:538`) → `evaluateGate` (`gate.ts:1017`) → `evaluateWithCommands` (`packages/engine/src/evaluators.ts:296`, función síncrona en `packages/gate-command/src/command.ts:583`) → `correrGrupo`/`correrConReintento` (`command.ts:503`, `command.ts:546`) → `runCommandCheck` (`command.ts:351`) → `ejecutarCheck` → `spawnSync` (`command.ts:367`). Antes, `runTestSetup` (`packages/engine/src/test-setup.ts:37`) corre la preparación por la misma vía síncrona, y el carril único de pruebas espera con `Atomics.wait` (`packages/engine/src/test-lane.ts:88`, `withTestLane` en `:98`) cuando otro proceso lo tiene. Un criterio con `test:` que dure N segundos congela el servidor N segundos; con reintento por falla de entorno (`command.ts:556`), el doble. Comprobado leyendo el código; la medición con un criterio lento queda como prueba en rojo del plan.
- Hipótesis pendientes: (1) los gates semánticos (`analysis`, `plan`) no bloquean: el juez usa `spawn` asíncrono (`packages/credentials/src/claude-cli.ts:211`) y solo `spawnSync` de `auth status` (`claude-cli.ts:528`) es corto; se confirma midiendo en la prueba. (2) `code-review` lee el diff con `spawnSync` de git (`packages/engine/src/diff.ts:47,59`), de milisegundos a segundos según el diff; si la prueba lo muestra, entra en el mismo mecanismo. (3) `tomarArbol` y `arbol-probado.ts:52` usan `spawnSync("git")` cortos: no se tocan.
- Consumidores afectados: `POST /api/tickets/:id/gates/:gateId/run` y la pantalla de gates que lo llama; las pruebas `tests/gate-view.test.ts:507-535` y `tests/api-rutas.test.ts:51`. El CLI y el MCP llaman a `runGate` en su propio proceso y no se ven afectados.
- Archivos y flujo investigados: `packages/server/src/server.ts` (ruta y `createMissionControl`, `:2513`, un solo bucle de eventos), `packages/server/src/gates.ts`, `packages/engine/src/gate.ts`, `evaluators.ts`, `test-setup.ts`, `test-lane.ts`, `packages/gate-command/src/command.ts`, `vitest.config.ts` (las pruebas resuelven a `src`, no a `dist`). Memoria: `buscar_memoria` no devolvió un precedente del síntoma.
- Riesgos y compatibilidad: (a) convertir toda la cadena a asíncrona toca `gate-command`, `evaluators`, `test-setup` y el carril (cientos de líneas y un contrato sincrónico que usa el CLI): descartado como primer corte. Opción elegida para el plan: correr `runTicketGate` en un `worker_threads` (el `spawnSync` y el `Atomics.wait` bloquean al worker, no al servidor), con el mismo código y el mismo recibo. (b) Dos POST del mismo ticket y gate ya no se serializan solos: hoy el bloqueo los serializa; el plan añade una guarda en curso por ticket y gate (409), porque el recibo tiene un solo escritor. (c) El worker se resuelve desde `dist` (`gate-worker.js`); bajo vitest, que corre sobre `src`, y con evaluadores inyectados (`jev`, `judge`, `now`, que no se pueden clonar al worker) el gate sigue en proceso: es el camino de las pruebas existentes y no cambia. (d) Un worker que muere o se queda sin salida debe devolver el mismo error que hoy, no colgar la petición.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin sincronización, migración ni contenedor; cambio local del servidor, sin despliegue).

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261210-003 del 2026-12-10 («Sí, reabre la delegación (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Pruebas primero, en rojo (C1 a C4), en `tests/gate-fuera-del-hilo.test.ts`: un ticket con un criterio `<!-- test: node -e "..." -->` que duerme 2 s con `spawnSync`, `createMissionControl` en un puerto libre, `beforeAll` que compila con `npx tsc --build tsconfig.build.json` para que exista `dist/gate-worker.js`. (C1, C2, C3, C4)
  2. Crear `packages/server/src/gate-worker.ts`: entrada de `worker_threads` que recibe `{ paths, ticketId, gateId, request }` por `workerData`, llama a `runTicketGate` (el mismo código de hoy) y devuelve el `GateRunOutcome` por `parentPort`, o el error serializado (nombre, mensaje, `exitCode`). (C1, C2)
  3. En `packages/server/src/gates.ts`, renombrar el cuerpo actual de `runTicketGate` a `runTicketGateEnProceso` (sin cambiar su firma ni su lógica) y añadir `runTicketGate` nuevo: si el request trae `jev`, `judge` o `now`, o `dist/gate-worker.js` no existe junto al módulo, delega en `runTicketGateEnProceso`; si no, lanza un `Worker`, espera su mensaje y relanza el error con el mismo tipo y código de salida. (C1, C2, C4)
  4. En el mismo `gates.ts`, un `Set` de `${ticketId}:${gateId}` en curso: una segunda llamada mientras la primera corre lanza un error `409` («el gate ya está corriendo para este ticket»), y la clave se libera en `finally`. En `server.ts:1667` el error se traduce a `status: 409` con el mismo cuerpo `{ ok: false, error }` que ya usa la ruta. (C3)
  5. Ejecutar las pruebas del ticket y las de regresión de la ruta: `npx vitest run tests/gate-fuera-del-hilo.test.ts tests/gate-view.test.ts` y `npx tsc --noEmit -p tsconfig.json`. (C1 a C4)
- Impactos declarados: sincronización: ninguno, no toca datos sincronizados ni clientes; migración: ninguna; contenedores: ninguno, sin imagen ni publicación. Concurrencia: el worker escribe el recibo con el mismo código del CLI y la guarda de paso 4 evita dos escritores sobre el mismo ticket y gate.
- Tamaño previsto: unas 190 líneas (70 de producción, 120 de pruebas), 4 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; `runTicketGate` vuelve a correr en proceso y no queda estado persistente ni datos que deshacer. `gate-worker.ts` es un archivo nuevo, se borra con el revert.

## Criterios de aceptación

- [x] C1: R-MC-004: mientras un gate `qa-mechanical` con un criterio de 2 s corre desde `POST /api/tickets/:id/gates/qa-mechanical/run`, un `GET /api/tickets` concurrente responde 200 en menos de 1 s
      <!-- test: npx vitest run tests/gate-fuera-del-hilo.test.ts -t "no bloquea las demás consultas" -->
- [x] C2: el gate corrido fuera del hilo devuelve el mismo `outcome` y deja el mismo recibo (id, gate, outcome) que el gate corrido en proceso
      <!-- test: npx vitest run tests/gate-fuera-del-hilo.test.ts -t "mismo recibo que en proceso" -->
- [x] C3: una segunda petición del mismo ticket y gate mientras la primera corre responde 409 y no anexa un segundo recibo
      <!-- test: npx vitest run tests/gate-fuera-del-hilo.test.ts -t "segunda petición" -->
- [x] C4: con evaluador inyectado (`jev`) la ruta `gates/plan/run` sigue ejecutándose en proceso y devuelve el recibo y el informe de antes
      <!-- test: npx vitest run tests/gate-view.test.ts -t "ejecuta un gate con el evaluador inyectado" -->

## Puntos

```json
[]
```

## Implementación

- `packages/server/src/gate-worker.ts` (nuevo): entrada de `worker_threads`; llama a `runTicketGateEnProceso` y devuelve el resultado o el error serializado (nombre, mensaje, `exitCode`).
- `packages/server/src/gates.ts`: el cuerpo anterior pasó a `runTicketGateEnProceso` sin cambios; `runTicketGate` nuevo lanza el worker, salvo con `jev`, `judge` o `now` inyectados o sin `gate-worker.js` compilado (entonces corre en proceso). Un `Set` de `ticket:gate` en curso lanza `GateEnCursoError` (exitCode 409) y se libera en `finally`.
- `packages/server/src/server.ts`: la ruta `gates/:gateId/run` traduce `GateEnCursoError` a 409 `{ ok: false, error }`.
- `tests/gate-fuera-del-hilo.test.ts` (nuevo, 3 pruebas, vistas en rojo antes). La medición de C1 usa un cliente en otro proceso: en el de vitest servidor y cliente comparten hilo y un hilo bloqueado congelaría también la medición.
- Nota: `npx tsc --noEmit -p tsconfig.json` ya falla antes del cambio en `tests/autoaprobar-review-corrida.test.ts:399` (tipo del mock); no es de este ticket.

## Pruebas

- Directorio: raíz del repositorio. Ambiente: Node 24; la prueba compila con `npx tsc --build tsconfig.build.json` (crea `packages/server/dist/gate-worker.js`).
- `npx vitest run tests/gate-fuera-del-hilo.test.ts` → 3 pruebas pasan (C1, C2, C3).
- `npx vitest run tests/gate-view.test.ts -t "ejecuta un gate con el evaluador inyectado"` → pasa (C4); el archivo entero también pasa (33).
- Validación manual: ninguna.

- Resultado del PO: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/gate-fuera-del-hilo.test.ts tests/gate-view.test.ts

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:a572cafed2b70ef0aae7a2d2f0276f1b31584d66",
    "environment": "local macOS, Node 24, checkout principal",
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
    "po_confirmation": "necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud"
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
    "description": "npx vitest run tests/gate-fuera-del-hilo.test.ts tests/gate-view.test.ts",
    "reference": "worktree:sha256:6bd91a87b387b5f6efba57661cf7aa074c747008069036afb16bd970a35c5719",
    "point_id": null,
    "affected_files": [
      "packages/server/src/gate-worker.ts",
      "packages/server/src/gates.ts",
      "packages/server/src/server.ts",
      "tests/gate-fuera-del-hilo.test.ts"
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
    "date": "2026-12-10",
    "technical_summary": "runTicketGate corre en un worker_threads (gate-worker.ts) con guarda 409 por ticket y gate; con dependencias inyectadas sigue en proceso",
    "functional_summary": "Un gate lanzado desde la interfaz ya no congela las demás consultas de Mission Control",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Sin migración ni despliegue; requiere reiniciar Mission Control"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a5cac6452dc41ab1f",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a5cac6452dc41ab1f, leído de su transcripción. claude-sonnet-5-5: entrada 54, escritura de caché 93324, lectura de caché 1694376, salida 15174. El total incluye la caché leída.",
    "input_tokens": 93378,
    "output_tokens": 15174,
    "total_tokens": 1802928,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a5cac6452dc41ab1f",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a7619dd70dc1449a5",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a7619dd70dc1449a5, leído de su transcripción. claude-sonnet-5-5: entrada 38, escritura de caché 73564, lectura de caché 1145256, salida 14537. El total incluye la caché leída.",
    "input_tokens": 73602,
    "output_tokens": 14537,
    "total_tokens": 1233395,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a7619dd70dc1449a5",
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
    "date": "2026-12-10",
    "at": "2026-12-10T06:05:59.219Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-10T07:24:41.708Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-10T07:25:47.366Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-10T07:27:03.697Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Sí, reabre la delegación (Recomendado)\",\"planHash\":\"sha256:228dee8352ef0b972d5b8644a7ecbc4acdd5958ba9efa644744c070a8a16e45b\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-10T07:27:04.069Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:228dee8352ef0b972d5b8644a7ecbc4acdd5958ba9efa644744c070a8a16e45b."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-10T07:27:04.069Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-10T07:27:04.330Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-10T07:31:08.110Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-10T07:33:26.705Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":313,\"borradas\":10,\"total\":323,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/src/gate-worker.ts\",\"packages/server/src/gates.ts\",\"packages/server/src/server.ts\",\"tests/gate-fuera-del-hilo.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:45.655Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:46.108Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:46.414Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:47.134Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:48.148Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:48.432Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:48.697Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-10T07:34:48.944Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:37.620Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"quote\":\"Ratifico los cinco (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:44.101Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
