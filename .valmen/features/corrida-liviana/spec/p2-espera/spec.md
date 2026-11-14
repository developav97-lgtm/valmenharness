# p2 — Menos espera al PO

Dominio de la delegación (`packages/engine/src/delegation.ts:370`, regla única de `dependencias.ts`:
una dependencia se cumple al estar entregada e integrada) y de la entrega al responsable
(`awaiting_user_tests`).

### Requirement: R-ESP-001 — La delegación NO DEBE detenerse por una dependencia entregada e integrada

`valmen delegation` aplica la misma regla que la jornada: un ticket puede empezar cuando sus
dependencias están entregadas e integradas en la rama base, aunque no estén cerradas. El motivo
«dependencias no cerradas» solo aparece cuando la dependencia no está entregada o no está integrada,
y nombra cuál de las dos.

#### Scenario: Dependencia en awaiting_user_tests e integrada
- **GIVEN** un ticket B que depende de A, y A en `awaiting_user_tests` con su rama integrada
- **WHEN** se pide el siguiente ticket de la delegación
- **THEN** B sale como siguiente

#### Scenario: Dependencia sin integrar
- **GIVEN** A en `awaiting_user_tests` sin integrar en la rama base
- **WHEN** se pide el siguiente
- **THEN** B queda detenido y el motivo dice «A está entregada pero no integrada»

### Requirement: R-ESP-002 — El motor DEBE entregar un guion único de pruebas del PO por sprint

`valmen journey tests-guide` (y su herramienta MCP) reúne, de los tickets en `awaiting_user_tests`
de un sprint o de una delegación, el contrato de pruebas de cada uno en un solo documento ordenado
por pantalla o módulo, con los pasos manuales sin repetir y el identificador del ticket que cubre
cada paso. No cambia el estado de ningún ticket.

#### Scenario: Sprint con cinco tickets entregados
- **GIVEN** cinco tickets de un sprint en `awaiting_user_tests`, tres sobre la misma pantalla
- **WHEN** se pide el guion del sprint
- **THEN** hay un documento con los pasos de esa pantalla una sola vez y los tickets que cubre cada uno

#### Scenario: Sin tickets entregados
- **GIVEN** un sprint sin tickets en `awaiting_user_tests`
- **WHEN** se pide el guion
- **THEN** responde que no hay nada que probar y sale con código 0

### Requirement: R-ESP-003 — El resultado de las pruebas del PO DEBERÍA registrarse en lote

Un comando recibe el resultado del PO para varios tickets a la vez —los que pasaron y los que no,
con su frase— y registra en cada uno su resultado como hoy lo hace el comando por ticket. Un ticket
sin resultado declarado no se mueve.

#### Scenario: Cuatro pasan y uno no
- **GIVEN** cinco tickets en `awaiting_user_tests`
- **WHEN** el PO declara cuatro aprobados y uno con un defecto
- **THEN** los cuatro avanzan con su frase literal y el quinto queda con su punto abierto
