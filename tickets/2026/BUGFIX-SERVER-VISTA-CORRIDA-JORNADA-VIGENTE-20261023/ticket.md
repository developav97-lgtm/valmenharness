---
schema_version: 2
id: BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023
title: API de jornadas, vista Corrida y agentes limitados a la jornada vigente
type: BUGFIX
module: SERVER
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

# BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023

## Solicitud original

Parte del sprint: La jornada vigente y el siguiente paso de la jornada. La API, la vista Corrida y los agentes muestran solo la corrida en curso, y el motor pide el E2E, el cierre de la feature y el reporte.
- R-VIS-001: La API de jornadas DEBE devolver solo la jornada vigente por defecto
- R-VIS-002: La vista Corrida DEBE contar solo los tickets de la jornada vigente
- R-VIS-003: La lista de agentes NO DEBE mostrar subagentes de corridas anteriores
Depende de: FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La API de jornadas DEBE devolver solo la jornada vigente por defecto La vista Corrida DEBE contar solo los tickets de la jornada vigente La lista de agentes NO DEBE mostrar subagentes de corridas anteriores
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

- Alcance: la lectura de la corrida en Mission Control. Tres piezas de solo lectura: `GET /api/journeys` (servidor), `readJourneyRoadmap` (motor), el lector de subagentes `leerAgentesDeCorrida` (servidor) y la vista Corrida de `packages/server/web/index.html`. No cambia cómo se arma, avanza ni cierra una jornada, ni ningún archivo del registro.
- Usuario o rol afectado: el PO, que mira la vista Corrida (menú «Agentes», rutas `#/corrida`, `#/agentes` y `#/jornadas`) para seguir la corrida orquestada en curso; y el portafolio, que cuenta los agentes trabajando de cada proyecto.
- Comportamiento actual: la vista suma los tickets de todas las jornadas registradas y los subagentes de la última sesión con subagentes tocada en 24 h. Con el registro real de SaiOpenCloud (`.valmen/journeys/events.jsonl`, 26 revisiones) hay 9 jornadas (JOR-20261013 … JOR-20261023) que suman 125 filas, cuando la vigente, JOR-20261023, tiene 7; «Entregados», los seis indicadores y la escena pintan tickets cerrados de semanas pasadas. La sesión `ebc5f448-aa8b-4b4e-a3f8-eb87ca29484a` tiene 42 subagentes de las jornadas del 21 y el 22, se tocó el 23 y por eso es la que se lista.
- Comportamiento esperado: `GET /api/journeys` devuelve solo la jornada vigente (la que calcula `jornadaVigente()`, o la última si todas terminaron) y el histórico completo solo con `?todas=1` (R-VIS-001); los indicadores, «Entregados» y la escena de la vista Corrida cuentan solo los tickets de esa jornada (R-VIS-002); la lista de agentes no muestra subagentes de corridas anteriores aunque la sesión se haya reutilizado (R-VIS-003).

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  1. La API no filtra: `packages/server/src/server.ts:1102-1105` responde `readJourneyRoadmap(project)` sin argumentos, y `packages/engine/src/journey-roadmap.ts:71-73` no acepta jornada: proyecta `readJourneys(project)` entero en `journey-roadmap.ts:89`. El motor ya calcula la vigente en `jornadaVigente()` (`packages/engine/src/journey-advance.ts:124`; la spec la cita en `:111`, que es la línea anterior al cierre de jornadas de FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023), pero ni la API ni la vista la usan.
  2. La vista junta todas: `packages/server/web/index.html:10937` pide `/api/journeys` y `index.html:10948` hace `(jornadas?.journeys ?? []).flatMap((j) => j.tickets ?? [])`. De esas `filas` salen `kpisDeCorrida` (`index.html:10468`), `ticketsDeLaEscena` (`index.html:10463`) e `idsDeLaCorrida` (`index.html:10446`); como `ESTADOS_ENTREGADOS` incluye `closed` (`index.html:10397`), todo ticket cerrado de cualquier jornada queda en «Entregados» y en los indicadores.
  3. Los agentes no se acotan a la corrida: `sesionOrquestadora` elige la sesión con subagentes de mtime más reciente dentro de 24 h (`packages/server/src/agentes.ts:53` y `:476`) y `leerAgentesDeCorrida` emite una fila por cada `agent-*.jsonl` de esa sesión sin mirar la jornada (`agentes.ts:574` y el bucle de `:612`). Un subagente viejo sin notificación de fin queda `esperando` (más de 60 s sin eventos, `agentes.ts:539-549`) y cuenta como vivo en `agentesVivos` (`index.html:10402`). Además, `idsDeLaCorrida` (`index.html:10446-10451`) agrega a la corrida el ticket de cada agente, así que los subagentes viejos también meten sus tickets en «Entregados»: R-VIS-002 no se cumple sin R-VIS-003.
  Reproducción en solo lectura con datos reales: conteo de `events.jsonl` de SaiOpenCloud (9 jornadas, 125 filas, la última con 7) y `ls` de `~/.claude/projects/-Users-juanandrade-Desktop-ValMenTech-10-Proyectos-SaiOpenCloud/ebc5f448-aa8b-4b4e-a3f8-eb87ca29484a/subagents/` (42 `agent-*.jsonl`, sesión modificada el 2026-10-23 18:32).
  Memoria: `valmen memory search` con «jornada vigente vista Corrida journeys agentes» y «subagentes corridas anteriores» no trae nada de este síntoma (solo AP-003, AP-006, AP-007, AP-009, AP-012, AP-013, ajenos).
- Hipótesis pendientes:
  1. «Alta» de la jornada para R-VIS-003: `Journey.occurredAt` es el de la **última** revisión (`packages/engine/src/journeys.ts:226-235`), no el de la primera; con re-revisiones en el día (26 revisiones para 9 jornadas en SaiOpenCloud) usarlo escondería subagentes sin ticket arrancados antes de la re-revisión. El plan decide entre la primera revisión (hay que exponerla: `readJourneyLines` es privada, `journeys.ts:187`) y la última; se recomienda la primera.
  2. Hora de arranque de un subagente: `Lectura` solo guarda `ultimoEventoEn` (`agentes.ts:196-200`); hace falta el primer `timestamp` del transcript. Se confirma al implementar que el primer evento lo lleva en los transcripts reales.
  3. Sin jornada vigente (proyecto sin `events.jsonl` o sin `project` autorizado) el lector sigue como hoy, sin filtrar: es lo conservador y mantiene verdes las pruebas existentes del lector, que no registran jornadas (`tests/actividad-agentes.test.ts`, `tests/agentes-obsoletos.test.ts`).
  4. La fila de la sesión principal no es un subagente y R-VIS-003 no la nombra; el plan decide si se mantiene cuando todos los subagentes de la sesión quedan filtrados.
  5. El detalle plegado «Detalle de la jornada» (`index.html:11076`, `pintarDetalleDeJornadas` en `index.html:10334`) puede seguir mostrando todas (spec s2, R-VIS-002): el plan decide si lo pide con `?todas=1` o si muestra solo la vigente.
- Consumidores afectados (inventario con `grep -rn "api/journeys\|readJourneyRoadmap"` sobre `packages/`, `scripts/` y `tests/`, sin `dist/`):
  - `GET /api/journeys` tiene un solo consumidor de producción: la vista Corrida, `packages/server/web/index.html:10937` (los datos los usan `index.html:10948` y `pintarDetalleDeJornadas`, `index.html:10341` y `:10350`). Los módulos `packages/server/web/agentes/` y `packages/server/web/fuentes/` no lo piden. Ningún script (`scripts/`), vigilante ni la pasarela Hermes llama a la ruta: Hermes solo lista la herramienta MCP `ver_jornadas` (`packages/server/src/hermes.ts:182`). Tampoco lo citan los documentos, salvo la revisión que origina la feature (`docs/revision-corridas-saiopencloud-20261019-23.md:101`).
  - `readJourneyRoadmap` tiene tres consumidores de producción: la ruta (`packages/server/src/server.ts:1105`), la CLI `valmen execution journeys` (`packages/cli/src/execution.ts:55`, que pinta con `renderJourneys` en `:137`) y la herramienta MCP `ver_jornadas` (`packages/mcp/src/tools.ts:2715`).
  - `leerAgentesDeCorrida` lo consumen `GET /api/corrida/agentes` (`server.ts:1119-1140`), la cuenta del menú (`marcarPendientes`, `index.html:14368`) y el portafolio (`packages/server/src/portafolio.ts:172`). Con el filtro, el portafolio deja de contar subagentes viejos como trabajando.
- Archivos y flujo investigados: `packages/server/src/server.ts` (rutas `/api/journeys` y `/api/corrida/agentes`), `packages/engine/src/journey-roadmap.ts`, `packages/engine/src/journey-advance.ts` (`jornadaVigente`, `jornadaDelDia`), `packages/engine/src/journeys.ts` (`readJourneys`, `closedAt`), `packages/server/src/agentes.ts`, `packages/server/src/portafolio.ts`, `packages/server/web/index.html` (`vistaCorrida`, `kpisDeCorrida`, `idsDeLaCorrida`, `pintarDetalleDeJornadas`), `packages/cli/src/execution.ts`, `packages/mcp/src/tools.ts`; flujo: navegador → `vistaCorrida` → `/api/corrida/agentes` + `/api/journeys` + `/api/tickets` → `kpisDeCorrida`/escena/paneles. Pruebas que cubren el flujo: `tests/journeys-api.test.ts`, `tests/journey-roadmap.test.ts`, `tests/jornada-cerrada.test.ts`, `tests/vista-corrida.test.ts`, `tests/jornadas-progreso-pantalla.test.ts`, `tests/actividad-agentes.test.ts`, `tests/agentes-obsoletos.test.ts`, `tests/execution-mcp.test.ts`.
- Riesgos y compatibilidad: cambia la forma por defecto de `GET /api/journeys`, que pasa de N jornadas a 0 o 1. Por consumidor:
  - Vista Corrida (`index.html:10937`): tolera la vigente por defecto y no pasa `?todas=1`. Sigue pidiendo exactamente `/api/journeys`, porque `tests/reconexion-mc.test.ts:162`, `:168`, `:175` y `:188` cuentan las llamadas con `ruta === "/api/journeys"`. Una respuesta sin `vigente` (servidor anterior, o los dobles de las pruebas) se pinta con todas las jornadas, como hoy.
  - CLI `valmen execution journeys` (`execution.ts:55`) y MCP `ver_jornadas` (`tools.ts:2715`): no cambian. Llaman a `readJourneyRoadmap(project)` sin `journeyId` y siguen recibiendo el histórico. No pasan `?todas=1` porque no van por HTTP.
  - Ruta (`server.ts:1105`): es la única que cambia de comportamiento; `?todas=1` conserva el de hoy.
  - Dependencia nueva: `jornadaVigente()` lee los tickets del registro (`ticketsPendientesDeJornada`, `journey-advance.ts:105`), un coste por petición que ya paga el avance. `journey-advance.ts` no importa `journey-roadmap.ts`, así que no hay ciclo.
  - La función nueva `altaDeJornada` la usa el servidor, así que `scripts/exports-sin-uso.linea-base.json` no la recoge como exportación sin uso.
- Pruebas existentes que fijan el comportamiento actual (ninguna cambia a propósito: todas quedan como regresión sin editar):
  - Registran una sola jornada, que es la vigente por el respaldo «la última»: `tests/journeys-api.test.ts:54` (jornada `api`) y `tests/incremental-events-api.test.ts:211` (jornada `jornada-sse`).
  - Llaman al motor sin `journeyId`, como hoy: `tests/journey-roadmap.test.ts:95`, `:113`, `:187`, `:208`, `:217`, `:231` y `tests/jornada-cerrada.test.ts:166`.
  - Fijan la CLI y el MCP: `tests/execution-cli.test.ts:92` y `tests/execution-mcp.test.ts:45`; la lista de herramientas, en `tests/mcp-server.test.ts:249` y `:327` y en `tests/mcp-anotaciones.test.ts:57`.
  - Fija la ruta: `tests/api-rutas.test.ts:68`.
  - Son dobles de la vista que responden por `url.pathname` sin `vigente` (respaldo D2): `tests/vista-corrida.test.ts:190`, `:233`, `:259`, `:401`, `:455`, `tests/jornadas-progreso-pantalla.test.ts:71`, `tests/reconexion-mc.test.ts:107`, `:208`, `tests/vista-agentes-marco.test.ts:142`, `tests/vista-marco-responsivo.test.ts:186` y `tests/estado-publico-web.test.ts:206`.
  - El lector de agentes sin jornadas registradas (D5): `tests/actividad-agentes.test.ts` y `tests/agentes-obsoletos.test.ts`; el portafolio, `tests/portafolio.test.ts`.
  - Si alguna se pone en rojo, no se edita: se detiene la implementación y se reporta en el ticket.
- Impactos de sync, migración, Docker o despliegue: ninguno — lectura del registro y del transcript local, sin datos sincronizados, sin migraciones, sin contenedores ni despliegue.

## Plan

- Modo de trabajo: harness completo (BUGFIX de una feature descompuesta que toca motor, servidor y web; declarado por el registro de la feature).
- Gate de plan y aprobación: compuerta `plan` con evaluador `cascade`; la aprobación la da la política por defecto del PO (`valmen approve-by-authorization`) si hay una autorización de aprobación vigente, o una persona.
- Alcance (R-VIS-001 → C1–C5; R-VIS-002 → C6–C7; R-VIS-003 → C8–C13; compatibilidad de los consumidores → C14, C18, C19; compilación y revisión en el navegador → C15–C17): el filtro por jornada vigente en `GET /api/journeys`, en `readJourneyRoadmap`, en la vista Corrida y en `leerAgentesDeCorrida`. Exclusiones: cómo se elige la jornada vigente (`jornadaVigente`, ya cerrado en FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023), cómo se elige la sesión orquestadora (`sesionOrquestadora`, `packages/server/src/agentes.ts:444`), la CLI `valmen execution journeys` y la herramienta MCP `ver_jornadas`, que siguen devolviendo el histórico, y el siguiente paso de la jornada (FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023).
- Decisiones del plan (se registran con `valmen agent-decision` al aprobar; las ratifica la persona antes de cerrar):
  - D1 — La vigente se resuelve en el servidor: `jornadaVigente(project, new Date()) ?? readJourneys(project).at(-1)?.journeyId ?? null`, literal de la spec («la última si todas terminaron», `.valmen/features/corrida-autonoma/spec/s2-vista/spec.md:9-11`); `readJourneyRoadmap` solo gana `journeyId` opcional y sin él devuelve todas, así la CLI y el MCP no cambian.
  - D2 — La respuesta de `/api/journeys` declara `vigente` (el id o `null`), con y sin `?todas=1`; la vista toma solo la jornada con ese id y, si la respuesta no trae `vigente` (servidor anterior), usa todas como hoy. El detalle plegado pinta lo que llegó: la vigente. La vista no hace una segunda petición con `?todas=1` (la spec lo permite, no lo exige: `spec.md:26-27`).
  - D3 — El «alta» de la jornada es el `occurredAt` de su **primera** revisión, no el de la última que proyecta `readJourneys` (`packages/engine/src/journeys.ts:226-235`): una re-revisión en el día no esconde subagentes que ya trabajaban. Se expone con una función nueva y aditiva `altaDeJornada(project, journeyId)` en `journeys.ts`; el tipo `Journey` no cambia.
  - D4 — Un subagente se muestra si su ticket está en la jornada vigente o si su primer evento es igual o posterior al alta (`spec.md:36-37`). Sin hora de primer evento solo cuenta el ticket.
  - D5 — Sin `project` o sin jornadas registradas, el lector no filtra, como hoy (conservador y reversible).
  - D6 — La fila de la sesión principal se mantiene aunque se filtren todos sus subagentes: R-VIS-003 nombra solo subagentes y la principal es la sesión del PO.
- Pasos ordenados:
  1. Pruebas primero, en rojo (las pruebas existentes no se editan; el único archivo de pruebas nuevo es este): crear `tests/vista-corrida-jornada-vigente.test.ts` con tres bloques parametrizados, uno por regla: R-VIS-001 contra `handleApi("GET", "/api/journeys", …)` y `readJourneyRoadmap` sobre un registro temporal con nueve jornadas (`createJourney`, tickets de fixture: los de las ocho anteriores en `closed`, los 7 de la última en `in_progress`); R-VIS-002 con `ejecutarInterfaz` (`scripts/verificar-interfaz.mjs`) y una respuesta de `/api/journeys` con nueve jornadas y `vigente`; R-VIS-003 con `leerAgentesDeCorrida` y `handleApi("GET", "/api/corrida/agentes", …)` sobre un `home` temporal con una sesión de subagentes viejos y nuevos. Correr `npx vitest run tests/vista-corrida-jornada-vigente.test.ts` y ver el rojo. (C1–C13)
  2. `packages/engine/src/journey-roadmap.ts:71-108` (`readJourneyRoadmap`): opción `journeyId?: string`; con ella, `journeys` lleva solo esa jornada; sin ella, todas. (C4, C5)
  3. `packages/engine/src/journeys.ts`: `altaDeJornada(project, journeyId): string | null`, el `occurredAt` de la primera revisión de esa jornada leída con `readJourneyLines` (`journeys.ts:187`); se exporta ya por `export * from "./journeys.js"` de `packages/engine/src/index.ts`. (C11)
  4. `packages/server/src/server.ts:1102-1109` (`GET /api/journeys`): la vigente según D1; sin `?todas=1`, `readJourneyRoadmap(project, { journeyId })`; con `todas=1`, `readJourneyRoadmap(project)`; en los dos casos se añade `vigente`. (C1, C2, C3)
  5. `packages/server/src/agentes.ts`: `Lectura.primerEventoEn` (el menor `timestamp` del transcript, en `leerTranscript`, `agentes.ts:159-200`); en `leerAgentesDeCorrida` (`agentes.ts:574`), con `opciones.project`, calcular la vigente (D1, con `opciones.ahora`) y su alta (D3) y saltar en el bucle de `agentes.ts:612` el subagente que no cumple D4; sin jornada, D5. El portafolio (`packages/server/src/portafolio.ts:172`) hereda el filtro sin cambios. (C8–C13)
  6. `packages/server/web/index.html:10948` (`vistaCorrida`): `filas` sale de la jornada cuyo `journeyId` es `jornadas.vigente`, o de todas si la respuesta no trae `vigente` (D2). (C6, C7)
  7. Compatibilidad por consumidor, sin tocar su código: la vista mantiene la llamada exacta `api("GET", "/api/journeys")` de `index.html:10937`, y `packages/cli/src/execution.ts:55` y `packages/mcp/src/tools.ts:2715` quedan sin cambios. En `tests/vista-corrida-jornada-vigente.test.ts` se agregan las regresiones de la CLI (`executionCommand` `journeys --json`) y del MCP (`callTool` `ver_jornadas`) con dos jornadas registradas. Se corren las pruebas existentes del inventario de compatibilidad sin editarlas. (C14, C18, C19)
  8. Verde y regresión: `npx vitest run tests/vista-corrida-jornada-vigente.test.ts`, las pruebas existentes de C14 y `npx tsc --build tsconfig.build.json`; con el servidor levantado sobre SaiOpenCloud, revisar en el navegador el panel «Entregados» (C16) y la tabla de agentes (C17). (C14–C17)
- Impactos declarados: ninguno de sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en `false`). Solo cambia la lectura: `GET /api/journeys` deja de devolver el histórico por defecto (un cliente que lo quiera pasa `?todas=1`); al integrar se recompila (`npm run build`) y se reinicia `valmen serve` si estaba levantado.
- Tamaño previsto: unas 370 líneas (80 de producción, 290 de pruebas), 19 criterios, contra `delivery-budget: 600`.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): `git revert` del commit del ticket, `npm run build` y reiniciar `valmen serve`. No escribe en el registro ni en los transcripts: no hay datos que deshacer.

## Criterios de aceptación

- [x] C1: Con nueve jornadas registradas, cuya última tiene 7 tickets, `GET /api/journeys` devuelve una sola jornada, con esos 7 tickets.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C2: Con el mismo registro, `GET /api/journeys?todas=1` devuelve las nueve jornadas.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C3: La respuesta de `GET /api/journeys` declara en `vigente` el id de la jornada vigente.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C4: `readJourneyRoadmap` con `journeyId` devuelve solo esa jornada.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C5: `readJourneyRoadmap` sin `journeyId` devuelve todas las jornadas, como hoy.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts tests/journey-roadmap.test.ts -->
- [x] C6: Con ocho jornadas anteriores de tickets cerrados y una vigente de 7, el panel «Entregados» de la vista Corrida lista solo tickets de la vigente.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C7: Con ese mismo registro, la tarjeta «cerrados» de la vista Corrida cuenta solo los tickets de la vigente.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C8: Con una jornada vigente posterior a los 42 subagentes de una sesión tocada hoy, `GET /api/corrida/agentes` no devuelve ninguno de los 42.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C9: Un subagente cuyo ticket pertenece a la jornada vigente aparece aunque haya arrancado antes de su alta.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C10: Un subagente cuyo ticket no está en la jornada vigente aparece si arrancó después de su alta.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C11: Un subagente arrancado después de la primera revisión de la jornada vigente, pero antes de la última, aparece.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C12: Sin jornadas registradas, `leerAgentesDeCorrida` devuelve todos los subagentes de la sesión.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C13: La fila de la sesión principal se mantiene cuando se filtran todos sus subagentes.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C14: Las pruebas existentes del inventario de compatibilidad siguen en verde sin editarlas.
      <!-- test: npx vitest run tests/journeys-api.test.ts tests/incremental-events-api.test.ts tests/journey-roadmap.test.ts tests/jornada-cerrada.test.ts tests/execution-cli.test.ts tests/execution-mcp.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/api-rutas.test.ts tests/vista-corrida.test.ts tests/jornadas-progreso-pantalla.test.ts tests/reconexion-mc.test.ts tests/vista-agentes-marco.test.ts tests/vista-marco-responsivo.test.ts tests/estado-publico-web.test.ts tests/actividad-agentes.test.ts tests/agentes-obsoletos.test.ts tests/portafolio.test.ts tests/exports-sin-uso.test.ts -->
- [x] C15: El monorepo compila con el cambio.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C16: Con el registro real de SaiOpenCloud, el panel «Entregados» de la vista Corrida en el navegador lista solo tickets de JOR-20261023.
      <!-- verify: manual -->
- [x] C17: Con el registro real de SaiOpenCloud, la tabla de agentes de la vista Corrida en el navegador no lista subagentes de la sesión `ebc5f448-aa8b-4b4e-a3f8-eb87ca29484a`.
      <!-- verify: manual -->
- [x] C18: Con dos jornadas registradas, `valmen execution journeys --json` devuelve las dos.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts tests/execution-cli.test.ts -->
- [x] C19: Con dos jornadas registradas, la herramienta MCP `ver_jornadas` devuelve las dos.
      <!-- test: npx vitest run tests/vista-corrida-jornada-vigente.test.ts tests/execution-mcp.test.ts -->

## Puntos

```json
[]
```

## Implementación

Modo: harness completo, según el plan aprobado (D1–D6). Sin desvíos del plan.

Cambios:
- `packages/engine/src/journey-roadmap.ts`: `readJourneyRoadmap` acepta `journeyId` opcional; con él, `journeys` lleva solo esa jornada; sin él, todas (la CLI `valmen execution journeys` y el MCP `ver_jornadas` no cambian).
- `packages/engine/src/journeys.ts`: `altaDeJornada(project, journeyId)`, el `occurredAt` de la primera revisión de la jornada (D3); aditiva, el tipo `Journey` no cambia.
- `packages/server/src/agentes.ts`: `jornadaVigenteDelProyecto` (D1: `jornadaVigente(...) ?? última jornada ?? null`), `Lectura.primerEventoEn` y el filtro `esDeLaVigente` en `leerAgentesDeCorrida` (D4); sin `project`, sin jornadas o con historial ilegible no se filtra (D5); la fila de la sesión principal no se filtra (D6). El portafolio hereda el filtro sin cambios.
- `packages/server/src/server.ts`: `GET /api/journeys` devuelve solo la vigente y declara `vigente`; con `?todas=1` devuelve el histórico, también con `vigente` (D2).
- `packages/server/web/index.html` (`vistaCorrida`): `filas` sale de la jornada cuyo `journeyId` es `jornadas.vigente`, o de todas si la respuesta no trae `vigente` (D2). La llamada sigue siendo exactamente `api("GET", "/api/journeys")`.
- `tests/vista-corrida-jornada-vigente.test.ts` (nuevo): una prueba por regla (R-VIS-001 con `handleApi` y `readJourneyRoadmap`; R-VIS-002 con `ejecutarInterfaz`; R-VIS-003 con `leerAgentesDeCorrida` y `handleApi`) y las regresiones de la CLI y del MCP. Se vio en rojo antes de implementar (9 de 12 fallaban por la razón esperada: la API devolvía las nueve jornadas, sin `vigente`, y el lector listaba los subagentes viejos; pasaban los casos «sin jornadas» y «entre la primera y la última revisión», que ya se cumplían) y en verde después.
- Ninguna prueba existente se editó ni se puso en rojo.

Tamaño real: unas 94 líneas de producción y 380 de pruebas (contra unas 80 y 290 previstas), bajo `delivery-budget: 600`.

Qué mirar en el navegador (lo hace el orquestador tras integrar; C16 y C17 quedan sin marcar):
1. Recompilar (`npm run build`) y levantar `valmen serve` sobre SaiOpenCloud; abrir `#/corrida` (o `#/agentes`).
2. C16: el panel «Entregados» lista solo tickets de JOR-20261023 (7 filas en total en la vista, no 125) y la tarjeta «cerrados» cuenta solo los cerrados de esa jornada.
3. C17: la tabla «Agentes vivos» no lista subagentes de la sesión `ebc5f448-aa8b-4b4e-a3f8-eb87ca29484a` de las jornadas del 21 y el 22; la fila de la sesión principal sigue ahí.
4. `GET /api/journeys` devuelve una jornada y `vigente: "JOR-20261023"`; `GET /api/journeys?todas=1` devuelve las nueve.
5. El detalle plegado «Detalle de la jornada» muestra solo la vigente (D2).

## Pruebas

Directorio: `.claude/worktrees/ticket-vista-corrida-jornada-vigente` (la raíz del repositorio, con `npm run build` hecho). Requisitos de ambiente: Node 24; nada más, todo corre sobre registros y `home` temporales.

| Comando | Resultado esperado |
|---|---|
| `npx vitest run tests/vista-corrida-jornada-vigente.test.ts` | 12 pruebas en verde: API (C1–C3), motor (C4, C5), vista (C6, C7), agentes (C8–C13), CLI y MCP (C18, C19) |
| `npx vitest run tests/journeys-api.test.ts tests/incremental-events-api.test.ts tests/journey-roadmap.test.ts tests/jornada-cerrada.test.ts tests/execution-cli.test.ts tests/execution-mcp.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/api-rutas.test.ts tests/vista-corrida.test.ts tests/jornadas-progreso-pantalla.test.ts tests/reconexion-mc.test.ts tests/vista-agentes-marco.test.ts tests/vista-marco-responsivo.test.ts tests/estado-publico-web.test.ts tests/actividad-agentes.test.ts tests/agentes-obsoletos.test.ts tests/portafolio.test.ts tests/exports-sin-uso.test.ts` | Regresión (C14): 20 archivos y 315 pruebas en verde, sin editar ninguna |
| `npx tsc --build tsconfig.build.json` | Compila sin errores (C15) |

Resultado de esta sesión: los tres comandos en verde; `eslint` limpio sobre los archivos tocados; `valmen secrets` sin hallazgos. La suite completa no se corrió (la corre el orquestador al integrar).

Validación manual (C16, C17): los pasos de «Qué mirar en el navegador» de la sección Implementación, con el servidor levantado sobre el registro real de SaiOpenCloud.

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
    "description": "Navegador (Claude Browser) sobre valmen serve --root SaiOpenCloud en :4181, main 1424615, 2026-10-23: #/corrida con SaiOpenCloud muestra Entregados 7 y Cerrados 7, todos de JOR-20261023 (llaves-de-acceso), antes 125 filas (C16); la tabla de agentes solo trae la fila de la sesión principal, ningún subagente de ebc5f448 (C17); GET /api/journeys devuelve 1 jornada con vigente JOR-20261023 y ?todas=1 devuelve 9.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-10-24",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-autonoma sobre una copia del repositorio con el CLI de main: siguiente paso pide E2E, reporte con 6 secciones, jornada en fecha local con UTC ya en 24-oct, parte que anexa journey-closed una sola vez, /api/journeys con la vigente y ?todas=1; salida en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "commit:17c5fd77628907f4b542729c593375bdf032d0b6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-10-24",
    "kind": "automated-test",
    "description": "npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "worktree:sha256:2b60ecb9e8ef82b92371bdb0d2bd93b0cbc817d5b61b551654326f44c85720fa",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/journey-roadmap.ts",
      "packages/engine/src/journeys.ts",
      "packages/server/src/agentes.ts",
      "packages/server/src/server.ts",
      "packages/server/web/index.html",
      "tests/vista-corrida-jornada-vigente.test.ts"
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
    "technical_summary": "/api/journeys devuelve la jornada vigente (histórico con ?todas=1); la vista Corrida cuenta solo la vigente y los agentes se filtran a la jornada vigente.",
    "functional_summary": "La vista Corrida ya no muestra los tickets ni los agentes de corridas anteriores.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Cambia el valor por defecto de /api/journeys; la CLI y el MCP siguen devolviendo el histórico."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-10-24",
    "session_reference": null,
    "model": "claude-sonnet-5-5",
    "reasoning_effort": "high",
    "notes": "Fase implementation del ticket, subagente sonnet; sin números disponibles.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación lanzado por el orquestador; la sesión no expone sus números, el gasto completo queda en la sesión del orquestador",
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
    "at": "2026-10-23T22:43:27.334Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-24T00:10:39.377Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-24T00:13:38.642Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-24T00:21:24.508Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261024-BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023-plan-2\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C13 y la cobertura de criterios están respaldados. La compatibilidad hacia atrás no lo está: el plan cambia el valor por defecto de `GET /api/journeys` y no comprueba que otros consumidores ni las pruebas existentes toleren ese cambio.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-24T00:28:10.225Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan respalda las cuatro proposiciones. Cada una tiene decisión, paso y prueba explícitos. El cambio de comportamiento de `/api/journeys` está declarado como el objetivo del bugfix y se acota con `?todas=1`, con la compatibilidad de CLI y MCP y con el inventario de pruebas existentes (C14).\",\"planHash\":\"sha256:7ad6d25c47fb426a9d883d1de4a379bb7b5449c3ff1a2febfc17e8ac0aaf1786\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261024-BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023-plan-3\",\"receiptStateHash\":\"sha256:4e367696ab352ed61a9cf4e80c3fead7563324d8a6e01a7a8ce08d90cfb3e3ed\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-24T00:28:15.469Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:7ad6d25c47fb426a9d883d1de4a379bb7b5449c3ff1a2febfc17e8ac0aaf1786."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-24T00:28:15.469Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-24T00:28:39.893Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-24T00:31:54.876Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-24T00:33:27.028Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-24T00:33:49.148Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":474,\"borradas\":5,\"total\":479,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-24T00:35:33.810Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:07.255Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-24T01:12:59.119Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:51.721Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:52.006Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:52.304Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:52.497Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:52.715Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:52.927Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:53.117Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
