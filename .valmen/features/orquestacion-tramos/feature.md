---
schema_version: 2
id: orquestacion-tramos
title: Orquestación por tramos: plan de tramos, relevo como comando, tramos hermanos, consumo del orquestador y worktrees que se limpian solos
state: decomposed
created: 2026-11-29
updated: 2026-11-29
---

# Orquestación por tramos: plan de tramos, relevo como comando, tramos hermanos, consumo del orquestador y worktrees que se limpian solos

## Problema

En las corridas grandes de SaiOpenCloud la sesión orquestadora satura su contexto. En Pedidos
(JOR-20261124, 53 tickets) el PO la vio «perder el hilo» y llegar a responder en inglés, y hubo que
sacar relevos a mano y en cadena (Hoja de ruta → corrida → relevo 1 → relevo 2 → facturar-pedidos):
la sesión de la hoja de ruta perdió el hilo porque la última corrida la lanzó un relevo y no ella.
Fuente: `docs/propuesta-orquestacion-tramos-20261129.md`, sección «Lo que se vio».

- **Sin plan previo.** `armarJornada` (`packages/engine/src/journey-plan.ts:114`) ordena por grafo y
  la ola se calcula en el momento (`journey-wave.ts`). Nadie dice de antemano «esta feature son 4
  sesiones de 13 tickets», aunque los datos existen: `estimated_lines`, `estimated_criteria`,
  `depends_on`, sprints, `affected_files` y la duración por fase en `.valmen/journeys/fases.jsonl`.
- **El relevo es texto.** El estado vive en `~/.valmen/corridas/<proyecto>-<JOR>.md`, que el
  orquestador alarga con apéndices por fecha; cada relevo redescubre las lecciones del anterior.
- **El orquestador no se mide.** El consumo se registra por ticket; la sesión más larga queda como
  `manual:` o no aparece (propuesta 9 de `docs/revision-corridas-saiopencloud-20261026-1101.md`).
- **Los worktrees se acumulan.** El 2026-11-29 SaiOpenCloud tenía 15 worktrees en
  `.claude/worktrees` con 4,8 GB, y el PO los borra a mano. Pedido del PO: que sea automático.

## Objetivo

Que una feature grande se corra en tramos calculados de antemano, cada uno una sesión orquestadora
con presupuesto acotado, lanzados como hermanos por la sesión administradora, con un relevo que
genera el motor desde el registro, el consumo del orquestador medido y los worktrees integrados
retirados sin intervención del PO.

## Alcance

- Dentro:
  - `valmen journey plan --tramos`: parte la feature en tramos con tope de tickets, olas o tokens
    estimados (por defecto 12, 3 y 350 k), respetando `depends_on`, sprints y `affected_files`
    compartidos, calibrado con `fases.jsonl`.
  - `valmen journey relevo --escribir` y `--leer`: estado del tramo generado del registro en
    `.valmen/journeys/<JOR>/tramo-N.json` y un resumen md que se reescribe.
  - Tramos hermanos: la skill `corrida-orquestada` manda que la sesión administradora lance cada
    tramo con contexto fresco y el brief de `relevo --leer`; un tramo nunca lanza a otro.
  - Consumo de la sesión orquestadora leído de su transcripción y registrado en la jornada al
    cerrar el tramo.
  - Retiro por defecto del worktree al integrar, limpieza en `relevo --escribir` y en el cierre de
    jornada con espacio liberado, y `valmen worktree prune` a pedido en dry-run.
- Fuera:
  - Contexto base liviano, caché, modelo por rol, dependencia «entregada e integrada» y reservas
    huérfanas (A4–A6, A8, A9): feature `orquestacion-costos`.
  - El endpoint y la vista de la corrida (B): feature `vista-corrida`.
  - Varias personas y ramas por feature (C): feature `multi-desarrollador`.
  - Lanzar sesiones desde el motor: el harness no tiene `start_session`; lo hace la sesión
    administradora siguiendo la skill, o el PO con un clic en la tarjeta.

## Restricciones

- `@valmen/core` no toca la red y solo `fs.ts` toca el disco.
- Nunca se borra un worktree con cambios sin commit ni uno de una sesión viva: se lista y se deja.
  Nunca `--force` ni `git branch -D`.
- `valmen cleanup --confirm` sigue siendo de la persona; lo automático solo retira lo integrado y
  limpio, con el mismo criterio de `packages/engine/src/limpieza.ts`.
- Los registros append-only (`events.jsonl`, `fases.jsonl`, `handoffs.jsonl`) se leen igual; el
  resumen del tramo es un archivo derivado que se reescribe, no un bloque append-only.
- `journey plan` sin `--tramos` conserva su salida actual.

## Supuestos y decisiones pendientes

- ¿Qué pasa con `~/.valmen/corridas/*.md`? Conservador: se deja de escribir; los existentes no se
  tocan, y `relevo --leer` los ignora.
- ¿La administradora puede lanzar sesiones sola? Depende del cliente: la skill dice ambas vías
  (lanzar con `start_session` o dejar la tarjeta lista para el PO).

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.