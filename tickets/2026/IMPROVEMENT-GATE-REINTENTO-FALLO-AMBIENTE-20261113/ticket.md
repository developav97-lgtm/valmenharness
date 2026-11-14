---
schema_version: 2
id: IMPROVEMENT-GATE-REINTENTO-FALLO-AMBIENTE-20261113
title: El gate reintenta una vez el comando que falló por el ambiente
type: IMPROVEMENT
module: GATE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-GATE-REINTENTO-FALLO-AMBIENTE-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-CAR-002: El gate DEBE reintentar una vez un comando que falló por el ambiente
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El gate DEBE reintentar una vez un comando que falló por el ambiente
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el evaluador por comandos (`@valmen/gate-command`) que responde los criterios del gate `qa-mechanical`. Cuando un comando de criterio termina clasificado como falla del entorno por su salida (no llegó a probar), se corre una segunda vez antes de responder; el recibo anota que hubo reintento y con qué motivo falló el primer intento. Fuera de alcance: los checks fijos que no son de criterio, la preparación del ambiente (`test-setup`) y el carril serializado de R-CAR-001 (otro ticket del sprint).
- Usuario o rol afectado: el agente o la persona que corre `valmen gate qa-mechanical` en una corrida con Docker o servicios compartidos (SaiOpenCloud), y el PO que hoy recibe un REVIEW por un tropiezo pasajero del ambiente.
- Comportamiento actual: un comando de criterio que sale con falla del entorno se responde una sola vez con la banda de revisión (`VALOR_DE_REVISION`), sin segundo intento; además, los mensajes de la spec («failed to set up container networking», host de base de datos sin resolver, imagen inexistente) no están en la tabla de mensajes de entorno, así que solo se reconocen si el comando es un runner conocido sin su resumen.
- Comportamiento esperado (R-CAR-002): ante una falla del entorno el comando se reintenta una vez; si el reintento prueba y pasa, el criterio aprueba y el recibo anota el reintento; si vuelve a fallar por el entorno, el criterio queda en `review` como hoy y el recibo dice que hubo reintento; una prueba que corrió y falló una aserción no se reintenta.

## Diagnóstico

- Memoria consultada (`buscar_memoria` «gate qa-mechanical comando falla por ambiente Docker red review reintento»): no hay caso de reintento. Precedentes que se citan: BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023 (`tickets/2026/BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023/ticket.md:55`) y BUGFIX-GATE-COMMAND-STDERR-EXITO-20261008 (`tickets/2026/BUGFIX-GATE-COMMAND-STDERR-EXITO-20261008/ticket.md:45`), que dejaron la clasificación de falla del entorno sobre la salida completa (stdout y stderr); IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109 (`tickets/2026/IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109/ticket.md:50`) dejó la corrida agrupada y el comando único por representante, que este cambio debe respetar.
- Causa comprobada (con `ruta:línea`): no existe reintento en ningún punto del flujo. `packages/gate-command/src/command.ts:552` corre cada representante una sola vez (`agrupados.get(rep) ?? runCommandCheck(rep, options)`) y guarda su desenlace; `packages/gate-command/src/command.ts:598` responde con `VALOR_DE_REVISION` todo resultado con `environmentFailure` sin volver a correrlo. La clasificación vive en `classifyEnvironmentFailure` (`packages/gate-command/src/command.ts:194`), que usa la tabla `MENSAJES_DE_ENTORNO` (`packages/gate-command/src/command.ts:172`) con solo tres motivos (base ya existente, conexión rechazada, comando no encontrado): «failed to set up container networking», un host sin resolver (`could not translate host name`, `Name or service not known`, `getaddrinfo ENOTFOUND`) y una imagen inexistente (`pull access denied`, `No such image`, `manifest unknown`) no se reconocen cuando el comando no es un runner de la tabla `RUNNERS`. El recibo no tiene campo para un reintento: `CommandCheckResult` (`packages/gate-command/src/command.ts:86-118`) y su espejo `CommandResultRecord` (`packages/gate/src/receipt.ts:106-127`) solo guardan `environmentFailure`.
- Flujo comprobado: `valmen gate qa-mechanical` → `packages/engine/src/evaluators.ts:290` llama `evaluateWithCommands` → `packages/gate-command/src/command.ts:484` agrupa (`correrGrupo`, `:435`, invocado en `:536`; si el grupo falla o no prueba devuelve `null` y cada check corre solo) → `runCommandCheck` (`:291`) clasifica con `classifyEnvironmentFailure` (`:342`) → los `results` vuelven como `commandResults` (`packages/engine/src/evaluators.ts:318`, `:336`) → `packages/engine/src/gate.ts:1094-1104` arma el motivo «falla del entorno en …», `:1203-1205` la nota por criterio, `:1239-1241` guarda `commandResults` en el recibo y `:1396-1409` lo imprime.
- Hipótesis pendientes:
  - Qué fallas se reintentan. Se reintenta solo la falla del entorno **clasificada por la salida** (`environmentFailure` devuelto por `runCommandCheck`), no el `CommandError` de comando inexistente (ENOENT, `command.ts:312`) ni el de tiempo agotado (`command.ts:319`): el primero no se arregla solo y el segundo duplicaría hasta `test-timeout` (420 s, `.valmen/config.yaml:31`). Es la opción conservadora; se registra con `valmen agent-decision` en el plan.
  - El reintento es inmediato, sin espera entre intentos: la spec no pide pausa y una espera fija es tiempo muerto en cada falla; queda como decisión del plan.
  - La corrida agrupada: si el grupo cae por el entorno, `correrGrupo` devuelve `null` y cada check corre solo (`command.ts:460`, `:536-541`); el reintento se aplica a la corrida individual y no al grupo, para no sumar un tercer arranque. A confirmar en el plan con una prueba.
- Consumidores afectados: `packages/engine/src/evaluators.ts:290` (único llamador de `evaluateWithCommands`); `packages/engine/src/gate.ts:1094`, `:1203`, `:1407` (motivo, notas y salida impresa, que deben mencionar el reintento); el tipo del recibo `packages/gate/src/receipt.ts:124` (campo nuevo opcional); `packages/engine/src/test-setup.ts:36` usa `runCommandCheck` directamente y **no** debe cambiar, por eso el reintento va en `evaluateWithCommands` y no dentro de `runCommandCheck`. Pruebas existentes que fijan el comportamiento actual: `tests/comando-fallo-entorno.test.ts` (base existente, conexión rechazada, comando inexistente y tiempo agotado en revisión, prueba en rojo bloquea), `tests/comando-corrida-agrupada.test.ts` y `tests/comando-unico-ngtest.test.ts`.
- Archivos y flujo investigados: `packages/gate-command/src/command.ts:86-118`, `:172-215`, `:291-364`, `:435-468`, `:484-626`; `packages/gate/src/receipt.ts:106-127`; `packages/engine/src/evaluators.ts:280-340`; `packages/engine/src/gate.ts:1092-1105`, `:1195-1212`, `:1236-1242`, `:1394-1410`; `packages/engine/src/test-setup.ts:19-40`; `.valmen/features/corrida-liviana/spec/p1-carril/spec.md:30-44`.
- Riesgos y compatibilidad:
  - Una falla del entorno persistente (base de pruebas que ya existe) cuesta un arranque más del comando; se acota a un solo reintento y no se reintenta el tiempo agotado.
  - El campo nuevo del resultado es opcional: los recibos anteriores siguen leyéndose y un recibo sin reintento queda idéntico al de hoy (las pruebas de `tests/comando-fallo-entorno.test.ts` sobre resultados sin falla no deben cambiar).
  - Un test existente que espere exactamente una corrida ante falla de entorno (p. ej. por conteo o duración) podría ponerse en rojo; si ocurre se detiene y se reporta, no se edita.
  - Añadir patrones a `MENSAJES_DE_ENTORNO` amplía lo que se lee como entorno: un texto así en la salida de un comando que falló de verdad pasaría a revisión en vez de bloqueo; la regla de que el resumen de un runner conocido gana (`command.ts:200-201`) acota ese riesgo.
- Impactos de sync, migración, Docker o despliegue: ninguno; el cambio es del evaluador del harness, no toca sincronización, migraciones, imágenes ni despliegue de un proyecto (los mensajes de Docker solo se reconocen en la salida).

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

- [ ] R-CAR-002: El gate DEBE reintentar una vez un comando que falló por el ambiente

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
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:11.787Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T02:27:41.910Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
