# e3 — El candado de la torre, con N cupos compartidos

Dominio del contrato entre el harness y los scripts de prueba de un proyecto que envía las pruebas
a otra máquina. El motor no toca la red: el candado vive en el script que corre en la torre. Hoy
SaiOpenCloud lo hace con `pruebas-torre.sh` y `pruebas-torre-remoto.sh`, que solo serializan la
construcción de imágenes (líneas 36-69).

### Requirement: R-TOR-001 — El harness DEBE ofrecer un script de referencia del candado de N cupos para la máquina remota

Un script de referencia, versionado en el harness y copiable a un proyecto, toma uno de N cupos
con `flock` sobre archivos de la máquina remota, corre el comando y lo libera al terminar o al
morir. N lo declara la máquina remota en su propio archivo, no el Mac que envía. Sin declaración,
N es 2.

#### Scenario: Dos desarrolladores, dos cupos
- **GIVEN** la torre con 2 cupos, el PO ocupando uno y un compañero el otro
- **WHEN** llega una tercera corrida
- **THEN** espera a que se libere un cupo y lo informa con el tiempo de espera

#### Scenario: Corrida que muere
- **GIVEN** una corrida que pierde la conexión SSH a la mitad
- **WHEN** el proceso remoto termina
- **THEN** el cupo queda libre sin intervención

### Requirement: R-TOR-002 — Los scripts de prueba DEBERÍAN elegir el destino por `VALMEN_PRUEBAS_DESTINO` y no por el sistema operativo

La skill de pruebas y la referencia documentan que un script con destino remoto lee
`VALMEN_PRUEBAS_DESTINO`; sin la variable, corre en local. La adaptación de los scripts de
SaiOpenCloud es un ticket de ese proyecto.

#### Scenario: Compañero con Mac en el ERP
- **GIVEN** un Mac sin `destino: torre` en su binding
- **WHEN** corre el script de pruebas del backend
- **THEN** corre en el equipo, no en TORRE-LAB
