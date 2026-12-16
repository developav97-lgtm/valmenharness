# Diseño — pruebas-por-equipo

## D1. Dónde se declara el destino y los cupos

- **A) `.valmen/config.yaml` del proyecto.** Se versiona y lo comparten todos: el PO y sus
  compañeros tendrían el mismo destino. Descartada.
- **B) Variables de entorno sueltas** (`SAIOPEN_PRUEBAS_EN_MAC`, `PRUEBAS_PARALELO`). Es lo de hoy:
  cada script inventa la suya y el motor no las conoce, así que no puede saltarse el candado local.
- **C) `~/.valmen/bindings.local.yaml`, bloque `pruebas` por proyecto.** Ya es el archivo de la
  máquina, no se versiona y tiene esquema cerrado y validado (`machine-bindings.ts:138`).
  **Elegida.** Se suma como clave opcional del esquema 1: un binding de hoy sigue siendo válido.

## D2. Cómo se entera el script del destino

- **A) El script lee el YAML del binding.** Cada proyecto tendría que analizar el archivo.
- **B) El motor pasa `VALMEN_PRUEBAS_DESTINO`, `VALMEN_PRUEBAS_CUPOS` y `VALMEN_PRUEBAS_PARALELO`.**
  El motor ya resolvió el binding; el script solo lee variables. En `qa-agent`, que corre con
  entorno mínimo, el motor las agrega él mismo: no son secretos ni dependen de `env-passthrough`.
  **Elegida.**

## D3. El carril local con N cupos

- **A) Un contador en un archivo.** Exige leer, sumar y escribir con exclusión: otra fuente de
  candados huérfanos.
- **B) N archivos de candado** (`test-lane.lock`, `test-lane.1.lock`, …), cada uno tomado con
  `O_CREAT|O_EXCL` y el pid del dueño, como hoy. Se toma el primero libre. Con `cupos: 1` es
  exactamente el archivo de hoy. **Elegida.**

## D4. El candado de la torre

El motor no toca la red (`@valmen/core`), así que el candado no puede tomarlo el Mac sobre la torre.
Lo toma el script que ya corre allá, con `flock` sobre `$BASE/carril.<n>.lock`, que el sistema
libera si el proceso muere. N sale de un archivo de la torre (por ejemplo `$BASE/cupos`); sin él, 2.
El harness entrega la referencia; cada proyecto la copia a su script remoto.

## Reversión

Borrar el bloque `pruebas` del binding devuelve el comportamiento de hoy: local, un cupo, el
mismo archivo de candado.
