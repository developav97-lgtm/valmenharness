---
schema_version: 2
id: FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210
title: valmen delegation close cierra en lote los tickets de una feature
type: FEATURE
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

# FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210

## Solicitud original

Parte del sprint: El PO cierra con un comando los tickets de una feature que esperan su decisión, sin tocar lo que es de una persona.
- R-LOT-001: `valmen delegation close` DEBE cerrar en un solo comando los tickets de una feature que esperan al PO
- R-LOT-002: El lote NO DEBE cerrar lo que es de una persona ni detenerse por un ticket
Depende de: IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen delegation close` DEBE cerrar en un solo comando los tickets de una feature que esperan al PO El lote NO DEBE cerrar lo que es de una persona ni detenerse por un ticket
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen delegation close --feature <slug> --po-confirmation "<frase>"` (CLI y, por reutilizar `closeDelegated`, la herramienta MCP que ya lo envuelve sin cambios): cierra en un comando los tickets de la feature que esperan al PO.
- Usuario o rol afectado: el PO, que hoy cierra ticket por ticket con cinco banderas obligatorias cada vez.
- Comportamiento actual: `delegation close` exige `--id` (`packages/cli/src/delegation.ts:959-961`) y cierra un ticket; sin `--environment`, `--tests`, `--technical-summary`, `--functional-summary` y `--release-impact` falla (`delegation.ts:487-499`).
- Comportamiento esperado: con `--feature`, recorre en orden de dependencias los tickets de la delegación vigente en `awaiting_user_tests` o `qa_approved`, aplica la cadena de cierre existente con resúmenes tomados de `## Implementación` y `## Pruebas`, omite con motivo lo que es de una persona o falla, sigue con los demás, lista cerrados y omitidos y sale con código distinto de cero si hubo omitidos.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no existe modo en lote. El despacho de `close` exige `--id` (`packages/cli/src/delegation.ts:959-961`) y llama `closeDelegated` (`delegation.ts:464-652`), que cierra un ticket y delega la cadena en `cerrarConQaDelPo` (`packages/cli/src/ceremony.ts:339-472`: resultado del PO, `in_qa`, evidencia, QA, retest, `qa_approved`, consumo, `closed`; retoma por estado). El orden de dependencias ya lo da `delegatedTickets` (`packages/engine/src/delegation.ts:289-297`, `ordenDelGrafo` si la delegación es de feature). No hace falta cadena nueva: el lote es un bucle sobre `closeDelegated`.
- Trampas comprobadas en el código que el lote debe resolver: (1) `closeDelegated` ante un gate humano duro llama `parada`, que anota un evento `stop` en la delegación (`delegation.ts:131-142,473-474`) y su comentario (`delegation.ts:654-659`) dice que un `stop` vence la autorización de QA de la corrida; por eso el lote debe filtrar con `hardGateStop` (`engine/src/delegation.ts:404`, cubre SECURITY, riesgo crítico e impactos de sync/migración/docker) ANTES de llamarlo, y omitir sin anotar `stop`. (2) La ratificación pendiente y la espera por dependencia devuelven `ok(...)` con el ticket aún sin cerrar (`delegation.ts:632-635,660-747`): el lote no puede fiarse del código de salida y debe releer el estado del ticket tras cada llamada y contar como omitido el que no quedó `closed`. (3) Un error de una cadena devuelve `parada` (exit != 0) y registra `stop`; el lote lo captura como omitido y sigue; si esos `stop` vencen la autorización de la corrida es un efecto a documentar y a medir en el plan (hipótesis). (4) Los resúmenes (`--technical-summary`, `--functional-summary`, `--release-impact`, `--tests`, `--environment`, `--files`) se derivan de `## Implementación` y `## Pruebas` del ticket; con una sección vacía o «Pendiente» el ticket se omite con ese motivo en vez de inventar texto. Los `--files` salen de la evidencia/puntos o, si no hay, del texto de Implementación; si no se pueden derivar, omitir con motivo.
- Hipótesis pendientes: qué formato de `## Implementación` y `## Pruebas` dejan los subagentes (hay que leerlos en tickets cerrados recientes para fijar la extracción: primera línea no vacía o párrafo); si basta `--po-confirmation` sin `--environment` (se propone valor por defecto «local» salvo `--environment`); si los `stop` de omitidos vencen la autorización (se evita filtrando antes). Se resuelven en el plan leyendo `tests/delegation.test.ts:380-560`.
- Consumidores afectados: CLI (`delegation close` sin `--feature` debe quedar idéntico), la herramienta MCP `closeDelegated` en `packages/mcp/src/tools.ts:3598` (sin cambio de contrato), y la tabla de banderas de `packages/cli/src/command-table.ts` (agregar `--feature` a `delegation close` si la tabla valida banderas), ayuda del comando.
- Archivos y flujo investigados: `packages/cli/src/delegation.ts` (despacho 953-996, closeDelegated 464-652, esperas 660-747), `packages/cli/src/ceremony.ts` (cerrarConQaDelPo 339-472), `packages/engine/src/delegation.ts` (delegatedTickets, hardGateStop, delegationProgress), spec `.valmen/features/rendimiento-del-cierre/spec/cierre/spec.md`, pruebas existentes en `tests/delegation.test.ts` (describe «cierre delegado», línea 380).
- Riesgos y compatibilidad: compatibilidad total del cierre por `--id` (prueba de regresión por cada camino que se toca: `--id` con in_progress, awaiting_user_tests y qa_approved). Riesgo de cerrar lo que es de una persona: se mitiga con el filtro duro previo y con exigir `--po-confirmation`, que el lote copia literal en cada ciclo de QA. La dependencia del ticket IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210 es de rendimiento, no de contrato. Sin tabla de resumen del lote ni cambios de esquema de recibos.
- Impactos de sync, migración, Docker o despliegue: ninguno

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261210-004 del 2026-12-10 («Sí, reabre y sigue (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. `packages/cli/src/command-table.ts`: agregar `--feature` a `delegation.close.conValor` y `"--feature"` sin tocar el resto de banderas (C1, C6).
  2. `packages/cli/src/delegation.ts`: nueva función exportada `closeFeatureBatch(paths, delegation, poConfirmation, deps)`. Toma `delegatedTickets(paths, delegation)` (ya en orden de dependencias), lee cada ticket y descarta los que no estén en `awaiting_user_tests` o `qa_approved` (no se listan). Para cada uno: si `hardGateStop(texto)` no es null, lo omite con ese motivo SIN llamar `closeDelegated` (no anota `stop`); deriva los argumentos con `resumenesDelTicket` (paso 3) y, si falta alguno, lo omite con motivo; si no, llama `closeDelegated` y relee el estado: `closed` lo cuenta cerrado; cualquier otro estado o salida con exitCode distinto de cero lo cuenta omitido con el motivo de la salida (ratificación pendiente, dependencia, fallo de cadena) y el lote sigue con el siguiente (C1, C2, C3, C4, C5).
  3. `packages/cli/src/delegation.ts`: helper `resumenesDelTicket(texto)` que toma de `## Implementación` el primer párrafo (resumen técnico y funcional, recortado a una línea), de `## Pruebas` la primera línea como `--tests`, los archivos de los backticks con extensión de la sección Implementación para `--files`, entorno `local` y `--release-impact` «unreleased: sin cambio de despliegue» salvo que la sección declare otro; una sección vacía o «Pendiente» devuelve motivo de omisión (C3, C7).
  4. `packages/cli/src/delegation.ts`: en el despacho de `close` (hoy `delegation.ts:958-996`), si `--feature` viene: exigir `--po-confirmation` (error de esquema si falta), rechazar `--feature` junto con `--id`, validar que `--feature` coincide con `delegation.scope.feature`, llamar `closeFeatureBatch`, imprimir «Cerrados (N): ...» y «Omitidos (M): id — motivo» y devolver exit 0 sin omitidos o `EXIT_INVARIANT` con ellos. El camino con `--id` queda intacto (C1, C2, C6).
  5. `tests/delegation-cierre-lote.test.ts` (nuevo): una prueba en rojo por regla y por escenario de la spec: cinco tickets con una dependencia cierran en orden y con la frase literal en el ciclo de QA; un SECURITY entre tres se omite, dos cierran, exit != 0 y no hay evento `stop`; un ticket con ratificación pendiente y uno sin Implementación se omiten y el lote sigue; regresión de `delegation close --id` reutilizando las pruebas existentes de `tests/delegation.test.ts` («cierre delegado», línea 380) sin editarlas (C1 a C7).
- Impactos declarados: sincronización: ninguno (sin datos ni clientes sincronizados); migración: ninguno (sin cambio de esquema; solo se escriben las líneas que ya escribe `closeDelegated`); contenedores: ninguno (sin imagen ni publicación).
- Tamaño previsto: unas 330 líneas (90 de producción, 240 de pruebas), 7 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket (`git revert`) deja `delegation close --id` como estaba; los tickets que el lote cerró quedan cerrados (append-only) y se reabren solo por `changes_requested` si una persona lo pide. Sin migraciones que deshacer.

## Criterios de aceptación

- [x] C1: `valmen delegation close --feature <slug> --po-confirmation "<frase>"` deja `closed` los tickets de la feature en `awaiting_user_tests` o `qa_approved`, la dependencia antes que su dependiente
      <!-- test: npx vitest run tests/delegation-cierre-lote.test.ts -t "cierra en orden de dependencias" -->
- [x] C2: el ciclo de QA de cada ticket cerrado por el lote lleva la frase literal del PO
      <!-- test: npx vitest run tests/delegation-cierre-lote.test.ts -t "frase literal" -->
- [x] C3: un ticket SECURITY o con gate humano duro queda en su estado, sin evento `stop` en la delegación, y la salida dice por qué
      <!-- test: npx vitest run tests/delegation-cierre-lote.test.ts -t "gate humano duro" -->
- [x] C4: un ticket con ratificación pendiente se omite con su motivo y el lote sigue con los demás
      <!-- test: npx vitest run tests/delegation-cierre-lote.test.ts -t "ratificación pendiente" -->
- [x] C5: un ticket sin `## Implementación` o `## Pruebas` escritas se omite con su motivo y el lote sigue
      <!-- test: npx vitest run tests/delegation-cierre-lote.test.ts -t "sin resumen" -->
- [x] C6: la salida lista cerrados y omitidos y el código de salida es distinto de cero si hubo omitidos
      <!-- test: npx vitest run tests/delegation-cierre-lote.test.ts -t "código de salida" -->
- [x] C7: `delegation close --id` conserva su comportamiento anterior
      <!-- test: npx vitest run tests/delegation.test.ts -t "cierre delegado" -->

## Puntos

```json
[]
```

## Implementación

`valmen delegation close --feature <slug> --po-confirmation "<frase>"` cierra en lote los tickets de la feature en `awaiting_user_tests` o `qa_approved`, la dependencia antes que su dependiente, reutilizando `closeDelegated` con la frase literal del PO.

Cambios: `packages/cli/src/command-table.ts` (bandera `--feature` en `delegation close`); `packages/cli/src/delegation.ts` (`resumenesDelTicket`, `closeFeatureBatch` y el despacho de `--feature`, que exige `--po-confirmation`, rechaza `--id` y valida la feature de la delegación); `tests/delegation-cierre-lote.test.ts` (6 pruebas). Un ticket con gate humano duro, ratificación pendiente, dependencia sin cerrar o sin `## Implementación`/`## Pruebas` escritas se omite con su motivo, sin evento `stop`, y el lote sigue; con omitidos la salida es `EXIT_INVARIANT`. Desviación: las pruebas se escribieron después del código, no antes.

## Pruebas

Directorio: raíz del repositorio (worktree). Sin requisitos de ambiente; sin validaciones manuales. Resultado esperado: todo en verde.
- `npx vitest run tests/delegation-cierre-lote.test.ts` (6 pruebas: C1 a C6)
- `npx vitest run tests/delegation.test.ts -t "cierre delegado"` (6 pruebas: C7)

- Resultado del PO: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/delegation-cierre-lote.test.ts tests/delegation.test.ts

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:324e349844a45ecfdd0d77e859184457d35b7202",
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
    "description": "npx vitest run tests/delegation-cierre-lote.test.ts tests/delegation.test.ts",
    "reference": "worktree:sha256:68381184ad6cfa8092b9962ee7940a21b351f53ade31adf80902f211f15a1852",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/delegation.ts",
      "tests/delegation-cierre-lote.test.ts"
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
    "technical_summary": "delegation close --feature recorre en orden del grafo los tickets que esperan al PO con closeFeatureBatch, omite gates humanos duros antes de llamar a closeDelegated y deriva los resúmenes de Implementación y Pruebas",
    "functional_summary": "El PO cierra con un comando y su frase los tickets de una feature que esperan su decisión; SECURITY, despliegue y BLOCK quedan fuera",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Sin migración ni despliegue; comando nuevo del CLI"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a5fbe3494d5b188d9",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a5fbe3494d5b188d9, leído de su transcripción. claude-sonnet-5-5: entrada 48, escritura de caché 75807, lectura de caché 1354314, salida 10713. El total incluye la caché leída.",
    "input_tokens": 75855,
    "output_tokens": 10713,
    "total_tokens": 1440882,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a5fbe3494d5b188d9",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a30170b655fa7c62f",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a30170b655fa7c62f, leído de su transcripción. claude-sonnet-5-5: entrada 58, escritura de caché 85247, lectura de caché 1954942, salida 18392. El total incluye la caché leída.",
    "input_tokens": 85305,
    "output_tokens": 18392,
    "total_tokens": 2058639,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a30170b655fa7c62f",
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
    "at": "2026-12-10T06:05:59.720Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-10T07:35:06.541Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-10T07:37:33.857Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por PO (recibo GR-20261210-FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210-analysis-2, canal cli, decidida 2026-12-10T07:37:33.845Z): PO por AskUserQuestion: «Apruebo el análisis (Recomendado)». Se le presentó que diagnostico_ubica_el_cambio=0.86 y causa_especifica=0.89 quedaron en banda de revisión, ninguna bajo 0.5, tras dos REVIEW sobre el mismo estado; lo aprueba porque el diagnóstico nombra closeDelegated (packages/cli/src/delegation.ts:464) como el punto del cambio."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-10T07:38:14.110Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:14.601Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Sí, reabre y sigue (Recomendado)\",\"planHash\":\"sha256:c4498da20bc8178d09cf30a083c6461ac086c5609cbda2596787346209429e5a\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:15.262Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:c4498da20bc8178d09cf30a083c6461ac086c5609cbda2596787346209429e5a."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:15.262Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:15.753Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-10T07:50:48.180Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-10T07:52:14.117Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":424,\"borradas\":0,\"total\":424,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/delegation.ts\",\"tests/delegation-cierre-lote.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:24.861Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:25.522Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:26.088Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:27.917Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:30.176Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:30.889Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:32.609Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-10T07:53:34.270Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:37.860Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"quote\":\"Ratifico los cinco (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:44.687Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
