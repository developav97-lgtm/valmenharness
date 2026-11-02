# h1 — La política por defecto cubre todos los tipos salvo SECURITY

Dominio de `TIPOS_APROBABLES` y `POLITICA_POR_DEFECTO` (`packages/engine/src/approval-authorization.ts:25,378`)
y de la elegibilidad (`packages/engine/src/approval-eligibility.ts`). El PO lo pidió así el 2026-11-01:
«la politica por defecto debería cubrir todos».

### Requirement: R-POL-001 — La política por defecto DEBE cubrir todo tipo de ticket salvo SECURITY

`DOCS` y `CLAUDIO` entran en los tipos aprobables. SECURITY queda fuera y lo sigue aprobando una
persona (AGENTS.md, «Gates»). Riesgo, impactos, etapas y modo no cambian: hasta `normal`, sin
`migration_impact`, `analysis` y `plan`, y en modo revisor.

#### Scenario: Plan DOCS con APPROVE
- **GIVEN** un ticket DOCS de riesgo `normal`, sin impactos, con el plan en APPROVE
- **WHEN** se corre `valmen approval-eligibility --id <ID> --stage plan`
- **THEN** sale elegible con la política por defecto, y `valmen journey approve-eligible` lo deja `approved`

#### Scenario: SECURITY sigue fuera
- **GIVEN** un ticket SECURITY con el plan en APPROVE
- **WHEN** se pide su elegibilidad
- **THEN** no es elegible y el motivo dice que lo aprueba una persona

### Requirement: R-POL-002 — Ampliar la política NO DEBE anular las aprobaciones registradas con su versión anterior

Una aprobación cita el id y el hash de la autorización (`motivoDeAprobacionPorAutorizacionInvalida`,
`approval-eligibility.ts:495`). Cambiar la lista de tipos cambia el hash. La versión anterior sigue
sirviendo para verificar lo que ya aprobó, pero no aprueba nada nuevo. La versión nueva cita la frase
literal del PO, su fecha y su fuente.

#### Scenario: Aprobación anterior a la ampliación
- **GIVEN** un ticket `approved` por `POLITICA-POR-DEFECTO` con el hash de la versión del 2026-10-13
- **WHEN** se valida o se pasa a `in_progress` después de la ampliación
- **THEN** la aprobación sigue valiendo, sin el error «no existe en el registro con ese hash»

#### Scenario: Aprobación nueva
- **GIVEN** la versión ampliada vigente
- **WHEN** se aprueba un plan por la política
- **THEN** la aprobación cita el hash de la versión ampliada

### Requirement: R-POL-003 — Revocar la política DEBE revocar todas sus versiones

`valmen approval-authorize revoke --id POLITICA-POR-DEFECTO` sigue siendo el interruptor único.

#### Scenario: Revocación
- **GIVEN** la política revocada
- **WHEN** se pide la elegibilidad de un plan BUGFIX o DOCS
- **THEN** ninguna versión de la política lo respalda
