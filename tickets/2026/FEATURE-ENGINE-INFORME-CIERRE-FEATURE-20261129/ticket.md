---
schema_version: 2
id: FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129
title: Informe de cierre de feature con REVIEW aprobados y QA por comando o en pantalla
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
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129

## Solicitud original

Parte del sprint: Las corridas aprueban REVIEW sin pedir nada al PO y lo dejan en el ticket, el PO ratifica en lote por feature y recibe el informe de cierre escrito y citado.
- R-AINF-001: El harness DEBE generar un informe de cierre de feature desde el registro
- R-AINF-002: El informe DEBE listar los análisis y planes que dieron REVIEW y por qué se aprobaron
- R-AINF-003: El informe DEBE separar la QA cerrada por comando de la validación del PO en pantalla
- R-AINF-004: El cierre de la corrida DEBERÍA dejar el informe escrito y citarlo
Depende de: FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE generar un informe de cierre de feature desde el registro El informe DEBE listar los análisis y planes que dieron REVIEW y por qué se aprobaron El informe DEBE separar la QA cerrada por comando de la validación del PO en pantalla El cierre de la corrida DEBERÍA dejar el informe escrito y citarlo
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

- [ ] R-AINF-001: El harness DEBE generar un informe de cierre de feature desde el registro
- [ ] R-AINF-002: El informe DEBE listar los análisis y planes que dieron REVIEW y por qué se aprobaron
- [ ] R-AINF-003: El informe DEBE separar la QA cerrada por comando de la validación del PO en pantalla
- [ ] R-AINF-004: El cierre de la corrida DEBERÍA dejar el informe escrito y citarlo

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
    "at": "2026-11-29T21:44:14.360Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
