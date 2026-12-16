---
schema_version: 2
id: BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215
title: Delegación pide escribir el plan en vez de correr la compuerta y anotar stop
type: BUGFIX
module: ENGINE
workflow_status: analyzed
qa_status: pending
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

- [ ] R-PAR-001: Al aprobar un análisis, la delegación NO DEBE correr la compuerta plan si el plan no está escrito
- [ ] R-PAR-002: Un `stop` DEBE seguir anotándose cuando la parada es real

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
  }
]
```
