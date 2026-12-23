# Verificación — Limpieza al integrar: worktrees, Docker y codegraph

Feature: `limpieza-al-integrar` · generado el 2026-12-23 desde el registro de tickets.

Tickets del grafo: 4 · cerrados: 4 · pendientes: 0.

## Tickets

### FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223 — Integrar un worktree lo poda si quedó limpio y reporta el espacio liberado

- Estado: closed · QA: approved
- Cierre técnico: integrate mide los bytes del retiro, llama a podarAgentesInactivos (poda acotada a agent-* con 24 h sin actividad git, con recibo) y atrapa los fallos del retiro y de la poda como avisos con salida 0
- Cierre funcional: Al integrar un ticket se libera el disco de su worktree y de los worktrees viejos de subagentes, y la salida dice cuánto se liberó
- Evidencia:
  - automated-test: npx vitest run tests/poda-al-integrar.test.ts 11/11; regresión de worktrees 70/70; npx tsc --build sin errores; suite completa 428/430 archivos, la falla de cascada-guionada pasa sola 63/63; qa-mechanical approve

### FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223 — El recibo de limpieza registra recursos de Docker y sigue leyendo los viejos

- Estado: closed · QA: approved
- Cierre técnico: Módulo recibo-limpieza: formato tipado con sección docker opcional, lector compatible con recibos viejos y registrarDockerEnRecibo; aplicarVista escribe con él sin cambiar el contenido
- Cierre funcional: Lo que borre el barrido de Docker queda en el mismo recibo de recuperación que la poda
- Evidencia:
  - automated-test: npx vitest run tests/recibo-limpieza-docker.test.ts 5/5; regresión de la poda 29/29; tsc y eslint sin errores; qa-mechanical approve

### FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223 — Barrer restos de Docker del worktree integrado sin tocar volúmenes

- Estado: closed · QA: approved
- Cierre técnico: barrerDocker con lista cerrada: container rm de los detenidos por etiqueta compose de cada worktree quitado, image rm de los colgantes, builder prune until=24h y volume ls dangling solo reportado; escribe la sección docker del recibo; VALMEN_BARRIDO_DOCKER=0 lo apaga
- Cierre funcional: Al integrar en la torre se borran los restos de Docker que dejó el worktree, sin tocar volúmenes, y la salida dice cuánto se liberó
- Evidencia:
  - automated-test: npx vitest run tests/barrido-docker.test.ts 12/12; regresión de integrate 45/45; tsc y eslint sin errores; qa-mechanical approve

### FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223 — Cerrar el codegraph de la sesión integrada y los huérfanos al integrar

- Estado: closed · QA: approved
- Cierre técnico: cerrarCodegraph: SIGTERM y SIGKILL a codegraph serve --mcp huérfanos o con la sesión dentro de un worktree quitado, con la línea reconfirmada; los demás en uso con su antigüedad; VALMEN_CIERRE_CODEGRAPH=0 lo apaga
- Cierre funcional: Al integrar se cierra el codegraph que dejó la sesión del ticket y los huérfanos, y se listan los que siguen abiertos
- Evidencia:
  - automated-test: npx vitest run tests/codegraph-cierre.test.ts 9/9; regresión de integrate 54/54; tsc y eslint sin errores; inspector real comprobado en solo lectura; qa-mechanical approve

## Pendiente del PO

Nada: todos los tickets están cerrados.
