---
schema_version: 2
id: FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215
title: Script de referencia del candado de la torre y plantilla de pruebas del ERP
type: FEATURE
module: CLI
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

# FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215

## Solicitud original

Parte del sprint: El carril local tiene N cupos, el destino torre no toma el candado local, el motor pasa las variables a los scripts y el harness entrega la referencia de la torre y la plantilla del ERP.
- R-TOR-001: El harness DEBE ofrecer un script de referencia del candado de N cupos para la máquina remota
- R-TOR-002: Los scripts de prueba DEBERÍAN elegir el destino por `VALMEN_PRUEBAS_DESTINO` y no por el sistema operativo
- R-ERP-001: El harness DEBE entregar una plantilla de configuración de pruebas para un proyecto multi-desarrollador
Depende de: FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE ofrecer un script de referencia del candado de N cupos para la máquina remota Los scripts de prueba DEBERÍAN elegir el destino por `VALMEN_PRUEBAS_DESTINO` y no por el sistema operativo El harness DEBE entregar una plantilla de configuración de pruebas para un proyecto multi-desarrollador
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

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

- [ ] R-TOR-001: El harness DEBE ofrecer un script de referencia del candado de N cupos para la máquina remota
- [ ] R-TOR-002: Los scripts de prueba DEBERÍAN elegir el destino por `VALMEN_PRUEBAS_DESTINO` y no por el sistema operativo
- [ ] R-ERP-001: El harness DEBE entregar una plantilla de configuración de pruebas para un proyecto multi-desarrollador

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
    "at": "2026-12-16T00:51:38.265Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
