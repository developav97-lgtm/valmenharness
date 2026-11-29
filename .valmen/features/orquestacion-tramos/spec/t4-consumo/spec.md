# t4 — Consumo de la sesión orquestadora

Dominio de la medición desde transcripción (`packages/engine/src/transcript-usage.ts`) y de la
jornada (`packages/engine/src/journeys.ts`, `.valmen/journeys/`).

### Requirement: R-CONS-001 — Al cerrar un tramo, el motor DEBE registrar el consumo de la sesión orquestadora leído de su transcripción

`valmen journey relevo --escribir --transcript <ruta>` (o `--session-id <id>`) lee la transcripción
del orquestador, con la caché por separado, y anexa a la jornada un evento de consumo del tramo con
modelo, tokens de entrada, salida, lectura y escritura de caché y la fuente. Sin transcripción, el
evento queda `manual:` con el motivo.

#### Scenario: Tramo con transcripción
- **GIVEN** la transcripción de la sesión orquestadora del tramo 1
- **WHEN** se escribe su relevo con `--transcript`
- **THEN** la jornada tiene un evento de consumo del tramo 1 con los números leídos y la ruta como fuente

### Requirement: R-CONS-002 — El consumo del orquestador NO DEBE sumarse al de los tickets

Va en la jornada, no en `## Consumo de IA` de ningún ticket, para no repartir a ojo una sesión que
sirvió a varios. `journey report` lo muestra aparte.

#### Scenario: Reporte de la jornada
- **GIVEN** una jornada con dos tramos medidos
- **WHEN** se corre `valmen journey report --id <JOR>`
- **THEN** el reporte muestra el consumo por tramo separado del de los tickets
