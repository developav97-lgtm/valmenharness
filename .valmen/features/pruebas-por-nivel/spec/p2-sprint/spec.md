# p2 — La suite completa por sprint

Dominio del «Siguiente paso de la jornada» (`packages/engine/src/journey-next-step.ts`), de los
sprints de `tickets.yaml` (`packages/engine/src/features.ts`) y de la skill `corrida-orquestada`.

### Requirement: R-SPR-001 — El proyecto DEBE poder declarar los comandos de su suite completa

La clave `full-suite-commands` de `.valmen/config.yaml` lista los comandos de la suite completa del
proyecto (por ejemplo, backend en docker y `ng-test.sh todas`). Sin la clave, se usa el comando de
siempre del harness.

#### Scenario: SaiOpenCloud
- **GIVEN** `full-suite-commands` con el backend y el frontend
- **WHEN** el siguiente paso pide la suite completa
- **THEN** nombra esos dos comandos y no `npx vitest run`

### Requirement: R-SPR-002 — La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola

Cuando todos los tickets de un sprint de `tickets.yaml` están entregados e integrados, el «Siguiente
paso de la jornada» pide la suite completa y el E2E del sprint, antes de despachar el sprint
siguiente. Integrar una ola que no cierra un sprint no la pide. En una corrida sin feature, la ola
agotada cuenta como sprint.

#### Scenario: Ola que no cierra el sprint
- **GIVEN** S2 con 6 tickets y una ola que integra 3
- **WHEN** se pide `valmen journey next --wave`
- **THEN** no pide la suite completa y sigue con la ola

#### Scenario: Sprint cerrado
- **GIVEN** los 6 tickets de S2 entregados e integrados
- **WHEN** se pide la ola
- **THEN** pide la suite completa y el E2E de S2 y no despacha S3 hasta que estén anexados

### Requirement: R-SPR-003 — La suite del sprint DEBE quedar como evidencia en sus tickets

`valmen add-evidence --kind x-suite` registra el commit, los comandos y el resultado, y lo anexa a
cada ticket del sprint. Un rojo vuelve como punto al ticket que lo causó.

#### Scenario: Suite en verde
- **GIVEN** la suite de S2 en verde sobre el commit integrado
- **WHEN** se anexa la evidencia
- **THEN** cada ticket de S2 la cita, y el siguiente paso deja despachar S3
