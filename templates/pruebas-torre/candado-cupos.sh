#!/usr/bin/env bash
# Candado de N cupos para la máquina que corre las pruebas (la torre).
#
# Se carga con `. candado-cupos.sh` y se usa como `con_cupo -- <comando> [args...]`.
#
#   BASE    directorio de la máquina remota con los archivos del candado (obligatorio).
#   cupos   archivo opcional `$BASE/cupos` con un entero N: cuántas corridas a la vez. Lo declara
#           la máquina remota, no el Mac que envía. Sin él, N es 2.
#
# Cada cupo es un `flock` sobre `$BASE/carril.<n>.lock`. El descriptor lo tiene el proceso que
# corre el comando: al terminar o al morir (se cae la conexión SSH, kill -9) el kernel lo cierra
# y el cupo queda libre sin que nadie intervenga. Requiere `flock` (util-linux) en la torre.

con_cupo() {
  [ "${1:-}" = "--" ] && shift
  [ "$#" -gt 0 ] || { echo "[pruebas-torre] con_cupo: falta el comando tras --" >&2; return 64; }
  local base="${BASE:?[pruebas-torre] BASE no está definido}"
  local n=2
  if [ -r "$base/cupos" ]; then
    n="$(tr -dc '0-9' < "$base/cupos")"
    case "$n" in '' | 0*) n=2 ;; esac
  fi

  local inicio="$SECONDS" i rc espero=0
  while :; do
    i=1
    while [ "$i" -le "$n" ]; do
      exec 9> "$base/carril.$i.lock" || return 70
      if flock -n 9; then
        # Solo se informa la espera si hubo que dormir: $SECONDS es entero y cruzar un segundo
        # sin esperar no es una espera.
        [ "$espero" = 1 ] && echo "[pruebas-torre] esperó $((SECONDS - inicio))s por un cupo" >&2
        "$@"
        rc=$?
        exec 9>&-
        return "$rc"
      fi
      exec 9>&-
      i=$((i + 1))
    done
    espero=1
    sleep 1
  done
}
