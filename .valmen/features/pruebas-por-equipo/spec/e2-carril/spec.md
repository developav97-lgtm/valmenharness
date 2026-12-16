# e2 — Un carril con N cupos, donde corren las pruebas

Dominio del carril de pruebas (`packages/engine/src/test-lane.ts`, `withTestLane` línea 98 y
`envolverConCarril` línea 177), de quien lo usa (`evaluators.ts:295`, `test-setup.ts:62`) y del
recibo de `qa-mechanical` (`packages/gate-command/src/command.ts:128`, `laneWaitMs`).

### Requirement: R-CUP-001 — El carril local DEBE admitir tantos comandos a la vez como cupos declare la máquina

Con destino `local` y `cupos: N`, hasta N comandos del carril corren a la vez en la máquina; el
siguiente espera, acotado por `test-timeout` como hoy. Los candados siguen fuera de cualquier
worktree, en `<home>/.valmen/`, y uno huérfano se toma sin esperar.

#### Scenario: Dos cupos y tres subagentes
- **GIVEN** `cupos: 2` y tres sesiones que lanzan un comando del carril a la vez
- **WHEN** corren
- **THEN** dos corren a la vez y la tercera espera a que se libere un cupo

#### Scenario: Un cupo, como hoy
- **GIVEN** una máquina sin bloque `pruebas`
- **WHEN** dos sesiones lanzan un comando del carril
- **THEN** corren de a una, con el mismo comportamiento de `test-lane.lock`

### Requirement: R-CUP-002 — Con destino torre, el motor NO DEBE tomar el candado local

La fila de un comando que va a la torre la hace la torre. El motor corre el comando sin esperar el
candado de la máquina y lo marca en el recibo como destino `torre`.

#### Scenario: Seis subagentes del PO contra la torre
- **GIVEN** `destino: torre` en el binding del PO
- **WHEN** seis subagentes lanzan comandos del carril a la vez
- **THEN** ninguno espera en el Mac y `laneWaitMs` local es 0

### Requirement: R-CUP-003 — El motor DEBE pasar el destino, los cupos y el paralelo a los comandos de prueba

Los comandos del carril reciben `VALMEN_PRUEBAS_DESTINO`, `VALMEN_PRUEBAS_CUPOS` y
`VALMEN_PRUEBAS_PARALELO` con los valores del binding, también en `qa-agent`, que hoy corre con un
entorno mínimo (`packages/engine/src/qa-agent.ts:56`).

#### Scenario: qa-agent en la máquina de un compañero
- **GIVEN** `destino: local, paralelo: 2` y una corrida de `qa-agent`
- **WHEN** corre un criterio del carril
- **THEN** el comando ve `VALMEN_PRUEBAS_DESTINO=local` y `VALMEN_PRUEBAS_PARALELO=2`

### Requirement: R-CUP-004 — El recibo DEBE guardar el destino, el cupo usado y la espera

Cada resultado de comando del carril guarda `laneDestination` (`local` o `torre`), el cupo que
ocupó en local y `laneWaitMs`, para medir la holgura de cada equipo y de la torre.

#### Scenario: Medición de la espera
- **GIVEN** un mes de recibos con destino local y torre
- **WHEN** se suman las esperas por destino
- **THEN** se distinguen las horas esperadas en cada Mac de las esperadas en la torre
