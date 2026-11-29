---
schema_version: 2
id: BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129
title: Rojos preexistentes de la suite y de tsc -b
type: BUGFIX
module: CLI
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

# BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129

## Solicitud original

La suite completa (npx vitest run) en 20ca0a66 deja en rojo tests/qa-agent.test.ts («imprime el veredicto, sale con éxito si aprueba y no escribe en el ticket», sale con 3 en lugar de 0) y tests/qa-por-politica.test.ts («una sesión desatendida puede cerrar por política, pero qa-close sigue rechazándola», sale con 3). Ambas ya fallaban en la base 2f5eeab7, antes de la corrida JOR-20261129, y siguen fallando con CLAUDECODE y VALMEN_UNATTENDED fuera del entorno. Además, npx tsc -b da tres errores de tipos en pruebas: tests/comando-unico-ngtest.test.ts:75 (TS2322), tests/gate-reuso-arbol.test.ts:152 (TS18048) y tests/verificador-pantallas.test.ts:177 (TS2322). Por estos rojos no se pudo anexar la evidencia x-suite de los sprints S1 y S3 de orquestacion-tramos, porque add-evidence exige un ticket causante. Se pide diagnosticar la causa de cada uno, corregirla y dejar la suite y tsc -b en verde. Decisión del PO del 2026-11-29 (AskUserQuestion): «Proponer BUGFIX (Recomendado)»; pedido de abrirlo: «abre el BUGFIX de los rojos preexistentes».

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
    "at": "2026-11-29T17:25:10.555Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
