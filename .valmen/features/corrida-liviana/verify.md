# Verificación — Corrida liviana: carril único de pruebas, menos espera, modelo por tipo de ticket y contexto contenido

Feature: `corrida-liviana` · generado el 2026-11-14 desde el registro de tickets.

Tickets del grafo: 10 · cerrados: 10 · pendientes: 0.

## Tickets

### FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113 — Carril único de pruebas pesadas y tope de subagentes simultáneos

- Estado: closed · QA: approved
- Cierre técnico: Candado único fuera del worktree (test-lane), comando valmen test-lane run y tope de la ola por tope declarado o por memoria; --concurrency explícito solo se recorta contra un tope declarado (D-006).
- Cierre funcional: Las pruebas pesadas corren de a una en toda la máquina y la ola no lanza más subagentes de los que la memoria aguanta.
- Evidencia:
  - x-suite: Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/carril-pruebas.test.ts y tests/ola-tope-memoria.test.ts en verde; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

### IMPROVEMENT-GATE-REINTENTO-FALLO-AMBIENTE-20261113 — El gate reintenta una vez el comando que falló por el ambiente

- Estado: closed · QA: approved
- Cierre técnico: El gate reintenta una vez el comando de criterio que falló por el ambiente (red de contenedores, host sin resolver, imagen inexistente) y el recibo anota el reintento; una aserción en rojo no se reintenta.
- Cierre funcional: Un tropiezo de Docker ya no deja el gate en REVIEW a la primera.
- Evidencia:
  - x-suite: Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - x-manual: C19 NO ejecutado en vivo (Docker apagado; provocar un tropiezo de red de un solo intento es una carrera). En su lugar, reproducción con datos reales: las 110 salidas de comandos de los recibos de SaiOpenCloud con fallo de Docker (55 de red de contenedores, 46 de host sin resolver, 9 de imagen inexistente) pasadas por classifyEnvironmentFailure del código integrado: 110 de 110 reconocidas como falla de ambiente reintentable. Script: .valmen/features/corrida-liviana/e2e/replay-c19-fallos-reales.mjs. C19 queda sin marcar.
  - automated-test: tests/comando-reintento-entorno.test.ts 15/15 y regresión; suite completa del sprint S1; E2E de la feature 10/10; reproducción de 110 fallos reales de Docker de SaiOpenCloud, 110 reconocidos. C19 (en vivo en SaiOpenCloud) NO se ejecutó y queda sin marcar por decisión del PO

### IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113 — Analysis y plan no vuelven a llamar al modelo sobre el mismo estado

- Estado: closed · QA: approved
- Cierre técnico: La repetición de analysis o plan sobre el mismo estado y evaluador devuelve el recibo vigente con reusedReceiptId, sin llamar al modelo ni anexar recibo; CLI, MCP y servidor lo muestran; --force-reason vuelve a correr.
- Cierre funcional: Volver a pasar una compuerta sin haber cambiado el ticket no gasta otra llamada al modelo.
- Evidencia:
  - x-suite: Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - x-manual: C16 ejercido por el agente a pedido del PO: en una copia aislada del ticket en planned (commit ba4c15a5, recibo plan-2), valmen gate plan --evaluator cascade dos veces seguidas; las dos imprimen «Recibo reutilizado: …plan-2 (approve) — mismo estado y mismo evaluador; no se llamó al modelo», salida 0 y el archivo de recibos sigue en 4 líneas.
  - automated-test: tests/gate-mismo-estado.test.ts 12/12 y regresión; C16 manual ejercido con cascade (dos corridas, recibo reutilizado); suite completa del sprint S1; E2E de la feature 10/10

### FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113 — Modelo de fase por tipo de ticket y aviso del modelo del orquestador

- Estado: closed · QA: approved
- Cierre técnico: Sección por-tipo: en routing.yaml que los escritores conservan, resolución del modelo con el tipo del ticket y aviso con --modelo-sesion.
- Cierre funcional: El modelo de cada fase se puede fijar por tipo de ticket y la corrida avisa si el orquestador no usa el del routing.
- Evidencia:
  - x-suite: Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/routing-por-tipo.test.ts 18/18 y 567 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

### FEATURE-ENGINE-FASES-DURACION-REAL-20261113 — El registro de fases guarda la duración real, incluida la implementación

- Estado: closed · QA: approved
- Cierre técnico: Marca de inicio con valmen delegation start y fila medida con inicio, fin y duración al cerrar cada fase; la fila declarada se distingue.
- Cierre funcional: El registro de fases dice cuánto tardó de verdad cada fase, incluida la implementación.
- Evidencia:
  - x-suite: Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/fases-duracion-real.test.ts 18/18 y 285 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

### FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113 — El cierre lee el consumo de la transcripción del subagente

- Estado: closed · QA: approved
- Cierre técnico: Fila journey-phase-transcript en fases.jsonl, comando valmen delegation transcript y cierre que lee el consumo de la transcripción registrada; manual: queda como respaldo.
- Cierre funcional: El consumo de IA de un ticket sale de la transcripción de cada subagente, con números, en lugar de una entrada manual sin cifras.
- Evidencia:
  - x-suite: Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/consumo-desde-fases.test.ts 14/14; suite completa del sprint S1 (6201 pasan, 2 conocidas vencidas por fecha); E2E de la feature 10/10

### FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113 — Guion único de pruebas del PO por sprint con registro en lote

- Estado: closed · QA: approved
- Cierre técnico: journey tests-guide arma un guion único por sprint o delegación y journey tests-result registra el resultado en lote con la frase del PO; el lote se niega en sesión desatendida.
- Cierre funcional: El PO prueba una vez por sprint con un solo guion y declara el resultado de varios tickets a la vez.
- Evidencia:
  - x-suite: Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/guion-pruebas-po.test.ts y 185 pruebas del ticket en verde; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

### FEATURE-ENGINE-DELEGACION-DEPENDENCIA-INTEGRADA-20261113 — La delegación sigue con dependencias integradas y reporta lo que queda

- Estado: closed · QA: approved
- Cierre técnico: El cierre delegado deja en qa_approved al ticket con dependencia sin cerrar y lo retoma después; delegation finish lista worktrees y libera reservas huérfanas.
- Cierre funcional: La delegación ya no se corta por una dependencia entregada e integrada y al cerrar dice qué worktrees quedan.
- Evidencia:
  - x-suite: Suite del sprint S2 de corrida-liviana en verde: `npx vitest run` — 6232 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; decisión del PO del 2026-11-09 «Verde + BUGFIX aparte»). Ningún rojo causado por el sprint.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/delegacion-dependencia-integrada.test.ts 18/18 y 247 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

### FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113 — Brief con subagente nuevo, tabla de comandos y presupuesto de contexto

- Estado: closed · QA: approved
- Cierre técnico: Bloque de presupuesto de contexto en el brief (150 k) con el relevo, y parámetro seccion en ver_ticket.
- Cierre funcional: Cada subagente sabe su tope de contexto y puede leer una sola sección del ticket.
- Evidencia:
  - x-suite: Suite del sprint S2 de corrida-liviana en verde: `npx vitest run` — 6232 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; decisión del PO del 2026-11-09 «Verde + BUGFIX aparte»). Ningún rojo causado por el sprint.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/brief-contexto-contenido.test.ts 13/13 y 595 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

### FEATURE-ENGINE-VERIFICADOR-PANTALLAS-20261113 — Verificador de pantallas antes de entregar un ticket de pantalla

- Estado: closed · QA: approved
- Cierre técnico: verificacionDePantallaPendiente rechaza la transición a awaiting_user_tests de un ticket de pantalla sin evidencia x-e2e-visual vigente y el siguiente paso pide el verificador.
- Cierre funcional: Una pantalla no se entrega al PO sin capturas del verificador en claro, oscuro y 390 px.
- Evidencia:
  - x-suite: Suite del sprint S3 de corrida-liviana en verde: `npx vitest run` — 6246 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; decisión del PO del 2026-11-09 «Verde + BUGFIX aparte»). Ningún rojo causado por el sprint.
  - x-e2e: .valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish
  - automated-test: tests/verificador-pantallas.test.ts 14/14 y 700 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

## Pendiente del PO

Nada: todos los tickets están cerrados.
