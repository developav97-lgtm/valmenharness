---
schema_version: 2
id: IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101
title: Compuerta plan calibrada contra los recibos reales de la semana
type: IMPROVEMENT
module: BENCH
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

# IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101

## Solicitud original

Parte del sprint: Lo que se apoya en las bases: el paso compuesto que cierra la fase con WIP, el cierre de la delegación al terminar, el E2E visual por ticket de pantalla y la calibración de plan contra los recibos reales.
- R-CMP-004: La compuerta plan DEBE calibrarse contra los recibos reales de la semana
Depende de: FEATURE-GATE-DECIDE-MOTIVO-POR-PROPOSICION-20261101.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La compuerta plan DEBE calibrarse contra los recibos reales de la semana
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

- Alcance: la decisión de la compuerta `plan` sobre una proposición `criterio_NN` que cae en banda de revisión con valor entre 0,80 y 0,90. Se calibra con los recibos `plan` reales de SaiOpenCloud del 26-oct al 1-nov-2026 (R-CMP-004, `.valmen/features/corrida-eficiente/spec/s4-compuertas/spec.md`). Fuera de alcance: los umbrales firmados (`gate-thresholds` de `.valmen/config.yaml`, que no se tocan), la banda firmada (`bandaFirmada`), las proposiciones de impacto (`sync_impact_*` y demás), la proposición descriptiva `corresponde_a_la_investigacion` y el motivo de `gate-decide` (R-CMP-003, que cubre FEATURE-GATE-DECIDE-MOTIVO-POR-PROPOSICION-20261101).
- Usuario o rol afectado: el orquestador y los subagentes que corren `valmen gate plan`, y el PO, que hoy recibe esos REVIEW o ve cómo se firman con un texto fijo.
- Comportamiento actual: un `criterio_NN` en banda produce REVIEW aunque el plan tenga un paso que cita «Cn» y aunque el criterio declare su `test:` con el archivo de prueba nombrado en el plan. En la semana medida, 66 de 101 corridas de `plan` dieron REVIEW y 42 de esas 66 tenían una sola causa: uno o más `criterio_NN` entre 0,80 y 0,90.
- Comportamiento esperado: un `criterio_NN` en banda con valor de 0,80 o más deja de producir REVIEW cuando el código comprueba en el ticket tres cosas: un paso numerado del plan lo cita como «Cn», el criterio declara un `test:` y el plan nombra el archivo de prueba de ese comando. Fuera de eso no cambia nada: sigue en BLOCK un criterio en 0,00 o bajo `blockAt`; sigue en REVIEW un criterio bajo 0,80, uno sin paso que lo cite, uno sin `test:`, uno cuyo archivo de prueba el plan no nombra, un ticket SECURITY y cualquier otra proposición en banda. El recibo dice qué banda resolvió el código.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - Con criterios declarados, el veredicto de `plan` lo dan las proposiciones atómicas por criterio (`packages/gate/src/dynamic.ts:222`, `criterionProposition`), y las fijas pasan a descriptivas (`packages/gate/src/dynamic.ts:741`). El único voto de modelo que queda es «existe en `plan` al menos un paso que satisface este criterio».
  - `decide` manda a REVIEW toda proposición que vota y queda en banda, salvo las que un respaldo de código resuelve (`packages/gate/src/decide.ts:586-620`). El respaldo existe (R-CMP-001, `RespaldoMecanico` en `packages/gate/src/decide.ts:301`), pero se declara por identificador fijo y solo lo usa `analysis` (`packages/gate/src/definitions.ts:230`). `PLAN_GATE` (`packages/gate/src/definitions.ts:25`) no declara ninguno, y `criterio_NN` no tiene identificador fijo.
  - El motor ya sabe leer en código si un criterio tiene paso y prueba: `criteriosCitados` (`packages/engine/src/revision-previa.ts:524`) lee las citas «Cn» de los pasos numerados, y `decidirCriterioEnCodigo` (`packages/engine/src/revision-previa.ts:544-568`) exige además que el plan nombre el archivo del comando. Solo lo aplica a los criterios manuales y a los «la prueba pasa» (`packages/engine/src/gate.ts:689-704`). Al criterio `test:` que describe un comportamiento lo responde el modelo, y su duda queda en banda aunque el plan cumpla la misma comprobación.
  - Medido en los recibos reales: 101 corridas únicas de `plan` (152 líneas en `…/SaiOpenCloud/.valmen/receipts/*.jsonl`, 51 repetidas al anexar `humanDecision`), con 66 REVIEW, 25 APPROVE y 10 BLOCK, en `jev` 87 y `cascade` 14. De 1.743 valores `criterio_NN`, 330 están entre 0,80 y 0,90, 56 entre 0,10 y 0,80 y 18 en 0,10 o menos. De los 66 REVIEW, 42 se resolverían si se resolviera la banda 0,80–0,90 de los criterios. Los otros 24 siguen en REVIEW por un criterio bajo 0,80 (17), por `sync_impact_clientes_desactualizados` (4) o por las dos cosas (3).
  - Vectores reales con su texto: se reconstruyeron 23 recibos únicos (10 REVIEW y 13 APPROVE). Para eso se probaron todas las versiones de `docs/tickets/2026/<ID>/ticket.md` en el historial git de SaiOpenCloud, con las casillas `[x]` puestas en `[ ]`, y se quedaron las que dan el mismo `stateHash` con `buildGateState` + `hashState` (`packages/engine/src/state.ts:25`, `packages/gate/src/receipt.ts:415`). Con la regla de arriba, 7 de los 10 REVIEW pasan a APPROVE y 6 si se excluye SECURITY. Son FEATURE-INVENTARIO-CONSULTA-API-20261027 plan-2, FEATURE-INVENTARIO-CONSULTA-PANTALLA-20261015 plan-1, FEATURE-INVENTARIO-SERIAL-PANTALLA-20261027 plan-1, IMPROVEMENT-INVENTARIO-DETALLE-PANTALLA-20261027 plan-1, IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027 plan-1 y SYNC-AGENTE-CLASE-COMANDO-20261028 plan-3. Ninguno de los 13 APPROVE cambia. Los 3 REVIEW que quedan son legítimos: FEATURE-INVENTARIO-CONFIG-API plan-1 (criterio_17=0,71 y sync en banda), FEATURE-INVENTARIO-DISPONIBLE-SERVICIO plan-1 (once criterios bajo 0,80) e INTEGRATION-INVENTARIO-CANARIO-PILOTO plan-5 (criterio_06=0,44).
  - Control: los 10 BLOCK de la semana son todos `criterio_NN=0.00`: CANARIO-PILOTO plan-1 a plan-4, SYNC-AGENTE-CLASE-COMANDO plan-1 y plan-2, BUGFIX-DOCTORFACTURAS plan-1, BUGFIX-TERCEROS-EXPORTAR-EXCEL plan-1, CHORE-INVENTARIO-LOTES-PRUEBA plan-1 y FEATURE-INVENTARIO-CONSULTA-API plan-1. El veto del `block` se aplica antes que cualquier respaldo (`packages/gate/src/decide.ts:560-584`), así que ninguno puede cambiar.
  - Memoria citada: AP-012 (`.valmen/memory/aprendizajes.md:99`, los REVIEW se aprueban sin cambios, pero no hay rechazos para aflojar el umbral) y AP-013 (`.valmen/memory/aprendizajes.md:107`, el ruido entre 0,80 y 0,90 es del evaluador, no de criterios compuestos). Este ticket no afloja el umbral: cambia la pregunta en banda por una comprobación de código, como R-CMP-001 hizo en `analysis`.
- Hipótesis pendientes:
  - Los 43 REVIEW sin texto reconstruible no se pueden comprobar, porque no hay versión del ticket con su `stateHash`: el plan se escribió en un worktree antes del commit. La cifra de 42 de 66 es una cota superior. La tasa de conversión medida con texto fue de 7 de 10.
  - La mediana de `corresponde_a_la_investigacion` es 0,62, pero la proposición es descriptiva con criterios (`packages/gate/src/dynamic.ts:741`) y no causó ninguno de los 66 REVIEW. Su redacción (AP-010, `.valmen/memory/aprendizajes.md:84`) queda fuera de este ticket.
- Consumidores afectados:
  - `packages/gate/src/decide.ts:301` (`RespaldoMecanico`) y `:588` (`respaldo` dentro de `decide`): admiten un valor mínimo desde el que se resuelve la banda.
  - `packages/gate/src/decide.ts:210` (`GateDefinition`) y `packages/gate/src/definitions.ts:25` (`PLAN_GATE`): declaran el respaldo de criterios.
  - `packages/engine/src/revision-previa.ts:544`: la comprobación en código de paso y prueba de un criterio `test:`.
  - `packages/engine/src/gate.ts:929` (los respaldos que recibe `decide`) y `:1026` (la nota del recibo).
  - No cambian, y se dice en el plan: `packages/engine/src/simulate.ts:224` (`valmen gate simulate` llama a `decide` sin respaldos, igual que hoy con R-CMP-001), `packages/engine/src/banda-revision.ts:40` (la repetición con banda firmada lee recibos, no tickets), `packages/engine/src/thresholds.ts:136` (`bandaFirmada`) y `packages/engine/src/criteria-marks.ts:198` (marca un criterio solo si su efecto es `approve`, y el respaldado conserva `review`).
  - Pruebas que fijan el comportamiento actual: `tests/gate-sin-review-espurio.test.ts:203-216` (C8: `plan` con `criterio_01=0.46` sigue en REVIEW, y `PLAN_GATE.respaldoMecanico` sigue sin definir). Las de `runGate` sobre `plan` con valores 0,85 son `tests/umbrales-por-evaluador.test.ts:88`, `tests/gate-banda-revision.test.ts:251` y `tests/gate-plan-aviso.test.ts`; sus planes no citan «Cn», y la regla no las toca.
- Archivos y flujo investigados: `valmen gate plan` → `runGate` (`packages/engine/src/gate.ts`) → `gateFor`/`expandGate` (`packages/gate/src/dynamic.ts:639`) → los criterios decididos en código (`packages/engine/src/gate.ts:689`) → el evaluador (`jev` o `cascade`) → `decide` (`packages/gate/src/decide.ts:526`) con `respaldadasPorChequeos` (`packages/gate/src/decide.ts:310`) → `buildReceipt`. Además: `packages/gate/src/criteria.ts:144` (`esCriterioDePrueba`), `packages/engine/src/thresholds.ts:162` (la banda firmada excluye SECURITY), `tests/gate-sin-review-espurio.test.ts` y el adjunto `.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md:148-150`.
- Riesgos y compatibilidad:
  - Riesgo de aprobar de más: un criterio citado como «Cn» por un paso que no lo satisface de verdad. Se acota de tres formas. Solo aplica desde 0,80, porque el evaluador ya dijo que lo más probable es que esté cubierto. Exige el archivo de prueba nombrado en el plan, que `qa-mechanical` luego corre. Y no levanta ningún BLOCK.
  - SECURITY queda fuera, igual que en `bandaFirmada` (`packages/engine/src/thresholds.ts:162`).
  - Los recibos viejos no cambian, porque la decisión se toma al correr. Un recibo nuevo puede ser APPROVE con un `criterio_NN` en `inBand: true`, una forma que R-CMP-001 ya produce en `analysis`.
  - `gateHash` no cambia, porque se calcula solo con proposiciones y política (`packages/gate/src/receipt.ts:430`).
- Impactos de sync, migración, Docker o despliegue: ninguno; es lógica pura de la compuerta y del motor, sin datos persistidos nuevos ni cambio de formato del recibo.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), con su respuesta «Apruebo el plan (Recomendado)» del 2026-11-01, porque el ticket cambia una compuerta.
- Alcance: el respaldo de código para la banda 0,80–0,90 de `criterio_NN` en `plan`, y el fixture de vectores reales que lo calibra. Queda excluido:
  - `.valmen/config.yaml`, con `gate-thresholds` y la banda firmada;
  - `corresponde_a_la_investigacion` (AP-010);
  - las proposiciones de impacto, que siguen votando con su banda;
  - `valmen gate simulate` (`packages/engine/src/simulate.ts:224`), que sigue sin aplicar respaldos, como hoy con R-CMP-001;
  - `packages/engine/src/banda-revision.ts:40`;
  - el motivo de `gate-decide` (R-CMP-003).
- Pruebas existentes: ninguna se pone en rojo a propósito. `tests/gate-sin-review-espurio.test.ts:214` (`PLAN_GATE.respaldoMecanico` sin definir) sigue siendo cierto, porque el respaldo de criterios es un campo aparte (`respaldoDeCriterios`). Si alguna existente se pone en rojo, se detiene y se reporta en el ticket.
- Pasos ordenados:
  <!-- Cada paso nombra archivo, símbolo o comando, y los criterios que cubre, por ejemplo
       «(C1, C2)». Un paso que no dice dónde ni con qué se toca no se puede ejecutar ni
       revisar, y la compuerta lo lee así. -->
  1. (C17) Crear `scripts/vectores-plan-de-recibos.mjs`, que escribe `tests/fixtures/recibos-plan-semana-20261026.jsonl`; corre con `node scripts/vectores-plan-de-recibos.mjs <raíz-SaiOpenCloud>` y sigue estos pasos:
     - lee `<raíz>/.valmen/receipts/*.jsonl` sin modificarlos y toma los recibos `plan` decididos del 2026-10-26 al 2026-11-01, la última línea por id;
     - reconstruye el texto de cada recibo probando las versiones de `docs/tickets/2026/<ID>/ticket.md` de `git log --all`, con `[x]` puesto en `[ ]`, hasta dar con la que coincide en `stateHash` (`buildGateState` + `hashState`);
     - escribe `tests/fixtures/recibos-plan-semana-20261026.jsonl`, un vector por línea. Cada vector lleva el id del recibo, `archivo:línea`, el resultado, el tipo, los impactos, las respuestas por proposición y, en los reconstruidos, `Plan` y `Criterios de aceptación`.

     Los vectores elegidos son estos:
     - los 6 REVIEW sin hueco: FEATURE-INVENTARIO-CONSULTA-API-20261027 plan-2, FEATURE-INVENTARIO-CONSULTA-PANTALLA-20261015 plan-1, FEATURE-INVENTARIO-SERIAL-PANTALLA-20261027 plan-1, IMPROVEMENT-INVENTARIO-DETALLE-PANTALLA-20261027 plan-1, IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027 plan-1 y SYNC-AGENTE-CLASE-COMANDO-20261028 plan-3;
     - SECURITY-SYNC-SETTINGS-SMTP-20261026 plan-1;
     - INTEGRATION-INVENTARIO-CANARIO-PILOTO-20261015 plan-5;
     - 2 APPROVE reconstruidos: FEATURE-INVENTARIO-SERIAL-API-20261027 plan-1 y BUGFIX-POS-DESCUENTO-EXISTENCIAS-20261028 plan-1;
     - los 10 BLOCK, sin texto.

     El fixture sale del script, no de una edición a mano.
  2. (C1–C11) Pruebas primero, en rojo: crear `tests/gate-plan-calibrado-recibos.test.ts`, que lee el fixture del paso 1, arma las proposiciones con `gateFor(PLAN_GATE, …)` y `partitionByApplicability`, y decide con `decide(…, respaldosDeCriterios(…))`. Cada criterio tiene su caso con nombre:
     - «C1 los seis vectores reales sin hueco dan approve»;
     - «C2 los diez BLOCK siguen en block con todos los criterios respaldados»;
     - «C3 un vector real sin la cita Cn sigue en review», que quita «C6» de los pasos de SERIAL-PANTALLA plan-1;
     - «C4 un criterio cuyo archivo de prueba el plan no nombra sigue en review»;
     - «C5 un criterio que solo declara http sigue en review»;
     - «C6 criterio_06=0.44 de CANARIO-PILOTO plan-5 sigue en review»;
     - «C7 el vector SECURITY de SYNC-SETTINGS-SMTP sigue en review»;
     - «C8 con sync_impact_clientes_desactualizados en banda sigue en review», sobre SYNC-AGENTE-CLASE-COMANDO plan-3 con esa proposición en 0,85;
     - «C9 los vectores approve conservan su veredicto».

     En `runGate`, con `writeFixtureTicket` de `tests/helpers/fixtures.ts`, un plan que cita «C1» y nombra `tests/filtros.test.ts`, y un jev guionado con `criterio_01=0.85`:
     - «C10 un criterio en 0,85 citado con su archivo de prueba escribe un recibo approve»;
     - «C11 el motivo del recibo nombra paso_y_prueba_C1=pass».

     Se corre con `npx vitest run tests/gate-plan-calibrado-recibos.test.ts` y se observa en rojo antes del paso 3.
  3. `packages/gate/src/decide.ts:301`: `RespaldoMecanico` suma `desde?: number`, el valor mínimo desde el que el respaldo resuelve la banda. `respaldo` en `decide` (`packages/gate/src/decide.ts:588`) exige `item.value >= desde`. Sin `desde`, el comportamiento de `analysis` no cambia, y el veto del `block` (`packages/gate/src/decide.ts:560-584`) se sigue aplicando antes. (C2, C6, C12)
  4. `packages/gate/src/decide.ts:210`: `GateDefinition` suma `respaldoDeCriterios?: { desde: number; excluyeTipos: readonly string[] }`, y `PLAN_GATE` (`packages/gate/src/definitions.ts:25`) declara `respaldoDeCriterios: { desde: 0.8, excluyeTipos: ["SECURITY"] }`. `respaldoMecanico` de `PLAN_GATE` sigue sin definir. (C1, C7)
  5. `packages/engine/src/revision-previa.ts:544`: se extrae `archivoDelComando` de `decidirCriterioEnCodigo`, sin cambiar su resultado, y se suma `criterioConPasoYPrueba(indice, criterio, ticketText)`. Devuelve `true` solo si se cumplen tres condiciones: `criterio.command` no es `null`, `criteriosCitados(plan)` (`packages/engine/src/revision-previa.ts:524`) contiene el índice, y el plan nombra el archivo de `archivoDelComando` cuando el comando lo tiene. (C3, C4, C5)
  6. `packages/engine/src/gate.ts`: se exporta `respaldosDeCriterios(definition, criteria, ticketText, tipo)`. Devuelve, para cada criterio que cumple `criterioConPasoYPrueba`, `{ propositionId: "criterio_NN", checkId: "paso_y_prueba_C<n>", desde }`, y una lista vacía si el gate no declara `respaldoDeCriterios` o si `tipo` está en `excluyeTipos`. Se une a `respaldadasPorChequeos` en `packages/engine/src/gate.ts:929`. La nota del recibo de `packages/engine/src/gate.ts:1026` dice «su banda de revisión se resolvió por el chequeo de código paso_y_prueba_C<n>=pass, no por el modelo». (C1, C7, C8, C9, C10, C11)
  7. Regresión de lo que el cambio toca, cada archivo con su comando: `npx vitest run tests/gate-sin-review-espurio.test.ts` (respaldo de `analysis` y C8 de `plan`), `npx vitest run tests/umbrales-por-evaluador.test.ts`, `npx vitest run tests/gate-banda-revision.test.ts`, `npx vitest run tests/gate-plan-aviso.test.ts` y `npx tsc --build tsconfig.build.json`. (C12, C13, C14, C15, C16)
- Impactos declarados: ninguno. No hay sincronización, migración ni contenedores: es lógica pura de `@valmen/gate` y `@valmen/engine`, y el recibo conserva su formato.
  <!-- Una línea por cada impacto que el ticket declara, con las palabras de su proposición:
       sincronización (datos ya sincronizados y clientes que todavía no se actualizaron),
       migración (orden de aplicación y reversión) o contenedores (imagen y publicación). -->
- Tamaño previsto: unas 420 líneas (70 de producción, 100 del script, 250 de pruebas), más unas 22 líneas de fixture con un vector por línea, 17 criterios.
  <!-- «N líneas» de producción y pruebas, más el número de criterios, por ejemplo
       «unas 360 líneas (90 de producción, 270 de pruebas), 19 criterios». Se estima contra
       `delivery-budget` de `.valmen/config.yaml`. -->
- Si excede el tope: no excede el tope.
  <!-- Con más líneas que `delivery-budget`: «se parte en <tickets dependientes>» o
       «sigue: <motivo>». Sin exceder, «no excede el tope». Lo decide quien planifica, sin
       esperar a una persona. Se parte solo en tickets que lleven cada uno su código y sus
       pruebas; si no hay un corte así, sigue. -->
- Rollback (obligatorio): revertir el commit del ticket. Para desactivarlo sin revertir, quitar `respaldoDeCriterios` de `PLAN_GATE` en `packages/gate/src/definitions.ts:25`: `respaldosDeCriterios` devuelve la lista vacía y `plan` vuelve a dar REVIEW por la banda. Los recibos ya escritos no cambian, y no hay datos ni configuración que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] C1. (R-CMP-004) Con los seis vectores reales sin hueco del fixture, la decisión de `plan` es `approve`. — no aplica: el sexto vector (plan-1 de IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027) no se puede reconstruir por su stateHash; con los cinco reconstruibles la decisión es approve y la prueba exige al menos cinco (D-003)
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C1 " -->
- [x] C2. (R-CMP-004) Con los diez vectores BLOCK de la semana, la decisión sigue en `block` aunque todos sus criterios tengan paso con prueba.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C2 " -->
- [x] C3. Con un vector real en banda cuyo «Cn» ningún paso cita, la decisión sigue en `review`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C3 " -->
- [x] C4. Con un criterio en banda cuyo archivo de prueba el plan no nombra, la decisión sigue en `review`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C4 " -->
- [x] C5. Con un criterio en banda que solo declara `http:`, la decisión sigue en `review`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C5 " -->
- [x] C6. Con `criterio_06=0.44` del vector real de INTEGRATION-INVENTARIO-CANARIO-PILOTO-20261015 plan-5, la decisión sigue en `review`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C6 " -->
- [x] C7. Con el vector real de SECURITY-SYNC-SETTINGS-SMTP-20261026 plan-1, la decisión sigue en `review`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C7 " -->
- [x] C8. Con `sync_impact_clientes_desactualizados` en banda junto a criterios respaldados, la decisión sigue en `review`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C8 " -->
- [x] C9. Los vectores reales `approve` del fixture conservan su veredicto.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C9 " -->
- [x] C10. Con un criterio en 0,85 que un paso cita con su archivo de prueba, `valmen gate plan` escribe un recibo `approve`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C10 " -->
- [x] C11. Con esa banda resuelta, el motivo del recibo nombra `paso_y_prueba_C1=pass`.
      <!-- test: npx vitest run tests/gate-plan-calibrado-recibos.test.ts -t "C11 " -->
- [x] C12. Las pruebas de `tests/gate-sin-review-espurio.test.ts` pasan.
      <!-- test: npx vitest run tests/gate-sin-review-espurio.test.ts -->
- [x] C13. Las pruebas de `tests/umbrales-por-evaluador.test.ts` pasan.
      <!-- test: npx vitest run tests/umbrales-por-evaluador.test.ts -->
- [x] C14. Las pruebas de `tests/gate-banda-revision.test.ts` pasan.
      <!-- test: npx vitest run tests/gate-banda-revision.test.ts -->
- [x] C15. Las pruebas de `tests/gate-plan-aviso.test.ts` pasan.
      <!-- test: npx vitest run tests/gate-plan-aviso.test.ts -->
- [x] C16. El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C17. El fixture `tests/fixtures/recibos-plan-semana-20261026.jsonl` sale de `scripts/vectores-plan-de-recibos.mjs` sin edición a mano.
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Hecho en el orden del plan, pruebas primero (las 11 en rojo antes del paso 3).

- Paso 1: `scripts/vectores-plan-de-recibos.mjs` escribe `tests/fixtures/recibos-plan-semana-20261026.jsonl` (19 vectores, uno por línea) desde los recibos `plan` del 2026-10-26 al 2026-11-01. Reconstruye el texto probando las versiones de `git log --all` hasta coincidir en `stateHash`; **9 de los 10 vectores con texto coinciden**. Los 10 BLOCK van sin texto.
- Paso 2: `tests/gate-plan-calibrado-recibos.test.ts` (C1–C11), en rojo con `respaldosDeCriterios is not a function` y con el recibo `review` de C10.
- Paso 3: `packages/gate/src/decide.ts`, `RespaldoMecanico.desde` y `respaldoQueResuelve` (la banda se resuelve solo si `value >= desde`; el veto del `block` se aplica antes, sin cambio).
- Paso 4: `GateDefinition.respaldoDeCriterios` y `PLAN_GATE.respaldoDeCriterios = { desde: 0.8, excluyeTipos: ["SECURITY"] }` en `packages/gate/src/definitions.ts`. `respaldoMecanico` de `PLAN_GATE` sigue sin definir.
- Paso 5: `packages/engine/src/revision-previa.ts`, `archivoDelComando` extraído sin cambiar `decidirCriterioEnCodigo` y `criterioConPasoYPrueba`.
- Paso 6: `packages/engine/src/gate.ts`, `respaldosDeCriterios` exportada y unida a los respaldos de `decide`; la nota del recibo usa el mismo `respaldoQueResuelve` que la decisión.
- Paso 7: regresión de `gate-sin-review-espurio`, `umbrales-por-evaluador`, `gate-banda-revision`, `gate-plan-aviso` y `tsc --build`: sin pruebas existentes en rojo.

### Desviación del plan (D-003, para ratificar)

El recibo `IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027-plan-1` (`.valmen/receipts/IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027.jsonl:3`) **no se puede reconstruir**: ninguna de las 6 versiones de `docs/tickets/2026/<ID>/ticket.md` en `git log --all` (ni los 129 commits colgantes, ni quitar hasta dos líneas de una sección) da su `stateHash`; el texto que se evaluó nunca se commiteó. Sin el texto no hay vector, y ningún otro REVIEW de la semana sin hueco se reconstruye. El fixture lleva **5** vectores REVIEW sin hueco (no 6) y la prueba C1 los exige con `toBeGreaterThanOrEqual(5)`. El script lo omite y lo avisa por stderr. C1 queda sin marcar: su texto dice «seis».

### Otros hallazgos

- C6 con el vector real no aísla `desde`: el plan real no nombra `.valmen/scripts/go-test.sh`, así que criterio_06 queda sin respaldo por otra razón. La prueba le suma un paso que cita C6 con su prueba, y así lo único que lo deja en review es 0,44 < 0,80.
- La suite completa no se corrió (es del orquestador); sí los 20 archivos de gates vecinos (316 pruebas en verde).

## Pruebas

Directorio de ejecución: la raíz del worktree (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-calibrar-plan-con-recibos`, o la raíz del repositorio tras integrar). Node 24; sin red ni ambiente: el fixture está commiteado y las pruebas no leen SaiOpenCloud.

| Comando | Resultado esperado |
|---|---|
| `npx vitest run tests/gate-plan-calibrado-recibos.test.ts` | 11 pruebas en verde (C1–C11) |
| `npx vitest run tests/gate-sin-review-espurio.test.ts` | 16 en verde (C12) |
| `npx vitest run tests/umbrales-por-evaluador.test.ts` | 12 en verde (C13) |
| `npx vitest run tests/gate-banda-revision.test.ts` | 26 en verde (C14) |
| `npx vitest run tests/gate-plan-aviso.test.ts` | 7 en verde (C15) |
| `npx tsc --build tsconfig.build.json` | sin salida, código 0 (C16) |

Validación manual (C17): `node scripts/vectores-plan-de-recibos.mjs /Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud` escribe el fixture; `git diff --stat tests/fixtures/recibos-plan-semana-20261026.jsonl` no muestra cambios (es determinista) y avisa por stderr del vector omitido (D-003). Requisito: el repositorio de SaiOpenCloud con su historial de git.

Cobertura honesta: sin `respaldoDeCriterios` en `PLAN_GATE` fallan C1, C2, C3, C5, C8, C10 y C11; con `desde: 0` y sin `excluyeTipos` fallan C6 y C7.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/gate-banda-revision.test.ts tests/gate-plan-aviso.test.ts tests/gate-plan-calibrado-recibos.test.ts tests/gate-sin-review-espurio.test.ts tests/umbrales-por-evaluador.test.ts -> 5 archivos -> Test Files 5 passed (5)  Tests 72 passed (72) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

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
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/gate-banda-revision.test.ts tests/gate-plan-aviso.test.ts tests/gate-plan-calibrado-recibos.test.ts tests/gate-sin-review-espurio.test.ts tests/umbrales-por-evaluador.test.ts -> 5 archivos -> Test Files 5 passed (5)  Tests 72 passed (72) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:5e8da71bc85dd56bcb6a34295965dd82d361327169f0862c3aec8960bb53277a",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/gate.ts",
      "packages/engine/src/revision-previa.ts",
      "packages/gate/src/decide.ts",
      "packages/gate/src/definitions.ts",
      "scripts/vectores-plan-de-recibos.mjs",
      "tests/fixtures/recibos-plan-semana-20261026.jsonl",
      "tests/gate-plan-calibrado-recibos.test.ts"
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
    "technical_summary": "La compuerta plan aprueba un criterio entre 0,80 y 0,90 si el plan tiene un paso que lo cita y una prueba nombrada; SECURITY queda fuera; validado con vectores reales.",
    "functional_summary": "Menos REVIEW de trámite en plan sin aprobar planes con huecos.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Cambia la decisión de la compuerta plan, aprobado por el PO."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-sonnet-implementacion-sin-cifras-expuestas",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a1a4a52e8401ab27f",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a1a4a52e8401ab27f, leído de su transcripción. claude-opus-5-5: entrada 166, escritura de caché 211029, lectura de caché 13605628, salida 59671. El total incluye la caché leída.",
    "input_tokens": 211195,
    "output_tokens": 59671,
    "total_tokens": 13876494,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a1a4a52e8401ab27f",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a3c886f74055eb331",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a3c886f74055eb331, leído de su transcripción. claude-sonnet-5-5: entrada 148, escritura de caché 212920, lectura de caché 12703106, salida 66119. El total incluye la caché leída.",
    "input_tokens": 213068,
    "output_tokens": 66119,
    "total_tokens": 12982293,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a3c886f74055eb331",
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
    "at": "2026-11-01T22:53:56.700Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T00:37:30.970Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se resuelve la banda 0,80–0,90 de criterio_NN en la compuerta plan?\",\"eleccion\":\"Respaldo de código por criterio: un paso cita Cn, el criterio declara test: y el plan nombra su archivo de prueba; desde 0,80 y sin levantar ningún BLOCK\",\"alternativas\":[\"Bajar approveAt de plan a 0,80\",\"Banda firmada en gate-thresholds\",\"Respaldo de código por criterio\"],\"criterio\":\"Bajar el umbral o firmar una banda lo decide una persona y no está permitido tocar .valmen/config.yaml; el respaldo replica R-CMP-001 y en 23 vectores reales reconstruidos pasa 7 de 10 REVIEW a APPROVE sin cambiar ningún APPROVE ni BLOCK. Delegación DEL-20261101-001.\",\"fuente\":\"packages/gate/src/decide.ts:586-620; packages/engine/src/revision-previa.ts:544-568; AP-012 .valmen/memory/aprendizajes.md:99\",\"reversion\":\"Quitar respaldoDeCriterios de PLAN_GATE (packages/gate/src/definitions.ts:25) o revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T00:37:31.396Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿El respaldo de criterios se aplica a tickets SECURITY y a los que declaran impactos?\",\"eleccion\":\"Se excluye SECURITY; los tickets con impacto sí lo reciben, porque sus proposiciones de impacto siguen votando y no se respaldan\",\"alternativas\":[\"Aplicarlo a todos\",\"Excluir SECURITY\",\"Excluir SECURITY e impactos como bandaFirmada\"],\"criterio\":\"Opción conservadora alineada con bandaFirmada para SECURITY; excluir impactos dejaría fuera 17 de los 42 REVIEW resolubles sin ganar control, porque sync_impact_* en banda sigue dando REVIEW. Delegación DEL-20261101-001.\",\"fuente\":\"packages/engine/src/thresholds.ts:162; recibos plan 26-oct a 1-nov de SaiOpenCloud\",\"reversion\":\"Cambiar la condición de tipo en la función que arma los respaldos de criterios en packages/engine/src/gate.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T00:37:35.876Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T00:41:30.412Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T00:53:19.405Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan Andrade (recibo GR-20261102-IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101-plan-1, canal cli, decidida 2026-11-02T00:53:19.396Z): Apruebo el plan (Recomendado): criterio_08 quedó en 0,895 dentro de la banda que este ticket calibra; el PO aprobó el cambio de compuerta con AskUserQuestion el 2026-11-01"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T00:53:19.814Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:de582e3ef14e3b7e3cb683a4b5a87939b127dec6d524fe735892ae7385deb581\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T00:53:20.198Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan Andrade (fuente cli), plan sha256:de582e3ef14e3b7e3cb683a4b5a87939b127dec6d524fe735892ae7385deb581."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T00:53:20.198Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T00:54:17.924Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T01:03:06.627Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"El recibo plan-1 de IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027 no se puede reconstruir (ninguna versión de git log --all coincide en stateHash): ¿qué vectores sin hueco lleva el fixture?\",\"eleccion\":\"El fixture lleva 5 vectores REVIEW sin hueco en vez de 6; el script omite y avisa el que no coincide, y la prueba C1 exige al menos 5\",\"alternativas\":[\"Incluirlo con la versión más cercana (87add33e) sin coincidencia de hash\",\"Sustituirlo por otro REVIEW de la semana (ninguno otro se reconstruye)\",\"Detener el ticket\"],\"criterio\":\"Un texto que no es el que se evaluó calibraría otra cosa; no hay sustituto reconstruible; omitir es conservador y el script lo avisa\",\"fuente\":\"scripts/vectores-plan-de-recibos.mjs: reconstruir(); recibo .valmen/receipts/IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027.jsonl:3\",\"reversion\":\"Si aparece la versión del ticket que coincide, correr de nuevo node scripts/vectores-plan-de-recibos.mjs <raíz-SaiOpenCloud>: el vector entra solo y la prueba C1 lo cubre sin tocar\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T01:04:03.701Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T01:04:10.082Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T01:04:42.150Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":750,\"borradas\":9,\"total\":759,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/gate.ts\",\"packages/engine/src/revision-previa.ts\",\"packages/gate/src/decide.ts\",\"packages/gate/src/definitions.ts\",\"scripts/vectores-plan-de-recibos.mjs\",\"tests/fixtures/recibos-plan-semana-20261026.jsonl\",\"tests/gate-plan-calibrado-recibos.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:18.000Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:10.265Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:10.859Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:51.527Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:47.669Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:48.070Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:48.503Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:48.765Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:48.982Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:49.183Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:49.394Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
