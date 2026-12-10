# recibos — Cola de salida legible

Dominio de `packages/gate-command/src/command.ts`.

### Requirement: R-REC-001 — La cola de salida de un recibo DEBE guardarse sin secuencias de terminal ni líneas de progreso sobrescritas

Antes de recortar la cola se quitan las secuencias de escape ANSI y, de cada línea reescrita con
retorno de carro, queda solo su último estado. La huella y el tamaño siguen calculándose sobre la
salida original.

#### Scenario: Salida de Karma con barra de progreso
- **GIVEN** un comando cuya salida trae 200 líneas de progreso reescritas y un resumen final
- **WHEN** se guarda el resultado en el recibo
- **THEN** la cola no contiene secuencias de escape, incluye el resumen final, y `stdoutSha256` es la huella de la salida original
