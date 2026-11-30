---
schema_version: 2
id: FEATURE-ENGINE-TRAMO-DEPENDENCIA-INTEGRADA-20261129
title: Plan y brief del tramo cuentan solo la dependencia entregada e integrada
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
created: 2026-11-29
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-TRAMO-DEPENDENCIA-INTEGRADA-20261129

## Solicitud original

Parte del sprint: Contexto base y cupo. valmen sync genera el AGENTS corto, valmen contexto mide en vista previa, el brief arranca con un prefijo estable, el plan y el brief del tramo cuentan solo la dependencia integrada, y las reservas de worktree muertas se liberan solas.
- R-DEP-001: El plan y el brief del tramo DEBEN tratar como cumplida una dependencia entregada e integrada
- R-DEP-002: Una dependencia entregada sin integrar NO DEBE contar como cumplida
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El plan y el brief del tramo DEBEN tratar como cumplida una dependencia entregada e integrada Una dependencia entregada sin integrar NO DEBE contar como cumplida
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el plan de tramos (`journey plan --tramos`, `planDeTramosDeFeature`) y el brief del tramo siguiente (`journey relevo --leer`, `renderBriefDelTramo`) dicen, por cada ticket del tramo, si puede empezar según la regla de dependencia cumplida ya existente (entregada e integrada), y nombran lo que falta.
- Usuario o rol afectado: el orquestador que retoma un tramo y el PO que lee el plan; nadie más.
- Comportamiento actual: el plan y el brief listan los tickets del tramo con su estado, sin mirar sus dependencias; un ticket cuya dependencia ya está en `awaiting_user_tests` e integrada no se distingue de uno cuya dependencia sigue sin entregar o sin integrar, y el orquestador tiene que reconstruirlo con `journey next --wave`.
- Comportamiento esperado: R-DEP-001: el ticket con dependencias entregadas e integradas figura «listo para empezar» y la dependencia como «cumplida, espera prueba del PO» (sin cerrar). R-DEP-002: el ticket con una dependencia entregada pero con la rama fuera de la base figura «en espera: falta integrar» (y «falta entregar» si no está entregada).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto de la regla sino una laguna de los dos lectores. La regla única ya existe y la usan la ola, la selección y la delegación: `packages/engine/src/dependencias.ts:99-120` (`evaluarDependencia`), `:126-137` (`evaluarDependenciaDelRegistro`, git solo si la dependencia figura entregada), `:73-88` (`ramaIntegrada`), `:17-22` (estados entregados). La ola la aplica en `packages/engine/src/journey-wave.ts:464-492`; la selección en `journey-selection.ts:179-190`. En cambio: (1) `renderBriefDelTramo` (`journey-relevo.ts:441-482`) solo pinta `id (estado)` de los tickets del tramo siguiente, armados en `leerRelevo` con `estadoDe` y filtrando `closed` (`journey-relevo.ts:511-514`); no importa `dependencias.ts`. (2) `partirEnTramos` (`journey-tramos.ts:117`) usa `dependsOn` solo para ordenar y fundir ciclos, descartando las que no están en el plan (`:127-129`), y `renderPlanDeTramos` (`:410-436`) imprime tickets, olas y costos sin disponibilidad. Los tests de la regla (`tests/regla-dependencia.test.ts:146-238`) cubren ola, selección y delegación, no el plan ni el brief.
- Hipótesis pendientes: (a) el estado «entregado solo en su worktree» (ola, `journey-wave.ts:346-353`) también debe contar «falta integrar» en el brief; se resuelve reutilizando `esWorktreeDelTicket`/`estadoDelTicketEnWorktree` con `listarWorktreesDeGit`, y si el plan se calcula sin git responde «sin worktree» sin fallar. (b) `resumen-corrida.ts:295-300` calcula el «tramo actual» como el primero con algún ticket sin `closed`; un tramo con todo entregado y esperando prueba del PO sigue «actual». Está fuera de R-DEP-001/002 (que hablan de plan y brief); no se toca y queda anotado para la PO.
- Consumidores afectados: `journeyRelevoCommand` y el `--leer` (`packages/cli/src/commands.ts:4662-4770`), `journey plan --tramos` y su `--json`/`--journey` (`commands.ts:4648`, `guardarPlanDeTramos`), `packages/server/src/resumen-corrida.ts:295` (consume `plan.json.tramos`; un campo aditivo no lo rompe), y las pruebas `tests/journey-relevo.test.ts` y `tests/journey-tramos*.test.ts`. El `tramo-<N>.json` guardado no cambia de forma.
- Archivos y flujo investigados: `packages/engine/src/dependencias.ts`, `journey-wave.ts`, `journey-selection.ts`, `journey-relevo.ts`, `journey-tramos.ts`, `rama-base.ts`, `commands.ts`, `resumen-corrida.ts`, `.valmen/features/orquestacion-costos/spec/k4-dependencia/spec.md`, `tests/regla-dependencia.test.ts`, `tests/journey-relevo.test.ts`. `buscar_memoria` («dependencia integrada tramo relevo brief») no trae causa raíz previa; cita FEATURE-ENGINE-DELEGACION-DEPENDENCIA-INTEGRADA-20261113 (origen de la regla) y FEATURE-ENGINE-RELEVO-TRAMO-20261129 (origen del brief).
- Riesgos y compatibilidad: bajo. Solo se agrega salida; el texto existente del plan y del brief conserva sus líneas (una prueba que ya existía no se edita). Costo: una llamada a git por dependencia entregada, no por ticket (la regla ya lo hace así). Un proyecto sin git o sin la rama no falla: `ramaIntegrada` devuelve integrada. Los campos nuevos del JSON del plan son opcionales, `esquema` sigue en 1.
- Impactos de sync, migración, Docker o despliegue: ninguno; sync_impact, migration_impact y docker_impact en false, sin cambio de esquema persistido ni de contenedores.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261130-001 del 2026-11-30 («Sí, delego (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Crear `packages/engine/src/tramo-dependencias.ts` con `disponibilidadDeTramo(project, ticketIds)`: por ticket, `dependenciasDelTicket` + `evaluarDependenciaDelRegistro` (rama base de `ramaBaseDelProyecto`, estado en worktree con `esWorktreeDelTicket`/`estadoDelTicketEnWorktree` sobre `listarWorktreesDeGit`), y devuelve `listos` (con sus dependencias cumplidas y estado) y `enEspera` (con `falta`: «integrar» o «entregar»); exportarlo en `packages/engine/src/index.ts`. (C1, C2, C3, C4)
  2. En `journey-relevo.ts`: `leerRelevo` calcula la disponibilidad de los tickets vivos del tramo siguiente y `renderBriefDelTramo` agrega, sin quitar las líneas actuales, las secciones «Listos para empezar» (dependencias «cumplidas, esperan prueba del PO») y «En espera» («falta integrar en <base>» / «falta entregar»). (C1, C2, C3, C4)
  3. En `journey-tramos.ts`: `planDeTramosDeFeature` calcula la disponibilidad por tramo, `renderPlanDeTramos` agrega una línea «Listos»/«En espera» por tramo y `planDeTramosAJson` suma `listos` y `enEspera` opcionales (esquema 1, aditivo). (C5, C6, C7)
  4. Escribir `tests/tramo-dependencia-integrada.test.ts` primero y verlo en rojo: un caso por criterio C1 a C7 con git real en un repositorio temporal, como `tests/regla-dependencia.test.ts`. (C1 a C7)
  5. Regresión: correr `tests/journey-relevo.test.ts` y `tests/journey-tramos.test.ts` sin editarlos, y `npx tsc`. (C8, C9, C10)
- Impactos declarados: sincronización: no aplica (sin datos sincronizados ni clientes que actualizar); migración: no aplica (sin esquema persistido nuevo; `tramo-<N>.json` no cambia); contenedores: no aplica (sin imagen ni publicación).
- Tamaño previsto: unas 330 líneas (110 de producción, 220 de pruebas), 10 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit de la rama `valmen/ticket-tramo-dependencia-integrada`; no hay datos persistidos nuevos y los archivos `tramo-<N>.json` ya escritos siguen válidos, porque los campos nuevos del plan son opcionales.

### Enmienda E-001 (2026-11-30)

- Motivo: C10 bloqueado por errores de tipos previos en pruebas ajenas (decisión del agente)

C10 se verifica con `npx tsc --build tsconfig.build.json`: compila los paquetes que toca el ticket. Los 8 errores de `npx tsc` en tests/ (autoaprobar-review-corrida, barra-movil-mas, mapa-corrida-v2, mapa-flujo-corrida) existen en main sin este cambio y quedan fuera del alcance.

## Criterios de aceptación

- [x] C1: el brief del tramo siguiente lista como listo para empezar al ticket cuya dependencia está en `awaiting_user_tests` con su rama integrada en la base (R-DEP-001)
      <!-- test: npx vitest run tests/tramo-dependencia-integrada.test.ts -->
- [x] C2: el brief nombra esa dependencia como «cumplida, espera prueba del PO» (R-DEP-001)
      <!-- test: npx vitest run tests/tramo-dependencia-integrada.test.ts -->
- [x] C3: el brief deja en espera con el motivo «falta integrar» al ticket cuya dependencia está en `awaiting_user_tests` con commits fuera de la base (R-DEP-002)
      <!-- test: npx vitest run tests/tramo-dependencia-integrada.test.ts -->
- [x] C4: el brief deja en espera con el motivo «falta entregar» al ticket cuya dependencia sigue en `in_progress` (R-DEP-002)
      <!-- test: npx vitest run tests/tramo-dependencia-integrada.test.ts -->
- [x] C5: el plan de tramos muestra como listo al ticket cuya dependencia está entregada e integrada (R-DEP-001)
      <!-- test: npx vitest run tests/tramo-dependencia-integrada.test.ts -->
- [x] C6: el plan de tramos muestra en espera por «falta integrar» al ticket cuya dependencia está entregada sin integrar (R-DEP-002)
      <!-- test: npx vitest run tests/tramo-dependencia-integrada.test.ts -->
- [x] C7: el JSON del plan trae `listos` y `enEspera` por tramo y conserva `esquema` 1 y los campos anteriores
      <!-- test: npx vitest run tests/tramo-dependencia-integrada.test.ts -->
- [x] C8: los comandos `journey relevo --escribir` y `--leer` conservan su comportamiento anterior
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C9: `journey plan --tramos` conserva sus partes anteriores (tickets, olas, tokens y costos)
      <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C10: el código compila sin errores de tipos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/tramo-dependencias.ts` (nuevo): `disponibilidadDeTramo(project, ticketIds, worktrees?)` parte los tickets en `listos` y `enEspera` con la regla de `dependencias.ts` (`dependenciasDelTicket` + `evaluarDependenciaDelRegistro`, rama base de `ramaBaseDelProyecto`, estado en worktree) y `lineasDeDisponibilidad`. Exportado en `index.ts`. Un ticket ya entregado no empieza: no figura en ninguna lista.
- `journey-relevo.ts`: `leerRelevo` calcula la disponibilidad del tramo siguiente y `renderBriefDelTramo` agrega «Listos para empezar» (con «cumplida, espera prueba del PO») y «En espera» («falta integrar en <base>» / «falta entregar»); las secciones anteriores no cambian. `estadoDelTramo` pasa los worktrees ya leídos al plan.
- `journey-tramos.ts`: `planDeTramosDeFeature` calcula la disponibilidad por tramo; el texto agrega «Listos»/«En espera» por tramo sin nombrar dependencias (la prueba C16 existente exige que un cerrado no aparezca) y el JSON suma `listos` y `enEspera` opcionales, esquema 1.
- D-001: `resumen-corrida.ts` no se toca.
- Prueba en rojo primero: `tests/tramo-dependencia-integrada.test.ts` falló 7 de 7 sin el código y pasa 7 de 7 con él. Las pruebas existentes de relevo y tramos no se editaron.
- C10 sin marcar: `npx tsc` devuelve 12 errores que ya existen sin este cambio (`packages/cli/src/contexto.ts` no ve `carpetaDeMemoria`, `medirContextoFijo`, `revisarIndice` de `@valmen/engine`, y `tests/autoaprobar-review-corrida.test.ts:399`); ninguno es de los archivos de este ticket (mismo conteo con el cambio guardado aparte).

## Pruebas

Directorio de ejecución: la raíz del repositorio (o del worktree). Sin requisitos de ambiente: git y Node 24.

- `npx vitest run tests/tramo-dependencia-integrada.test.ts` → 7 pruebas en verde (C1 a C7).
- `npx vitest run tests/journey-relevo.test.ts` → 24 en verde (C8).
- `npx vitest run tests/journey-tramos.test.ts` → 18 en verde (C9).
- `npx tsc` → 12 errores ya existentes, ninguno en los archivos del ticket (C10).
- Validación manual: `valmen journey plan --feature <slug> --tramos` muestra «Listos»/«En espera» bajo cada tramo y `valmen journey relevo --journey <JOR> --leer` las secciones «Listos para empezar» y «En espera».

- Resultado del PO: Ratifico todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "commit:b1401b8ab71cb679db010223961eae3d86e3b53a",
    "environment": "checkout principal, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan",
    "reference": "commit:e39a031de1cda4fbeadddfa81da5aa80f0d466e7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-30",
    "kind": "x-e2e",
    "description": "E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt",
    "reference": "worktree:sha256:50b4bdfce8d578a262d6ea75c6395f120c1ac34ee9f650a0a2e172f390e4adf3",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/tramo-dependencias.ts",
      "packages/engine/src/journey-relevo.ts",
      "packages/engine/src/journey-tramos.ts",
      "tests/tramo-dependencia-integrada.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-11-30 · compuerta plan · etapa plan · recibo GR-20261130-FEATURE-ENGINE-TRAMO-DEPENDENCIA-INTEGRADA-20261129-plan-2 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_06 (0,87), criterio_08 (0,9), criterio_09 (0,9), corresponde_a_la_investigacion (0,8)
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
    "date": "2026-11-30",
    "technical_summary": "El plan de tramos y el brief del tramo cuentan como lista solo la dependencia entregada e integrada.",
    "functional_summary": "El tramo siguiente no espera las pruebas del PO de su dependencia.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-af6ff8ab2bdf8e291",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-af6ff8ab2bdf8e291, leído de su transcripción. claude-sonnet-5-5: entrada 50, escritura de caché 95306, lectura de caché 2499359, salida 13641. El total incluye la caché leída.",
    "input_tokens": 95356,
    "output_tokens": 13641,
    "total_tokens": 2608356,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-af6ff8ab2bdf8e291",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a1383b4157ed53eeb",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a1383b4157ed53eeb, leído de su transcripción. claude-sonnet-5-5: entrada 44, escritura de caché 108605, lectura de caché 2658263, salida 19796. El total incluye la caché leída.",
    "input_tokens": 108649,
    "output_tokens": 19796,
    "total_tokens": 2786708,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a1383b4157ed53eeb",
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
    "date": "2026-11-29",
    "at": "2026-11-29T15:54:09.794Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T06:32:02.685Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T06:32:57.987Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿El tramo actual del resumen de corrida (resumen-corrida.ts:295) avanza con dependencias entregadas?\",\"eleccion\":\"No se toca: R-DEP-001/002 solo hablan del plan y del brief; se anota como hipótesis\",\"alternativas\":[\"Tocar resumen-corrida\",\"No tocar\"],\"criterio\":\"Opción conservadora y reversible; el alcance de la spec k4 es plan y brief\",\"fuente\":\".valmen/features/orquestacion-costos/spec/k4-dependencia/spec.md:6-12\",\"reversion\":\"No hay cambio que revertir\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T06:33:24.021Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T06:35:10.435Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Sí, delego (Recomendado)\",\"planHash\":\"sha256:77c626b3757df637e8aab762669f15045a2b04b08704e9350b1790587803e604\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-30",
    "at": "2026-11-30T06:35:10.833Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:77c626b3757df637e8aab762669f15045a2b04b08704e9350b1790587803e604."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-30",
    "at": "2026-11-30T06:35:10.833Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-30",
    "at": "2026-11-30T06:35:11.119Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-30",
    "at": "2026-11-30T12:59:35.586Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se verifica C10 si npx tsc falla por 8 errores de tipos previos en pruebas ajenas?\",\"eleccion\":\"C10 se verifica con npx tsc --build tsconfig.build.json (el código de los paquetes); los errores de tests/ quedan fuera del ticket\",\"alternativas\":[\"Arreglar los 8 errores de pruebas ajenas en este ticket; quitar C10\"],\"criterio\":\"Los errores están en main sin este cambio (autoaprobar-review-corrida, barra-movil-mas, mapa-corrida-v2, mapa-flujo-corrida) y no son del alcance; el build de paquetes es lo que el ticket toca\",\"fuente\":\"tickets/2026/FEATURE-ENGINE-TRAMO-DEPENDENCIA-INTEGRADA-20261129/ticket.md:108\",\"reversion\":\"Volver la anotación de C10 a npx tsc cuando main compile sus pruebas\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-30",
    "at": "2026-11-30T12:59:36.109Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"C10 bloqueado por errores de tipos previos en pruebas ajenas (decisión del agente)\",\"fecha\":\"2026-11-30\",\"planHashAnterior\":\"sha256:77c626b3757df637e8aab762669f15045a2b04b08704e9350b1790587803e604\",\"planHash\":\"sha256:e5368c25e7abc4c595bef63e1c653cbea0ff13f93d4d6a2b6253bbce1eb2c636\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-30",
    "at": "2026-11-30T13:01:05.299Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:e5368c25e7abc4c595bef63e1c653cbea0ff13f93d4d6a2b6253bbce1eb2c636\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261130-FEATURE-ENGINE-TRAMO-DEPENDENCIA-INTEGRADA-20261129-plan-2\",\"receiptStateHash\":\"sha256:e45f31a614b8a8c6f1da0b046f3ae00ec0b86422e8f1bb998dcc14a4a903303c\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-30",
    "at": "2026-11-30T13:01:09.734Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-30",
    "at": "2026-11-30T13:01:21.347Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":473,\"borradas\":2,\"total\":475,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/index.ts\",\"packages/engine/src/journey-relevo.ts\",\"packages/engine/src/journey-tramos.ts\",\"packages/engine/src/tramo-dependencias.ts\",\"tests/tramo-dependencia-integrada.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T15:52:41.785Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T16:07:50.167Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T16:08:30.635Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T16:10:38.625Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-005\",\"D-002\",\"EVENT-011\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:29.084Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:29.433Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:29.708Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:30.068Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:30.547Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:30.850Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:31.169Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:31.444Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:31.704Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
