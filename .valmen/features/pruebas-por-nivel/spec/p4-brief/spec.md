# p4 — El brief del subagente prueba lo suyo

Dominio del brief de fase (`valmen journey brief`) y de la skill `pruebas-unitarias`.

### Requirement: R-BRF-001 — El brief de implementación DEBE pedir solo las pruebas puntuales del ticket

El brief lista los comandos de prueba de los criterios del ticket y dice que no se corre un módulo
ni una app entera: eso es de la suite del sprint.

#### Scenario: Ticket de ModInventory
- **GIVEN** un ticket con criterios `manage.py test ModInventory.tests.test_x`
- **WHEN** se escribe su brief de implementación
- **THEN** el brief nombra esos comandos y prohíbe `manage.py test ModInventory` entero

### Requirement: R-BRF-002 — El brief DEBE pedir no repetir una prueba sin haber editado

Volver a correr el mismo comando sin cambiar archivos entre una corrida y la siguiente no prueba
nada nuevo. El brief lo dice, junto con el gate, que ya reutiliza el resultado (R-QAG-003).

#### Scenario: Tres corridas seguidas
- **GIVEN** un subagente que acaba de pasar `ng-test.sh '**/x*.spec.ts'`
- **WHEN** no editó nada
- **THEN** el brief le dice que no lo vuelva a correr
