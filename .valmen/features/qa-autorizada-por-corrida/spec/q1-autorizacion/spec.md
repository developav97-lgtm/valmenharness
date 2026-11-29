# Spec — autorización de QA por agente dentro de una corrida delegada

### Requirement: R-QAC-001 — `delegation grant` DEBE crear la autorización de QA por agente de la corrida

Al registrar una delegación con la frase literal del PO, el harness crea una autorización de QA por agente acotada a esa delegación, sin que el PO corra `qa-authorize create`.

#### Scenario: Delegación de una feature
- **GIVEN** una feature con tickets FEATURE y BUGFIX de riesgo normal y sin impactos
- **WHEN** se corre `valmen delegation grant --feature <slug> --quote "<frase>"`
- **THEN** `valmen qa-authorize list` muestra una autorización vigente ligada a la delegación `DEL-…`, con la frase del PO como cita y los tickets de la delegación como alcance

#### Scenario: Sin frase no hay autorización
- **GIVEN** un `delegation grant` sin `--quote` o con la frase vacía
- **WHEN** se intenta registrar la delegación
- **THEN** no se crea delegación ni autorización y el comando sale con error de esquema

### Requirement: R-QAC-002 — La autorización de la corrida NO DEBE cubrir lo que es de una persona

La autorización solo cubre los tipos autorizables (FEATURE, BUGFIX, IMPROVEMENT, CHORE), con riesgo normal o menor y sin `sync_impact`, `migration_impact` ni `docker_impact`.

#### Scenario: Ticket SECURITY en la delegación
- **GIVEN** una delegación que incluye un ticket SECURITY y uno FEATURE
- **WHEN** se crea la autorización de la corrida
- **THEN** cubre el FEATURE, deja fuera el SECURITY, y `qa-eligibility` del SECURITY sigue en NO ELEGIBLE por autorización

#### Scenario: Ticket con impacto de migración
- **GIVEN** un ticket de la delegación con `migration_impact: true`
- **WHEN** se evalúa `qa-eligibility`
- **THEN** no es elegible por la autorización de la corrida

### Requirement: R-QAC-003 — La autorización de la corrida DEBE vencer con la delegación

Vale mientras la delegación esté abierta. Revocarla con `qa-authorize revoke` o terminar la delegación la invalida desde ese momento.

#### Scenario: Delegación terminada
- **GIVEN** una autorización de corrida vigente
- **WHEN** se corre `valmen delegation finish --delegation <DEL-…>`
- **THEN** la autorización queda vencida y `qa-eligibility` de un ticket de esa corrida da NO ELEGIBLE por autorización

#### Scenario: Revocación manual
- **GIVEN** una autorización de corrida vigente
- **WHEN** el PO corre `valmen qa-authorize revoke --id <QAA-…>`
- **THEN** deja de valer de inmediato, aunque la delegación siga abierta

### Requirement: R-QAC-004 — La QA por agente de la corrida DEBE poder cerrar sin promoción aparte

Para los tickets de una delegación con autorización de corrida, la QA por agente corre en modo cierre, sin la sombra ni `qa-promote`. El cierre solo ocurre si `qa-eligibility` pasa completo.

#### Scenario: Ticket elegible de la corrida
- **GIVEN** un ticket de la corrida en `awaiting_user_tests` que pasa todas las comprobaciones de `qa-eligibility`
- **WHEN** el orquestador corre la QA por agente y el cierre por política
- **THEN** el ticket llega a `closed`, con el ciclo de QA atribuido a la autorización de la corrida y a la frase del PO, y no al modelo

#### Scenario: Ticket fuera de la corrida
- **GIVEN** un ticket que no pertenece a la delegación y la política en sombra
- **WHEN** se corre la QA por agente
- **THEN** se mantiene el comportamiento de hoy: compara en sombra y no cierra

### Requirement: R-QAC-005 — Lo que cerró la QA de la corrida DEBE entrar en la ratificación en lote

El reporte de la jornada lista los cierres por la autorización de corrida junto a las aprobaciones por política, y `valmen ratify` los cubre.

#### Scenario: Reporte de la jornada
- **GIVEN** una corrida con dos tickets cerrados por la QA de la corrida
- **WHEN** se corre `valmen journey report --id <JOR>`
- **THEN** la sección de lo que decidió o aprobó el agente nombra esos dos cierres y la autorización de corrida que los permitió

### Requirement: R-QAC-006 — El drift NO DEBE bloquear la QA por un miembro exportado de un objeto

Una cita `Nombre.miembro` cuyo `miembro` existe como propiedad o método de un objeto, clase o espacio de nombres exportado con ese nombre no cuenta como cita inexistente.

#### Scenario: Miembro de un objeto exportado
- **GIVEN** un plan que cita `MutationLock.run` y `packages/core/src/fs.ts` exporta `MutationLock` con un miembro `run`
- **WHEN** se corre `valmen drift --id <ID>`
- **THEN** no hay hallazgo por esa cita y `qa-eligibility` no marca drift

#### Scenario: Miembro que no existe
- **GIVEN** un plan que cita `MutationLock.correr` y `MutationLock` no tiene ese miembro
- **WHEN** se corre `valmen drift --id <ID>`
- **THEN** el hallazgo se mantiene

### Requirement: R-QAC-007 — La regla del proyecto DEBE reflejar la nueva autoridad

La regla que hoy dice que crear o ampliar una autorización de QA nunca se automatiza se reescribe para exceptuar la autorización de corrida que nace de la frase del PO en `delegation grant`, citando esa frase como origen. Las autorizaciones permanentes siguen siendo de una persona.

#### Scenario: AGENTS.md regenerado
- **GIVEN** la regla actualizada en `.valmen/rules/`
- **WHEN** se corre `valmen sync` y `valmen sync --check`
- **THEN** AGENTS.md muestra la excepción con su origen y `sync --check` sale con 0
