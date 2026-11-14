# p5 — La corrida deja medido lo que hizo

Dominio del registro de fases (`packages/engine/src/journey-phases.ts`, `fases.jsonl`), del consumo
(`add-ai-usage --transcript`, `packages/cli/src/main.ts:443`) y del cierre de la delegación
(`packages/cli/src/limpieza.ts`).

### Requirement: R-MED-001 — El registro de fases DEBE guardar la duración real de cada fase, incluida la implementación

Cada fase que hace un subagente —análisis, plan, implementación, verificación— deja una fila en
`fases.jsonl` con su inicio, su fin y su duración. Una fila «declarada» por una sesión interactiva
sigue existiendo y se distingue de una medida.

#### Scenario: Implementación por subagente
- **GIVEN** un ticket implementado por un subagente en 14 minutos
- **WHEN** se lee `fases.jsonl`
- **THEN** hay una fila de implementación con `duracionMs` cercano a 840000 y resultado medido

### Requirement: R-MED-002 — El cierre DEBE leer el consumo de la transcripción del subagente cuando existe

`valmen close` y `cerrar_ticket_delegado` usan la transcripción del subagente de cada fase, con la
caché, cuando el registro de fases la conoce. `manual:` queda solo para una sesión que sirvió varios
tickets o cuando no hay transcripción, y lo dice.

#### Scenario: Ticket con tres subagentes
- **GIVEN** un ticket cuyas fases registraron la transcripción de tres subagentes
- **WHEN** se cierra
- **THEN** `## Consumo de IA` tiene tres entradas con números de la transcripción y ninguna `manual:`

### Requirement: R-MED-003 — El cierre de la delegación DEBE reportar los worktrees y las reservas que quedan

`valmen delegation finish` lista los worktrees ya integrados que siguen en disco con su tamaño, los
que tienen cambios sin commitear y las reservas de cupo cuyo proceso ya no existe; libera esas
reservas. No borra worktrees: la limpieza la confirma la persona.

#### Scenario: Seis worktrees integrados
- **GIVEN** seis worktrees integrados, dos con un archivo sin commitear
- **WHEN** se cierra la delegación
- **THEN** la salida nombra los seis, marca los dos con cambios y da el comando de limpieza
