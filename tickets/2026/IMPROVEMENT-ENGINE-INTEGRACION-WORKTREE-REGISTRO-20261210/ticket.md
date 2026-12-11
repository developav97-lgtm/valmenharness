---
schema_version: 2
id: IMPROVEMENT-ENGINE-INTEGRACION-WORKTREE-REGISTRO-20261210
title: Integración de worktrees sin fricción de registro en delegación, índice, aprobación por lote y rama de feature
type: IMPROVEMENT
module: ENGINE
workflow_status: intake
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
owner: develop.av97
---

# IMPROVEMENT-ENGINE-INTEGRACION-WORKTREE-REGISTRO-20261210

## Solicitud original

Hallazgos de la corrida de multi-desarrollador (DEL-20261210-006, JOR-20261210-2). (1) `valmen delegation advance` corrido dentro de un worktree escribe .valmen/delegations/DEL-*.jsonl en la rama del ticket, y la integración la rechaza porque «es un archivo que una jornada no commitea» (packages/engine/src/integration-rules.ts:53); el orquestador tuvo que mover las líneas al principal a mano. (2) tickets/index.md queda modificado en cada worktree y frena la integración con «tiene cambios sin commit» (packages/engine/src/worktree-integrar.ts:131), aunque el índice lo regenera el orquestador al integrar; hubo que descartarlo a mano en cada ticket. (3) `valmen journey approve-eligible` desde el checkout principal no aprueba nada porque lee el estado del principal, mientras el ticket vive en planned dentro de su worktree; hubo que correr approve-by-authorization en cada worktree. (4) Un ticket anexado a la feature después de `valmen feature branch` no aparece en el registro de la rama de la feature hasta hacer merge de main a ella (ramaBaseDelTicket en packages/engine/src/rama-base.ts:36), y la integración elige mal la rama base. Fuera: el defecto de integrar con el índice ignorado, ya arreglado en POINT-003 de CHORE-ENGINE-INDICE-GITIGNORE-UNION-20261129.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance:
- Usuario o rol afectado:
- Comportamiento actual:
- Comportamiento esperado:

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
- Hipótesis pendientes:
- Consumidores afectados:
- Archivos y flujo investigados:
- Riesgos y compatibilidad:
- Impactos de sync, migración, Docker o despliegue:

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

- [ ]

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
    "at": "2026-12-11T03:53:00.791Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
