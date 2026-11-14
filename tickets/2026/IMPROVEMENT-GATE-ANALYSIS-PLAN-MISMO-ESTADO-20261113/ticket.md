---
schema_version: 2
id: IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113
title: Analysis y plan no vuelven a llamar al modelo sobre el mismo estado
type: IMPROVEMENT
module: GATE
workflow_status: planned
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-CTX-004: Las compuertas analysis y plan NO DEBEN volver a llamar al modelo sobre el mismo estado
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Las compuertas analysis y plan NO DEBEN volver a llamar al modelo sobre el mismo estado
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: las compuertas `analysis` y `plan` (las únicas con evaluador de modelo que pasan por `runGate`; `code-review` tiene su propio control en `packages/engine/src/code-review.ts:562` y `qa-mechanical` la decide el código). Cuando ya hay un recibo vigente de la misma compuerta, con la misma huella de evaluador y el mismo `stateHash`, el motor devuelve ese recibo como resultado, sin llamar al modelo ni anexar un recibo nuevo; `--force-reason «…»` lo salta y el motivo queda en el recibo nuevo.
- Usuario o rol afectado: el agente o la persona que corre `valmen gate analysis|plan` (CLI, MCP `evaluar_compuerta`, servidor de la web) y los orquestadores que lo llaman (`delegation advance`, la ceremonia de aprobación).
- Comportamiento actual: la repetición idéntica ya no llama al modelo (R-CDEF-008), pero se trata como error: sale con código 3 y solo un mensaje en stderr, sin el veredicto. Un recibo anterior en `approve` se ve como fallo, y la web devuelve `ok: false` sin recibo.
- Comportamiento esperado: la repetición idéntica sale con el veredicto del recibo anterior (0 si aprueba, 3 si es `review` o `block`), su resumen en stdout y la cita del recibo; no llama al modelo y no escribe recibo. Con `--force-reason` no vacío se evalúa de nuevo y el recibo nuevo guarda `forced` (sin cambios respecto de hoy).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `packages/engine/src/gate.ts:656-661` detecta la repetición (mismo `gate`, `stateHash === hashState(state)` en `packages/engine/src/gate.ts:652`, mismo `evaluatorKey` de `hashEvaluatorConfig` en `packages/engine/src/gate.ts:642-651`, evaluador de modelo) y `packages/engine/src/gate.ts:663-674` la convierte en un rechazo: `return { stdout: "", stderr: …, exitCode: EXIT_INVARIANT }`. No hay rama que devuelva el recibo previo como resultado; el código de salida por veredicto solo se calcula al final, en `packages/engine/src/gate.ts:1521`, para un recibo recién evaluado. La salida tampoco usa `summarizeReceipt` (`packages/gate/src/receipt.ts:702`), que sí usa una evaluación nueva en `packages/engine/src/gate.ts:1506`.
- Hipótesis pendientes: ninguna sobre la causa. El precedente `FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109` (`tickets/2026/FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109/ticket.md:72`) resolvió el mismo patrón para `qa-mechanical` reutilizando con `reusedFrom`; aquí no hace falta un recibo nuevo porque el estado y el evaluador son los mismos: se devuelve el existente (append-only intacto).
- Consumidores afectados:
  - `packages/server/src/gates.ts:498-507`: si no se anexó recibo devuelve `ok: false` y `receipt: null`; con la reutilización tiene que proyectar el recibo devuelto (`ok: true`).
  - `packages/cli/src/delegation.ts:353-364` y `packages/cli/src/ceremony.ts:119-125`: ya releen el recibo vigente tras `runGate`, así que siguen funcionando; con un recibo previo aprobado la ceremonia (`siempre = true`) deja de ver un 3 espurio.
  - `packages/mcp/src/tools.ts:2537` y `packages/cli/src/main.ts:1676`: devuelven el `RunnerResult` tal cual; cambia el código de salida y aparece stdout.
  - `packages/engine/src/autonomous-run.ts:600` solo corre `qa-mechanical`: no le afecta.
- Archivos y flujo investigados: `packages/engine/src/gate.ts:528-674` (entrada de `runGate`, cálculo de estado y huella, rechazo), `packages/engine/src/gate.ts:1495-1523` (anexo del recibo y código de salida), `packages/gate/src/receipt.ts:445-460` (`hashState`, `hashEvaluatorConfig`), `packages/engine/src/result.ts:8-12` (`RunnerResult`), los consumidores de arriba y las pruebas `tests/compuerta-repetida.test.ts:66-162`, `tests/statehash-archivos-citados.test.ts:211-222`, `tests/receipt-identity.test.ts:120-154`.
- Riesgos y compatibilidad:
  - Dos pruebas existentes afirman el código 3 para una repetición cuyo recibo previo aprueba: `tests/compuerta-repetida.test.ts:83` y `tests/compuerta-repetida.test.ts:159`. El pedido cambia a propósito ese comportamiento; el plan lo declara y cita ambas aserciones. Las demás aserciones (no llama al modelo, cita el recibo, menciona `--force-reason`, no escribe recibo; `tests/statehash-archivos-citados.test.ts:215` lee «ya se evaluó sobre este mismo estado» en stderr) se conservan dejando el aviso en stderr.
  - Un recibo anterior sin `evaluatorKey` no cuenta como repetición (`tests/compuerta-repetida.test.ts:187`): se mantiene.
  - El spec nombra `--force`; el CLI ya tiene `--force-reason` (`packages/cli/src/main.ts:402`, `packages/cli/src/command-table.ts:68`), que exige motivo y lo anota. Se conserva `--force-reason` como el «--force» del requisito (decisión del agente registrada).
- Impactos de sync, migración, Docker o despliegue: ninguno; cambia la salida del motor del harness, sin datos persistidos nuevos ni formato de recibo nuevo.

## Plan

- Gate de plan y aprobación: pendiente; lo decide la política por defecto del PO (`valmen approve-by-authorization` si la compuerta da APPROVE) o el revisor (`valmen review-agent --record` si da REVIEW), no el subagente que planifica.
- Modo de trabajo: harness completo (feature corrida-liviana, sprint S1); toca el motor del gate y su consumidor en el servidor.
- Alcance: `packages/engine/src/gate.ts` (rama de repetición de `runGate` y su tipo de retorno), `packages/server/src/gates.ts` (`runTicketGate`) y una prueba nueva, `tests/gate-mismo-estado.test.ts`. Exclusiones: `code-review` (su control propio en `packages/engine/src/code-review.ts:562`), `qa-mechanical` (reutilización por árbol de `FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109`), el formato del recibo, `packages/cli/src/delegation.ts` y `packages/cli/src/ceremony.ts` (ya releen el recibo vigente) y la bandera `--force-reason`, que no cambia.
- Decisiones del agente: D-001 (se conserva `--force-reason «motivo»` como el `--force` del requisito) y D-002 (se devuelve el recibo existente, sin anexar uno nuevo), registradas con `valmen agent-decision`; se ratifican antes de cerrar.
- Prueba existente que cambia a propósito: `tests/compuerta-repetida.test.ts:83` y `tests/compuerta-repetida.test.ts:159` esperan código 3 en una repetición cuyo recibo anterior es `approve` (el evaluador simulado responde 0.95). Con R-CTX-004 la repetición sale con el veredicto del recibo devuelto, así que esas dos aserciones pasan a esperar 0. Es el comportamiento que el pedido cambia a propósito; el resto de las aserciones de ese archivo (una sola llamada al modelo, cita del recibo y de `--force-reason` en stderr, un solo recibo) se conserva sin editar (C12).
- Pasos ordenados:
  1. Prueba primero: crear `tests/gate-mismo-estado.test.ts` con el evaluador simulado que cuenta llamadas (como `tests/compuerta-repetida.test.ts:43-64`), uno que responde para dar `review` y otro para `approve`, sobre un ticket de fixture (`writeFixtureTicket`). Un `it` por criterio con el nombre que filtra su anotación («C1:» … «C11:»). C1–C6 y C10 llaman `runGate` de `plan` y `analysis` dos veces; C7–C8 la segunda con `forceReason`; C9 cambia el ticket entre corridas; C11 llama `runTicketGate` del servidor dos veces con `jev` inyectado. Correr `npx vitest run tests/gate-mismo-estado.test.ts` y ver en rojo C3, C5 y C11; C1, C2, C4, C6, C7, C8, C9 y C10 describen lo que ya se cumple (el rechazo actual ya evita la llamada y sale con 3) y pasan desde el principio (C1–C11).
  2. Tipo de retorno: en `packages/engine/src/gate.ts`, `GateRunResult extends RunnerResult` con `readonly reusedReceiptId?: string`; `runGate` lo declara como su retorno. `RunnerResult` (`packages/engine/src/result.ts:8`) no cambia (C11).
  3. Reutilización en `runGate`: en la rama `esRepeticion && motivoDeForzado === ""` (`packages/engine/src/gate.ts:663-674`) se devuelve `{ stdout, stderr, exitCode, reusedReceiptId: previo.id }`: stdout con `Gate <id> — <ticket>`, la línea `Recibo reutilizado: <previo.id> (<outcome>) — mismo estado y mismo evaluador; no se llamó al modelo.` y `summarizeReceipt(previo)` (`packages/gate/src/receipt.ts:702`); stderr con el aviso actual («ya se evaluó sobre este mismo estado … --force-reason»); `exitCode` 0 si `previo.outcome === "approve"` y `EXIT_INVARIANT` si no, como `packages/engine/src/gate.ts:1521`. No se anexa recibo. La rama forzada (`:675-678`) no cambia (C1, C2, C3, C4, C5, C6, C7, C8, C10).
  4. Servidor: en `runTicketGate` (`packages/server/src/gates.ts:498`), si no se anexó recibo y `result.reusedReceiptId` es el `id` del recibo vigente del gate, se responde `ok: true` con `projectReceipt` de ese recibo y el `report` de stdout, como la rama de recibo nuevo de `:509-518` (C11).
  5. Regresión: `npx vitest run tests/compuerta-repetida.test.ts` en verde con solo el cambio declarado arriba; `npx vitest run tests/statehash-archivos-citados.test.ts`, `npx vitest run tests/receipt-identity.test.ts`, `npx vitest run tests/gate-view.test.ts`, `npx vitest run tests/delegation-fase.test.ts` y `npx vitest run tests/delegation.test.ts` en verde sin editarlas. Si otra prueba existente se pone en rojo se detiene y se reporta en el ticket (C12, C13).
  6. Compilación: `npx tsc --build tsconfig.build.json` sin errores (C14).
  7. Entrega: `## Pruebas` con los comandos de los pasos 1, 5 y 6 desde la raíz del worktree, y la validación manual C15 para el responsable: sobre un ticket en `planned` con recibo `plan`, `valmen gate plan --id <ID> --evaluator cascade` dos veces seguidas; la segunda imprime `Recibo reutilizado:` sin coste ni latencia del modelo (C15).
- Pseudocódigo del paso 3:
  ```text
  si esRepeticion y motivo vacío:
    stdout = cabecera + "Recibo reutilizado: " + previo.id + " (" + previo.outcome + ") …" + summarizeReceipt(previo)
    stderr = aviso actual (cita previo.id y --force-reason)
    return { stdout, stderr, exitCode: previo.outcome == "approve" ? 0 : 3, reusedReceiptId: previo.id }
  ```
- Impactos declarados: ninguno de sincronización, migración ni contenedores; el ticket no los declara y el cambio no toca datos, esquemas ni el formato del recibo.
- Tamaño previsto: unas 260 líneas (40 de producción, 220 de pruebas), 15 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket con `git revert`; vuelve el rechazo con código 3 y no hay recibos ni datos que migrar, porque la reutilización no escribe nada.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] C1 (R-CTX-004): Con un recibo `plan` en `review` y el ticket sin cambios, volver a correr la compuerta `plan` no llama al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C1:" -->
- [ ] C2 (R-CTX-004): Con un recibo `plan` en `review` y el ticket sin cambios, la segunda corrida de `plan` sale con código 3.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C2:" -->
- [ ] C3 (R-CTX-004): La segunda corrida de `plan` sobre el mismo estado imprime en stdout el identificador del recibo anterior.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C3:" -->
- [ ] C4 (R-CTX-004): La segunda corrida de `plan` sobre el mismo estado no anexa un recibo nuevo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C4:" -->
- [ ] C5 (R-CTX-004): Con un recibo `analysis` en `approve` y el ticket sin cambios, la segunda corrida de `analysis` sale con código 0.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C5:" -->
- [ ] C6 (R-CTX-004): Con un recibo `analysis` en `approve` y el ticket sin cambios, la segunda corrida de `analysis` no llama al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C6:" -->
- [ ] C7 (R-CTX-004): Con `forceReason` no vacío, la segunda corrida sobre el mismo estado llama al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C7:" -->
- [ ] C8 (R-CTX-004): El recibo de una corrida forzada guarda en `forced` el motivo y el recibo que se pudo reutilizar.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C8:" -->
- [ ] C9 (R-CTX-004): Tras cambiar el texto del ticket, la compuerta `plan` vuelve a llamar al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C9:" -->
- [ ] C10 (R-CTX-004): Con otra configuración del evaluador sobre el mismo estado, la compuerta `plan` vuelve a llamar al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C10:" -->
- [ ] C11 (R-CTX-004): `runTicketGate` del servidor, en la segunda corrida sobre el mismo estado, responde `ok: true` con el recibo anterior.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C11:" -->
- [ ] C12 (R-CTX-004): La suite de la compuerta repetida pasa con solo las dos aserciones de código de salida declaradas en el plan.
      <!-- test: npx vitest run tests/compuerta-repetida.test.ts -->
- [ ] C13 (R-CTX-004): Las pruebas del estado con archivos citados siguen en verde sin editarlas.
      <!-- test: npx vitest run tests/statehash-archivos-citados.test.ts -->
- [ ] C14 (R-CTX-004): El monorepo compila sin errores.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [ ] C15 (R-CTX-004): Correr `valmen gate plan --evaluator cascade` dos veces seguidas sobre un ticket sin cambios imprime `Recibo reutilizado:` en la segunda.
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Pendiente de ejecución.

## QA

```json
[]
```

## Evidencia

```json
[]
```

## Retests

```json
[]
```

## Cierre

```json
[]
```

## Consumo de IA

```json
[]
```

## Release

Sin publicar todavía.

## Eventos

```json
[
  {
    "kind": "ticket-event",
    "id": "EVENT-001",
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:11.979Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T02:41:07.499Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué bandera salta la reutilización que el spec llama --force?\",\"eleccion\":\"Se conserva --force-reason «motivo», que ya existe y anota el motivo en el recibo\",\"alternativas\":[\"agregar --force sin motivo\",\"agregar --force como alias de --force-reason\"],\"criterio\":\"Conservador y reversible: no agrega superficie de CLI y el requisito pide que el forzado quede anotado, lo que exige motivo\",\"fuente\":\"packages/cli/src/main.ts:402\",\"reversion\":\"Agregar --force como alias en packages/cli/src/command-table.ts:68 si el PO lo pide\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T02:41:07.874Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿La repetición escribe un recibo nuevo o devuelve el existente?\",\"eleccion\":\"Devuelve el recibo existente, sin anexar nada\",\"alternativas\":[\"anexar un recibo con reusedFrom como en qa-mechanical\"],\"criterio\":\"El spec dice que el motor devuelve ese recibo; mismo estado y mismo evaluador no aportan evidencia nueva y el registro append-only no crece\",\"fuente\":\".valmen/features/corrida-liviana/spec/p4-contexto/spec.md:41\",\"reversion\":\"Revertir el commit del ticket: vuelve el rechazo con código 3\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T02:41:08.246Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T02:43:29.053Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  }
]
```
