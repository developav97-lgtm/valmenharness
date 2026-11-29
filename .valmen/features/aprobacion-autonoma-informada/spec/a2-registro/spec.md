# Spec: aprobaciones del agente documentadas y ratificadas por feature

### Requirement: R-AREG-001 — Cada aprobación del agente o del revisor DEBE quedar escrita en el ticket en lenguaje legible

Además del evento JSON y del recibo, el ticket añade una entrada a la sección `### Aprobaciones del agente`. La sección es append-only y se crea si no existe.

Cada entrada lleva:
- fecha;
- compuerta y etapa (análisis o plan);
- id del recibo;
- veredicto de la compuerta;
- proposiciones que no pasaron, con su puntaje;
- quién aprobó (revisor con su modelo, agente o delegación);
- el motivo;
- la autorización (POLITICA-POR-DEFECTO o la delegación con la frase del PO).

#### Scenario: Plan aprobado por el agente tras REVIEW
- **GIVEN** un plan en REVIEW aprobado según R-AREV-001
- **WHEN** se lee `ticket.md`
- **THEN** `### Aprobaciones del agente` tiene una entrada con el recibo, la proposición en 0,72, el motivo y POLITICA-POR-DEFECTO

#### Scenario: Aprobación directa sin REVIEW
- **GIVEN** un análisis con compuerta APPROVE aprobado por `approve-by-authorization`
- **WHEN** se lee `ticket.md`
- **THEN** hay una entrada que dice «compuerta APPROVE, sin proposiciones en duda» y la política

### Requirement: R-AREG-002 — `valmen ratify` DEBE poder ratificar en lote por feature y mostrar el motivo

`valmen ratify --feature <slug>` sin `--actor` lista, por ticket de la feature:
- todo lo que decidió o aprobó el agente: `agent-decision`, aprobaciones por política, por revisor y por delegación, y cierres de QA por autorización de corrida;
- para cada aprobación de REVIEW: proposiciones, puntaje y motivo.

Con `--actor` y `--quote` ratifica todo lo pendiente de la feature en un paso. `ratify --id` sigue funcionando igual.

#### Scenario: Lista por feature
- **GIVEN** una feature con tres tickets, uno con un plan aprobado tras REVIEW y otro con una `agent-decision`
- **WHEN** se corre `valmen ratify --feature <slug>`
- **THEN** la salida agrupa por ticket y muestra la aprobación con su proposición, su puntaje y su motivo, y la decisión con su criterio

#### Scenario: Aprobación por delegación incluida
- **GIVEN** un REVIEW aprobado por `delegation advance` con `--reason`
- **WHEN** se corre `valmen ratify --feature <slug>`
- **THEN** la aprobación aparece como pendiente de ratificar

#### Scenario: Ratificación en lote
- **GIVEN** la lista anterior
- **WHEN** se corre `valmen ratify --feature <slug> --actor PO --quote "<frase>"`
- **THEN** todos los tickets de la feature quedan con su ratificación, y `ratify --id` de cada uno no lista nada pendiente

#### Scenario: Regresión por ticket
- **GIVEN** un ticket con decisiones pendientes
- **WHEN** se corre `valmen ratify --id <ID>`
- **THEN** el comportamiento es el de antes
