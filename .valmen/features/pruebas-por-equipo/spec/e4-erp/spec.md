# e4 — La configuración de pruebas para SaiopenERP

Dominio de la documentación de adopción (`docs/08-ADOPCION.md`) y de la plantilla de configuración
de un proyecto. SaiopenERP todavía no tiene `.valmen/`; su estructura es `BackEnd/` (Django,
`manage.py`), `FrontEnd/` y `WebSocket/`, con `scripts/verify-change.sh` en BackEnd y FrontEnd.

### Requirement: R-ERP-001 — El harness DEBE entregar una plantilla de configuración de pruebas para un proyecto multi-desarrollador

La plantilla trae `test-commands`, `test-lane`, `full-suite-commands` y `qa-agent.env-passthrough`
para un monorepo con backend Django y frontend Angular, y un ejemplo de bloque `pruebas` del
binding para cada perfil: quien prueba en la torre y quien prueba en su equipo.

#### Scenario: Compañero que adopta el ERP
- **GIVEN** un desarrollador que clona SaiopenERP en su Mac
- **WHEN** sigue la guía de adopción
- **THEN** declara `destino: local` con sus cupos y paralelo, y sus pruebas no van a la torre

#### Scenario: El PO en el ERP
- **GIVEN** el Mac del PO con SaiOpenCloud y SaiopenERP declarados con `destino: torre`
- **WHEN** corren pruebas de los dos proyectos a la vez
- **THEN** ambos usan los cupos de la torre, que los ordena junto con los de sus compañeros que la usen
