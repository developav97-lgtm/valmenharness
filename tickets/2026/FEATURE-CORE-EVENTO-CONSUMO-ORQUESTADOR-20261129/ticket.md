---
schema_version: 2
id: FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129
title: Evento de consumo del orquestador separado del consumo de los tickets
type: FEATURE
module: CORE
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

# FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129

## Solicitud original

Parte del sprint: Base independiente. `journey plan --tramos` parte la feature sin romper dependencias, el registro acepta el consumo del orquestador como dato aparte y el worktree se retira al integrar, con `worktree prune` en vista previa.
- R-CONS-002: El consumo del orquestador NO DEBE sumarse al de los tickets
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El consumo del orquestador NO DEBE sumarse al de los tickets
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-CONS-002: lo cubre FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 (Registrar el consumo de la sesión orquestadora al cerrar el tramo)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el dato, no el comando. Este ticket define y persiste el evento de consumo de una sesión orquestadora como registro de la jornada —clase propia, sin `ticketId`, con jornada, tramo, referencia de sesión, modelo, entrada, salida, lectura y escritura de caché, fuente y, si no hay números, el motivo `manual:`—, con su validación, su escritura append-only y su lectura por jornada, y garantiza que ninguna suma de consumo por ticket lo incluya. Leer la transcripción en `journey relevo --escribir` y mostrarlo en `journey report` es de FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129, que depende de este.
- Usuario o rol afectado: el PO que lee el costo de una corrida orquestada y la sesión orquestadora (o la administradora) que cierra un tramo.
- Comportamiento actual: el registro no tiene dónde guardar el consumo de la sesión orquestadora. Las únicas dos vías de consumo son por ticket: el bloque `## Consumo de IA` (`kind: ai-usage`, `packages/core/src/blocks.ts:426-470`) y las filas `journey-phase-transcript` de `fases.jsonl`, que llevan `ticketId` y el cierre convierte en entradas del ticket (`packages/engine/src/phase-transcripts.ts:27-35`, `:72-85`). Hoy la sesión orquestadora o no se mide o se declararía `manual:` en algún ticket.
- Comportamiento esperado: el consumo del orquestador queda en la jornada como evento aparte; `ticketValueReport`, el cierre y `transcripcionesDeFase` no lo ven, y una sesión registrada como orquestadora no se puede cargar con números en el `## Consumo de IA` de un ticket (R-CONS-002).

## Diagnóstico

Memoria consultada (`buscar_memoria` «consumo del orquestador jornada sesión que sirvió varios tickets manual reparto»): sin antecedente del orquestador. Precedentes citados: BUGFIX-ENGINE-CONSUMO-FIABLE-20261005 (una sesión con números es de un solo ticket, `tickets/2026/BUGFIX-ENGINE-CONSUMO-FIABLE-20261005/ticket.md:46`) e IMPROVEMENT-ENGINE-CONSUMO-SUBAGENTES-POR-TICKET-20261009 (consumo de subagentes por ticket).

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto con síntoma.
  - El historial de jornadas solo admite tres clases: `parseStoredLine` acepta `journey-closed` y `journey.created`/`journey.revised` y lanza «declara una clase de revisión inválida» ante cualquier otra (`packages/engine/src/journeys.ts:375-379`). Una línea nueva en `.valmen/journeys/events.jsonl` rompe `readJourneyLines` (`:187-211`) y con ella `readJourneys` (`:213`), que consumen al menos 12 módulos (ver consumidores). Además `assertRevisionSequence` (`:480-505`) y `isRevision` (`:182-184`) tratan todo lo que no es cierre como revisión.
  - No hay tipo ni validador para el consumo de una sesión sin ticket: `validateAiUsage` exige `kind: ai-usage` y vive en un bloque de ticket (`packages/core/src/blocks.ts:426-452`); `TokenCounts` separa entrada, escritura y lectura de caché y salida (`packages/engine/src/transcript-usage.ts:15-29`), pero solo lo usa la vía por ticket.
  - La guarda contra contar dos veces una sesión mira solo bloques de tickets (`sessionNumbersFound`, `packages/engine/src/append.ts:388-410`): no sabe de sesiones orquestadoras, así que nada impide cargar la sesión del orquestador con números a un ticket.
- Hipótesis pendientes (las decide el plan, con `valmen agent-decision`):
  - H1, dónde se guarda. (a) Nueva clase en `events.jsonl`: obliga a cambiar `parseStoredLine`, `assertRevisionSequence` y la proyección de `readJourneys`, y un binario anterior (otro worktree o `dist` sin reconstruir) deja de leer todas las jornadas; choca con la restricción de la feature «los registros append-only se leen igual» (`.valmen/features/orquestacion-tramos/feature.md:67`). (b) Archivo propio `.valmen/journeys/consumo.jsonl`: no toca el lector de jornadas, ya es unible al integrar porque `REGISTROS_POR_CARPETA` acepta `^\.valmen\/journeys\/[^/]+\.jsonl$` (`packages/engine/src/worktree-registros.ts:18-21`) y sigue el patrón de `fases.jsonl` (`packages/engine/src/journey-phases.ts:73`). Recomendación conservadora: (b).
  - H2, identidad del evento. La unión de registros deduplica y renumera solo líneas con `eventId` (`packages/engine/src/worktree-registros.ts:110-140`); una línea sin `eventId` se anexa sin renumerar el cursor. El evento debe llevar `eventId` estable (p. ej. jornada + tramo + sesión) para que repetir el registro del mismo tramo sea idempotente y dos ramas no lo dupliquen.
  - H3, dónde va el validador. `@valmen/core` es puro y sin disco salvo `fs.ts` (AGENTS.md, «Stack y arquitectura»); la forma y validación del evento encaja en core (como `validateAiUsage`), y la escritura con `MutationLock` y la lectura en engine (como `journeys.ts:152-180`). El módulo del ticket es CORE por eso; confirmarlo en el plan.
  - H4, guarda cruzada. Extender `sessionNumbersFound` (`packages/engine/src/append.ts:388`) para que también rechace una `session_reference` ya registrada como orquestadora de una jornada; el rechazo inverso (registrar como orquestadora una sesión ya cargada con números en un ticket) también aplica.
- Consumidores afectados: lectores de `readJourneys` que no deben cambiar —`packages/engine/src/journey-report.ts:287`, `journey-wave.ts:287`, `journey-plan.ts:169,175`, `journey-advance.ts:153,180-181`, `journey-handoff.ts:204`, `journey-selection.ts:73`, `journey-preparation.ts:392`, `journey-roadmap.ts:93`, `plan-approval-batch.ts:71,410`, `packages/cli/src/commands.ts:4475`, `packages/server/src/agentes.ts:533,545`— y `ultimaJornadaDelRegistro` (`journeys.ts:260-286`), que ya salta líneas sin `tickets`. Sumas por ticket que no deben verlo: `ticketValueReport` (`packages/engine/src/value.ts:175`), `transcripcionesDeFase` y `guardarConsumoDeFases` (`packages/engine/src/phase-transcripts.ts:72`, `:107`), `addAiUsage` (`packages/engine/src/append.ts:465`). Consumidor futuro: FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 (`journey relevo --transcript`, `journey report`).
- Archivos y flujo investigados: `packages/engine/src/journeys.ts` (completo), `packages/engine/src/transcript-usage.ts:1-60`, `packages/engine/src/phase-transcripts.ts:1-110`, `packages/engine/src/journey-phases.ts:1-75`, `packages/engine/src/worktree-registros.ts:1-140`, `packages/engine/src/append.ts:360-410`, `packages/engine/src/usage.ts:1-200`, `packages/engine/src/journey-report.ts:1-130`, `packages/core/src/blocks.ts:420-470`; spec `.valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md` y `tickets.yaml` (reparto de R-CONS-002). Pruebas vecinas: `tests/journeys.test.ts`, `tests/jornada-cerrada.test.ts`, `tests/consumo-fiable.test.ts`.
- Riesgos y compatibilidad: con H1(b) los registros existentes no cambian y un binario anterior ignora el archivo nuevo; con H1(a) el riesgo es romper la lectura de todas las jornadas en versiones anteriores. La guarda H4 puede rechazar un `add-ai-usage` que hoy pasa: solo si la sesión ya figura como orquestadora, caso que hoy no existe. Sin cambios en el contrato del ticket (`## Consumo de IA` mantiene sus claves exactas, `blocks.ts:431-447`).
- Impactos de sync, migración, Docker o despliegue: ninguno (registro local del harness en `.valmen/journeys/`; sin migración de datos existentes, sin contenedores ni despliegue).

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

- [ ] R-CONS-002: El consumo del orquestador NO DEBE sumarse al de los tickets (solo la parte de «Evento de consumo del orquestador separado del consumo de los tickets»; el resto lo cubre FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129)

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
    "at": "2026-11-29T15:48:25.471Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T15:55:40.089Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
