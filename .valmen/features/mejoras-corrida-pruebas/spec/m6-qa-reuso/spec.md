# m6 — La QA por agente reutiliza la compuerta sobre el mismo código

Dominio de `qa-agent` (`packages/engine/src/qa-agent.ts:254-300`) y de la huella de árbol (`packages/engine/src/reuso-arbol.ts`, `packages/engine/src/arbol-probado.ts`).

### Requirement: R-QRU-001 — Si el árbol del commit entregado es igual al `testedTree` de un `qa-mechanical` aprobado del ticket, `qa-agent` NO DEBE volver a correr esos criterios

El recibo de `qa-agent` cita el recibo reutilizado y la huella. Sigue corriendo lo que `qa-mechanical` no cubre: la regresión de `qa-agent.regression-commands` y, en un BUGFIX, la prueba nueva contra la base.

#### Scenario: Mismo árbol
- **GIVEN** un `qa-mechanical` aprobado cuyo `testedTree.hash` es igual al árbol del commit entregado
- **WHEN** corre `qa-agent`
- **THEN** no corre los criterios, cita el recibo de origen y sí corre la regresión

### Requirement: R-QRU-002 — Con un árbol distinto, `qa-agent` DEBE correr todo como hoy

#### Scenario: Cambió un archivo tras la compuerta
- **GIVEN** un árbol entregado distinto del `testedTree` aprobado
- **WHEN** corre `qa-agent`
- **THEN** corre todos los criterios en el worktree limpio
