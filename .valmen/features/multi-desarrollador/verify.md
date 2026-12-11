# Verificación — Varias personas en un monorepo: dueño por feature y ticket, whoami, rama por feature con PR a dev e IDs que no chocan

Feature: `multi-desarrollador` · generado el 2026-12-10 desde el registro de tickets.

Tickets del grafo: 6 · cerrados: 6 · pendientes: 0.

## Tickets

### FEATURE-CLI-WHOAMI-ATRIBUCION-20261129 — valmen whoami desde git y atribución de autorizaciones a esa persona

- Estado: closed · QA: approved
- Cierre técnico: valmen whoami desde people: o git; el CLI pone --actor desde whoami en autorizaciones, aprobaciones y ratificaciones cuando falta
- Cierre funcional: Las autorizaciones y ratificaciones quedan a nombre de la persona y no de «PO»
- Evidencia:
  - x-suite: Suite del sprint S1 de multi-desarrollador en rojo: `npx vitest run`
  - test: npx vitest run tests/formato-prettier.test.ts tests/whoami-atribucion.test.ts: 27 en verde
  - x-suite: Suite del sprint S1 de multi-desarrollador en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 por CLI en repo git de prueba: whoami → ana.perez (exit 0); sync saca tickets/index.md del índice y lo deja en disco y en .gitignore; uses.jsonl recibe merge=union y events.jsonl con cursor no; segundo sync «al día»; fuera de git sync sin Aviso
  - x-e2e: E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001
  - automated-test: npx vitest run tests/whoami-atribucion.test.ts tests/formato-prettier.test.ts y suite completa 6832 en verde; E2E de la feature por CLI

### CHORE-ENGINE-INDICE-GITIGNORE-UNION-20261129 — index.md generado fuera de git y merge=union para JSONL sin cursor

- Estado: closed · QA: approved
- Cierre técnico: sync deja tickets/index.md fuera de git y completa merge=union para JSONL sin cursor; integrar no agrega el índice ignorado
- Cierre funcional: El índice ya no choca en cada merge entre personas
- Evidencia:
  - x-suite: Suite del sprint S1 de multi-desarrollador en rojo: `npx vitest run`
  - test: npx vitest run tests/registro-git-sync.test.ts tests/agents-md-tamano.test.ts tests/proyeccion-denegados.test.ts tests/sync-respaldo.test.ts: 4 archivos, 98 pruebas en verde; tsc --noEmit y prettier --check limpios
  - x-suite: Suite del sprint S1 de multi-desarrollador en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1 por CLI en repo git de prueba: whoami → ana.perez (exit 0); sync saca tickets/index.md del índice y lo deja en disco y en .gitignore; uses.jsonl recibe merge=union y events.jsonl con cursor no; segundo sync «al día»; fuera de git sync sin Aviso
  - test: npx vitest run tests/integrar-indice-ignorado.test.ts tests/worktree-integrar.test.ts tests/worktree-rama-base.test.ts tests/registro-git-sync.test.ts: 49 pasan (la nueva estaba en rojo antes del arreglo); tsc --build y prettier --check en verde
  - test: E2E S3: integrar con tickets/index.md ignorado ya no falla (repo de prueba)
  - x-e2e: E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001
  - automated-test: npx vitest run tests/registro-git-sync.test.ts tests/integrar-indice-ignorado.test.ts; suite completa 6832 en verde; E2E de la feature por CLI

### FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129 — Campo owner en features y tickets tomado del mapa modules o de whoami

- Estado: closed · QA: approved
- Cierre técnico: Campo owner opcional en ticket y feature; modules: {módulo: persona} en config.yaml; al crear, owner sale de modules o de whoami
- Cierre funcional: Cada ticket y feature nuevo nace con su dueño
- Evidencia:
  - x-suite: Suite del sprint S2 de multi-desarrollador en verde: `npx vitest run`
  - x-e2e-sprint: E2E S2 por CLI en repo git de prueba: con modules {pos: carlos} un ticket POS nace con owner carlos y uno CAJA con owner ana.perez (whoami); memory save crea AP-ana-perez-001. El id JOR con persona no se probó aquí (exige binding del proyecto en ~/.valmen/bindings.local.yaml); lo cubre tests/ids-con-persona.test.ts
  - x-e2e: E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001
  - automated-test: npx vitest run tests/owner-ticket-feature.test.ts y suite completa 6832 en verde; E2E de la feature por CLI

### FEATURE-ENGINE-IDS-CON-PERSONA-20261129 — Lecciones AP-persona-NNN y jornadas JOR-AAAAMMDD-persona con identidad

- Estado: closed · QA: approved
- Cierre técnico: Lecciones AP-persona-NNN y jornadas JOR-AAAAMMDD-persona; los ids viejos se leen igual
- Cierre funcional: Dos personas ya no generan el mismo id
- Evidencia:
  - x-suite: Suite del sprint S2 de multi-desarrollador en verde: `npx vitest run`
  - x-e2e-sprint: E2E S2 por CLI en repo git de prueba: con modules {pos: carlos} un ticket POS nace con owner carlos y uno CAJA con owner ana.perez (whoami); memory save crea AP-ana-perez-001. El id JOR con persona no se probó aquí (exige binding del proyecto en ~/.valmen/bindings.local.yaml); lo cubre tests/ids-con-persona.test.ts
  - x-e2e: E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001
  - automated-test: npx vitest run tests/ids-con-persona.test.ts; suite completa 6832 en verde; E2E de la feature por CLI

### FEATURE-ENGINE-RAMA-POR-FEATURE-20261129 — Rama feature/persona/feature como base de los worktrees de sus tickets

- Estado: closed · QA: approved
- Cierre técnico: valmen feature branch crea feature/persona/slug; los worktrees de sus tickets nacen de ella y se integran a ella
- Cierre funcional: Cada persona trabaja en la rama de su feature
- Evidencia:
  - x-suite: Suite del sprint S3 de multi-desarrollador en verde: `npx vitest run`
  - x-e2e-sprint: E2E S3 por CLI en repo git de prueba: valmen feature branch caja-rapida crea feature/ana.perez/caja-rapida y la anota (branch:); el worktree del ticket nace de esa rama; con el checkout en ella, integrate hace merge a la rama de la feature (no a main) con tickets/index.md ignorado (tras POINT-003 del CHORE). Nota: el ticket anexado después de crear la rama exige merge de main a la rama para que su registro lo vea
  - x-e2e: E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001
  - automated-test: npx vitest run tests/rama-por-feature.test.ts; suite completa 6832 en verde; E2E de la feature por CLI

### FEATURE-CLI-PREPARAR-PR-DEV-20261129 — Preparar comando y descripción del PR de la rama de la feature a dev

- Estado: closed · QA: approved
- Cierre técnico: valmen feature pr imprime git push -u y gh pr create --base dev con la lista de tickets, sin ejecutarlos
- Cierre funcional: El PR de la feature a dev queda listo para que la persona lo cree
- Evidencia:
  - x-suite: Suite del sprint S4 de multi-desarrollador en verde: `npx vitest run`
  - x-e2e: E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001
  - automated-test: npx vitest run tests/feature-pr.test.ts; suite completa 6832 en verde; E2E de la feature por CLI

## Pendiente del PO

Nada: todos los tickets están cerrados.
