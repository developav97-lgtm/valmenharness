---
schema_version: 2
id: IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109
title: El brief y la skill piden solo las pruebas del ticket y no repetir sin editar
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
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109

## Solicitud original

Parte del sprint: La suite del sprint queda como evidencia en sus tickets y el brief y la skill piden solo las pruebas puntuales, sin repetir sin editar.
- R-SPR-002: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola
- R-BRF-001: El brief de implementación DEBE pedir solo las pruebas puntuales del ticket
- R-BRF-002: El brief DEBE pedir no repetir una prueba sin haber editado
Depende de: FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109, FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola El brief de implementación DEBE pedir solo las pruebas puntuales del ticket El brief DEBE pedir no repetir una prueba sin haber editado
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-SPR-002: lo cubre FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109 (La jornada pide la suite y el E2E al cerrar el sprint y el E2E final de la feature)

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

- [ ] R-SPR-002: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola (solo la parte de «El brief y la skill piden solo las pruebas del ticket y no repetir sin editar»; el resto lo cubre FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109)
- [ ] R-BRF-001: El brief de implementación DEBE pedir solo las pruebas puntuales del ticket
- [ ] R-BRF-002: El brief DEBE pedir no repetir una prueba sin haber editado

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
    "date": "2026-11-09",
    "at": "2026-11-09T05:06:45.966Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
