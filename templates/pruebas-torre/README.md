# Candado de cupos de la torre

Referencia versionada en el harness, para copiar a un proyecto que envía sus pruebas a otra
máquina (la torre). El motor no toca la red: el candado vive en el script que corre allí.

## Qué trae

`candado-cupos.sh` define `con_cupo -- <comando>`:

- Toma uno de N cupos con `flock -n` sobre `$BASE/carril.<n>.lock`, en orden.
- N sale de `$BASE/cupos` (un entero) y lo declara la máquina remota, no el Mac que envía. Sin
  ese archivo, N es 2.
- Con todos los cupos ocupados espera rotando e imprime a stderr
  `[pruebas-torre] esperó <s>s por un cupo`.
- El descriptor vive en el proceso que corre el comando: al terminar o morir (SSH caído,
  `kill -9`) el kernel lo cierra y el cupo queda libre sin intervención.
- Requiere `flock` (util-linux) en la torre.
- `con_cupo --liviana -- <comando>` es para una prueba liviana (un archivo o un módulo, no la
  suite): con `$BASE/cupos-livianos` toma uno de esos cupos sobre `carril-liviano.<n>.lock` y no
  espera a las pesadas. Sin ese archivo, toma un cupo de la fila pesada, como antes.

## Cómo se enchufa

En el `pruebas-torre-remoto.sh` del proyecto, que corre en la torre, se carga y se envuelve el
comando que antes corría sin candado:

```sh
BASE="${BASE:-$HOME/pruebas-torre}"
. "$(dirname "$0")/candado-cupos.sh"

case "$1" in
  backend)  con_cupo -- ./scripts/verify-change.sh backend ;;
  frontend) con_cupo -- ./scripts/verify-change.sh frontend ;;
esac
```

## Quién elige el destino

El script de pruebas del proyecto lee `VALMEN_PRUEBAS_DESTINO` (`torre` o `local`) y envía a la
torre solo con `torre`; sin la variable corre en local. No decide por el sistema operativo.
El contrato completo está en `docs/08-ADOPCION.md`, sección «Pruebas por equipo».
