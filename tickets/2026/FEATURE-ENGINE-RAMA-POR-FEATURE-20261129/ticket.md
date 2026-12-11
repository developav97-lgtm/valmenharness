---
schema_version: 2
id: FEATURE-ENGINE-RAMA-POR-FEATURE-20261129
title: Rama feature/persona/feature como base de los worktrees de sus tickets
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
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-RAMA-POR-FEATURE-20261129

## Solicitud original

Parte del sprint: Rama de integración por feature. Cada feature tiene su rama feature/persona/feature, que pasa a ser su base-branch, y los worktrees de sus tickets nacen de ella y se integran a ella.
- R-RAMA-001: Cada feature DEBE poder tener su rama de integración `feature/<persona>/<feature>`, y los worktrees de sus tickets DEBEN nacer de ella e integrarse a ella
Depende de: FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Cada feature DEBE poder tener su rama de integración `feature/<persona>/<feature>`, y los worktrees de sus tickets DEBEN nacer de ella e integrarse a ella
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la rama de integración de una feature. La feature puede declarar `branch: feature/<persona>/<feature>` en su `feature.md`; los worktrees de sus tickets nacen de esa rama, se integran a ella y se quitan comprobando contra ella. Una feature sin rama conserva el comportamiento actual (rama base de `execution.base-branch`, `main` por omisión). Incluye `valmen feature branch <slug>`, que crea la rama desde la base del proyecto y la anota en la feature. Quedan fuera `valmen feature pr` (R-RAMA-002) y los IDs (m3).
- Usuario o rol afectado: quien trabaja una feature con varias personas en el monorepo y el orquestador de la corrida.
- Comportamiento actual: toda operación de worktree usa una única rama base del proyecto, `ramaBaseDelProyecto(root)` (`packages/engine/src/rama-base.ts:16`), sin mirar a qué feature pertenece el ticket.
- Comportamiento esperado: para un ticket de una feature con rama, crear (`worktree.ts:197`), quitar (`worktree.ts:477`) e integrar (`worktree-integrar.ts:91`) usan la rama de la feature; el checkout principal debe estar en ella, como hoy debe estar en la base.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no existe el concepto «rama de la feature». (1) `rama-base.ts:16-24` resuelve la base solo del `config.yaml` del proyecto y no recibe ticket. (2) `worktree.ts:197` (`crearWorktree`), `worktree.ts:477` (`quitarWorktree`) y `worktree-integrar.ts:91` (`integrarWorktree`) la llaman con `root` únicamente, y de ella derivan `git cat-file -e <base>:<ticket>` (`worktree.ts:199`), `git worktree add -b <rama> <carpeta> <base>` (`worktree.ts:~296`), la comprobación de que el checkout principal está en la base (`worktree.ts:~482`, `worktree-integrar.ts:~106`) y `merge-base --is-ancestor` contra ella. (3) El frontmatter de la feature solo admite `owner` como opcional (`core/src/feature.ts:85`); `parseFeatureFrontmatter` rechaza cualquier otra clave (`feature.ts:~120`), así que no hay dónde anotar la rama. (4) El vínculo ticket→feature ya existe en el motor: `procedenciaDeTicket` (`engine/src/provenance.ts:55`) lo resuelve leyendo los `tickets.yaml`. Memoria consultada: BUGFIX-ENGINE-WORKTREE-RAMA-BASE-20261014 y BUGFIX-ENGINE-RAMA-BASE-RESTOS-20261014 parametrizaron la base y mostraron que los restos de una base fija reaparecen; el diseño debe resolverla en un solo lugar.
- Hipótesis pendientes: (a) otros consumidores de `ramaBaseDelProyecto` (`limpieza.ts:322,492,588`, `journey-wave.ts:343`, `delegation.ts:474`, `cli/src/delegation.ts:806`, `tramo-dependencias.ts:67`, `journey-selection.ts:184`, `integration-commit.ts:185`, `code-review.ts:287`, `references.ts:242`, `suite-sprint.ts:80`, `journey-next-step.ts:145`) se mantienen en la base del proyecto en este ticket; si alguno debe seguir la rama de la feature (p. ej. dependencias entre tickets integrados) es seguimiento, no de R-RAMA-001. (b) La rama de la feature se crea desde la base del proyecto (la spec dice `dev` o la base del proyecto): se toma `ramaBaseDelProyecto`.
- Consumidores afectados: `journey worktree create|integrate|remove` y la jornada que los usa (CLI `packages/cli/src/worktree.ts`), `valmen feature` (`cli/src/features.ts:539`), `readFeature`/`createFeature` (`engine/src/features.ts:134,214`), el MCP si lista features. Pruebas existentes de worktree (`tests/worktree-*.test.ts`, `tests/rama-base-restos.test.ts`) deben seguir en verde: sin `branch` el resultado es idéntico.
- Archivos y flujo investigados: `packages/engine/src/rama-base.ts`, `worktree.ts:185-330,460-500`, `worktree-integrar.ts:75-130`, `provenance.ts`, `features.ts:134-290`, `core/src/feature.ts:60-160,430-470`, `adapter/src/config.ts:1199-1225`, `cli/src/features.ts:539-580`, `tests/worktree-rama-base.test.ts`. Diseño: `FEATURE_OPTIONAL_FIELDS` gana `branch` (validado con el mismo patrón de rama que `readBaseBranch`, sin `..`, sin terminar en `/` ni `.lock`, sin prefijo `valmen/ticket-`); `ReadFeature` lo expone; una función nueva `ramaBaseDelTicket(root, ticketId)` en `rama-base.ts` usa `procedenciaDeTicket` + `readFeature` y cae a `ramaBaseDelProyecto`; las tres llamadas de worktree pasan a usarla; `featureBranch` en el CLI y el motor crea la rama con git (lista cerrada de `worktree-git.ts`) y escribe el campo.
- Riesgos y compatibilidad: compatible hacia atrás (clave opcional al final del frontmatter, como `owner`; sin ella nada cambia). Riesgo: una rama declarada que no existe en git; `crearWorktree` falla con mensaje claro vía el `git cat-file` existente. Riesgo: el ticket debe estar commiteado en la rama de la feature, no solo en la base; se mantiene el mensaje existente nombrando la rama correcta. `branch` no es una persona: el nombre sigue `feature/<persona>/<feature>` con la persona = `owner` de la feature, o `whoami`.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin sincronización, migración, contenedores ni despliegue; solo motor y CLI del harness)

## Plan

- Gate de plan y aprobación: política por defecto (gate de plan con evaluador cascade); sin SECURITY, migración ni despliegue.
- Alcance y exclusiones: entra el campo `branch` de la feature, `valmen feature branch <slug>` y la resolución de la rama base por ticket en crear, integrar y quitar worktree. Quedan fuera `valmen feature pr` (R-RAMA-002), IDs (m3) y mover los demás consumidores de `ramaBaseDelProyecto` (limpieza, jornada, dependencias, code-review).
- Pasos ordenados:
  1. `packages/core/src/feature.ts`: añadir `"branch"` a `FEATURE_OPTIONAL_FIELDS` (línea 85), `validateBranch` con las reglas de `readBaseBranch` y su llamada en `parseFeatureFrontmatter` y `validateFeatureFields`; el campo `branch` en `FeatureFields` (C1, C2).
  2. `packages/engine/src/features.ts`: `readFeature` expone `branch` en la fila (línea ~152) y `anotarRamaDeFeature(root, slug, rama)` escribe la clave tras `owner` o `updated`, bajo el lock del registro, sin tocar el resto del frontmatter (C1, C7).
  3. `packages/engine/src/rama-base.ts`: nueva `ramaBaseDelTicket(root, ticketId)` que usa `procedenciaDeTicket` y `readFeature`, y cae a `ramaBaseDelProyecto`; exportarla en `engine/src/index.ts` (C3, C6).
  4. `packages/engine/src/worktree.ts` (`crearWorktree` línea 197, `quitarWorktree` línea 477) y `worktree-integrar.ts` (`integrarWorktree` línea 91): reemplazar `ramaBaseDelProyecto(root)` por `ramaBaseDelTicket(root, request.ticketId)` (C3, C4, C5, C6).
  5. `packages/engine/src/feature-rama.ts` (nuevo) con `crearRamaDeFeature({root, slug, persona, git})`: nombre `feature/<persona>/<slug>` con persona = `owner` de la feature o la de `whoami`, `git branch <rama> <base-del-proyecto>` por `ejecutarGitDeWorktree` y la anotación del paso 2; falla si la rama ya existe o no hay persona (C7).
  6. `packages/cli/src/features.ts`: caso `branch` (alias `rama`) en `runFeature` (línea 539) y la ayuda en `packages/cli/src/main.ts` junto a `feature report` (C7).
  7. `tests/rama-por-feature.test.ts` (nuevo, laboratorio de `tests/helpers/worktree-lab.ts`): una prueba en rojo por criterio C1 a C7 antes de implementar; C8 corre las pruebas existentes sin editarlas.
- Impactos declarados: sin sincronización (no hay datos sincronizados ni clientes que actualizar), sin migración (la clave `branch` es opcional y una feature sin ella funciona igual) y sin contenedores (ni imagen ni publicación).
- Tamaño previsto: unas 420 líneas (140 de producción, 280 de pruebas), 8 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; las features sin `branch` no cambian. Una feature que ya tenga `branch` anotada y se revierta falla al leerse (clave ajena): quitar la línea `branch:` del `feature.md` o borrar la rama con `git branch -d`.

<!-- Criterios en la sección siguiente. -->
## Criterios de aceptación

- [x] C1: una feature con `branch: feature/ana/ventas-pos` en su frontmatter se lee con esa rama
      <!-- test: npx vitest run tests/rama-por-feature.test.ts -t "C1" -->
- [x] C2: una feature con una rama inválida (prefijo `valmen/ticket-`, `..` o espacios) se rechaza al leerla
      <!-- test: npx vitest run tests/rama-por-feature.test.ts -t "C2" -->
- [x] C3: el worktree de un ticket de una feature con rama nace de la rama de la feature
      <!-- test: npx vitest run tests/rama-por-feature.test.ts -t "C3" -->
- [x] C4: integrar el worktree de ese ticket avanza la rama de la feature y no la base del proyecto
      <!-- test: npx vitest run tests/rama-por-feature.test.ts -t "C4" -->
- [x] C5: quitar el worktree de ese ticket comprueba la integración contra la rama de la feature
      <!-- test: npx vitest run tests/rama-por-feature.test.ts -t "C5" -->
- [x] C6: un ticket de una feature sin rama o sin feature sigue usando la rama base del proyecto
      <!-- test: npx vitest run tests/rama-por-feature.test.ts -t "C6" -->
- [x] C7: `valmen feature branch <slug>` crea `feature/<persona>/<slug>` desde la base del proyecto y la anota en la feature
      <!-- test: npx vitest run tests/rama-por-feature.test.ts -t "C7" -->
- [x] C8: las pruebas existentes de worktree y de rama base siguen en verde
      <!-- test: npx vitest run tests/worktree-rama-base.test.ts tests/worktree-integrar.test.ts tests/rama-base-restos.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan, prueba primero (las 8 pruebas de C1 a C7 salieron en rojo con el código de producción apartado y en verde con él):

- `packages/core/src/feature.ts`: `branch` opcional en el frontmatter, `validateBranch` (reglas de `readBaseBranch`) y el campo en `FeatureFields`.
- `packages/engine/src/features.ts`: `readFeature` expone `branch`; `anotarRamaDeFeature` escribe la clave tras `owner` o `updated` bajo el lock.
- `packages/engine/src/rama-base.ts`: `ramaBaseDelTicket` (procedencia, feature, y si no la base del proyecto).
- `worktree.ts` (crear y quitar) y `worktree-integrar.ts`: usan `ramaBaseDelTicket`.
- `worktree-git.ts`: la lista cerrada admite `git branch feature/<persona>/<slug> <base>` (necesario para crear la rama; fuera del plan literal, mínimo y acotado a ese patrón).
- `packages/engine/src/feature-rama.ts` (nuevo): `crearRamaDeFeature`; CLI `valmen feature branch|rama <slug>` y ayuda.
- `worktree-integrar.ts` se reformateó con prettier (ya fallaba `--check` antes del cambio).

## Pruebas

Directorio: raíz del repositorio. Sin requisitos de ambiente; las pruebas usan un repositorio git temporal.

- `npx vitest run tests/rama-por-feature.test.ts -t "C1"` … `-t "C7"` → 14 pruebas en verde (C2 y C7 con varios casos).
- `npx vitest run tests/worktree-rama-base.test.ts tests/worktree-integrar.test.ts tests/rama-base-restos.test.ts` → 52 en verde, sin editarlas (C8).
- `npx tsc --build tsconfig.build.json` limpio; `npx prettier --check` limpio sobre los archivos tocados.
- Validación manual: ninguna.

- Resultado del PO: Ratifico todo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/rama-por-feature.test.ts; suite completa 6832 en verde; E2E de la feature por CLI

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:a1b48a1352aac21e8485424df0a3e68206005ad6",
    "environment": "local, checkout principal de ValmenHarness (main)",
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
    "po_confirmation": "Ratifico todo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-10",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de multi-desarrollador en verde: `npx vitest run`",
    "reference": "commit:25963d6673765f9b50f0dc2b67ea2b3361718d01",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-10",
    "kind": "x-e2e-sprint",
    "description": "E2E S3 por CLI en repo git de prueba: valmen feature branch caja-rapida crea feature/ana.perez/caja-rapida y la anota (branch:); el worktree del ticket nace de esa rama; con el checkout en ella, integrate hace merge a la rama de la feature (no a main) con tickets/index.md ignorado (tras POINT-003 del CHORE). Nota: el ticket anexado después de crear la rama exige merge de main a la rama para que su registro lo vea",
    "reference": "commit:6f0aa8eb141270b239148370e14936b5d97a2819",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-10",
    "kind": "x-e2e",
    "description": "E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001",
    "reference": "commit:5e470a48ec5142a4fc712f5d7d8d35e235323338",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run tests/rama-por-feature.test.ts; suite completa 6832 en verde; E2E de la feature por CLI",
    "reference": "worktree:sha256:c8ef8b1c4343a844210cff6211bb2a0afc51aad684ea1222c7d42d7100206ef1",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/features.ts",
      "packages/cli/src/main.ts",
      "packages/core/src/feature.ts",
      "packages/engine/src/feature-rama.ts",
      "packages/engine/src/features.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/rama-base.ts",
      "packages/engine/src/worktree-git.ts",
      "packages/engine/src/worktree-integrar.ts",
      "packages/engine/src/worktree.ts",
      "tests/rama-por-feature.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-10 · compuerta plan · etapa plan · recibo GR-20261210-FEATURE-ENGINE-RAMA-POR-FEATURE-20261129-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: corresponde_a_la_investigacion (0,8)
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
    "date": "2026-12-10",
    "technical_summary": "valmen feature branch crea feature/persona/slug; los worktrees de sus tickets nacen de ella y se integran a ella",
    "functional_summary": "Cada persona trabaja en la rama de su feature",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: sin migración ni despliegue"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-a158ef697c212e559",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-a158ef697c212e559, leído de su transcripción. claude-sonnet-5-5: entrada 38, escritura de caché 88989, lectura de caché 1264193, salida 10859. El total incluye la caché leída.",
    "input_tokens": 89027,
    "output_tokens": 10859,
    "total_tokens": 1364079,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-a158ef697c212e559",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-a2ec13cc3c558a6b5",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-a2ec13cc3c558a6b5, leído de su transcripción. claude-sonnet-5-5: entrada 54, escritura de caché 98292, lectura de caché 2185011, salida 19118. El total incluye la caché leída.",
    "input_tokens": 98346,
    "output_tokens": 19118,
    "total_tokens": 2302475,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-a2ec13cc3c558a6b5",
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
    "at": "2026-11-29T15:55:39.392Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:50:43.895Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-11T02:51:56.842Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-11T02:54:15.513Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:6aa8934fb809f893ae05bd67e8b2d569066facaa18d0151ad0dbc8ba4bfa1fb3\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261210-FEATURE-ENGINE-RAMA-POR-FEATURE-20261129-plan-1\",\"receiptStateHash\":\"sha256:187108fa7a2b49636b7bbebbeeb53dc7fd9ecc6b2d1ecd6ed26f0b522c98d146\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-11T02:54:15.934Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:6aa8934fb809f893ae05bd67e8b2d569066facaa18d0151ad0dbc8ba4bfa1fb3."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-11T02:54:15.934Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-11T02:54:27.446Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-11T02:57:50.703Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-11T02:58:10.814Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":442,\"borradas\":13,\"total\":455,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/features.ts\",\"packages/cli/src/main.ts\",\"packages/core/src/feature.ts\",\"packages/engine/src/feature-rama.ts\",\"packages/engine/src/features.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/rama-base.ts\",\"packages/engine/src/worktree-git.ts\",\"packages/engine/src/worktree-integrar.ts\",\"packages/engine/src/worktree.ts\",\"tests/rama-por-feature.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-11T03:04:16.571Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-11T03:05:07.695Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-11T03:14:28.842Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:11.781Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Ratifico todo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:47.196Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:47.327Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:47.451Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:47.749Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:48.272Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:48.380Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:48.489Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:48.599Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-10",
    "at": "2026-12-11T03:16:30.129Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
