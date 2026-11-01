# s4 — Aprobación sin trámite

Dominio de `valmen gate-decide` (`packages/cli/src/`, `packages/engine/src/gate.ts`) y de la compuerta
`plan` (`packages/gate/src/definitions.ts:25`). Propuesta 5 de la revisión. Cambia una compuerta: va
sola.

### Requirement: R-CMP-003 — gate-decide NO DEBE aceptar un motivo que no responda a las proposiciones en banda

Sobre un recibo en REVIEW, `gate-decide --decision approve` exige que `--reason` nombre cada
proposición que quedó en banda o bajo el umbral; si falta alguna, se niega y la nombra.

#### Scenario: Motivo fijo
- **GIVEN** un recibo de `plan` en REVIEW por `criterio_04` y `corresponde_a_la_investigacion`
- **WHEN** se corre `gate-decide --decision approve --reason "revisado por el orquestador"`
- **THEN** se niega y nombra las dos proposiciones

#### Scenario: Motivo por proposición
- **GIVEN** el mismo recibo
- **WHEN** el motivo explica `criterio_04` y `corresponde_a_la_investigacion`
- **THEN** la decisión se registra

### Requirement: R-CMP-004 — La compuerta plan DEBE calibrarse contra los recibos reales de la semana

Con los vectores de recibos `plan` del 26-oct al 1-nov de SaiOpenCloud, la decisión de `plan` deja de
dar REVIEW cuando la única causa es una proposición en banda que el propio artefacto respalda, y sigue
dando REVIEW o BLOCK cuando un criterio no tiene paso o prueba.

#### Scenario: Vector real en banda sin hueco
- **GIVEN** un vector real de `plan` con `criterio_NN` entre 0,80 y 0,90 y todos los criterios con paso y prueba
- **WHEN** se decide la compuerta con la calibración
- **THEN** el resultado es `approve`

#### Scenario: Control con criterio sin paso
- **GIVEN** un vector con un criterio en 0,00
- **WHEN** se decide
- **THEN** sigue siendo BLOCK
