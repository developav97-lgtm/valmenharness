---
schema_version: 2
id: FEATURE-CLI-PREPARAR-PR-DEV-20261129
title: Preparar comando y descripción del PR de la rama de la feature a dev
type: FEATURE
module: CLI
workflow_status: planned
qa_status: pending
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
  <!-- Cada paso nombra archivo, símbolo o comando, y los criterios que cubre, por ejemplo
       «(C1, C2)». Un paso que no dice dónde ni con qué se toca no se puede ejecutar ni
       revisar, y la compuerta lo lee así. -->
  1.
  2.
- Impactos declarados:
  <!-- Una línea por cada impacto que el ticket declara, con las palabras de su proposición:
       sincronización (datos ya sincronizados y clientes que todavía no se actualizaron),
       migración (orden de aplicación y reversión) o contenedores (imagen y publicación). -->
- Tamaño previsto:
  <!-- «N líneas» de producción y pruebas, más el número de criterios, por ejemplo
       «unas 360 líneas (90 de producción, 270 de pruebas), 19 criterios». Se estima contra
       `delivery-budget` de `.valmen/config.yaml`. -->
- Si excede el tope:
  <!-- Con más líneas que `delivery-budget`: «se parte en <tickets dependientes>» o
       «sigue: <motivo>». Sin exceder, «no excede el tope». Lo decide quien planifica, sin
       esperar a una persona. Se parte solo en tickets que lleven cada uno su código y sus
       pruebas; si no hay un corte así, sigue. -->
- Rollback (obligatorio):

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] R-RAMA-002: El harness DEBE preparar el PR de la rama de la feature a `dev` y NO DEBE hacer push ni crearlo solo

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Pendiente de ejecución.

## QA

```json
[]
```

## Evidencia

```json
[]
```

### Aprobaciones del agente

- 2026-12-10 · compuerta analysis · etapa análisis · recibo GR-20261210-FEATURE-CLI-PREPARAR-PR-DEV-20261129-analysis-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,86), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: causa_especifica (0,86), nombra_archivos_reales (0,9)
  - autorización: POLITICA-POR-DEFECTO

## Retests

```json
[]
```

## Cierre

```json
[]
```

## Consumo de IA

```json
[]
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
  }
]
```
