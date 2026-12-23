---
schema_version: 2
id: limpieza-al-integrar
title: Limpieza al integrar: worktrees, Docker y codegraph
state: decomposed
created: 2026-12-23
updated: 2026-12-23
owner: develop.av97
---

# Limpieza al integrar: worktrees, Docker y codegraph

## Problema

El PO, el 2026-12-23: «se me llena el almacenamiento, por worktrees viejos que quedan ocupando
espacio, imagenes de docker viejas que van quedando, y codegraph», y pidió que «el harness se
encargue de eso de al integrar el worktree lo limpie, que revise que no queden imagenes,
contenedores o volumenes de docker viejos y de reiniciar el codegraph». Aprobó el alcance con
«Ábrela así» y eligió «Feature (Recomendado)» y «Sin volúmenes (Recomendado)».

Medido el 2026-12-23 en el Mac del PO:

1. **Worktrees que no se quitan al integrar.** SaiOpenCloud tiene 28 worktrees que ocupan 23 GB
   en `.claude/worktrees`. La poda existe (`valmen worktree prune`, `aplicarPoda` en
   `packages/engine/src/limpieza.ts:414`), pero solo corre al retirar la jornada
   (`packages/engine/src/jornada-retiro.ts:67`). `integrarWorktree`
   (`packages/engine/src/worktree-integrar.ts:102`) no la llama.
2. **Docker acumula restos en la torre.** Docker no está instalado en el Mac; vive en la torre,
   donde las pruebas levantan imágenes y contenedores por worktree. Hoy nada los barre.
3. **codegraph se queda cargado.** Hay 8 procesos `codegraph serve --mcp` vivos, uno por sesión de
   Claude, algunos con más de dos días. Su índice `.codegraph` de SaiOpenCloud ocupa 4,1 GB.

## Objetivo

Que integrar un worktree deje la máquina como antes de crearlo: sin el worktree, sin los restos
de Docker que dejó y sin el codegraph de su sesión ya terminada, y con un reporte de lo que
liberó y de lo que dejó por seguridad.

## Alcance

- Dentro:
  - Poda del worktree recién integrado, con la poda existente (sin `--force`, con recibo).
  - Barrido de Docker después de integrar, donde Docker exista: imágenes colgantes, contenedores
    detenidos del worktree y caché de compilación vieja. Los volúmenes huérfanos solo se reportan.
  - Cierre de los procesos de codegraph que quedaron huérfanos o que pertenecen a la sesión del
    worktree integrado, para que no queden cargados.
- Fuera:
  - Borrar volúmenes de Docker.
  - Tocar worktrees con cambios sin integrar.
  - Limpiar el índice `.codegraph` en disco.
  - Cerrar el codegraph de una sesión de Claude que sigue trabajando.
- Después: un aviso por Telegram cuando el disco pase un umbral.

## Restricciones

- Ninguna limpieza hace fallar la integración: si falla, se reporta y la integración queda hecha.
- Docker solo toca recursos del proyecto o colgantes; otros proyectos de la torre no se tocan.
- Lo que borra queda en un recibo, como la poda de hoy.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
