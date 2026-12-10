# motor — Una lectura del registro por mutación

Dominio de `packages/engine/src/mutate.ts` y `packages/engine/src/discovery.ts`.

### Requirement: R-MUT-001 — Una mutación DEBE leer cada ticket del registro una sola vez

`finalizeMutation` lista el registro una vez y con esa lista valida el registro, comprueba las
referencias a otros tickets y regenera el índice. `findAllTickets` no se llama por cada referencia.

#### Scenario: Mutación en un registro con referencias cruzadas
- **GIVEN** un registro de 200 tickets donde cada uno referencia a otros dos
- **WHEN** se anexa una evidencia a un ticket
- **THEN** cada `ticket.md` se lee del disco a lo sumo dos veces y la mutación queda escrita con su evento

### Requirement: R-MUT-002 — La mutación NO DEBE aceptar lo que antes rechazaba

Un registro con un ticket inválido, una referencia a un ticket inexistente o un índice que no se puede
escribir se rechaza con el mismo mensaje y sin escribir nada.

#### Scenario: Referencia a un ticket que no existe
- **GIVEN** un ticket cuyo texto nuevo referencia un identificador ausente del registro
- **WHEN** se intenta la mutación
- **THEN** falla con el error de esquema de siempre y el archivo en disco no cambia
