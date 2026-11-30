---
schema_version: 2
id: FEATURE-WEB-MAPA-CORRIDA-V2-20261129
title: Mapa animado de la corrida v2 con orquestador, catálogo de agentes, agentes en ejecución y registro
type: FEATURE
module: WEB
workflow_status: intake
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-WEB-MAPA-CORRIDA-V2-20261129

## Solicitud original

Pedido del PO del 2026-11-29: el mapa de la vista Corrida (FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129) quedó mínimo frente a su referencia. El PO aprobó el prototipo docs/disenos/mission-control/corrida-mapa-v2.html con estas frases: «Me gusta, quisiera quizá un poquito más de animación o el muñequito ... como cuando un ticket pasa de un lado a otro como llevando la tarea» y «Si apruebo». Se pide llevar ese prototipo a la vista Corrida (#/resumen) con datos reales. Bloques: encabezado (modelo del orquestador · N subagentes · feature) con leyenda, caja del orquestador (rol, ahora, esfuerzo, jornada y tramo) con notas «antes de un plan / antes de terminar», panel de herramientas con barras, cuenta y %, catálogo de agentes disponibles por categoría con invocaciones, tarjetas de agentes en ejecución (tipo, modelo, tarea, barra de avance, estado), «de vuelta al orquestador» y registro de la sesión. Animación con el personaje pixel de packages/server/web/agentes/mundos/sprites.js (no la mascota de la marca): un mensajero lleva la tarjeta del ticket del orquestador al subagente y la devuelve al entregar, botón «Pausar animación» y respeto de prefers-reduced-motion. En la vista real la animación sigue los cambios reales de estado, no un bucle simulado. Los campos que GET /api/corrida/resumen no trae hoy están marcados «NUEVO» en el prototipo (avance, tipo, ahora y rol de cada sesión; catálogo de agentes; registro de eventos; notas; todas las herramientas): el análisis decide cuáles se pueden calcular con datos reales y cuáles no, y lo que no tenga fuente real no se inventa. Celular primero, tema claro y oscuro, solo variables del tema, sin cambiar la forma pública de /api/corrida/agentes.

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
    "date": "2026-11-29",
    "at": "2026-11-30T02:41:25.181Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
