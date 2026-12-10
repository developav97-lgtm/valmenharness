---
schema_version: 2
id: IMPROVEMENT-WEB-REFRESCOS-AGRUPADOS-20261210
title: La interfaz agrupa los refrescos y no refresca una pestaña oculta
type: IMPROVEMENT
module: WEB
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-10
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-WEB-REFRESCOS-AGRUPADOS-20261210

## Solicitud original

Parte del sprint: Escrituras del motor con una sola lectura del registro, recibos con cola de salida limpia y Mission Control que sigue respondiendo mientras un agente escribe.
- R-MC-003: La interfaz DEBE agrupar los refrescos y no refrescar una pestaña oculta
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La interfaz DEBE agrupar los refrescos y no refrescar una pestaña oculta
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el refresco por aviso de la interfaz de Mission Control (`packages/server/web/index.html`), el que dispara el flujo SSE `/api/events`. R-MC-003 de la spec del servidor de la feature rendimiento-del-cierre (`.valmen/features/rendimiento-del-cierre/spec/servidor/spec.md:26-34`).
- Usuario o rol afectado: la persona que mira Mission Control con el tablero abierto mientras un agente escribe en el registro, y el servidor, que contesta cada consulta de más.
- Comportamiento actual: cada aviso de cambio lanza de inmediato una ronda de contadores de navegación (`/api/standards`, `/api/tickets`, `/api/corrida/agentes`, `/api/inicio`) y, aparte, tras 300 ms sin más avisos, repinta la vista. La ronda de contadores no se agrupa y el repintado no mira si la pestaña está oculta.
- Comportamiento esperado: los avisos que llegan dentro de la ventana de agrupación producen una sola ronda de consultas (contadores y repintado juntos); con la pestaña oculta no se consulta nada y el refresco queda diferido hasta que la pestaña vuelve a verse, entonces se hace una sola ronda.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `programarRefrescoPorEvento` (`packages/server/web/index.html:15941`) llama `void marcarPendientes()` en su primera línea (`:15944`) antes de cualquier agrupación ni chequeo de visibilidad; `marcarPendientes` (`:16123`) hace hasta cuatro GET (`/api/standards`, `/api/tickets`, `/api/inicio` y `/api/corrida/agentes`, `:16130-16160`). Diez avisos en un segundo (`:16018-16031`, `:15997`, `:16006`) son diez rondas de contadores: el escenario de la spec se incumple aunque el repintado sí se agrupe (el `clearTimeout`+`setTimeout` de 300 ms en `:15958-15969` ya colapsa el repintado, por eso el síntoma no se ve en la vista). Además, ni la ronda de contadores ni el temporizador de repintado consultan `document.visibilityState`: una pestaña oculta sigue consultando y repintando con cada aviso (solo los sondeos de corrida lo respetan: `:12131`, `:12767`, `:12806`; el único `visibilitychange` existente, `:12455`, es del lienzo animado y no refresca datos).
- Hipótesis pendientes: ninguna que bloquee. A confirmar al implementar: que `navegar({conservarVista:true})` (`:16268`) ya reaplique contadores o no; si no los repinta, el repintado diferido debe llamar también a `marcarPendientes` una sola vez.
- Consumidores afectados: `programarRefrescoPorEvento` lo llaman el oyente `execution` (`:16018`), `reconcile` (`:16006`) y `onmessage` (`:16031`); `marcarPendientes` además se llama al arrancar y tras acciones de la persona (a confirmar con `grep`); `avisarQueHayCambios` (`:16240`, botón `hay-cambios`). Pruebas que ejercen el margen de 300 ms: `tests/interfaz-ejecutable.test.ts:215-330` (montarEnVivo, fake timers) y `tests/reconexion-mc.test.ts`, `tests/fase-en-vivo-feature-ticket.test.ts`, `tests/vista-corrida.test.ts`, que deben seguir en verde.
- Archivos y flujo investigados: `packages/server/web/index.html:15834` (estado `refrescoPendiente`), `:15927-15935` (`puedeRefrescar`), `:15941-15970`, `:15972-16032` (`conectarEventos`), `:16123-16165`, `:16240-16300` (`elCambioTocaLaVista`, `navegar`); servidor `packages/server/src/server.ts:2549-2590` (SSE, latido de 25 s; no cambia); arnés de pruebas de interfaz `scripts/verificar-interfaz.mjs:648-730` (EventSource falso, `ejecutarInterfaz`) y `tests/interfaz-ejecutable.test.ts`. Memoria (`buscar_memoria`): sin precedente directo; FEATURE-WEB-VISTA-LIENZO-20261008 documenta el sondeo de 5 s de la vista Agentes, que no cambia.
- Riesgos y compatibilidad: solo cambia código del navegador; el contrato de `/api/events` y las respuestas de la API no cambian. Riesgo: que un cambio ocurrido con la pestaña oculta se pierda; se mitiga marcando un pendiente y ejecutándolo al volver a ser visible (el cursor de ejecución ya se guarda aparte, `guardarCursorDeEjecucion`). Riesgo bajo de romper las pruebas del margen de 300 ms: se conserva la ventana de 300 ms.
- Impactos de sync, migración, Docker o despliegue: ninguno (solo el HTML estático servido por Mission Control; sin datos, migraciones ni imagen).

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261210-004 del 2026-12-10 («Sí, reabre y sigue (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Prueba primero: crear `tests/refrescos-agrupados.test.ts` con el arnés de `ejecutarInterfaz` (`scripts/verificar-interfaz.mjs:648`), el patrón de `tests/interfaz-ejecutable.test.ts:215-330` (EventSource capturado, temporizadores falsos) y un `document.visibilityState` y un oyente `visibilitychange` inyectados en el script. Una prueba en rojo por regla: diez avisos en un segundo producen una sola ronda de consultas (C1) y un solo repintado (C2); con la pestaña oculta los avisos no consultan nada (C3); al volver a ser visible se hace una sola ronda (C4); sin avisos pendientes, volver a ser visible no consulta (C5). Una de regresión: con la pestaña visible el repintado conserva el margen de 300 ms (C6). Verlas en rojo antes de implementar.
  2. En `packages/server/web/index.html`, reescribir `programarRefrescoPorEvento` (`:15941`): quitar el `void marcarPendientes()` directo y poner una sola ventana de agrupación de 300 ms cuyo disparo ejecuta una ronda (`marcarPendientes` más `navegar({conservarVista:true})` cuando `elCambioTocaLaVista` lo pide). Cada aviso reinicia la ventana y acumula si el cambio toca la vista (C1, C2, C6).
  3. Misma función: si `document.visibilityState !== "visible"`, no se programa la ventana ni se consulta; se guarda un pendiente (`refrescoDiferido`, junto a `refrescoPendiente` en `:15834`) (C3).
  4. Añadir un oyente `visibilitychange` (junto a `conectarEventos`, `:15972`) que, al volver a ser visible con un pendiente, lo borra y dispara la misma ventana una sola vez; sin pendiente no hace nada (C4, C5). Respetar `puedeRefrescar` como hoy (`avisarQueHayCambios`).
  5. Correr `npx vitest run tests/refrescos-agrupados.test.ts tests/interfaz-ejecutable.test.ts tests/reconexion-mc.test.ts tests/fase-en-vivo-feature-ticket.test.ts tests/vista-corrida.test.ts` (las existentes no se editan) y `npx tsc`.
- Impactos declarados: sin impacto de sincronización (no hay datos ni clientes versionados: es HTML servido por el mismo proceso), sin migración y sin contenedores; solo cambia código del navegador y no cambia ningún contrato de `/api/events` ni de la API.
- Tamaño previsto: unas 260 líneas (60 de producción, 200 de pruebas), 6 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket (`git revert`); es un solo archivo HTML más una prueba nueva, sin datos ni estado persistido que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación. -->
## Criterios de aceptación

- [x] C1: diez avisos de cambio en un segundo con la pestaña visible producen una sola ronda de consultas de contadores
<!-- test: npx vitest run tests/refrescos-agrupados.test.ts -->
- [x] C2: diez avisos de cambio en un segundo con la pestaña visible producen un solo repintado de la vista
<!-- test: npx vitest run tests/refrescos-agrupados.test.ts -->
- [x] C3: con la pestaña oculta un aviso de cambio no dispara ninguna consulta
<!-- test: npx vitest run tests/refrescos-agrupados.test.ts -->
- [x] C4: al volver a ser visible una pestaña con avisos acumulados se hace una sola ronda de consultas
<!-- test: npx vitest run tests/refrescos-agrupados.test.ts -->
- [x] C5: al volver a ser visible una pestaña sin avisos acumulados no se hace ninguna consulta
<!-- test: npx vitest run tests/refrescos-agrupados.test.ts -->
- [x] C6: con la pestaña visible el repintado por aviso sigue esperando el margen de 300 ms (regresión)
<!-- test: npx vitest run tests/interfaz-ejecutable.test.ts -->

## Puntos

```json
[]
```

## Implementación

- `packages/server/web/index.html`: `programarRefrescoPorEvento` ya no llama `marcarPendientes()` por aviso. Acumula las rutas y reinicia una sola ventana de 300 ms (`ventanaDeRefresco`, aparte de `refrescoPendiente`, que `navegar` cancela) cuyo disparo (`ejecutarRondaDeRefresco`) hace una ronda: `marcarPendientes` y, si algún lote toca la vista, `navegar({conservarVista:true})` respetando `puedeRefrescar`.
- Pestaña oculta: no se programa nada y se marca `refrescoDiferido`; un oyente `visibilitychange` (`engancharRefrescoAlVolverASerVisible`, llamado antes de `conectarEventos`) dispara la misma ventana una vez al volver a verse, y no hace nada sin pendiente.
- Decisión: sin `document.visibilityState` (arnés sin navegador) la pestaña cuenta como visible, para no romper las pruebas existentes.
- Prueba nueva `tests/refrescos-agrupados.test.ts` (6 casos). Vistas en rojo antes de implementar: C1, C3 y C4; C2, C5 y C6 ya pasaban (el repintado ya tenía antibote y no había consulta al volver a ser visible), así que quedan como protección.
- `npm run build` regeneró `packages/cli/dist/web` (ignorado por git), que `interfaz-ejecutable` exige idéntico a la fuente.

## Pruebas

Directorio: raíz del repositorio. Requisito: `npm run build` hecho (la prueba de interfaz compara `packages/cli/dist/web` con la fuente).

- `npx vitest run tests/refrescos-agrupados.test.ts` → 6 pruebas en verde (C1-C5, más C6 de margen).
- `npx vitest run tests/interfaz-ejecutable.test.ts` → verde (C6, regresión del margen de 300 ms).
- También en verde: `tests/reconexion-mc.test.ts tests/fase-en-vivo-feature-ticket.test.ts tests/vista-corrida.test.ts` y `npx tsc`.
- Validación manual: abrir Mission Control, ocultar la pestaña, cambiar un ticket y volver: una sola ronda de consultas y la vista al día.

- Resultado del PO: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/refrescos-agrupados.test.ts tests/interfaz-ejecutable.test.ts tests/reconexion-mc.test.ts

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:68a5f197bf220ae57b1d9203ab483ed53ae45ef3",
    "environment": "local macOS, Node 24, checkout principal",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-10",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run tests/refrescos-agrupados.test.ts tests/interfaz-ejecutable.test.ts tests/reconexion-mc.test.ts",
    "reference": "worktree:sha256:49e7a39f329512ade1b703678f155c5d604072c46deefc35e9a7923c28a4e9ab",
    "point_id": null,
    "affected_files": [
      "packages/server/web/index.html",
      "tests/refrescos-agrupados.test.ts"
    ]
  }
]
```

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
    "date": "2026-12-10",
    "technical_summary": "programarRefrescoPorEvento agrupa los avisos en una ventana de 300 ms por ronda y difiere el refresco mientras la pestaña está oculta, con un oyente visibilitychange",
    "functional_summary": "Mission Control lanza una sola ronda de consultas por ráfaga de avisos y no consulta desde una pestaña oculta",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Sin migración ni despliegue; requiere recargar Mission Control"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a0ecbcab6193cb457",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a0ecbcab6193cb457, leído de su transcripción. claude-sonnet-5-5: entrada 48, escritura de caché 73621, lectura de caché 1343232, salida 12306. El total incluye la caché leída.",
    "input_tokens": 73669,
    "output_tokens": 12306,
    "total_tokens": 1429207,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a0ecbcab6193cb457",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-abf23e372a36fdde5",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-abf23e372a36fdde5, leído de su transcripción. claude-sonnet-5-5: entrada 30, escritura de caché 60546, lectura de caché 799293, salida 10517. El total incluye la caché leída.",
    "input_tokens": 60576,
    "output_tokens": 10517,
    "total_tokens": 870386,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-abf23e372a36fdde5",
    "confidence": "high",
    "id": "CONSUMO-002"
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
    "date": "2026-12-10",
    "at": "2026-12-10T06:05:59.464Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-10T07:35:14.481Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-10T07:36:47.350Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-10T07:38:07.715Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Sí, reabre y sigue (Recomendado)\",\"planHash\":\"sha256:07a4da25423ae4757c5caf639cf09b83497e60ebb97dd45ac5b08644f120cdd0\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-10T07:38:07.913Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:07a4da25423ae4757c5caf639cf09b83497e60ebb97dd45ac5b08644f120cdd0."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-10T07:38:07.913Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-10T07:38:08.061Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-10T07:40:06.732Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-10T07:40:30.012Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":237,\"borradas\":16,\"total\":253,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/web/index.html\",\"tests/refrescos-agrupados.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-10T07:40:58.915Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-10T07:40:59.307Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-10T07:40:59.719Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:00.394Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:01.026Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:01.405Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:01.706Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-10T07:41:02.000Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:37.744Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"quote\":\"Ratifico los cinco (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:44.381Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
