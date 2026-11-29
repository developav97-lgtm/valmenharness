# Verificación — Orquestación por tramos: plan de tramos, relevo como comando, tramos hermanos, consumo del orquestador y worktrees que se limpian solos

Feature: `orquestacion-tramos` · generado el 2026-11-29 desde el registro de tickets.

Tickets del grafo: 8 · cerrados: 0 · pendientes: 8.

## Tickets

### FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129 — journey plan --tramos parte la feature en tramos dentro del presupuesto

- Estado: awaiting_user_tests · QA: pending

### FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129 — Evento de consumo del orquestador separado del consumo de los tickets

- Estado: awaiting_user_tests · QA: pending

### FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129 — Retiro seguro de worktrees integrados al integrar y con worktree prune

- Estado: awaiting_user_tests · QA: pending

### FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129 — Plan de tramos calibrado con fases.jsonl, con duración, costo y --json

- Estado: awaiting_user_tests · QA: pending
- Evidencia:
  - x-suite: Suite del sprint S2 de orquestacion-tramos en rojo: `npx vitest run` — npx vitest run: 4 fallos de 6412. cli-tabla-comandos C6 y R-MSG-003 los causó CALIBRACION (corregido en 9982a554). qa-agent y qa-por-politica ya fallaban en la base 2f5eeab7, antes de la corrida.

### FEATURE-ENGINE-RELEVO-TRAMO-20261129 — journey relevo escribe el estado del tramo y lee el brief del siguiente

- Estado: awaiting_user_tests · QA: pending
- Evidencia:
  - x-suite: Suite del sprint S2 de orquestacion-tramos en rojo: `npx vitest run` — npx vitest run: 4 fallos de 6412. cli-tabla-comandos C6 y R-MSG-003 los causó CALIBRACION (corregido en 9982a554). qa-agent y qa-por-politica ya fallaban en la base 2f5eeab7, antes de la corrida.

### FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 — Registrar el consumo de la sesión orquestadora al cerrar el tramo

- Estado: awaiting_user_tests · QA: pending

### FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129 — Relevo y cierre de jornada retiran worktrees integrados y reportan espacio

- Estado: awaiting_user_tests · QA: pending

### DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129 — Skill corrida-orquestada con tramos hermanos lanzados por la administradora

- Estado: awaiting_user_tests · QA: pending

## Pendiente del PO

- FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129: en awaiting_user_tests; espera su validación.
- FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129: en awaiting_user_tests; espera su validación.
- FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129: en awaiting_user_tests; espera su validación.
- FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129: en awaiting_user_tests; espera su validación.
- FEATURE-ENGINE-RELEVO-TRAMO-20261129: en awaiting_user_tests; espera su validación.
- FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129: en awaiting_user_tests; espera su validación.
- FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129: en awaiting_user_tests; espera su validación.
- DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129: en awaiting_user_tests; espera su validación.
