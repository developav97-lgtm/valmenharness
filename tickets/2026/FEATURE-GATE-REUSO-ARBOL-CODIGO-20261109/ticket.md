---
schema_version: 2
id: FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109
title: El gate reutiliza un qa-mechanical aprobado sobre el mismo árbol y comandos
type: FEATURE
module: GATE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109

## Solicitud original

Parte del sprint: El gate reutiliza una corrida aprobada sobre el mismo árbol, la jornada pide la suite y el E2E al cerrar cada sprint y al final de la feature, y el E2E por ticket corre solo si se declara.
- R-QAG-003: El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código
Depende de: FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109, IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-QAG-003: lo cubre FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109 (El recibo guarda el árbol de código y el recibo del que se reutiliza)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el uso, dentro de `runGate` (`packages/engine/src/gate.ts:518`), del esquema que dejó
  FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109 (`hashReuseKey`, `esReutilizable`, `describirReuso`,
  `reuseKey`, `reusedFrom` en `packages/gate/src/receipt.ts:35-49`, `:254-256`, `:662-709`):
  calcular la huella antes de correr, buscar un recibo `qa-mechanical` reutilizable en los recibos
  de **todos** los tickets, saltarse la preparación y los comandos si lo hay, y escribir un recibo
  que cite su origen. Solo la compuerta `qa-mechanical`; `analysis`, `plan` y `code-review` no
  cambian.
- Usuario o rol afectado: el agente (o la persona) que corre `valmen gate qa-mechanical` o
  `evaluar_compuerta`, y quien audita el recibo; ninguna pantalla cambia.
- Comportamiento actual: cada `valmen gate qa-mechanical` vuelve a correr la preparación del
  ambiente y todos los comandos de los criterios, aunque el código y los comandos sean los mismos
  que ya aprobaron. Pasa siempre que solo cambia `ticket.md` (marcar un criterio, escribir
  `## Pruebas`), porque la entrega exige un recibo con el `stateHash` del texto vigente
  (`packages/engine/src/transition.ts:242-248`), y pasa entre tickets que integran el mismo árbol.
  Ningún recibo escrito hoy trae `reuseKey`: el motor no la calcula.
- Comportamiento esperado: si hay un recibo `qa-mechanical` en `approve` —de este ticket o de
  otro— con la misma huella (árbol de código sin `tickets/` ni `.valmen/`, mismo conjunto de
  comandos y misma preparación), la compuerta no corre ningún comando y escribe un recibo nuevo
  con el estado vigente del ticket, `reusedFrom` y la frase «reutilizado de <recibo>, árbol
  <huella>». Un recibo en `review` o `block`, otro árbol u otros comandos hacen correr los comandos
  como hoy. Todo recibo `qa-mechanical` que corra comandos sobre un repositorio git guarda su
  `reuseKey` para poder servir de origen.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - `runGate` no calcula ni consulta ninguna huella de reutilización: toma el árbol antes de correr
    (`packages/engine/src/gate.ts:849`, `tomarArbol` en `:454-463`), corre la preparación
    (`:855-858`, `runTestSetup` de `packages/engine/src/test-setup.ts:34`) y luego los comandos con
    `evaluateGate` (`packages/engine/src/gate.ts:916`, que llega a `evaluateWithCommands` en
    `packages/engine/src/evaluators.ts:290` y `packages/gate-command/src/command.ts:484`). El
    recibo se arma en `packages/engine/src/gate.ts:1109-1161` con `testedTree` (`:1135`) pero sin
    `reuseKey` ni `reusedFrom`: los campos existen en el tipo y en `buildReceipt`
    (`packages/gate/src/receipt.ts:545-546`) y nadie los pasa.
  - El aviso de repetición (`packages/engine/src/gate.ts:646-651`) excluye a propósito el
    evaluador `command` (`:651`) y compara `stateHash`, que cambia con cada línea del ticket: no
    sirve para reconocer «mismo código, mismos comandos» (D1 opción A descartada en
    `.valmen/features/pruebas-por-nivel/design.md:5`).
  - Los recibos se leen por ticket (`readReceipts`, `packages/engine/src/receipts.ts:44-55`, ruta
    `.valmen/receipts/<ticket>.jsonl` en `:33-35`): no hay lector que recorra los de todos los
    tickets, que es lo que pide «de este ticket o de otro» (R-QAG-003). Hoy son 274 archivos y
    16 MB en `.valmen/receipts/`.
  - La lista de comandos que corre la compuerta ya está armada antes del árbol: `comandos`
    (`packages/engine/src/gate.ts:769-800`, de `commandChecksFor`), y la preparación declarada se
    lee sin correrla con `testSetupConfig` (`packages/engine/src/discovery.ts:238`) y su rechazo con
    `testSetupRefusal` (`packages/adapter/src/config.ts:722`). Con eso y `arbolAntes.arbol.registro.hash`
    se arma la entrada de `hashReuseKey` sin ejecutar nada.
- Hipótesis pendientes (las decide el agente con `valmen agent-decision`; no bloquean):
  - D-001: un recibo reutilizado responde con valor 1 cada proposición `criterio_NN` de **este**
    ticket y pasa por `decide` como cualquier corrida. Es correcto porque la huella iguala el
    conjunto de comandos (sin orden ni duplicados, `packages/gate/src/receipt.ts:662-677`) y el
    origen aprobó con todos pasando; así el recibo lleva las descripciones de los criterios de este
    ticket, que es lo que lee `markFromReceipt` (`packages/engine/src/criteria-marks.ts:182-209`).
    No copia `commandResults` del origen: no corrió nada, y fingir resultados con otros
    `propositionId` sería un recibo que dice algo que no pasó; la evidencia queda en el recibo de
    origen que cita `reusedFrom`.
  - D-002: un recibo cuyo árbol cambió mientras corrían los comandos (nota de
    `packages/engine/src/gate.ts:1054-1065`) no guarda `reuseKey`: lo que aprobó no es un árbol
    estable y la entrega ya lo rechaza (`packages/engine/src/arbol-probado.ts:264`). Opción
    conservadora.
  - D-003: no se reutiliza cuando la corrida trae `options.checks` inyectados (la huella se arma de
    `comandos`, no de lo que correría), cuando la preparación declarada está rechazada por esquema
    (la corrida terminaría en `review`) ni cuando se da `--force-reason`: ese motivo es la salida
    para volver a correr a propósito, y queda en `forced` con el recibo que se pudo reutilizar.
  - D-004: el lector de todos los recibos filtra por texto (`includes(reuseKey)`) antes de parsear
    cada archivo, para no parsear 16 MB en cada compuerta; entre varios candidatos gana el de
    `decidedAt` más reciente.
- Consumidores afectados:
  - `exigirVerificacionMecanica` (`packages/engine/src/transition.ts:226-265`): exige `stateHash`
    vigente, `testedTree` vigente y outcome distinto de `block`. El recibo reutilizado se arma con
    el estado actual y con `arbolAntes` (que tiene el mismo hash que el origen, porque el árbol
    entra en la huella), así que la entrega lo acepta igual.
  - `markFromReceipt` (`packages/engine/src/criteria-marks.ts:182`) al cerrar
    (`packages/engine/src/append.ts:1228-1243`): ve proposiciones `criterio_NN` en `approve` con
    las descripciones de este ticket (D-001).
  - `motivoDeArbolNoVigente` (`packages/engine/src/arbol-probado.ts:226`), `computeNextStep`
    (`packages/engine/src/next-step.ts:454-501`), `veredictoDeCompuerta`
    (`packages/engine/src/receipts.ts:125`) y `approval-eligibility.ts:142-152`: leen outcome y
    árbol; sin cambio.
  - `precision.ts:58` clasifica como `command` todo recibo con `model === null`: el reutilizado
    también lo es.
  - El informe de la compuerta (`packages/engine/src/gate.ts:1281-1380`) y `summarizeReceipt`
    (`packages/gate/src/receipt.ts:697-709`, que ya agrega la frase si hay `reusedFrom`).
  - `evaluar_compuerta` (MCP) y `valmen gate` pasan por `runGate`: heredan el cambio sin tocarse.
- Archivos y flujo investigados: `packages/engine/src/gate.ts:430-1400`,
  `packages/gate/src/receipt.ts`, `packages/gate/src/definitions.ts:360-395`,
  `packages/gate/src/dynamic.ts:329-420` y `:660-700`, `packages/gate-command/src/command.ts:42-120`
  y `:390-610`, `packages/engine/src/evaluators.ts:280-340`, `packages/engine/src/receipts.ts`,
  `packages/engine/src/test-setup.ts`, `packages/engine/src/arbol-probado.ts`,
  `packages/engine/src/transition.ts:215-265`, `packages/engine/src/criteria-marks.ts:175-210`,
  `packages/engine/src/append.ts:1225-1245`, `tests/arbol-probado.test.ts` (laboratorio git en
  `:53-128`), `tests/recibo-reuso-esquema.test.ts`, `tests/comando-unico-ngtest.test.ts`,
  `.valmen/features/pruebas-por-nivel/{design.md,spec/p1-gate/spec.md,tickets.yaml}` y el ticket
  FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109 (D-001, D-002). `buscar_memoria` («qa-mechanical
  reutiliza recibo aprobado mismo árbol de código comandos») no devolvió nada sobre reutilización.
- Riesgos y compatibilidad:
  - Un falso «reutilizado» entregaría código sin probar: se mitiga con la huella completa (árbol +
    comandos + preparación), con `esReutilizable` (solo `approve` sin decisión humana ni
    `noAplica`) y con D-002 y D-003.
  - Los recibos ya escritos no traen `reuseKey` y nunca se reutilizan; el registro sigue
    append-only y `RECEIPT_VERSION` no sube.
  - Fuera de un repositorio git no hay árbol, no hay huella y los comandos corren siempre: las
    pruebas existentes de la compuerta usan laboratorios sin git (`tests/gate-mecanico.test.ts`,
    `tests/preparacion-ambiente.test.ts`, `tests/compuerta-repetida.test.ts`) y no cambian.
  - Las pruebas con laboratorio git (`tests/arbol-probado.test.ts`, `tests/code-review*.test.ts`)
    corren `qa-mechanical` una vez por laboratorio; si alguna se pone en rojo, se detiene y se
    reporta.
  - En un worktree solo se ven los recibos commiteados de otros tickets más los propios: reutiliza
    menos, nunca de más.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambio del motor del harness
  (`@valmen/engine`), sin datos de proyecto sincronizados, sin migración, sin contenedores ni
  despliegue.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra la transición `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar, junto con las decisiones del agente D-001 a D-004 registradas con `valmen agent-decision`.
- Alcance y exclusiones: `packages/engine/src/gate.ts` (solo el camino de `qa-mechanical` dentro de `runGate` y su informe), un módulo nuevo `packages/engine/src/reuso-arbol.ts` y un archivo de pruebas nuevo `tests/gate-reuso-arbol.test.ts`. No se toca `packages/gate/src/receipt.ts` (el esquema ya está integrado), ni `packages/gate-command/`, ni `code-review.ts`, ni las compuertas `analysis` y `plan`, ni `transition.ts`, ni `RECEIPT_VERSION`, ni la CLI ni el MCP (heredan el cambio por `runGate`), ni ninguna prueba existente.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/gate-reuso-arbol.test.ts` con un laboratorio git como el de `tests/arbol-probado.test.ts:53-128` (ticket en `in_progress`, `.valmen/config.yaml` con `test-commands: [node]`) y criterios `node -e "…"` que anexan una línea a `.valmen/invocaciones.log` —`.valmen/` no entra en el árbol, así que contar invocaciones no cambia la huella— y leen `.valmen/modo` para pasar, fallar o agotar `test-timeout`. Un `describe` «R-QAG-003: se reutiliza» con los casos de C1 a C5, C10 y C13, y un `it.each` «R-QAG-003: se vuelve a correr» con la tabla de C6, C7, C8, C9, C11 y C15; C12 y C14 como casos propios. Correr `npx vitest run tests/gate-reuso-arbol.test.ts` y observar el rojo. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12, C13, C14, C15)
  2. Crear `packages/engine/src/reuso-arbol.ts` con `huellaDeReuso(arbol: string, comandos: readonly CommandCheckSpec[], preparacion: readonly string[]): string`, que llama a `hashReuseKey` de `@valmen/gate`, y `buscarReciboReutilizable(paths: RegistryPaths, huella: string): GateReceipt | undefined`, que recorre `.valmen/receipts/*.jsonl` con `readdirSync`, descarta por texto el archivo que no contiene la huella, parsea el resto con `readReceipts` (`packages/engine/src/receipts.ts:44`), colapsa con `currentReceipts` (`:70`), filtra con `esReutilizable` y la huella igual, y devuelve el de `decidedAt` más reciente (D-004). (C1, C5, C6, C7, C8, C9)
  3. En `runGate` (`packages/engine/src/gate.ts`), justo después de `arbolAntes` (`:849`): calcular `huella` solo si `definition.commandPropositions === true`, `!soloManual`, `options.checks === undefined`, `arbolAntes.arbol !== null` y la preparación de `testSetupConfig` no está rechazada por `testSetupRefusal` con `allowedSchemas` (D-003); con la huella, `candidato = buscarReciboReutilizable(paths, huella)` y `origen = candidato` solo si `motivoDeForzado === ""`. (C1, C5, C6, C7, C8, C9, C11, C15)
  4. En el mismo archivo, `preparacion` (`:855-858`) no corre `runTestSetup` cuando hay `origen`. (C10)
  5. En la rama de evaluación (`:912-1007`), cuando hay `origen` no se llama a `evaluateGate`: `evaluation = { evaluator: "command", answers: comandos.map((c) => ({ id: c.propositionId, kind: "noul", value: 1 })), model: null, usage: { inputTokens: 0, outputTokens: 0, costUsd: 0 }, latencyMs: 0 }`, sin `commandResults` (D-001), y sigue igual por umbrales y `decide` (`:985`). (C1, C4, C5)
  6. En las notas del árbol (`:1042-1067`), guardar si el árbol cambió durante los comandos o no se pudo recalcular; en `buildReceipt` (`:1109-1161`) pasar `reuseKey: huella` solo si hay huella y el árbol no cambió (D-002), y `reusedFrom: { receiptId: origen.id, ticketId: origen.subject.id, reuseKey: huella, treeHash: arbolAntes.arbol.registro.hash }` solo si hay `origen`, más una nota «resultado reutilizado de <id> (<ticket>): mismo árbol y mismos comandos; no se corrió ningún comando ni la preparación del ambiente». Con `motivoDeForzado` y `candidato`, `forced: { reason, receiptId: candidato.id }` si `forzado` (`:665`) no vino ya de la repetición. (C2, C12, C13, C14)
  7. En el informe (`:1281-1290`), si el recibo trae `reusedFrom`, una línea con `describirReuso(receipt.reusedFrom)` en la sección de evaluación; `summarizeReceipt` ya la agrega a la línea del recibo (`packages/gate/src/receipt.ts:708`). (C3)
  8. Verde y regresión, sin editar ninguna prueba existente: `npx vitest run tests/gate-reuso-arbol.test.ts`, luego `npx vitest run tests/arbol-probado.test.ts tests/gate-mecanico.test.ts tests/preparacion-ambiente.test.ts tests/compuerta-repetida.test.ts tests/comando-unico-ngtest.test.ts tests/recibo-reuso-esquema.test.ts`, `npx vitest run tests/code-review.test.ts tests/code-review-exigida.test.ts tests/code-review-exigida-entregas.test.ts tests/delegation.test.ts tests/next-step.test.ts` y `npx tsc --build tsconfig.build.json`. Si una prueba existente se pone en rojo, se detiene y se reporta en el ticket. (C16, C17, C18)
  9. Entrega: `valmen gate qa-mechanical --id FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 --evaluator command`, contrato en `## Pruebas`, criterios marcados, `valmen add-ai-usage`, `valmen secrets` y commit WIP en la rama del worktree con `git add` explícito de `packages/engine/src/gate.ts`, `packages/engine/src/reuso-arbol.ts`, `tests/gate-reuso-arbol.test.ts`, el ticket y sus recibos (sin `tickets/index.md`).
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados ni clientes por actualizar, no hay orden de migración ni reversión de esquema, y no hay imagen que publicar; los recibos ya escritos en `.valmen/receipts/` no se reescriben y, sin `reuseKey`, nunca se reutilizan.
- Tamaño previsto: unas 520 líneas (130 de producción, 390 de pruebas), 18 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit del ticket (`packages/engine/src/gate.ts`, `packages/engine/src/reuso-arbol.ts` y la prueba nueva). La compuerta vuelve a correr siempre los comandos; los recibos que ya guardaron `reuseKey` o `reusedFrom` siguen siendo válidos (campos opcionales del esquema) y no hay datos que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: Tras un `approve` de `qa-mechanical` y un cambio solo en `ticket.md`, la segunda corrida no ejecuta ningún comando (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C2: El recibo de una corrida reutilizada cita en `reusedFrom` el recibo de origen (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C3: La salida de una corrida reutilizada contiene «reutilizado de <recibo>, árbol <huella>» (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C4: Con el recibo reutilizado como último de `qa-mechanical`, la transición a `awaiting_user_tests` se acepta (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C5: Un `approve` de `qa-mechanical` de otro ticket con la misma huella se reutiliza sin ejecutar comandos (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C6: Tras un recibo en `review` por falla del entorno sobre el mismo árbol, la corrida siguiente vuelve a ejecutar los comandos (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C7: Tras un recibo en `block` sobre el mismo árbol, la corrida siguiente vuelve a ejecutar los comandos (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C8: Con un archivo funcional editado después del `approve`, la corrida siguiente vuelve a ejecutar los comandos (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C9: Con otro conjunto de comandos sobre el mismo árbol, la corrida siguiente vuelve a ejecutar los comandos (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C10: Una corrida reutilizada no ejecuta la preparación del ambiente declarada en `.valmen/config.yaml` (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C11: Con `--force-reason`, la corrida ejecuta los comandos aunque haya un recibo reutilizable (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C12: Con `--force-reason`, el recibo guarda en `forced` el recibo que se pudo reutilizar (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C13: Un recibo de `qa-mechanical` que ejecutó comandos en un repositorio git sin cambiar el árbol guarda `reuseKey` (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C14: Un recibo de `qa-mechanical` cuyo árbol cambió mientras corrían los comandos no guarda `reuseKey` (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C15: En un proyecto sin git, una segunda corrida sobre el mismo código vuelve a ejecutar los comandos (R-QAG-003)
      <!-- test: npx vitest run tests/gate-reuso-arbol.test.ts -->
- [x] C16: Las pruebas existentes de la compuerta mecánica siguen en verde sin editarse
      <!-- test: npx vitest run tests/arbol-probado.test.ts tests/gate-mecanico.test.ts tests/preparacion-ambiente.test.ts tests/compuerta-repetida.test.ts tests/comando-unico-ngtest.test.ts tests/recibo-reuso-esquema.test.ts -->
- [x] C17: Las pruebas existentes de la entrega siguen en verde sin editarse
      <!-- test: npx vitest run tests/code-review.test.ts tests/code-review-exigida.test.ts tests/code-review-exigida-entregas.test.ts tests/delegation.test.ts tests/next-step.test.ts -->
- [x] C18: El monorepo compila con los cambios del ticket
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/reuso-arbol.ts` (nuevo): `huellaDeReuso` y `buscarReciboReutilizable` (recorre `.valmen/receipts/*.jsonl`, descarta por texto, `currentReceipts` + `esReutilizable`, el de `decidedAt` más reciente, D-004).
- `packages/engine/src/gate.ts`: huella tras `arbolAntes` (solo con git, sin `checks` inyectados, preparación no rechazada y compuerta cubierta por comandos o respuestas de código); con origen no corre la preparación ni `evaluateGate` (respuestas `noul`=1, sin `commandResults`, D-001); `reuseKey` solo si el árbol no cambió (D-002); `reusedFrom`, nota y línea del informe; `forced` con el candidato cuando hay `--force-reason`.
- `tests/gate-reuso-arbol.test.ts` (nuevo): 14 pruebas, rojo observado antes (8 fallaban), verde después. Ninguna prueba existente editada.
- Ajuste sobre el plan: la reutilización exige además que todas las proposiciones de la compuerta estén cubiertas por comandos o por respuestas de código; si no, se evalúa como siempre.
- Tamaño: unas 130 líneas de producción y 280 de pruebas.

## Pruebas

- Directorio: la raíz del repositorio (o del worktree), Node 24, sin servicios externos.
- `npx vitest run tests/gate-reuso-arbol.test.ts` — esperado: 14 pruebas en verde (C1 a C15).
- `npx vitest run tests/arbol-probado.test.ts tests/gate-mecanico.test.ts tests/preparacion-ambiente.test.ts tests/compuerta-repetida.test.ts tests/comando-unico-ngtest.test.ts tests/recibo-reuso-esquema.test.ts` — esperado: 77 en verde.
- `npx vitest run tests/code-review.test.ts tests/code-review-exigida.test.ts tests/code-review-exigida-entregas.test.ts tests/delegation.test.ts tests/next-step.test.ts` — esperado: 178 en verde.
- `npx tsc --build tsconfig.build.json` — esperado: sin salida, código 0.
- Validación manual: correr `valmen gate qa-mechanical --id <ID> --evaluator command` dos veces seguidas editando solo el ticket; la segunda debe decir «reutilizado de <recibo>, árbol …» y no ejecutar comandos.
- Recibo de la compuerta: `qa-mechanical` approve (evaluador command) en `.valmen/receipts/`.

- Resultado del PO: Ratificar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-09",
    "build_reference": "commit:1611c2c186bae076daf2d8d457ded67909599a8f",
    "environment": "checkout principal de ValmenHarness (main) y copia del repositorio para el E2E",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-09",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-09",
    "kind": "x-e2e-sprint",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S2-20261109.md: E2E del sprint S2 en una copia de main con el CLI compilado (un segundo ticket reutiliza el qa-mechanical aprobado con reusedFrom y --force-reason vuelve a correr, la ola pide suite y E2E de sprint y deja S3 en espera por sprint, resume pide el E2E declarado y deja de pedirlo con x-e2e)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-09",
    "kind": "x-e2e",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-09",
    "kind": "automated-test",
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia",
    "reference": "worktree:sha256:22230c218a50486b2c7a5c9faae4823bb5ebc2ae7bd6772cc787ec185ca4b188",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/gate.ts",
      "packages/engine/src/reuso-arbol.ts",
      "tests/gate-reuso-arbol.test.ts"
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
    "date": "2026-11-09",
    "technical_summary": "runGate (packages/engine/src/gate.ts) busca con packages/engine/src/reuso-arbol.ts un qa-mechanical aprobado con la misma reuseKey y lo reutiliza con reusedFrom sin correr comandos; --force-reason vuelve a correr",
    "functional_summary": "Un código que ya pasó qa-mechanical no se vuelve a probar sobre el mismo árbol y comandos",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno para proyectos: menos corridas repetidas del gate"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-sonnet-implementacion",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a2e3167b2cd319b37",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a2e3167b2cd319b37, leído de su transcripción. claude-opus-5-5: entrada 120, escritura de caché 146639, lectura de caché 7533434, salida 39104. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 146759,
    "output_tokens": 39104,
    "total_tokens": 7719297,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a2e3167b2cd319b37",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a252d15a7092be615",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a252d15a7092be615, leído de su transcripción. claude-sonnet-5-5: entrada 72, escritura de caché 99589, lectura de caché 3884337, salida 23597. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 99661,
    "output_tokens": 23597,
    "total_tokens": 4007595,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a252d15a7092be615",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 4 tickets (FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109 ×67, FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 ×67, FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109 ×50, BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 ×6), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 103041879 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada de pruebas-por-nivel\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377",
    "confidence": "high",
    "id": "CONSUMO-004"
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
    "date": "2026-11-09",
    "at": "2026-11-09T05:06:44.878Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:58.442Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo responde el recibo reutilizado las proposiciones de este ticket?\",\"eleccion\":\"Valor 1 por cada criterio_NN de este ticket, pasado por decide, sin copiar commandResults del origen\",\"alternativas\":[\"Copiar commandResults del origen con sus propositionId\",\"Copiar el recibo de origen entero\"],\"criterio\":\"La huella iguala el conjunto de comandos y el origen aprobó con todos pasando; markFromReceipt necesita las descripciones de este ticket; copiar resultados diría que corrió algo que no corrió\",\"fuente\":\"packages/gate/src/receipt.ts:662-677; packages/engine/src/criteria-marks.ts:182-209\",\"reversion\":\"Revertir el commit del ticket: los recibos reutilizados ya escritos siguen siendo válidos y citan su origen\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:58.896Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Guarda reuseKey un recibo cuyo árbol cambió mientras corrían los comandos?\",\"eleccion\":\"No: ese recibo no sirve de origen\",\"alternativas\":[\"Guardar la huella del árbol de antes\",\"Guardar la huella del árbol de después\"],\"criterio\":\"Opción conservadora: lo aprobado no es un árbol estable y la entrega ya lo rechaza por árbol no vigente\",\"fuente\":\"packages/engine/src/gate.ts:1054-1065; packages/engine/src/arbol-probado.ts:264\",\"reversion\":\"Quitar la condición en runGate; los recibos sin reuseKey simplemente no se reutilizan\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:59.264Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cuándo no se busca ni usa un recibo reutilizable aunque haya árbol?\",\"eleccion\":\"Con options.checks inyectados, con la preparación rechazada por esquema y con --force-reason (que queda en forced con el recibo que se pudo reutilizar)\",\"alternativas\":[\"Reutilizar siempre que coincida la huella\",\"Agregar una bandera nueva --no-reuse\"],\"criterio\":\"La huella sale de comandos y no de checks inyectados; una preparación rechazada terminaría en review; --force-reason ya es la salida documentada para repetir a propósito y deja el motivo escrito\",\"fuente\":\"packages/engine/src/gate.ts:646-670; packages/engine/src/test-setup.ts:40-55\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:59.653Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo se buscan los recibos reutilizables de todos los tickets?\",\"eleccion\":\"Leer .valmen/receipts/*.jsonl, descartar por texto los archivos que no contienen la huella antes de parsear, colapsar con currentReceipts y elegir el de decidedAt más reciente\",\"alternativas\":[\"Parsear todos los recibos en cada corrida\",\"Mantener un índice aparte de huellas\"],\"criterio\":\"274 archivos y 16 MB hoy: parsear todo en cada compuerta es caro y un índice aparte sería un segundo escritor; el filtro por texto es exacto porque la huella es una cadena sha256\",\"fuente\":\"packages/engine/src/receipts.ts:33-76\",\"reversion\":\"Revertir el commit del ticket; no deja datos nuevos fuera de los recibos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T05:28:16.692Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T05:30:38.237Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T05:34:30.226Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:139026b4d17533592d3006f50bd8080054a6eb8053226baef3324560e55b4357\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109-plan-1\",\"receiptStateHash\":\"sha256:069cb369dc3f34b9faf6c76230c027a91bf3f4dae35fe55d723678dcef3e2100\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T05:34:30.749Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:139026b4d17533592d3006f50bd8080054a6eb8053226baef3324560e55b4357."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T05:34:30.749Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T05:37:36.115Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T05:39:10.057Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T05:40:02.989Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T05:40:28.197Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":480,\"borradas\":5,\"total\":485,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/gate.ts\",\"packages/engine/src/reuso-arbol.ts\",\"tests/gate-reuso-arbol.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T05:59:40.079Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:02:33.817Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:38.137Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:02.478Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:03.568Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:25.092Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:06.942Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:07.202Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:07.469Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:07.677Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:07.886Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:08.091Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:11.842Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:14.016Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  }
]
```
