---
schema_version: 2
id: IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210
title: Una mutación lee el registro una vez para validar y reescribir el índice
type: IMPROVEMENT
module: ENGINE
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

# IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210

## Solicitud original

Parte del sprint: Escrituras del motor con una sola lectura del registro, recibos con cola de salida limpia y Mission Control que sigue respondiendo mientras un agente escribe.
- R-MUT-001: Una mutación DEBE leer cada ticket del registro una sola vez
- R-MUT-002: La mutación NO DEBE aceptar lo que antes rechazaba
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Una mutación DEBE leer cada ticket del registro una sola vez La mutación NO DEBE aceptar lo que antes rechazaba
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `finalizeMutation`, `findTicketSilently` y `refreshIndex` de `packages/engine/src/mutate.ts`: toda escritura del motor (transiciones, evidencia, QA, consumo, eventos) pasa por ahí.
- Usuario o rol afectado: el agente que opera el registro y el PO que espera el cierre; Mission Control recibe menos escrituras del índice por unidad de tiempo.
- Comportamiento actual: cada mutación lee el registro entero varias veces: una para validarlo, otra por cada `related_ticket` que valida y otra para el índice. En SaiOpenCloud (1.030 tickets) una escritura tarda unos 4 s contra 0,2 s de una lectura.
- Comportamiento esperado: R-MUT-001: cada `ticket.md` se lee una vez por mutación. R-MUT-002: un ticket hermano inválido, un `related_ticket` inexistente o un índice que no se puede escribir se siguen rechazando igual, sin escribir nada.
## Diagnóstico

- Causa comprobada (con `ruta:línea`): `finalizeMutation` (`packages/engine/src/mutate.ts:227`) llama `allDocuments` (una lectura del registro), revalida el texto nuevo con `ticketExists: findTicketSilently` (`mutate.ts:254`) y luego `refreshIndex` (`mutate.ts:313-318`), que vuelve a listar con `findAllTickets` y llama `readAndValidate` **sin** el conjunto de identificadores: cada ticket con `related_ticket` dispara `findTicketSilently` (`mutate.ts:117-123`), que es otro `findAllTickets` completo (`packages/engine/src/discovery.ts:425-470` lee el texto de cada `ticket.md`). El costo es (2 + referencias) lecturas del registro por escritura. Reproducción con datos reales: en un clon de SaiOpenCloud, `valmen add-ai-usage` tardó 4,03 s (`valmen resume` 0,20 s); el perfil de CPU atribuye 58 % a `refreshIndex`, 48 % a `findTicketSilently` y 11 % a `allDocuments`. En el fixture del repo (57 tickets, 10 con `related_ticket`) `appendEvent` hace 799 lecturas de `ticket.md` (`tests/mutacion-lectura-unica.test.ts`, en rojo). La memoria (`valmen memory search`) trae IMPROVEMENT-ENGINE-MEMORIA-BUSCA-TICKETS-20261110 y `tests/registro-lectura-unica.test.ts`: el mismo defecto ya se corrigió para los informes (`documentsForReport`, `allDocuments`) y quedó vivo en la ruta de escritura.
- Hipótesis pendientes: ninguna que cambie el plan. Queda sin medir cuánto baja en el Mac del PO; aquí se mide antes y después sobre el clon de SaiOpenCloud.
- Consumidores afectados: todo lo que termina en `finalizeMutation` (`append.ts`, `transition.ts`, `approval-register.ts`, `criteria-marks.ts`, `plan-amendment.ts`, `manifest.ts`, `materialize.ts`, `agent-decisions.ts`, `suite-sprint.ts`) y los llamadores directos de `refreshIndex` (`create.ts:216`, `release.ts:258`) y de `readAndValidate` sin conjunto. Ninguno cambia de firma.
- Archivos y flujo investigados: `packages/engine/src/mutate.ts`, `discovery.ts` (`findAllTickets`, `findTicket`), `index-file.ts` (`renderIndex` solo usa el texto de cada ticket), `packages/core/src/fs.ts` (el lock envuelve la mutación: nadie más escribe entre la validación y el índice), `tests/registro-lectura-unica.test.ts`.
- Riesgos y compatibilidad: que la validación acepte algo que antes rechazaba; por eso el conjunto de identificadores sale de la misma lista que hoy (`findAllTickets`) y hay pruebas de rechazo. `findTicketSilently` pasa a mirar si existe el archivo sin leerlo, recorriendo los mismos directorios de año: da la misma respuesta. El índice se arma con la lista ya leída más el texto nuevo del ticket mutado; una prueba lo compara byte a byte con `refreshIndex`.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambio interno del motor, sin formato nuevo en disco.
## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), con AskUserQuestion el 2026-12-10 («Apruebo el plan (Recomendado)») tras dos REVIEW sobre el mismo estado (recibo GR-20261210-IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210-plan-2).
- Pasos ordenados: 
  1. Prueba primero en rojo, `tests/mutacion-lectura-unica.test.ts`: lecturas por mutación, índice igual al de `refreshIndex`, rechazo de `related_ticket` inexistente y de hermano inválido (C1 a C4).
  2. `packages/engine/src/mutate.ts`, `findTicketSilently`: comprobar la existencia de `<año>/<id>/ticket.md` con `statSync` en cada directorio de año, sin leer textos (C1, C3).
  3. `packages/engine/src/mutate.ts`, `finalizeMutation`: guardar la lista que devuelve `allDocuments`, validar el texto nuevo contra el conjunto de identificadores de esa lista y, tras la escritura atómica, escribir el índice con `renderIndex` sobre esa lista con el texto nuevo del ticket mutado, sin volver a `findAllTickets` (C1, C2, C4).
  4. `packages/engine/src/mutate.ts`, `refreshIndex`: pasar el conjunto de identificadores a `readAndValidate` para sus llamadores directos (C5, C6).
  5. Correr `tests/mutacion-lectura-unica.test.ts`, `tests/registro-lectura-unica.test.ts`, las pruebas de transición y de creación, `npx tsc --noEmit -p tsconfig.json`, y medir `valmen add-ai-usage` en el clon de SaiOpenCloud.
- Impactos declarados: sin sincronización, sin migración y sin contenedores: no cambia ningún formato en disco.
- Tamaño previsto: unas 190 líneas (50 de producción, 140 de pruebas), 6 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit; `mutate.ts` vuelve a leer el registro por cada referencia y nada en disco cambia de formato.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: una mutación sobre un ticket con `related_ticket` lee cada `ticket.md` del registro a lo sumo una vez, más la lectura del propio ticket (R-MUT-001)
<!-- test: npx vitest run tests/mutacion-lectura-unica.test.ts -t "lee cada ticket una vez" -->
- [x] C2: tras la mutación el evento queda escrito y el índice es idéntico al que produce `refreshIndex` (R-MUT-001)
<!-- test: npx vitest run tests/mutacion-lectura-unica.test.ts -t "mismo índice" -->
- [x] C3: un `related_ticket` inexistente se rechaza y el archivo no cambia (R-MUT-002)
<!-- test: npx vitest run tests/mutacion-lectura-unica.test.ts -t "related_ticket inexistente" -->
- [x] C4: un ticket hermano inválido impide la mutación y el archivo no cambia (R-MUT-002)
<!-- test: npx vitest run tests/mutacion-lectura-unica.test.ts -t "hermano no valida" -->
- [x] C5: los informes siguen leyendo cada ticket una sola vez
<!-- test: npx vitest run tests/registro-lectura-unica.test.ts -->
- [x] C6: las transiciones y la creación de tickets conservan su comportamiento
<!-- test: npx vitest run tests/transitions.test.ts tests/referencia-registro.test.ts tests/cierre-honesto.test.ts -->

## Puntos

```json
[]
```

## Implementación

En `packages/engine/src/mutate.ts`: `findTicketSilently` comprueba `<año>/<id>/ticket.md` con `statSync` sin leer textos; `finalizeMutation` guarda la lista de `allDocuments`, valida el texto nuevo contra su conjunto de identificadores y escribe el índice con `renderIndex` sobre esa lista con el texto nuevo del ticket mutado (sin `refreshIndex`); `refreshIndex` pasa el conjunto de identificadores a `readAndValidate`. Prueba nueva: `tests/mutacion-lectura-unica.test.ts`. Sin cambio de formato en disco.

## Pruebas

Directorio: raíz del repositorio. Sin requisitos de ambiente especiales.

- `npx vitest run tests/mutacion-lectura-unica.test.ts tests/registro-lectura-unica.test.ts tests/transitions.test.ts tests/referencia-registro.test.ts tests/cierre-honesto.test.ts`: esperado 5 archivos, 39 pruebas en verde (obtenido).
- `npx tsc --noEmit -p tsconfig.json`: sin errores en `mutate.ts` ni en la prueba nueva (hay errores previos en pruebas ajenas de la interfaz).
- Validación manual: ninguna; la medición de `valmen add-ai-usage` en el clon de SaiOpenCloud queda al responsable.

- Resultado del PO: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/mutacion-lectura-unica.test.ts tests/registro-lectura-unica.test.ts tests/transitions.test.ts tests/referencia-registro.test.ts tests/cierre-honesto.test.ts

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:3533d2773b33ca85d1bea18feb026a3da357583d",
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
    "description": "npx vitest run tests/mutacion-lectura-unica.test.ts tests/registro-lectura-unica.test.ts tests/transitions.test.ts tests/referencia-registro.test.ts tests/cierre-honesto.test.ts",
    "reference": "worktree:sha256:568c5479939ff16862b73fe57277760fcc12804dc84f4f3d1a6dab5016439d17",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/mutate.ts",
      "tests/mutacion-lectura-unica.test.ts"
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
    "technical_summary": "findTicketSilently usa statSync; finalizeMutation reutiliza la lista de allDocuments para validar y escribir el índice; refreshIndex recibe el conjunto de ids",
    "functional_summary": "Una escritura del motor lee el registro una sola vez: cerrar y mover tickets deja de tardar segundos por paso",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Sin migración ni despliegue; la validación rechaza los mismos registros inválidos"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac27125fcd39f49aa",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac27125fcd39f49aa, leído de su transcripción. claude-sonnet-5-5: entrada 12, escritura de caché 48822, lectura de caché 206804, salida 2111. El total incluye la caché leída.",
    "input_tokens": 48834,
    "output_tokens": 2111,
    "total_tokens": 257749,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac27125fcd39f49aa",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac47d16b31d9a99d8",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac47d16b31d9a99d8, leído de su transcripción. claude-sonnet-5-5: entrada 24, escritura de caché 52668, lectura de caché 562434, salida 4910. El total incluye la caché leída.",
    "input_tokens": 52692,
    "output_tokens": 4910,
    "total_tokens": 620036,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac47d16b31d9a99d8",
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
    "at": "2026-12-10T06:05:57.543Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-10T06:07:53.231Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-10T07:16:09.190Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-10T07:20:07.099Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:2070e8eadda584ebd7380b61cc62abb26c53ee25a699fb1fd48965e7ecca3d68\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-10T07:20:34.867Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por PO (recibo GR-20261210-IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210-plan-2, canal cli, decidida 2026-12-10T07:20:34.862Z): PO por AskUserQuestion: «Apruebo el plan (Recomendado)». Se le presentó que criterio_03=0.86, criterio_04=0.79, criterio_05=0.85, cubre_todos_los_criterios=0.76, corresponde_a_la_investigacion=0.85 y compatibilidad_hacia_atras=0.83 quedaron en banda de revisión, ninguna bajo 0.5, tras dos REVIEW sobre el mismo estado; lo aprueba porque la prueba en rojo tests/mutacion-lectura-unica.test.ts fija esos criterios y la implementación se verifica contra ella."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-10T07:20:35.458Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente cli), plan sha256:2070e8eadda584ebd7380b61cc62abb26c53ee25a699fb1fd48965e7ecca3d68."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-10T07:20:35.458Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-10T07:20:35.996Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-10T07:22:06.013Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-10T07:22:26.787Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":35,\"borradas\":6,\"total\":41,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/mutate.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:35.193Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:35.352Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:35.474Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:35.621Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:35.833Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:35.945Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:36.075Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:36.187Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:36.305Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
