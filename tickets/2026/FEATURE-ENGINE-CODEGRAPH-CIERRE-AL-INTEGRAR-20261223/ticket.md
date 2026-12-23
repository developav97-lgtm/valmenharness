---
schema_version: 2
id: FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223
title: Cerrar el codegraph de la sesión integrada y los huérfanos al integrar
type: FEATURE
module: ENGINE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-23
updated: 2026-12-23
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223

## Solicitud original

Parte del sprint: Después de la poda, el harness barre los restos de Docker del proyecto con una lista cerrada de comandos, sin tocar volúmenes, y cierra los codegraph de la sesión integrada y los huérfanos. Ningún fallo hace fallar la integración.
- R-CGR-001: Después de integrar, el harness DEBE cerrar los procesos de codegraph de la sesión del worktree integrado
- R-CGR-002: El harness DEBE cerrar los procesos de codegraph huérfanos
- R-CGR-003: El harness NO DEBE cerrar el codegraph de una sesión que trabaja en otro directorio
- R-CGR-004: Un fallo al cerrar codegraph NO DEBE hacer fallar la integración
Depende de: FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Después de integrar, el harness DEBE cerrar los procesos de codegraph de la sesión del worktree integrado El harness DEBE cerrar los procesos de codegraph huérfanos El harness NO DEBE cerrar el codegraph de una sesión que trabaja en otro directorio Un fallo al cerrar codegraph NO DEBE hacer fallar la integración
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: al terminar `journey worktree integrate`, cerrar los procesos `codegraph serve --mcp` que quedaron huérfanos o cuya sesión de Claude trabajaba en un worktree que la integración acaba de quitar. Los demás se reportan.
- Usuario o rol afectado: el PO, en el Mac y en la torre, con procesos de codegraph que siguen cargados después de terminar el trabajo.
- Comportamiento actual: el harness nunca toca los procesos de codegraph. `packages/cli/src/codegraph.ts` y `packages/adapter/src/codegraph.ts` solo sondean (`codegraph status --json`) e indexan. Medido el 2026-12-23 en el Mac (`ps` y `lsof -a -p <ppid> -d cwd`): 8 procesos `codegraph serve --mcp`, cada uno hijo de una sesión de Claude viva. 7 tienen la sesión en el checkout principal de SaiOpenCloud y 1 en `.claude/worktrees/youthful-boyd-c57a4d`; hay de 16 h a más de 2 días de antigüedad. En la torre, 1.
- Comportamiento esperado: un codegraph cuyo padre murió, o cuyo padre tiene como directorio un worktree recién quitado, recibe SIGTERM, y SIGKILL si sigue vivo a los 5 s. Los que están en otro directorio siguen vivos y se listan con su antigüedad. Nada de esto cambia la salida 0.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): cada sesión de Claude lanza su codegraph como servidor MCP por stdio (`codegraphEntry`, `packages/adapter/src/codegraph.ts:17`), y el proceso vive lo que vive la sesión. Una sesión inactiva por días lo mantiene cargado, y ningún paso del harness lo mira. `SUBCOMANDOS_DE_WORKTREE.integrate` (`packages/cli/src/worktree.ts`) sabe qué carpetas quitó (el retiro y `podaDeAgentes`), y ese es el dato que permite saber qué codegraph quedó sin trabajo.
- Hipótesis pendientes: ninguna que bloquee. Cerrar el codegraph de una sesión viva cuyo worktree se quitó deja a esa sesión sin las herramientas de codegraph. Es lo que pidió el PO (design.md, decisión 1): su trabajo ya se integró.
- Consumidores afectados: la salida de `integrate`. Ninguna prueba existente mira procesos.
- Archivos y flujo investigados: `packages/cli/src/worktree.ts` (`integrate`, `podaDeAgentes`, `barridoDocker`), `packages/adapter/src/codegraph.ts` y `packages/cli/src/codegraph.ts` (solo sondean), y `.valmen/features/limpieza-al-integrar/design.md` (decisión 1).
- Riesgos y compatibilidad: (a) matar un proceso ajeno. Solo se consideran los que tienen `codegraph` y `serve --mcp` en su línea de comando, y se reconfirma la línea justo antes de la señal. (b) La espera de 5 s alarga la integración solo si un proceso no atiende SIGTERM. (c) macOS lee el directorio del padre con `lsof` y Linux con `/proc/<ppid>/cwd`. Si no se puede leer, el proceso se reporta y no se toca.
- Impactos de sync, migración, Docker o despliegue: ninguno.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261223-001 del 2026-12-23 («podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Prueba primero: `tests/codegraph-cierre.test.ts`, con un inspector de procesos falso que registra señales, y un caso por criterio C1–C8. En rojo antes de implementar. (C1, C2, C3, C4, C5, C6, C7, C8)
  2. `packages/engine/src/codegraph-cierre.ts` (nuevo): `InspectorDeProcesos` (`listar` con `ps -axo pid=,ppid=,etime=,command=`, `directorioDe` con `lsof` o `/proc`, `vivo`, `senal`, `lineaDe`). `esCodegraphMcp(command)` y `cerrarCodegraph({ carpetasQuitadas, inspector?, esperaMs = 5000 })`: huérfano si el padre no está vivo o es el pid 1; de la sesión si el directorio del padre es una carpeta quitada o está dentro de una. SIGTERM, espera y SIGKILL, con la línea reconfirmada. Los demás quedan «en uso» con su antigüedad. Lo exporta `packages/engine/src/index.ts`. (C1, C2, C3, C4, C5, C6)
  3. `packages/cli/src/worktree.ts`: `OpcionesDeWorktree.procesos?`. Sin `--conservar`, después del barrido de Docker, `integrate` llama a `cerrarCodegraph` con las rutas absolutas quitadas e imprime los cerrados y los que siguen en uso. Un fallo va a stderr y la salida sigue en 0. `VALMEN_CIERRE_CODEGRAPH=0` lo apaga, y `vitest.config.ts` lo fija para que la suite no toque procesos reales. (C7, C8, C9)
  4. Regresión y tipos: `tests/barrido-docker.test.ts`, `tests/poda-al-integrar.test.ts`, `tests/worktree-retiro-por-defecto.test.ts` y `npx tsc --build tsconfig.build.json`. (C10, C11)
- Impactos declarados: ninguno (sin sincronización, migración ni contenedores).
- Tamaño previsto: unas 480 líneas (200 de producción, 280 de pruebas), 11 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket. Un codegraph cerrado vuelve a arrancar cuando su sesión se reabre: no hay datos que recuperar.

## Criterios de aceptación

- [x] C1: un codegraph cuya sesión tiene como directorio un worktree quitado recibe SIGTERM.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C1 -->
- [x] C2: un codegraph cuyo padre ya no vive recibe SIGTERM.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C2 -->
- [x] C3: un codegraph que sigue vivo después de la espera recibe SIGKILL.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C3 -->
- [x] C4: un codegraph cuya sesión trabaja en otro directorio no recibe ninguna señal.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C4 -->
- [x] C5: un proceso que no es `codegraph serve --mcp` no recibe ninguna señal.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C5 -->
- [x] C6: un codegraph cuyo directorio de sesión no se puede leer no recibe ninguna señal.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C6 -->
- [x] C7: la salida de `integrate` lista cada codegraph cerrado con su pid y cada uno en uso con su antigüedad.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C7 -->
- [x] C8: un fallo al cerrar un codegraph deja la salida de `integrate` en 0 con el error en stderr.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C8 -->
- [x] C9: con `VALMEN_CIERRE_CODEGRAPH=0`, `integrate` no mira procesos y dice que el cierre está apagado.
      <!-- test: npx vitest run tests/codegraph-cierre.test.ts -t C9 -->
- [x] C10: el retiro, la poda y el barrido al integrar mantienen su comportamiento anterior.
      <!-- test: npx vitest run tests/barrido-docker.test.ts tests/poda-al-integrar.test.ts tests/worktree-retiro-por-defecto.test.ts -->
- [x] C11: el proyecto compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/codegraph-cierre.ts` (nuevo): `InspectorDeProcesos` con `inspectorDelSistema` (`ps -axo`; `lsof -d cwd` en macOS y `/proc/<pid>/cwd` en Linux; `kill`), `esCodegraphMcp` y `cerrarCodegraph`. Huérfano, o sesión dentro de un worktree quitado: SIGTERM, espera y SIGKILL, con la línea reconfirmada. Los demás quedan «en uso» o «sin leer».
- `packages/cli/src/worktree.ts`: `OpcionesDeWorktree.procesos` y `esperaCodegraphMs`. `integrate` cierra codegraph después del barrido de Docker, con las rutas quitadas tal cual y por su ruta real; `VALMEN_CIERRE_CODEGRAPH=0` lo apaga.
- `packages/engine/src/index.ts` exporta el módulo. `vitest.config.ts` fija `VALMEN_CIERRE_CODEGRAPH=0`.

## Pruebas

- En rojo antes de implementar: `npx vitest run tests/codegraph-cierre.test.ts`, 9/9 fallidas (`cerrarCodegraph is not a function`).
- En verde: el mismo archivo, 9/9.
- Regresión: `barrido-docker`, `poda-al-integrar`, `worktree-retiro-por-defecto`, `worktree-integrar-retirar`, `worktree-cli` y `recibo-limpieza-docker`, 54/54 en total.
- Tipos y lint: `npx tsc --build tsconfig.build.json` y `npx eslint` sobre los archivos tocados, sin errores.
- Comprobación real en el Mac, sin cerrar nada: `inspectorDelSistema` listó los 8 `codegraph serve --mcp` con el padre vivo y su directorio leído por `lsof`.

- Resultado del PO: «podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos» — delegación DEL-20261223-001 del PO develop.av97. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/codegraph-cierre.test.ts 9/9; regresión de integrate 54/54; tsc y eslint sin errores; inspector real comprobado en solo lectura; qa-mechanical approve

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-23",
    "build_reference": "commit:5fa331fe3be56d3813d18d40fc783613fd6ee322",
    "environment": "Mac del PO, Node 24, ValmenHarness en main; procesos falsos en las pruebas",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-23",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "«podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos» — delegación DEL-20261223-001 del PO develop.av97"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-23",
    "kind": "automated-test",
    "description": "npx vitest run tests/codegraph-cierre.test.ts 9/9; regresión de integrate 54/54; tsc y eslint sin errores; inspector real comprobado en solo lectura; qa-mechanical approve",
    "reference": "worktree:sha256:a901b4a2478b2fd91d11a6bb9c7c81fe8d0ffc2368b82ab29edff43243719c58",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/codegraph-cierre.ts",
      "packages/engine/src/index.ts",
      "packages/cli/src/worktree.ts",
      "tests/codegraph-cierre.test.ts",
      "vitest.config.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-23 · compuerta plan · etapa plan · recibo GR-20261223-FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223-plan-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_09 (0,75), cubre_todos_los_criterios (0,79), corresponde_a_la_investigacion (0,65), compatibilidad_hacia_atras (0,86); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_09 (0,75), cubre_todos_los_criterios (0,79), corresponde_a_la_investigacion (0,65), compatibilidad_hacia_atras (0,86)
  - autorización: POLITICA-POR-DEFECTO

## Retests

```json
[]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-12-23",
    "technical_summary": "cerrarCodegraph: SIGTERM y SIGKILL a codegraph serve --mcp huérfanos o con la sesión dentro de un worktree quitado, con la línea reconfirmada; los demás en uso con su antigüedad; VALMEN_CIERRE_CODEGRAPH=0 lo apaga",
    "functional_summary": "Al integrar se cierra el codegraph que dejó la sesión del ticket y los huérfanos, y se listan los que siguen abiertos",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno hasta actualizar el harness en el Mac y en la torre"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-23",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión que atendió varios tickets de la delegación; sin números por ticket para no repartir a ojo un costo que no se midió por ticket. Sin transcripción utilizable en el registro de fases.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:sesión de Claude Code por delegación DEL-20261223-001",
    "confidence": "medium",
    "id": "CONSUMO-001"
  }
]
```

## Release

Sin publicar todavía.

## Eventos

```json
[
  {
    "kind": "ticket-event",
    "id": "EVENT-001",
    "date": "2026-12-23",
    "at": "2026-12-23T07:49:18.455Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-23",
    "at": "2026-12-23T09:01:44.857Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-23",
    "at": "2026-12-23T09:01:45.492Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-23",
    "at": "2026-12-23T09:03:52.010Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Claude Code por delegación del PO (recibo GR-20261223-FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223-plan-1, canal delegation, decidida 2026-12-23T09:03:52.009Z): por delegación DEL-20261223-001 del PO develop.av97: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_09 (0,75), cubre_todos_los_criterios (0,79), corresponde_a_la_investigacion (0,65), compatibilidad_hacia_atras (0,86); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición) — palabras del PO: «podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-23",
    "at": "2026-12-23T09:03:52.340Z",
    "action": "review-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"politica\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"stage\":\"plan\",\"receiptId\":\"GR-20261223-FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223-plan-1\",\"receiptStateHash\":\"sha256:7e7950cfcf391f6dbabbd8d6f29510ba687d3d2493b982ae37bc17d4397f6357\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-23",
    "at": "2026-12-23T09:03:52.596Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"source\":\"delegacion\",\"quote\":\"podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos\",\"planHash\":\"sha256:0e5b79a2136f65440e4d36e225d0de408ea6e91303df71790c5faa735923e29c\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-23",
    "at": "2026-12-23T09:03:52.800Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: develop.av97 (fuente delegacion), plan sha256:0e5b79a2136f65440e4d36e225d0de408ea6e91303df71790c5faa735923e29c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-23",
    "at": "2026-12-23T09:03:52.800Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-23",
    "at": "2026-12-23T09:03:53.001Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:39.990Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:40.122Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:40.342Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:40.748Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:40.919Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:41.098Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:41.280Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-23",
    "at": "2026-12-23T09:07:41.474Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-23",
    "at": "2026-12-23T14:08:42.674Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\",\"EVENT-005\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-23",
    "at": "2026-12-23T14:14:53.869Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
