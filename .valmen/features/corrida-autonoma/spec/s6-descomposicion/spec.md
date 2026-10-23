# s6 — Dimensionar antes de materializar

Dominio de la descomposición (`valmen feature decompose`, skill `descomposicion`) y de la
asignación de ids de aprendizajes y ADR en la corrida. Propuesta 6.

### Requirement: R-DIM-001 — La descomposición DEBE estimar el tamaño de cada ticket y rechazar los que pasan el tope

El grafo que propone el arquitecto lleva, por ticket, una estimación de líneas y de criterios; la
compuerta de cobertura rechaza un ticket estimado sobre 20 criterios o sobre unas 900 líneas, y lo
devuelve para partirlo antes de materializar.

#### Scenario: Ticket estimado en 24 criterios
- **GIVEN** un grafo con un ticket estimado en 24 criterios
- **WHEN** se valida la descomposición
- **THEN** se rechaza nombrando ese ticket y no se materializa

### Requirement: R-DIM-002 — El orquestador DEBE asignar los ids de AP y ADR de la corrida

Los subagentes no eligen el siguiente id de `aprendizajes.md` ni de `decisions.md`: el orquestador
los asigna en el brief de cada ticket, y dos tickets de la misma ola no reciben el mismo.

#### Scenario: Dos subagentes registran un aprendizaje
- **GIVEN** dos tickets de la misma ola que registran un aprendizaje
- **WHEN** se integran
- **THEN** no hay conflicto de id en `aprendizajes.md`
