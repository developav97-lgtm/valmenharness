---
schema_version: 2
id: FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023
title: Evento explícito de jornada cerrada que se suma al registro sin reescribirlo
type: FEATURE
module: ENGINE
workflow_status: closed
qa_status: approved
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

# FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023

## Solicitud original

Parte del sprint: Las piezas del motor y de las compuertas, cada una verificable sola. Analysis y qa-mechanical sin REVIEW espurio, evento de cierre de jornada, nombre en fecha local con los heredados, cierre sin puntos en verified, reporte final armado por el motor y tope de tamaño al descomponer.
- R-LIM-001: La jornada DEBE cerrarse con un evento explícito
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La jornada DEBE cerrarse con un evento explícito
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el motor (`packages/engine`) y el comando `valmen journey handoff` (`packages/cli`). Generar el parte de una jornada anexa al final de `.valmen/journeys/events.jsonl` un evento `journey-closed` de esa jornada; el lector del historial lo acepta, la proyección de jornadas expone que la jornada está cerrada y `jornadaVigente()` lo respeta. Fuera: la vista Corrida y `/api/journeys` (los consume `BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023`, que depende de este), el paso «Cerrar» de la skill (`IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023`) y el nombre en fecha local (`FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023`).
- Usuario o rol afectado: el orquestador de la corrida (cierra la jornada con `journey handoff`), el PO que lee la vista Corrida, y los lectores del motor que eligen la jornada vigente (`journey advance`, `journey plan`, `journey ola`).
- Comportamiento actual: no existe un cierre de jornada, ni evento ni comando (revisión de corridas del 19 al 23-oct, `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:107-108`). `journey handoff` solo anexa a `handoffs.jsonl` y deja `events.jsonl` intacto; la jornada «vigente» se deduce de la fecha UTC del día o de la más reciente con tickets sin cerrar, y cuando todo se cerró y el día cambió no hay vigente (`null`).
- Comportamiento esperado (R-LIM-001, `.valmen/features/corrida-autonoma/spec/s5-limpieza/spec.md:6-19`): tras `valmen journey handoff --id JOR-…`, `events.jsonl` termina con `journey-closed` de esa jornada, y esa jornada no deja de ser la vigente hasta que haya otra. Un `events.jsonl` sin ningún `journey-closed` se lee exactamente como hoy.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - El historial de jornadas solo conoce dos clases de línea: `JourneyRevisionKind = "journey.created" | "journey.revised"` (`packages/engine/src/journeys.ts:36`). No hay tipo ni función para un cierre.
  - El lector rechaza cualquier otra clase: `parseStoredRevision` lanza «declara una clase de revisión inválida» si `kind` no es una de las dos (`packages/engine/src/journeys.ts:282-285`), exige `tickets` no vacío vía `assertInput` (`journeys.ts:298`, `:320-321`) y `readJourneyRevisions` exige cursores consecutivos desde 1 (`journeys.ts:131-137`) y una secuencia creada→revisada (`journeys.ts:357-374`). Hoy, anexar a mano una línea `journey-closed` tumba a todos los lectores con una excepción.
  - El parte no escribe en el historial: `armarParteDeJornada` es de solo lectura (`packages/engine/src/journey-handoff.ts:197-265`) y `guardarParteDeJornada` anexa solo a `handoffs.jsonl`, bajo `MutationLock` y con deduplicación por huella (`journey-handoff.ts:313-335`); el comando los llama en `packages/cli/src/journey-handoff.ts:96-97`. El comentario de cabecera lo declara: «anexa una línea a `.valmen/journeys/handoffs.jsonl` (append-only) y nada más» (`packages/engine/src/journey-handoff.ts:6-7`).
  - `jornadaVigente()` decide sin ningún cierre: la del día UTC si existe; si no, la más reciente con tickets sin cerrar; si no, `null` (`packages/engine/src/journey-advance.ts:107-119`, con `jornadaDelDia` en `:84-86`).
  - Una prueba existente fija hoy el comportamiento contrario: `tests/jornada-handoff.test.ts:467` («C16: los ticket.md y events.jsonl quedan byte a byte iguales») compara `events.jsonl` antes y después de `journey handoff`. Con R-LIM-001 esa prueba se pone en rojo por diseño: el plan debe declarar que el pedido cambia a propósito ese comportamiento (solo la mitad de `events.jsonl`; la de `ticket.md` se conserva) y citarla, según la regla de pruebas existentes de `AGENTS.md`.
- Hipótesis pendientes (las decide el plan, con `valmen agent-decision` si hace falta):
  - Nombre de la clase: la spec dice `journey-closed` literal (guion), y el historial usa punto (`journey.created`, `journey.revised`; `journeys.ts:36`). Se propone respetar el literal de la spec, que es lo que lee el ticket dependiente de la vista; el plan lo fija.
  - Forma de la línea: `kind`, `journeyId`, `occurredAt`, `projectId`, `receivedAt` y `cursor` consecutivo (lo exige el lector, `journeys.ts:131-137`; la unión de worktrees cubre `.valmen/journeys/*.jsonl`, `packages/engine/src/worktree-registros.ts:16-19`, pero solo renumera el cursor de líneas con `eventId`, `:116-137`, que las de jornadas no llevan, igual que hoy), sin `tickets`, para que `ultimaJornadaDelRegistro` la salte sin cambios (`journeys.ts:185`).
  - Idempotencia: repetir el parte sin cambios no debe anexar otro cierre (como la huella en `journey-handoff.ts:321-322`); se cierra una vez por jornada. Por comprobar en el plan qué pasa con un parte repetido tras un cambio de estado.
  - Cuándo se cierra: la spec dice «generar el parte añade» sin condición, y su escenario parte de una jornada con todos los tickets cerrados. Un parte con tickets aún en `awaiting_user_tests` también cerraría la jornada; el plan decide si basta con generar el parte o si exige algo más, sin inventar requisitos fuera de la spec.
  - Revisión tras el cierre: `reviseJourney` sobre una jornada cerrada (por ejemplo, `journey plan` el mismo día, `journey-plan.ts:152-153`) dejaría `events.jsonl` sin terminar en el cierre. El plan decide si una revisión posterior reabre la jornada o se rechaza.
  - Semántica de «vigente»: «no deja de ser la vigente hasta que haya otra» implica que una jornada cerrada con todo `closed` sigue devolviéndose aunque cambie el día, donde hoy `jornadaVigente` devuelve `null` (`tests/avance-jornada.test.ts:282-297` lo fija sin evento; ese caso debe seguir igual). Por confirmar en el plan cómo afecta a los tres llamadores que hoy reciben `null` en ese caso.
- Consumidores afectados:
  - De `readJourneyRevisions` / `readJourneys` (todos lanzarían con una línea `journey-closed` si el lector no cambia): `packages/engine/src/journey-advance.ts:112`, `:133-134`; `journey-plan.ts:153`, `:157`; `journey-wave.ts:205`; `journey-roadmap.ts:89` (de ahí `GET /api/journeys` en `packages/server/src/server.ts:1102-1105` y la herramienta MCP en `packages/mcp/src/tools.ts:2715`); `journey-handoff.ts:203`; `plan-approval-batch.ts:71`, `:410`; `journey-preparation.ts:388`; `journey-selection.ts:72`; `packages/cli/src/commands.ts:4347`.
  - De `jornadaVigente`: `journey-advance.ts:131` (`avanzarJornada`), `journey-plan.ts:156` (herencia de pendientes de `armarJornada`), `journey-wave.ts:206` (`calcularOlaDeJornada`) y `packages/cli/src/commands.ts:3157` (`journey advance`).
  - El vigilante de avisos lee el historial sin validar con `ultimaJornadaDelRegistro` (`packages/engine/src/journeys.ts:171-197`, llamado en `packages/cli/src/hermes.ts:843`): salta líneas sin `tickets`, así que no cambia.
  - Pruebas que fijan el comportamiento actual: `tests/jornada-handoff.test.ts:467` (C16, se pone en rojo por diseño), `tests/avance-jornada.test.ts:259-297` (`jornadaVigente` sin evento; deben seguir verdes), `tests/journeys.test.ts`, `tests/journey-roadmap.test.ts`, `tests/journey-wave.test.ts`, `tests/journeys-api.test.ts` y `tests/vigilante-jornada.test.ts` (deben seguir verdes).
- Archivos y flujo investigados: `valmen journey handoff --id` → `journeyHandoffCommand` (`packages/cli/src/journey-handoff.ts:48-126`) → `armarParteDeJornada` + `guardarParteDeJornada` (`packages/engine/src/journey-handoff.ts:198-335`) → `handoffs.jsonl`. El historial: `createJourney`/`reviseJourney` → `appendJourneyRevision` bajo `MutationLock` (`packages/engine/src/journeys.ts:95-244`), anexo con `O_APPEND` y `fsync` (`journeys.ts:246-261`); lectura `readJourneyRevisions` → `parseStoredRevision` (`journeys.ts:113-142`, `:263-314`) → proyección `readJourneys` (`journeys.ts:145-163`) → `jornadaVigente` (`journey-advance.ts:111-119`). Registro real: `.valmen/journeys/events.jsonl` (26 líneas, todas `journey.created`/`journey.revised`). Memoria: `valmen memory search` con «jornada vigente evento cerrada handoff parte» y «journey events.jsonl jornadaVigente» no devolvió nada sobre este tema (AP-006, AP-007, AP-009, AP-012, AP-013, AP-014 tratan de compuertas y autonomía).
- Riesgos y compatibilidad:
  - Binarios anteriores: un motor sin este cambio (un servidor `valmen serve` levantado antes de recompilar, otro worktree con un build viejo) lanzaría «clase de revisión inválida» al leer un `events.jsonl` con `journey-closed` (`journeys.ts:283-285`), y `/api/journeys` respondería error hasta recompilar. Es el precio de escribir el evento en `events.jsonl`, como pide la spec; se mitiga con la recompilación al integrar y se declara en la entrega.
  - Append-only: el cierre se anexa con el mismo mecanismo (`MutationLock` + `O_APPEND` + cursor consecutivo); no reescribe ni reordena líneas anteriores. La unión de registros al integrar worktrees ya cubre `.valmen/journeys/*.jsonl` (`worktree-registros.ts:16-19`) pero no renumera cursores de líneas sin `eventId` (`:116-123`): dos ramas que anexan a `events.jsonl` a la vez quedan con cursores repetidos, limitación que ya existe hoy con `journey.created`/`journey.revised` y que este ticket no cambia (en la corrida, el orquestador es el único que corre `journey handoff`, en el checkout principal).
  - Registro anterior: sin ningún `journey-closed`, la lectura y `jornadaVigente` deben dar lo mismo que hoy (escenario 2 de R-LIM-001); se fija con prueba.
  - Prueba existente C16 (`tests/jornada-handoff.test.ts:467`): cambia a propósito; sin declararlo en el plan aprobado no se toca.
- Impactos de sync, migración, Docker o despliegue: ninguno. No toca sincronización, migraciones de base de datos ni contenedores; el formato de `events.jsonl` crece con una clase nueva y los registros previos se leen igual. Al integrar hay que recompilar (`npm run build`) para que el servidor y el CLI instalados lean la clase nueva.

## Plan

- Modo de trabajo: harness completo (FEATURE de una feature descompuesta, toca motor y CLI y cambia a propósito una prueba existente).
- Gate de plan y aprobación: compuerta `plan` con evaluador `cascade`; la aprobación la da la política por defecto del PO (`valmen approve-by-authorization`) si hay una autorización de aprobación vigente, o una persona.
- Alcance (R-LIM-001, desglosado en C1–C19): la clase `journey-closed` en el historial de jornadas, su escritura al generar el parte, su lectura en `readJourneys` y en `jornadaVigente`. Exclusiones: la vista Corrida y `/api/journeys` limitadas a la vigente (`BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023`), el paso «Cerrar» de la skill y `valmen cleanup` (`IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023`), la fecha local y los heredados (`FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023`).
- Decisiones del plan (registradas con `valmen agent-decision`; las ratifica la persona antes de cerrar):
  - D1 — La clase se llama `journey-closed`, literal de la spec (`.valmen/features/corrida-autonoma/spec/s5-limpieza/spec.md:8`), aunque las revisiones usen punto (`journeys.ts:36`): es lo que lee el ticket dependiente de la vista.
  - D2 — Generar el parte cierra la jornada sin otra condición, como dice la spec (`spec.md:8`); `--saved` no genera parte y no cierra, y una jornada que no existe falla antes de escribir (`journey-handoff.ts:206-211`).
  - D3 — Una revisión posterior al cierre reabre la jornada (deja de estar cerrada) en vez de rechazarse: `journey plan` del mismo día revisa la jornada (`journey-plan.ts:152-153`) y rechazarlo rompería un flujo vigente. Un parte posterior la vuelve a cerrar.
  - D4 — `jornadaVigente`: si existe la del día, esa (igual que hoy); si no, y la jornada creada más recientemente está cerrada, esa; si no, la regla de hoy (la más reciente con pendientes, o `null`). Así la cerrada «no deja de ser la vigente hasta que haya otra» (`spec.md:14`), y sin cierres el resultado es el de hoy.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/jornada-cerrada.test.ts` con un caso por criterio C1–C16 (registro en carpeta temporal, `createJourney`/`reviseJourney`, `journeyHandoffCommand` con `ahora` fijo, `jornadaVigente`, `readJourneys`, `readJourneyRevisions`, `readJourneyRoadmap`, `ultimaJornadaDelRegistro`), y modificar `tests/jornada-handoff.test.ts:467` (C17). Correr `npx vitest run tests/jornada-cerrada.test.ts tests/jornada-handoff.test.ts` y ver el rojo. (C1–C17)
  2. Cambio declarado de una prueba existente: `tests/jornada-handoff.test.ts:467` («C16: los ticket.md y events.jsonl quedan byte a byte iguales») describe el comportamiento que R-LIM-001 cambia a propósito. Se conserva la aserción de `ticket.md` byte a byte; la de `events.jsonl` pasa a «las líneas previas quedan iguales y la única línea nueva es un `journey-closed` de esa jornada». No se toca ninguna otra prueba existente. (C17)
  3. `packages/engine/src/journeys.ts`: tipo `JourneyClosure` (`kind: "journey-closed"`, `journeyId`, `occurredAt`, `projectId`, `receivedAt`, `cursor`), lector interno de todas las líneas que acepta las dos clases de revisión y el cierre, con cursores consecutivos sobre el conjunto y la secuencia «un cierre solo de una jornada creada antes» en `assertRevisionSequence`; `readJourneyRevisions` sigue devolviendo solo revisiones; `appendJourneyRevision` calcula el cursor sobre todas las líneas; `readJourneys` añade `closedAt` cuando el último hecho de la jornada es su cierre; nueva `cerrarJornada(project, { journeyId, occurredAt }, { receivedAt? })` bajo `MutationLock`, que anexa con `appendJsonLine` y devuelve `{ appended: false }` si la jornada ya está cerrada sin revisión posterior. (C1–C3, C5–C12, C14–C16)
  4. `packages/engine/src/journey-advance.ts:111-119` (`jornadaVigente`): la regla D4. (C13, C14)
  5. `packages/cli/src/journey-handoff.ts:96-104`: tras `guardarParteDeJornada`, llamar a `cerrarJornada` con `ahora()` e informar en la salida si la jornada quedó cerrada o ya lo estaba; actualizar el comentario de cabecera de `packages/engine/src/journey-handoff.ts:6-7` y `packages/cli/src/journey-handoff.ts:4-6`. (C1, C4, C9, C17)
  6. Verde y regresión: `npx vitest run tests/jornada-cerrada.test.ts`, las pruebas de jornadas existentes de C18 y `npx tsc --build tsconfig.build.json`. (C18, C19)
- Impactos declarados: ninguno de sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en `false`). El formato de `.valmen/journeys/events.jsonl` gana una clase; un motor anterior la rechaza al leer (`journeys.ts:283-285`), así que al integrar se recompila (`npm run build`) y se reinicia `valmen serve` si estaba levantado.
- Tamaño previsto: unas 380 líneas (100 de producción, 280 de pruebas), 19 criterios, contra `delivery-budget: 600`.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): `git revert` del commit del ticket y `npm run build`. Si ya se escribió algún `journey-closed` en un `events.jsonl` real, el motor revertido lo rechaza al leer; quitar esas líneas es editar un registro append-only y lo decide una persona, con copia previa del archivo. Mientras no se haya corrido `journey handoff` con el cambio, el revert basta.

## Criterios de aceptación

- [x] C1: Tras `journey handoff --id`, la última línea de `events.jsonl` es un `journey-closed` con el `journeyId` de esa jornada.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C2: Tras el cierre, las líneas previas de `events.jsonl` quedan byte a byte iguales.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C3: La línea de cierre lleva el cursor siguiente al de la última línea anterior.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C4: Repetir `journey handoff` sin una revisión intermedia no anexa otro `journey-closed`.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C5: `readJourneys` expone `closedAt` en una jornada cuyo último hecho es su cierre.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C6: Una revisión posterior al cierre deja la jornada sin `closedAt`.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C7: Un `journey handoff` posterior a esa revisión anexa un `journey-closed` nuevo.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C8: `readJourneyRevisions` no devuelve las líneas de cierre.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C9: Una jornada creada después de un cierre recibe el cursor consecutivo.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C10: El lector rechaza un `journey-closed` de una jornada que no se creó antes en el historial.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C11: `readJourneyRoadmap` lee sin error un registro que contiene un `journey-closed`.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C12: `ultimaJornadaDelRegistro` devuelve la jornada aunque la última línea del registro sea su cierre.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C13: Un día posterior, `jornadaVigente` devuelve la jornada cerrada aunque todos sus tickets estén cerrados.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C14: Creada otra jornada después del cierre, `jornadaVigente` devuelve la nueva.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C15: Sin ningún `journey-closed`, `jornadaVigente` devuelve `null` un día posterior cuando la última jornada no tiene pendientes.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts tests/avance-jornada.test.ts -->
- [x] C16: Sin ningún `journey-closed`, `readJourneys` no expone `closedAt` en ninguna jornada.
      <!-- test: npx vitest run tests/jornada-cerrada.test.ts -->
- [x] C17: `journey handoff` deja los `ticket.md` byte a byte iguales.
      <!-- test: npx vitest run tests/jornada-handoff.test.ts -->
- [x] C18: Las pruebas existentes de los comandos y lectores de jornadas que toca el cambio siguen en verde.
      <!-- test: npx vitest run tests/jornada-handoff.test.ts tests/avance-jornada.test.ts tests/journeys.test.ts tests/journey-roadmap.test.ts tests/journey-wave.test.ts tests/journeys-api.test.ts tests/vigilante-jornada.test.ts tests/jornada-diaria.test.ts tests/journey-selection.test.ts -->
- [x] C19: El monorepo compila con el cambio.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- Pruebas primero: `tests/jornada-cerrada.test.ts` (16 casos, C1–C16) y la modificación declarada de `tests/jornada-handoff.test.ts:467` (C16 de ese archivo, aprobada en el paso 2 del plan: la aserción de `ticket.md` se conserva byte a byte; la de `events.jsonl` pasa a «líneas previas iguales y una única línea nueva, `journey-closed` de esa jornada»). Vistas en rojo antes de implementar (15 fallos: `cerrarJornada is not a function` y el `events.jsonl` sin línea nueva).
- `packages/engine/src/journeys.ts`: `JourneyClosure`, `JOURNEY_CLOSED_KIND = "journey-closed"`, lector interno `readJourneyLines` (revisiones y cierres, cursor consecutivo sobre el conjunto, un cierre solo de una jornada creada antes), `readJourneyRevisions` devuelve solo revisiones, `appendJourneyRevision` numera el cursor sobre todas las líneas, `readJourneys` añade `closedAt` si el último hecho es el cierre, y `cerrarJornada` (bajo `MutationLock`, idempotente sin revisión intermedia).
- `packages/engine/src/journey-advance.ts`: `jornadaVigente` aplica D4 (la del día; si no, la creada más reciente si está cerrada; si no, la regla de antes).
- `packages/cli/src/journey-handoff.ts`: tras guardar el parte llama a `cerrarJornada` e informa si cerró o ya estaba cerrada; `--saved` no cierra. Comentarios de cabecera y texto de uso (`packages/cli/src/main.ts`) actualizados.
- Sin cambios en `ultimaJornadaDelRegistro` (salta líneas sin `tickets`, C12 lo fija) ni en `readJourneyRoadmap` (usa `readJourneys`, C11).
- Tamaño: unas 330 líneas de producción y prueba netas, dentro del tope `delivery-budget: 600`.
- Al integrar: `npm run build` y reiniciar `valmen serve` si estaba levantado (un motor anterior rechaza la clase nueva al leer).

## Pruebas

Directorio: raíz del worktree del ticket (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-evento-jornada-cerrada`), con `node_modules`. Ambiente: Node 24; sin servicios ni red (registro temporal por prueba).

- `npx vitest run tests/jornada-cerrada.test.ts tests/jornada-handoff.test.ts`: 2 archivos, 60 pruebas pasadas (C1–C17).
- `npx vitest run tests/jornada-handoff.test.ts tests/avance-jornada.test.ts tests/journeys.test.ts tests/journey-roadmap.test.ts tests/journey-wave.test.ts tests/journeys-api.test.ts tests/vigilante-jornada.test.ts tests/jornada-diaria.test.ts tests/journey-selection.test.ts tests/jornada-cerrada.test.ts`: 10 archivos, 147 pruebas pasadas (C15, C18).
- `npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts`: 45 pruebas pasadas (el texto de uso cambió).
- `npx tsc --build tsconfig.build.json`: sin salida (C19).
- `node packages/cli/dist/main.js gate qa-mechanical --id FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023 --evaluator command`: APPROVE.
- Validación manual: en un registro de prueba, `valmen journey handoff --id <JOR-…>` y comprobar que la última línea de `.valmen/journeys/events.jsonl` es un `journey-closed`; repetirlo no añade otra. No se corrió la suite completa: la corre el orquestador al integrar.
- Limitación: dos ramas que anexan a `events.jsonl` a la vez repiten cursores (límite previo, sin cambio).

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-10-24",
    "build_reference": "commit:58011e85138dfdf4ea05949fdb850d68902b37b3",
    "environment": "local, main 58011e85, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-10-24",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar y cerrar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-10-24",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-autonoma sobre una copia del repositorio con el CLI de main: siguiente paso pide E2E, reporte con 6 secciones, jornada en fecha local con UTC ya en 24-oct, parte que anexa journey-closed una sola vez, /api/journeys con la vigente y ?todas=1; salida en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "commit:17c5fd77628907f4b542729c593375bdf032d0b6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-10-24",
    "kind": "automated-test",
    "description": "npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "worktree:sha256:9c6c1731cca38acb1965687e9c92b51ea026b32ce72185fd0433c13654770577",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/journey-handoff.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/journey-advance.ts",
      "packages/engine/src/journeys.ts",
      "tests/jornada-cerrada.test.ts",
      "tests/journey-roadmap.test.ts",
      "tests/journey-wave.test.ts",
      "tests/journeys-api.test.ts",
      "tests/journeys.test.ts",
      "tests/vigilante-jornada.test.ts"
    ]
  }
]
```

## Retests

```json
[]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-10-24",
    "technical_summary": "journey handoff anexa journey-closed a events.jsonl una sola vez; readJourneys y jornadaVigente lo respetan; una revisión posterior reabre la jornada.",
    "functional_summary": "Generar el parte cierra la jornada de forma explícita y la cerrada sigue siendo la vigente hasta que haya otra.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Clase de evento nueva: un motor anterior la rechaza, hay que recompilar y reiniciar valmen serve."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-10-23",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión de subagente claude-sonnet-5-5 que implementó el ticket; no expone números de consumo.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación sin agregado de sesión",
    "confidence": "low",
    "id": "CONSUMO-001"
  }
]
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
    "at": "2026-10-23T22:43:26.320Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-23T23:31:45.382Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:04.005Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se llama la clase del evento de cierre en events.jsonl?\",\"eleccion\":\"journey-closed, literal de la spec\",\"alternativas\":[\"journey-closed\",\"journey.closed\"],\"criterio\":\"La spec y el ticket dependiente de la vista nombran journey-closed; seguir el texto de la spec evita traducir el nombre entre tickets\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s5-limpieza/spec.md:8; packages/engine/src/journeys.ts:36\",\"reversion\":\"Renombrar la constante antes de la primera escritura real; después, decide una persona\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:04.396Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Generar el parte cierra la jornada siempre o solo con todos sus tickets cerrados?\",\"eleccion\":\"Siempre que se genera el parte (no con --saved)\",\"alternativas\":[\"siempre al generar el parte\",\"solo con todos los tickets cerrados\"],\"criterio\":\"La spec dice que generar el parte añade el evento, sin condición; exigir más sería inventar un requisito\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s5-limpieza/spec.md:8\",\"reversion\":\"Añadir la condición en cerrarJornada; los cierres ya escritos se reabren con una revisión\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:04.757Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué pasa con una revisión de una jornada ya cerrada?\",\"eleccion\":\"La revisión la reabre; un parte posterior la vuelve a cerrar\",\"alternativas\":[\"reabrir\",\"rechazar la revisión\"],\"criterio\":\"journey plan del mismo día revisa la jornada del día; rechazarlo rompería un flujo vigente. Es la opción conservadora y reversible\",\"fuente\":\"packages/engine/src/journey-plan.ts:152-153\",\"reversion\":\"Rechazar la revisión en appendJourneyRevision si la jornada está cerrada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:05.110Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo respeta jornadaVigente el cierre?\",\"eleccion\":\"La del día si existe; si no, la jornada más reciente si está cerrada; si no, la regla de hoy\",\"alternativas\":[\"la más reciente cerrada sigue vigente\",\"el cierre la excluye de la vigente\"],\"criterio\":\"La spec pide que la cerrada no deje de ser la vigente hasta que haya otra, y que sin cierres el resultado sea el de hoy\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s5-limpieza/spec.md:14-19; packages/engine/src/journey-advance.ts:111-119\",\"reversion\":\"Quitar la rama del cierre en jornadaVigente\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:09.421Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-23T23:39:54.744Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan asigna a cada criterio C1–C19 un paso y una prueba, y las decisiones D1–D4 se apoyan en la spec y en líneas de código concretas. Los cambios al comportamiento existente están declarados (C17), y sin cierres el resultado es el de hoy. Hay una incertidumbre menor sobre C11 y C12: el plan no nombra cambios en el lector de `readJourneyRoadmap` ni en `ultimaJornadaDelRegistro`. Aun así el paso 3 los asigna al lector interno compartido y el paso 1 incluye pruebas para ambos.\",\"planHash\":\"sha256:e4c1265745ebf8c68530f1074ece3b95337b757d2de98d8eaabfb0a5386fb8ad\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261023-FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023-plan-1\",\"receiptStateHash\":\"sha256:1c0f0f6c269f5913f94ca9d7a7fbd94e4df7de9886c20aa95702cf9c1e1e9149\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-23T23:40:14.870Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:e4c1265745ebf8c68530f1074ece3b95337b757d2de98d8eaabfb0a5386fb8ad."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-23T23:40:14.870Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-23T23:40:33.383Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-23T23:43:25.727Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-23T23:44:13.289Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-23T23:44:53.085Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":400,\"borradas\":42,\"total\":442,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:07.675Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:12:59.564Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:44.007Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:44.443Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:44.891Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:45.142Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:45.386Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:45.595Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:45.806Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
