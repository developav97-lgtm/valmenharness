# e1 — Cada máquina declara dónde corren sus pruebas

Dominio del archivo por máquina `~/.valmen/bindings.local.yaml` (`packages/adapter/src/machine-bindings.ts`,
esquema cerrado en `parseMachineBindings`, línea 138) y de quien lo lee en el motor
(`packages/engine/src/machine-capacity.ts:267`).

### Requirement: R-EQP-001 — El binding de un proyecto DEBE poder declarar el destino, los cupos y el paralelo de sus pruebas

Cada proyecto del binding acepta un bloque opcional `pruebas` con `destino` (`local` o `torre`),
`cupos` (entero ≥ 1) y `paralelo` (entero ≥ 1). El archivo sigue sin versionarse y sin secretos.

#### Scenario: El PO prueba en la torre
- **GIVEN** `projects.saiopencloud.pruebas: { destino: torre, paralelo: 6 }` en el binding del Mac del PO
- **WHEN** el motor resuelve las pruebas de SaiOpenCloud en esa máquina
- **THEN** el destino es `torre` y el paralelo es 6

#### Scenario: Un compañero prueba en su equipo
- **GIVEN** `projects.saiopen-erp.pruebas: { destino: local, cupos: 1, paralelo: 2 }` en el binding de su Mac
- **WHEN** el motor resuelve las pruebas del ERP
- **THEN** el destino es `local`, con 1 cupo y paralelo 2

### Requirement: R-EQP-002 — Sin declaración, las pruebas DEBEN correr en local con un cupo

Un binding sin bloque `pruebas`, o una máquina sin binding, se comporta como hoy: destino `local`,
1 cupo y el paralelo que el script del proyecto tenga por defecto.

#### Scenario: Máquina nueva sin binding
- **GIVEN** un equipo sin `~/.valmen/bindings.local.yaml`
- **WHEN** corre `qa-mechanical` con un comando del carril
- **THEN** usa el candado local con un cupo, igual que antes de esta feature

### Requirement: R-EQP-003 — El binding NO DEBE aceptar un valor inválido en el bloque de pruebas

Un destino distinto de `local` o `torre`, o cupos o paralelo que no sean enteros positivos, se
rechazan con un mensaje que nombra la clave y el archivo.

#### Scenario: Destino mal escrito
- **GIVEN** `pruebas: { destino: nube }`
- **WHEN** se lee el binding
- **THEN** falla con «bindings.local.yaml: "pruebas.destino" debe ser local o torre»
