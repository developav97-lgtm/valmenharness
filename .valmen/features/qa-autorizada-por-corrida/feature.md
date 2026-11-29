---
schema_version: 2
id: qa-autorizada-por-corrida
title: Autorización de QA por agente automática dentro de una corrida delegada
state: decomposed
created: 2026-11-29
updated: 2026-11-29
---

# Autorización de QA por agente automática dentro de una corrida delegada

## Problema

Al cerrar la corrida de orquestacion-tramos (JOR-20261129), el PO tuvo que crear a mano una autorización de QA por agente (`valmen qa-authorize create`) en su terminal. La política seguía en sombra, así que además habría tenido que promoverla con `qa-promote`, y el drift bloqueaba con falsos positivos de símbolos (`MutationLock.run`). En sus palabras (2026-11-29): «me parece molesto tener que crear autorizaciones para qa en este caso, creo que al usar el harness como nos estamos montando sobre una estructura validada y demas deberian ser automaticas esas autorizaciones», y lo pidió «como feature para que quede integrado en el harness, sin tener que crear estándares». Alcance aceptado: «La a».

## Objetivo

Que una corrida delegada con la frase del PO cierre sus tickets elegibles por QA de agente sin que el PO cree, amplíe ni promueva nada a mano, y que lo hecho quede atribuido a su frase y ratificado en lote al cierre, como ya pasa con las aprobaciones de plan por política.

## Alcance

- Dentro:
  - `valmen delegation grant` (corrida delegada vigente) crea sola una autorización de QA por agente de la corrida. Queda acotada a sus tickets, a los tipos autorizables (FEATURE, BUGFIX, IMPROVEMENT, CHORE) y a riesgo normal sin impactos, y vence cuando termina la delegación (`delegation finish`).
  - La autorización se atribuye a la frase del PO de la delegación, nunca al agente, y entra en la ratificación en lote del cierre (`valmen ratify`).
  - La QA por agente de los tickets de esa corrida corre en modo cierre, sin sombra ni `qa-promote` aparte; un ticket solo se cierra si pasa `qa-eligibility` completo.
  - El chequeo de drift deja de bloquear por falsos positivos de símbolos (un miembro de un objeto o espacio de nombres exportado, como `MutationLock.run`), o se corrige para reconocerlos.
  - Se reescribe la regla de AGENTS.md y `.valmen/rules/` que hoy dice que crear o ampliar una autorización de QA nunca se automatiza, con la frase del PO como origen.
- Fuera:
  - SECURITY, SYNC, INTEGRATION, AGENT, despliegue, migraciones y riesgo alto: siguen siendo de una persona.
  - Las autorizaciones permanentes fuera de una corrida: `valmen qa-authorize create` sigue igual.
- Después:
  - DOCS en la QA por agente (hoy el motor no lo admite por tipo).
  - Tickets reabiertos, que hoy no son elegibles por regla.

## Restricciones

- Un gate no amplía su propia autoridad: la autorización nace de la frase literal del PO en `delegation grant`, no de un modelo.
- Sin delegación vigente con frase del PO no se crea nada; la autorización no sobrevive a la delegación.
- Revocar la delegación o la autorización (`qa-authorize revoke`) debe seguir funcionando y valer desde ese momento.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.