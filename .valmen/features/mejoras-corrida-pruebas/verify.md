# Verificación — Mejoras de la corrida y las pruebas: segunda fila, revisor distinto, paradas falsas, config aprobada, correcciones tras entregar y reúso en la QA por agente

Feature: `mejoras-corrida-pruebas` · generado el 2026-12-16 desde el registro de tickets.

Tickets del grafo: 7 · cerrados: 7 · pendientes: 0.

## Tickets

### IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 — Recibo con la fila de cada comando y la marca de recheck tras la entrega

- Estado: closed · QA: approved
- Cierre técnico: laneRow en cada comando del carril y recheckAfterDelivery en el recibo
- Cierre funcional: El recibo dice en qué fila corrió cada prueba y marca las verificaciones posteriores a la entrega
- Evidencia:
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.
  - x-e2e: E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.
  - automated-test: tests/recibo-fila-recheck.test.ts 5/5, regresión del carril y del recibo 36/36, npx tsc 0

### FEATURE-ADAPTER-REVISOR-ALTERNO-20261215 — Revisor alterno cuando el modelo reviewer es el productor del artefacto

- Estado: closed · QA: approved
- Cierre técnico: Rol opcional reviewer-alterno y búsqueda que nunca elige al productor; doctor ignora roles opcionales sin modelo
- Cierre funcional: Un REVIEW ya no se queda sin revisor cuando el modelo del rol escribió el artefacto
- Evidencia:
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.
  - x-e2e: E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.
  - automated-test: Arreglo de POINT-001 (bc608a8d, doctor ignora roles opcionales) y entrega del ticket; suite S1 repetida en verde en 179d621b

### BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215 — Delegación pide escribir el plan en vez de correr la compuerta y anotar stop

- Estado: closed · QA: approved
- Cierre técnico: Si la compuerta plan no deja recibo en la misma llamada que aprobó el análisis, delegation advance anota note y no stop
- Cierre funcional: La delegación ya no se da por detenida cuando el plan todavía no está escrito
- Evidencia:
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.
  - x-e2e: E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.
  - automated-test: delegation-plan-sin-escribir y regresión de delegación y ceremonia: 103/103; npx tsc 0

### SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 — Integrar cambios de config.yaml y routing.yaml con aprobación de una persona

- Estado: closed · QA: approved
- Cierre técnico: journey worktree integrate --aprueba-config con actor y frase; escaneo de secretos; rutas sensibles y delegations/ siguen rechazadas
- Cierre funcional: Un cambio de config.yaml aprobado por una persona se integra sin merge a mano
- Evidencia:
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.
  - x-e2e: E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.
  - automated-test: worktree-integrar-config-aprobada y regresión 284/284; suites S1 y S2 en verde

### IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215 — qa-agent reutiliza el árbol probado por qa-mechanical aprobado

- Estado: closed · QA: approved
- Cierre técnico: qa-agent omite los criterios cuando el árbol entregado es el testedTree de un qa-mechanical aprobado del mismo ticket y cita el recibo; regresión y prueba del BUGFIX corren siempre
- Cierre funcional: La QA por agente deja de repetir pruebas ya aprobadas sobre el mismo código
- Evidencia:
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`
  - x-suite: Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.
  - x-e2e: E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.
  - automated-test: qa-agent-reuso 8/8 y regresión de qa-agent, autorización, árbol y reúso: 92/92; npx tsc 0

### FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 — Fila de pruebas livianas con prefijos y cupos propios en el carril

- Estado: closed · QA: approved
- Cierre técnico: Fila de livianas: test-lane-light en config y cupos-livianos en el binding, con candados propios; sin las dos claves todo queda como antes
- Cierre funcional: Una máquina puede correr, por ejemplo, 3 pruebas livianas y 1 pesada a la vez
- Evidencia:
  - x-test: C11 verificado por el orquestador leyendo docs/08-ADOPCION.md §8: documenta test-lane-light, cupos-livianos, los candados test-lane-light[.<n>].lock, la regla de las dos claves, la prioridad de la fila pesada, el destino torre y laneRow.
  - x-suite: Suite del sprint S2 de mejoras-corrida-pruebas en verde: `npx vitest run`
  - x-e2e-sprint: E2E S2: valmen gate qa-mechanical --id FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 --recheck sobre el ticket en awaiting_user_tests dio approve (GR-…-qa-mechanical-2) con recheckAfterDelivery: true y el ticket siguió en awaiting_user_tests; la fila de livianas se ejerce en tests/carril-fila-liviana.test.ts (10) y machine-bindings-livianos (6). Suite completa verde en 840a224c.
  - x-e2e: E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.
  - automated-test: carril-fila-liviana 10, machine-bindings-livianos 6 y regresión del carril y el binding: 95/95; recheck en vivo approve

### FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215 — Recheck de qa-mechanical sobre un ticket en awaiting_user_tests

- Estado: closed · QA: approved
- Cierre técnico: valmen gate qa-mechanical --recheck corre en awaiting_user_tests sin mover el estado; un rojo abre un POINT high sin duplicarlo
- Cierre funcional: Una corrección hecha después de entregar vuelve a pasar la compuerta de pruebas
- Evidencia:
  - x-suite: Suite del sprint S2 de mejoras-corrida-pruebas en verde: `npx vitest run`
  - x-e2e-sprint: E2E S2: valmen gate qa-mechanical --id FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 --recheck sobre el ticket en awaiting_user_tests dio approve (GR-…-qa-mechanical-2) con recheckAfterDelivery: true y el ticket siguió en awaiting_user_tests; la fila de livianas se ejerce en tests/carril-fila-liviana.test.ts (10) y machine-bindings-livianos (6). Suite completa verde en 840a224c.
  - x-e2e: E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.
  - automated-test: gate, next-step, recibo y tabla de comandos: 494/494; recheck en vivo sobre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215

## Pendiente del PO

Nada: todos los tickets están cerrados.
