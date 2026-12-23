# d3 — Cierre de codegraph que quedó cargado

Dominio de codegraph en el harness (`packages/adapter/src/codegraph.ts`, `packages/cli/src/codegraph.ts`) y de la integración. Cada sesión de Claude lanza su propio `codegraph serve --mcp` como proceso hijo; el 2026-12-23 había 8 vivos, algunos con más de dos días.

### Requirement: R-CGR-001 — Después de integrar, el harness DEBE cerrar los procesos de codegraph de la sesión del worktree integrado

Un proceso `codegraph serve --mcp` cuya sesión de Claude tiene como directorio el worktree recién integrado se cierra con SIGTERM; si no termina en 5 segundos, con SIGKILL.

#### Scenario: Sesión del ticket ya terminada
- **GIVEN** un `codegraph serve --mcp` hijo de una sesión cuyo directorio es `.claude/worktrees/<ticket>`
- **WHEN** termina la integración de `<ticket>`
- **THEN** ese proceso ya no existe y la salida lo reporta con su pid

### Requirement: R-CGR-002 — El harness DEBE cerrar los procesos de codegraph huérfanos

Un `codegraph serve --mcp` cuyo proceso padre ya no existe es un huérfano y se cierra.

#### Scenario: Padre muerto
- **GIVEN** un `codegraph serve --mcp` cuyo padre terminó
- **WHEN** termina una integración
- **THEN** el huérfano ya no existe

### Requirement: R-CGR-003 — El harness NO DEBE cerrar el codegraph de una sesión que trabaja en otro directorio

El codegraph de una sesión viva que no está en el worktree integrado se deja, aunque lleve días. Se reporta en la salida con su antigüedad para que la persona decida.

#### Scenario: Sesión del checkout principal
- **GIVEN** un `codegraph serve --mcp` hijo de una sesión viva en el checkout principal
- **WHEN** termina la integración de otro ticket
- **THEN** el proceso sigue vivo y la salida lo lista como «en uso»

### Requirement: R-CGR-004 — Un fallo al cerrar codegraph NO DEBE hacer fallar la integración

#### Scenario: Sin permiso para cerrar
- **GIVEN** un proceso que no se puede cerrar
- **WHEN** termina la integración
- **THEN** sale con código 0 y la salida reporta el error
