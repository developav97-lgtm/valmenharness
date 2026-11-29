# t5 — Worktrees que se limpian solos

Dominio de `journey worktree integrate` (`packages/cli/src/worktree.ts`), de la limpieza
(`packages/engine/src/limpieza.ts`) y del cierre de jornada.

### Requirement: R-WT-001 — `journey worktree integrate` DEBE retirar el worktree por defecto cuando la rama quedó integrada

El comportamiento de `--retirar` pasa a ser el de siempre; `--conservar` lo evita. Si el retiro
falla, la integración sigue valiendo y la salida dice cómo retirarlo.

#### Scenario: Integración sin opciones
- **GIVEN** un worktree de ticket con su rama lista para integrar
- **WHEN** se corre `valmen journey worktree integrate --id <ID>`
- **THEN** la rama queda integrada y el worktree, la rama y el cupo quedan retirados

### Requirement: R-WT-002 — `relevo --escribir` y el cierre de jornada DEBEN retirar los worktrees integrados y reportar el espacio liberado

Retiran los worktrees cuya rama ya está en la base o cuyo ticket está cerrado, con el criterio de
`vistaDeLimpieza`, y dicen cuántos retiraron y cuánto espacio liberaron.

#### Scenario: Cierre con tres worktrees integrados
- **GIVEN** tres worktrees integrados y limpios al cerrar la jornada
- **WHEN** se cierra
- **THEN** los tres quedan retirados y la salida dice el espacio liberado

### Requirement: R-WT-003 — La limpieza automática NO DEBE borrar un worktree con cambios sin commit ni uno de una sesión viva

Esos se listan con su motivo y se dejan. Nunca se usa `--force` ni `git branch -D`.

#### Scenario: Worktree sucio
- **GIVEN** un worktree integrado con un archivo modificado sin commit
- **WHEN** corre la limpieza automática
- **THEN** el worktree queda, y la salida lo lista como «árbol sucio»

#### Scenario: Worktree de una sesión viva
- **GIVEN** un worktree cuya reserva de cupo tiene un proceso vivo
- **WHEN** corre la limpieza automática
- **THEN** el worktree queda y la salida lo lista como «sesión viva»

### Requirement: R-WT-004 — `valmen worktree prune` DEBE hacer lo mismo a pedido, primero en vista previa

Sin `--confirm` muestra qué retiraría y cuánto espacio liberaría, sin tocar nada; con `--confirm`
retira. Fuera de una sesión de agente lo puede correr la persona.

#### Scenario: Vista previa
- **GIVEN** cinco worktrees, dos integrados y limpios
- **WHEN** se corre `valmen worktree prune`
- **THEN** lista los dos que retiraría con el espacio, y no retira ninguno
