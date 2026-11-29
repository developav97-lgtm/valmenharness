# m2 — Rama por feature y PR a dev

Dominio de la rama base (`packages/engine/src/rama-base.ts`), la integración
(`packages/engine/src/worktree-integrar.ts`) y los worktrees de ticket.

### Requirement: R-RAMA-001 — Cada feature DEBE poder tener su rama de integración `feature/<persona>/<feature>`, y los worktrees de sus tickets DEBEN nacer de ella e integrarse a ella

La rama base de un ticket es la de su feature cuando la feature la declara; si no, la de
`config.yaml`. `valmen feature branch <slug>` la crea desde `dev` (o la base del proyecto) y la anota
en la feature.

#### Scenario: Ticket de una feature con rama
- **GIVEN** la feature `ventas-pos` con rama `feature/ana/ventas-pos`
- **WHEN** se crea e integra el worktree de uno de sus tickets
- **THEN** el worktree nace de `feature/ana/ventas-pos` y se integra a ella, no a `dev`

#### Scenario: Feature sin rama
- **GIVEN** una feature sin rama declarada
- **WHEN** se integra uno de sus tickets
- **THEN** se integra a la rama base de `config.yaml`, como hoy

### Requirement: R-RAMA-002 — El harness DEBE preparar el PR de la rama de la feature a `dev` y NO DEBE hacer push ni crearlo solo

`valmen feature pr <slug>` imprime los comandos exactos (`git push -u origin <rama>` y
`gh pr create --base dev --head <rama>`) con el título y la descripción armados desde la feature y
sus tickets. No ejecuta ninguno.

#### Scenario: Preparar el PR
- **GIVEN** una feature con rama y tres tickets integrados en ella
- **WHEN** se corre `valmen feature pr ventas-pos`
- **THEN** salen los dos comandos y la descripción con los tres tickets, y no hubo push
