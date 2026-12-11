---
schema_version: 2
id: FEATURE-CLI-PREPARAR-PR-DEV-20261129
title: Preparar comando y descripción del PR de la rama de la feature a dev
type: FEATURE
module: CLI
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

# FEATURE-CLI-PREPARAR-PR-DEV-20261129

## Solicitud original

Parte del sprint: PR a dev preparado. El harness deja listos el comando y la descripción del PR de la rama de la feature a dev, sin push y sin crearlo.
- R-RAMA-002: El harness DEBE preparar el PR de la rama de la feature a `dev` y NO DEBE hacer push ni crearlo solo
Depende de: FEATURE-ENGINE-RAMA-POR-FEATURE-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE preparar el PR de la rama de la feature a `dev` y NO DEBE hacer push ni crearlo solo
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un subcomando nuevo `valmen feature pr <slug>` que imprime, sin ejecutarlos, los dos comandos para llevar la rama de integración de la feature a `dev` (`git push -u origin <rama>` y `gh pr create --base dev --head <rama> --title … --body …`) y el título y la descripción del PR armados desde la feature y los tickets de su grafo. Solo lectura: no hace push, no llama a `gh` ni crea el PR (R-RAMA-002).
- Usuario o rol afectado: la persona desarrolladora dueña de una feature en un monorepo con varias personas (feature multi-desarrollador, sprint S4).
- Comportamiento actual: `valmen feature branch <slug>` crea y anota `feature/<persona>/<slug>`, pero nada prepara su PR; el módulo lo declara fuera de alcance (`packages/engine/src/feature-rama.ts:5-6`) y la persona arma a mano comandos y descripción.
- Comportamiento esperado: `valmen feature pr ventas-pos` con la feature con rama y tres tickets en su grafo imprime los dos comandos exactos y una descripción con los tres tickets (id, título, estado), y no ejecuta nada. Sin rama declarada o sin feature, falla con un mensaje que dice qué hacer (`valmen feature branch <slug>`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto, es una capacidad que falta. La rama de la feature ya existe en el registro (`packages/engine/src/features.ts:70-92`, campo `FeatureRow.branch`; escrita por `anotarRamaDeFeature` en `:279` y creada por `crearRamaDeFeature` en `packages/engine/src/feature-rama.ts:24-55`) y la CLI solo expone `feature branch` (`packages/cli/src/features.ts:328-338`, despacho en `:588-590`), sin ningún subcomando que arme el PR. Búsqueda en `packages/`: ningún código imprime `gh pr create` ni `git push -u`.
- Hipótesis pendientes: (H1) la base `dev` es literal de la spec (`.valmen/features/multi-desarrollador/spec/m2-ramas/spec.md`, R-RAMA-002), no `execution.base-branch` (este proyecto no lo declara y la base por defecto es `main`, `packages/engine/src/rama-base.ts:19-27`); se decide en el plan: constante `dev` con la spec como fuente. (H2) la lista de tickets sale del grafo (`ordenDelGrafo`, `packages/engine/src/delegation.ts:353-378`, orden por dependencias) y el título y el estado de cada ticket de `readTicket`/`ticketDelInforme` (`packages/engine/src/feature-report.ts:267-270`); un ticket del grafo aún sin materializar se lista con «sin dato», como hace el informe de cierre.
- Consumidores afectados: ninguno existente; se añade un módulo puro nuevo del motor (feature-pr, en el directorio packages/engine/src/, exportado desde `packages/engine/src/index.ts`, junto a `feature-rama.js` en `:117`), un subcomando en `packages/cli/src/features.ts` (despacho `report`/`branch` en `:585-590` y mensajes de subcomando desconocido en `:596-604`), la entrada `pr` en `packages/cli/src/command-table.ts` (subcomandos de `feature`, `:282-300`) y la línea de ayuda en `packages/cli/src/main.ts:532`. Las pruebas de rama por feature (`tests/rama-por-feature.test.ts`) y de informe (`tests/informe-cierre-feature.test.ts`) no cambian.
- Archivos y flujo investigados: `packages/engine/src/feature-rama.ts`, `rama-base.ts`, `features.ts`, `feature-report.ts`, `delegation.ts:353`; `packages/cli/src/features.ts:206-221,328-338,570-605`, `command-table.ts:282-300`, `main.ts:514-545`; la spec m2-ramas; `tests/rama-por-feature.test.ts` y `tests/helpers/worktree-lab.ts` (laboratorio git real reutilizable). Flujo: `feature pr <slug>` → `readFeature` (rama y validez) → `ordenDelGrafo` + datos de cada ticket → render de texto con los dos comandos y la descripción → salida. Búsqueda de memoria («preparar PR … rama por feature») sin un caso previo que aplique.
- Riesgos y compatibilidad: (R1) el comando no debe ejecutar `git push` ni `gh`: el módulo es puro y no recibe ejecutor de git ni de procesos, y una prueba lo comprueba sobre un repositorio con remoto simulado. (R2) título, rama y descripción van a una línea de shell: se citan con comillas simples y se escapan, y la rama ya está validada por `validateBranch` (`packages/core/src/feature.ts:151`); un título con comillas o `$()` no debe poder inyectar nada al copiar el comando. (R3) aditivo: un subcomando nuevo no cambia ningún comando, opción ni salida existente; las tablas de subcomandos desconocidos solo ganan el nombre.
- Impactos de sync, migración, Docker o despliegue: ninguno (comando de solo lectura de la CLI; no toca datos sincronizados, esquema, contenedores ni despliegue).

## Plan

- Gate de plan y aprobación:
- Pasos ordenados:
  1. Prueba primero: crear `tests/feature-pr.test.ts` con el laboratorio git de `tests/helpers/worktree-lab.ts` (remoto simulado) y verla en rojo; un caso por regla C1–C12 y C14, más la regresión C13 sobre `tests/rama-por-feature.test.ts` y `tests/informe-cierre-feature.test.ts` sin editarlos (C1–C15).
  2. Crear `packages/engine/src/feature-pr.ts`: función pura `prepararPrDeFeature(feature, tickets)` sin ejecutor de git ni de procesos; constante `BASE_PR = "dev"` con la spec m2-ramas R-RAMA-002 como fuente; arma el comando `git push -u origin <rama>`, el `gh pr create --base dev --head <rama> --title … --body …` y la descripción; cita con comillas simples escapadas (`'` a `'\''`); lanza error con el mensaje `valmen feature branch <slug>` si falta la rama y con «la feature <slug> no existe» si no hay feature, ambos con código de salida distinto de cero (C1, C2, C3, C7, C8, C9, C10, C12).
  3. Obtener los tickets en `packages/cli/src/features.ts` con `ordenDelGrafo` (`packages/engine/src/delegation.ts:353`) y `readTicket`/`ticketDelInforme` (`packages/engine/src/feature-report.ts:267`), «sin dato» para el no materializado (C4, C5, C6, C11).
  4. Exportar el módulo desde `packages/engine/src/index.ts` junto a `feature-rama.js`, añadir el subcomando `pr` en el despacho de `packages/cli/src/features.ts` (junto a `report`/`branch`), en `packages/cli/src/command-table.ts` (subcomandos de `feature`), en la línea de ayuda de `packages/cli/src/main.ts:532` y en los mensajes de subcomando desconocido (C14).
  5. Refactor con las pruebas en verde; correr `npx vitest run tests/feature-pr.test.ts tests/rama-por-feature.test.ts tests/informe-cierre-feature.test.ts` y `npx tsc --noEmit -p packages/engine` (C13, C15).
- Decisión H1: la base es el literal `dev` de R-RAMA-002 (opción conservadora; configurable queda fuera de alcance), registrada con `valmen agent-decision`.
- Impactos declarados: sincronización: ninguno (comando de solo lectura, no toca datos ya sincronizados ni clientes sin actualizar); migración: ninguna (sin esquema ni orden de aplicación); contenedores: ninguno (sin imagen ni publicación).
- Tamaño previsto: unas 330 líneas (110 de producción, 220 de pruebas), 15 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit de la entrega; el comando es aditivo y solo lee, no deja datos que deshacer.

## Criterios de aceptación

- [x] C1: `valmen feature pr <slug>` imprime `git push -u origin <rama>` con la rama de la feature (R-RAMA-002)
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C2: El comando imprime `gh pr create --base dev --head <rama>` con `--title` y `--body`
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C3: La base del PR es el literal `dev` aunque `execution.base-branch` declare otra
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C4: La descripción lista cada ticket del grafo con su id, título y estado
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C5: La descripción ordena los tickets por dependencias
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C6: Un ticket del grafo aún sin materializar se lista con «sin dato»
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C7: Una feature sin rama declarada termina con código de salida distinto de cero
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C8: El mensaje de una feature sin rama nombra `valmen feature branch <slug>`
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C9: Un slug sin feature termina con código de salida distinto de cero
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C10: El mensaje de un slug sin feature dice que la feature no existe
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C11: El comando no hace push ni crea el PR: el remoto simulado queda sin la rama y no se lanza ningún proceso `gh`
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C12: Un título de ticket con comillas simples y `$()` queda citado sin poder inyectar un comando al copiarlo
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C13: `valmen feature branch` y el informe de cierre conservan su comportamiento anterior
      <!-- test: npx vitest run tests/rama-por-feature.test.ts tests/informe-cierre-feature.test.ts -->
- [x] C14: El mensaje de subcomando desconocido de `valmen feature` incluye `pr`
      <!-- test: npx vitest run tests/feature-pr.test.ts -->
- [x] C15: El módulo compila sin errores de tipos
      <!-- test: npx tsc --noEmit -p packages/engine -->

## Puntos

```json
[]
```

## Implementación

Hecho: `packages/engine/src/feature-pr.ts` (función pura `prepararPrDeFeature`, `BASE_PR = "dev"`, cita con `'\''`), exportada desde `packages/engine/src/index.ts`; subcomando `pr` en `packages/cli/src/features.ts` (`featurePr`, tickets con `ordenDelGrafo` y `readTicket`, «sin dato» si no está materializado), `command-table.ts`, ayuda de `main.ts` y mensajes de subcomando desconocido. El comando solo imprime `git push -u origin <rama>` y `gh pr create`; no lanza procesos. Pruebas: `tests/feature-pr.test.ts` (vistas en rojo antes, 11 casos).

## Pruebas

- Directorio: raíz del repositorio. Requisitos: Node 24, `npm install`.
- `npx vitest run tests/feature-pr.test.ts` → 11 pruebas en verde (C1–C12, C14).
- `npx vitest run tests/rama-por-feature.test.ts tests/informe-cierre-feature.test.ts` → en verde (C13), sin editarlas.
- `npx tsc --noEmit -p packages/engine` → sin errores (C15).
- Manual: `valmen feature pr <slug>` en una feature con rama imprime dos comandos; no empuja ni crea el PR.

- Resultado del PO: Ratifico todo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/feature-pr.test.ts; suite completa 6832 en verde; E2E de la feature por CLI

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
    "description": "Suite del sprint S4 de multi-desarrollador en verde: `npx vitest run`",
    "reference": "commit:5e470a48ec5142a4fc712f5d7d8d35e235323338",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-10",
    "kind": "x-e2e",
    "description": "E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001",
    "reference": "commit:5e470a48ec5142a4fc712f5d7d8d35e235323338",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run tests/feature-pr.test.ts; suite completa 6832 en verde; E2E de la feature por CLI",
    "reference": "worktree:sha256:12b760a27f00e122136bd5d374bdcf926843d41ec49879b01b922f198b36f918",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/features.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/feature-pr.ts",
      "packages/engine/src/index.ts",
      "tests/feature-pr.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-10 · compuerta analysis · etapa análisis · recibo GR-20261210-FEATURE-CLI-PREPARAR-PR-DEV-20261129-analysis-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,86), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: causa_especifica (0,86), nombra_archivos_reales (0,9)
  - autorización: POLITICA-POR-DEFECTO
- 2026-12-10 · compuerta plan · etapa plan · recibo GR-20261210-FEATURE-CLI-PREPARAR-PR-DEV-20261129-plan-3 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_09 (0,86), criterio_13 (0,9), cubre_todos_los_criterios (0,9)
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
    "technical_summary": "valmen feature pr imprime git push -u y gh pr create --base dev con la lista de tickets, sin ejecutarlos",
    "functional_summary": "El PR de la feature a dev queda listo para que la persona lo cree",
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
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-a2ecfee6d2d5b9e87",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-a2ecfee6d2d5b9e87, leído de su transcripción. claude-sonnet-5-5: entrada 34, escritura de caché 77038, lectura de caché 1003680, salida 6972. El total incluye la caché leída.",
    "input_tokens": 77072,
    "output_tokens": 6972,
    "total_tokens": 1087724,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-a2ecfee6d2d5b9e87",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-ad0400633ec6cf920",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-ad0400633ec6cf920, leído de su transcripción. claude-sonnet-5-5: entrada 26, escritura de caché 63740, lectura de caché 718862, salida 7848. El total incluye la caché leída.",
    "input_tokens": 63766,
    "output_tokens": 7848,
    "total_tokens": 790476,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-ad0400633ec6cf920",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-a363b8557a1cb795b",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-a363b8557a1cb795b, leído de su transcripción. claude-sonnet-5-5: entrada 44, escritura de caché 74512, lectura de caché 1432523, salida 13260. El total incluye la caché leída.",
    "input_tokens": 74556,
    "output_tokens": 13260,
    "total_tokens": 1520339,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-a363b8557a1cb795b",
    "confidence": "high",
    "id": "CONSUMO-003"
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
    "at": "2026-11-29T15:55:39.627Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:59:44.331Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-11T03:00:52.321Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Claude Code por delegación del PO (recibo GR-20261210-FEATURE-CLI-PREPARAR-PR-DEV-20261129-analysis-1, canal delegation, decidida 2026-12-11T03:00:52.312Z): por delegación DEL-20261210-006 del PO PO: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,86), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición) — palabras del PO: «necesito que corramos el feature multi-desarrollador»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-11T03:00:53.150Z",
    "action": "review-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"politica\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261210-FEATURE-CLI-PREPARAR-PR-DEV-20261129-analysis-1\",\"receiptStateHash\":\"sha256:20eaa812411dd2bfce0383ae364e3bc089c4060c5be015f16e7a02cafab20f94\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-11T03:00:54.036Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-11T03:01:53.807Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿La base del PR es el literal dev de R-RAMA-002 o configurable?\",\"eleccion\":\"Literal dev, constante BASE_PR\",\"alternativas\":[\"execution.base-branch configurable\",\"opción --base\"],\"criterio\":\"Opción conservadora: la spec fija dev y el proyecto no declara base alternativa\",\"fuente\":\".valmen/features/multi-desarrollador/spec/m2-ramas/spec.md R-RAMA-002\",\"reversion\":\"Cambiar la constante por una lectura de config en un ticket nuevo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-11T03:08:49.134Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:0a8b01f7ebcb3aa292390a35c1000d2e4de12745eb09256127490fbc1a1ab2db\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261210-FEATURE-CLI-PREPARAR-PR-DEV-20261129-plan-3\",\"receiptStateHash\":\"sha256:73f2d5d5050e964d45e905bc57ea6f344946930564fc6ccdc658742b3c804a41\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-11T03:08:49.545Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:0a8b01f7ebcb3aa292390a35c1000d2e4de12745eb09256127490fbc1a1ab2db."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-11T03:08:49.545Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-11T03:09:04.694Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-11T03:11:04.305Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué base lleva el PR de la feature?\",\"eleccion\":\"El literal dev de R-RAMA-002\",\"alternativas\":[\"execution.base-branch\",\"configurable\"],\"criterio\":\"Opción conservadora: la spec fija dev; configurable queda fuera de alcance\",\"fuente\":\".valmen/features/multi-desarrollador/spec/m2-ramas (R-RAMA-002)\",\"reversion\":\"Cambiar BASE_PR en packages/engine/src/feature-pr.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-11T03:11:20.935Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-11T03:11:34.296Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":294,\"borradas\":2,\"total\":296,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/features.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/feature-pr.ts\",\"packages/engine/src/index.ts\",\"tests/feature-pr.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-11T03:14:27.242Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-11T03:14:29.168Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:11.892Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Ratifico todo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"EVENT-004\",\"D-001\",\"EVENT-007\",\"D-002\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:49.098Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:49.228Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:49.356Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:49.467Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:49.673Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:50.004Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:50.113Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:50.217Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:50.326Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-10",
    "at": "2026-12-11T03:16:30.500Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
