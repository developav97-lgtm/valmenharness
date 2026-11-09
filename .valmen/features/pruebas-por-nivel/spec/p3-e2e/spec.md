# p3 — El E2E por sprint y por feature

Dominio del E2E de la feature (`skills/corrida-orquestada/referencias/cierre.md` §1 y §2) y del
E2E visual por ticket de pantalla (`packages/engine/src/e2e-visual.ts`).

### Requirement: R-E2N-001 — El E2E DEBE correr una vez por sprint sobre lo integrado y una vez al final de la feature

El E2E del sprint recorre los flujos que tocan sus tickets. El de la feature recorre el pedido
completo. Cada uno se anexa a los tickets que cubre, sin correrlo otra vez por ticket.

#### Scenario: Sprint con cuatro tickets de pantalla
- **GIVEN** S1 cerrado con cuatro tickets que tocan `FrontEnd/src`
- **WHEN** se corre el E2E de S1
- **THEN** hay una sola navegación con capturas en tema claro, tema oscuro y 390 px por pantalla, y cada ticket cita las suyas

### Requirement: R-E2N-002 — Un ticket DEBE correr su propio E2E solo si lo declara

Un criterio con `<!-- verify: e2e-ambiente -->` (por ejemplo, un SYNC que necesita el agente real o
EC2) pide su E2E en la entrega del ticket. Sin esa anotación, el ticket no pide E2E propio.

#### Scenario: SYNC con agente real
- **GIVEN** un SYNC con un criterio `verify: e2e-ambiente`
- **WHEN** se entrega
- **THEN** el siguiente paso pide su E2E antes del cierre

#### Scenario: BUGFIX de backend
- **GIVEN** un BUGFIX sin esa anotación
- **WHEN** se entrega
- **THEN** no pide E2E propio y lo cubre el E2E del sprint

### Requirement: R-E2N-003 — Un E2E anexado NO DEBE repetirse sobre el mismo commit

Si un ticket ya tiene una evidencia `x-e2e` sobre el commit integrado vigente, el siguiente paso no
la pide de nuevo.

#### Scenario: E2E del servidor local repetido
- **GIVEN** una evidencia `x-e2e` del 5-nov sobre el commit vigente
- **WHEN** se pide el siguiente paso el 8-nov sin cambios en el código
- **THEN** no pide otro E2E
