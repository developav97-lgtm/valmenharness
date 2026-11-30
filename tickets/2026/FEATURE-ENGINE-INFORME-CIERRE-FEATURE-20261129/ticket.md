---
schema_version: 2
id: FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129
title: Informe de cierre de feature con REVIEW aprobados y QA por comando o en pantalla
type: FEATURE
module: ENGINE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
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

- [ ] R-AINF-001: El harness DEBE generar un informe de cierre de feature desde el registro
- [ ] R-AINF-002: El informe DEBE listar los análisis y planes que dieron REVIEW y por qué se aprobaron
- [ ] R-AINF-003: El informe DEBE separar la QA cerrada por comando de la validación del PO en pantalla
- [ ] R-AINF-004: El cierre de la corrida DEBERÍA dejar el informe escrito y citarlo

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
  }
]
```
