# s7 — Una corrida que aguanta un corte

Dominio de la skill y su brief, de la delegación (`packages/engine/src/delegation.ts`) y de
`valmen cleanup` (`packages/cli/src/limpieza.ts`). Propuesta 8 de la revisión.

### Requirement: R-CRT-001 — El subagente DEBE dejar un commit WIP en su rama al terminar cada fase

El brief manda commitear en la rama del worktree el ticket y lo hecho al terminar análisis, plan e
implementación, para que un corte no deje trabajo sin commitear ni el registro del worktree distinto
del de su rama.

#### Scenario: Corte después del análisis
- **GIVEN** un subagente que terminó el análisis
- **WHEN** la sesión se corta
- **THEN** la rama del worktree tiene un commit con el ticket en `analyzed`

### Requirement: R-CRT-002 — La corrida DEBE cerrar su delegación al terminar

Al cerrar la corrida, la delegación queda con un evento de cierre que dice cuántos tickets se cerraron
y cuáles quedan; `valmen delegation status` la muestra terminada.

#### Scenario: Corrida terminada
- **GIVEN** una corrida con todos sus tickets cerrados
- **WHEN** el orquestador cierra
- **THEN** su `DEL-…` tiene el evento de cierre y `delegation status` la da por terminada

### Requirement: R-CRT-003 — La skill DEBE tener una sección para retomar una corrida cortada

La sección dice el orden: `delegation status`, el archivo de estado, `valmen resume` en cada worktree
abierto, commitear e integrar lo que haya, alinear el registro y pedir la ola.

#### Scenario: Retomar JOR-20261028
- **GIVEN** una jornada sin parte con dos worktrees con cambios
- **WHEN** el PO pide retomar la corrida
- **THEN** la skill guía esos pasos en ese orden

### Requirement: R-CRT-004 — valmen cleanup --confirm NO DEBE ejecutarse desde una sesión de agente

Con `CLAUDECODE` o `VALMEN_UNATTENDED` en el entorno, `valmen cleanup --confirm` se niega y dice que la
limpieza la confirma la persona; la vista previa sigue disponible.

#### Scenario: Orquestador corre --confirm
- **GIVEN** `CLAUDECODE=1` en el entorno
- **WHEN** se corre `valmen cleanup --confirm`
- **THEN** sale con error y no quita nada

#### Scenario: Persona en su terminal
- **GIVEN** un entorno sin esas variables
- **WHEN** se corre `valmen cleanup --confirm`
- **THEN** quita lo listado como hoy
