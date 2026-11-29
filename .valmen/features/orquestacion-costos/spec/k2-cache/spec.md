# k2 — Caché del brief y espera sin bucle

Dominio del brief de subagente (`packages/engine/src/journey-brief.ts`) y de la skill
`corrida-orquestada`.

### Requirement: R-CACHE-001 — El brief DEBE empezar con un prefijo estable y dejar al final lo propio del ticket

El prefijo (contrato, comandos y reglas de la fase) es idéntico byte a byte para dos tickets de la
misma fase y el mismo proyecto; el id, el estado, el plan y las pruebas del ticket van después.

#### Scenario: Dos briefs de implementación del mismo tramo
- **GIVEN** dos tickets en `approved` del mismo proyecto
- **WHEN** se piden sus briefs de implementación
- **THEN** ambos comparten el mismo prefijo hasta un separador declarado, y difieren solo después

### Requirement: R-CACHE-002 — La skill DEBE mandar que el orquestador espere las notificaciones y NO DEBE consultar en bucle

El orquestador no repite `journey next --wave` ni lee el estado de los subagentes mientras corren:
espera la notificación de fin del subagente.

#### Scenario: Ola con tres subagentes
- **GIVEN** tres subagentes en segundo plano
- **WHEN** el orquestador espera
- **THEN** no corre comandos de consulta hasta recibir la notificación de alguno
