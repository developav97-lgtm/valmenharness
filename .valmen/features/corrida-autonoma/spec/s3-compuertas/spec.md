# s3 — Compuertas que no fabrican REVIEW

Dominio de `packages/gate/src/definitions.ts` y su evaluación en `packages/engine/src/gate.ts`.
Propuesta 3. Cambia una compuerta: va sola, sin mezclarse con lo que la usa.

### Requirement: R-CMP-001 — La compuerta analysis NO DEBE dejar en REVIEW un análisis cuyos archivos citados existen solo por nombra_archivos_reales

Cuando el chequeo de código `archivos_existen` da `pass`, la proposición `nombra_archivos_reales`
recibe ese resultado como evidencia, o pasa a decidirse en código, de modo que una puntuación en
banda de esa proposición sola no produzca REVIEW. Si `archivos_existen` falla, el comportamiento
de hoy se mantiene.

#### Scenario: Vector de recibo de la semana
- **GIVEN** el vector de un recibo real con `archivos_existen` en `pass`, `nombra_archivos_reales` en 0,46 y el resto sobre `approveAt`
- **WHEN** se decide la compuerta
- **THEN** el resultado es `approve`

#### Scenario: Control con archivos inexistentes
- **GIVEN** el mismo vector con `archivos_existen` en `fail`
- **WHEN** se decide la compuerta
- **THEN** el resultado sigue siendo el de hoy

### Requirement: R-CMP-002 — qa-mechanical NO DEBE dar REVIEW por una falla del entorno ni por no tener proposiciones

Una corrida de `qa-mechanical` sin proposiciones, o cuyo único fallo es del entorno (comando no
encontrado, tiempo agotado del runner), queda como «no aplica» con el motivo en el recibo y no
exige una firma.

#### Scenario: Ticket sin criterios por comando
- **GIVEN** un ticket cuyos criterios son todos `verify: manual`
- **WHEN** corre `qa-mechanical`
- **THEN** el recibo dice «no aplica» y ninguna firma queda pendiente
