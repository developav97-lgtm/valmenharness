# h2 — Las fechas de día con la zona del proyecto

Dominio de las fechas `AAAA-MM-DD` y `AAAAMMDD` que el motor escribe en el registro. La zona sale de
`zonaDelProyecto` (`packages/engine/src/discovery.ts:295`), que hoy solo usa la jornada. Hay 18
sitios con `toISOString().slice(0, 10)` en `packages/*/src`.

### Requirement: R-FEC-001 — Toda fecha de día que escribe el harness DEBE salir con el `time-zone` del proyecto

Entran los eventos del ticket (`append.ts:96`, `transition.ts:140`), el id de los recibos
(`gate.ts:436`), los ids `APA-` y `QAA-` y el cupo diario de autorizaciones
(`approval-authorization.ts:289,566`, `qa-authorization.ts:214,382`), los aprendizajes, los
estándares, la memoria, el reporte, el id de ticket nuevo (`packages/adapter/src/config.ts:1098`), el
cierre de la delegación y el CLI (`commands.ts:1761`, `hermes.ts`). Hay una sola función de fecha
local y los sitios la usan.

#### Scenario: Bogotá después de las 19:00
- **GIVEN** `time-zone: America/Bogota` y el reloj en `2026-11-02T01:30:00Z` (20:30 del 1-nov en Bogotá)
- **WHEN** se anexa un evento al ticket, se corre una compuerta y se crea un ticket
- **THEN** el evento dice `2026-11-01`, el recibo y el id llevan `20261101`

#### Scenario: Sin time-zone
- **GIVEN** un proyecto sin la clave `time-zone`
- **WHEN** se anexa el mismo evento a esa hora
- **THEN** la fecha sigue saliendo en UTC (`2026-11-02`), igual que hoy

### Requirement: R-FEC-002 — Los instantes NO DEBEN cambiar de formato

Los campos con hora (`at`, `createdAt`, `revokedAt` y demás, en ISO con `Z`) siguen en UTC. Lo que ya
está escrito en el registro no se reescribe, y la lectura de fechas viejas no cambia.

#### Scenario: Instante de un evento de delegación
- **GIVEN** `time-zone: America/Bogota`
- **WHEN** se cierra una delegación
- **THEN** `at` sigue en ISO UTC con `Z`, y el texto «terminó el …» muestra el día local
