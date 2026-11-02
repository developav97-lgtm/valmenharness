---
schema_version: 2
id: FEATURE-GATE-DECIDE-MOTIVO-POR-PROPOSICION-20261101
title: gate-decide rechaza un motivo que no responde a las proposiciones en banda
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
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-GATE-DECIDE-MOTIVO-POR-PROPOSICION-20261101

## Solicitud original

Parte del sprint: Las bases que no dependen de nada: un solo tope de tamaño leído de la configuración, una sola regla de dependencia, CLAUDE.md sin la importación duplicada, show por sección y brief con sus comandos, gate-decide con motivo por proposición, cleanup --confirm negado a un agente y consumo medido desde las transcripciones.
- R-CMP-003: gate-decide NO DEBE aceptar un motivo que no responda a las proposiciones en banda
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: gate-decide NO DEBE aceptar un motivo que no responda a las proposiciones en banda
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 26-oct al 1-nov-2026 que origina la feature (sha256 15f0d9b43670…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen gate-decide --id <ID> --receipt <GR-…> --decision approve` sobre un recibo en REVIEW. El motivo (`--reason`) tiene que nombrar, por su identificador, cada proposición que decide y quedó en banda o bajo `approveAt`; si falta alguna, el comando se niega, nombra las que faltan y no registra nada. `--decision reject`, el camino del celular (`--code`), el botón de Mission Control, `valmen approve`/`delegation advance` y `review-agent --record` no cambian.
- Usuario o rol afectado: el orquestador o el agente que firma un REVIEW con `gate-decide`, y el PO que después lee el recibo para saber por qué se aprobó.
- Comportamiento actual: `gate-decide --decision approve` acepta cualquier `--reason`, incluso vacío, sobre un REVIEW. En las corridas de SaiOpenCloud del 26-oct al 1-nov, 54 de 55 REVIEW de `plan` se firmaron con el texto fijo «revisado por el orquestador. Delegación del PO…», sin decir nada de las proposiciones en banda (`.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md:90`).
- Comportamiento esperado: sobre un recibo de `plan` en REVIEW por `criterio_04` y `corresponde_a_la_investigacion`, `--reason "revisado por el orquestador"` se niega con código de error y el mensaje nombra las dos; un motivo que nombra las dos registra la decisión como hoy (spec `s4-compuertas/spec.md:7`, R-CMP-003).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): ninguna capa mira el contenido del motivo frente a las proposiciones del recibo. `runGateDecide` (`packages/cli/src/main.ts:871`) solo exige `--id`, `--receipt`, `--decision` y `--actor` (`main.ts:940-949`) y pasa `reason: flag(flags, "reason") ?? ""` a `recordHumanDecision` (`main.ts:951-956`). `recordHumanDecision` (`packages/server/src/gates.ts:623`) busca el recibo vigente (`gates.ts:636`) y delega en `withHumanDecision` (`gates.ts:658`), que solo comprueba que el recibo escaló, que no tenga decisión y —para un `block`— que el motivo no esté vacío (`packages/gate/src/receipt.ts:561-583`, la frase literal en `receipt.ts:578`). Un REVIEW se aprueba entonces con cualquier texto.
- Lo que el recibo ya trae para comprobarlo en código: `GateReceipt.propositions` (`packages/gate/src/receipt.ts:177`) guarda cada `EvaluatedProposition` con `id`, `value`, `inBand`, `effect` y `verdict` (`packages/gate/src/decide.ts:385-406`). Una `noul` en banda queda con `inBand: true` y `effect: { outcome: "review" }` (`decide.ts:789`); el REVIEW por banda sale de las que deciden (`verdict`) y siguen en banda (`decide.ts:591-618`), y el de una `choice`/`score` sin aprobar, de `notApproving` (`decide.ts:624-640`). Las descriptivas (`verdict: false`) no deciden (`decide.ts:557`). Por eso la lista exigida se calcula con el recibo, sin modelo: proposiciones con `verdict !== false` y (`inBand` o `effect.outcome` distinto de `approve`). Comprobado sobre los 73 recibos reales de `plan` en REVIEW con decisión de `.valmen/receipts/`: todos traen `propositions` con esos campos, y `corresponde_a_la_investigacion` decide (no lleva `verdict: false`, `packages/gate/src/definitions.ts:74`).
- Memoria consultada: `buscar_memoria` («gate-decide motivo REVIEW proposiciones en banda») devolvió AP-001, AP-007, AP-008, AP-009 y AP-012 (`.valmen/memory/aprendizajes.md:5`, `:60`, `:68`, `:76`, `:99`): tratan la banda y la firma de un `block`, ninguno el motivo por proposición. AP-012 (110 de 110 REVIEW aprobados sin cambios) es el contexto: el motivo fijo no deja evidencia para calibrar, que es lo que R-CMP-004 necesita.
- Hipótesis pendientes: ninguna sobre la causa. Queda una decisión de alcance, registrada con `valmen agent-decision`: `valmen approve --reason` y `delegation advance --reason` (`packages/cli/src/ceremony.ts:142-158`) también aprueban un REVIEW con un motivo libre; R-CMP-003 nombra solo `gate-decide`, y extenderlo a la ceremonia es un ticket aparte.
- Consumidores afectados: `recordHumanDecision` lo llaman `runGateDecide` (`packages/cli/src/main.ts:951`, el único que cambia), Mission Control (`packages/server/src/server.ts:1653`), el camino del celular `decideByCode` (`packages/cli/src/hermes.ts:650`), la ceremonia `valmen approve`/`close` (`packages/cli/src/ceremony.ts:154`, inyectada en `main.ts:2039` y `main.ts:2136`) y la delegación (`packages/cli/src/delegation.ts:88`). `review-agent --record` no pasa por aquí: anexa su propio recibo (`packages/engine/src/reviewer.ts:645`, `:682`). La comprobación entra como opción de `HumanDecisionInput` (`gates.ts:598`), apagada por defecto, así que esos cuatro consumidores no cambian.
- Pruebas existentes afectadas: `tests/gate-human-decision.test.ts:194` («gate-decide por el CLI firma con canal cli…») llama a `runGateDecide` sobre un REVIEW con `cubre_todos_los_criterios=0.72` en banda (`tests/gate-human-decision.test.ts:42-48`) y `reason: "decidido desde la terminal"` (`:202`), que no la nombra: con el cambio se niega. El pedido cambia ese comportamiento a propósito y el plan lo declara. El resto usa `recordHumanDecision` directo (`tests/gate-human-decision.test.ts:82`, sin la opción) o `decideByCode` (`tests/aprobacion-de-lote.test.ts:306`), o solo compara el texto del comando sugerido (`tests/firma-de-compuerta.test.ts:180`, `tests/next-step.test.ts:226`, `tests/code-review-exigida.test.ts:234`): no cambian.
- Archivos y flujo investigados: `packages/cli/src/main.ts:436-445` (ayuda), `:871-967` (`runGateDecide`), `packages/cli/src/command-table.ts:448` (banderas), `packages/server/src/gates.ts:598-719` (`HumanDecisionInput`, `recordHumanDecision`), `packages/gate/src/receipt.ts:158-238` (`GateReceipt`), `:561-583` (`withHumanDecision`), `packages/gate/src/decide.ts:345-420` y `:530-660` (`decide`, la banda), `packages/gate/src/index.ts:14` (exporta `receipt.js`), `packages/cli/src/ceremony.ts:105-165`, `packages/server/src/server.ts:1630-1662`, `packages/cli/src/hermes.ts:589-660`.
- Riesgos y compatibilidad: un orquestador que firma con el texto fijo pasa a recibir un error con la lista de identificadores a explicar; la skill `programar-trabajo-de-tickets` ya pide «qué quedó en banda y por qué» (`.valmen/skills/programar-trabajo-de-tickets/referencias/autorizacion-registrada.md:4`), así que no hay que regenerar skills. La comprobación es de nombre (el identificador como palabra entera), no de semántica: lo que el código puede verificar. Un recibo viejo sin `verdict` se trata como «decide», que es el valor por defecto del motor (`decide.ts:756`). Un REVIEW sin proposiciones en banda —escalado por política— no exige nada. Los recibos ya registrados no se tocan.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambia una validación del CLI del harness y una función pura de `@valmen/gate`, sin datos persistidos nuevos ni formato de recibo distinto.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; con APPROVE se aprueba con `valmen approve-by-authorization` bajo la autorización vigente del PO y se ratifica con `valmen ratify` antes de cerrar; con REVIEW decide el revisor (`valmen review-agent --record`); con BLOCK se detiene y se reporta.
- Modo: harness completo (feature corrida-eficiente, sprint S1, R-CMP-003); cambia la forma en que se registra la decisión de una compuerta, en tres paquetes (`gate`, `server`, `cli`).
- Alcance: `valmen gate-decide --id --receipt --decision approve` sobre un recibo en REVIEW exige que `--reason` nombre cada proposición que decide y quedó en banda o sin aprobar; si falta alguna, se niega con `EXIT_INVARIANT`, nombra las que faltan con su valor y no anexa nada al recibo ni al ticket (decisiones D-001, D-002, D-003).
- Exclusiones: `--decision reject`; un recibo `block` (ya exige la frase literal, `packages/gate/src/receipt.ts:578`); el camino del celular `gate-decide --code` (`packages/cli/src/hermes.ts:650`); Mission Control (`packages/server/src/server.ts:1653`); `valmen approve`, `valmen close` y `delegation advance` (`packages/cli/src/ceremony.ts:154`), que quedan para otro ticket (D-001); `review-agent --record` (`packages/engine/src/reviewer.ts:645`); los recibos ya registrados; `.valmen/config.yaml` y las skills.
- Pasos ordenados:
  1. Pruebas primero, en `tests/gate-decide-motivo.test.ts` (nuevo), observadas en rojo antes de tocar el código. Laboratorio temporal como el de `tests/gate-human-decision.test.ts:54-80`, `:190` (`mkdtempSync`, `writeFixtureTicket`, `appendReceipt`): ticket A con un recibo de `plan` en REVIEW construido con `decide` y `buildReceipt` de `@valmen/gate` —`criterio_04=0.85` y `corresponde_a_la_investigacion=0.62` en banda, `alcance=0.95` aprobada, la descriptiva `contexto` (`verdict: false`) en `0.50`—; ticket B con un recibo de `plan` en `block` construido con `decide` sobre las mismas proposiciones y `criterio_04=0.05` (bajo `blockAt`). Cada caso es un `it` propio, sobre un laboratorio nuevo: «C1» `runGateDecide` (`packages/cli/src/main.ts:871`) sobre A con `--decision approve --reason "revisado por el orquestador"` espera `exitCode === EXIT_INVARIANT`; «C2» y «C3» sobre esa misma negativa, `stderr` contiene `criterio_04` (C2) y `corresponde_a_la_investigacion` (C3), un `it` cada uno; «C4» tras la negativa, `currentReceipts(readReceipts(...))[0].humanDecision` es `null`; «C5» tras la negativa, los eventos del ticket A no tienen `action: "gate-approved"`; «C6» con `--reason` que nombra las dos proposiciones, `exitCode === 0`; «C7» tras C6, `humanDecision.decision === "approve"` y `humanDecision.reason` igual al texto pasado; «C8» con `--reason "criterio_04: el paso cubre el caso"`, `exitCode === EXIT_INVARIANT`; «C17» sobre la negativa de C8, `stderr` contiene `corresponde_a_la_investigacion`; «C9» `proposicionesSinMotivo(reciboA, "criterio_041 corresponde_a_la_investigacion")` devuelve una lista con `criterio_04`; «C10» `proposicionesSinMotivo(reciboA, "criterio_04 corresponde_a_la_investigacion")` devuelve `[]`, sin `contexto`; «C11» `recordHumanDecision` (`packages/server/src/gates.ts:623`) sin `exigirMotivoPorProposicion` sobre A con el motivo «revisado por el orquestador» devuelve `ok: true`; «C12» `runGateDecide` sobre B con `--decision approve` sin `--reason` espera `EXIT_INVARIANT` con el mensaje de la frase literal de `packages/gate/src/receipt.ts:578` («exige la frase literal»); «C13», el caso `reject`, aparte de los de `approve`: `runGateDecide` sobre A con `--decision reject --reason "revisado por el orquestador"` espera `exitCode === 0` y `humanDecision.decision === "reject"`, porque la comprobación del paso 3 solo corre con `decision === "approve"`; «C14» importa `USAGE` de `packages/cli/src/main.ts` (como `tests/aprobacion-de-lote.test.ts:18`) y comprueba que la línea de `--reason` bajo `gate-decide` contiene «nombra cada proposición en banda», el texto que escribe el paso 4. C15 y C16 no llevan prueba nueva: son las pruebas existentes de los pasos 5 y 6. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12, C13, C14, C17)
  2. `packages/gate/src/receipt.ts`, junto a `withHumanDecision` (`:561`): nueva función pura exportada `proposicionesSinMotivo(receipt: GateReceipt, reason: string): readonly EvaluatedProposition[]`. Devuelve `[]` si `receipt.outcome !== "review"`; si no, las de `receipt.propositions` con `verdict !== false` y (`inBand === true` o `effect !== null && effect.outcome !== "approve"`) cuyo `id` no aparece en `reason` como palabra entera (expresión `(^|[^A-Za-z0-9_])<id escapado>($|[^A-Za-z0-9_])`). Sin dependencia nueva: `@valmen/gate` ya exporta `receipt.js` (`packages/gate/src/index.ts:14`). (C8, C9, C10)
  3. `packages/server/src/gates.ts`: `HumanDecisionInput` (`:598`) gana `readonly exigirMotivoPorProposicion?: boolean`, ausente por defecto. En `recordHumanDecision`, después de la comprobación del actor (`:648-654`) y antes de `withHumanDecision` (`:658`), si la opción vale `true` y `decision === "approve"`, se llama a `proposicionesSinMotivo(vigente, input.reason)`; con alguna, devuelve `{ ok: false, receipt: null, error }` con el texto «El motivo no explica <id=valor, …>: sobre un REVIEW, --reason nombra cada proposición que quedó en banda o bajo el umbral y por qué se aprueba igual.», sin `appendReceipt` (`:675`) ni `appendEvent` (`:685`). Los demás llamadores no pasan la opción y no cambian. (C1, C2, C3, C4, C5, C6, C7, C8, C11, C12, C17)
  4. `packages/cli/src/main.ts`: `runGateDecide` pasa `exigirMotivoPorProposicion: true` en la llamada de `:951-956` (solo el camino `--id`/`--receipt`; el de `--code`, `:895-938`, no cambia); el error ya sale con `EXIT_INVARIANT` (`:958-960`). La ayuda de `USAGE` (`:436-438`) agrega a la línea de `--reason` el texto «Para aprobar un REVIEW, nombra cada proposición en banda.», que es lo que comprueba la prueba C14 del paso 1. `packages/cli/src/command-table.ts:448` no cambia: no hay banderas nuevas. (C1, C6, C13, C14)
  5. Prueba existente que cambia a propósito, porque el plan cambia el comportamiento que fija (estándar «una prueba existente en rojo no se edita» salvo que el plan lo declare): `tests/gate-human-decision.test.ts:194-210` («gate-decide por el CLI firma con canal cli…») aprueba por `runGateDecide` un REVIEW con `cubre_todos_los_criterios=0.72` en banda (`:42-48`) con `reason: "decidido desde la terminal"` (`:202`); el motivo pasa a «cubre_todos_los_criterios: decidido desde la terminal», con las mismas aserciones de canal (motivo: R-CMP-003 niega ese motivo). Cualquier otra prueba existente que se ponga en rojo detiene la implementación y se reporta en el ticket. (C15)
  6. Verificación: `npx vitest run tests/gate-decide-motivo.test.ts tests/gate-human-decision.test.ts tests/aprobacion-de-lote.test.ts tests/firma-de-compuerta.test.ts tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts` y `npx tsc --build tsconfig.build.json`; luego `valmen gate qa-mechanical` con el evaluador `command`. (C1 a C17)
- Consumidores de las firmas que cambian (búsqueda `grep -rn` sobre `packages/*/src` y `tests/`, sin `dist/`), con el paso que ajusta cada uno o la regresión que lo cubre:
  - `HumanDecisionInput` / `recordHumanDecision` (campo opcional nuevo, sin cambio para quien no lo pasa): `packages/cli/src/main.ts:951` → paso 4; C1–C8, C13, C17. `packages/server/src/server.ts:1653` (Mission Control), `packages/cli/src/hermes.ts:650` (`gate-decide --code`), `packages/cli/src/ceremony.ts:154` (inyectado en `packages/cli/src/main.ts:2039`, `:2136`) y `packages/cli/src/delegation.ts:88` → sin cambio; regresión C11 (la función sin la opción acepta un motivo libre, que es lo que hacen esos cuatro). `tests/gate-human-decision.test.ts:82` (`decidir`, sin la opción) → regresión C11; `tests/aprobacion-de-lote.test.ts:306` (`decideByCode`) → regresión C16 (la corrida del paso 6).
  - `runGateDecide`: `packages/cli/src/main.ts:2150` (despacho) → sin cambio; `tests/gate-human-decision.test.ts:197` → paso 5; C15.
  - `withHumanDecision` (`packages/gate/src/receipt.ts:561`): sin cambio de firma ni de comportamiento; la negativa del `block` sin frase la cubre C12.
  - `USAGE`: `tests/aprobacion-de-lote.test.ts:18` y las pruebas de la tabla de comandos → regresión C16.
  - Textos que sugieren el comando (`packages/engine/src/next-step.ts:194`, `packages/engine/src/transition.ts:375`, `packages/engine/src/revision-exigida.ts:92`, `packages/engine/src/code-review.ts:253`, `packages/cli/src/hermes.ts:1710`; pruebas `tests/next-step.test.ts:226`, `tests/firma-de-compuerta.test.ts:180`, `tests/code-review-exigida.test.ts:234`): no cambian; regresión C16.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores.
- Tamaño previsto: unas 260 líneas (45 de producción, 215 de pruebas entre la prueba nueva y la existente que cambia), 17 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <hash>`); no deja datos, recibos ni configuración que deshacer, y las decisiones registradas mientras estuvo activo siguen siendo válidas con el código anterior.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-CMP-003): sobre el recibo de `plan` en REVIEW del laboratorio, con `criterio_04` en banda junto a `corresponde_a_la_investigacion`, `runGateDecide` con `--decision approve --reason "revisado por el orquestador"` sale con `EXIT_INVARIANT`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C2 (R-CMP-003): el error de C1 nombra `criterio_04`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C3 (R-CMP-003): el error de C1 nombra `corresponde_a_la_investigacion`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C4 (R-CMP-003): tras la negativa de C1, el recibo vigente sigue con `humanDecision` en `null`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C5 (R-CMP-003): tras la negativa de C1, el ticket no tiene ningún evento `gate-approved`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C6 (R-CMP-003): con un `--reason` que nombra las dos proposiciones en banda del laboratorio, `runGateDecide` sale con código 0.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C7 (R-CMP-003): tras C6, el recibo vigente lleva `humanDecision.decision` igual a `approve` con el motivo tal como se pasó.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C8 (R-CMP-003): un motivo que nombra solo `criterio_04` se niega con `EXIT_INVARIANT`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C9 (R-CMP-003): `proposicionesSinMotivo` no da por nombrada `criterio_04` cuando el motivo solo dice `criterio_041`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C10 (R-CMP-003): `proposicionesSinMotivo` no exige la proposición descriptiva `contexto` (`verdict: false`) aunque quede en banda.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C11 (regresión, consumidores sin la opción): `recordHumanDecision` sin la opción `exigirMotivoPorProposicion` aprueba el REVIEW del laboratorio con el motivo «revisado por el orquestador».
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C12 (regresión, `block`): `runGateDecide` con `--decision approve` sin `--reason` sobre un recibo `block` sigue negándose con el mensaje de la frase literal.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C13 (regresión, `reject`): `runGateDecide` con `--decision reject --reason "revisado por el orquestador"` sobre el REVIEW de C1 sale con código 0.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C14 (R-CMP-003): `USAGE` dice, en la línea de `--reason` de `gate-decide`, que aprobar un REVIEW exige nombrar cada proposición en banda.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->
- [x] C15 (regresión, prueba existente que cambia): `tests/gate-human-decision.test.ts` pasa con el motivo del paso 5.
      <!-- test: npx vitest run tests/gate-human-decision.test.ts -->
- [x] C16 (regresión, consumidores): `tests/aprobacion-de-lote.test.ts`, `tests/firma-de-compuerta.test.ts`, `tests/cli-tabla-comandos.test.ts`, `tests/cli-mensajes-coherencia.test.ts` siguen en verde.
      <!-- test: npx vitest run tests/aprobacion-de-lote.test.ts tests/firma-de-compuerta.test.ts tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts -->
- [x] C17 (R-CMP-003): el error del motivo de C8 nombra `corresponde_a_la_investigacion`.
      <!-- test: npx vitest run tests/gate-decide-motivo.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho el plan aprobado, en el orden declarado:

1. `tests/gate-decide-motivo.test.ts` (nuevo), 15 pruebas observadas en rojo antes del código (fallaban C1 a C5, C8, C9, C10, C14 y C17; C6, C7, C11, C12 y C13 son positivas o de regresión y pasaban).
2. `packages/gate/src/receipt.ts`: `proposicionesSinMotivo`.
3. `packages/server/src/gates.ts`: opción `exigirMotivoPorProposicion` en `HumanDecisionInput` y la comprobación en `recordHumanDecision`, antes de `withHumanDecision`.
4. `packages/cli/src/main.ts`: `runGateDecide` pasa la opción; `USAGE` lo dice en la línea de `--reason`.
5. `tests/gate-human-decision.test.ts`: el motivo de la prueba «gate-decide por el CLI firma con canal cli» pasa a «cubre_todos_los_criterios: decidido desde la terminal», el cambio que declara el paso 5 del plan. Ninguna otra prueba existente se puso en rojo.

El texto de `USAGE` va en la misma línea de `--reason` (no en una continuación) porque la prueba C14 lee esa línea.

## Pruebas

Directorio de ejecución: la raíz del repositorio (el worktree `ticket-decide-motivo-por-proposicion`). Requisitos de ambiente: Node 24 y `npm ci` hecho; sin red ni base de datos.

1. `npx vitest run tests/gate-decide-motivo.test.ts` — esperado: 15 pruebas en verde (C1 a C14 y C17).
2. `npx vitest run tests/gate-human-decision.test.ts` — esperado: en verde con el motivo nuevo del paso 5 del plan (C15).
3. `npx vitest run tests/aprobacion-de-lote.test.ts tests/firma-de-compuerta.test.ts tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts` — esperado: en verde (C16).
4. `npx tsc --build tsconfig.build.json` — esperado: sin salida.

Validación manual: ninguna. Sin la regla (`git stash` de `packages/`), las pruebas C1 a C5, C8, C9, C10, C14 y C17 fallan; con ella pasan.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/aprobacion-de-lote.test.ts tests/cli-mensajes-coherencia.test.ts tests/cli-tabla-comandos.test.ts tests/firma-de-compuerta.test.ts tests/gate-decide-motivo.test.ts tests/gate-human-decision.test.ts -> 6 archivos -> Test Files 6 passed (6)  Tests 107 passed (107) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-02",
    "build_reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "environment": "local, main a075685f, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-02",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-02",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-02",
    "kind": "automated-test",
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/aprobacion-de-lote.test.ts tests/cli-mensajes-coherencia.test.ts tests/cli-tabla-comandos.test.ts tests/firma-de-compuerta.test.ts tests/gate-decide-motivo.test.ts tests/gate-human-decision.test.ts -> 6 archivos -> Test Files 6 passed (6)  Tests 107 passed (107) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:ca4e84f6fc9a1da86a07cb05431619ac81f3a6912d9beb18d9eee96df7f40d3e",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/main.ts",
      "packages/gate/src/receipt.ts",
      "packages/server/src/gates.ts",
      "tests/gate-decide-motivo.test.ts",
      "tests/gate-human-decision.test.ts"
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
    "date": "2026-11-02",
    "technical_summary": "gate-decide --id/--receipt exige que el motivo nombre cada proposición en banda o bajo el umbral.",
    "functional_summary": "Un REVIEW ya no se firma con un texto fijo.",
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
    "date": "2026-11-01",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Subagente de implementación (claude-sonnet-5-5) lanzado por el orquestador; la sesión no expone sus números.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-sonnet",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a584b8de963b427ff",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a584b8de963b427ff, leído de su transcripción. claude-opus-5-5: entrada 162, escritura de caché 138677, lectura de caché 9648339, salida 45827. El total incluye la caché leída.",
    "input_tokens": 138839,
    "output_tokens": 45827,
    "total_tokens": 9833005,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a584b8de963b427ff",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a9d60e7ca8d9b6d5a",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a9d60e7ca8d9b6d5a, leído de su transcripción. claude-sonnet-5-5: entrada 72, escritura de caché 120336, lectura de caché 3616146, salida 18912. El total incluye la caché leída.",
    "input_tokens": 120408,
    "output_tokens": 18912,
    "total_tokens": 3755466,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a9d60e7ca8d9b6d5a",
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
    "date": "2026-11-01",
    "at": "2026-11-01T22:53:55.539Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-01T23:24:29.780Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué caminos de decisión exigen el motivo por proposición?\",\"eleccion\":\"Solo gate-decide --id/--receipt del CLI, con una opción de recordHumanDecision apagada por defecto (DEL-20261101-001)\",\"alternativas\":[\"también --code del celular\",\"también Mission Control\",\"también valmen approve y delegation advance\"],\"criterio\":\"R-CMP-003 nombra gate-decide y el atajo medido es el del orquestador; el celular y Mission Control son una persona, y extender a la ceremonia es otro ticket; la opción conservadora es la más acotada\",\"fuente\":\"packages/cli/src/main.ts:951; .valmen/features/corrida-eficiente/spec/s4-compuertas/spec.md:7\",\"reversion\":\"Quitar la opción en runGateDecide y la comprobación vuelve a no aplicarse\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-01T23:24:30.959Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué proposiciones debe nombrar el motivo?\",\"eleccion\":\"Las que deciden (verdict distinto de false) y quedaron en banda o con un efecto distinto de approve; las descriptivas no (DEL-20261101-001)\",\"alternativas\":[\"todas las que estén bajo approveAt, descriptivas incluidas\",\"solo las que cita el reason del recibo\"],\"criterio\":\"Son exactamente las que pueden causar el REVIEW en decide; las descriptivas no deciden; se calcula con el recibo, sin modelo\",\"fuente\":\"packages/gate/src/decide.ts:557; packages/gate/src/decide.ts:591\",\"reversion\":\"Cambiar el filtro de la función pura\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-01T23:24:32.058Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cuándo cuenta una proposición como nombrada en el motivo?\",\"eleccion\":\"Su identificador aparece como palabra entera (sin letras, dígitos ni _ pegados); aplica solo a --decision approve sobre outcome review (DEL-20261101-001)\",\"alternativas\":[\"alias C4 para criterio_04\",\"comparación semántica con un modelo\",\"exigirlo también en reject y block\"],\"criterio\":\"Es lo que el código puede verificar sin adivinar; el alias C4 es ambiguo con C40 y con los criterios del ticket; un block ya exige frase literal y un reject no aprueba nada\",\"fuente\":\"packages/gate/src/receipt.ts:578; AGENTS.md invariante 1\",\"reversion\":\"Cambiar la expresión de coincidencia en la función pura\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-01T23:24:40.697Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-01T23:27:39.435Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-01T23:37:40.780Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-FEATURE-GATE-DECIDE-MOTIVO-POR-PROPOSICION-20261101-plan-2\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C7, C13 y C17 están respaldados por los pasos 1 y 3. En cambio, el plan no escribe ninguna prueba para C14, así que no cubre todos los criterios.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-01T23:40:37.152Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:49152080b693339b1cb67a0a68b6fa5576fb6298194d6efc987329089809552c\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-FEATURE-GATE-DECIDE-MOTIVO-POR-PROPOSICION-20261101-plan-3\",\"receiptStateHash\":\"sha256:b69844a3804fb8fa5aafa24f6d8ad08026cf4d774c4f8bf9513746062125d9d6\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-01T23:40:37.591Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:49152080b693339b1cb67a0a68b6fa5576fb6298194d6efc987329089809552c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-01T23:40:37.591Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-01T23:40:52.752Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-01T23:44:04.029Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-01T23:44:07.221Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-01T23:44:38.120Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":293,\"borradas\":2,\"total\":295,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:16.575Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:01.356Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:01.981Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:50.069Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:33.358Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:33.691Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:34.079Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:34.308Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:34.603Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:34.854Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:35.130Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
