# Verificación — Pruebas por equipo: cada máquina declara dónde corre las pruebas y con cuántos cupos

Feature: `pruebas-por-equipo` · generado el 2026-12-15 desde el registro de tickets.

Tickets del grafo: 4 · cerrados: 4 · pendientes: 0.

## Tickets

### FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215 — Bloque pruebas en el binding con destino, cupos y paralelo validados

- Estado: closed · QA: approved
- Cierre técnico: Bloque pruebas {destino, cupos, paralelo} por proyecto en bindings.local.yaml, validado y con defecto local y un cupo
- Cierre funcional: Cada máquina declara si prueba en la torre o en local y con cuántos cupos
- Evidencia:
  - x-suite: Suite del sprint S1 de pruebas-por-equipo en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 por CLI: HOME temporal con bindings.local.yaml real; pruebas {destino: torre, cupos: 2, paralelo: 6} → valmen journey next --wave sale 0; destino: nube → falla con 'projects.valmen-harness.pruebas.destino debe ser local o torre'
  - x-e2e: E2E de la feature (2026-12-15): (1) CLI con HOME temporal y bindings.local.yaml real: sin bloque pruebas en serie, destino local con 2 cupos y destino torre sin candado local, con VALMEN_PRUEBAS_* en el comando; (2) TORRE-LAB, WSL Ubuntu, flock de util-linux 2.41.3, templates/pruebas-torre/candado-cupos.sh en /tmp: 3 corridas de 3 s con 2 cupos en 6 s con aviso 'esperó 3s'; sin archivo cupos, N=2 (2 corridas en 2 s); con kill -9 del dueño, el cupo se libera en 0 s; rc del comando conservado (7). npx tsc sale 0 y las 7 pruebas de los tickets 59/59 en main.
  - automated-test: npx vitest run tests/machine-bindings.test.ts (19/19); npx tsc (0); E2E de la feature

### FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215 — Carril de pruebas con N cupos, salto en torre y variables VALMEN_PRUEBAS

- Estado: closed · QA: approved
- Cierre técnico: Carril con N cupos (test-lane.lock y test-lane.<n>.lock), destino torre sin candado local y variables VALMEN_PRUEBAS_* en los comandos del carril y en qa-agent
- Cierre funcional: El Mac solo hace fila con los cupos que aguanta; si prueba en la torre, no frena a sus subagentes
- Evidencia:
  - x-e2e-sprint: E2E S2 por CLI con HOME temporal y bindings.local.yaml real, 3 'valmen test-lane run -- sleep 3' a la vez: sin bloque pruebas 10 s (en serie, VALMEN_PRUEBAS_DESTINO=local, CUPOS=1); destino local cupos 2 → 6 s (local/2/2); destino torre → 4 s, sin candado local (torre/2/6). El candado de la torre (templates/pruebas-torre/candado-cupos.sh) no se probó con flock real: el Mac no lo trae; queda para la prueba del PO en TORRE-LAB.
  - x-suite: Suite del sprint S2 de pruebas-por-equipo en verde: `npx vitest run`
  - x-e2e: E2E de la feature (2026-12-15): (1) CLI con HOME temporal y bindings.local.yaml real: sin bloque pruebas en serie, destino local con 2 cupos y destino torre sin candado local, con VALMEN_PRUEBAS_* en el comando; (2) TORRE-LAB, WSL Ubuntu, flock de util-linux 2.41.3, templates/pruebas-torre/candado-cupos.sh en /tmp: 3 corridas de 3 s con 2 cupos en 6 s con aviso 'esperó 3s'; sin archivo cupos, N=2 (2 corridas en 2 s); con kill -9 del dueño, el cupo se libera en 0 s; rc del comando conservado (7). npx tsc sale 0 y las 7 pruebas de los tickets 59/59 en main.
  - automated-test: npx vitest run tests/carril-cupos-destino.test.ts (11/11) y tests/carril-pruebas.test.ts (9/9); npx tsc (0); E2E de la feature

### FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 — Script de referencia del candado de la torre y plantilla de pruebas del ERP

- Estado: closed · QA: approved
- Cierre técnico: Script de referencia con N cupos por flock en la torre, contrato VALMEN_PRUEBAS_DESTINO en la skill y la adopción, y plantilla de pruebas del ERP con test-lane
- Cierre funcional: La torre ordena las corridas de todos con N cupos y se libera sola si una corrida muere; el ERP trae su configuración de pruebas lista
- Evidencia:
  - x-test: Corrección del orquestador tras qa-mechanical: test-lane en templates/pruebas-erp/config.fragment.yaml (R-ERP-001). npx vitest run tests/plantilla-pruebas-erp.test.ts: rojo sin la clave (1 falla de 6, C6) y verde con ella (6/6). El recibo qa-mechanical-1 es del árbol anterior.
  - x-e2e-sprint: E2E S2 por CLI con HOME temporal y bindings.local.yaml real, 3 'valmen test-lane run -- sleep 3' a la vez: sin bloque pruebas 10 s (en serie, VALMEN_PRUEBAS_DESTINO=local, CUPOS=1); destino local cupos 2 → 6 s (local/2/2); destino torre → 4 s, sin candado local (torre/2/6). El candado de la torre (templates/pruebas-torre/candado-cupos.sh) no se probó con flock real: el Mac no lo trae; queda para la prueba del PO en TORRE-LAB.
  - x-suite: Suite del sprint S2 de pruebas-por-equipo en verde: `npx vitest run`
  - x-test: Suite del sprint S2 en eb8825df: 1 rojo nuevo, C1 de tests/pruebas-torre-referencia.test.ts (el candado avisaba 'esperó 1s' sin esperar: $SECONDS es entero). Corregido en 8383bb4a; la prueba sola pasa 3 de 3 y la suite repetida en 9da8641a queda verde.
  - x-test: Al revisar para cerrar: npx tsc fallaba en main por tests/plantilla-pruebas-erp.test.ts:64 (Blueprint no tiene id) y esa aserción no podía fallar. Corregido a name: rojo con un blueprint.yaml válido en templates/pruebas-erp, verde sin él; npx tsc sale 0.
  - x-e2e: E2E de la feature (2026-12-15): (1) CLI con HOME temporal y bindings.local.yaml real: sin bloque pruebas en serie, destino local con 2 cupos y destino torre sin candado local, con VALMEN_PRUEBAS_* en el comando; (2) TORRE-LAB, WSL Ubuntu, flock de util-linux 2.41.3, templates/pruebas-torre/candado-cupos.sh en /tmp: 3 corridas de 3 s con 2 cupos en 6 s con aviso 'esperó 3s'; sin archivo cupos, N=2 (2 corridas en 2 s); con kill -9 del dueño, el cupo se libera en 0 s; rc del comando conservado (7). npx tsc sale 0 y las 7 pruebas de los tickets 59/59 en main.
  - automated-test: npx vitest run de pruebas-torre-referencia (6/6), pruebas-torre-contrato (2/2) y plantilla-pruebas-erp (6/6); npx tsc (0); candado con flock real en TORRE-LAB (4 casos)

### FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 — Recibo con destino, cupo usado y espera del carril de pruebas

- Estado: closed · QA: approved
- Cierre técnico: laneDestination y laneSlot opcionales en el resultado de cada comando del carril y en el recibo
- Cierre funcional: El recibo dice dónde corrió cada prueba, qué cupo usó y cuánto esperó, para medir la holgura
- Evidencia:
  - x-suite: Suite del sprint S3 de pruebas-por-equipo en verde: `npx vitest run`
  - x-e2e-sprint: E2E S3: tests/recibo-destino-cupo.test.ts ejerce ejecutarCheck con el envoltorio real del carril (local con cupo, torre sin candado) y el recibo guarda laneDestination, laneSlot y laneWaitMs; valmen precision lee los 413 recibos qa-mechanical anteriores sin error. Sin qa-mechanical real con carril: ValmenHarness no declara test-lane; la primera corrida en SaiOpenCloud lo mostrará.
  - x-e2e: E2E de la feature (2026-12-15): (1) CLI con HOME temporal y bindings.local.yaml real: sin bloque pruebas en serie, destino local con 2 cupos y destino torre sin candado local, con VALMEN_PRUEBAS_* en el comando; (2) TORRE-LAB, WSL Ubuntu, flock de util-linux 2.41.3, templates/pruebas-torre/candado-cupos.sh en /tmp: 3 corridas de 3 s con 2 cupos en 6 s con aviso 'esperó 3s'; sin archivo cupos, N=2 (2 corridas en 2 s); con kill -9 del dueño, el cupo se libera en 0 s; rc del comando conservado (7). npx tsc sale 0 y las 7 pruebas de los tickets 59/59 en main.
  - automated-test: npx vitest run tests/recibo-destino-cupo.test.ts (6/6), carril-cupos-destino (11/11), carril-pruebas (9/9); npx tsc (0)

## Pendiente del PO

Nada: todos los tickets están cerrados.
