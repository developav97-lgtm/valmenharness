# h3 — Enmendar el plan en `in_progress`

Dominio de la aprobación del plan (`packages/engine/src/plan-approval.ts`, `hashDelPlan` en la línea 40
y el estado `plan-cambiado` en la 131) y de las transiciones (`packages/core/src/transitions.ts:60`).
Caso que lo origina: la enmienda D-005 de BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101 se escribió a
mano dentro del paso 7 del plan aprobado.

### Requirement: R-ENM-001 — El harness DEBE permitir enmendar el plan de un ticket en `in_progress` sin salir de ese estado

`valmen plan-amend --id <ID> --reason "<motivo>" --text "<enmienda>"` (o `--file`) añade al final de
`## Plan` una enmienda numerada (`E-001`, `E-002`…) con fecha, motivo y texto. Lo ya escrito del plan
no se reescribe. El ticket sigue en `in_progress` y la enmienda queda en `## Eventos`.

#### Scenario: Prueba existente que cae
- **GIVEN** un ticket en `in_progress` con el plan aprobado
- **WHEN** se corre `valmen plan-amend` con el motivo y las pruebas que se declaran cambiadas
- **THEN** el plan termina con la enmienda E-001, el texto anterior queda igual y el ticket sigue `in_progress`

#### Scenario: Fuera de in_progress
- **GIVEN** un ticket en `planned` o en `awaiting_user_tests`
- **WHEN** se corre `valmen plan-amend`
- **THEN** falla y dice que el plan se corrige normalmente antes de aprobar o con `changes_requested`

### Requirement: R-ENM-002 — Una enmienda DEBE pasar la compuerta `plan` y aprobarse antes de seguir implementando

Al cambiar el plan cambia su hash, y la aprobación anterior queda `plan-cambiado`. La enmienda corre la
compuerta `plan` sobre el plan completo. La aprueba la política por defecto si da APPROVE y el ticket
es elegible, el revisor (`valmen review-agent --record`) si da REVIEW, y una persona si es SECURITY o
da BLOCK. La aprobación nueva cita el hash del plan enmendado. Mientras no esté aprobada, entregar
(`awaiting_user_tests`) falla.

#### Scenario: Enmienda sin aprobar
- **GIVEN** un ticket con la enmienda E-001 sin aprobación
- **WHEN** se intenta pasar a `awaiting_user_tests`
- **THEN** el motor lo rechaza y nombra `plan-cambiado` y el comando para aprobarla

#### Scenario: Enmienda aprobada por la política
- **GIVEN** la enmienda con la compuerta `plan` en APPROVE y un ticket elegible
- **WHEN** se aprueba por autorización
- **THEN** la aprobación nueva cita el hash enmendado, y la entrega procede

### Requirement: R-ENM-003 — La ratificación DEBE listar las enmiendas aprobadas por el agente

`valmen ratify` muestra cada enmienda con su motivo y quién la aprobó, para que la persona la ratifique
con lo demás.

#### Scenario: Ratificar una enmienda
- **GIVEN** un ticket con E-001 aprobada por la política
- **WHEN** se corre `valmen ratify --id <ID>`
- **THEN** la enmienda aparece entre lo que se ratifica
