# k3 — Modelo por rol

Dominio del routing (`.valmen/routing.yaml`, `packages/core/src/` del routing por tipo) y del brief.

### Requirement: R-ROL-001 — El routing DEBE declarar el rol del orquestador de tramo en Sonnet 5.5 por defecto

El brief del tramo (`journey relevo --leer`) cita el modelo de ese rol, y el aviso de modelo del
orquestador lo compara con el de la sesión.

#### Scenario: Brief del tramo
- **GIVEN** el routing por defecto
- **WHEN** se pide el brief del tramo siguiente
- **THEN** dice que el orquestador corre en `claude-sonnet-5-5`

### Requirement: R-ROL-002 — Opus 5.5 DEBE quedar solo para el análisis de tickets SYNC o SECURITY y la revisión final

El resto de las fases (análisis de otros tipos, plan, implementación, verificación) van en Sonnet
5.5 por defecto; el proyecto lo sobrescribe en su `routing.yaml`. El brief de cada fase cita el
modelo que le toca.

#### Scenario: Análisis de un SYNC y de un FEATURE
- **GIVEN** un ticket SYNC y uno FEATURE en `intake`
- **WHEN** se piden sus briefs de análisis
- **THEN** el del SYNC cita `claude-opus-5-5` y el del FEATURE `claude-sonnet-5-5`
