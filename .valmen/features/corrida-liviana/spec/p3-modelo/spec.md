# p3 — El modelo según el tipo de ticket

Dominio del routing por rol (`packages/adapter/src/routing.ts:164-180`, consumido por
`valmen journey brief`) y de la skill `corrida-orquestada`.

### Requirement: R-MOD-001 — El routing DEBE poder fijar el modelo de una fase por tipo de ticket

`routing.yaml` admite, por rol de fase, una excepción por tipo de ticket (por ejemplo
`agent-implementation` en Opus solo para SYNC y SECURITY). `valmen journey brief` y `ver_perfiles`
resuelven el modelo con el tipo del ticket y dicen el origen: el perfil, o la excepción del tipo.
Sin excepciones declaradas, el resultado es el de hoy.

#### Scenario: BUGFIX con excepción solo para SYNC
- **GIVEN** un routing con `agent-implementation` en Sonnet y la excepción SYNC en Opus
- **WHEN** se pide el brief de implementación de un BUGFIX
- **THEN** el modelo es Sonnet y el origen dice «perfil»

#### Scenario: SYNC
- **GIVEN** el mismo routing
- **WHEN** se pide el brief de implementación de un SYNC
- **THEN** el modelo es Opus y el origen dice «excepción del tipo SYNC»

### Requirement: R-MOD-002 — El brief de implementación DEBE exigir un subagente nuevo con el plan aprobado como único traspaso

El brief de la fase implementación dice que la hace un subagente nuevo, con el modelo resuelto, y
que no se reutiliza al subagente del análisis ni del plan. La skill `corrida-orquestada` lo repite
en su cuerpo.

#### Scenario: Brief de implementación
- **GIVEN** un ticket `approved`
- **WHEN** se pide su brief
- **THEN** el brief nombra el modelo, pide un subagente nuevo y cita la sección del plan como traspaso

### Requirement: R-MOD-003 — La jornada DEBERÍA avisar cuando el modelo de la sesión orquestadora no es el del routing

Al iniciar o retomar una corrida, el motor compara el modelo que declara la sesión con el del rol
`orchestrator` y, si difieren, lo dice en una línea con el modelo esperado. No detiene la corrida.

#### Scenario: Orquestador en Opus con routing en Sonnet
- **GIVEN** un routing con `orchestrator` en Sonnet
- **WHEN** una sesión que declara Opus inicia la corrida
- **THEN** la salida avisa la diferencia y la corrida sigue
