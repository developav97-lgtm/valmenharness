---
schema_version: 2
id: FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129
title: Registrar el consumo de la sesión orquestadora al cerrar el tramo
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
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129

## Solicitud original

Parte del sprint: Al cerrar un tramo se registra el consumo del orquestador, el relevo y el cierre de jornada retiran solos los worktrees integrados, y la skill manda lanzar los tramos como hermanos.
- R-CONS-001: Al cerrar un tramo, el motor DEBE registrar el consumo de la sesión orquestadora leído de su transcripción
- R-CONS-002: El consumo del orquestador NO DEBE sumarse al de los tickets
Depende de: FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129, FEATURE-ENGINE-RELEVO-TRAMO-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Al cerrar un tramo, el motor DEBE registrar el consumo de la sesión orquestadora leído de su transcripción El consumo del orquestador NO DEBE sumarse al de los tickets
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-CONS-002: lo cubre FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129 (Evento de consumo del orquestador separado del consumo de los tickets)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el comando. `valmen journey relevo --journey <JOR> --escribir` acepta `--transcript <ruta>` o `--session-id <id>` con la transcripción de la sesión orquestadora del tramo, la lee con `usageFromTranscript` (caché de lectura y de escritura por separado) y anexa a «consumo.jsonl» de la jornada (ruta en `packages/engine/src/journey-usage.ts:44-46`) el evento de consumo del tramo con `registrarConsumoDeOrquestador` (modelo, entrada, salida, lectura y escritura de caché y la ruta como fuente). Sin transcripción, el evento queda `manual:` con el motivo. `valmen journey report --id <JOR>` muestra ese consumo por tramo, aparte del de los tickets. El dato, su validación y las guardas que impiden cargarlo a un ticket ya existen (FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129); este ticket no los cambia.
- Usuario o rol afectado: la sesión orquestadora que cierra un tramo (skill `corrida-orquestada`) y el PO que lee el reporte de la jornada para calibrar el plan de tramos.
- Comportamiento actual: `journey relevo --escribir` solo deja `tramo-<N>.{json,md}`; no admite `--transcript` ni `--session-id` (`packages/cli/src/command-table.ts:367-370`) y nada en el motor llama a `registrarConsumoDeOrquestador`, así que `consumo.jsonl` no se escribe nunca. `journey report` no tiene ninguna sección de consumo.
- Comportamiento esperado: escribir el relevo del tramo N con la transcripción del orquestador deja en la jornada un evento de consumo del tramo N con los números leídos y la ruta como fuente; sin transcripción, un evento `manual:` con el motivo; el reporte de la jornada lista el consumo de cada tramo separado del consumo de los tickets, y ningún `## Consumo de IA` de ticket cambia.

## Diagnóstico

- Memoria consultada (`buscar_memoria` «consumo sesión orquestadora transcripción jornada relevo tramo»): precedentes FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101 (lectura de una transcripción de subagente, `tickets/2026/FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101/ticket.md:54`) y FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113 (el cierre lee la transcripción del subagente). Ninguno lee la transcripción de la sesión madre ni escribe en la jornada; los aprendizajes devueltos (AP-006, AP-007, AP-012, AP-013, AP-014) no tratan este flujo.
- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto.
  1. R-CONS-001 — el comando no recibe la transcripción: `journeyRelevoCommand` (`packages/cli/src/commands.ts:4662-4700`) lee solo `--journey`, `--escribir`, `--leer` y `--tramo`, y la tabla de banderas admite solo esas (`packages/cli/src/command-table.ts:367-370`); la ayuda tampoco las nombra (`packages/cli/src/main.ts:293`). `escribirRelevo` (`packages/engine/src/journey-relevo.ts:383-407`) escribe `tramo-<N>.json` y `.md` con `atomicWrite` y no toca el consumo.
  2. R-CONS-001 — el escritor existe y nadie lo llama: `registrarConsumoDeOrquestador` (`packages/engine/src/journey-usage.ts:67-119`) anexa el evento validado a «consumo.jsonl» de la jornada (ruta en `packages/engine/src/journey-usage.ts:44-46`) (`journey-usage.ts:44-46`), idempotente por `eventId` = jornada + tramo + sesión (`packages/core/src/orchestrator-usage.ts:50-56`). Búsqueda de llamadas fuera de su archivo: solo `jornadaDeSesion` desde `packages/engine/src/append.ts:47,523`; `registrarConsumoDeOrquestador` y `consumoDeOrquestador` no tienen consumidores.
  3. R-CONS-001 — el resolvedor de transcripciones solo acepta subagentes: `resolveSubagentTranscript` (`packages/engine/src/transcript-usage.ts:168-223`) exige la forma `<madre>/subagents/agent-<id>.jsonl` (`transcript-usage.ts:153-161`) y busca `agent-<id>.jsonl` bajo `~/.claude/projects/*/*/subagents/`. La sesión orquestadora es la madre: su transcripción es `~/.claude/projects/<proyecto>/<id>.jsonl` (comprobado en disco: la madre de esta corrida es `<proyecto>/885a79b3-….jsonl`, con sus subagentes en `<proyecto>/885a79b3-…/subagents/`), forma que ese resolvedor rechaza. La lectura de números sí sirve tal cual: `usageFromTranscript` (`transcript-usage.ts:56-133`) cuenta cada `message.id` una vez, separa `cacheRead` y `cacheWrite` y da `mainModel`. Como la transcripción de la madre no incluye los mensajes de sus subagentes (viven en otro archivo), leerla no suma el gasto que ya va a los tickets.
  4. R-CONS-002 — el reporte no muestra el consumo: `armarReporteDeJornada` (`packages/engine/src/journey-report.ts:282`) y `renderReporteDeJornada` (`journey-report.ts:370-456`) arman seis secciones fijas sin ningún dato de consumo; no importan `journey-usage.ts`.
  5. R-CONS-002 — la separación ya está garantizada en el dato: `registrarConsumoDeOrquestador` rechaza con números una sesión que ya tiene números en un ticket (`journey-usage.ts:102-111`, vía `sessionNumbersAnywhere`, `append.ts:382-410`), y `addAiUsage` rechaza cargar a un ticket una sesión que ya es orquestadora de una jornada (`append.ts:521-531`). Este ticket no escribe en `## Consumo de IA` de ningún ticket.
- Hipótesis pendientes (a decidir en el plan, con `valmen agent-decision`):
  1. Referencia de la sesión: el `sessionReference` del evento debería ser el identificador de la sesión madre (el nombre del archivo sin `.jsonl`), igual que la fuente `claude:` de `add-ai-usage`, que referencia la sesión por su id (`append.ts:1147-1150`); la fuente, la ruta de la transcripción como pide la spec (`.valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md`, escenario «Tramo con transcripción»). Sin verificar si conviene el prefijo `claude:` en la fuente.
  2. Reescritura del relevo frente a un dato append-only: `tramo-<N>` se reescribe a propósito (`journey-relevo.ts:9-10`, R-RELEVO-002), pero una segunda escritura del mismo tramo con la misma sesión y números mayores (la transcripción creció) choca con el `eventId` existente y falla con `EXIT_INVARIANT` (`journey-usage.ts:93-99`). El plan debe elegir: fallar diciendo que el tramo ya tiene consumo, u omitir el registro con un aviso sin fallar el relevo. Opción conservadora: no reescribir el evento y avisar.
  3. Orden y atomicidad: `escribirRelevo` corre dentro de `MutationLock.run` (`journey-relevo.ts:387`) y `registrarConsumoDeOrquestador` toma el mismo candado (`journey-usage.ts:71`). El plan debe fijar el orden (leer y validar la transcripción antes de escribir nada, para que una ruta mala no deje el tramo escrito a medias) y comprobar que el candado admite la llamada anidada o sacar el registro fuera del primero.
  4. Sin transcripción: la spec dice «sin transcripción, el evento queda `manual:` con el motivo». Falta decidir si `--escribir` sin `--transcript` ni `--session-id` registra siempre un `manual:` (y con qué motivo y `sessionReference`), o solo cuando se pasa un motivo explícito (p. ej. `--sin-transcripcion <motivo>`). Registrar un `manual:` por defecto en cada reescritura del relevo choca con el punto 2.
  5. Forma del reporte: la spec del reporte de jornada fija seis secciones (R-COR-007, `journey-report.ts:4-6`); mostrar el consumo como «7. Consumo del orquestador» después de la sexta no rompe `tests/jornada-reporte.test.ts:276-293` (comprueba presencia y orden de las seis), pero amplía R-COR-007. Falta decidir si «separado del de los tickets» exige también mostrar la suma del `## Consumo de IA` de los tickets de la jornada, o basta con que el consumo del orquestador vaya en su propia sección.
  6. Resolución por `--session-id`: buscar `~/.claude/projects/*/<id>.jsonl` y exigir exactamente una coincidencia, como hace `resolveSubagentTranscript` con los subagentes (`transcript-usage.ts:195-221`), con `home` inyectable para probar.
- Consumidores afectados: `journeyRelevoCommand` (`packages/cli/src/commands.ts:4662`) y su despacho (`packages/cli/src/main.ts:2199-2200`), la tabla de banderas (`packages/cli/src/command-table.ts:367-370`), la ayuda (`packages/cli/src/main.ts:293`), `escribirRelevo` (`packages/engine/src/journey-relevo.ts:383`), el reporte (`packages/engine/src/journey-report.ts:282`, `:370`) y su comando. Pruebas vecinas cuyo comportamiento debe mantenerse: `tests/journey-relevo.test.ts` (C1-C15 del relevo; la salida «Relevo del tramo N escrito en …»), `tests/jornada-reporte.test.ts` (seis secciones, solo lectura: `fotoDelArbol` antes y después, `:276-293`), `tests/consumo-orquestador.test.ts` (forma y guardas del evento), `tests/consumo-transcripcion.test.ts` (lectura de transcripciones de subagente). Documento de propuesta: `docs/propuesta-orquestacion-tramos-20261129.md:95-96`. La skill `corrida-orquestada` que manda correr el relevo la toca DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129, no este ticket.
- Archivos y flujo investigados: `packages/engine/src/journey-relevo.ts` (completo), `packages/engine/src/journey-usage.ts` (completo), `packages/core/src/orchestrator-usage.ts` (completo), `packages/engine/src/transcript-usage.ts` (completo), `packages/engine/src/journey-report.ts:1-60,282,370-456`, `packages/engine/src/append.ts:382-410,510-531,1130-1176`, `packages/cli/src/commands.ts:4650-4700`, `packages/cli/src/command-table.ts:360-380`, `packages/cli/src/main.ts:293,2199-2200`; spec `.valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md`, `.valmen/features/orquestacion-tramos/tickets.yaml:42-48,95-99`; criterios y alcance de `tickets/2026/FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129/ticket.md:48,74`.
- Riesgos y compatibilidad: (a) `journey relevo` sin las banderas nuevas debe seguir igual —mismos archivos, misma salida y ningún «consumo.jsonl»— salvo lo que decida la hipótesis 4; (b) `journey report` es de solo lectura y debe seguir sin escribir nada; (c) una transcripción grande se lee entera con `readFileSync` —la madre de una corrida larga puede pesar decenas de MB—, aceptable porque el relevo corre una vez por tramo; (d) leer una ruta fuera de `~/.claude/projects` por `--transcript` es lectura local del usuario, sin red; la ruta va como fuente al registro y pasa por `scanSecrets` si se incluye en el `.md`; (e) un subagente pasado por error como orquestador (`…/subagents/agent-<id>.jsonl`) cargaría a la jornada números que ya son de un ticket: la guarda de `journey-usage.ts:102-111` lo detiene solo si el ticket ya los registró; el plan debe rechazar la forma de subagente en `--transcript`.
- Impactos de sync, migración, Docker o despliegue: ninguno. Cambio local del CLI y del motor del harness; «consumo.jsonl» es un archivo nuevo append-only en `.valmen/journeys/` que ya define FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129, sin migración de datos.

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

- [ ] R-CONS-001: Al cerrar un tramo, el motor DEBE registrar el consumo de la sesión orquestadora leído de su transcripción
- [ ] R-CONS-002: El consumo del orquestador NO DEBE sumarse al de los tickets (solo la parte de «Registrar el consumo de la sesión orquestadora al cerrar el tramo»; el resto lo cubre FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129)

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
    "at": "2026-11-29T15:48:26.420Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T16:40:33.720Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
