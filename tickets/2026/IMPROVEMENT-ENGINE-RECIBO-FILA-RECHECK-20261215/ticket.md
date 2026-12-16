---
schema_version: 2
id: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215
title: Recibo con la fila de cada comando y la marca de recheck tras la entrega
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
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando
- R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El recibo DEBE decir en qué fila corrió cada comando Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-LIV-004: lo cubre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 (Fila de pruebas livianas con prefijos y cupos propios en el carril)
- R-CTE-002: lo cubre FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215 (Recheck de qa-mechanical sobre un ticket en awaiting_user_tests)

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

- [ ] R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando (solo la parte de «Recibo con la fila de cada comando y la marca de recheck tras la entrega»; el resto lo cubre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215)
- [ ] R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso (solo la parte de «Recibo con la fila de cada comando y la marca de recheck tras la entrega»; el resto lo cubre FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215)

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
    "at": "2026-12-16T03:52:38.799Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
