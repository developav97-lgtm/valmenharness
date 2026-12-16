# m1 — Una fila para las pruebas livianas, con su propio tope

Dominio del carril (`packages/engine/src/test-lane.ts`: `withTestLane`, `envolverConCarril`, `isLaneCommand`), del bloque `pruebas` del binding (`packages/adapter/src/machine-bindings.ts`) y de la configuración del proyecto (`test-lane` en `.valmen/config.yaml`).

### Requirement: R-LIV-001 — El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados

Una clave nueva de `.valmen/config.yaml`, por ejemplo `test-lane-light`, lista los prefijos de los comandos livianos. `test-lane` sigue listando los pesados. Un comando que no está en ninguna de las dos corre sin fila.

#### Scenario: SaiOpenCloud con livianas y pesadas
- **GIVEN** `test-lane: [bash .valmen/scripts/pruebas-backend.sh suite, sh .valmen/scripts/ng-test.sh]` y `test-lane-light: [bash .valmen/scripts/pruebas-backend.sh test, sh .valmen/scripts/go-test.sh]`
- **WHEN** el gate corre `bash .valmen/scripts/pruebas-backend.sh test db ModVentas`
- **THEN** el comando hace la fila de livianas, no la de pesadas

### Requirement: R-LIV-002 — El binding DEBE poder declarar cuántas pruebas livianas caben a la vez

El bloque `pruebas` acepta `cupos-livianos` (entero ≥ 1) junto a `cupos`. Las dos filas usan candados distintos en `<home>/.valmen/` y no se esperan entre sí.

#### Scenario: Tres livianas y una pesada en la torre
- **GIVEN** `pruebas: { destino: local, cupos: 1, cupos-livianos: 3 }`
- **WHEN** llegan a la vez 4 comandos livianos y 2 pesados
- **THEN** corren 3 livianos y 1 pesado, y los otros esperan su fila

### Requirement: R-LIV-003 — Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento

Sin `test-lane-light`, o sin `cupos-livianos`, todo queda como hoy: los livianos corren sin fila y la fila de pesados usa `cupos`.

#### Scenario: Proyecto sin la clave nueva
- **GIVEN** un `config.yaml` sin `test-lane-light`
- **WHEN** corre un comando que no está en `test-lane`
- **THEN** corre sin esperar, como antes

### Requirement: R-LIV-004 — El recibo DEBE decir en qué fila corrió cada comando

El resultado de cada comando del carril guarda la fila (`heavy` o `light`) junto a `laneDestination`, `laneSlot` y `laneWaitMs`.

#### Scenario: Medición por fila
- **GIVEN** recibos con comandos de las dos filas
- **WHEN** se suman las esperas
- **THEN** se distinguen las de livianas de las de pesadas
