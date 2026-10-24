---
schema_version: 2
id: FEATURE-ENGINE-TOPE-TAMANO-DESCOMPOSICION-20261023
title: Descomposición que estima el tamaño de cada ticket y rechaza los que pasan el tope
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
created: 2026-10-23
updated: 2026-10-23
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-TOPE-TAMANO-DESCOMPOSICION-20261023

## Solicitud original

Parte del sprint: Las piezas del motor y de las compuertas, cada una verificable sola. Analysis y qa-mechanical sin REVIEW espurio, evento de cierre de jornada, nombre en fecha local con los heredados, cierre sin puntos en verified, reporte final armado por el motor y tope de tamaño al descomponer.
- R-DIM-001: La descomposición DEBE estimar el tamaño de cada ticket y rechazar los que pasan el tope
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La descomposición DEBE estimar el tamaño de cada ticket y rechazar los que pasan el tope
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la descomposición de una feature (`valmen feature decompose`, el botón de la vista y la herramienta MCP `descomponer_feature`, que convergen en `decomposeFeature` de `packages/engine/src/decompose.ts`) y el `tickets.yaml` que produce. Solo R-DIM-001; R-DIM-002 (ids de AP y ADR) lo cubre IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023 (`.valmen/features/corrida-autonoma/tickets.yaml:116-118`).
- Usuario o rol afectado: el PO que descompone una feature y el orquestador de la corrida, que hoy descubren durante el análisis de cada ticket que hay que partirlo.
- Comportamiento actual: el arquitecto devuelve por ticket solo `id`, `title` y `depends_on`; ninguna compuerta conoce el tamaño de un ticket hasta su plan, donde `valmen precheck plan` compara «Tamaño previsto» con `delivery-budget` y los criterios con el tope de 20. En SaiOpenCloud eso dio 12 particiones a mitad de corrida (`.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:74-76` y `:214-215`).
- Comportamiento esperado: el grafo que propone el arquitecto lleva, por ticket, una estimación de líneas y de criterios; la validación de la descomposición rechaza un ticket estimado sobre 20 criterios o sobre unas 900 líneas, nombrándolo, y entonces no se escribe el `tickets.yaml`, la feature no pasa a `decomposed` y no hay nada que materializar (escenario «Ticket estimado en 24 criterios», `.valmen/features/corrida-autonoma/spec/s6-descomposicion/spec.md:6-15`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - La propuesta no tiene dónde llevar una estimación: `DecompositionProposal` declara por ticket `id`, `title` y `depends_on` (`packages/engine/src/decompose.ts:45-59`) y el esquema estructurado que reciben los proveedores exige exactamente esos tres con `additionalProperties: false` (`packages/engine/src/decompose.ts:466-481`), así que un modelo que quisiera estimar no puede devolverlo.
  - El contrato del grafo tampoco: `FeatureTicket` tiene `id`, `title` y `dependsOn` (`packages/core/src/feature.ts:192-200`); `proposalToYaml` copia solo esos campos (`packages/engine/src/decompose.ts:251-257`); `leerTicket` lee solo esos y descarta cualquier otra clave sin aviso (`packages/core/src/tickets-yaml.ts:170-195`), y `renderTicketsYaml` escribe solo esos (`packages/core/src/tickets-yaml.ts:420-438`).
  - La validación que decide si se escribe el grafo no mira el tamaño: tras `parseTicketsYaml` (`packages/engine/src/decompose.ts:333`) corre `assertDecomposable` (`:337`), que comprueba ciclos y cobertura y nada más (`packages/core/src/feature.ts:376-394`); si pasa, se escribe (`packages/engine/src/decompose.ts:339-343`) y los tres llamadores pasan la feature a `decomposed` (`packages/cli/src/features.ts:411`, `packages/server/src/server.ts:969`).
  - El tope existe solo como instrucción en texto: la skill del proyecto pide 300 a 700 líneas, que pasar de unas 900 se parta y como máximo 20 criterios (`.valmen/skills/descomposicion/SKILL.md:14-16`), y llega al arquitecto por `projectRulesFor` (`packages/engine/src/decompose.ts:166-175`); ni el prompt (`packages/engine/src/decompose.ts:381-420`) ni el sistema (`:423-452`) le piden una estimación, y el código no comprueba que la cumpla.
  - El tope de tamaño se mide recién en el plan de cada ticket: `excede_el_tope_sin_decision` (`packages/engine/src/revision-previa.ts:409-417`, contra `delivery-budget`, `packages/engine/src/tamano-entrega.ts:56-72`) y `mas_criterios_que_el_tope` con `TOPE_DE_CRITERIOS = 20` (`packages/engine/src/revision-previa.ts:57`). Es la «medición al analizar» que la revisión pide adelantar a la descomposición.
  - La materialización tampoco lo frena: `readDecomposition` valida solo los huecos de cobertura (`packages/engine/src/materialize.ts:221-279`).
  - Memoria: AP-011 (`.valmen/memory/aprendizajes.md:92`) es el mismo flujo —la skill de descomposición no llegaba al arquitecto y partía de más—; se arregló que la skill llegue, pero no hay compuerta que compruebe lo que pide. Ningún otro aprendizaje trata el tope al descomponer.
- Hipótesis pendientes:
  - El tope de líneas de la descomposición: la spec y la skill dicen «unas 900» y `delivery-budget` vale 600 (`.valmen/config.yaml:33`), que mide la entrega real y solo avisa (`packages/engine/src/tamano-entrega.ts:1-4`). Se decide en el plan si es una constante de 900 o una clave nueva con 900 por defecto; `.valmen/config.yaml` no se modifica en este ticket.
  - Un ticket de la propuesta sin estimación: la spec dice «DEBE estimar», así que lo conservador es que el esquema la exija y la validación rechace un ticket sin ella. Eso pone en rojo a propósito las pruebas que descomponen con `PROPUESTA` sin estimaciones (`tests/feature-decompose.test.ts:78-107`, usada en `:378`, `:506` y `:604`); el plan debe declararlo o elegir otra vía.
  - Un `tickets.yaml` escrito a mano o ya materializado sin estimaciones (el de corrida-autonoma, `.valmen/features/corrida-autonoma/tickets.yaml:1-30`) tiene que seguir leyéndose, anexándose y materializándose; la hipótesis es que la estimación es opcional al leer y obligatoria solo para la propuesta del arquitecto. Falta decidir en el plan si `readDecomposition` también rechaza un grafo con una estimación sobre el tope.
- Consumidores afectados: `packages/cli/src/features.ts:365-411` (`feature decompose`), `packages/server/src/server.ts:919-971` (botón de la vista), `packages/mcp/src/tools.ts:2948-2961` (`descomponer_feature`, vía el CLI), `renderDecomposition` (`packages/engine/src/decompose.ts:355-378`, el resumen impreso), `attachTicketToFeature` y `detach` que reescriben el grafo con `renderTicketsYaml` (`packages/engine/src/features.ts:544` y `:622`) y deben conservar las estimaciones, la vista de la feature (`packages/server/src/features.ts:348-377`) y `readDecomposition` (`packages/engine/src/materialize.ts:221`).
- Archivos y flujo investigados: `decomposeFeature` lee la feature y la spec (`packages/engine/src/decompose.ts:305-316`) → `callModel` con `SISTEMA_DESCOMPOSICION`, `decompositionPrompt` y `ESQUEMA_DESCOMPOSICION` (`packages/cli/src/features.ts:387-395`) → `exigirPropuesta` (`packages/engine/src/decompose.ts:275-290`) → `proposalToYaml` → `parseTicketsYaml` → `assertDecomposable` → escritura → `advanceFeature(decomposed)`. Pruebas existentes: `tests/feature-decompose.test.ts` (parser, ida y vuelta byte a byte en `:262`, regla genérica en `:484`), `tests/materializar-feature.test.ts` y `tests/anexar-a-feature.test.ts`.
- Riesgos y compatibilidad: la ida y vuelta byte a byte (`tests/feature-decompose.test.ts:262-265`) obliga a que un ticket sin estimación se escriba igual que hoy; los proveedores con salida estructurada estricta exigen que toda propiedad nueva esté en `required`; el lector YAML devuelve textos, así que la estimación se lee como número desde un texto y un valor no numérico debe fallar con mensaje de esquema; agregar la estimación no debe cambiar la cobertura ni el orden. Sin datos ni clientes desplegados que migrar: es el motor del harness.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambia el motor del harness (`@valmen/core` y `@valmen/engine`) y su prompt, sin sincronización, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: política por defecto del PO; se evalúa con `valmen gate plan --evaluator cascade` y, en APPROVE, se aprueba con `valmen approve-by-authorization`. El ticket no cambia ninguna compuerta de ticket (analysis, plan, qa-mechanical, code-review): cambia la validación de la descomposición de una feature.
- Alcance y exclusiones: R-DIM-001 solo. Entra la estimación por ticket (`estimated_lines`, `estimated_criteria`) en la propuesta del arquitecto, en el contrato de `tickets.yaml` y en la validación de `decomposeFeature` y de `materializeFeature`. Decisiones del agente: D-001 (tope de 900 líneas como constante, separado de `delivery-budget`), D-002 (la propuesta sin estimación se rechaza) y D-003 (`materializeFeature` también rechaza). Quedan fuera R-DIM-002, `.valmen/config.yaml`, `readDecomposition` (la usan `packages/engine/src/delegation.ts:113` y `packages/engine/src/feature-verify.ts:59`, que no cambian), la vista de la feature (`packages/server/src/features.ts:348-377`, no muestra las estimaciones), `renderDecomposition` y el tope de criterios del precheck de plan. Trazabilidad: C1 a C16 cubren R-DIM-001; C17 a C19 son regresión.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/tope-tamano-descomposicion.test.ts` con una tabla de casos sobre `decomposeFeature` (24 criterios, 950 líneas, borde 20/900, sin `estimated_lines`, sin `estimated_criteria`, dos tickets sobre el tope), la ida y vuelta de `parseTicketsYaml`/`renderTicketsYaml` con estimaciones, un `estimated_criteria: muchos`, `ESQUEMA_DESCOMPOSICION`, `SISTEMA_DESCOMPOSICION`, `materializeFeature` sobre un `tickets.yaml` escrito a mano (24 criterios; sin estimaciones) y `attachTicketToFeature` sobre un grafo con estimaciones; verlas fallar con `npx vitest run tests/tope-tamano-descomposicion.test.ts`. (C1–C16)
  2. `packages/core/src/feature.ts`: `FeatureTicket` (forma de mapa) y `NormalizedTicket` ganan `estimatedLines?: number` y `estimatedCriteria?: number`; `decompositionTickets` (`packages/core/src/feature.ts:223`) los copia cuando están. (C7, C13)
  3. `packages/core/src/tickets-yaml.ts`: `leerTicket` lee `estimated_lines` y `estimated_criteria` como entero no negativo desde el texto y falla con `malo` (`EXIT_SCHEMA`) ante otro valor; `renderTicketsYaml` los escribe después de `depends_on` solo cuando están, así que un grafo sin estimaciones se escribe byte a byte igual que hoy. (C7, C8, C9, C16)
  4. Nuevo `packages/engine/src/tope-descomposicion.ts`: `TOPE_DE_LINEAS_AL_DESCOMPONER = 900` (D-001) y `ticketsSobreElTope(tickets, { exigirEstimacion })`, que usa `TOPE_DE_CRITERIOS` de `packages/engine/src/revision-previa.ts:57` y devuelve, por ticket, el motivo («estimado en 24 criterios, más que el tope de 20», «estimado en 950 líneas…», «sin estimación de líneas»); `assertDentroDelTope(tickets, opciones, contexto)` falla con `EXIT_INVARIANT` listando todos los tickets y pidiendo partirlos. Se exporta desde `packages/engine/src/index.ts`. (C1, C3, C4, C5, C6, C13)
  5. `packages/engine/src/decompose.ts`: `DecompositionProposal` y `ESQUEMA_DESCOMPOSICION` agregan `estimated_lines` y `estimated_criteria` (tipo `integer`, en `required`); `proposalToYaml` los copia; `decomposeFeature`, después de `assertDecomposable` (`packages/engine/src/decompose.ts:337`) y antes de escribir, llama a `assertDentroDelTope` con `exigirEstimacion: true` (D-002); `SISTEMA_DESCOMPOSICION` agrega la regla de estimar cada ticket y partir el que pase de 20 criterios o de 900 líneas, sin tocar la regla 4 (`tests/feature-decompose.test.ts:484`). (C1, C2, C3, C4, C5, C6, C7, C10, C11, C12)
  6. `packages/engine/src/materialize.ts`, `materializeFeature`: tras `readDecomposition` (`packages/engine/src/materialize.ts:576`) y antes de crear el primero, `assertDentroDelTope` con `exigirEstimacion: false` (D-003): un ticket sin estimación pasa. (C13, C14, C15)
  7. Ajustar a propósito las fixtures `PROPUESTA` de `tests/feature-decompose.test.ts:78-107` y `tests/features-view.test.ts:474-492` (ver «Pruebas existentes que cambian») y correr `npx vitest run tests/feature-decompose.test.ts tests/features-view.test.ts` (C18); correr sin cambios `npx vitest run tests/materializar-feature.test.ts tests/anexar-a-feature.test.ts tests/feature-verify.test.ts tests/delegation.test.ts tests/plantilla-y-materializacion.test.ts` (C17) y `npx tsc --build tsconfig.build.json` (C19). (C17, C18, C19)
- Pruebas existentes que cambian a propósito: solo las fixtures `PROPUESTA` de `tests/feature-decompose.test.ts:78-107` y `tests/features-view.test.ts:474-492`, que ganan `estimated_lines` y `estimated_criteria` en cada ticket; ninguna aserción cambia. Motivo: D-002, la propuesta sin estimación pasa a rechazarse, como pide R-DIM-001.
- Impactos declarados: ninguno; el ticket no declara sincronización, migración ni contenedores.
- Tamaño previsto: unas 400 líneas (130 de producción, 270 de pruebas nuevas o ajustadas), 19 criterios.
- Si excede el tope: no excede el tope (600 de `delivery-budget`).
- Rollback (obligatorio): revertir el commit del ticket con `git revert <hash>`; un `tickets.yaml` escrito con estimaciones se sigue leyendo después del revert porque `leerTicket` ignora las claves que no conoce (`packages/core/src/tickets-yaml.ts:186-194`), y los grafos sin estimaciones no cambian en ningún sentido.

## Criterios de aceptación

- [x] C1. Con un ticket estimado en 24 criterios, `decomposeFeature` rechaza la propuesta con un mensaje que nombra ese ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C2. Tras el rechazo de C1 no existe `tickets.yaml` en la carpeta de la feature.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C3. Con un ticket estimado en 950 líneas, `decomposeFeature` rechaza la propuesta con un mensaje que nombra ese ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C4. Un ticket estimado en 20 criterios con 900 líneas se acepta.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C5. Un ticket de la propuesta al que le falta una de las dos estimaciones se rechaza con un mensaje que nombra ese ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C6. Con dos tickets sobre el tope, el mensaje del rechazo nombra a los dos.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C7. El `tickets.yaml` que escribe `decomposeFeature` lleva las dos estimaciones de cada ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C8. Un `tickets.yaml` con estimaciones pasa por `parseTicketsYaml` y `renderTicketsYaml` sin cambiar un byte.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C9. Un `estimated_criteria` que no es un entero falla con el código de salida de esquema.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C10. `ESQUEMA_DESCOMPOSICION` declara las dos estimaciones como propiedades obligatorias del ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C11. `SISTEMA_DESCOMPOSICION` nombra el tope de 20 criterios por ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C12. `SISTEMA_DESCOMPOSICION` nombra el tope de 900 líneas por ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C13. `materializeFeature` sobre un `tickets.yaml` escrito a mano con un ticket estimado en 24 criterios falla con un mensaje que nombra ese ticket.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C14. Tras el fallo de C13 el registro no tiene ninguno de los tickets del grafo.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C15. Un `tickets.yaml` sin estimaciones se sigue materializando.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C16. Anexar un ticket a un grafo con estimaciones conserva las estimaciones de los tickets que ya estaban.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C17. Las pruebas existentes de materialización, anexado, verificación de la feature, delegación pasan sin cambios.
      <!-- test: npx vitest run tests/materializar-feature.test.ts tests/anexar-a-feature.test.ts tests/feature-verify.test.ts tests/delegation.test.ts tests/plantilla-y-materializacion.test.ts -->
- [x] C18. Las pruebas de descomposición con las fixtures ajustadas a propósito pasan.
      <!-- test: npx vitest run tests/feature-decompose.test.ts tests/features-view.test.ts -->
- [x] C19. El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, en el orden de sus pasos.

- Pruebas primero: `tests/tope-tamano-descomposicion.test.ts` (14 pruebas: tabla de seis casos sobre `decomposeFeature`, escritura con estimaciones, ida y vuelta, `estimated_criteria: muchos`, esquema, sistema, `materializeFeature` con y sin estimaciones, `attachTicketToFeature`). Vistas en rojo antes de implementar: 12 fallaban y 2 pasaban (el borde 20/900 y el grafo sin estimaciones, que ya se aceptaban).
- `packages/core/src/feature.ts` y `packages/core/src/tickets-yaml.ts`: `estimatedLines` y `estimatedCriteria` opcionales en `FeatureTicket` y `NormalizedTicket`; `leerTicket` los lee como entero no negativo (`EXIT_SCHEMA` ante otro valor) y `renderTicketsYaml` los escribe después de `depends_on` solo cuando están.
- `packages/engine/src/tope-descomposicion.ts` (nuevo): `TOPE_DE_LINEAS_AL_DESCOMPONER = 900` (D-001), `ticketsSobreElTope` y `assertDentroDelTope` (`EXIT_INVARIANT`, lista todos los tickets); exportado desde `packages/engine/src/index.ts`.
- `packages/engine/src/decompose.ts`: la propuesta y `ESQUEMA_DESCOMPOSICION` llevan las dos estimaciones (obligatorias), `proposalToYaml` las copia, `decomposeFeature` rechaza con `exigirEstimacion: true` (D-002) antes de escribir, y `SISTEMA_DESCOMPOSICION` suma la regla 7 sin tocar la 4.
- `packages/engine/src/materialize.ts`: `materializeFeature` rechaza con `exigirEstimacion: false` (D-003) antes de crear el primero.
- Pruebas existentes cambiadas a propósito (D-002): solo las fixtures `PROPUESTA` de `tests/feature-decompose.test.ts` y `tests/features-view.test.ts` ganan `estimated_lines` y `estimated_criteria`; ninguna aserción cambió.
- Fuera de alcance, sin tocar: `.valmen/config.yaml`, `readDecomposition`, la vista de la feature, `renderDecomposition`, R-DIM-002.

## Pruebas

Directorio de ejecución: la raíz del worktree/repositorio (`ValmenHarness`). Requisitos de ambiente: Node 24 y `npm install` hecho; sin red ni servicios.

- `npx vitest run tests/tope-tamano-descomposicion.test.ts` → 14 pruebas en verde (C1–C16).
- `npx vitest run tests/feature-decompose.test.ts tests/features-view.test.ts` → en verde con las fixtures ajustadas (C18).
- `npx vitest run tests/materializar-feature.test.ts tests/anexar-a-feature.test.ts tests/feature-verify.test.ts tests/delegation.test.ts tests/plantilla-y-materializacion.test.ts` → en verde sin cambios (C17).
- `npx tsc --build tsconfig.build.json` → sin salida y código 0 (C19).
- También en verde, por si el cambio los rompía: `tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/plantillas-compactas.test.ts tests/routing.test.ts tests/skills-catalogo-tope.test.ts`.
- Validación manual: ninguna; el cambio no tiene interfaz. Si se quiere ver a mano, `valmen feature decompose <slug>` con un proveedor real debe devolver, por ticket, las dos estimaciones en el `tickets.yaml`.
- Limitación: el cumplimiento real del arquitecto (que estime bien) depende del modelo; las pruebas usan un `callModel` simulado, que es el límite externo.

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-10-24",
    "build_reference": "commit:58011e85138dfdf4ea05949fdb850d68902b37b3",
    "environment": "local, main 58011e85, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-10-24",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar y cerrar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-10-24",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-autonoma sobre una copia del repositorio con el CLI de main: siguiente paso pide E2E, reporte con 6 secciones, jornada en fecha local con UTC ya en 24-oct, parte que anexa journey-closed una sola vez, /api/journeys con la vigente y ?todas=1; salida en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "commit:17c5fd77628907f4b542729c593375bdf032d0b6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-10-24",
    "kind": "automated-test",
    "description": "npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "worktree:sha256:724dfd59212266a1a078a7972bd1d5b84e3d852244d19bda6ee3a55eadc2b4e6",
    "point_id": null,
    "affected_files": [
      "packages/core/src/feature.ts",
      "packages/core/src/tickets-yaml.ts",
      "packages/engine/src/decompose.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/materialize.ts",
      "packages/engine/src/tope-descomposicion.ts",
      "tests/feature-decompose.test.ts",
      "tests/features-view.test.ts",
      "tests/tope-tamano-descomposicion.test.ts"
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
    "date": "2026-10-24",
    "technical_summary": "El arquitecto estima líneas y criterios por ticket; decompose y materialize rechazan tickets sobre 20 criterios o 900 líneas.",
    "functional_summary": "Los tickets demasiado grandes se parten al descomponer y no a mitad de la corrida.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "La propuesta del arquitecto exige las estimaciones; grafos viejos sin ellas siguen materializando."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-10-24",
    "session_reference": null,
    "model": "claude-sonnet-5-5",
    "reasoning_effort": "high",
    "notes": "Sin números: el subagente no ve tokens ni costo; el gasto completo queda en la sesión del orquestador. Solo implementación de este ticket.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente implementación (sonnet) de una corrida orquestada; la sesión no expone sus números de consumo",
    "confidence": "low",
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
    "date": "2026-10-23",
    "at": "2026-10-23T22:43:27.131Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-24T00:08:15.951Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-24T00:11:17.665Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué tope de líneas aplica la descomposición?\",\"eleccion\":\"Constante de 900 líneas en el motor (TOPE_DE_LINEAS_AL_DESCOMPONER), separada de delivery-budget\",\"alternativas\":[\"usar delivery-budget (600)\",\"clave nueva en config.yaml con 900 por defecto\"],\"criterio\":\"La spec pide unas 900 líneas y la skill del proyecto dice lo mismo; delivery-budget mide la entrega real y solo avisa; no se toca .valmen/config.yaml\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s6-descomposicion/spec.md:8-10, .valmen/skills/descomposicion/SKILL.md:14, packages/engine/src/tamano-entrega.ts:1-4\",\"reversion\":\"Cambiar la constante o revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-24T00:11:18.124Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Se acepta un ticket de la propuesta del arquitecto sin estimación?\",\"eleccion\":\"No: el esquema exige las dos estimaciones y decomposeFeature rechaza el ticket que no las trae; las fixtures PROPUESTA de dos archivos de prueba ganan las estimaciones a propósito\",\"alternativas\":[\"estimación opcional: solo se rechaza la que pasa el tope\"],\"criterio\":\"La spec dice DEBE estimar; lo conservador es no aceptar un grafo sin la medida que la compuerta necesita\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s6-descomposicion/spec.md:6-10, tests/feature-decompose.test.ts:78-107, tests/features-view.test.ts:474-492\",\"reversion\":\"Volver a la estimación opcional quitando la exigencia en decomposeFeature y en ESQUEMA_DESCOMPOSICION\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-24T00:11:18.526Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Un tickets.yaml escrito a mano con una estimación sobre el tope se materializa?\",\"eleccion\":\"No: materializeFeature rechaza el ticket estimado sobre el tope antes de escribir; un grafo sin estimaciones se sigue materializando\",\"alternativas\":[\"comprobar solo en decomposeFeature\",\"comprobar en readDecomposition, que también usan delegation y feature verify\"],\"criterio\":\"El escenario pide que no se materialice; comprobarlo en materializeFeature cierra la vía manual sin cambiar delegación ni verify, y conserva los grafos ya escritos\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s6-descomposicion/spec.md:12-15, packages/engine/src/materialize.ts:566-576, packages/engine/src/delegation.ts:113\",\"reversion\":\"Quitar la comprobación de materializeFeature\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-24T00:12:06.860Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-24T00:18:37.043Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan cubre las seis proposiciones con pasos concretos y pruebas asignadas. La compuerta corre antes de escribir en `decomposeFeature` y antes de crear el primer ticket en `materializeFeature`. Las estimaciones se conservan en el modelo, el parseo y el render. Los grafos sin estimaciones no cambian, y las fixtures se ajustan sin tocar ninguna aserción.\",\"planHash\":\"sha256:a6b90efb5a208ed56d91530a033170f5e8d0acf97dda764b9324f8b0b8cd359a\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261024-FEATURE-ENGINE-TOPE-TAMANO-DESCOMPOSICION-20261023-plan-1\",\"receiptStateHash\":\"sha256:b952e599f110d2bae11ad77fe4fc6e095e8bd785f50c6f80fdf754a7c80bb254\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-24T00:18:44.061Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:a6b90efb5a208ed56d91530a033170f5e8d0acf97dda764b9324f8b0b8cd359a."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-24T00:18:44.061Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-24T00:19:04.839Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-24T00:22:39.481Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-24T00:22:42.205Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-24T00:23:11.235Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":628,\"borradas\":1,\"total\":629,\"tope\":600,\"pasaElTope\":true,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:09.499Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:01.606Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:49.924Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:50.235Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:50.557Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:50.741Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:50.917Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:51.124Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:51.309Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
