# Diseño — limpieza-al-integrar

## Decisión 1: «reiniciar codegraph» se hace cerrando, no relanzando

`codegraph serve --mcp` es un servidor MCP por stdio, hijo de cada sesión de Claude. El harness no puede relanzarlo dentro de una sesión ajena: si lo mata, esa sesión pierde las herramientas de codegraph hasta que se reabra.

- A) Matar todos los codegraph al integrar → libera todo, pero rompe las sesiones que siguen trabajando.
- B) Cerrar solo los del worktree integrado y los huérfanos, y reportar el resto → no rompe nada vivo; la sesión nueva levanta su codegraph limpio. **Elegida.**
- C) No tocar procesos, solo reportar → no resuelve lo que pidió el PO.

La sesión de un proceso se ubica por el directorio de trabajo de su proceso padre (`lsof -p <ppid> -d cwd` en macOS, `/proc/<ppid>/cwd` en Linux).

## Decisión 2: la limpieza va después del commit de integración y no lo condiciona

Los tres pasos (poda, Docker, codegraph) corren en ese orden después de que la integración terminó, cada uno aislado: el fallo de uno no detiene a los otros ni cambia el código de salida. Reusa el recibo de `.valmen/backups/cleanup/` de `aplicarPoda`.

## Decisión 3: Docker por lista cerrada y etiqueta compose

Igual que `limpieza-git.ts`, el barrido solo corre comandos de una lista cerrada: `docker container prune --filter label=com.docker.compose.project=<proyecto>`, `docker image prune` (solo colgantes, sin `-a`), `docker builder prune --filter until=24h` y `docker volume ls --filter dangling=true` (solo lectura). Nunca `docker system prune -a` ni `docker volume prune`.
