---
schema_version: 2
id: IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113
title: Analysis y plan no vuelven a llamar al modelo sobre el mismo estado
type: IMPROVEMENT
module: GATE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-13
updated: 2026-11-14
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

- Gate de plan y aprobación: pendiente; lo decide la política por defecto del PO (`valmen approve-by-authorization` si la compuerta da APPROVE) o el revisor (`valmen review-agent --record` si da REVIEW), no el subagente que planifica. Corrida 1 (recibo `GR-20261113-IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113-plan-1`) en REVIEW y rechazada por el revisor por criterio_08 y compatibilidad_hacia_atras; este plan responde a las dos.
- Modo de trabajo: harness completo (feature corrida-liviana, sprint S1); toca el motor del gate y dos consumidores (servidor y MCP).
- Alcance: `packages/engine/src/gate.ts` (rama de repetición de `runGate` y su tipo de retorno), `packages/server/src/gates.ts` (`runTicketGate`), `packages/mcp/src/tools.ts` (caso `evaluar_compuerta`) y una prueba nueva, `tests/gate-mismo-estado.test.ts`. Exclusiones: `code-review` (su control propio en `packages/engine/src/code-review.ts:562`), `qa-mechanical` (reutilización por árbol de `FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109`), el formato del recibo, la rama forzada, `packages/cli/src/delegation.ts`, `packages/cli/src/ceremony.ts`, `packages/server/web/index.html` y la bandera `--force-reason`, que no cambian.
- Decisiones del agente: D-001 (se conserva `--force-reason «motivo»` como el `--force` del requisito) y D-002 (se devuelve el recibo existente, sin anexar uno nuevo), registradas con `valmen agent-decision`; se ratifican antes de cerrar.
- La rama forzada ya cumple «`--force` lo salta y queda anotado», y no cambia: con motivo no vacío `packages/engine/src/gate.ts:675-678` arma `forzado = { reason, receiptId: previo.id }`, `packages/engine/src/gate.ts:1164-1169` lo pasa a `forzadoFinal`, `packages/engine/src/gate.ts:1278` lo escribe en el campo `forced` del recibo nuevo (tipo en `packages/gate/src/receipt.ts:280`) y `packages/engine/src/gate.ts:1473-1477` imprime «Repetición forzada del recibo …». Lo prueba hoy `tests/compuerta-repetida.test.ts:122-146` (`recibos[1]?.forced` igual a `{ reason, receiptId: primero.id }`); C7 y C8 lo vuelven a afirmar sobre la compuerta `plan` en `review` y pasan desde el principio.
- Compatibilidad hacia atrás: qué hace cada consumidor del código 3 y del aviso de repetición tras el cambio (la repetición sale con el veredicto del recibo devuelto, su resumen en stdout, el mismo aviso en stderr y `reusedReceiptId`):
  - CLI `valmen gate` (`packages/cli/src/main.ts:1676`): imprime stdout y stderr del motor y sale con su código. Antes, 3 y solo el aviso; después, el resumen del recibo, el aviso y 0 si el recibo aprueba o 3 si es `review`/`block`. Sin cambio de código.
  - `delegation advance` (`packages/cli/src/delegation.ts:353-364`): no mira el código de `runGate`; relee el recibo vigente con `veredictoDeCompuerta` y decide por él. Igual que antes: con un `review` repetido sigue saliendo REVIEW con 3 (`packages/cli/src/delegation.ts:385-387`). Sin cambio.
  - Ceremonia de aprobación (`packages/cli/src/ceremony.ts:119-125`): relee el recibo vigente tras `runGate`; tampoco mira el código. Con `siempre = true` sobre un recibo aprobado antes recibía un 3 que ignoraba; ahora recibe 0. Sin cambio.
  - MCP `evaluar_compuerta` (`packages/mcp/src/tools.ts:3736-3747`): pasa el resultado por `delMotor` (`packages/mcp/src/tools.ts:2332`), que trata **cualquier stderr como error**. Antes la repetición salía como error de la herramienta; si solo cambiara el motor seguiría así, porque el aviso queda en stderr. Se ajusta en el paso 5: con `reusedReceiptId` devuelve stdout más el aviso como informe y `recibo_id` del recibo reutilizado.
  - MCP de la delegación (`packages/mcp/src/tools.ts:3521` y `:3558`): pasan por `advanceDelegated`, que relee el recibo (como el CLI de delegación). Sin cambio.
  - Servidor `runTicketGate` (`packages/server/src/gates.ts:498-507`) y su ruta `POST /api/tickets/<id>/gates/<gate>/run` (`packages/server/src/server.ts:1643-1654`): antes `ok: false`, `receipt: null` y el aviso en `error`; después `ok: true` con el recibo reutilizado (paso 4). La pantalla (`packages/server/web/index.html:8033-8037`) solo pinta `r.error` cuando `!r.ok`; con `ok: true` recarga y muestra el recibo vigente, que es el mismo. Sin cambio en la pantalla.
  - `packages/engine/src/autonomous-run.ts:600` y `:641`: solo corren `qa-mechanical` y `code-review`, fuera de esta rama. Sin cambio.
  - Skills, reglas y scripts: `grep -rn "ya se evaluó\|force-reason" .valmen/skills .valmen/rules .claude/skills scripts` no devuelve nada; solo citan `--force-reason` registros históricos de features (`.valmen/features/autonomia-confiable/verify.md:66`), que no se ejecutan. Sin cambio.
- Pruebas existentes que cambian a propósito: `tests/compuerta-repetida.test.ts:83` (`expect(segunda.exitCode).toBe(3)` en «se rechaza sin llamar al modelo…») y `tests/compuerta-repetida.test.ts:159` (`expect(vacio.exitCode).toBe(3)` en «un motivo vacío o de solo espacios no fuerza»). En los dos casos el recibo anterior es `approve` (el evaluador simulado responde 0.95), y R-CTX-004 pide devolver ese recibo: la repetición sale con su veredicto, así que esperarán 0. Motivo: un 3 decía que la compuerta no aprobó cuando el recibo vigente sí aprueba. Solo cambian esas dos expectativas; las demás de ese archivo (una sola llamada al modelo, cita del recibo y de `--force-reason` en stderr, un solo recibo, la rama forzada de `:122-146`) se conservan sin editar, y `tests/statehash-archivos-citados.test.ts:211-222` sigue igual porque el aviso no sale de stderr (C13, C14).
- Pasos ordenados:
  1. Prueba primero: crear `tests/gate-mismo-estado.test.ts` con el evaluador simulado que cuenta llamadas (como `tests/compuerta-repetida.test.ts:43-64`), uno que da `review` y otro que da `approve`, sobre un ticket de fixture (`writeFixtureTicket`). Un `it` por criterio con el nombre que filtra su anotación («C1:» … «C12:»). C1–C6 y C10 llaman `runGate` de `plan` y `analysis` dos veces; C7 y C8, la segunda con `forceReason`; C9 cambia el ticket entre corridas; C11 llama `runTicketGate` del servidor dos veces con `jev` inyectado; C12 llama dos veces la herramienta `evaluar_compuerta` por el despacho de `packages/mcp/src/tools.ts` con `jev` en el contexto. Correr `npx vitest run tests/gate-mismo-estado.test.ts` y ver en rojo C3, C5, C11 y C12; C1, C2, C4, C6, C7, C8, C9 y C10 describen lo que ya se cumple (el rechazo actual ya evita la llamada y sale con 3; la rama forzada ya anota `forced`) y pasan desde el principio (C1–C12).
  2. Tipo de retorno: en `packages/engine/src/gate.ts`, `GateRunResult extends RunnerResult` con `readonly reusedReceiptId?: string`; `runGate` lo declara como su retorno. `RunnerResult` (`packages/engine/src/result.ts:8`) no cambia (C11, C12).
  3. Reutilización en `runGate`: en la rama `esRepeticion && motivoDeForzado === ""` (`packages/engine/src/gate.ts:663-674`) se devuelve `{ stdout, stderr, exitCode, reusedReceiptId: previo.id }`: stdout con `Gate <id> — <ticket>`, la línea `Recibo reutilizado: <previo.id> (<outcome>) — mismo estado y mismo evaluador; no se llamó al modelo.` y `summarizeReceipt(previo)` (`packages/gate/src/receipt.ts:702`); stderr con el aviso actual («ya se evaluó sobre este mismo estado … --force-reason»); `exitCode` 0 si `previo.outcome === "approve"` y `EXIT_INVARIANT` si no, como `packages/engine/src/gate.ts:1521`. No se anexa recibo. La rama forzada (`:675-678`) no cambia (C1, C2, C3, C4, C5, C6, C9, C10).
  4. Servidor: en `runTicketGate` (`packages/server/src/gates.ts:498`), si no se anexó recibo y `result.reusedReceiptId` es el `id` del recibo vigente del gate, se responde `ok: true` con `projectReceipt` de ese recibo y el `report` de stdout, como la rama de recibo nuevo de `:509-518` (C11).
  5. MCP: en el caso `evaluar_compuerta` (`packages/mcp/src/tools.ts:3736-3747`), si `resultado.reusedReceiptId` está definido, el informe es stdout más el aviso de stderr (no pasa por `delMotor`, que lo tomaría por error), y el dato estructurado lleva `recibo_id` del recibo reutilizado en vez del último del registro (C12).
  6. Regresión: `npx vitest run tests/compuerta-repetida.test.ts` en verde con solo las dos expectativas declaradas arriba; `npx vitest run tests/statehash-archivos-citados.test.ts`, `npx vitest run tests/receipt-identity.test.ts`, `npx vitest run tests/gate-view.test.ts`, `npx vitest run tests/mcp-server.test.ts`, `npx vitest run tests/delegation-fase.test.ts` y `npx vitest run tests/delegation.test.ts` en verde sin editarlas. Si otra prueba existente se pone en rojo se detiene y se reporta en el ticket (C13, C14).
  7. Compilación: `npx tsc --build tsconfig.build.json` sin errores (C15).
  8. Entrega: `## Pruebas` con los comandos de los pasos 1, 6 y 7 desde la raíz del worktree, y la validación manual C16 para el responsable: sobre un ticket en `planned` con recibo `plan`, `valmen gate plan --id <ID> --evaluator cascade` dos veces seguidas; la segunda imprime `Recibo reutilizado:` sin coste ni latencia del modelo (C16).
- Pseudocódigo del paso 3:
  ```text
  si esRepeticion y motivo vacío:
    stdout = cabecera + "Recibo reutilizado: " + previo.id + " (" + previo.outcome + ") …" + summarizeReceipt(previo)
    stderr = aviso actual (cita previo.id y --force-reason)
    return { stdout, stderr, exitCode: previo.outcome == "approve" ? 0 : 3, reusedReceiptId: previo.id }
  ```
- Impactos declarados: ninguno de sincronización, migración ni contenedores; el ticket no los declara y el cambio no toca datos, esquemas ni el formato del recibo.
- Tamaño previsto: unas 300 líneas (55 de producción, 245 de pruebas), 16 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket con `git revert`; vuelve el rechazo con código 3 y no hay recibos ni datos que migrar, porque la reutilización no escribe nada.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-CTX-004): Con un recibo `plan` en `review`, sin cambios en el ticket, volver a correr la compuerta `plan` no llama al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C1:" -->
- [x] C2 (R-CTX-004): Con un recibo `plan` en `review`, sin cambios en el ticket, la segunda corrida de `plan` sale con código 3.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C2:" -->
- [x] C3 (R-CTX-004): La segunda corrida de `plan` sobre el mismo estado imprime en stdout el identificador del recibo anterior.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C3:" -->
- [x] C4 (R-CTX-004): La segunda corrida de `plan` sobre el mismo estado no anexa un recibo nuevo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C4:" -->
- [x] C5 (R-CTX-004): Con un recibo `analysis` en `approve`, sin cambios en el ticket, la segunda corrida de `analysis` sale con código 0.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C5:" -->
- [x] C6 (R-CTX-004): Con un recibo `analysis` en `approve`, sin cambios en el ticket, la segunda corrida de `analysis` no llama al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C6:" -->
- [x] C7 (R-CTX-004): Con `forceReason` no vacío, la segunda corrida de `plan` sobre el mismo estado llama al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C7:" -->
- [x] C8 (R-CTX-004): El recibo de una corrida forzada guarda en `forced` el motivo junto al identificador del recibo que se pudo reutilizar.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C8:" -->
- [x] C9 (R-CTX-004): Tras cambiar el texto del ticket, la compuerta `plan` vuelve a llamar al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C9:" -->
- [x] C10 (R-CTX-004): Con otra configuración del evaluador sobre el mismo estado, la compuerta `plan` vuelve a llamar al modelo.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C10:" -->
- [x] C11 (R-CTX-004): `runTicketGate` del servidor, en la segunda corrida sobre el mismo estado, responde `ok: true` con el recibo anterior.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C11:" -->
- [x] C12 (R-CTX-004): La herramienta MCP `evaluar_compuerta`, en la segunda corrida sobre el mismo estado, devuelve sin error el `recibo_id` del recibo anterior.
      <!-- test: npx vitest run tests/gate-mismo-estado.test.ts -t "C12:" -->
- [x] C13 (R-CTX-004): La suite de la compuerta repetida pasa con solo las dos expectativas de código de salida declaradas en el plan.
      <!-- test: npx vitest run tests/compuerta-repetida.test.ts -->
- [x] C14 (R-CTX-004): Las pruebas del estado con archivos citados siguen en verde sin editarlas.
      <!-- test: npx vitest run tests/statehash-archivos-citados.test.ts -->
- [x] C15 (R-CTX-004): El monorepo compila sin errores.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C16 (R-CTX-004): Correr `valmen gate plan --evaluator cascade` dos veces seguidas sobre un ticket sin cambios imprime `Recibo reutilizado:` en la segunda.
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/gate.ts`: `GateRunResult` (con `reusedReceiptId`) y la rama de repetición de `runGate` devuelve el recibo vigente (cabecera, línea `Recibo reutilizado:`, `summarizeReceipt`), el aviso en stderr y código 0 si aprobó o 3 si no; no anexa recibo. La rama forzada no cambia.
- `packages/server/src/gates.ts`: `runTicketGate` responde `ok: true` con el recibo reutilizado.
- `packages/mcp/src/tools.ts`: `evaluar_compuerta` no trata el aviso como error con `reusedReceiptId` y devuelve su `recibo_id`.
- `tests/compuerta-repetida.test.ts:83` y `:159`: de 3 a 0, las dos expectativas declaradas en el plan (recibo previo `approve`).
- Desvío del plan, a consultar: en `tests/gate-mismo-estado.test.ts` los casos con recibo en `review` (C1–C4, C7–C12) corren sobre la compuerta `analysis`, no `plan`. Con el evaluador simulado la compuerta `plan` no produce `review` en un fixture: el código decide los criterios, los pasos y los archivos (0,99 con un plan completo, 0,00 con uno vago) y las proposiciones semánticas son contexto. `analysis` con 0,5 sí da `review`. El camino de `runGate` es el mismo para ambas compuertas (no depende del id); la validación manual C16 cubre `plan`.

## Pruebas

Directorio: raíz del worktree. Sin requisitos de ambiente (evaluador simulado).

- `npx vitest run tests/gate-mismo-estado.test.ts` — 12 pruebas en verde (C1–C12). Antes del cambio fallaban C3, C5, C11 y C12.
- `npx vitest run tests/compuerta-repetida.test.ts` — 7 en verde.
- `npx vitest run tests/statehash-archivos-citados.test.ts`, `tests/receipt-identity.test.ts`, `tests/gate-view.test.ts`, `tests/mcp-server.test.ts`, `tests/delegation-fase.test.ts`, `tests/delegation.test.ts` — en verde sin editarlas.
- `npx tsc --build tsconfig.build.json` — sin errores.
- Manual (C16): sobre un ticket en `planned` con recibo `plan`, `valmen gate plan --id <ID> --evaluator cascade` dos veces seguidas; la segunda imprime `Recibo reutilizado:` sin coste del modelo.

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra — Pruébalos tú. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/gate-mismo-estado.test.ts 12/12 y regresión; C16 manual ejercido con cascade (dos corridas, recibo reutilizado); suite completa del sprint S1; E2E de la feature 10/10

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-14",
    "build_reference": "commit:e2e98ef708e0c64b9b86151a4162eb2ec31b2c48",
    "environment": "checkout principal, Node 24, main en e2e98ef7; C16 en copia aislada",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-14",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Si ya hiciste las pruebas y pasaron ratifica y cierra — Pruébalos tú"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-13",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.",
    "reference": "commit:a8c2f5a4c26bdc34888b622c4af24a364a285baa",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-13",
    "kind": "x-e2e",
    "description": ".valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish",
    "reference": "commit:1c791c3a631df5a107967a93e38128c1d7aa7113",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-14",
    "kind": "x-manual",
    "description": "C16 ejercido por el agente a pedido del PO: en una copia aislada del ticket en planned (commit ba4c15a5, recibo plan-2), valmen gate plan --evaluator cascade dos veces seguidas; las dos imprimen «Recibo reutilizado: …plan-2 (approve) — mismo estado y mismo evaluador; no se llamó al modelo», salida 0 y el archivo de recibos sigue en 4 líneas.",
    "reference": "commit:e2e98ef708e0c64b9b86151a4162eb2ec31b2c48",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-14",
    "kind": "automated-test",
    "description": "tests/gate-mismo-estado.test.ts 12/12 y regresión; C16 manual ejercido con cascade (dos corridas, recibo reutilizado); suite completa del sprint S1; E2E de la feature 10/10",
    "reference": "worktree:sha256:81bc979ae3793492625b9180660b2cdce92d0540d6a9a7e8f16fe15ddfcab420",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/gate.ts",
      "packages/server/src/gates.ts",
      "packages/mcp/src/tools.ts"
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
    "date": "2026-11-14",
    "technical_summary": "La repetición de analysis o plan sobre el mismo estado y evaluador devuelve el recibo vigente con reusedReceiptId, sin llamar al modelo ni anexar recibo; CLI, MCP y servidor lo muestran; --force-reason vuelve a correr.",
    "functional_summary": "Volver a pasar una compuerta sin haber cambiado el ticket no gasta otra llamada al modelo.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: cambio del harness, sin despliegue."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-14",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a50f6223df9ba894b",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a50f6223df9ba894b, leído de su transcripción. claude-opus-5-5: entrada 106, escritura de caché 119847, lectura de caché 5919441, salida 32617. El total incluye la caché leída.",
    "input_tokens": 119953,
    "output_tokens": 32617,
    "total_tokens": 6072011,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a50f6223df9ba894b",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-14",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-af6bfc3b65fd683b4",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-af6bfc3b65fd683b4, leído de su transcripción. claude-sonnet-5-5: entrada 68, escritura de caché 101393, lectura de caché 3745361, salida 19685. El total incluye la caché leída.",
    "input_tokens": 101461,
    "output_tokens": 19685,
    "total_tokens": 3866507,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-af6bfc3b65fd683b4",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T02:46:07.572Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C10, la cobertura de criterios y la correspondencia con el diagnóstico están respaldadas. C8 no lo está, porque el plan no muestra que la rama forzada ya guarde el recibo reutilizable. La compatibilidad hacia atrás tampoco lo está: el plan cambia a propósito el código de salida, el stdout y la respuesta del servidor, y reescribe dos aserciones existentes. Con dos proposiciones sin respaldo, la decisión es reject.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T02:51:40.819Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:0a2fb9e90e3406ca95d326b2f9d2ff8af0d9eb40db4ef6e1d1099b0a146f6bc3\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113-plan-2\",\"receiptStateHash\":\"sha256:2571606314469b72c062a10307204aaafbd6779ba00dac29836eaa93232323a7\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T02:51:41.249Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:0a2fb9e90e3406ca95d326b2f9d2ff8af0d9eb40db4ef6e1d1099b0a146f6bc3."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T02:51:41.249Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T02:51:58.256Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T02:57:01.367Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T02:57:33.868Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T02:58:22.955Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":230,\"borradas\":9,\"total\":239,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/gate.ts\",\"packages/mcp/src/tools.ts\",\"packages/server/src/gates.ts\",\"tests/compuerta-repetida.test.ts\",\"tests/gate-mismo-estado.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T04:02:07.222Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:58.897Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:24.984Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:25.746Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:26.240Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:26.463Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:26.672Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:26.911Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:27.225Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:27.409Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:27.594Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:27.781Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-14",
    "at": "2026-11-14T05:12:27.970Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
