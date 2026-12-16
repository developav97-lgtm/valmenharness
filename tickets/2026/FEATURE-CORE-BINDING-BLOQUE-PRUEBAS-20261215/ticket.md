---
schema_version: 2
id: FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215
title: Bloque pruebas en el binding con destino, cupos y paralelo validados
type: FEATURE
module: CORE
workflow_status: awaiting_user_tests
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215

## Solicitud original

Parte del sprint: El binding de la máquina admite el bloque pruebas por proyecto, validado y con valores por defecto local y un cupo.
- R-EQP-001: El binding de un proyecto DEBE poder declarar el destino, los cupos y el paralelo de sus pruebas
- R-EQP-002: Sin declaración, las pruebas DEBEN correr en local con un cupo
- R-EQP-003: El binding NO DEBE aceptar un valor inválido en el bloque de pruebas
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El binding de un proyecto DEBE poder declarar el destino, los cupos y el paralelo de sus pruebas Sin declaración, las pruebas DEBEN correr en local con un cupo El binding NO DEBE aceptar un valor inválido en el bloque de pruebas
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el esquema cerrado de `~/.valmen/bindings.local.yaml` admite, por proyecto, un bloque opcional `pruebas` con `destino` (`local` o `torre`), `cupos` (entero >= 1) y `paralelo` (entero >= 1), y una función pura que resuelve el bloque con sus valores por defecto. Solo adaptador (`@valmen/adapter`); quien consume el bloque (candado, carril, torre) es de los sprints e2 a e4.
- Usuario o rol afectado: quien administra el archivo local de su máquina (el PO y cada compañero); el motor, que lee el archivo, no cambia de comportamiento.
- Comportamiento actual: `parseMachineBindings` rechaza cualquier clave de proyecto distinta de `root` y `hermes-profile` con «no admite la clave "pruebas"» (`packages/adapter/src/machine-bindings.ts:183`); no hay forma de declarar destino, cupos ni paralelo.
- Comportamiento esperado: (R-EQP-001) con `pruebas: { destino: torre, paralelo: 6 }` el binding lo expone tal cual y la resolución da destino `torre`, paralelo 6; (R-EQP-002) sin bloque, o sin archivo, la resolución da destino `local`, 1 cupo y paralelo sin fijar (el del script del proyecto); (R-EQP-003) un destino fuera de `local`/`torre`, o cupos o paralelo que no sean enteros positivos, fallan con «bindings.local.yaml: "projects.<id>.pruebas.<clave>" ...» que nombra clave y archivo, y una clave desconocida dentro del bloque también falla.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta. El esquema es cerrado: `assertOnlyKeys(binding, ["root", "hermes-profile"], ...)` en `packages/adapter/src/machine-bindings.ts:183`; el tipo `MachineProjectBinding` (`:22-25`) no tiene campo de pruebas y `renderMachineBindings` (`:121-135`) solo escribe `root` y `hermes-profile`. El patrón a imitar ya existe: `positiveInteger` (`:216-227`) valida enteros >= 1 con mensaje que nombra la clave y el archivo, y `optionalString` (`:247`) para opcionales. Las claves `pruebas`, `destino`, `cupos` y `paralelo` cumplen el patrón de clave `^[a-z][a-z0-9-]*$` (`:141`).
- Hipótesis pendientes: (1) el parser admite el mapa en línea `{ destino: torre, paralelo: 6 }` que usa la spec (`packages/core/src/yaml.ts:181`, «Analiza una colección en línea»), y también el bloque indentado; se comprueba con prueba al implementar. (2) `positiveInteger` hoy aplica un fallback y se usa para `managed-execution-capacity`; para `cupos` y `paralelo` hay que distinguir «sin declarar» (undefined) de «declarado inválido»; se resuelve con una variante que devuelva undefined sin fallback, sin cambiar la existente. (3) Mensaje de R-EQP-003: la spec cita «"pruebas.destino" debe ser local o torre» sin el prefijo `projects.<id>`; se mantiene el estilo vigente del archivo (`"projects.<id>.pruebas.destino"`), que contiene la subcadena `"pruebas.destino" debe ser local o torre` si la prueba busca esa parte; decisión de implementación, reversible.
- Consumidores afectados: `parseMachineBindings` lo llaman `packages/engine/src/project-resolution.ts:101,147` y `packages/engine/src/machine-capacity.ts:268`; `prepareMachineProjectBinding` (`machine-bindings.ts:63`, usado por `packages/cli/src/commands.ts:1490`) hace parse y render. Ninguno lee el bloque nuevo en este ticket. Un binding existente sin `pruebas` sigue parseando igual; un binding con `pruebas` que un valmen viejo lee falla por clave no admitida (esquema cerrado), lo cual es el comportamiento seguro buscado. Riesgo en `prepareMachineProjectBinding`: al agregar un proyecto a un archivo que ya tiene `pruebas` en otros, `renderMachineBindings` debe reescribirlo (hoy lo perdería), por eso el render debe emitir el bloque; hay que probarlo.
- Archivos y flujo investigados: `packages/adapter/src/machine-bindings.ts` (parse, render, preparación), `packages/engine/src/project-resolution.ts:55-75` (arma `AuthorizedProject` desde el binding; no se amplía aquí), `packages/engine/src/machine-capacity.ts:261-280` (lee solo `managedExecutionCapacity`), `packages/core/src/yaml.ts` (subconjunto estricto), pruebas vigentes en `tests/machine-bindings.test.ts`; memoria: `buscar_memoria` devolvió FEATURE-CONFIG-BINDINGS-MAQUINA-20261001 y FEATURE-ENGINE-CAPACIDAD-MAQUINA-20261001 (esquema cerrado y capacidad), sin una causa raíz previa para este pedido.
- Riesgos y compatibilidad: bajo. Aditivo y opcional; el archivo sigue sin versionarse y sin secretos (los valores son enums y enteros). Riesgo de perder el bloque al re-renderizar (arriba) y de aceptar enteros con formato raro (`1.5`, `0x2`, `-1`): `Number()` de `"0x2"` da 2, por lo que el plan exige validar con expresión `^[1-9][0-9]*$` para los dos enteros nuevos. Un cupo mayor que `managed-execution-capacity` no se rechaza aquí: la relación entre ambos la define el carril (e2).
- Impactos de sync, migración, Docker o despliegue: ninguno; no hay datos sincronizados, migraciones, contenedores ni despliegue, y el cambio es de código del adaptador con pruebas.

## Plan

- Gate de plan y aprobación: pendiente de la compuerta `plan` (evaluador cascade) y de la política por defecto.
- Pasos ordenados:
  1. Prueba primero en rojo, `tests/machine-bindings.test.ts`: un caso por regla pedida (R-EQP-001 a R-EQP-003) y uno de regresión de `parseMachineBindings` sin bloque `pruebas`; la salida en rojo queda en `## Implementación` (C1 a C11).
  2. `packages/adapter/src/machine-bindings.ts`, tipo `MachineProjectBinding`: campo opcional `pruebas` con `destino`, `cupos` y `paralelo`, exportado (C1, C2, C3).
  3. Mismo archivo, `parseMachineBindings`: `assertOnlyKeys` admite `pruebas`; función nueva `parseTestsBlock` acepta mapa en línea o indentado, rechaza claves desconocidas, valida `destino` y valida `cupos` y `paralelo` con `^[1-9][0-9]*$` mediante un `optionalPositiveInteger` nuevo, sin tocar `positiveInteger` (C5, C6, C7, C8, C9).
  4. Mismo archivo, `renderMachineBindings`: emite el bloque `pruebas` para que `prepareMachineProjectBinding` no lo pierda (C4).
  5. Mismo archivo, función pura exportada `resolveMachineTests`: defecto `local`, 1 cupo y paralelo sin fijar (C10, C11).
  6. Correr `npx vitest run tests/machine-bindings.test.ts` y `npx tsc`; `valmen secrets` antes del WIP (C12).
- Impactos declarados:
  sincronización: ninguno, no hay datos sincronizados ni clientes por actualizar; migración: ninguna, el archivo local es opcional y sin versionar, sin orden de aplicación; contenedores: ninguno, sin imagen ni publicación.
- Tamaño previsto: unas 260 líneas (80 de producción, 180 de pruebas), 12 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Alcance y exclusiones: solo `@valmen/adapter`; no se toca `packages/engine`, ni se consume el bloque (candado, carril y torre son e2 a e4), ni se valida `cupos` contra `managed-execution-capacity`.
- Rollback (obligatorio): revertir el commit de la rama `valmen/ticket-binding-bloque-pruebas`; el cambio es aditivo, un binding sin `pruebas` parsea igual y el archivo local del usuario no se migra.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: El parser expone el destino declarado en `pruebas`
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C2: El parser expone los cupos declarados en `pruebas`
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C3: El parser expone el paralelo declarado en `pruebas`
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C4: El render del binding conserva el bloque `pruebas`
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C5: Un destino fuera de `local` o `torre` falla nombrando `pruebas.destino`
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C6: Un cupo de 0 falla nombrando `pruebas.cupos`
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C7: Un paralelo no entero falla nombrando `pruebas.paralelo`
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C8: Una clave desconocida dentro de `pruebas` falla
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C9: Un binding sin `pruebas` parsea como antes
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C10: Sin bloque, `resolveMachineTests` da destino `local` con 1 cupo
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C11: Sin binding, `resolveMachineTests` da los valores por defecto
      <!-- test: npx vitest run tests/machine-bindings.test.ts -->
- [x] C12: El monorepo compila con `npx tsc`
      <!-- test: npx tsc -->

## Puntos

```json
[]
```

## Implementación

Prueba primero: se añadieron 8 casos a `tests/machine-bindings.test.ts` (R-EQP-001 a R-EQP-003 y la regresión sin `pruebas`); en rojo antes de implementar: `Tests 8 failed | 11 passed (19)` (p. ej. «"projects.valmen-harness" no admite la clave "pruebas"» y `resolveMachineTests` inexistente).

Producción, solo `packages/adapter/src/machine-bindings.ts`: tipos exportados `MachineTestsBlock`, `ResolvedMachineTests` y campo opcional `pruebas` en `MachineProjectBinding`; `parseTestsBlock` (mapa en línea o indentado, claves cerradas, destino `local|torre`); `optionalPositiveInteger` nuevo con `^[1-9][0-9]*$` sin tocar `positiveInteger`; `renderMachineBindings` emite `pruebas: { ... }` en línea; `resolveMachineTests` exportada (defecto local, 1 cupo, paralelo sin fijar). Mensajes con el estilo vigente: `"projects.<id>.pruebas.destino" debe ser local o torre`.

Verde: `Tests 19 passed (19)` en machine-bindings; `npx tsc` sin errores.

## Pruebas

- Directorio: raíz del worktree. `npx vitest run tests/machine-bindings.test.ts` → 19 pruebas pasan (C1 a C11).
- `npx tsc` → sin errores (C12).
- Regresión de lectores del binding: `npx vitest run tests/machine-capacity.test.ts tests/project-resolution.test.ts` → 12 y 3 pasan.
- Validaciones manuales: ninguna. Requisitos de ambiente: Node 24, dependencias instaladas.

## QA

```json
[]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de pruebas-por-equipo en verde: `npx vitest run`",
    "reference": "commit:26f17d12071d12753184fe79265c224da9534d4b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S1 por CLI: HOME temporal con bindings.local.yaml real; pruebas {destino: torre, cupos: 2, paralelo: 6} → valmen journey next --wave sale 0; destino: nube → falla con 'projects.valmen-harness.pruebas.destino debe ser local o torre'",
    "reference": "commit:26f17d12071d12753184fe79265c224da9534d4b",
    "point_id": null
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_11 (0,86)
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
    "date": "2026-12-15",
    "at": "2026-12-16T00:51:37.562Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T00:53:23.177Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T00:54:47.874Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T00:56:09.693Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:dd5aae234839deb2fd402bf4fc08a77837ba329f4bdb2c0d34c51b50d30d90bd\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215-plan-1\",\"receiptStateHash\":\"sha256:bd5bb7978328ea08474722602bcd17edf536b1f6b982e099f2a6d543d60f360e\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T00:56:09.693Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:dd5aae234839deb2fd402bf4fc08a77837ba329f4bdb2c0d34c51b50d30d90bd."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T00:56:09.693Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T00:56:28.485Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T00:57:24.041Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T00:57:38.798Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":164,\"borradas\":1,\"total\":165,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/machine-bindings.ts\",\"tests/machine-bindings.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T01:01:05.157Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T01:01:16.450Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T01:37:51.113Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  }
]
```
