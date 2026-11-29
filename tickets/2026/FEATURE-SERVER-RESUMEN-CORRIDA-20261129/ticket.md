---
schema_version: 2
id: FEATURE-SERVER-RESUMEN-CORRIDA-20261129
title: Resumen de la corrida por feature en GET /api/corrida/resumen
type: FEATURE
module: SERVER
workflow_status: analyzed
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

# FEATURE-SERVER-RESUMEN-CORRIDA-20261129

## Solicitud original

Parte del sprint: El servidor entrega el resumen de la corrida, de solo lectura y sin token. ValmenServices puede arrancar cada servicio en la IP de Tailscale, y si Tailscale no está conectado el servicio sigue en 127.0.0.1.
- R-RES-001: `GET /api/corrida/resumen` DEBE devolver, por feature en curso, su tramo, sus sesiones vivas y sus contadores de tickets
- R-RES-002: El resumen DEBE traer lo que espera al PO y el consumo del tramo
- R-RES-003: El resumen NO DEBE escribir nada y DEBE responder sin token aunque el servidor escuche fuera de la máquina
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `GET /api/corrida/resumen` DEBE devolver, por feature en curso, su tramo, sus sesiones vivas y sus contadores de tickets El resumen DEBE traer lo que espera al PO y el consumo del tramo El resumen NO DEBE escribir nada y DEBE responder sin token aunque el servidor escuche fuera de la máquina
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un endpoint nuevo, `GET /api/corrida/resumen`, de solo lectura, en `packages/server/src/server.ts`, con la lógica en un módulo nuevo `packages/server/src/resumen-corrida.ts`. No cambia contratos existentes.
- Usuario o rol afectado: el PO, que hoy arma «¿cómo va la corrida?» juntando `/api/corrida/agentes`, `/api/journeys` y `/api/inicio`; y la vista para el celular (v2-vista), que consumirá este resumen.
- Comportamiento actual: no existe `/api/corrida/resumen`. La sesión viva sale de `leerAgentesDeCorrida` (`packages/server/src/agentes.ts:631`), que no sabe de features; lo que espera al PO sale de `leerInicio` (`packages/server/src/inicio.ts:67`), que no sabe de features ni de paradas; el plan de tramos solo lo calcula la CLI (`journey plan --tramos`, `packages/engine/src/journey-tramos.ts:333`) y el relevo (`packages/engine/src/journey-relevo.ts:240`).
- Comportamiento esperado: por cada feature en curso (con delegación abierta o con la jornada vigente), el resumen trae: tramo actual y total (sin plan, 1 de 1); sesiones vivas (orquestador y subagentes) con modelo y conteo de herramientas cuando se conoce; contadores de tickets (pendientes, en curso, en `awaiting_user_tests` y cerrados); lo que espera al PO (ticket y acción); y el consumo medido del tramo más el estimado restante del plan. Sin corridas, 200 con lista vacía. Es un GET: responde sin token aunque el servidor escuche fuera de la máquina.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto. Hechos comprobados con búsqueda en el código: (1) la única ruta bajo `/api/corrida` en `packages/server/src/server.ts` es `/api/corrida/agentes` (`server.ts:1166`); `grep "corrida/resumen" packages/*/src` no encuentra nada, así que `GET /api/corrida/resumen` no existe y hoy responde como ruta desconocida. (2) Ningún módulo de `packages/server/src/` importa `consumoDeOrquestador`, `planDeTramosDeFeature` ni `delegationProgress`/`readDelegation`; el servidor solo lee la jornada vigente (`server.ts:1147`, `agentes.ts:529`), de modo que nadie junta jornada, delegación, tramos y consumo en una sola respuesta por feature. Las piezas existen separadas y ninguna agrupa por feature: la feature en curso se deduce con `delegacionAbierta` (`packages/engine/src/journey-relevo.ts:213`, hoy no exportada) y `featureDeLaJornada` (`packages/engine/src/journey-relevo.ts:138`, lanza si la jornada mezcla features); el tramo, con `planDeTramosDeFeature(..., { incluirCerrados: true })` (`packages/engine/src/journey-tramos.ts:333`), que lanza sin descomposición (entonces 1 de 1); los contadores, con el estado de cada ticket del grafo (`readDecomposition`; patrón de conteo en `estadoDelTramo`, `journey-relevo.ts:249-266`); lo que espera al PO, con `decisionesPorRatificar` y `awaiting_user_tests` (`packages/server/src/inicio.ts:77-100`), `planned` sin aprobar y los `stop` de la delegación (`journey-relevo.ts:269-300`); el consumo medido, con `consumoDeOrquestador` (`packages/engine/src/journey-usage.ts:122`, eventos con `tramo`) y el estimado, con `tokensSubagentes` y `costeUsd` de los tramos posteriores del plan (`journey-tramos.ts:313-330`).
- Hipótesis pendientes: (1) el conteo de herramientas no se extrae hoy del transcript (`Lectura`, `packages/server/src/agentes.ts:117-132`, no lo trae): el plan lo añade contando bloques `tool_use` en `leerTranscript` (`agentes.ts:164`). (2) `leerAgentesDeCorrida` devuelve una sola sesión orquestadora (la más reciente): el orquestador se atribuye a la feature de la jornada vigente y cada subagente a la feature cuyo grafo contiene su ticket; los que no se pueden atribuir quedan fuera, no inventados. (3) «Tramo actual» es el primero del plan con algún ticket no cerrado, no el último relevo escrito (`tramoPorDefecto`, `journey-relevo.ts:191`), porque el relevo se escribe al final del tramo.
- Consumidores afectados: ninguno existente (endpoint nuevo). Lo consumirá la vista v2 de la feature vista-corrida. Los módulos reutilizados se leen, no se modifican, salvo exportar `delegacionAbierta` desde `journey-relevo.ts` y añadir el conteo de herramientas a `agentes.ts`.
- Archivos y flujo investigados: `packages/server/src/server.ts:236-275` (el token solo se exige a métodos distintos de GET/HEAD/OPTIONS, así que un GET responde sin token), `server.ts:1158-1190` (patrón de `/api/corrida/agentes`: contexto, `proyectoAutorizadoParaEjecucion`, texto solo en local), `packages/server/src/agentes.ts`, `packages/server/src/inicio.ts`, `packages/engine/src/journey-relevo.ts`, `journey-tramos.ts`, `journey-usage.ts`, `delegation.ts:262-470`, `journeys.ts:213-250`, `tests/vista-corrida-jornada-vigente.test.ts` (patrón de prueba con `handleApi` y registro temporal) y `tests/helpers/ola.ts`.
- Riesgos y compatibilidad: (a) privacidad: se reutiliza solo la lista blanca de `AgenteDeCorrida`; no se expone texto de prompts ni de preguntas porque este endpoint sí se sirve fuera de la máquina. (b) Solo lectura: el módulo no escribe y las funciones reutilizadas son de lectura; una prueba lo comprueba comparando el árbol antes y después. (c) Una feature con registro roto (grafo ilegible, jornada mezclada) no tumba el resumen: sale con `aviso` y contadores en cero, el resto sigue. (d) Costo: lee tickets y transcripts en cada GET; se reutilizan las cachés de `agentes.ts`. (e) Nombres en español y forma como los demás `/api/corrida/*`.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin sync, sin migración, sin contenedores; endpoint de solo lectura que no cambia datos ni esquemas)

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

- [ ] R-RES-001: `GET /api/corrida/resumen` DEBE devolver, por feature en curso, su tramo, sus sesiones vivas y sus contadores de tickets
- [ ] R-RES-002: El resumen DEBE traer lo que espera al PO y el consumo del tramo
- [ ] R-RES-003: El resumen NO DEBE escribir nada y DEBE responder sin token aunque el servidor escuche fuera de la máquina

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
    "at": "2026-11-29T15:52:19.999Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T21:32:24.812Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
