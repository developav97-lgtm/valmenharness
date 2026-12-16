---
schema_version: 2
id: mejoras-corrida-pruebas
title: Mejoras de la corrida y las pruebas: segunda fila, revisor distinto, paradas falsas, config aprobada, correcciones tras entregar y reúso en la QA por agente
state: decomposed
created: 2026-12-15
updated: 2026-12-15
owner: develop.av97
---

# Mejoras de la corrida y las pruebas

## Problema

El PO pidió el 2026-12-15 «vamos a aplicar las mejoras posibles del harness», y aprobó el alcance
con «Así, como feature (Recomendado)». Las mejoras salen de dos corridas de ese día: la feature
`pruebas-por-equipo` y su montaje en SaiOpenCloud y en TORRE-LAB.

1. **Una sola fila de pruebas.** El plan de la torre (`docs/hoja-de-ruta/sesiones-en-torre.md`
   de SaiOpenCloud, sección 2) aguanta «3 pruebas livianas y 1 pesada», pero el carril tiene un
   solo cupo por máquina (`packages/engine/src/test-lane.ts`). Hoy `test-lane` lleva solo los
   comandos pesados, y las pruebas livianas corren sin tope.
2. **El revisor puede ser el mismo modelo.** `review-agent` contesta «NO PROCEDE» cuando el
   modelo del rol reviewer es el que produjo el artefacto (`packages/adapter/src/routing.ts:1572`).
   En FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 un REVIEW de 0,895 tuvo que ir al PO.
3. **Paradas falsas en la delegación.** `delegation advance` aprueba el análisis y encadena la
   compuerta plan aunque el plan no esté escrito. La compuerta no deja recibo y la delegación
   anota un `stop` (FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215, DEL-20261215-001). Ese `stop`
   vence la autorización de QA de toda la corrida.
4. **config.yaml sin camino para una persona.** `valmen journey worktree integrate` rechaza una
   rama que cambia `.valmen/config.yaml` (`packages/engine/src/integration-rules.ts:40-55`),
   aunque el PO haya aprobado ese cambio. En IMPROVEMENT-PRUEBAS-DESTINO-POR-EQUIPO-20261215 de
   SaiOpenCloud hubo que integrar con un merge a mano.
5. **Una corrección tras entregar no repasa la compuerta.** `qa-mechanical` solo corre en
   `in_progress`, y desde `awaiting_user_tests` no hay transición a `in_progress`. En
   FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 la corrección quedó como evidencia `x-test` y una
   `agent-decision`.
6. **La QA por agente repite pruebas.** `qa-agent` vuelve a correr los criterios en un worktree
   limpio aunque `qa-mechanical` los haya aprobado sobre el mismo árbol: 0,9 h al mes en
   SaiOpenCloud (`docs/revision-pruebas-multidesarrollador-20261215.md`).

## Objetivo

Que la corrida no se detenga ni repita trabajo por estos seis motivos, y que lo que siga siendo
de una persona tenga un camino explícito y auditable.

## Alcance

- Dentro: los seis puntos del problema.
- Fuera:
  - Adoptar el harness en SaiopenERP: espera a la sesión de unificación.
  - Cambiar los umbrales de las compuertas.

## Restricciones

- **Compatibilidad del binding.** Uno sin cupos de livianas se comporta como hoy. Un
  `config.yaml` sin la fila de livianas también.
- **El camino de config.yaml es de una persona.** Exige actor y frase literal, y nunca abre la
  puerta a credenciales (`SENSITIVE_PATH_PATTERNS`), a `.valmen/delegations/` ni a un agente sin
  aprobación humana.
- **Aprobación del PO.** Los planes de los puntos 4 y 6 tocan una guarda de autoridad y la QA
  por agente: los aprueba el PO, no la política.
- **Pruebas existentes.** Ninguna se edita para que pase.

## Supuestos y decisiones pendientes

Ninguno: el análisis de cada ticket escribe los suyos.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
