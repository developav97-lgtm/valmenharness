---
schema_version: 2
id: IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113
title: Analysis y plan no vuelven a llamar al modelo sobre el mismo estado
type: IMPROVEMENT
module: GATE
workflow_status: analyzed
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

- Gate de plan y aprobación:
- Pasos ordenados:
  <!-- Cada paso nombra archivo, símbolo o comando, y los criterios que cubre, por ejemplo
       «(C1, C2)». Un paso que no dice dónde ni con qué se toca no se puede ejecutar ni
       revisar, y la compuerta lo lee así. -->
  1.
  2.
- Impactos declarados:
  <!-- Una línea por cada impacto que el ticket declara, con las palabras de su proposición:
       sincronización (datos ya sincronizados y clientes que todavía no se actualizaron),
       migración (orden de aplicación y reversión) o contenedores (imagen y publicación). -->
- Tamaño previsto:
  <!-- «N líneas» de producción y pruebas, más el número de criterios, por ejemplo
       «unas 360 líneas (90 de producción, 270 de pruebas), 19 criterios». Se estima contra
       `delivery-budget` de `.valmen/config.yaml`. -->
- Si excede el tope:
  <!-- Con más líneas que `delivery-budget`: «se parte en <tickets dependientes>» o
       «sigue: <motivo>». Sin exceder, «no excede el tope». Lo decide quien planifica, sin
       esperar a una persona. Se parte solo en tickets que lleven cada uno su código y sus
       pruebas; si no hay un corte así, sigue. -->
- Rollback (obligatorio):

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] R-CTX-004: Las compuertas analysis y plan NO DEBEN volver a llamar al modelo sobre el mismo estado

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
  }
]
```
