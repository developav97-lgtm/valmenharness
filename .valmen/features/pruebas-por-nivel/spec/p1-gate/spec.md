# p1 — El gate qa-mechanical no repite pruebas

Dominio del evaluador por comandos (`packages/gate-command/src/command.ts`, agrupación en
`claveDeGrupo`, línea 378) y del aviso de repetición de `runGate` (`packages/engine/src/gate.ts:626`).

### Requirement: R-QAG-001 — El gate DEBE correr una sola vez cada comando idéntico de un ticket

Si dos o más criterios declaran el mismo comando con los mismos argumentos y el mismo directorio, se
corre una vez y el resultado vale para todos.

#### Scenario: 17 criterios con el mismo ng-test.sh
- **GIVEN** un ticket con 17 criterios `test: sh .valmen/scripts/ng-test.sh '**/adm-account-plan*.spec.ts'`
- **WHEN** se corre `valmen gate qa-mechanical`
- **THEN** el comando corre una sola vez, los 17 criterios tienen su resultado y el recibo atribuye la duración al primero

### Requirement: R-QAG-002 — El gate DEBERÍA agrupar en una corrida los globs de ng-test.sh de un ticket

Los criterios de `ng-test.sh` que solo difieren en el glob corren en una sola invocación con todos
los globs, como ya pasa con `manage.py test`. Si la corrida conjunta falla, cada uno corre solo para
que el recibo diga cuál falló.

#### Scenario: Dos globs distintos
- **GIVEN** criterios con `ng-test.sh '**/a*.spec.ts'` y `ng-test.sh '**/b*.spec.ts'`
- **WHEN** corre el gate
- **THEN** hay una sola invocación de Karma con los dos globs

### Requirement: R-QAG-003 — El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código

Antes de correr, el gate calcula la huella del árbol de código que prueban los comandos (el árbol de
git del worktree, sin `tickets/` ni `.valmen/`) y del conjunto de comandos. Si un recibo
`qa-mechanical` en `approve`, de este ticket o de otro, tiene la misma huella, se reutiliza su
resultado. El recibo nuevo cita el recibo de origen y la huella. Un recibo en `review` o `block`
nunca se reutiliza.

#### Scenario: Repetición tras cambiar solo el ticket
- **GIVEN** un `approve` de qa-mechanical y un cambio solo en `ticket.md`
- **WHEN** se vuelve a correr el gate
- **THEN** no corre ningún comando y el recibo dice «reutilizado de <recibo>, árbol <huella>»

#### Scenario: Fallo de ambiente
- **GIVEN** un recibo en `review` porque el comando no llegó a probar
- **WHEN** se corre otra vez sobre el mismo árbol
- **THEN** los comandos se corren de nuevo

#### Scenario: Cambia el código
- **GIVEN** un `approve` y una edición de un archivo de `FrontEnd/src`
- **WHEN** se corre el gate
- **THEN** los comandos se corren de nuevo
