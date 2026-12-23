# d1 — Poda del worktree al integrar

Dominio de la integración (`packages/engine/src/worktree-integrar.ts`: `integrarWorktree`), de la poda existente (`packages/engine/src/limpieza.ts`: `vistaDePoda`, `aplicarPoda`) y del comando `valmen journey worktree integrate`.

### Requirement: R-POD-001 — Integrar un worktree DEBE quitar ese worktree cuando quedó integrado y limpio

Después de integrar, el harness llama a la poda existente acotada a la carpeta del ticket. Usa las mismas reglas que `valmen worktree prune`: sin `--force`, sin `-D` y con el recibo de recuperación en `.valmen/backups/cleanup/`.

#### Scenario: Integración limpia
- **GIVEN** el worktree `.claude/worktrees/<ticket>` con todo commiteado y su rama ya integrada en la rama base
- **WHEN** corre `valmen journey worktree integrate --id <ticket>`
- **THEN** la carpeta ya no existe, `git worktree list` no la muestra y hay un recibo nuevo en `.valmen/backups/cleanup/`

### Requirement: R-POD-002 — La poda NO DEBE quitar un worktree con cambios sin integrar ni uno de otro ticket

Si el worktree tiene archivos sin commitear o commits que no llegaron a la rama base, se conserva con su motivo. Los worktrees de otros tickets no se tocan aunque también sean podables.

#### Scenario: Worktree con un archivo suelto
- **GIVEN** el worktree del ticket con un archivo sin commitear
- **WHEN** termina la integración
- **THEN** el worktree se conserva y la salida dice «conservado: cambios sin commitear»

### Requirement: R-POD-003 — Un fallo de la poda NO DEBE deshacer ni hacer fallar la integración

La integración ya hecha queda hecha. El fallo de la poda se reporta en la salida y el código de salida sigue siendo el de una integración exitosa.

#### Scenario: La poda no puede quitar la carpeta
- **GIVEN** una integración exitosa y un `git worktree remove` que falla
- **WHEN** termina el comando
- **THEN** sale con código 0, el commit de integración existe y la salida reporta el error de la poda

### Requirement: R-POD-004 — La salida de la integración DEBE decir cuánto espacio liberó la poda

#### Scenario: Reporte de espacio
- **GIVEN** un worktree de 800 MB que se poda
- **WHEN** termina la integración
- **THEN** la salida (texto y `--json`) incluye el worktree quitado y los bytes liberados
