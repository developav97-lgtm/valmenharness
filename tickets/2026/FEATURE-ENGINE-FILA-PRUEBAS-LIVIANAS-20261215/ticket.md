---
schema_version: 2
id: FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215
title: Fila de pruebas livianas con prefijos y cupos propios en el carril
type: FEATURE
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

# FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215

## Solicitud original

Parte del sprint: Segunda fila de pruebas livianas con cupos propios y recheck de qa-mechanical sobre un ticket entregado.
- R-LIV-001: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados
- R-LIV-002: El binding DEBE poder declarar cuántas pruebas livianas caben a la vez
- R-LIV-003: Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento
- R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando
Depende de: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados El binding DEBE poder declarar cuántas pruebas livianas caben a la vez Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento El recibo DEBE decir en qué fila corrió cada comando
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-LIV-004: lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 (Recibo con la fila de cada comando y la marca de recheck tras la entrega)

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

- [ ] R-LIV-001: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados
- [ ] R-LIV-002: El binding DEBE poder declarar cuántas pruebas livianas caben a la vez
- [ ] R-LIV-003: Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento
- [ ] R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando (solo la parte de «Fila de pruebas livianas con prefijos y cupos propios en el carril»; el resto lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215)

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
    "at": "2026-12-16T03:52:40.102Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
