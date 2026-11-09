# Verificación — Pruebas por nivel: el ticket prueba lo suyo, el sprint prueba lo integrado y la feature cierra con su E2E

Feature: `pruebas-por-nivel` · generado el 2026-11-09 desde el registro de tickets.

Tickets del grafo: 9 · cerrados: 9 · pendientes: 0.

## Tickets

### IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109 — El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test

- Estado: closed · QA: approved
- Cierre técnico: packages/gate-command/src/command.ts: los criterios con el mismo comando corren una sola vez y los demás copian el resultado con duración 0; los globs de ng-test.sh viajan juntos en un solo argumento {g1,g2}
- Cierre funcional: El gate qa-mechanical deja de lanzar un Karma por criterio y de repetir el mismo comando
- Evidencia:
  - x-suite: npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)
  - x-e2e-sprint: .valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S1-20261109.md: E2E del sprint S1 en una copia de main con el CLI compilado (un comando repetido corre una vez, ng-test agrupa globs en {g1,g2}, el recibo guarda reuseKey y testedTree, verify e2e-ambiente se lee sin comando, doctor muestra la suite completa por defecto y declarada)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - manual-test: .valmen/features/pruebas-por-nivel/e2e/c17-saiopencloud-karma-20261109.txt: en SaiOpenCloud, sh .valmen/scripts/ng-test.sh con '**/mod-pos.routing.spec.ts' ejecuta 2 specs, con '**/adm-printers.resolver.spec.ts' 1, y con '{**/mod-pos.routing.spec.ts,**/adm-printers.resolver.spec.ts}' (la forma que arma el gate) 3 de 3 SUCCESS en Karma
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite), E2E de sprint y de la feature sobre la copia; C17 con Karma real en SaiOpenCloud, 3 de 3 SUCCESS

### FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109 — El recibo guarda el árbol de código y el recibo del que se reutiliza

- Estado: closed · QA: approved
- Cierre técnico: El recibo del gate guarda reuseKey (huella de árbol probado y comandos) y reusedFrom; hashReuseKey, esReutilizable y describirReuso en packages/gate/src/receipt.ts, aditivo y sin subir RECEIPT_VERSION
- Cierre funcional: Un qa-mechanical aprobado deja la huella que permite reutilizarlo sobre el mismo árbol y comandos
- Evidencia:
  - x-suite: npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)
  - x-e2e-sprint: .valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S1-20261109.md: E2E del sprint S1 en una copia de main con el CLI compilado (un comando repetido corre una vez, ng-test agrupa globs en {g1,g2}, el recibo guarda reuseKey y testedTree, verify e2e-ambiente se lee sin comando, doctor muestra la suite completa por defecto y declarada)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite) y E2E del sprint y de la feature (x-e2e-sprint, x-e2e) sobre la copia

### FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109 — Un criterio puede declarar verify e2e-ambiente y los tickets viejos se siguen leyendo

- Estado: closed · QA: approved
- Cierre técnico: packages/gate/src/dynamic.ts añade la marca opcional e2eAmbiente: true a un criterio verify: e2e-ambiente, que sigue contando como manual; docs/03-GATES.md lo describe
- Cierre funcional: Un criterio puede declarar que necesita el ambiente real y los tickets viejos se leen igual
- Evidencia:
  - x-suite: npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)
  - x-e2e-sprint: .valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S1-20261109.md: E2E del sprint S1 en una copia de main con el CLI compilado (un comando repetido corre una vez, ng-test agrupa globs en {g1,g2}, el recibo guarda reuseKey y testedTree, verify e2e-ambiente se lee sin comando, doctor muestra la suite completa por defecto y declarada)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

### FEATURE-CORE-SUITE-PROYECTO-20261109 — El proyecto declara los comandos de su suite completa

- Estado: closed · QA: approved
- Cierre técnico: full-suite-commands en .valmen/config.yaml, leído en packages/adapter/src/config.ts y packages/engine/src/suite-completa.ts, con npx vitest run por defecto; valmen doctor muestra la línea Suite completa
- Cierre funcional: El proyecto declara con qué comandos se corre su suite completa
- Evidencia:
  - x-suite: npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)
  - x-e2e-sprint: .valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S1-20261109.md: E2E del sprint S1 en una copia de main con el CLI compilado (un comando repetido corre una vez, ng-test agrupa globs en {g1,g2}, el recibo guarda reuseKey y testedTree, verify e2e-ambiente se lee sin comando, doctor muestra la suite completa por defecto y declarada)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

### FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 — El gate reutiliza un qa-mechanical aprobado sobre el mismo árbol y comandos

- Estado: closed · QA: approved
- Cierre técnico: runGate (packages/engine/src/gate.ts) busca con packages/engine/src/reuso-arbol.ts un qa-mechanical aprobado con la misma reuseKey y lo reutiliza con reusedFrom sin correr comandos; --force-reason vuelve a correr
- Cierre funcional: Un código que ya pasó qa-mechanical no se vuelve a probar sobre el mismo árbol y comandos
- Evidencia:
  - x-suite: npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)
  - x-e2e-sprint: .valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S2-20261109.md: E2E del sprint S2 en una copia de main con el CLI compilado (un segundo ticket reutiliza el qa-mechanical aprobado con reusedFrom y --force-reason vuelve a correr, la ola pide suite y E2E de sprint y deja S3 en espera por sprint, resume pide el E2E declarado y deja de pedirlo con x-e2e)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

### FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109 — La jornada pide la suite y el E2E al cerrar el sprint y el E2E final de la feature

- Estado: closed · QA: approved
- Cierre técnico: packages/engine/src/sprint-cierre.ts y los pasos suite, e2e-sprint y e2e en journey-next-step.ts; la ola espera con motivo sprint hasta anexar x-suite y x-e2e-sprint del sprint cerrado (POINT-001: texto en plural corregido)
- Cierre funcional: La jornada pide la suite y el E2E al cerrar cada sprint y el E2E final al cerrar la feature
- Evidencia:
  - test: npx vitest run tests/cadencia-suite-sprint.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts: 88/88; la prueba POINT-001 en rojo sin el arreglo (AssertionError)
  - x-suite: npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)
  - x-e2e-sprint: .valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S2-20261109.md: E2E del sprint S2 en una copia de main con el CLI compilado (un segundo ticket reutiliza el qa-mechanical aprobado con reusedFrom y --force-reason vuelve a correr, la ola pide suite y E2E de sprint y deja S3 en espera por sprint, resume pide el E2E declarado y deja de pedirlo con x-e2e)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

### FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109 — El ticket corre su E2E solo si lo declara y no se repite sobre el mismo commit

- Estado: closed · QA: approved
- Cierre técnico: packages/engine/src/e2e-ticket.ts: el paso del ticket y el de la jornada (e2e-ticket) piden el E2E solo si un criterio declara verify: e2e-ambiente y no lo repiten con una x-e2e vigente sobre el mismo código
- Cierre funcional: El E2E por ticket corre solo si el ticket lo declara y no se repite sobre el mismo commit
- Evidencia:
  - x-suite: npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)
  - x-e2e-sprint: .valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S2-20261109.md: E2E del sprint S2 en una copia de main con el CLI compilado (un segundo ticket reutiliza el qa-mechanical aprobado con reusedFrom y --force-reason vuelve a correr, la ola pide suite y E2E de sprint y deja S3 en espera por sprint, resume pide el E2E declarado y deja de pedirlo con x-e2e)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

### FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109 — La suite del sprint queda como evidencia en cada ticket del sprint

- Estado: closed · QA: approved
- Cierre técnico: add-evidence --feature --sprint --kind x-suite --result verde|rojo [--caused-by] anexa la suite a todos los abiertos del sprint (packages/engine/src/suite-sprint.ts); un rojo abre punto al causante y solo un verde destraba
- Cierre funcional: La suite del sprint queda como evidencia en cada ticket del sprint, con su resultado
- Evidencia:
  - x-suite: Suite del sprint S3 de pruebas-por-nivel en rojo: `npx vitest run`
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - x-suite: Suite del sprint S3 de pruebas-por-nivel en verde: `npx vitest run` — 6029 en verde, 49 omitidas; 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003), registrados por decisión del PO en un BUGFIX aparte
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S3 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

### IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109 — El brief y la skill piden solo las pruebas del ticket y no repetir sin editar

- Estado: closed · QA: approved
- Cierre técnico: packages/engine/src/journey-brief.ts lista las pruebas test: del ticket y las ampliaciones que no se corren; skills pruebas-unitarias 1.3.0 y corrida-orquestada 1.7.0 (POINT-001: C18 de skill-corrida-relevo-retomar a 1.7.0)
- Cierre funcional: El brief del subagente pide solo las pruebas del ticket y no repetir sin editar
- Evidencia:
  - x-suite: Suite del sprint S3 de pruebas-por-nivel en rojo: `npx vitest run`
  - test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts tests/brief-pruebas-puntuales.test.ts: 61/61; C18 estaba en rojo en la suite del sprint S3 (abb6f2d6)
  - x-e2e: .valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts
  - x-suite: Suite del sprint S3 de pruebas-por-nivel en verde: `npx vitest run` — 6029 en verde, 49 omitidas; 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003), registrados por decisión del PO en un BUGFIX aparte
  - automated-test: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S3 (x-suite) y E2E de la feature (x-e2e) sobre la copia

## Pendiente del PO

Nada: todos los tickets están cerrados.
