# m3 — La delegación no registra paradas falsas

Dominio de `valmen delegation advance` (`packages/cli/src/delegation.ts`, `parada` línea 131; `packages/cli/src/ceremony.ts:130-160`).

### Requirement: R-PAR-001 — Al aprobar un análisis, la delegación NO DEBE correr la compuerta plan si el plan no está escrito

Si el ticket pasa a `planned` y la sección `## Plan` o los criterios todavía son la plantilla, `delegation advance` termina con el siguiente paso, «escribir el plan». No llama a la compuerta y no anexa un `stop`.

#### Scenario: Análisis aprobado por la regla
- **GIVEN** un ticket en REVIEW de análisis dentro de una delegación viva
- **WHEN** `valmen delegation advance --id <ID> --delegation <DEL>` aprueba el análisis
- **THEN** el ticket queda en `planned`, la salida dice que falta el plan y la delegación no tiene un `stop` nuevo

### Requirement: R-PAR-002 — Un `stop` DEBE seguir anotándose cuando la parada es real

Un BLOCK, un gate humano o una compuerta que falla con el plan escrito siguen anexando `stop`, como hoy.

#### Scenario: BLOCK del plan
- **GIVEN** un plan escrito que la compuerta bloquea
- **WHEN** corre `delegation advance`
- **THEN** la delegación anota el `stop` con el motivo
