---
schema_version: 2
id: FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109
title: La suite del sprint queda como evidencia en cada ticket del sprint
type: FEATURE
module: ENGINE
workflow_status: analyzed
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

# FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109

## Solicitud original

Parte del sprint: La suite del sprint queda como evidencia en sus tickets y el brief y la skill piden solo las pruebas puntuales, sin repetir sin editar.
- R-SPR-003: La suite del sprint DEBE quedar como evidencia en sus tickets
Depende de: FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La suite del sprint DEBE quedar como evidencia en sus tickets
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: R-SPR-003 (`.valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md:34-44`), la parte de motor y CLI: `valmen add-evidence --kind x-suite` registra en una sola llamada el commit, los comandos y el resultado de la suite del sprint y lo anexa a cada ticket abierto del sprint; un rojo vuelve como punto al ticket que lo causó; una suite en rojo no cuenta como anexada para despachar el sprint siguiente, y el paso `suite` del «Siguiente paso de la jornada» nombra ese comando. Quedan fuera, porque el grafo los asigna a otro ticket: el texto de la skill `corrida-orquestada` y del brief (IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109). También queda fuera la herramienta MCP `anotar_evidencia`, que solo admite los tipos canónicos y deja las extensiones `x-…` al CLI (`packages/mcp/src/tools.ts:768-780`).
- Usuario o rol afectado: el orquestador de una corrida (sesión de `corrida-orquestada` o `corrida-delegada`) que corre la suite completa en el checkout principal al cerrar un sprint, y el PO que lee en cada ticket qué suite lo cubrió.
- Comportamiento actual: la suite del sprint se anexa ticket por ticket con `valmen add-evidence --id <ID> --kind x-suite --description "<comandos>: <resultado>"`, con la descripción en texto libre (así se hizo en 960f8f00: siete llamadas con la misma descripción). Nada distingue una suite en verde de una en rojo: cualquier entrada `x-suite` cuenta como anexada y destraba el sprint siguiente, y un rojo no deja rastro en el ticket que lo causó.
- Comportamiento esperado: una llamada `valmen add-evidence --feature <slug> --sprint <S> --kind x-suite --result <verde|rojo> --reference commit:<sha>` anexa a cada ticket abierto del sprint una evidencia cuya descripción nombra el sprint, los comandos y el resultado. Con `--result rojo`, `--caused-by <ID>` agrega un punto abierto a ese ticket enlazado con su evidencia, y el sprint siguiente no se despacha hasta que una suite en verde posterior se anexe (escenario «Suite en verde»: cada ticket de S2 la cita y el siguiente paso deja despachar S3).

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - El modo de un ticket es el único que existe: `add-evidence` exige `--id` (`packages/cli/src/main.ts:1057-1063`, `:1144-1160`; banderas en `packages/cli/src/command-table.ts:480-483`) y `addEvidence` escribe una sola entrada en un solo ticket (`packages/engine/src/append.ts:236-310`). No hay forma de nombrar un sprint, así que el reparto a cada ticket lo hace a mano quien opera.
  - El resultado no se registra: la entrada de evidencia tiene claves exactas `id, date, kind, description, reference, point_id` (más `affected_files` opcional) (`packages/core/src/blocks.ts:292-297`), y el paso `suite` pide meter comandos y resultado en la descripción libre (`packages/engine/src/journey-next-step.ts:220-223`).
  - La cadencia no mira el resultado: `sinSuite` filtra por la sola presencia del tipo `x-suite` (`packages/engine/src/sprint-cierre.ts:83`, con `tipos` leídos en `:109-121`), igual que la suite de la ola agotada (`packages/engine/src/journey-next-step.ts:321`). La ola deja en espera al sprint siguiente solo con `sinSuite` o `sinE2ESprint` no vacíos (`packages/engine/src/journey-wave.ts:283-290`, `:396-407`): una `x-suite` en rojo lo destraba.
  - Un rojo no vuelve como punto: ningún código llama a `addPoint` (`packages/engine/src/append.ts:161-219`) desde la evidencia; la evidencia solo puede apuntar a un punto ya existente con `--point-id` (`packages/engine/src/append.ts:250-257`, `:294-299`).
- Hipótesis pendientes:
  - El ticket que causó un rojo no se puede inferir del código con certeza (un rojo puede venir de la combinación de dos ramas); se planifica que lo declare quien corre la suite con `--caused-by`, validado contra los tickets del sprint. Decisión registrada como D-002.
  - Escribir en varios tickets toma el candado una vez por ticket (`packages/engine/src/append.ts:88-117`); un fallo de disco a mitad dejaría un reparto parcial. Se mitiga validando todos los destinos antes de escribir el primero y con una repetición idempotente (D-003); el fallo de disco a mitad no se prueba.
- Consumidores afectados: `siguientePasoDeJornada` (paso `suite` de sprint y de ola agotada), `calcularOlaDeJornada` (motivo de espera `sprint`), `valmen journey next --wave`, el comando `valmen add-evidence` y su ayuda. El modo `--id` de `add-evidence` no cambia. `x-suite` sigue siendo una extensión `x-` aceptada por `CUSTOM_EVIDENCE_KIND_RE` (`packages/core/src/contract.ts:253`), sin tocar el esquema.
- Archivos y flujo investigados: `packages/engine/src/sprint-cierre.ts:19-124` (sprints del grafo, cierre, `sinSuite`), `packages/engine/src/journey-next-step.ts:144-227`, `:313-339` (pasos `suite`), `packages/engine/src/journey-wave.ts:269-291`, `:396-407` (espera por sprint), `packages/engine/src/append.ts:77-117`, `:161-310` (candado, `addPoint`, `addEvidence`), `packages/engine/src/references.ts:230-251` (referencia `commit:<sha40>`), `packages/engine/src/suite-completa.ts:38-56` (comandos de `full-suite-commands`), `packages/core/src/blocks.ts:281-330` (esquema de la evidencia), `packages/cli/src/main.ts:429-430`, `:1057-1063`, `:1144-1160`, `packages/cli/src/command-table.ts:480-483`, `tests/cadencia-suite-sprint.test.ts` (C6, C8, C14 usan una `x-suite` con descripción libre «Corrida de prueba»), `tests/jornada-siguiente-paso.test.ts:241-265`, `tests/add-evidence-archivos.test.ts`. Memoria consultada (`buscar_memoria` «evidencia x-suite suite del sprint»): sin antecedentes del síntoma.
- Riesgos y compatibilidad:
  - Las `x-suite` ya escritas (siete en 960f8f00 y las de las pruebas) tienen descripción libre: deben seguir contando como anexadas, o la ola volvería a frenar sprints ya probados. Solo una descripción con la marca canónica de rojo deja de contar, y la última `x-suite` del ticket es la que manda (D-001, D-004).
  - Cambia el texto del paso `suite` de sprint: `tests/cadencia-suite-sprint.test.ts:167` exige `--kind x-suite`, que se conserva; el paso de ola agotada sigue con `--id <ID>` porque no tiene sprint.
  - Un punto agregado a un ticket en `awaiting_user_tests` o `in_qa` no mueve su estado: lo deja con un hallazgo abierto que el cierre exige resolver; mover el estado sigue siendo de quien opera.
- Impactos de sync, migración, Docker o despliegue: ninguno; el cambio es del motor y el CLI del harness, sin datos de proyecto, sin esquema nuevo y sin contenedores.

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

- [ ] R-SPR-003: La suite del sprint DEBE quedar como evidencia en sus tickets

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
    "at": "2026-11-09T05:06:45.722Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:36.998Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde se registra el resultado (verde o rojo) de la suite del sprint?\",\"eleccion\":\"En la descripción con una forma canónica: «Suite del sprint <S> de <slug> en <verde|rojo>: <comandos> — <detalle>», leída por una expresión regular del motor\",\"alternativas\":[\"Un campo nuevo result en la entrada de evidencia\",\"Dos tipos distintos x-suite y x-suite-rojo\"],\"criterio\":\"Conservador: no cambia el esquema de claves exactas ni las evidencias ya escritas, y x-suite conserva su significado para la cadencia\",\"fuente\":\"packages/core/src/blocks.ts:292-297; packages/engine/src/sprint-cierre.ts:83\",\"reversion\":\"Revertir el commit del ticket: las evidencias escritas quedan como texto válido\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:37.426Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se sabe qué ticket causó un rojo de la suite del sprint?\",\"eleccion\":\"Lo declara quien corre la suite con --caused-by <ID>, que debe ser un ticket abierto del sprint; sin él un rojo falla sin escribir\",\"alternativas\":[\"Inferirlo de los archivos de los puntos y la salida de la suite\",\"Agregar el punto a todos los tickets del sprint\"],\"criterio\":\"No hay forma de validar una inferencia: un rojo puede venir de la combinación de dos ramas; nombrarlo es comprobable y reversible\",\"fuente\":\".valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md:36-37; packages/engine/src/append.ts:161-219\",\"reversion\":\"Quitar --caused-by y el alta del punto en el modo sprint\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:37.800Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué tickets del sprint reciben la evidencia y qué pasa si se repite la llamada?\",\"eleccion\":\"Solo los abiertos (no closed) de un sprint cerrado; se validan todos antes de escribir el primero, y un ticket que ya tiene la misma x-suite (misma referencia y resultado) se salta\",\"alternativas\":[\"Todos los tickets del sprint, también los cerrados\",\"Anexar sin comprobar el cierre del sprint\"],\"criterio\":\"Es el mismo conjunto que la cadencia mira (abiertos sin x-suite) y la repetición idempotente completa un reparto parcial sin duplicar\",\"fuente\":\"packages/engine/src/sprint-cierre.ts:64-86; packages/engine/src/append.ts:88-117\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:38.183Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cuenta como anexada una x-suite ya escrita con descripción libre?\",\"eleccion\":\"Sí: solo una x-suite cuya descripción canónica dice «en rojo» deja de contar, y en cada ticket manda la última x-suite\",\"alternativas\":[\"Exigir la forma canónica a todas\",\"Contar cualquier x-suite aunque diga rojo\"],\"criterio\":\"Compatibilidad con las siete evidencias de 960f8f00 y con las pruebas que usan descripción libre; sin esto la ola volvería a frenar sprints ya probados\",\"fuente\":\"tests/cadencia-suite-sprint.test.ts:196-243; packages/engine/src/journey-wave.ts:283-290\",\"reversion\":\"Cambiar el predicado de suite en verde en sprint-cierre.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:42.837Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
