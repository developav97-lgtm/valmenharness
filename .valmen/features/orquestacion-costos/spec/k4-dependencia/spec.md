# k4 — Dependencia cumplida con «entregada e integrada» en los tramos

Dominio de `packages/engine/src/dependencias.ts`, ya usada por la delegación y la ola, y del plan y
el brief de tramos de `orquestacion-tramos`.

### Requirement: R-DEP-001 — El plan y el brief del tramo DEBEN tratar como cumplida una dependencia entregada e integrada

Un ticket del tramo siguiente puede empezar cuando su dependencia está en `awaiting_user_tests` (o
más allá) e integrada en la rama base; el cierre sigue esperando a la persona. El brief lista esas
dependencias como «cumplidas, esperan prueba del PO».

#### Scenario: Tramo 2 con dependencia en pruebas
- **GIVEN** un ticket del tramo 2 que depende de uno del tramo 1 en `awaiting_user_tests` e integrado
- **WHEN** se lee el brief del tramo 2
- **THEN** el ticket figura listo para empezar y la dependencia como entregada sin cerrar

### Requirement: R-DEP-002 — Una dependencia entregada sin integrar NO DEBE contar como cumplida

#### Scenario: Rama sin integrar
- **GIVEN** una dependencia en `awaiting_user_tests` cuya rama no está en la base
- **WHEN** se lee el brief del tramo siguiente
- **THEN** el ticket que depende de ella figura en espera con el motivo «falta integrar»
