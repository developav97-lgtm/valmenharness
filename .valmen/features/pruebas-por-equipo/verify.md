# Verificación — Pruebas por equipo: cada máquina declara dónde corre las pruebas y con cuántos cupos

Feature: `pruebas-por-equipo` · generado el 2026-12-15 desde el registro de tickets.

Tickets del grafo: 4 · cerrados: 0 · pendientes: 4.

## Tickets

### FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215 — Bloque pruebas en el binding con destino, cupos y paralelo validados

- Estado: awaiting_user_tests · QA: pending
- Evidencia:
  - x-suite: Suite del sprint S1 de pruebas-por-equipo en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 por CLI: HOME temporal con bindings.local.yaml real; pruebas {destino: torre, cupos: 2, paralelo: 6} → valmen journey next --wave sale 0; destino: nube → falla con 'projects.valmen-harness.pruebas.destino debe ser local o torre'

### FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215 — Carril de pruebas con N cupos, salto en torre y variables VALMEN_PRUEBAS

- Estado: awaiting_user_tests · QA: pending
- Evidencia:
  - x-e2e-sprint: E2E S2 por CLI con HOME temporal y bindings.local.yaml real, 3 'valmen test-lane run -- sleep 3' a la vez: sin bloque pruebas 10 s (en serie, VALMEN_PRUEBAS_DESTINO=local, CUPOS=1); destino local cupos 2 → 6 s (local/2/2); destino torre → 4 s, sin candado local (torre/2/6). El candado de la torre (templates/pruebas-torre/candado-cupos.sh) no se probó con flock real: el Mac no lo trae; queda para la prueba del PO en TORRE-LAB.
  - x-suite: Suite del sprint S2 de pruebas-por-equipo en verde: `npx vitest run`

### FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 — Script de referencia del candado de la torre y plantilla de pruebas del ERP

- Estado: awaiting_user_tests · QA: pending
- Evidencia:
  - x-test: Corrección del orquestador tras qa-mechanical: test-lane en templates/pruebas-erp/config.fragment.yaml (R-ERP-001). npx vitest run tests/plantilla-pruebas-erp.test.ts: rojo sin la clave (1 falla de 6, C6) y verde con ella (6/6). El recibo qa-mechanical-1 es del árbol anterior.
  - x-e2e-sprint: E2E S2 por CLI con HOME temporal y bindings.local.yaml real, 3 'valmen test-lane run -- sleep 3' a la vez: sin bloque pruebas 10 s (en serie, VALMEN_PRUEBAS_DESTINO=local, CUPOS=1); destino local cupos 2 → 6 s (local/2/2); destino torre → 4 s, sin candado local (torre/2/6). El candado de la torre (templates/pruebas-torre/candado-cupos.sh) no se probó con flock real: el Mac no lo trae; queda para la prueba del PO en TORRE-LAB.
  - x-suite: Suite del sprint S2 de pruebas-por-equipo en verde: `npx vitest run`
  - x-test: Suite del sprint S2 en eb8825df: 1 rojo nuevo, C1 de tests/pruebas-torre-referencia.test.ts (el candado avisaba 'esperó 1s' sin esperar: $SECONDS es entero). Corregido en 8383bb4a; la prueba sola pasa 3 de 3 y la suite repetida en 9da8641a queda verde.

### FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 — Recibo con destino, cupo usado y espera del carril de pruebas

- Estado: awaiting_user_tests · QA: pending
- Evidencia:
  - x-suite: Suite del sprint S3 de pruebas-por-equipo en verde: `npx vitest run`
  - x-e2e-sprint: E2E S3: tests/recibo-destino-cupo.test.ts ejerce ejecutarCheck con el envoltorio real del carril (local con cupo, torre sin candado) y el recibo guarda laneDestination, laneSlot y laneWaitMs; valmen precision lee los 413 recibos qa-mechanical anteriores sin error. Sin qa-mechanical real con carril: ValmenHarness no declara test-lane; la primera corrida en SaiOpenCloud lo mostrará.

## Pendiente del PO

- FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215: en awaiting_user_tests; espera su validación.
- FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215: en awaiting_user_tests; espera su validación.
- FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215: en awaiting_user_tests; espera su validación.
- FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215: en awaiting_user_tests; espera su validación.
