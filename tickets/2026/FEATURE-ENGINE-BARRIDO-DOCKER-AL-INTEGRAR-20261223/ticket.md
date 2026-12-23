---
schema_version: 2
id: FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223
title: Barrer restos de Docker del worktree integrado sin tocar volúmenes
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
created: 2026-12-23
updated: 2026-12-23
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223

## Solicitud original

Parte del sprint: Después de la poda, el harness barre los restos de Docker del proyecto con una lista cerrada de comandos, sin tocar volúmenes, y cierra los codegraph de la sesión integrada y los huérfanos. Ningún fallo hace fallar la integración.
- R-DOC-001: Después de integrar, el harness DEBE barrer los restos de Docker del worktree cuando Docker está disponible
- R-DOC-002: El barrido NO DEBE borrar volúmenes
- R-DOC-003: El barrido NO DEBE tocar contenedores en marcha ni recursos de otro proyecto compose
- R-DOC-004: Sin Docker, o si falla, la integración NO DEBE fallar
- R-DOC-005: Lo que borra el barrido DEBE quedar en el recibo de la limpieza
Depende de: FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223, FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Después de integrar, el harness DEBE barrer los restos de Docker del worktree cuando Docker está disponible El barrido NO DEBE borrar volúmenes El barrido NO DEBE tocar contenedores en marcha ni recursos de otro proyecto compose Sin Docker, o si falla, la integración NO DEBE fallar Lo que borra el barrido DEBE quedar en el recibo de la limpieza
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-DOC-005: lo cubre FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223 (El recibo de limpieza registra recursos de Docker y sigue leyendo los viejos)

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

- [ ] R-DOC-001: Después de integrar, el harness DEBE barrer los restos de Docker del worktree cuando Docker está disponible
- [ ] R-DOC-002: El barrido NO DEBE borrar volúmenes
- [ ] R-DOC-003: El barrido NO DEBE tocar contenedores en marcha ni recursos de otro proyecto compose
- [ ] R-DOC-004: Sin Docker, o si falla, la integración NO DEBE fallar
- [ ] R-DOC-005: Lo que borra el barrido DEBE quedar en el recibo de la limpieza (solo la parte de «Barrer restos de Docker del worktree integrado sin tocar volúmenes»; el resto lo cubre FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223)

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
    "date": "2026-12-23",
    "at": "2026-12-23T07:49:17.771Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
