---
schema_version: 2
id: FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129
title: Registrar el consumo de la sesión orquestadora al cerrar el tramo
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

- Gate de plan y aprobación: pendiente — compuerta de plan con evaluador `cascade`; la aprobación es de la política por defecto o del PO, no del agente que planifica.
- Modo: harness completo (FEATURE de la feature orquestacion-tramos; toca motor y CLI en dos comandos).
- Alcance: banderas `--transcript <ruta>` y `--session-id <id>` de `journey relevo --escribir`, lectura de la transcripción de la sesión madre, registro del evento con `registrarConsumoDeOrquestador` y una sección de consumo en `journey report`. Exclusiones: la forma del evento, su validación y las guardas contra tickets (ya cerradas en FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129, sin cambios); la skill `corrida-orquestada` (DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129); el `## Consumo de IA` de los tickets, que no se escribe.
- Decisiones del agente que el plan aplica: D-001 (referencia = id de la madre; fuente = ruta), D-002 (reescritura con otros números: aviso y salida 0, sin anexar), D-003 (`manual:` solo con `--session-id` sin transcripción; `--transcript` malo falla sin escribir), D-004 (sección «7. Consumo del orquestador» con la suma de los tickets en línea aparte). Las ratifica la persona antes de cerrar.
- Pruebas existentes cuyo comportamiento cambia: ninguna. `tests/jornada-reporte.test.ts:276-293` fija la presencia y el orden de las seis secciones, y la séptima va después, así que sigue igual; `tests/journey-relevo.test.ts` corre sin las banderas nuevas y su salida («Relevo del tramo N escrito en …», `packages/cli/src/commands.ts:4696`) no cambia en ese caso. No hay versiones de skills fijadas en pruebas que este cambio toque.
- Pasos ordenados:
  1. Prueba primero: `tests/relevo-consumo.test.ts` (nuevo), con el patrón de proyecto de `tests/journey-relevo.test.ts:35-120` (jornada en `events.jsonl`, feature con `tickets.yaml`, tickets con `writeFixtureTicket`, git falso) y un `home` temporal con `.claude/projects/<proyecto>/<madre>.jsonl` escrito con los ayudantes de `tests/helpers/claude.js` (`mensajeDelAsistente`), con `usage` conocido (entrada, salida, lectura y escritura de caché) y un mensaje repetido por `message.id`; los tickets de la jornada traen una entrada con números en `## Consumo de IA`. Se corre y se ve en rojo (C1–C14).
  2. `packages/engine/src/transcript-usage.ts`: `resolveSessionTranscript({ transcript?, sessionId?, home? })` nuevo junto a `resolveSubagentTranscript` (`transcript-usage.ts:168`). Con `--transcript` acepta un archivo `<…>/<id>.jsonl` que no está bajo `subagents/` y que existe; la forma `…/subagents/agent-<id>.jsonl` se rechaza con un mensaje que dice que es de un subagente (C6, C7). Con `--session-id` valida el identificador con `IDENTIFICADOR` (`transcript-usage.ts:151`) y busca `<home>/.claude/projects/*/<id>.jsonl`; con exactamente una devuelve `{ path, sessionId }`, con cero devuelve `{ path: null, sessionId, motivo }` (D-003) y con varias falla nombrándolas. Las dos juntas fallan (C8).
  3. `packages/engine/src/journey-relevo.ts`: `registrarConsumoDelTramo({ project, journeyId, tramo, transcripcion, ahora? })` nuevo, que con la ruta lee el archivo y llama a `usageFromTranscript` (`transcript-usage.ts:56`) y arma la entrada de `registrarConsumoDeOrquestador` (`packages/engine/src/journey-usage.ts:67`) con `model = mainModel`, los cuatro contadores de `total`, `sessionReference` = id de la madre y `source` = ruta (D-001, C1–C4); sin ruta, contadores en `null` y `source = "manual: <motivo>"` (C5). Si `registrarConsumoDeOrquestador` falla porque el `eventId` ya existe con otros números (`journey-usage.ts:93-99`), devuelve `{ appended: false, aviso }` en vez de lanzar (D-002, C10); con los mismos números es idempotente (C9). Corre fuera del `MutationLock` de `escribirRelevo` (`journey-relevo.ts:387`): el candado no es reentrante (`packages/core/src/fs.ts:182-211,234-241`) y `registrarConsumoDeOrquestador` toma el suyo (`journey-usage.ts:71`).
  4. CLI: `packages/cli/src/command-table.ts:367-370` suma `--transcript` y `--session-id` a `conValor` de `relevo`; `journeyRelevoCommand` (`packages/cli/src/commands.ts:4662`) las rechaza con `--leer` (C8) y, con `--escribir`, primero resuelve la transcripción con `resolveSessionTranscript` (un error ahí sale antes de escribir nada: C6, C7), después llama a `escribirRelevo` (el tramo es reescribible) y al final a `registrarConsumoDelTramo` con el `tramo` que devolvió (el consumo es append-only y va último). La salida suma una línea «Consumo del orquestador del tramo N: …» o el aviso de D-002. `packages/cli/src/main.ts:293` actualiza la línea de ayuda con las dos banderas. Sin ninguna de las dos, el flujo es el de hoy (C14).
  5. `packages/engine/src/journey-report.ts`: `ReporteDeJornada` gana `consumo: { tramos: OrchestratorUsageEvent[]; tickets: { entradas: number; totalTokens: number | null } }`; `armarReporteDeJornada` (`journey-report.ts:282`) lee `consumoDeOrquestador(project, journeyId)` (`journey-usage.ts:122`) y suma `total_tokens` del bloque `Consumo de IA` de los tickets de la jornada que ya parsea; `renderReporteDeJornada` (`journey-report.ts:370`) añade al final «7. Consumo del orquestador»: una línea por evento `- tramo N · <modelo>: entrada X, salida Y, lectura de caché Z, escritura de caché W (fuente)` o `- tramo N: manual: <motivo>`, o «sin dato» sin eventos, y una línea aparte `- tickets de la jornada (aparte, sin el orquestador): T tokens en E entradas` (D-004, C12, C13). Sigue siendo de solo lectura (C16).
  6. Verde y refactor: `npx vitest run tests/relevo-consumo.test.ts`, las regresiones `npx vitest run tests/journey-relevo.test.ts`, `npx vitest run tests/jornada-reporte.test.ts` y `npx vitest run tests/consumo-orquestador.test.ts`, y `npx tsc --build tsconfig.build.json`; prueba funcional en el worktree con `node packages/cli/dist/main.js journey relevo --journey <JOR> --escribir --session-id <id>` sobre una jornada de prueba, sin commitear lo generado (C1–C18).
- Impactos declarados: sincronización, migración y contenedores: ninguno (`sync_impact`, `migration_impact` y `docker_impact` en `false`); el cambio lee una transcripción local y anexa a un JSONL de la jornada que ya existe como formato.
- Tamaño previsto: unas 560 líneas (200 de producción, 360 de pruebas), 18 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`, `.valmen/config.yaml:33`).
- Rollback (obligatorio): revertir el commit del ticket: las dos banderas, `resolveSessionTranscript`, `registrarConsumoDelTramo` y la sección 7 desaparecen y `journey relevo` y `journey report` vuelven a su salida actual. Las líneas ya anexadas a «consumo.jsonl» de la jornada quedan como historial append-only y ningún lector las suma a un ticket.

## Criterios de aceptación

- [x] C1. R-CONS-001: `journey relevo --escribir --transcript <ruta>` anexa un evento del tramo con los contadores «entrada, salida, lectura de caché, escritura de caché» leídos de la transcripción
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C2. R-CONS-001: el evento lleva como modelo el principal de la transcripción
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C3. R-CONS-001: el evento lleva la ruta de la transcripción como fuente (D-001)
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C4. R-CONS-001: con `--session-id <id>`, el evento lleva los números de `<home>/.claude/projects/<proyecto>/<id>.jsonl`
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C5. R-CONS-001: con `--session-id` sin transcripción encontrada, el evento queda sin contadores, con fuente `manual: <motivo>` (D-003)
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C6. `--transcript` con la forma de un subagente falla sin escribir `tramo-<N>.json`
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C7. `--transcript` con una ruta que no existe falla sin escribir `tramo-<N>.json`
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C8. `--transcript` junto con `--session-id` sale con código de esquema
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C9. Escribir dos veces el relevo del mismo tramo con la misma transcripción deja una sola línea de consumo
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C10. Reescribir el tramo con la transcripción crecida sale con 0 avisando que el tramo ya tiene su medición (D-002)
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C11. R-CONS-002: después de registrar el consumo del tramo, cada `ticket.md` de la jornada conserva sus bytes
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C12. R-CONS-002: `journey report` de una jornada con dos tramos medidos muestra una línea de consumo por tramo en «7. Consumo del orquestador»
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C13. R-CONS-002: la sección 7 muestra el consumo de los tickets en una línea aparte cuyo total no incluye el del orquestador (D-004)
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C14. Regresión de `journey relevo --escribir` sin las banderas nuevas: no crea el archivo de consumo de la jornada
      <!-- test: npx vitest run tests/relevo-consumo.test.ts -->
- [x] C15. Regresión de `journey relevo`: su suite sigue en verde
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C16. Regresión de `journey report`: su suite sigue en verde con las seis secciones
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C17. Regresión del evento de consumo del orquestador: su suite sigue en verde
      <!-- test: npx vitest run tests/consumo-orquestador.test.ts -->
- [x] C18. El monorepo compila sin errores de tipos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado: `resolveSessionTranscript` (`packages/engine/src/transcript-usage.ts`), `registrarConsumoDelTramo` (`packages/engine/src/journey-relevo.ts`), banderas `--transcript` y `--session-id` de `journey relevo --escribir` (`packages/cli/src/commands.ts`, `command-table.ts`, `main.ts`) y la sección «7. Consumo del orquestador» (`packages/engine/src/journey-report.ts`). `occurredAt` del evento = última marca de la transcripción (hace idempotente reescribir con la misma transcripción). `main.ts` se reformateó con Prettier (el formato ya estaba desviado). Pruebas nuevas: `tests/relevo-consumo.test.ts`, vistas en rojo antes de implementar.

## Pruebas

- Directorio: raíz del worktree del ticket.
- `npx vitest run tests/relevo-consumo.test.ts`: 13 pruebas pasan.
- `npx vitest run tests/journey-relevo.test.ts`: pasan.
- `npx vitest run tests/jornada-reporte.test.ts`: pasan.
- `npx vitest run tests/consumo-orquestador.test.ts`: pasan.
- `npx tsc --build tsconfig.build.json`: sin errores.
- Validación manual: ninguna.

- Resultado del PO: Apruebo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "commit:00728cac95eb02c44d2ed33ed1ee2e366e811676",
    "environment": "local, checkout principal: contrato de Pruebas, E2E por CLI y suite completa en 9aa86173",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.",
    "reference": "commit:9aa86173e5c29d6318efeab6cc7b3068f584a68d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log",
    "reference": "commit:903f39afa2b9f8440203ff8f9da43f331d3fcb7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores",
    "reference": "worktree:sha256:39061138879241efe6c7d28c654d4c0f1ff2b0788122a72b7e3d04030b9671af",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/journey-relevo.ts",
      "packages/engine/src/journey-report.ts",
      "packages/engine/src/transcript-usage.ts",
      "tests/relevo-consumo.test.ts"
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
    "date": "2026-11-29",
    "technical_summary": "Registrar el consumo de la sesión orquestadora al cerrar el tramo; detalle en Plan e Implementación del ticket",
    "functional_summary": "Registrar el consumo de la sesión orquestadora al cerrar el tramo",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "none"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aa42e2d59ab5240cb",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aa42e2d59ab5240cb, leído de su transcripción. claude-opus-5-5: entrada 86, escritura de caché 124040, lectura de caché 5003358, salida 29654. El total incluye la caché leída.",
    "input_tokens": 124126,
    "output_tokens": 29654,
    "total_tokens": 5157138,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aa42e2d59ab5240cb",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a7dd62fd820f8b0a3",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a7dd62fd820f8b0a3, leído de su transcripción. claude-sonnet-5-5: entrada 58, escritura de caché 114646, lectura de caché 3577184, salida 23102. El total incluye la caché leída.",
    "input_tokens": 114704,
    "output_tokens": 23102,
    "total_tokens": 3714990,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a7dd62fd820f8b0a3",
    "confidence": "high",
    "id": "CONSUMO-002"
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:49.448Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué referencia de sesión y qué fuente lleva el evento de consumo del tramo?\",\"eleccion\":\"sessionReference = id de la sesión madre (nombre del archivo sin .jsonl); source = ruta absoluta de la transcripción leída\",\"alternativas\":[\"source claude:<id>\",\"sessionReference = ruta\"],\"criterio\":\"La spec pide la ruta como fuente; el id de la madre es la misma referencia que usa add-ai-usage con claude: y no choca con <madre>/agent-<id> de los subagentes\",\"fuente\":\".valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md:13-16; packages/engine/src/append.ts:1147-1150; packages/engine/src/transcript-usage.ts:160\",\"reversion\":\"Cambiar los dos campos en registrarConsumoDelTramo; los eventos ya anexados quedan con la forma anterior\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:49.976Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué pasa si el relevo del mismo tramo se reescribe con la misma sesión y otros números?\",\"eleccion\":\"El relevo se reescribe igual; el consumo no se vuelve a anexar y la salida avisa que el tramo ya tiene su medición (salida 0). Con los mismos números es idempotente sin aviso\",\"alternativas\":[\"fallar con EXIT_INVARIANT\",\"anexar un segundo evento\"],\"criterio\":\"consumo.jsonl es append-only y su eventId es jornada+tramo+sesión; tramo-N es reescribible a propósito: fallar castigaría un relevo legítimo. Opción conservadora y reversible\",\"fuente\":\"packages/engine/src/journey-usage.ts:93-99; packages/engine/src/journey-relevo.ts:9-10\",\"reversion\":\"Convertir el aviso en error en journeyRelevoCommand\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:50.435Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cuándo se registra un evento manual: sin números?\",\"eleccion\":\"Solo con --session-id cuya transcripción no se encuentra: evento manual: con el motivo y el id como referencia. Sin --transcript ni --session-id no se registra nada; --transcript con ruta inexistente o de subagente falla sin escribir\",\"alternativas\":[\"manual: en cada --escribir sin banderas\",\"bandera --sin-transcripcion <motivo>\"],\"criterio\":\"Mantiene journey relevo sin banderas igual que hoy (regresión) y no anexa un manual: en cada reescritura; una ruta explícita equivocada es un error del que llama\",\"fuente\":\".valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md:13-16; packages/engine/src/transcript-usage.ts:184-193\",\"reversion\":\"Agregar la bandera alternativa sin tocar los eventos ya escritos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:50.886Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo muestra journey report el consumo del orquestador separado del de los tickets?\",\"eleccion\":\"Una séptima sección «7. Consumo del orquestador» tras la sexta: una línea por tramo con modelo, entrada, salida, lectura y escritura de caché y fuente, y una línea aparte con la suma de total_tokens del ## Consumo de IA de los tickets de la jornada, sin sumarlas\",\"alternativas\":[\"meterlo en la sección 6\",\"línea en la cabecera\"],\"criterio\":\"No mezcla el dato con las seis secciones de R-COR-007 y no rompe tests/jornada-reporte.test.ts:276-293, que fija presencia y orden de las seis\",\"fuente\":\"packages/engine/src/journey-report.ts:370-456; tests/jornada-reporte.test.ts:276-293\",\"reversion\":\"Quitar la sección 7 de renderReporteDeJornada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:58.087Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T16:52:11.410Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan respalda las cinco proposiciones. Cubre C1–C18 con pasos y pruebas concretas, responde a las causas y a las hipótesis del diagnóstico, y conserva la salida de `journey relevo` y `journey report` cuando no se usan las banderas nuevas.\",\"planHash\":\"sha256:bd365d31caa1bf350c7ac40ee1ad8cdf019c69a2e1a7957aff9435e959a7728c\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129-plan-1\",\"receiptStateHash\":\"sha256:d834b121c3e8d5824ce4653b21eacad40826c1f4ebb84e2ba8a9e1f15148073d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T16:52:22.100Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:bd365d31caa1bf350c7ac40ee1ad8cdf019c69a2e1a7957aff9435e959a7728c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T16:52:22.100Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T16:52:51.286Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T16:56:58.860Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T17:00:24.202Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":761,\"borradas\":40,\"total\":801,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/journey-relevo.ts\",\"packages/engine/src/journey-report.ts\",\"packages/engine/src/transcript-usage.ts\",\"tests/relevo-consumo.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:52.200Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T17:40:51.924Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:20.348Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:49.028Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:49.338Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:50.934Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:51.303Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:51.841Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:52.136Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:52.448Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:52.713Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:03.144Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
