# s2 — La vista de la corrida muestra solo la corrida vigente

Dominio de `/api/journeys` (`packages/server/src/server.ts`), `readJourneyRoadmap`
(`packages/engine/src/journey-roadmap.ts`), el lector de agentes
(`packages/server/src/agentes.ts`) y la vista (`packages/server/web/index.html`). Propuesta 2.

### Requirement: R-VIS-001 — La API de jornadas DEBE devolver solo la jornada vigente por defecto

`GET /api/journeys` devuelve la jornada que `jornadaVigente()` (`packages/engine/src/journey-advance.ts:111`)
calcula, o la última si todas terminaron. Con `?todas=1` devuelve el histórico como hoy.
`readJourneyRoadmap` acepta un `journeyId` opcional.

#### Scenario: Nueve jornadas registradas
- **GIVEN** un `events.jsonl` con nueve jornadas y la última con 7 tickets
- **WHEN** se consulta `GET /api/journeys`
- **THEN** la respuesta trae una jornada con 7 tickets

#### Scenario: Histórico pedido
- **GIVEN** el mismo registro
- **WHEN** se consulta `GET /api/journeys?todas=1`
- **THEN** la respuesta trae las nueve jornadas, igual que hoy

### Requirement: R-VIS-002 — La vista Corrida DEBE contar solo los tickets de la jornada vigente

Los indicadores, el panel «Entregados» y los tickets de la escena salen de la jornada vigente, no
de `flatMap` sobre todas (`packages/server/web/index.html:10948`). El detalle plegado del histórico
puede seguir mostrando todas.

#### Scenario: Corrida nueva tras otras cerradas
- **GIVEN** ocho jornadas anteriores con todos sus tickets cerrados y una nueva con 7
- **WHEN** se abre la vista Corrida
- **THEN** «Entregados» y los indicadores cuentan solo los 7 de la nueva

### Requirement: R-VIS-003 — La lista de agentes NO DEBE mostrar subagentes de corridas anteriores

`leerAgentesDeCorrida` muestra solo los subagentes cuyo ticket pertenece a la jornada vigente o que
arrancaron después de su alta. Una sesión reutilizada con subagentes viejos no los arrastra.

#### Scenario: Sesión vieja tocada hoy
- **GIVEN** una sesión con 42 subagentes de jornadas del 21 y 22 modificada hoy, y una jornada vigente del 23
- **WHEN** se consulta `GET /api/corrida/agentes`
- **THEN** no aparece ninguno de los 42
