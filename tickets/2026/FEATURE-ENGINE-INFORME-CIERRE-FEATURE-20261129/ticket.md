---
schema_version: 2
id: FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129
title: Informe de cierre de feature con REVIEW aprobados y QA por comando o en pantalla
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

# FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129

## Solicitud original

Parte del sprint: Las corridas aprueban REVIEW sin pedir nada al PO y lo dejan en el ticket, el PO ratifica en lote por feature y recibe el informe de cierre escrito y citado.
- R-AINF-001: El harness DEBE generar un informe de cierre de feature desde el registro
- R-AINF-002: El informe DEBE listar los análisis y planes que dieron REVIEW y por qué se aprobaron
- R-AINF-003: El informe DEBE separar la QA cerrada por comando de la validación del PO en pantalla
- R-AINF-004: El cierre de la corrida DEBERÍA dejar el informe escrito y citarlo
Depende de: FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE generar un informe de cierre de feature desde el registro El informe DEBE listar los análisis y planes que dieron REVIEW y por qué se aprobaron El informe DEBE separar la QA cerrada por comando de la validación del PO en pantalla El cierre de la corrida DEBERÍA dejar el informe escrito y citarlo
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un subcomando nuevo de solo lectura, `valmen feature report <slug>`, que arma desde el registro el informe de cierre de una feature con cuatro secciones fijas: 1) tickets (en el orden del grafo, con estado), 2) REVIEW aprobados por el agente (cada análisis o plan que dio REVIEW, con ticket, recibo, proposiciones en duda y su puntaje, quién aprobó y el motivo), 3) QA cerrada por comando (ciclos aprobados por política y criterios `test:` marcados) y 4) validación del PO en pantalla (ciclos con confirmación de una persona y criterios `verify: manual`, marcados o pendientes). Además, `valmen delegation finish` de una delegación con feature escribe ese informe en `.valmen/features/<slug>/informe-cierre.md` y cita la ruta en su salida. Fuera de alcance: el informe por jornada (`journey report`, ya cerrado en FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023), la skill que lo entrega, la herramienta MCP y la ratificación (`valmen ratify`).
- Usuario o rol afectado: el PO que ratifica en lote por feature y el orquestador que cierra la corrida.
- Comportamiento actual: no existe un informe por feature. `journey report` agrupa por jornada, no por feature, y su sección de REVIEW sale de los recibos (`packages/engine/src/journey-report.ts:76-90`, `:289`); no lee `### Aprobaciones del agente` ni separa la QA por comando de la del PO. `delegation finish` solo anota los cerrados y los que quedan (`packages/engine/src/delegation.ts:278-324`, `packages/cli/src/delegation.ts:721-760`) y no escribe nada para el PO.
- Comportamiento esperado: `valmen feature report <slug>` imprime las cuatro secciones; un slug sin feature o sin `tickets.yaml` falla con mensaje y código de salida; lo que el registro no tiene se dice «sin dato» o «ninguno», nunca se inventa. `delegation finish` con alcance de feature deja el informe escrito y lo cita; con alcance de lista de tickets o si el informe falla, termina igual que hoy.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la funcionalidad no existe; los datos sí, en el ticket. (1) La sección `### Aprobaciones del agente` vive al final de `## Evidencia` y su formato lo fija `renderEntradaDeAprobacion` (`packages/engine/src/approval-register.ts:78-90`: cabecera `- <fecha> · compuerta <etapa> · etapa <nombre> · recibo <id> · veredicto <approve|review>` y cuatro líneas `aprobó`, `motivo`, `en duda` —`id (valor)` con coma decimal—, `autorización`); el título está en `SECCION_DE_APROBACIONES` (`:36`) y la dependencia solo la escribe, nadie la lee: `grep` de `Aprobaciones del agente` en `packages/` y `tests/` solo da `approval-register.ts` y `tests/registro-aprobacion-agente.test.ts`. (2) La QA vive en el bloque `## QA`, un historial por parejas pendiente→resultado (`packages/core/src/blocks.ts:198-262`); un ciclo aprobado por política lleva `po_confirmation` con la forma `policy:<QAA-…>:<hash>|recibo:<ref>` (`:42-60`) y uno de una persona, sus palabras. (3) Los criterios declaran cómo se verifican: `extractCriteriaSpecs` (`packages/gate/src/dynamic.ts:146`) devuelve por criterio su `command` (`test:`) o `manual`; las casillas las lee `criterionBoxes` (`packages/engine/src/criteria-marks.ts:35`). (4) Los tickets de una feature y su orden salen de `readDecomposition` (`packages/engine/src/materialize.ts:223`) y `ordenDelGrafo` (`packages/engine/src/delegation.ts:326`). (5) El cierre de la corrida es `finishDelegation` (`packages/engine/src/delegation.ts:278`), que el CLI envuelve en `finishDelegated` (`packages/cli/src/delegation.ts:721`, rama en `:908`); hoy no deja nada escrito para la feature.
- Hipótesis pendientes: ninguna que bloquee el plan. Decisiones del agente a registrar con `valmen agent-decision` al planificar: D-001, «QA cerrada por comando» es un ciclo de QA aprobado cuya `po_confirmation` tiene la forma de política (`POLICY_CONFIRMATION_RE`, `packages/core/src/blocks.ts:42`) más los criterios `test:` marcados `[x]`, y «validación del PO en pantalla» es un ciclo aprobado con confirmación humana más los criterios `verify: manual`; D-002, el informe de `delegation finish` va a `.valmen/features/<slug>/informe-cierre.md` (junto a `tickets.yaml`) y se regenera, no se anexa, porque es una vista derivada del registro (reversión: borrar el archivo). Se asume, y una prueba lo fija, que las entradas de la sección tienen siempre las cinco líneas que escribe `renderEntradaDeAprobacion`; una entrada que no se pueda leer se cuenta como «ilegible» y no tumba el informe.
- Consumidores afectados: el dispatcher de `feature` (`packages/cli/src/features.ts:520-560`, mensaje de subcomandos en `:556`) y su ayuda (`packages/cli/src/main.ts:505-506`); la tabla de banderas (`packages/cli/src/command-table.ts:280-310`, `feature.subcomandos`); `finishDelegated` y `finishDelegation`; el índice del motor (`packages/engine/src/index.ts`). Lo consumirá después la skill de la corrida. El MCP y el servidor no cambian.
- Archivos y flujo investigados: `packages/engine/src/approval-register.ts` (formato escrito), `packages/engine/src/journey-report.ts` (modelo del informe por jornada: `SIN_DATO`, `limpio` con `scanSecrets`, `armar…`/`render…` separados; se exportan `limpio`, `SIN_DATO` para reutilizarlos, sin cambiar su comportamiento), `packages/cli/src/journey-report.ts` (forma del comando: valida el id, `withAccessMode("ask", …)`, `toFailure`), `packages/engine/src/delegation.ts`, `packages/cli/src/delegation.ts`, `packages/cli/src/features.ts`, `packages/core/src/blocks.ts`, `packages/gate/src/dynamic.ts`, `packages/engine/src/criteria-marks.ts`, `tests/delegacion-cierre-corrida.test.ts` (fija la salida de `delegation finish`), `tests/registro-aprobacion-agente.test.ts`.
- Riesgos y compatibilidad: el comando es nuevo y de solo lectura; el único efecto de escritura es el archivo derivado del cierre, fuera de los bloques append-only del ticket y de los hashes de análisis y plan. `delegation finish` no puede fallar por el informe (es un DEBERÍA): se envuelve y el fallo se dice en la salida; las líneas que la prueba `tests/delegacion-cierre-corrida.test.ts` fija se conservan y el informe se añade como línea nueva al final. Tickets previos a la dependencia no tienen la sección: dicen «sin dato». El texto del registro puede traer un secreto: todo texto libre pasa por `limpio`. Un informe de una feature grande es largo y no se acota. Sin tabla de columnas fijas: el informe es texto para leer, y una línea por hecho para poder citarlo.
- Impactos de sync, migración, Docker o despliegue: ninguno; es un comando de solo lectura del CLI del harness y un archivo derivado en el registro, sin sincronización, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan): Juan David Andrade, 2026-11-29, por AskUserQuestion: «Apruebo el plan (Recomendado)»; el revisor no pudo decidir el REVIEW (mismo modelo que el productor).
- Pasos ordenados:
  1. Pruebas primero (rojo): crear `tests/informe-cierre-feature.test.ts` con un caso por regla (C1 a C13, C16 a C18), fixtures de feature con `tickets.yaml` y tickets con `### Aprobaciones del agente` (formato de `renderEntradaDeAprobacion`, `packages/engine/src/approval-register.ts:78`) y ciclos de `## QA`; verlas fallar sin el código. (C1 a C13, C16 a C18)
  2. Crear `packages/engine/src/feature-report.ts` con `leerAprobacionesDelAgente(textoTicket)` (parsea la sección `SECCION_DE_APROBACIONES`; una entrada que no se lee cuenta como «ilegible» y no tumba) y `armarInformeDeFeature(paths, slug)` que usa `readDecomposition` y `ordenDelGrafo` (`packages/engine/src/delegation.ts:326`) para los tickets y su estado, `extractCriteriaSpecs` (`packages/gate/src/dynamic.ts:146`) y `criterionBoxes` (`packages/engine/src/criteria-marks.ts:35`) para los criterios `test:` y `manual`, y los ciclos de `## QA` (`packages/core/src/blocks.ts:198-262`) clasificados con `POLICY_CONFIRMATION_RE` (`:42`). (C2 a C8)
  3. En el mismo archivo, `renderInformeDeFeature(informe)`: cuatro secciones fijas (tickets, REVIEW aprobados por el agente, QA cerrada por comando, validación del PO en pantalla), una línea por hecho, «sin dato» o «ninguno» cuando falta, y todo texto libre pasa por `limpio` y `SIN_DATO` de `packages/engine/src/journey-report.ts` (se exportan sin cambiar su comportamiento). (C2 a C9)
  4. Crear `escribirInformeDeCierre(paths, slug)` en el mismo archivo: regenera (no anexa) `.valmen/features/<slug>/informe-cierre.md` junto a `tickets.yaml` y devuelve la ruta. (C10)
  5. Añadir el subcomando `report` (alias `informe`) al dispatcher de `runFeature` en `packages/cli/src/features.ts:520` con `featureReport`: solo lectura, valida el slug, falla con mensaje y código de salida si no hay feature o `tickets.yaml`; actualizar el mensaje de subcomandos (`:556`), la ayuda (`packages/cli/src/main.ts:505`) y `feature.subcomandos` de `packages/cli/src/command-table.ts:280`. (C1, C11)
  6. Cablear `finishDelegated` (`packages/cli/src/delegation.ts:721`): con `delegation.scope.feature` no nulo llama `escribirInformeDeCierre` envuelto en try/catch y añade al final de la salida una línea con la ruta o con el fallo; con alcance de lista de tickets no la escribe. Las líneas existentes que fija `tests/delegacion-cierre-corrida.test.ts` no cambian. (C12, C13)
  7. Exportar el módulo desde `packages/engine/src/index.ts`, correr `npx tsc`, pasar el rojo a verde y correr las regresiones por comando tocado: `tests/delegacion-cierre-corrida.test.ts` (`delegation finish`), `tests/jornada-reporte.test.ts` (`journey report`) y `tests/registro-aprobacion-agente.test.ts`. Una prueba existente en rojo no se edita: se detiene y se reporta. (C14, C15)
- Impactos declarados: ninguno. Sincronización, migración y contenedores no aplican: es un comando de solo lectura del CLI y un archivo derivado en `.valmen/features/<slug>/`, sin datos sincronizados, esquemas, imágenes ni despliegue.
- Tamaño previsto: unas 600 líneas (170 de producción, 430 de pruebas), 18 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit; el comando es nuevo y el archivo `informe-cierre.md` es una vista derivada que se borra sin pérdida, porque el registro conserva todos los datos. `delegation finish` vuelve a su salida anterior al quitar la llamada de `finishDelegated`.

Decisiones del agente a registrar con `valmen agent-decision`: D-001, «QA cerrada por comando» es un ciclo aprobado cuya `po_confirmation` tiene la forma de política más los criterios `test:` marcados, y «validación del PO en pantalla» es un ciclo aprobado con confirmación humana más los criterios `verify: manual`; D-002, el informe va a `.valmen/features/<slug>/informe-cierre.md` y se regenera.

## Criterios de aceptación

- [x] C1: `valmen feature report <slug>` imprime el informe de una feature con código de salida 0
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C2: la sección de tickets los lista en el orden del grafo, cada uno con su estado
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C3: la sección de REVIEW lista cada entrada de `### Aprobaciones del agente` con veredicto review, con su ticket, recibo, etapa y aprobador
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C4: cada entrada de REVIEW muestra el motivo de la aprobación
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C16: cada entrada de REVIEW muestra sus proposiciones en duda con su puntaje
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C5: una aprobación con veredicto approve no aparece en la sección de REVIEW
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C6: la sección de QA por comando lista los ciclos aprobados por política con sus criterios `test:` marcados
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C7: la sección de validación del PO lista los ciclos aprobados con confirmación de una persona, sin los de política
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C8: la sección de validación del PO lista cada criterio `verify: manual` con su estado de marca
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C9: un ticket sin la sección de aprobaciones se informa «sin dato» en la sección de REVIEW
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C17: una entrada de aprobaciones que no se puede leer se cuenta como ilegible sin tumbar el informe
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C10: un secreto en el texto del registro no aparece en el informe
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C11: un slug sin feature registrada falla con mensaje y código de salida distinto de 0
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C12: `delegation finish` de una delegación con feature escribe `.valmen/features/<slug>/informe-cierre.md` citando su ruta
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C13: `delegation finish` de una delegación con lista de tickets termina igual que hoy
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C18: `delegation finish` con el informe fallando termina como hoy, con el fallo dicho en su salida
      <!-- test: npx vitest run tests/informe-cierre-feature.test.ts -->
- [x] C14: `delegation finish` conserva las líneas de salida que ya fijaba su prueba
      <!-- test: npx vitest run tests/delegacion-cierre-corrida.test.ts -->
- [x] C15: `journey report` conserva su comportamiento anterior
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "El informe clasifica mal la QA de delegación y omite REVIEW",
    "status": "closed",
    "severity": "normal",
    "actual": "feature-report.ts:181 clasifica por la forma de po_confirmation: una QA cerrada por delegation close con todos los criterios test sale como validación en pantalla; solo lee Aprobaciones del agente, así que omite los REVIEW decididos por una persona con gate-decide",
    "expected": "Un ticket con todos sus criterios test y QA cerrada por delegación o política va a QA por comando; los REVIEW resueltos por una persona aparecen con su motivo y quién decidió",
    "evidence": [
      "EVIDENCE-005"
    ],
    "affected_files": [
      "packages/engine/src/feature-report.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
    "title": "Falló una prueba del PO",
    "status": "closed",
    "severity": "normal",
    "actual": "Corregir todo ahora (Recomendado)",
    "expected": "La prueba del guion pasa.",
    "evidence": [],
    "affected_files": [],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

- `packages/engine/src/feature-report.ts` (nuevo): `leerAprobacionesDelAgente`, `armarInformeDeFeature`, `renderInformeDeFeature`, `escribirInformeDeCierre`; todo texto libre pasa por `limpio` (ahora exportado de `journey-report.ts`, sin cambiar su comportamiento).
- `packages/cli/src/features.ts`: subcomando `feature report` (alias `informe`), de solo lectura; ayuda en `main.ts` y `feature.subcomandos` en `command-table.ts`.
- `packages/cli/src/delegation.ts`: `finishDelegated` escribe el informe cuando la delegación es de feature, envuelto en try/catch; la salida añade una línea al final con la ruta o con el fallo.
- Pruebas: `tests/informe-cierre-feature.test.ts` (22 casos, vistos en rojo antes por módulo ausente).
- Corrección de la revisión final (a): `feature-report.ts` clasificaba la QA solo por la forma `policy:`, y una QA cerrada por `delegation close` (palabras «— delegación DEL-… del PO») dejaba un ticket de motor con criterios todos `test:` en «Validación del PO en pantalla». Ahora van a «QA cerrada por comando» las confirmaciones de política o de delegación de un ticket con criterios `test:` y sin `verify: manual`; «en pantalla» queda para la confirmación de una persona o los tickets con criterios manuales. Ajusta D-001 con una `agent-decision` nueva.
- Corrección (b): el informe también lee los recibos (`readReceipts`) y lista los REVIEW aprobados por una persona con `gate-decide` (`humanDecision` approve), con su motivo, quién decidió y sus proposiciones en duda; cada entrada se rotula «aprobó el agente» o «aprobó una persona» (R-AINF-002). Un rechazo no se lista y un recibo ya citado en la sección no se repite.
- Pruebas nuevas (rojo antes, verde después): delegación con criterios test a QA por comando, tickets manuales siguen en pantalla, REVIEW de persona listado y rotulado, rechazo no listado. Total 27 casos.

## Pruebas

- Directorio: la raíz del repositorio (worktree del ticket). Requisitos: Node 24 y `npm install` hecho; sin red.
- `npx vitest run tests/informe-cierre-feature.test.ts` — esperado: 27 pruebas en verde.
- `npx vitest run tests/delegacion-cierre-corrida.test.ts` — esperado: 16 en verde (regresión de `delegation finish`).
- `npx vitest run tests/jornada-reporte.test.ts` — esperado: 16 en verde (regresión de `journey report`).
- `npx vitest run tests/registro-aprobacion-agente.test.ts` — esperado: 16 en verde.
- Tipos: `npx tsc --build tsconfig.build.json` sin errores.
- Validación manual: `valmen feature report <slug>` sobre una feature con tickets; debe imprimir las cuatro secciones.

- Resultado del PO: falló — «Corregir todo ahora (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-30)

- Resultado del PO: pasaron — «Puedes probar ratificar y cerrar tu» (Juan David Andrade, Mission Control, 2026-11-30)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:a527a00569f3d69e9d32ef0d01041f65604943a13d57ae8032b33969aadc47cd",
    "environment": "revisión final Opus sobre main",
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
    "result": "failed",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "Hallazgos de la revisión final de la feature: puntos abiertos del ticket"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:42220997011d862b1e9af3012a8d314898afcc1447ba310a8364afd4cc11c941",
    "environment": "checkout principal, main",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-004",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Puedes probar ratificar y cerrar tu",
    "not_covered": []
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de aprobacion-autonoma-informada en rojo: `npx vitest run`",
    "reference": "commit:0490f92106210783e59afca8d37ef189a3131d89",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de aprobacion-autonoma-informada en verde: `npx vitest run`",
    "reference": "commit:0c7752f4ca43b955673c337cf83c5f1d9ccaff2d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-30",
    "kind": "x-e2e-sprint",
    "description": "E2E S2 sobre el registro real, sin pantalla: valmen ratify --feature aprobacion-autonoma-informada lista por ticket las decisiones y aprobaciones pendientes con su motivo y los puntajes en duda (EVENT-007 de RATIFY, D-001..D-003); valmen feature report aprobacion-autonoma-informada imprime tickets, REVIEW aprobados por el agente (sin dato donde lo decidió el PO), QA por comando y validación en pantalla (C14 de DECISION, manual y pendiente); resume de un ticket fuera de delegación sigue nombrando review-agent (tests/politica-por-defecto.test.ts:223 en verde en la suite).",
    "reference": "commit:0c7752f4ca43b955673c337cf83c5f1d9ccaff2d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de aprobacion-autonoma-informada en verde: `npx vitest run`",
    "reference": "commit:32e3d2c1679560abe07207775d81b11878d108b0",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "Las 19 suites de la feature: 467 de 467 en verde; suite completa 6617 en verde en 32e3d2c1",
    "reference": "worktree:sha256:42220997011d862b1e9af3012a8d314898afcc1447ba310a8364afd4cc11c941",
    "point_id": "POINT-001"
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-30",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
  },
  {
    "id": "RETEST-002",
    "date": "2026-11-30",
    "point_id": "POINT-002",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-30",
    "technical_summary": "valmen feature report <slug> arma el informe de cierre: REVIEW aprobados por el agente o por una persona con su motivo, QA por comando y validación en pantalla; delegation finish lo escribe en .valmen/features/<slug>/informe-cierre.md",
    "functional_summary": "El PO recibe al cerrar la feature qué REVIEW se aprobaron y por qué, y qué tickets se probaron por comando o le toca validar en pantalla",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: harness local, sin migración ni despliegue"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión que atendió varios tickets de la delegación; sin números por ticket para no repartir a ojo un costo que no se midió por ticket. Sin transcripción utilizable en el registro de fases.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:sesión de Claude Code por delegación DEL-20261129-004",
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
    "date": "2026-11-29",
    "at": "2026-11-29T21:44:14.360Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T04:04:23.897Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T04:09:54.850Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129-analysis-1, canal cli, decidida 2026-11-30T04:09:54.846Z): causa_especifica=0.895 queda a 0,005 del umbral y el diagnóstico nombra la causa con ruta:línea; el revisor no pudo decidir (mismo modelo que el productor). El PO lo aprueba por AskUserQuestion: «Apruebo el análisis (Recomendado)»."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T04:10:45.671Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T04:14:58.160Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo distingue el informe la QA cerrada por comando de la validación del PO en pantalla?\",\"eleccion\":\"Por comando: ciclo de QA aprobado con po_confirmation en forma de política y criterios test: marcados. En pantalla: ciclo aprobado con confirmación humana y criterios verify: manual.\",\"alternativas\":[\"Leer solo las anotaciones de los criterios; leer solo el actor del ciclo\"],\"criterio\":\"Ambas señales ya viven en el registro y juntas no confunden un ticket mixto\",\"fuente\":\"packages/core/src/blocks.ts (POLICY_CONFIRMATION_RE)\",\"reversion\":\"Cambiar la clasificación en el informe; no toca datos del registro\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T04:15:02.459Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Dónde queda el informe de cierre y se anexa o se regenera?\",\"eleccion\":\"En .valmen/features/<slug>/informe-cierre.md, regenerado en cada corrida de delegation finish\",\"alternativas\":[\"Anexarlo al feature.md; versionarlo con fecha\"],\"criterio\":\"Es una proyección del registro, no un bloque append-only: regenerarlo evita copias divergentes\",\"fuente\":\"AGENTS.md, Invariantes de operación 5\",\"reversion\":\"Borrar el archivo; se vuelve a generar desde el registro\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T04:15:52.589Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129-plan-1, canal cli, decidida 2026-11-30T04:15:52.567Z): Ninguna proposición bajo 0,5: criterio_04, criterio_05 y criterio_06 en 0,79; criterio_03, criterio_08, criterio_16, cubre_todos_los_criterios y corresponde_a_la_investigacion en 0,86; criterio_01, criterio_02, criterio_07, criterio_09 y compatibilidad_hacia_atras en 0,895; clasificacion 0,80. Son detalle de redacción: cada criterio declara su prueba por comando. El revisor no pudo decidir (mismo modelo que el productor); el PO lo aprueba por AskUserQuestion: «Apruebo el plan (Recomendado)»."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T04:15:57.007Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:61d3ad0dad5cbc247900fda47b07663a31a4adbfde49fb9c3dd03c91e65e459f\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T04:16:00.807Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:61d3ad0dad5cbc247900fda47b07663a31a4adbfde49fb9c3dd03c91e65e459f."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T04:16:00.807Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T04:19:41.900Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T04:20:38.069Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-30T04:20:52.032Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":757,\"borradas\":3,\"total\":760,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/delegation.ts\",\"packages/cli/src/features.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/feature-report.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-report.ts\",\"tests/informe-cierre-feature.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-30T04:43:06.079Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T05:05:27.836Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T05:05:44.060Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:41.629Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:51.862Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:52.119Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:52.385Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:58.266Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:58.827Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado failed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:59.392Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T05:18:25.312Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T05:21:23.356Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué ciclo de QA va a «QA cerrada por comando» cuando lo cerró una delegación y no una política?\",\"eleccion\":\"Por comando: ciclo aprobado cuya confirmación es de política (policy:) o de delegación (— delegación DEL-… del PO) en un ticket con todos sus criterios test: y ninguno verify: manual. En pantalla: confirmación de una persona, o un ticket con criterios verify: manual. Los REVIEW resueltos por una persona con gate-decide se listan como «aprobó una persona», distintos de «aprobó el agente». Ajusta D-001, que clasificaba solo por la forma policy:.\",\"alternativas\":[\"Clasificar solo por la forma de po_confirmation (dejaba los tickets de motor cerrados por delegation close en pantalla); leer el actor del evento\"],\"criterio\":\"R-AINF-003: cerrado por comando es todos test: más ciclo aprobado; R-AINF-002: cada REVIEW resuelto, sin importar quién\",\"fuente\":\".valmen/features/aprobacion-autonoma-informada/spec/a3-informe/spec.md:12\",\"reversion\":\"Volver a clasificar solo por parsePolicyConfirmation en packages/engine/src/feature-report.ts; no toca datos del registro\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-30",
    "at": "2026-11-30T05:21:27.582Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-30",
    "at": "2026-11-30T05:21:42.101Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":161,\"borradas\":13,\"total\":174,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/feature-report.ts\",\"tests/informe-cierre-feature.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-30",
    "at": "2026-11-30T05:28:52.775Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:00.845Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Puedes probar ratificar y cerrar tu\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:34.759Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:35.087Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:36.189Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:36.718Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:37.241Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:37.777Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:38.332Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:38.874Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:39.407Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:39.936Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:40.456Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:40.994Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:41.538Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:42.064Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:42.626Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:14.026Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:14.358Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:14.619Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-048",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:14.886Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
