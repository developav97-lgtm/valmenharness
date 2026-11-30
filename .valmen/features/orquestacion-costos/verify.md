# Verificación — Costos de la corrida: contexto base liviano, caché, modelo por rol, dependencia integrada y cupo que se libera solo

Feature: `orquestacion-costos` · generado el 2026-11-30 desde el registro de tickets.

Tickets del grafo: 8 · cerrados: 8 · pendientes: 0.

## Tickets

### FEATURE-ADAPTER-AGENTS-CORTO-SUBAGENTE-20261129 — valmen sync genera un AGENTS corto para subagentes

- Estado: closed · QA: approved
- Cierre técnico: valmen sync proyecta AGENTS.subagente.md (5892 B, tope subagent-agents-budget 8000 B) y el brief lo cita.
- Cierre funcional: Los subagentes leen un AGENTS corto en lugar del completo.
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan
  - x-suite: Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - automated-test: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

### FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129 — valmen contexto mide el contexto fijo y revisa el índice de memoria

- Estado: closed · QA: approved
- Cierre técnico: Comando valmen contexto: mide el contexto fijo por archivo y revisa el índice de memoria, sin escribir.
- Cierre funcional: La persona ve cuánto contexto fijo carga cada sesión y qué memorias se podrían archivar.
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan
  - x-suite: Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - automated-test: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

### FEATURE-ENGINE-BRIEF-PREFIJO-ESTABLE-20261129 — Brief con prefijo estable cacheable y skill que espera notificaciones

- Estado: closed · QA: approved
- Cierre técnico: El brief arranca con un prefijo común estable (contrato y prohibiciones) y deja lo propio del ticket tras un separador; la skill manda esperar la notificación de fin.
- Cierre funcional: Los subagentes de un tramo comparten el prefijo del brief y la caché lo reutiliza.
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan
  - x-suite: Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - automated-test: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical

### FEATURE-ENGINE-TRAMO-DEPENDENCIA-INTEGRADA-20261129 — Plan y brief del tramo cuentan solo la dependencia entregada e integrada

- Estado: closed · QA: approved
- Cierre técnico: El plan de tramos y el brief del tramo cuentan como lista solo la dependencia entregada e integrada.
- Cierre funcional: El tramo siguiente no espera las pruebas del PO de su dependencia.
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan
  - x-suite: Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - automated-test: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

### BUGFIX-ENGINE-CUPO-RESERVA-WORKTREE-20261129 — Reservas de worktree muertas se liberan solas al pedir la ola o crear worktree

- Estado: closed · QA: approved
- Cierre técnico: reconcileMachineCapacity libera la reserva de worktree con carpeta ausente y pid muerto; corre al crear worktree y al pedir la ola.
- Cierre funcional: El cupo de la máquina ya no queda tomado por reservas muertas.
- Evidencia:
  - x-suite: Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan
  - x-suite: Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - automated-test: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

### SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129 — Perfil de subagente sin navegador, computer-use ni herramientas ccd

- Estado: closed · QA: approved
- Cierre técnico: valmen sync proyecta .claude/agents/valmen-subagente.md con una allowlist (sin navegador, computer-use, ccd_*, WebFetch, WebSearch ni Agent) y el frontmatter primero; el brief nombra el tipo en análisis, plan e implementación; subagent-profile: off lo apaga.
- Cierre funcional: Los subagentes de la corrida arrancan sin las herramientas que no usan, con menos contexto y menos superficie para una inyección. C13 y C14 confirmados por el PO: «Confirmo el cierre (Recomendado)».
- Evidencia:
  - x-suite: Suite del sprint S2 de orquestacion-costos en rojo: `npx vitest run` — Rojos de S2: mcp-server, next-step (x2), vista-modelos-ajustes por ROUTING; adapters y config-view también por SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129 (archivo .claude/agents/valmen-subagente.md)
  - x-suite: Suite del sprint S2 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - x-e2e: C13 y C14 en Claude Code sin interfaz sobre el archivo proyectado: el subagente valmen-subagente existe; no tiene herramientas de navegador, computer-use, ccd_*, Control_Chrome, WebFetch, WebSearch ni Agent; ToolSearch cargó mcp__valmen__buscar_memoria y respondió. Grep y Glob no aparecen porque esta versión del cliente no los expone como herramientas aparte. Detalle en docs/evidencia/c13-c14-perfil-subagente-20261130.md

### FEATURE-CLI-CONTEXTO-APLICAR-ARCHIVO-20261129 — valmen contexto --aplicar acorta el índice y archiva memorias sin borrar

- Estado: closed · QA: approved
- Cierre técnico: valmen contexto --aplicar archiva en archivo/ con la ruta original anotada, guarda el índice previo y acorta entradas; nunca borra y repetirlo no escribe.
- Cierre funcional: La persona acorta su índice de memoria y archiva lo cerrado sin perder nada.
- Evidencia:
  - x-suite: Suite del sprint S2 de orquestacion-costos en rojo: `npx vitest run` — Rojos de S2: mcp-server, next-step (x2), vista-modelos-ajustes por ROUTING; adapters y config-view también por SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129 (archivo .claude/agents/valmen-subagente.md)
  - x-suite: Suite del sprint S2 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - automated-test: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

### FEATURE-CORE-ROUTING-ROL-ORQUESTADOR-20261129 — Routing con orquestador en Sonnet 5.5 y Opus 5.5 solo para SYNC, SECURITY y cierre

- Estado: closed · QA: approved
- Cierre técnico: Perfil claude-code-completo: análisis y plan en Sonnet 5.5, Opus 5.5 para análisis de SYNC/SECURITY (porTipo) y reviewer; el brief del tramo cita el modelo del orquestador.
- Cierre funcional: Cada rol corre en el modelo que le toca y baja el costo.
- Evidencia:
  - x-suite: Suite del sprint S2 de orquestacion-costos en rojo: `npx vitest run` — Rojos de S2: mcp-server, next-step (x2), vista-modelos-ajustes por ROUTING; adapters y config-view también por SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129 (archivo .claude/agents/valmen-subagente.md)
  - x-suite: Suite del sprint S2 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)
  - x-e2e: E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.
  - automated-test: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

## Pendiente del PO

Nada: todos los tickets están cerrados.
