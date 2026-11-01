# s2 — Menos ceremonia del CLI

Dominio del CLI (`packages/cli/src/`) y del brief. Propuesta 3 de la revisión: 426 `valmen --help`,
cadenas de validate/precheck/gate/transition y `ticket.md` releído unas 18 veces por subagente.

### Requirement: R-CLI-001 — valmen show DEBE poder imprimir una sola sección del ticket

`valmen show <ID> --section <Sección>` imprime solo esa sección (por ejemplo «Plan» o «Criterios de
aceptación») y sale con error si no existe.

#### Scenario: Leer el plan
- **GIVEN** un ticket con `## Plan`
- **WHEN** se corre `valmen show <ID> --section Plan`
- **THEN** la salida es solo el cuerpo de `## Plan`

#### Scenario: Sección inexistente
- **GIVEN** el mismo ticket
- **WHEN** se pide `--section Inventada`
- **THEN** sale con error y nombra las secciones disponibles

### Requirement: R-CLI-002 — El brief DEBE traer los comandos exactos de su fase

El brief de cada fase lista los comandos que el subagente corre, con sus banderas y el id ya puesto,
para que no necesite `--help`.

#### Scenario: Brief de análisis
- **GIVEN** un ticket en `intake`
- **WHEN** se genera el brief
- **THEN** trae `validate`, `precheck analysis`, `gate analysis` y `transition` con el id y las banderas completas

### Requirement: R-CLI-003 — DEBE existir un paso compuesto que cierre la fase del subagente con salida corta

Un comando valida el ticket, corre el precheck y la compuerta de la fase, y si la compuerta aprueba
mueve el ticket; imprime a lo sumo unas diez líneas: resultado, recibo y siguiente paso. Si ya existe
uno equivalente (`delegation advance`), se reutiliza y el brief lo nombra.

#### Scenario: Análisis que aprueba
- **GIVEN** un ticket con análisis escrito que su compuerta aprueba
- **WHEN** corre el paso compuesto de la fase
- **THEN** el ticket queda en `analyzed` y la salida tiene diez líneas o menos con el recibo

#### Scenario: Análisis en REVIEW
- **GIVEN** un análisis que su compuerta deja en REVIEW
- **WHEN** corre el paso compuesto
- **THEN** el ticket no se mueve y la salida dice quién decide y con qué comando
