# s5 — Limpieza al terminar la corrida

Dominio de las jornadas (`packages/engine/src/journey-plan.ts`, `journey-advance.ts`,
`journey-handoff.ts`), del CLI y del paso «Cerrar» de la skill `corrida-orquestada`. Propuesta 5.

### Requirement: R-LIM-001 — La jornada DEBE cerrarse con un evento explícito

Generar el parte añade un evento `journey-closed` al final de `events.jsonl`; `jornadaVigente()` y
la vista lo respetan. Un registro sin ese evento se sigue leyendo como hoy.

#### Scenario: Parte generado
- **GIVEN** una jornada con todos sus tickets cerrados
- **WHEN** se corre `valmen journey handoff --id JOR-…`
- **THEN** `events.jsonl` termina con `journey-closed` de esa jornada y no deja de ser la vigente hasta que haya otra

#### Scenario: Registro anterior a la feature
- **GIVEN** un `events.jsonl` sin ningún `journey-closed`
- **WHEN** se lee la jornada vigente
- **THEN** el resultado es el mismo que hoy

### Requirement: R-LIM-002 — La jornada DEBE nombrarse por la fecha local

`fechaCompacta` (`packages/engine/src/journey-plan.ts:71`) usa la zona horaria del proyecto, no UTC:
una corrida de las 21:55 en Colombia cae en la jornada de ese día.

#### Scenario: Corrida de noche
- **GIVEN** la zona del proyecto en UTC−5 y la hora 2026-10-21T21:55−05:00
- **WHEN** se arma la jornada
- **THEN** su id empieza por `JOR-20261021`

### Requirement: R-LIM-003 — El plan del día DEBE decir los tickets heredados

Cuando `armarJornada` hereda tickets sin cerrar de la jornada anterior
(`packages/engine/src/journey-plan.ts:149-182`), el plan los lista aparte como heredados, con su
estado, para que la persona los acepte o los saque.

#### Scenario: Jornada con heredados
- **GIVEN** una jornada anterior con 2 tickets sin cerrar
- **WHEN** se arma la nueva con la feature pedida
- **THEN** el plan muestra una sección de heredados con esos 2 tickets

### Requirement: R-LIM-004 — El paso Cerrar de la skill DEBE correr el parte y la vista previa de limpieza

La skill manda `valmen journey handoff` siempre, aunque nada quede en espera, y `valmen cleanup` sin
`--confirm`, entregando su lista al PO; el `--confirm` lo decide la persona. Cada corrida abre una
sesión nueva del orquestador.

#### Scenario: Corrida terminada sin pendientes
- **GIVEN** una corrida con todos sus tickets cerrados
- **WHEN** el orquestador cierra
- **THEN** corrió `journey handoff` y `valmen cleanup` en vista previa, y entregó la lista de worktrees y ramas sobrantes
