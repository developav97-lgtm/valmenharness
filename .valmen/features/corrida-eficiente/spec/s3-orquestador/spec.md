# s3 — Orquestador que no crece sin control

Dominio de la skill `corrida-orquestada`. Propuesta 4 de la revisión: orquestadores de hasta 958 k de
contexto y una sesión madre Opus con contexto medio de 545 k.

### Requirement: R-ORQ-001 — El orquestador DEBE pasar el relevo antes de que su contexto crezca sin control

La skill manda que, al llegar a unos 300 k de contexto o tras dos olas, el orquestador escriba su
archivo de estado de la corrida (jornada, delegación, tickets por fase, worktrees, decisiones
pendientes) y siga en una sesión nueva que arranca por ese archivo y `valmen journey next --wave`.

#### Scenario: Corrida de 27 tickets
- **GIVEN** una corrida que pasa de dos olas
- **WHEN** el orquestador termina la segunda
- **THEN** existe el archivo de estado y la skill manda continuar en una sesión nueva desde él

### Requirement: R-ORQ-002 — La skill DEBERÍA abrir una sesión nueva por feature en vez de reutilizar la sesión madre

Registrar o ejecutar una feature nueva arranca en una sesión nueva; la sesión madre de planificación
no acumula corridas.

#### Scenario: Segunda feature el mismo día
- **GIVEN** una sesión que ya corrió una feature
- **WHEN** el PO pide ejecutar otra
- **THEN** la skill indica abrirla en una sesión nueva con el archivo de estado como contexto
