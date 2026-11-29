# t2 — Relevo como comando

Dominio de un nuevo `valmen journey relevo` (`packages/cli/src/main.ts`, `packages/engine/src/`) que
reemplaza al archivo de estado escrito a mano de `.valmen/skills/corrida-orquestada/referencias/relevo-y-retomar.md`.

### Requirement: R-RELEVO-001 — `journey relevo --escribir` DEBE generar el estado del tramo desde el registro

Junta, del registro y de git: tickets cerrados, en `awaiting_user_tests`, bloqueados y pendientes;
worktrees vivos con su ruta y rama; decisiones del PO con su frase literal; decisiones del agente y
lecciones nuevas (`AP-…`) del tramo. Lo guarda en `.valmen/journeys/<JOR>/tramo-<N>.json` y en un
resumen `tramo-<N>.md`.

#### Scenario: Tramo con tickets en distintos estados
- **GIVEN** un tramo con 3 tickets cerrados, 2 en `awaiting_user_tests` y 1 bloqueado
- **WHEN** se corre `valmen journey relevo --journey <JOR> --escribir`
- **THEN** el JSON y el md listan cada ticket en su grupo, y nada sale de la conversación

### Requirement: R-RELEVO-002 — El resumen del tramo DEBE reescribirse, no anexarse

Volver a correr `--escribir` sobre el mismo tramo reemplaza el archivo con el estado de ahora. El
historial queda en los registros append-only, no en el resumen.

#### Scenario: Segunda escritura
- **GIVEN** un `tramo-1.md` escrito
- **WHEN** cambia el estado de un ticket y se vuelve a escribir
- **THEN** el archivo trae solo el estado nuevo, sin apéndices por fecha

### Requirement: R-RELEVO-003 — `journey relevo --leer` DEBE devolver el brief del tramo siguiente

El brief dice qué tramo sigue, sus tickets (del plan de tramos), lo que heredó del anterior
(pendientes del PO, worktrees vivos, lecciones) y los comandos con que arranca. Si no hay tramo
siguiente, lo dice y sale con 0.

#### Scenario: Tramo 2 de 4
- **GIVEN** el tramo 1 escrito y un plan de 4 tramos
- **WHEN** se corre `--leer`
- **THEN** sale el brief del tramo 2, con sus tickets y lo heredado del tramo 1
