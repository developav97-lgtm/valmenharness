# m1 — Identidad y dueño

Dominio del frontmatter de tickets y features (`packages/core/src/`), de `.valmen/config.yaml`
(`packages/adapter/`) y de los comandos que atribuyen a una persona (delegación, autorizaciones,
`ratify`, `agent-decision`).

### Requirement: R-OWN-001 — `valmen whoami` DEBE devolver la persona de esta máquina desde la configuración de git

El slug sale de `people:` en `config.yaml` si el correo de git está ahí, o de la parte local de
`user.email` en minúsculas, o de `user.name` normalizado. Sin ninguno, sale con código distinto de
0 y dice cómo configurarlo.

#### Scenario: Correo de git configurado
- **GIVEN** `git config user.email` igual a `ana.perez@empresa.com` y sin `people:`
- **WHEN** se corre `valmen whoami`
- **THEN** sale `ana.perez`

### Requirement: R-OWN-002 — Features y tickets DEBEN aceptar un campo `owner`, y al crearlos DEBERÍA tomarse del mapa de módulos o de `whoami`

`config.yaml` acepta `modules: {<módulo>: <persona>}`. Al crear un ticket, su `owner` es el dueño
del módulo si lo hay, o `whoami`. Un ticket o feature sin `owner` se lee como hoy.

#### Scenario: Ticket de un módulo con dueño
- **GIVEN** `modules: {ventas: luis}` y un ticket nuevo del módulo ventas creado por `ana`
- **WHEN** se crea
- **THEN** su `owner` es `luis`

#### Scenario: Ticket antiguo
- **GIVEN** un ticket sin `owner`
- **WHEN** se lee o se valida
- **THEN** no hay error y su dueño figura vacío

### Requirement: R-OWN-003 — Las autorizaciones, decisiones y ratificaciones DEBEN atribuirse a la persona de `whoami` en lugar de «PO»

Cuando no se pasa `--actor`, el actor es `whoami`; «PO» solo queda si no hay identidad. Lo ya
escrito no se reescribe.

#### Scenario: Ratificación sin actor
- **GIVEN** `whoami` igual a `ana`
- **WHEN** se ratifica un ticket con `--quote` y sin `--actor`
- **THEN** la ratificación queda atribuida a `ana`
