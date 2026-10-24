---
schema_version: 2
id: BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023
title: Analysis y qa-mechanical sin REVIEW estructural ni por falla de entorno
type: BUGFIX
module: GATE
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

# BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023

## Solicitud original

Parte del sprint: Las piezas del motor y de las compuertas, cada una verificable sola. Analysis y qa-mechanical sin REVIEW espurio, evento de cierre de jornada, nombre en fecha local con los heredados, cierre sin puntos en verified, reporte final armado por el motor y tope de tamaño al descomponer.
- R-CMP-001: La compuerta analysis NO DEBE dejar en REVIEW un análisis cuyos archivos citados existen solo por nombra_archivos_reales
- R-CMP-002: qa-mechanical NO DEBE dar REVIEW por una falla del entorno ni por no tener proposiciones
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La compuerta analysis NO DEBE dejar en REVIEW un análisis cuyos archivos citados existen solo por nombra_archivos_reales qa-mechanical NO DEBE dar REVIEW por una falla del entorno ni por no tener proposiciones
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

- Alcance: dos decisiones de compuerta del motor, sin tocar las demás. (1) En `analysis`, cuando el chequeo de código `archivos_existen` da `pass`, una puntuación en banda de `nombra_archivos_reales` sola no produce REVIEW (R-CMP-001); con `archivos_existen` distinto de `pass` el veredicto es el de hoy. (2) En `qa-mechanical`, una corrida sin proposiciones (todos los criterios `verify: manual`) o cuyo único fallo es del entorno (comando no encontrado, tiempo agotado, preparación del ambiente fallida, runner sin resumen) queda como «no aplica», con el motivo en el recibo y sin firma pendiente (R-CMP-002). Fuera de alcance: el umbral 0,90 de la política, la repetición por `stateHash` (ya la corta `packages/engine/src/gate.ts:601`) y las demás proposiciones de `analysis`.
- Ajuste por decisión del PO (D-004): «no aplica» queda solo para la rama sin proposiciones (todos los criterios manuales, `verify: dev` incluido). Una falla del entorno —preparación fallida, comando inexistente, tiempo agotado— sigue dando REVIEW como hoy, porque nada se probó. La parte de `analysis` no cambia.
- Usuario o rol afectado: el PO, que recibe REVIEW que no aportan y firmas que nadie hace; el orquestador y la corrida autónoma, que se detienen o reintentan por ellos; la vista de Mission Control, que los cuenta como «compuertas pendientes».
- Comportamiento actual: medido en los recibos de SaiOpenCloud desde el 2026-10-19 (161 de `analysis`): 148 REVIEW, 13 APPROVE y 0 BLOCK; `archivos_existen` dio `pass` en los 161, y en 78 REVIEW la única proposición en banda es `nombra_archivos_reales` (ejemplo: `GR-20261022-AGENT-SINCRONIZADOR-ACTUALIZACION-CAMBIO-20261021-analysis-1`, con `nombra_archivos_reales=0.33` y el resto entre 0,92 y 1,00). En `qa-mechanical` hay 4 REVIEW, los 4 sin firma: 2 por criterios todos manuales (`GR-20261022-CHORE-SINCRONIZADOR-PRUEBA-WINDOWS-AWS-20261020-qa-mechanical-1`, `GR-20261021-IMPROVEMENT-LOCAL-INICIO-AUTOMATICO-DOCKER-DESKTOP-20261020-qa-mechanical-1`) y 2 por falla del entorno (`GR-20261021-FEATURE-ACTUALIZACION-OLEADA-MODELO-20261020-qa-mechanical-1`, `GR-20261020-FEATURE-SYNC-COMANDA-TIEMPO-REAL-20261020-qa-mechanical-1`).
- Comportamiento esperado: el vector del recibo de ejemplo, con `archivos_existen` en `pass`, decide `approve`; el mismo vector con `archivos_existen` en otro resultado sigue decidiendo `review`. Un `qa-mechanical` con todos los criterios manuales deja un recibo que dice «no aplica» y su motivo, con `escalatedTo` nulo, de modo que ningún lector lo cuente como firma pendiente; una falla del entorno sigue en REVIEW (D-004); una prueba que corrió y falló sigue bloqueando.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - R-CMP-001. El chequeo `archivos_existen` se calcula en código (`packages/engine/src/gate.ts:160`, agregado a los checks en `packages/engine/src/gate.ts:575`) y las citas comprobadas llegan al evaluador como dato `archivos_citados` (`packages/engine/src/gate.ts:573`), pero el resultado del chequeo **no entra a la decisión**: `decide` (`packages/gate/src/decide.ts:490`) solo recibe proposiciones, respuestas, política, la regla de bloqueo aislado y la banda firmada; los `mechanicalChecks` van al recibo y solo un `fail` corta antes de evaluar (`packages/engine/src/gate.ts:759`). `nombra_archivos_reales` (`packages/gate/src/definitions.ts:294`) la responde el modelo, y su pregunta no es «¿existen?» sino «¿contienen el comportamiento descrito?» (`packages/gate/src/definitions.ts:300`): con el dato ya entregado el modelo la deja en banda en 78 de 148 REVIEW. Una sola proposición en banda devuelve `review` (`packages/gate/src/decide.ts:549` a `packages/gate/src/decide.ts:563`), así que el REVIEW lo fabrica esa proposición sola aunque el código ya comprobó lo que se puede comprobar. Pasar la evidencia en el estado no basta: ya se pasa y el síntoma sigue.
  - R-CMP-002, criterios todos manuales. `soloManual` (`packages/engine/src/gate.ts:799`) arma una decisión `review` sin proposiciones (`packages/engine/src/gate.ts:849`); la falla de la preparación del ambiente arma otra `review` (`packages/engine/src/gate.ts:831`). `buildReceipt` escala a persona todo `review` (`packages/gate/src/receipt.ts:469` y `packages/gate/src/receipt.ts:495`), y ningún flujo firma después un recibo mecánico: queda pendiente para siempre.
  - R-CMP-002, falla del entorno en un criterio. El evaluador por comando convierte un comando no encontrado o agotado en `environmentFailure` con la respuesta `VALOR_DE_REVISION` (`packages/gate-command/src/command.ts:494` a `packages/gate-command/src/command.ts:507`), y lo mismo con un runner sin resumen (`packages/gate-command/src/command.ts:518`); ese 0,5 cae en banda y `decide` devuelve `review`. El motor solo reescribe el motivo (`packages/engine/src/gate.ts:949`), no el veredicto ni la escalada.
- Hipótesis pendientes:
  - El control de R-CMP-001 dice «`archivos_existen` en `fail`», pero el chequeo nunca da `fail`: da `pass`, `warn` (cita que no resuelve) o `skip` (sin citas) (`packages/engine/src/gate.ts:163` a `packages/engine/src/gate.ts:180`), y una cita inexistente dentro de un repositorio ya la detiene la revisión previa antes del evaluador (`packages/engine/src/revision-previa.ts:366`). El plan toma «distinto de `pass`» como el caso de control y lo prueba con `warn`, `skip` y `fail` en la función pura.
  - Si `nombra_archivos_reales` cae bajo `blockAt` con `archivos_existen` en `pass`, la spec no lo cubre; lo conservador es no tocarlo (sigue `block`, y la regla de bloqueo aislado de `packages/gate/src/definitions.ts:214` la sigue exigiendo aprobada). Lo decide el plan.
  - Una corrida mixta —unos criterios pasan y otro falla por entorno— no está en la spec. «Cuyo único fallo es del entorno» admite leerla como «no aplica» para ese criterio; lo conservador es que el criterio sin probar no se marque (`markFromReceipt` ya exige `passed`) y que el recibo no apruebe por él. Lo decide el plan.
  - El «no aplica» no tiene un `outcome` propio (`packages/gate/src/decide.ts:27`). El precedente es la revisión del diff sin revisores, que decide `approve` con `actor: "engine"` y sin proposiciones (`packages/engine/src/code-review.ts:531`). Agregar un `outcome` nuevo tocaría todos los lectores de abajo; el plan elige la forma con menor superficie.
- Consumidores afectados:
  - Leen la firma pendiente como `escalatedTo === "human"` sin decisión: `packages/engine/src/public-state.ts:39`, `packages/server/src/portafolio.ts:134`, `packages/server/src/turno.ts:138`, los avisos de `packages/cli/src/hermes.ts:793`; y `veredictoDeCompuerta` (`packages/engine/src/receipts.ts:139`) devuelve «espera-persona» para un `review`. Con «no aplica» sin escalada dejan de contarlo: es el efecto pedido.
  - La entrega (`packages/engine/src/transition.ts:242`) solo rechaza `block` y el siguiente paso (`packages/engine/src/next-step.ts:476`) igual: no cambian. La elegibilidad de aprobación (`packages/engine/src/approval-eligibility.ts:143`) solo mira `bloqueada`: no cambia.
  - La corrida autónoma se detiene si el código de salida de la compuerta no es 0 (`packages/engine/src/autonomous-run.ts:604`); hoy un REVIEW sale con 3 (`packages/engine/src/gate.ts:1311`). Si «no aplica» sale con 0, la corrida sigue a la entrega en vez de pararse: es el efecto buscado y hay que declararlo.
  - El marcado de criterios al cerrar (`packages/engine/src/append.ts:1137`) solo marca criterios con comando que pasó: un «no aplica» no marca nada.
  - La compuerta `plan` comparte `decide` y el chequeo `archivos_existen` (`packages/engine/src/gate.ts:568`), pero R-CMP-001 se ata a `analysis`; `plan` no declara la regla y no cambia.
- Archivos y flujo investigados: `packages/engine/src/gate.ts` (runGate: checks, revisión previa, `soloManual`, preparación, evaluación, `decide`, notas, recibo, código de salida), `packages/gate/src/decide.ts` (`decide`, `isIsolatedBlockContradiction`, `evaluateNoul`), `packages/gate/src/definitions.ts` (`ANALYSIS_GATE`, `QA_MECHANICAL_GATE`), `packages/gate/src/receipt.ts` (`buildReceipt`, `withHumanDecision`), `packages/gate-command/src/command.ts` (fallas de entorno), `packages/engine/src/revision-previa.ts` (citas), `packages/engine/src/code-review.ts` (precedente sin revisores) y los consumidores de arriba. Memoria: AP-004 y AP-008 describen el mismo patrón (una proposición sola contradice el resto del recibo) y AP-012 midió que los REVIEW se aprueban sin cambios; ninguno lo resolvió para `nombra_archivos_reales` ni para `qa-mechanical`.
- Riesgos y compatibilidad:
  - Aprobar sin evidencia: la regla de R-CMP-001 se ata a `archivos_existen=pass` y a que `nombra_archivos_reales` sea la única en banda; cualquier otra en banda, un `block` o una clasificación que no aprueba siguen como hoy. El recibo debe decir que la banda se resolvió por el chequeo, para que no se lea como «el modelo aprobó».
  - «Un gate sin proposiciones que aprueba» es un defecto que el proyecto ya pagó (`packages/engine/src/gate.ts:795`): el «no aplica» debe quedar distinguible de un APPROVE en el motivo y en el recibo, y no marcar criterios.
  - Pruebas existentes que fijan el comportamiento de hoy y que el cambio pone en rojo a propósito: `tests/gate-mecanico.test.ts:151` (todos manuales → `review`, salida 3) y `tests/preparacion-ambiente.test.ts:151` y `tests/preparacion-ambiente.test.ts:182` (preparación fallida → `review`). El plan las declara; las de `tests/comando-fallo-entorno.test.ts` fijan la respuesta 0,5 del evaluador y no cambian si el arreglo va en el motor.
  - Los recibos ya escritos no se reescriben (append-only): los 4 REVIEW mecánicos viejos siguen pendientes hasta que alguien los firme o se vuelva a correr la compuerta.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambia lógica pura del motor y de la compuerta, sin datos persistidos nuevos, sin migración ni contenedores.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), con su respuesta «Ajustar y aprobar (Recomendado)» del 2026-10-23, porque el ticket cambia una compuerta; se evalúa con `valmen gate plan --evaluator cascade`.
- Alcance y exclusiones: cambia la decisión de `analysis` (respaldo del chequeo `archivos_existen` sobre `nombra_archivos_reales`) y la de `qa-mechanical` («no aplica» solo cuando todos los criterios son manuales). Las fallas del entorno de `qa-mechanical` siguen en REVIEW (D-004). No cambia la compuerta `plan` (no declara el respaldo), ni `code-review`, ni los umbrales, ni la simulación de `packages/engine/src/simulate.ts:224` (no calcula los chequeos y sigue midiendo sin respaldo), ni los recibos ya escritos. Trazabilidad: C1 a C8 cubren R-CMP-001; C9 a C18 cubren R-CMP-002; C19 a C20 son regresión.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/gate-sin-review-espurio.test.ts` con los casos de C1 a C18 —`decide` con el vector del recibo `GR-20261022-AGENT-SINCRONIZADOR-ACTUALIZACION-CAMBIO-20261021-analysis-1`; `runGate` de `analysis` con un evaluador guionado como el de `tests/diagnostico-por-tipo.test.ts:79`; `runGate` de `qa-mechanical` con criterios todos manuales, un criterio `verify: dev`, comando inexistente, tiempo agotado, preparación fallida, un criterio manual junto a uno con comando, todo en verde; `markFromReceipt`; `estadoPublicoDelTicket`— y verlas fallar con `npx vitest run tests/gate-sin-review-espurio.test.ts`. (C1–C18)
  2. `packages/gate/src/decide.ts`: en `GateDefinition` agregar `respaldoMecanico?: readonly { propositionId: string; checkId: string }[]`; en `decide` agregar el parámetro opcional `respaldadas?: readonly string[]`: una proposición en banda cuyo id está en `respaldadas` sale de `inBand` y de `notApproving` (antes de aplicar la banda firmada), y el motivo del `approve` dice «<id>=<valor> en banda, respaldada por el chequeo de código <checkId>=pass». El veto del `block` (`packages/gate/src/decide.ts:523`) y `isIsolatedBlockContradiction` no cambian (D-003). En `GateDecision` agregar `noAplica?: string`. (C1, C2, C3, C4, C5, C6)
  3. `packages/gate/src/definitions.ts`: `ANALYSIS_GATE` declara `respaldoMecanico: [{ propositionId: "nombra_archivos_reales", checkId: "archivos_existen" }]`; `PLAN_GATE` no lo declara. (C1, C8)
  4. `packages/engine/src/gate.ts`, `runGate`: en la llamada a `decide` (`packages/engine/src/gate.ts:921`) pasar como `respaldadas` los `propositionId` de `definition.respaldoMecanico` cuyo `checkId` está en `checks` con `result === "pass"`, y sumar una nota al recibo cuando se usó. (C7, C8)
  5. `packages/engine/src/gate.ts`, `runGate`: solo la rama `soloManual` (`packages/engine/src/gate.ts:849`) cambia: decide `approve` con `actor: "engine"`, `propositions: []` y `noAplica` con el motivo de hoy («los N criterio(s) se verifican a mano…»). La rama de preparación fallida (`packages/engine/src/gate.ts:831`) y la nota de falla del entorno tras la evaluación (`packages/engine/src/gate.ts:949`) no se tocan: siguen en `review` con escalada a persona (D-004). (C9, C10, C11, C12, C13, C14, C15, C16)
  6. `packages/gate/src/receipt.ts`: `GateReceipt` y `ReceiptInput` agregan `noAplica?: string` (opcional, aditivo, sin subir `receiptVersion`) y `buildReceipt` lo copia desde la decisión; como el `outcome` es `approve`, `escalatedTo` queda nulo. (C9, C17, C18)
  7. `packages/engine/src/gate.ts`, informe de la compuerta (`packages/engine/src/gate.ts:1253`): con `noAplica` la línea dice «RESULTADO: NO APLICA» seguida del motivo. (C10)
  8. Actualizar a propósito `tests/gate-mecanico.test.ts` y `tests/gate-verify-dev.test.ts` donde fijan el REVIEW de la rama sin proposiciones (ver «Pruebas existentes que cambian»), y correr las de regresión: `npx vitest run tests/gate-mecanico.test.ts tests/gate-verify-dev.test.ts` (C19) y, sin cambiarlas, `npx vitest run tests/gate-decide.test.ts tests/comando-fallo-entorno.test.ts tests/preparacion-ambiente.test.ts tests/diagnostico-por-tipo.test.ts tests/statehash-archivos-citados.test.ts tests/cierre-criterios.test.ts tests/gate-impacto-nulo.test.ts` (C20). (C19, C20)
- Pruebas existentes que cambian a propósito: `tests/gate-mecanico.test.ts:151` (todos manuales: hoy espera `review`, salida 3 y «REVIEW»; pasa a «no aplica», salida 0); `tests/gate-verify-dev.test.ts:78` (su segunda mitad, un criterio `verify: manual`: hoy espera «REVIEW» en `tests/gate-verify-dev.test.ts:102`; pasa a «NO APLICA») y `tests/gate-verify-dev.test.ts:106` (un criterio `verify: dev`, que el lector marca como manual en `packages/gate/src/dynamic.ts:163`, así que cae en `soloManual`: hoy espera «REVIEW» en `tests/gate-verify-dev.test.ts:117`; pasa a «NO APLICA»). Motivo: R-CMP-002, acotado por D-004, cambia exactamente ese comportamiento. `tests/preparacion-ambiente.test.ts` ya no cambia (la preparación fallida sigue en REVIEW) ni `tests/comando-fallo-entorno.test.ts` (fija la respuesta 0,5 del evaluador, que se conserva).
- Impactos declarados: ninguno; el ticket no declara sincronización, migración ni contenedores.
- Tamaño previsto: unas 380 líneas (80 de producción, 300 de pruebas nuevas o ajustadas), 20 criterios.
- Si excede el tope: no excede el tope (600 de `delivery-budget`).
- Rollback (obligatorio): revertir el commit del ticket con `git revert <hash>`; los recibos escritos con `noAplica` siguen siendo legibles porque el campo es opcional y los lectores lo ignoran, y `analysis` vuelve a decidir como hoy.

## Criterios de aceptación

- [x] C1. Con el vector del recibo `GR-20261022-AGENT-SINCRONIZADOR-ACTUALIZACION-CAMBIO-20261021-analysis-1` (`nombra_archivos_reales=0.33`, el resto sobre `approveAt`) más `archivos_existen` en `pass`, `decide` devuelve `approve`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C2. Con el mismo vector, `archivos_existen` en `warn` deja a `decide` en `review`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C3. Con el mismo vector, `archivos_existen` en `skip` deja a `decide` en `review`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C4. Con `archivos_existen` en `pass`, otra proposición en banda además de `nombra_archivos_reales` deja a `decide` en `review`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C5. Con `archivos_existen` en `pass`, `nombra_archivos_reales=0.05` deja a `decide` en `block`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C6. El motivo del `approve` de C1 nombra a `archivos_existen` como respaldo de `nombra_archivos_reales`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C7. `runGate` de `analysis` con un evaluador guionado que deja `nombra_archivos_reales=0.46` como única en banda, sobre un ticket cuyas citas existen, escribe un recibo `approve`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C8. `runGate` de `plan` con citas existentes, con una proposición en banda, sigue escribiendo un recibo `review`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C9. `qa-mechanical` con todos los criterios `verify: manual` escribe un recibo «no aplica»: `noAplica` con el motivo, `escalatedTo` nulo.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C10. Con todos los criterios `verify: manual`, `runGate` de `qa-mechanical` devuelve código de salida 0 con «NO APLICA» en la salida.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C11. Un único criterio `verify: dev` deja un recibo «no aplica».
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C12. Un criterio cuyo comando no existe sigue dejando un recibo `review` con `escalatedTo` en `human`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C13. Un criterio que agota el tiempo sigue dejando un recibo `review`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C14. Una preparación del ambiente que falla sigue dejando un recibo `review`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C15. Un criterio manual junto a otro con comando que pasa deja un recibo `approve` sin campo `noAplica`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C16. Con todos los criterios con comando en verde, el recibo es `approve` sin campo `noAplica`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C17. `estadoPublicoDelTicket` no cuenta como compuerta pendiente un recibo «no aplica» de `qa-mechanical`.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C18. `markFromReceipt` sobre el recibo «no aplica» de C9 no marca ningún criterio.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C19. Las pruebas existentes ajustadas a propósito pasan con la aserción de «no aplica».
      <!-- test: npx vitest run tests/gate-mecanico.test.ts tests/gate-verify-dev.test.ts -->
- [x] C20. Las pruebas de regresión de la decisión, del evaluador por comando, de la preparación del ambiente, del análisis por tipo, de las citas, del marcado de criterios pasan sin cambios.
      <!-- test: npx vitest run tests/gate-decide.test.ts tests/comando-fallo-entorno.test.ts tests/preparacion-ambiente.test.ts tests/diagnostico-por-tipo.test.ts tests/statehash-archivos-citados.test.ts tests/cierre-criterios.test.ts tests/gate-impacto-nulo.test.ts -->

## Puntos

```json
[]
```

## Implementación

Modo: flujo completo (el ticket cambia una compuerta del propio harness). Se siguió el plan aprobado paso por paso; pruebas primero, vistas en rojo (10 de 16 fallaban por la regla nueva; las de regresión C12 a C16 pasaban antes y después).

- `packages/gate/src/decide.ts`: `GateDefinition.respaldoMecanico`, el tipo `RespaldoMecanico`, la función pura `respaldadasPorChequeos(definición, chequeos)` y el parámetro opcional `respaldadas` de `decide`. Una proposición en banda respaldada sale de `inBand`, de `notApproving` y de la banda firmada, después del veto del `block` (que no cambia, D-003). `GateDecision.noAplica`.
- `packages/gate/src/definitions.ts`: `ANALYSIS_GATE` declara `nombra_archivos_reales` respaldada por `archivos_existen`; `PLAN_GATE` no.
- `packages/gate/src/receipt.ts`: `GateReceipt.noAplica` opcional y aditivo (sin subir `receiptVersion`); `buildReceipt` lo copia.
- `packages/engine/src/gate.ts`: `runGate` pasa los respaldos comprobados a `decide` y deja una nota en el recibo cuando la banda se resolvió por el chequeo; la rama `soloManual` decide `approve` del motor sin proposiciones y con `noAplica`; el informe dice «RESULTADO: NO APLICA». La preparación fallida y la falla del entorno tras la evaluación no cambian (D-004).
- Desvío menor del plan, declarado: `decide` recibe `respaldadas` como lista de `{ propositionId, checkId }` y no de ids sueltos, para que el motivo del `approve` pueda nombrar el chequeo (C6) sin que `decide` conozca la definición; `respaldadasPorChequeos` arma esa lista y la usan `runGate` y las pruebas de C1 a C6.
- Pruebas: `tests/gate-sin-review-espurio.test.ts` (nuevo, C1 a C18). Cambiadas a propósito, como declara el plan: `tests/gate-mecanico.test.ts` («si todos los criterios son manuales…») y `tests/gate-verify-dev.test.ts` (sus dos casos de criterio manual o `verify: dev`) pasan de REVIEW a NO APLICA. Ninguna otra prueba existente se tocó.
- Verificado en el cambio: `npm run build` limpio; `eslint` y `prettier --check` limpios en los archivos tocados; `tsc --noEmit` solo reporta errores que ya traían `tests/*-vista*.test.ts` y `tests/ajustes-proveedores.test.ts`, ajenos al ticket.

## Pruebas

Directorio de ejecución: la raíz del worktree (o del repositorio tras integrar). Requisitos de ambiente: Node 24 y `npm ci` hecho; ningún servicio externo, ninguna clave.

1. `npx vitest run tests/gate-sin-review-espurio.test.ts` — esperado: 16 pruebas en verde (C1 a C18).
2. `npx vitest run tests/gate-mecanico.test.ts tests/gate-verify-dev.test.ts` — esperado: 24 en verde con la aserción «NO APLICA» (C19).
3. `npx vitest run tests/gate-decide.test.ts tests/comando-fallo-entorno.test.ts tests/preparacion-ambiente.test.ts tests/diagnostico-por-tipo.test.ts tests/statehash-archivos-citados.test.ts tests/cierre-criterios.test.ts tests/gate-impacto-nulo.test.ts` — esperado: 99 en verde, sin cambios en esos archivos (C20).
4. Regresión ampliada corrida por el agente: `npx vitest run tests/autonomous-*.test.ts tests/code-review*.test.ts tests/entrega-tope.test.ts tests/estado-publico*.test.ts tests/gate-*.test.ts tests/qa-*.test.ts tests/receipt*.test.ts tests/recibo-motivos.test.ts tests/transitions.test.ts tests/umbrales-por-evaluador.test.ts` — 41 archivos, 611 pruebas en verde.

Validación manual: ninguna necesaria. Para verla en un registro real, `node packages/cli/dist/main.js gate qa-mechanical --id <ticket con todos los criterios verify: manual>` debe imprimir «RESULTADO: NO APLICA» y salir con 0; los 4 REVIEW viejos de SaiOpenCloud no se reescriben (append-only).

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
    "reference": "worktree:sha256:0f08445e1af0814b964d569b5de378f70b21ba9404c5619153c190c80a0f56b8",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/code-review.ts",
      "packages/engine/src/gate.ts",
      "packages/engine/src/revision-previa.ts",
      "packages/gate-command/src/command.ts",
      "packages/gate/src/decide.ts",
      "packages/gate/src/definitions.ts",
      "packages/gate/src/receipt.ts",
      "tests/ajustes-proveedores.test.ts",
      "tests/comando-fallo-entorno.test.ts",
      "tests/gate-mecanico.test.ts",
      "tests/gate-sin-review-espurio.test.ts",
      "tests/gate-verify-dev.test.ts",
      "tests/preparacion-ambiente.test.ts"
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
    "technical_summary": "analysis toma el resultado de archivos_existen como respaldo de nombra_archivos_reales; qa-mechanical con todos los criterios manuales decide NO APLICA sin escalar; la falla del entorno sigue en REVIEW.",
    "functional_summary": "Un análisis con archivos que existen ya no queda en REVIEW solo por esa proposición, y un ticket sin criterios por comando no espera una firma.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Cambia la decisión de dos compuertas; los recibos viejos se siguen leyendo (campo noAplica opcional)."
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
    "notes": "Fase de implementación en un subagente sonnet de la corrida orquestada: la sesión no expone tokens ni costo, así que no se declaran números. El gasto completo queda en la sesión del orquestador.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación de la corrida orquestada; la sesión no expone sus totales",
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
    "at": "2026-10-23T22:43:25.997Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-23T23:32:59.710Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-23T23:35:59.983Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se representa «no aplica» en el recibo de qa-mechanical?\",\"eleccion\":\"outcome approve con actor engine, sin escalada, y un campo opcional noAplica con el motivo; la salida del CLI dice NO APLICA\",\"alternativas\":[\"outcome nuevo not_applicable en GateOutcome\",\"seguir en review con escalatedTo nulo\"],\"criterio\":\"menor superficie: un outcome nuevo toca todos los lectores de recibos; review sin escalada lo siguen contando turno.ts y veredictoDeCompuerta como pendiente; approve con actor engine tiene precedente en la revisión del diff sin revisores\",\"fuente\":\"packages/engine/src/code-review.ts:531, packages/server/src/turno.ts:137, packages/engine/src/receipts.ts:139\",\"reversion\":\"revertir el commit del ticket; los recibos escritos conservan el campo opcional y los lectores lo ignoran\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:00.381Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Una corrida mixta, con criterios que pasan y otros con falla del entorno, es «no aplica»?\",\"eleccion\":\"sí, si ningún criterio falló de verdad: el recibo lista los criterios sin probar y markFromReceipt no los marca\",\"alternativas\":[\"seguir en review la corrida mixta\"],\"criterio\":\"la spec dice «cuyo único fallo es del entorno»; el criterio sin probar queda sin marcar y lo prueba el responsable en awaiting_user_tests\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s3-compuertas/spec.md:26, packages/engine/src/append.ts:1137\",\"reversion\":\"revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:00.727Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué pasa con nombra_archivos_reales bajo blockAt cuando archivos_existen da pass?\",\"eleccion\":\"nada cambia: el respaldo del chequeo solo resuelve la banda, el block y la regla de bloqueo aislado siguen como hoy\",\"alternativas\":[\"tratar también el block como respaldado\"],\"criterio\":\"opción conservadora: la spec solo pide que la banda sola no produzca REVIEW\",\"fuente\":\".valmen/features/corrida-autonoma/spec/s3-compuertas/spec.md:8, packages/gate/src/decide.ts:523\",\"reversion\":\"revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-23T23:37:50.938Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-23T23:52:03.646Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Qué casos de qa-mechanical quedan como «no aplica»?\",\"eleccion\":\"solo la rama soloManual (todos los criterios manuales, sin proposiciones); preparación fallida, comando inexistente y tiempo agotado siguen en REVIEW como hoy; reemplaza D-002 y acota D-001 a esa rama\",\"alternativas\":[\"también las fallas del entorno (D-002 original)\"],\"criterio\":\"decisión del PO: en una falla del entorno nada se probó, así que la revisión es legítima\",\"fuente\":\"respuesta del PO por AskUserQuestion, vía el orquestador: «Ajustar y aprobar (Recomendado)»\",\"reversion\":\"revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-23T23:57:15.933Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"source\":\"cli\",\"quote\":\"Ajustar y aprobar (Recomendado)\",\"planHash\":\"sha256:2c6ad1cc47c817f7ffb75fd2eb9595ec844044dd609d505936881cf2bc9bd0f1\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-23T23:57:52.049Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan Andrade (recibo GR-20261023-BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023-plan-3, canal cli, decidida 2026-10-23T23:57:52.043Z): Ajustar y aprobar (Recomendado)"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-23T23:57:52.456Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan Andrade (fuente cli), plan sha256:2c6ad1cc47c817f7ffb75fd2eb9595ec844044dd609d505936881cf2bc9bd0f1."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-23T23:57:52.456Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-23T23:58:16.749Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-24T00:04:02.065Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-24T00:04:09.479Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T00:04:24.742Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":487,\"borradas\":18,\"total\":505,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:06.904Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:12:58.730Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:41.514Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:41.974Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:42.468Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:42.738Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:42.988Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:43.224Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:43.441Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
