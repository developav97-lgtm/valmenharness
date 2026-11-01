# s5 — Una sola regla de dependencia

Dominio de `packages/engine/src/journey-wave.ts`, `journey-selection.ts` y la delegación
(`delegation next`). Propuesta 6 de la revisión.

### Requirement: R-DEP-001 — Una dependencia DEBE contarse cumplida igual en la ola, la selección y la delegación

Una dependencia está cumplida cuando está entregada (`awaiting_user_tests`, `in_qa`, `qa_approved` o
`closed`) e integrada en la rama base. La misma función la decide en `journey-wave.ts`,
`journey-selection.ts` y `delegation next`.

#### Scenario: Dependencia en awaiting_user_tests integrada
- **GIVEN** un ticket cuya dependencia está en `awaiting_user_tests` y su rama ya está integrada
- **WHEN** se piden la ola, la selección y `delegation next`
- **THEN** los tres lo dan por listo

#### Scenario: Dependencia entregada sin integrar
- **GIVEN** una dependencia en `awaiting_user_tests` cuya rama no está en la rama base
- **WHEN** se pide la ola
- **THEN** el dependiente espera y el motivo dice que falta integrar

### Requirement: R-DEP-002 — Un dependiente NO DEBE cerrarse antes que su dependencia

La transición a `closed` de un ticket se rechaza si alguna dependencia no está `closed`, y el mensaje
la nombra.

#### Scenario: Cerrar antes que la dependencia
- **GIVEN** un ticket en `qa_approved` cuya dependencia sigue en `awaiting_user_tests`
- **WHEN** se pide `closed`
- **THEN** se rechaza nombrando la dependencia
