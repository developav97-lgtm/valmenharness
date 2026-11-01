# s8 — Consumo medido

Dominio del registro de consumo (`add-ai-usage`, `packages/engine/src/append.ts`) y del cierre.
Propuesta 9 de la revisión.

### Requirement: R-CON-001 — El consumo de un subagente DEBE leerse de su transcripción

Dado el id del subagente o su transcripción (`<sesion>/subagents/agent-*.jsonl`), el registro de
consumo suma por `message.id` sin repetir los tokens de entrada, escritura y lectura de caché, y salida
por modelo, y lo anota en el ticket con números en vez de `manual:`.

#### Scenario: Subagente de implementación
- **GIVEN** la transcripción de un subagente con 140 turnos
- **WHEN** se registra su consumo en el ticket
- **THEN** la entrada trae los cuatro números y el modelo, sin contar dos veces un mismo `message.id`

### Requirement: R-CON-002 — total_tokens DEBE contar igual en todas las entradas

`total_tokens` de una entrada es la suma de entrada, escritura de caché, lectura de caché y salida, en
todas las rutas que registran consumo.

#### Scenario: Dos rutas de registro
- **GIVEN** la misma transcripción registrada por `add-ai-usage` y por el cierre
- **WHEN** se comparan las entradas
- **THEN** `total_tokens` coincide
