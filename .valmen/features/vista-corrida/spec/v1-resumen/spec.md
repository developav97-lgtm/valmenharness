# v1 — Resumen de la corrida

Dominio de Mission Control (`packages/server/src/server.ts`, `packages/server/src/agentes.ts`,
`packages/server/src/features.ts`, `packages/server/src/inicio.ts`).

### Requirement: R-RES-001 — `GET /api/corrida/resumen` DEBE devolver, por feature en curso, su tramo, sus sesiones vivas y sus contadores de tickets

Por cada feature con una jornada o delegación abierta: el tramo actual y el total (del plan de
tramos; sin plan, 1 de 1), las sesiones vivas —orquestador y subagentes— con su modelo y su conteo
de herramientas cuando se conoce, y los tickets pendientes, en curso, en `awaiting_user_tests` y
cerrados.

#### Scenario: Feature en el tramo 2 de 4
- **GIVEN** una feature con plan de 4 tramos, el 1 cerrado y dos subagentes vivos
- **WHEN** se pide `GET /api/corrida/resumen`
- **THEN** la feature sale con «tramo 2 de 4», las dos sesiones con su modelo y los cuatro contadores

#### Scenario: Sin corridas
- **GIVEN** ninguna jornada ni delegación abierta
- **WHEN** se pide el resumen
- **THEN** responde 200 con la lista vacía

### Requirement: R-RES-002 — El resumen DEBE traer lo que espera al PO y el consumo del tramo

Lo que espera una decisión de una persona (plan por aprobar, pruebas del PO, ratificación, BLOCK),
con el ticket y la acción; y el consumo medido del tramo y el estimado restante del plan de tramos.

#### Scenario: Dos tickets esperan prueba
- **GIVEN** dos tickets en `awaiting_user_tests` y un tramo con consumo medido
- **WHEN** se pide el resumen
- **THEN** «espera al PO» lista los dos con su acción, y el tramo trae su consumo y el restante estimado

### Requirement: R-RES-003 — El resumen NO DEBE escribir nada y DEBE responder sin token aunque el servidor escuche fuera de la máquina

Es un GET de solo lectura, igual que `/api/corrida/agentes`.

#### Scenario: Servidor abierto a la red
- **GIVEN** `valmen serve --host <ip>` con token de escritura
- **WHEN** se pide el resumen sin token
- **THEN** responde 200
