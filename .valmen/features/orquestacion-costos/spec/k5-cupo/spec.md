# k5 — Cupo que se libera solo

Dominio de `~/.valmen/machine-capacity.json` y `reconcileMachineCapacity`
(`packages/engine/src/machine-capacity.ts:164`).

### Requirement: R-CUPO-001 — Una reserva de worktree DEBE liberarse cuando su worktree ya no existe o su rama quedó integrada y retirada

La recuperación no usa el pid de la reserva de worktree, que es el del comando que la creó. Mira el
worktree sugerido del ticket: si la carpeta no existe, o la rama está integrada en la base y el
worktree fue retirado, la reserva se libera y queda registrada con su motivo.

#### Scenario: Worktree retirado a mano
- **GIVEN** una reserva `attemptId: worktree` cuyo worktree ya no existe
- **WHEN** corre la reconciliación del cupo
- **THEN** la reserva se libera y la salida dice «worktree inexistente»

### Requirement: R-CUPO-002 — Una reserva con worktree vivo y sin integrar NO DEBE liberarse

#### Scenario: Worktree con trabajo en curso
- **GIVEN** una reserva de worktree cuya carpeta existe y su rama no está integrada
- **WHEN** corre la reconciliación
- **THEN** la reserva se conserva

### Requirement: R-CUPO-003 — La reconciliación DEBE correr sola al pedir la ola y al crear un worktree

`journey next --wave` y `journey worktree create` reconcilian antes de contar el cupo, y dicen
cuántas reservas liberaron.

#### Scenario: Ola con cupo tomado por reservas muertas
- **GIVEN** dos reservas de worktrees ya inexistentes y tope 2
- **WHEN** se pide `journey next --wave`
- **THEN** las dos se liberan y la ola ofrece dos tickets
