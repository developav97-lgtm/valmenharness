---
schema_version: 2
id: FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113
title: Guion único de pruebas del PO por sprint con registro en lote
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
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-ESP-002: El motor DEBE entregar un guion único de pruebas del PO por sprint
- R-ESP-003: El resultado de las pruebas del PO DEBERÍA registrarse en lote
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El motor DEBE entregar un guion único de pruebas del PO por sprint El resultado de las pruebas del PO DEBERÍA registrarse en lote
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: dos subcomandos nuevos de `valmen journey` y una herramienta MCP de solo lectura. `journey tests-guide` (y `guion_pruebas_po` por MCP) arma, para los tickets en `awaiting_user_tests` de un sprint de una feature (`--feature <slug> --sprint <id>`) o de una delegación (`--delegacion <DEL-…>`), un solo guion ordenado por módulo, con cada paso (comando o validación manual) una sola vez y los tickets que cubre. `journey tests-result` registra en lote el resultado que el PO dio para varios tickets, con la frase de cada uno leída de un archivo de entrada.
- Usuario o rol afectado: el PO que prueba lo entregado al final de un sprint; el orquestador que hoy le arma a mano un guion por ticket.
- Comportamiento actual: el contrato de pruebas se lee ticket por ticket (`ver_ticket`, «Te toca» en Mission Control o `journey handoff` por jornada, no por sprint), con los pasos repetidos cuando varios tickets tocan el mismo módulo; el resultado del PO se anota de a un ticket (`POST /api/tickets/:id/pruebas-del-responsable` o `valmen close --po-confirmation`).
- Comportamiento esperado: un guion por sprint o delegación, sin pasos repetidos y con el ticket de cada paso; sin tickets entregados dice «nada que probar» y sale con 0. Un comando recibe el resultado de varios tickets a la vez y registra en cada uno lo mismo que el camino por ticket; el que falló queda con un punto abierto con la frase del PO; un ticket sin resultado declarado no se mueve. Ninguno de los dos cambia el estado de un ticket que no tenga resultado declarado.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta. El único armado de contratos en lote es por jornada: `armarParteDeJornada` (`packages/engine/src/journey-handoff.ts:197`) recorre los tickets de una jornada de `readJourneys` y no conoce sprints ni delegaciones; tampoco deduplica pasos entre tickets: `leerContrato` (`packages/engine/src/journey-handoff.ts:122`) devuelve `probar` y `manuales` por ticket. El registro del resultado del PO es por ticket: `anotarResultadoDelResponsable` (`packages/engine/src/append.ts:904`) anota la línea `- Resultado del PO: pasaron|falló — «frase» (actor, …)` que exige `hasRecordedUserTestOutcome` (`packages/core/src/validate.ts:325`), y solo la llama el endpoint del servidor (`packages/server/src/server.ts:1428-1480`), que después mueve con `transition` a `in_qa`, el único destino legal desde `awaiting_user_tests` (`packages/core/src/transitions.ts:62`). No hay comando CLI ni herramienta que lo haga para varios tickets.
- Hipótesis pendientes: ninguna que bloquee. Decisiones de diseño (se registran con `valmen agent-decision`): (1) el ticket que «falló» se registra como hoy el endpoint por ticket —línea `falló` y paso a `in_qa`— y además recibe un punto `open` (`addPoint`, `packages/engine/src/append.ts:162`) cuyo `actual` es la frase literal del PO, que es «el quinto queda con su punto abierto» del escenario; (2) la frase nunca la produce el motor: llega en un archivo JSON (`--from`), con `actor` por bandera, y el lote se niega en sesión desatendida con `assertSesionAtendida` (`packages/engine/src/plan-approval.ts:244`) y no se expone por MCP, igual que las demás acciones de una persona; (3) «pantalla o módulo» se toma del campo `module` del frontmatter, que todos los tickets tienen.
- Consumidores afectados: el despachador de `journey` en `packages/cli/src/main.ts:2173-2210` (gana dos ramas y su mensaje «journey admite: …» cambia de texto); la tabla de banderas `packages/cli/src/command-table.ts:353-368` (dos subcomandos nuevos); el catálogo MCP `TOOLS` (`packages/mcp/src/tools.ts`, una herramienta `SOLO_LEE` más, `tools.ts:286`); la ayuda `USAGE` de `main.ts:285-310`. No cambian `armarParteDeJornada`, `journey handoff`, `anotarResultadoDelResponsable` ni el endpoint del servidor: se reutilizan tal cual.
- Archivos y flujo investigados: `packages/engine/src/journey-handoff.ts:29-195` (forma del contrato y lector reutilizable, filtro de secretos `scanSecrets` en `:156`); `packages/engine/src/sprint-cierre.ts:50-80` (cómo se leen los tickets de un sprint desde `tickets.yaml` con `previewTicketsYaml` y `decompositionTickets`); `packages/engine/src/delegation.ts:176` y `:228` (`resolveDelegation`, `delegatedTickets`); `packages/server/src/turno.ts:224` (el otro lector de contrato, de la pantalla); `packages/cli/src/journey-handoff.ts` (forma de un subcomando `journey` con `proyectoDeLaOla`); `packages/cli/src/ceremony.ts:261` (`cerrarConQaDelPo`, que también escribe un resultado del PO por ticket); `.valmen/features/corrida-liviana/spec/p2-espera/spec.md:24-50` (R-ESP-002 y R-ESP-003 con sus escenarios).
- Riesgos y compatibilidad: (a) que un agente registre como del PO una frase que el PO no dijo: mitigado con la frase como entrada obligatoria por ticket, sin valor por defecto, la negativa en sesión desatendida y sin herramienta MCP de escritura; (b) pruebas existentes que fijan el catálogo y el mensaje de `journey` cambian a propósito (se declaran en el plan con `ruta:línea`); (c) un lote parcial: cada ticket se registra por separado y el informe dice cuáles quedaron y por qué, sin deshacer los ya registrados (append-only), igual que el endpoint deja la línea anotada si el paso a `in_qa` falla; (d) un contrato con un secreto se omite del guion como ya hace el parte de jornada: `entradaDePruebas` guarda los tipos de hallazgo de `scanSecrets` en `omitidoPorSecreto` (`packages/engine/src/journey-handoff.ts:156-167`), nunca el valor, y `renderJourneyHandoffNotification` imprime el ticket con la línea «contrato omitido: se encontró <tipos>; léelo en el ticket» (`packages/engine/src/notify.ts:828-838`). Compatibilidad hacia atrás: aditivo; clientes MCP reciben una herramienta más en `tools/list`.
- Impactos de sync, migración, Docker o despliegue: ninguno (motor y CLI del harness; sin datos sincronizados, sin migraciones, sin contenedores ni despliegue).

## Plan

- Gate de plan y aprobación: pendiente de la compuerta `plan`; la aprueba la política por defecto del PO (APPROVE con `valmen approve-by-authorization`, REVIEW con `valmen review-agent --record`) y la persona lo ratifica antes de cerrar.
- Pasos ordenados:
  1. Prueba primero: `tests/guion-pruebas-po.test.ts` nuevo, con un registro temporal (feature con `tickets.yaml` de dos sprints, cinco tickets en `awaiting_user_tests`, tres del mismo `module` con el mismo paso manual, una delegación en `.valmen/delegations/`), un caso por criterio C1–C17 nombrado «Cn: …»; se corre y se ve en rojo. (C1–C17)
  2. `packages/engine/src/guion-pruebas.ts` nuevo: `ticketsDelSprint(root, slug, sprintId)` con `previewTicketsYaml` y `decompositionTickets` como `sprintsDeFeature` (`packages/engine/src/sprint-cierre.ts:50`); `armarGuionDePruebas({ paths, ticketIds })` que filtra `awaiting_user_tests`, lee cada contrato con `leerContrato` (`packages/engine/src/journey-handoff.ts:122`), omite el contrato que tenga secreto con `scanSecrets` como `entradaDePruebas` (`journey-handoff.ts:156-167`) y en su lugar el guion imprime una línea con el id del ticket omitido y los tipos de hallazgo (`kind`, nunca el valor), con el mismo texto que el parte de jornada (`notify.ts:835-838`): «<ID>: contrato omitido: se encontró <tipos>; léelo en el ticket»; la prueba de C8 en `tests/guion-pruebas-po.test.ts` pone un token con forma de credencial en `## Pruebas` de un ticket, se ve en rojo antes de este paso y espera esa línea con el id y el tipo, sin el valor en la salida; agrupa por `module` del frontmatter y deduplica cada paso por texto normalizado juntando los ids que lo cubren; `renderGuionDePruebas(guion)` con el texto «No hay nada que probar…» cuando está vacío. Solo lectura: no escribe nada. (C1, C3, C4, C5, C6, C7, C8)
  3. Mismo archivo: `ticketsDeLaDelegacion(paths, delegacionId)` resuelve la delegación con `resolveDelegation` (`packages/engine/src/delegation.ts:176`), que lee la línea `grant` de `.valmen/delegations/<DEL-…>.jsonl` con `readDelegation` (`delegation.ts:161`), y toma sus tickets con `delegatedTickets` (`delegation.ts:228`): los de `scope.tickets` si la delegación es de tickets sueltos, o los de `ordenDelGrafo` (`delegation.ts:290`) sobre el `tickets.yaml` de `scope.feature` si es de una feature. Los ids resultantes van a `armarGuionDePruebas`, que filtra `awaiting_user_tests`; una delegación inexistente sale con el error de `resolveDelegation` (EXIT_SCHEMA). La prueba de C2 en `tests/guion-pruebas-po.test.ts` arma una delegación de tickets sueltos con uno en `awaiting_user_tests` y otro en `in_progress`, se ve en rojo antes de este paso y espera solo el primero en el guion. (C2)
  4. Mismo archivo: `registrarResultadosEnLote({ paths, actor, entradas, env })` que primero valida todo el lote (cada entrada con `id`, `resultado` en pasaron|fallo|omitir y `frase` no vacía; sin valor por defecto) y llama a `assertSesionAtendida` (`packages/engine/src/plan-approval.ts:244`) antes de escribir; después, por ticket, `anotarResultadoDelResponsable` (`packages/engine/src/append.ts:904`) sin cambiarla, en `fallo` además `addPoint` (`append.ts:162`) con la frase como `actual`, y `transition` a `in_qa` como el endpoint (`packages/server/src/server.ts:1466-1470`); devuelve por ticket «registrado» o el motivo, sin deshacer los ya registrados. Exportar desde `packages/engine/src/index.ts`. (C11, C12, C13, C14, C15, C16)
  5. `packages/cli/src/journey-guion.ts` nuevo con `journeyTestsGuideCommand` (`--feature <slug> --sprint <id>` o `--delegacion <DEL-…>`, `--project`) y `journeyTestsResultCommand` (`--actor <PO> --from <archivo.json>`, `--project`), con `proyectoDeLaOla` como `packages/cli/src/journey-handoff.ts`; ramas `tests-guide` y `tests-result` en el despachador `packages/cli/src/main.ts:2173-2210`, su texto en `USAGE` (`main.ts:285-310`) y sus banderas en `packages/cli/src/command-table.ts:353-368`. El mensaje «journey admite: …» de `main.ts:2210` suma `tests-guide, tests-result`. (C1, C2, C6, C11, C20)
  6. `packages/mcp/src/tools.ts`: herramienta `guion_pruebas_po` con `annotations: SOLO_LEE` (`tools.ts:286`), `conRoot` y propiedades `feature`, `sprint`, `delegacion`, despachada a `armarGuionDePruebas` + `renderGuionDePruebas`. No se agrega herramienta MCP para el lote. (C9, C10, C17)
  7. Pruebas existentes que cambian a propósito (el pedido agrega una herramienta MCP de lectura y dos subcomandos de `journey`): `tests/mcp-server.test.ts:241-303` (la lista exacta del catálogo suma `guion_pruebas_po` y el nombre pasa de «cincuenta y seis» a «cincuenta y siete»); `tests/mcp-anotaciones.test.ts:51-76` (`SOLO_LECTURA` suma `guion_pruebas_po`), `tests/mcp-anotaciones.test.ts:113-114` y `:192` (`toHaveLength(56)` pasa a 57) y `:129` (el nombre «veinticuatro» pasa a «veinticinco»); `tests/journey-ola-cli.test.ts:216-218` (el texto exacto de «journey admite: …» suma los dos subcomandos). Ninguna otra prueba existente se edita; si otra se pone en rojo, se detiene y se reporta en el ticket. (C17, C20)
  8. Correr solo `npx vitest run tests/guion-pruebas-po.test.ts tests/jornada-handoff.test.ts tests/turno-ticket.test.ts tests/journey-ola-cli.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts` y `npx tsc -p tsconfig.json --noEmit`; escribir el contrato en `## Pruebas`. (C18, C19, C20)
- Impactos declarados: ninguno de sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en false).
- Consumidores cuyo comportamiento cambia (compatibilidad hacia atrás): el mensaje de subcomando desconocido de `journey` (`packages/cli/src/main.ts:2210`) cambia de texto, solo aditivo; `tools/list` del servidor MCP (`packages/mcp/src/tools.ts`, catálogo `TOOLS`) devuelve una herramienta más; la ayuda `USAGE` (`packages/cli/src/main.ts:285-310`) suma dos entradas. No cambian `journey handoff` (`packages/cli/src/journey-handoff.ts`), `armarParteDeJornada` (`packages/engine/src/journey-handoff.ts:197`), `anotarResultadoDelResponsable` (`packages/engine/src/append.ts:904`) ni el endpoint `POST /api/tickets/:id/pruebas-del-responsable` (`packages/server/src/server.ts:1428-1480`).
- Tamaño previsto: unas 720 líneas (315 de producción: 185 motor, 90 CLI, 40 MCP; 405 de pruebas, de ellas 12 en pruebas existentes), 20 criterios.
- Si excede el tope: no excede el tope (900 de `delivery-budget`).
- Rollback (obligatorio): revertir el commit del ticket; los archivos nuevos (`guion-pruebas.ts`, `journey-guion.ts`, la prueba) se van con él y los existentes vuelven a su texto. Los resultados ya registrados con el lote quedan en los tickets como líneas append-only, igual que los del camino por ticket.

## Criterios de aceptación

- [x] C1: `journey tests-guide --feature <slug> --sprint <id>` incluye solo los tickets de ese sprint que están en awaiting_user_tests.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C1:" -->
- [x] C2: Con `--delegacion <DEL-…>` el guion incluye los tickets del alcance de la delegación que están en awaiting_user_tests.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C2:" -->
- [x] C3: El guion agrupa los pasos bajo el module de cada ticket.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C3:" -->
- [x] C4: Un paso repetido en tres tickets del mismo módulo aparece una sola vez en el guion.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C4:" -->
- [x] C5: Cada paso del guion nombra los identificadores de los tickets que lo cubren.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C5:" -->
- [x] C6: Un sprint sin tickets en awaiting_user_tests responde que no hay nada que probar con código de salida 0.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C6:" -->
- [x] C7: Armar el guion deja los archivos de los tickets idénticos byte a byte.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C7:" -->
- [x] C8: Un contrato de pruebas con un secreto se omite del guion nombrando el tipo de hallazgo.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C8:" -->
- [x] C9: La herramienta MCP `guion_pruebas_po` devuelve el mismo texto que el CLI para el mismo sprint.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C9:" -->
- [x] C10: La herramienta `guion_pruebas_po` se declara de solo lectura.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C10:" -->
- [x] C11: `journey tests-result --actor <PO> --from <archivo>` anota en cada ticket que pasó la línea «Resultado del PO: pasaron» con su frase literal.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C11:" -->
- [x] C12: Cada ticket con resultado declarado en el archivo pasa a in_qa.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C12:" -->
- [x] C13: El ticket declarado con fallo queda con un punto open cuyo actual es la frase del PO.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C13:" -->
- [x] C14: Un ticket en awaiting_user_tests sin entrada en el archivo queda sin cambios.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C14:" -->
- [x] C15: Un archivo con una entrada sin frase sale con error sin escribir en ningún ticket.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C15:" -->
- [x] C16: Con VALMEN_UNATTENDED el registro en lote se niega sin escribir en ningún ticket.
      <!-- test: npx vitest run tests/guion-pruebas-po.test.ts -t "C16:" -->
- [x] C17: El catálogo MCP no expone ninguna herramienta que registre el resultado del PO en lote.
      <!-- test: npx vitest run tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts -->
- [x] C18: Regresión: `journey handoff` arma el parte de la jornada como antes.
      <!-- test: npx vitest run tests/jornada-handoff.test.ts -->
- [x] C19: Regresión: el resultado de las pruebas por ticket desde «Te toca» se anota como antes.
      <!-- test: npx vitest run tests/turno-ticket.test.ts -->
- [x] C20: Regresión: un subcomando desconocido de `journey` sale con EXIT_SCHEMA listando los subcomandos admitidos.
      <!-- test: npx vitest run tests/journey-ola-cli.test.ts -->

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

- Directorio: raíz del worktree del ticket, con `node_modules`.
- `npx vitest run tests/guion-pruebas-po.test.ts`: 16 pruebas pasan (C1–C16: guion, delegación, módulos, deduplicación, secretos, MCP de solo lectura, registro en lote).
- `npx vitest run tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts`: pasan; el catálogo suma `guion_pruebas_po` y no expone herramienta de lote (C17).
- `npx vitest run tests/jornada-handoff.test.ts`: pasan (C18, regresión de `journey handoff`).
- `npx vitest run tests/turno-ticket.test.ts`: pasan (C19, regresión de «Te toca»).
- `npx vitest run tests/journey-ola-cli.test.ts`: pasan (C20, `journey` desconocido lista los subcomandos).
- `npx tsc -p tsconfig.json --noEmit`: sin errores en los archivos del ticket (los errores de otras pruebas ya existían).
- Validación manual: con un sprint con tickets en awaiting_user_tests, `valmen journey tests-guide --feature <slug> --sprint <id>` imprime el guion por módulo; `valmen journey tests-result --actor <tu nombre> --from <archivo.json>` con `[{"id":"…","resultado":"pasaron","frase":"…"}]` pasa cada ticket a in_qa.
- Requisitos de ambiente: Node 24, dependencias instaladas; sin red.
- Pruebas existentes cambiadas a propósito (plan, paso 7): `tests/mcp-server.test.ts`, `tests/mcp-anotaciones.test.ts` (catálogo 57 herramientas, `guion_pruebas_po` de solo lectura) y `tests/journey-ola-cli.test.ts` (texto de «journey admite»).

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/guion-pruebas-po.test.ts y 185 pruebas del ticket en verde; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-13",
    "build_reference": "commit:be6d9cc430d7e4552ae4dbe0be51e5f334bfe492",
    "environment": "checkout principal, Node 24, main en be6d9cc4",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-13",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Si ya hiciste las pruebas y pasaron ratifica y cierra"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-13",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.",
    "reference": "commit:a8c2f5a4c26bdc34888b622c4af24a364a285baa",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-13",
    "kind": "x-e2e",
    "description": ".valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish",
    "reference": "commit:1c791c3a631df5a107967a93e38128c1d7aa7113",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-13",
    "kind": "automated-test",
    "description": "tests/guion-pruebas-po.test.ts y 185 pruebas del ticket en verde; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10",
    "reference": "worktree:sha256:1dc74622996f3586cda7f6905efb04591b160b94689dd2d5a5d3af68e2dea018",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/guion-pruebas.ts",
      "packages/cli/src/journey-guion.ts",
      "packages/mcp/src/tools.ts"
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
    "date": "2026-11-13",
    "technical_summary": "journey tests-guide arma un guion único por sprint o delegación y journey tests-result registra el resultado en lote con la frase del PO; el lote se niega en sesión desatendida.",
    "functional_summary": "El PO prueba una vez por sprint con un solo guion y declara el resultado de varios tickets a la vez.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: cambio del harness, sin despliegue."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a4bea844e920104ff",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a4bea844e920104ff, leído de su transcripción. claude-opus-5-5: entrada 166, escritura de caché 153315, lectura de caché 10925914, salida 34377. El total incluye la caché leída.",
    "input_tokens": 153481,
    "output_tokens": 34377,
    "total_tokens": 11113772,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a4bea844e920104ff",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a7b5bca4b559ce8f6",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a7b5bca4b559ce8f6, leído de su transcripción. claude-sonnet-5-5: entrada 70, escritura de caché 125394, lectura de caché 4565371, salida 27251. El total incluye la caché leída.",
    "input_tokens": 125464,
    "output_tokens": 27251,
    "total_tokens": 4718086,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a7b5bca4b559ce8f6",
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
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:12.727Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:27:57.789Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:27.219Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El diagnóstico declara que no es un defecto sino una capacidad que falta. Lo sostiene con funciones y líneas concretas, y cada archivo citado tiene un comportamiento específico y coherente con el resto del artefacto. No pude abrir el repositorio, así que solo comprobé la coherencia interna y la concreción de lo escrito.\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113-analysis-1\",\"receiptStateHash\":\"sha256:cfc2f16c35bf543cf0e885eb687e790d39be20a18bbbd2295b52a0eab6ecfc33\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:39.254Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué pasa con el ticket que el PO declara fallido en el lote?\",\"eleccion\":\"Se anota la línea falló, se abre un punto con la frase del PO como actual y pasa a in_qa como en el camino por ticket\",\"alternativas\":[\"dejarlo en awaiting_user_tests\",\"solo anotar sin punto\"],\"criterio\":\"awaiting_user_tests solo va a in_qa y el endpoint por ticket mueve también el fallido; el escenario pide su punto abierto\",\"fuente\":\"packages/core/src/transitions.ts:62\",\"reversion\":\"No registrar el punto: quitar la llamada a addPoint del lote\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:39.623Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se impide que un agente escriba la frase del PO en el lote?\",\"eleccion\":\"La frase llega por ticket en un archivo JSON de entrada, sin valor por defecto; el lote se niega en sesión desatendida y no tiene herramienta MCP\",\"alternativas\":[\"herramienta MCP con confirmacion_po\",\"frase única para todo el lote\"],\"criterio\":\"Es la misma barrera que las demás acciones de una persona (sesión atendida, sin MCP)\",\"fuente\":\"packages/engine/src/plan-approval.ts:244\",\"reversion\":\"Quitar el subcomando tests-result; el camino por ticket sigue igual\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:39.984Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué es la pantalla o módulo por la que se ordena el guion?\",\"eleccion\":\"El campo module del frontmatter del ticket\",\"alternativas\":[\"rutas tocadas de los puntos\",\"título del ticket\"],\"criterio\":\"Todo ticket lo tiene y es el que el registro ya usa para agrupar\",\"fuente\":\"tickets/2026/FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113/ticket.md:6\",\"reversion\":\"Cambiar la clave de agrupación en el armado del guion\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T03:31:57.387Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T03:34:56.017Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"El plan respalda la mayoría de los criterios en duda, pero no dice cómo se obtienen los tickets de una delegación (C2). Por eso no cubre todos los criterios y se rechaza.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T03:38:36.393Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113-plan-2\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"El plan sigue al diagnóstico, pero C8 pide que el guion nombre el tipo de hallazgo y el artefacto no lo respalda. Con una proposición sin respaldo, la decisión es reject.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T03:42:56.040Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan cubre cada proposición en duda con pasos concretos y una prueba nombrada. Los pasos 2, 4, 6, 7 y 8 respaldan el comportamiento, las pruebas de regresión y los cambios a propósito en pruebas existentes. El plan es coherente con el diagnóstico.\",\"planHash\":\"sha256:3bb5efcb15a38bfc7c97d839e9e05724121eac5c3451cbee374fedfe47e2a27c\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113-plan-3\",\"receiptStateHash\":\"sha256:cfb47a91d9680634a7ce854f357ba687f99b6c5561c50b6e1c7631166d9cc83e\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T03:43:10.161Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:3bb5efcb15a38bfc7c97d839e9e05724121eac5c3451cbee374fedfe47e2a27c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T03:43:10.161Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T03:43:28.700Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T03:47:27.982Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T03:47:56.871Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":738,\"borradas\":30,\"total\":768,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/journey-guion.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/guion-pruebas.ts\",\"packages/engine/src/index.ts\",\"packages/mcp/src/tools.ts\",\"tests/guion-pruebas-po.test.ts\",\"tests/journey-ola-cli.test.ts\",\"tests/mcp-anotaciones.test.ts\",\"tests/mcp-server.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-13",
    "at": "2026-11-14T04:02:07.936Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:58.169Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:18.347Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"D-001\",\"D-002\",\"D-003\",\"EVENT-010\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:18.836Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:19.052Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:19.244Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:19.468Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:19.759Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:19.939Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:20.124Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:20.308Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:20.491Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
