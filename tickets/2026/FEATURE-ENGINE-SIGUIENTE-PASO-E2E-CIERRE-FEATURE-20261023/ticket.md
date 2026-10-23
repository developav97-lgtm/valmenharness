---
schema_version: 2
id: FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023
title: Siguiente paso de la jornada exige E2E, cierre de feature y reporte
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
created: 2026-10-23
updated: 2026-10-23
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023

## Solicitud original

Parte del sprint: La jornada vigente y el siguiente paso de la jornada. La API, la vista Corrida y los agentes muestran solo la corrida en curso, y el motor pide el E2E, el cierre de la feature y el reporte.
- R-COR-004: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets
- R-COR-005: La corrida DEBE cerrar la feature
Depende de: FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023, BUGFIX-ENGINE-CIERRE-SIN-VERIFIED-NI-DIFERIDOS-20261023, FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets La corrida DEBE cerrar la feature
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-COR-004: lo cubre IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023 (Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto)
- R-COR-005: lo cubre IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023 (Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto)

### Referencias de diseño

Adjuntos que cita la spec del dominio de este ticket (ningún requisito suyo cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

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

- [ ] R-COR-004: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets (solo la parte de «Siguiente paso de la jornada exige E2E, cierre de feature y reporte»; el resto lo cubre IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023)
- [ ] R-COR-005: La corrida DEBE cerrar la feature (solo la parte de «Siguiente paso de la jornada exige E2E, cierre de feature y reporte»; el resto lo cubre IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023)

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
    "date": "2026-10-23",
    "at": "2026-10-23T22:43:27.524Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
