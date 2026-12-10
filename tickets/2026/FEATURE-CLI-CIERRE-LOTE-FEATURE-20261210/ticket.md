---
schema_version: 2
id: FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210
title: valmen delegation close cierra en lote los tickets de una feature
type: FEATURE
module: CLI
workflow_status: analyzed
qa_status: pending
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

- [ ] R-LOT-001: `valmen delegation close` DEBE cerrar en un solo comando los tickets de una feature que esperan al PO
- [ ] R-LOT-002: El lote NO DEBE cerrar lo que es de una persona ni detenerse por un ticket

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
  }
]
```
