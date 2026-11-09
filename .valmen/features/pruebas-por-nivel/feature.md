---
schema_version: 2
id: pruebas-por-nivel
title: Pruebas por nivel: el ticket prueba lo suyo, el sprint prueba lo integrado y la feature cierra con su E2E
state: decomposed
created: 2026-11-09
updated: 2026-11-09
---

# Pruebas por nivel: el ticket prueba lo suyo, el sprint prueba lo integrado y la feature cierra con su E2E

## Problema

El PO pidió revisar las pruebas de las corridas de SaiOpenCloud del 2 al 8 de noviembre de 2026:
«estamos haciendo muchas pruebas y tambien varios e2e pero no se bien si para cada ticket o como
porque». Propuso correr por ticket solo las pruebas unitarias que le corresponden y dejar las
pruebas de todo integrado para el final, por feature o por sprint. Medido en las transcripciones y
los recibos de esa semana:

- **Gate `qa-mechanical`.** Sumó 7,4 h en 65 tickets (90 recibos). De ese tiempo, 225 min (51 %)
  fueron corridas repetidas: hubo 13 tickets con más de una corrida, 2 sobre el mismo árbol exacto
  y un mismo árbol que pasó por 3 tickets distintos.
- **Un Karma por criterio.** El gate agrupa en una sola corrida los criterios de `manage.py test`
  y `pytest` (`RUNNERS_AGRUPABLES`, `packages/gate-command/src/command.ts:369`), pero no los de
  `ng-test.sh`. En FEATURE-CUENTAS-PLAN-PANTALLA-20261028, 17 criterios declaran el mismo comando
  `sh .valmen/scripts/ng-test.sh '**/adm-account-plan*.spec.ts'`, y su gate corrió 6 veces: 104 min.
- **No hay caché para el evaluador de comandos.** El aviso de repetición del gate excluye a ese
  evaluador a propósito (`packages/engine/src/gate.ts:626-650`), porque depende del ambiente.
  Por eso nada impide volver a probar un código que ya pasó.
- **Subagentes que corren el módulo entero.** Hubo 15 corridas de 700 tests o más, por ejemplo
  ModInventory (777 tests) cuatro veces en 48 min, y 20 repeticiones del mismo comando sin una
  edición en medio.
- **E2E por ticket.** Hubo 17 evidencias `x-e2e*` en 16 tickets y solo 2 E2E por feature, con
  repeticiones: el del servidor local de cuentas se corrió el 5 y otra vez el 8.
- **Suite completa.** Solo hubo 3 en la semana, pero la skill la pide «tras integrar la ola»
  (`skills/corrida-orquestada/SKILL.md:47`) y con el comando del harness (`npx vitest run`), no
  con el del proyecto.

## Objetivo

Que cada nivel pruebe lo suyo una sola vez:
- el ticket, sus pruebas puntuales;
- el sprint, la suite completa y el E2E de lo integrado;
- la feature, su E2E final.

Que el gate no repita lo que ya probó.

## Alcance

- Dentro:
  - El gate `qa-mechanical` corre cada comando distinto una sola vez y agrupa los globs de
    `ng-test.sh`.
  - El gate no repite una corrida aprobada sobre el mismo árbol de código con los mismos
    comandos, sea en el mismo ticket o en otro.
  - La suite completa corre al cerrar cada sprint, con los comandos del proyecto.
  - El E2E y el E2E visual van por sprint y por feature. Por ticket, solo cuando el ticket
    declara que necesita el ambiente real.
  - El brief del subagente pide solo sus pruebas puntuales y no repetir sin haber editado.
- Fuera:
  - La estrategia de ramas y la CI, que el PO dejó para después.
  - Cambiar la regla de prueba primero o el rojo antes de implementar.
  - Los umbrales de las compuertas.

## Restricciones

- Ningún nivel pierde cobertura: lo que se deja de correr por ticket se corre al cerrar el sprint.
- Un recibo reutilizado cita el recibo y el árbol del que viene, y uno en `review` por fallo de
  ambiente no se reutiliza.
- Los registros append-only se leen igual; ninguna prueba existente se edita para que pase.

## Supuestos y decisiones pendientes

- ¿Qué es «cerrar un sprint» en una corrida? Conservador: cuando todos los tickets del sprint en
  `tickets.yaml` están entregados e integrados. Ahí el «Siguiente paso de la jornada» pide la suite
  y el E2E del sprint.
- ¿Y una corrida de tickets sueltos, sin feature ni sprint? Conservador: la ola agotada cuenta como
  un sprint.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
