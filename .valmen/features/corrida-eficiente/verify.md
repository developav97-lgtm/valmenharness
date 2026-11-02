# Verificación — Corridas orquestadas más baratas, sin trámite y que aguantan un corte

Feature: `corrida-eficiente` · generado el 2026-11-01 desde el registro de tickets.

Tickets del grafo: 14 · cerrados: 14 · pendientes: 0.

## Tickets

### IMPROVEMENT-CORE-TOPE-TAMANO-UNICO-20261101 — Un solo tope de líneas leído de la configuración al descomponer y al entregar

- Estado: closed · QA: approved
- Cierre técnico: Un solo tope de líneas, delivery-budget de la configuración, al descomponer, materializar y entregar; la constante de 900 deja de ser propia.
- Cierre funcional: La descomposición y el aviso de entrega comparan contra el mismo número, 900 por decisión del PO.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/entrega-tope.test.ts tests/feature-decompose.test.ts tests/features-view.test.ts tests/materializar-feature.test.ts tests/plan-tamano.test.ts tests/tope-tamano-descomposicion.test.ts tests/tope-unico.test.ts -> 7 archivos -> Test Files 7 passed (7) Tests 143 passed (143) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101 — Una sola regla de dependencia cumplida en ola, selección, delegación y cierre

- Estado: closed · QA: approved
- Cierre técnico: Una sola función (dependencias.ts) decide si una dependencia está cumplida, entregada e integrada, en ola, selección y delegación; el cierre exige la dependencia cerrada.
- Cierre funcional: Un ticket empieza cuando su dependencia está entregada e integrada y no se cierra antes que ella.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/approve-close-shortcut.test.ts tests/cierre-criterios.test.ts tests/cierre-honesto.test.ts tests/code-review-exigida-entregas.test.ts tests/decisiones-del-agente.test.ts tests/delegation.test.ts tests/equivalence-ticketpy.test.ts tests/feature-verify.test.ts tests/jornada-reporte.test.ts tests/journey-selection.test.ts tests/journey-wave.test.ts tests/mcp-server.test.ts tests/regla-dependencia.test.ts tests/transitions.test.ts -> 14 archivos -> Test Files 13 passed | 1 skipped (14) Tests 272 passed | 48 skipped (320) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### BUGFIX-ADAPTER-CLAUDE-MD-SIN-IMPORT-DUPLICADO-20261101 — El bloque gestionado de CLAUDE.md no repite la importación de AGENTS.md

- Estado: closed · QA: approved
- Cierre técnico: El bloque gestionado de CLAUDE.md omite @AGENTS.md si el archivo ya lo importa fuera del bloque.
- Cierre funcional: Claude Code ya no carga AGENTS.md dos veces en cada sesión y subagente.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/claude-code-respuesta.test.ts tests/proyeccion-denegados.test.ts -> 2 archivos -> Test Files 2 passed (2) Tests 53 passed (53) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101 — valmen show por sección y brief de fase con comandos exactos y traspaso único

- Estado: closed · QA: approved
- Cierre técnico: valmen show --section imprime una sección del ticket; el brief trae los comandos exactos de su fase y declara el traspaso único a la implementación.
- Cierre funcional: Los subagentes leen solo lo que necesitan y no piden --help.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/cli-tabla-comandos.test.ts tests/cli.test.ts tests/code-review-exigida.test.ts tests/contexto-orquestador.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-worktree.test.ts tests/journey-brief.test.ts tests/mcp-server.test.ts tests/show-seccion.test.ts -> 9 archivos -> Test Files 9 passed (9) Tests 200 passed (200) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### FEATURE-GATE-DECIDE-MOTIVO-POR-PROPOSICION-20261101 — gate-decide rechaza un motivo que no responde a las proposiciones en banda

- Estado: closed · QA: approved
- Cierre técnico: gate-decide --id/--receipt exige que el motivo nombre cada proposición en banda o bajo el umbral.
- Cierre funcional: Un REVIEW ya no se firma con un texto fijo.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/aprobacion-de-lote.test.ts tests/cli-mensajes-coherencia.test.ts tests/cli-tabla-comandos.test.ts tests/firma-de-compuerta.test.ts tests/gate-decide-motivo.test.ts tests/gate-human-decision.test.ts -> 6 archivos -> Test Files 6 passed (6) Tests 107 passed (107) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### SECURITY-CLI-CLEANUP-CONFIRM-SOLO-PERSONA-20261101 — valmen cleanup --confirm se niega cuando lo corre una sesión de agente

- Estado: closed · QA: approved
- Cierre técnico: valmen cleanup --confirm se niega con CLAUDECODE o VALMEN_UNATTENDED en el entorno (salida 3); la vista previa sigue.
- Cierre funcional: Solo la persona confirma la limpieza, desde su terminal.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - manual-test: QA del agente con autorización del PO («necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas»): npx vitest run tests/limpieza-solo-persona.test.ts tests/limpieza.test.ts tests/rama-base-restos.test.ts ->3 archivos -> Test Files 3 passed (3) Tests 38 passed (38) ; C12 verificado en el E2E (sin CLAUDECODE quita, con CLAUDECODE=1 sale con 3)

### FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101 — Consumo de subagentes leído de su transcripción con total_tokens uniforme

- Estado: closed · QA: approved
- Cierre técnico: add-ai-usage --transcript lee la transcripción de un subagente, sin repetir message.id, y total_tokens suma entrada, caché y salida en todas las rutas.
- Cierre funcional: El consumo de cada ticket queda con números medidos en vez de manual:.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/api-rutas.test.ts tests/cierre-consumo.test.ts tests/claude.test.ts tests/cli-tabla-comandos.test.ts tests/consumo-fiable.test.ts tests/consumo-transcripcion.test.ts tests/mcp-anotaciones.test.ts tests/mcp-server.test.ts tests/process-engine.test.ts tests/timeline.test.ts tests/value.test.ts -> 11 archivos -> Test Files 11 passed (11) Tests 333 passed (333) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101 — Paso compuesto que cierra la fase del subagente con commit WIP y salida corta

- Estado: closed · QA: approved
- Cierre técnico: delegation advance --phase cierra una fase (validate, precheck, gate y transición) con salida corta, y el siguiente paso manda el commit WIP de la fase.
- Cierre funcional: Un corte de sesión ya no deja trabajo de análisis o plan sin commitear.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/contexto-orquestador.test.ts tests/delegation-fase.test.ts tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-wip.test.ts tests/journey-brief.test.ts tests/next-step-wip.test.ts tests/next-step.test.ts -> 8 archivos -> Test Files 8 passed (8) Tests 141 passed (141) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### FEATURE-ENGINE-CIERRE-DELEGACION-FIN-CORRIDA-20261101 — La corrida cierra su delegación al terminar

- Estado: closed · QA: approved
- Cierre técnico: valmen delegation finish anexa el cierre de la delegación con cerrados y pendientes, y status la da por terminada.
- Cierre funcional: Las delegaciones de las corridas ya no quedan abiertas.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/cli-tabla-comandos.test.ts tests/delegacion-cierre-corrida.test.ts tests/delegation-mcp.test.ts tests/delegation.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-catalogo-tope.test.ts -> 6 archivos -> Test Files 6 passed (6) Tests 249 passed (249) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### FEATURE-ENGINE-E2E-VISUAL-POR-TICKET-DE-PANTALLA-20261101 — E2E visual en claro, oscuro y 390 px antes de pedir la ratificación

- Estado: closed · QA: approved
- Cierre técnico: Con e2e-visual-paths, journey next pide un x-e2e-visual por ticket que tocó la interfaz; la receta de claro, oscuro y 390 px y la ratificación después del E2E van en referencias/cierre.md.
- Cierre funcional: Lo visual se prueba antes de que lo encuentre el PO.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/contexto-orquestador.test.ts tests/e2e-visual-por-ticket.test.ts tests/entrega-tope.test.ts tests/jornada-siguiente-paso.test.ts tests/journey-ola-cli.test.ts tests/retiro-disparador.test.ts tests/skill-corrida-e2e-visual.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-catalogo-tope.test.ts tests/worktree-integrar.test.ts -> 10 archivos -> Test Files 10 passed (10) Tests 319 passed (319) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101 — Compuerta plan calibrada contra los recibos reales de la semana

- Estado: closed · QA: approved
- Cierre técnico: La compuerta plan aprueba un criterio entre 0,80 y 0,90 si el plan tiene un paso que lo cita y una prueba nombrada; SECURITY queda fuera; validado con vectores reales.
- Cierre funcional: Menos REVIEW de trámite en plan sin aprobar planes con huecos.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/gate-banda-revision.test.ts tests/gate-plan-aviso.test.ts tests/gate-plan-calibrado-recibos.test.ts tests/gate-sin-review-espurio.test.ts tests/umbrales-por-evaluador.test.ts -> 5 archivos -> Test Files 5 passed (5) Tests 72 passed (72) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### FEATURE-WEB-FASE-EN-VIVO-FEATURE-Y-TICKET-20261101 — La feature y el ticket muestran la fase en vivo del agente como la vista Agentes

- Estado: closed · QA: approved
- Cierre técnico: El ticket muestra la franja Agente en vivo y cada fila del tablero de la feature su fase, con sondeo de /api/corrida/agentes cada 5 s.
- Cierre funcional: Desde la feature y el ticket se ve en qué está el agente, sin ir a Agentes.
- Evidencia:
  - ux-review: Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - x-e2e-visual: Navegador (Claude Browser) sobre valmen serve en :4180, main a075685f, 2026-11-01: #/feature/corrida-eficiente muestra «0/14 cerrados · 12 en pruebas · falta 14 %» en tarjeta y cabecera, filas en curso repintadas a «ejecutando» en ~5 s; #/ticket/IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101 con la franja «Agente en vivo · ejecutando · worktree: in_progress»; verificado en tema claro y oscuro a 375 px sin desborde horizontal (scrollWidth 375) y en escritorio
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/estado-publico-web.test.ts tests/fase-en-vivo-feature-ticket.test.ts tests/inicio-decisiones.test.ts tests/interfaz-ejecutable.test.ts tests/menu-grupos.test.ts tests/tema-tokens.test.ts tests/trabajo-features.test.ts tests/vista-corrida.test.ts -> 8 archivos -> Test Files 8 passed (8) Tests 183 passed (183) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

### FEATURE-WEB-PROGRESO-FEATURE-ENTREGADO-20261101 — El progreso de la feature separa lo entregado en pruebas de lo cerrado

- Estado: closed · QA: approved
- Cierre técnico: La lista y el tablero de la feature muestran cerrados, entregados en pruebas y el porcentaje que falta; el servidor agrega deliveredTickets.
- Cierre funcional: El PO ve cuánto está listo para probar y cuánto falta de verdad.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - x-e2e-visual: Navegador (Claude Browser) sobre valmen serve en :4180, main a075685f, 2026-11-01: #/feature/corrida-eficiente muestra «0/14 cerrados · 12 en pruebas · falta 14 %» en tarjeta y cabecera, filas en curso repintadas a «ejecutando» en ~5 s; #/ticket/IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101 con la franja «Agente en vivo · ejecutando · worktree: in_progress»; verificado en tema claro y oscuro a 375 px sin desborde horizontal (scrollWidth 375) y en escritorio
  - x-e2e-visual: Navegador sobre valmen serve :4180 con 13 de 14 cerrados: tarjeta y cabecera de #/feature/corrida-eficiente muestran «13/14 cerrados · 1 en pruebas · falta 0 %» con el tramo cerrado y el tramo en pruebas distinguibles en tema claro y oscuro a 375 px, sin desborde (scrollWidth 375)
  - automated-test: Pruebas del ticket sobre main: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts tests/features-view.test.ts tests/progreso-feature-entregado.test.ts tests/trabajo-features.test.ts ->4 archivos -> Test Files 4 passed (4) Tests 70 passed (70) . Suite completa 5866 en verde. Verificación visual en claro, oscuro y 375 px en el navegador.

### DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101 — Skill de corrida con subagente por fase, relevo, sesión por feature y retomar

- Estado: closed · QA: approved
- Cierre técnico: Skill corrida-orquestada 1.6.0: implementación en subagente nuevo con el modelo del brief, navegador en un subagente Sonnet, relevo del orquestador, sesión por feature y sección para retomar un corte.
- Cierre funcional: La corrida gasta menos y se retoma limpia tras un corte.
- Evidencia:
  - x-e2e: E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt
  - automated-test: Pruebas del ticket sobre main integrado: npx vitest run tests/cli-mensajes-coherencia.test.ts tests/contexto-orquestador.test.ts tests/delegacion-cierre-corrida.test.ts tests/plantillas-compactas.test.ts tests/skill-corrida-e2e-visual.test.ts tests/skill-corrida-orquestada.test.ts tests/skill-corrida-relevo-retomar.test.ts tests/skill-presupuesto.test.ts tests/skills-catalogo-tope.test.ts -> 9 archivos -> Test Files 9 passed (9) Tests 311 passed (311) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

## Pendiente del PO

Nada: todos los tickets están cerrados.
