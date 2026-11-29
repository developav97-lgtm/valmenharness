# Verificación — Orquestación por tramos: plan de tramos, relevo como comando, tramos hermanos, consumo del orquestador y worktrees que se limpian solos

Feature: `orquestacion-tramos` · generado el 2026-11-29 desde el registro de tickets.

Tickets del grafo: 8 · cerrados: 8 · pendientes: 0.

## Tickets

### FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129 — journey plan --tramos parte la feature en tramos dentro del presupuesto

- Estado: closed · QA: approved
- Cierre técnico: journey plan --tramos parte la feature en tramos dentro del presupuesto; detalle en Plan e Implementación del ticket
- Cierre funcional: journey plan --tramos parte la feature en tramos dentro del presupuesto
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

### FEATURE-CORE-EVENTO-CONSUMO-ORQUESTADOR-20261129 — Evento de consumo del orquestador separado del consumo de los tickets

- Estado: closed · QA: approved
- Cierre técnico: Evento de consumo del orquestador en .valmen/journeys/consumo.jsonl, con tipo y validador en core, escritura en engine y guarda cruzada en addAiUsage
- Cierre funcional: El consumo de la sesión orquestadora se registra aparte del de los tickets, sin doble conteo
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas en verde (consumo-orquestador 10, consumo-fiable 8, journeys 4, jornada-cerrada 16, tsc build), E2E por CLI y suite completa 6363 en verde

### FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129 — Retiro seguro de worktrees integrados al integrar y con worktree prune

- Estado: closed · QA: approved
- Cierre técnico: Retiro seguro de worktrees integrados al integrar y con worktree prune; detalle en Plan e Implementación del ticket
- Cierre funcional: Retiro seguro de worktrees integrados al integrar y con worktree prune
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

### FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129 — Plan de tramos calibrado con fases.jsonl, con duración, costo y --json

- Estado: closed · QA: approved
- Cierre técnico: Plan de tramos calibrado con fases.jsonl, con duración, costo y --json; detalle en Plan e Implementación del ticket
- Cierre funcional: Plan de tramos calibrado con fases.jsonl, con duración, costo y --json
- Evidencia:
  - x-suite: Suite del sprint S2 de orquestacion-tramos en rojo: `npx vitest run` — npx vitest run: 4 fallos de 6412. cli-tabla-comandos C6 y R-MSG-003 los causó CALIBRACION (corregido en 9982a554). qa-agent y qa-por-politica ya fallaban en la base 2f5eeab7, antes de la corrida.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores
  - x-suite: Suite del sprint S2 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores, tras 9982a554 y el BUGFIX.

### FEATURE-ENGINE-RELEVO-TRAMO-20261129 — journey relevo escribe el estado del tramo y lee el brief del siguiente

- Estado: closed · QA: approved
- Cierre técnico: journey relevo escribe el estado del tramo y lee el brief del siguiente; detalle en Plan e Implementación del ticket
- Cierre funcional: journey relevo escribe el estado del tramo y lee el brief del siguiente
- Evidencia:
  - x-suite: Suite del sprint S2 de orquestacion-tramos en rojo: `npx vitest run` — npx vitest run: 4 fallos de 6412. cli-tabla-comandos C6 y R-MSG-003 los causó CALIBRACION (corregido en 9982a554). qa-agent y qa-por-politica ya fallaban en la base 2f5eeab7, antes de la corrida.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores
  - x-suite: Suite del sprint S2 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores, tras 9982a554 y el BUGFIX.

### FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 — Registrar el consumo de la sesión orquestadora al cerrar el tramo

- Estado: closed · QA: approved
- Cierre técnico: Registrar el consumo de la sesión orquestadora al cerrar el tramo; detalle en Plan e Implementación del ticket
- Cierre funcional: Registrar el consumo de la sesión orquestadora al cerrar el tramo
- Evidencia:
  - x-suite: Suite del sprint S3 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

### FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129 — Relevo y cierre de jornada retiran worktrees integrados y reportan espacio

- Estado: closed · QA: approved
- Cierre técnico: Relevo y cierre de jornada retiran worktrees integrados y reportan espacio; detalle en Plan e Implementación del ticket
- Cierre funcional: Relevo y cierre de jornada retiran worktrees integrados y reportan espacio
- Evidencia:
  - x-suite: Suite del sprint S3 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

### DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129 — Skill corrida-orquestada con tramos hermanos lanzados por la administradora

- Estado: closed · QA: approved
- Cierre técnico: Skill corrida-orquestada con tramos hermanos lanzados por la administradora; detalle en Plan e Implementación del ticket
- Cierre funcional: Skill corrida-orquestada con tramos hermanos lanzados por la administradora
- Evidencia:
  - x-suite: Suite del sprint S3 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.
  - x-e2e: E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log
  - automated-test: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

## Pendiente del PO

Nada: todos los tickets están cerrados.
