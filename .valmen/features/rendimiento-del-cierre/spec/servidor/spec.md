# servidor — Mission Control responde mientras un agente escribe

Dominio de `packages/server/src/server.ts`, su interfaz web y `packages/server/src/gates.ts`.

### Requirement: R-MC-001 — El vigilante NO DEBE avisar por el lock ni por archivos temporales, y DEBE avisar a lo sumo una vez por segundo durante una ráfaga

`.valmen.lock`, los temporales de la escritura atómica y los de editor no producen aviso. Una ráfaga
continua de cambios produce un aviso al cumplirse el tope de espera, no al terminar la ráfaga.

#### Scenario: Solo cambia el lock
- **GIVEN** el servidor vigilando un registro
- **WHEN** se crea y se borra `.valmen.lock`
- **THEN** no se emite ningún aviso a los suscriptores

### Requirement: R-MC-002 — Las lecturas del registro DEBEN servirse de una copia mientras nada cambie en disco

Las consultas de solo lectura que recorren el registro (`/api/tickets`, `/api/inicio`,
`/api/standards`, `/api/features`) guardan su respuesta por proyecto y consulta, y la descartan cuando
el vigilante registra un cambio. Sin vigilante activo no se guarda nada.

#### Scenario: Dos consultas seguidas sin cambios
- **GIVEN** una respuesta de `/api/tickets` ya servida
- **WHEN** llega la misma consulta sin que cambie ningún archivo
- **THEN** la respuesta es idéntica y no se relee ningún `ticket.md`

### Requirement: R-MC-003 — La interfaz DEBE agrupar los refrescos y no refrescar una pestaña oculta

Los avisos que llegan dentro de la ventana de agrupación producen una sola ronda de consultas; una
pestaña oculta la difiere hasta volver a ser visible.

#### Scenario: Diez avisos en un segundo
- **GIVEN** una pestaña visible en el tablero
- **WHEN** llegan diez avisos de cambio en un segundo
- **THEN** se hace una sola ronda de consultas

### Requirement: R-MC-004 — Un gate lanzado desde la interfaz NO DEBE bloquear las demás consultas

El gate corre en un proceso aparte; mientras corre, el servidor contesta las demás consultas y el
resultado es el mismo recibo que deja el CLI.

#### Scenario: Gate de un minuto
- **GIVEN** un gate con un comando que tarda un minuto, lanzado desde la interfaz
- **WHEN** llega `/api/tickets` mientras corre
- **THEN** se contesta sin esperar al gate
