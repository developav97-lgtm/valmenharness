# p4 — Contexto contenido y menos ceremonia

Dominio del brief de fase (`valmen journey brief`), de la skill `corrida-orquestada`
(`referencias/relevo-y-retomar.md`) y del aviso de repetición de `runGate`
(`packages/engine/src/gate.ts:626`).

### Requirement: R-CTX-001 — El brief DEBE traer la tabla de comandos exactos de su fase

El brief lista, con sus opciones, los comandos de `valmen` que esa fase usa, de modo que el
subagente no necesite pedir `--help`.

#### Scenario: Brief de plan
- **GIVEN** un ticket `analyzed`
- **WHEN** se pide su brief
- **THEN** el brief trae los comandos de la fase plan con sus opciones obligatorias

### Requirement: R-CTX-002 — El brief DEBE declarar un presupuesto de contexto y qué hacer al alcanzarlo

El brief dice el tope de contexto de la fase y que, al llegar, el subagente escribe su estado en el
ticket y devuelve el control para que lo retome uno nuevo. La skill fija el relevo del orquestador
al llegar a unos 300 k, con su archivo de estado.

#### Scenario: Subagente que llega al tope
- **GIVEN** un brief con su presupuesto
- **WHEN** el subagente lo alcanza a mitad de la implementación
- **THEN** deja en el ticket qué hizo y qué falta, y termina

### Requirement: R-CTX-003 — El motor DEBERÍA mostrar una sola sección de un ticket

`valmen ticket show --id <ID> --section <Sección>` (y su herramienta MCP) devuelve solo esa sección,
para no releer el ticket entero. Una sección que no existe sale con código distinto de 0 y la lista
de las que hay.

#### Scenario: Sección Plan
- **GIVEN** un ticket con plan
- **WHEN** se pide `--section Plan`
- **THEN** sale solo esa sección

### Requirement: R-CTX-004 — Las compuertas analysis y plan NO DEBEN volver a llamar al modelo sobre el mismo estado

Si existe un recibo de la misma compuerta, con el mismo evaluador y el mismo `stateHash`, el motor
devuelve ese recibo y no llama al modelo. `--force` lo salta y queda anotado.

#### Scenario: Plan sin cambios
- **GIVEN** un recibo `plan` en `review` y ningún cambio en el ticket
- **WHEN** se vuelve a correr el gate
- **THEN** no hay llamada al modelo y la salida cita el recibo anterior

### Requirement: R-CTX-005 — Un ticket de pantalla DEBE verificarse con un subagente verificador antes de entregarse

Para un ticket que toca `e2e-visual-paths`, el siguiente paso tras implementar pide un subagente del
rol `agent-verification` que revise la pantalla contra las referencias de diseño en tema claro, tema
oscuro y 390 px, y anexe sus capturas. Lo que encuentre vuelve al subagente de implementación antes
de pasar a `awaiting_user_tests`.

#### Scenario: Pantalla con un defecto en tema oscuro
- **GIVEN** un ticket de pantalla implementado
- **WHEN** el verificador encuentra un color roto en tema oscuro
- **THEN** el ticket no pasa a `awaiting_user_tests` hasta que el defecto esté corregido y haya capturas nuevas

#### Scenario: Ticket de backend
- **GIVEN** un ticket que no toca `e2e-visual-paths`
- **WHEN** termina la implementación
- **THEN** no se pide verificador
