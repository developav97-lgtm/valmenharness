---
schema_version: 2
id: FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129
title: Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume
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
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129

## Solicitud original

Parte del sprint: Las corridas aprueban REVIEW sin pedir nada al PO y lo dejan en el ticket, el PO ratifica en lote por feature y recibe el informe de cierre escrito y citado.
- R-AREV-001: El agente DEBE aprobar un análisis o plan en REVIEW dentro de la política por defecto cuando recomienda aprobar
- R-AREV-002: El agente NO DEBE aprobar un REVIEW cuando falta información
- R-AREG-001: Cada aprobación del agente o del revisor DEBE quedar escrita en el ticket en lenguaje legible
Depende de: FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129, FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El agente DEBE aprobar un análisis o plan en REVIEW dentro de la política por defecto cuando recomienda aprobar El agente NO DEBE aprobar un REVIEW cuando falta información Cada aprobación del agente o del revisor DEBE quedar escrita en el ticket en lenguaje legible
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-AREV-001: lo cubre FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 (Regla de aprobación de REVIEW por política por defecto con freno por falta de datos)
- R-AREV-002: lo cubre FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 (Regla de aprobación de REVIEW por política por defecto con freno por falta de datos)
- R-AREG-001: lo cubre FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129 (Registro append-only de aprobaciones y sección Aprobaciones del agente)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: cuando la corrida delegada u orquestada (`valmen delegation advance` y su herramienta MCP `avanzar_ticket_delegado`) y el siguiente paso de `valmen resume` se topan con un análisis o un plan en REVIEW y nadie pasó `--reason`, consultan la regla `decidirAprobacionDeReview` (ya integrada) y, si dice «aprueba el agente», aprueban sin preguntar al PO y dejan la aprobación escrita en el ticket. Si dice «frena» o «de una persona», se detienen y citan los motivos de la regla.
- Usuario o rol afectado: el agente que ejecuta una corrida delegada u orquestada, el orquestador que integra a los subagentes y el PO, que ratifica en lote lo aprobado por el agente antes de cerrar.
- Comportamiento actual: `resolverCompuerta` (`packages/cli/src/ceremony.ts:143-148`) detiene la corrida ante cualquier REVIEW sin `--reason`; `valmen resume` ofrece solo `review-agent` o dice que es de una persona (`packages/engine/src/next-step.ts:236-247`, `:329-340`, `:404-419`); la aprobación con `--reason` no deja entrada legible en el ticket ni un evento que `valmen ratify` lea.
- Comportamiento esperado: R-AREV-001 el agente aprueba el REVIEW dentro de la política por defecto cuando la regla lo permite; R-AREV-002 no aprueba cuando falta información (supuesto pendiente, proposición bajo 0,5, REVIEW repetido) ni lo que sigue siendo de una persona; R-AREG-001 cada aprobación queda en `### Aprobaciones del agente` con recibo, proposiciones en duda con su puntaje, motivo, quién aprobó y política, más un evento que `valmen ratify` lista.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la regla y el registro existen, pero ningún consumidor los llama. (1) `resolverCompuerta` (`packages/cli/src/ceremony.ts:109`) es la única cadena que decide una compuerta en REVIEW por delegación: con `outcome === "review"` y sin `motivo` devuelve un alto (`:143-148`); con `--reason` aprueba cualquier recibo REVIEW sin mirar puntajes ni supuestos y sin escribir nada legible en el ticket (`:149-166`). La delegación la invoca por `resolverPorDelegacion` (`packages/cli/src/delegation.ts:144-168`) desde `advanceDelegated` para `analysis` (`:213`) y `plan` (`:226`), pasando `options.reason`. (2) `computeNextStep` (`packages/engine/src/next-step.ts:208`) solo conoce el camino por autorización APPROVE y el revisor (`:236-247`); en `analyzed` (`:329-340`) y `planned` (`:404-419`) un REVIEW cae en el alto «es de una persona» sin consultar la regla, como describía AP-014. (3) La regla `decidirAprobacionDeReview` (`packages/gate/src/review-approval.ts:62`), su lectura `leerDecisionDeAprobacionDeReview` (`packages/engine/src/review-approval.ts:84`) y el escritor `registrarAprobacionDelAgente` (`packages/engine/src/approval-register.ts:166`) están integrados en main y exportados desde `packages/engine/src/index.ts`, pero la búsqueda en `packages/*/src` solo encuentra como llamador de `registrarAprobacionDelAgente` a `reviewer.ts:688`: ni la delegación ni `resume` los usan. (4) `decisionesPorRatificar` (`packages/engine/src/agent-decisions.ts:119`) solo reconoce `plan-approved` y `analysis-approved` respaldados por la política (`:26`, `:113-117`): un REVIEW aprobado por delegación no deja ninguno, así que hoy no se ratifica ni frena el cierre.
- Hipótesis pendientes: (H1) la aprobación del REVIEW se escribe con una acción de evento nueva, `review-approved`, y no reutiliza `analysis-approved` ni `plan-approved`: `plan-approved` ya lo escribe `aprobarPlanConFrase` (`packages/cli/src/ceremony.ts:183`) con el hash del plan, y un segundo evento de ese nombre duplicaría la última aprobación; aprobar un recibo y aprobar el plan son hechos distintos. A confirmar con la prueba de `decisionesPorRatificar`. (H2) la delegación no consume el cupo diario de la política (igual que hoy con `--reason`): el cupo es del camino `approve-by-authorization`, y la autorización de la corrida es del PO. Se registra con `valmen agent-decision`. (H3) `valmen approve` (`packages/cli/src/ceremony.ts:432`) lo invoca el PO con su frase y sigue pidiendo `--reason`: la regla se activa solo cuando el origen es una delegación. (H4) la versión nueva de POLITICA-POR-DEFECTO del 2026-11-29 la aplica el PO al final; este ticket lee la política vigente en cada decisión y sus pruebas la siembran en un registro temporal, así que no depende de ella.
- Consumidores afectados: `advanceDelegated` y `resolverPorDelegacion` (`packages/cli/src/delegation.ts:144`, `:189`), que `delegation close` también usa para `qa-mechanical` y `code-review` (`:532`, `:550`: sin cambio, la regla solo aplica a `analysis` y `plan`); `avanzar_ticket_delegado` (`packages/mcp/src/tools.ts:2183`, `:3564`), que pasa `motivo` como `reason`; `cerrarFase` (`packages/cli/src/delegation.ts:318-410`) y `valmen resume`, que imprimen el siguiente paso de `computeNextStep`; `decisionesPorRatificar` y el rechazo de cierre con decisiones sin ratificar (`packages/engine/src/agent-decisions.ts:175`); las skills `corrida-delegada` (línea 23) y `corrida-orquestada` (línea 35), con su prueba `tests/skill-corrida-orquestada.test.ts:208`. El brief del subagente (`packages/engine/src/journey-brief.ts:475`: «Si una compuerta da REVIEW o BLOCK, detente y reporta») no cambia: el subagente nunca aprueba, y el REVIEW lo decide el orquestador al correr `delegation advance`.
- Archivos y flujo investigados: `packages/cli/src/ceremony.ts` (`resolverCompuerta`, `aprobarPlanConFrase`, `approveCommand`), `packages/cli/src/delegation.ts` (`advanceDelegated`, `cerrarFase`), `packages/engine/src/next-step.ts`, `packages/engine/src/review-approval.ts`, `packages/engine/src/approval-register.ts`, `packages/engine/src/approval-eligibility.ts` (`aprobarPorAutorizacion`, `elegibilidadDeAprobacion`), `packages/engine/src/reviewer.ts:581-720`, `packages/engine/src/agent-decisions.ts`, `packages/gate/src/review-approval.ts`, `packages/server/src/gates.ts:648` (`recordHumanDecision`), `packages/mcp/src/tools.ts:2183`, `.valmen/features/aprobacion-autonoma-informada/{feature.md,tickets.yaml}` y los tickets de los que depende (FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 y FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129). Pruebas vecinas: `tests/delegation.test.ts:312-334` (REVIEW sin motivo y con motivo), `tests/delegation-mcp.test.ts`, `tests/next-step.test.ts`, `tests/skill-corrida-orquestada.test.ts`, `tests/review-aprobacion-lectura.test.ts` (fixtures de la política). Memoria: AP-014 (la autonomía existía y el siguiente paso no la consultaba), AP-012 (110 de 110 REVIEW aprobados sin cambios) y IMPROVEMENT-CLI-APROBAR-Y-CERRAR-EN-UN-PASO-20261009, de donde sale la cadena de `resolverCompuerta`.
- Riesgos y compatibilidad: (a) autoridad: la regla ya devuelve «de una persona» para SECURITY, `migration_impact`, despliegue, riesgo alto, BLOCK, rechazo humano y política revocada o que no cubre; este ticket no lo reimplementa, solo ejecuta el veredicto, y ante un error al leerlo se detiene (nunca aprueba por defecto). (b) Compatibilidad: con `--reason` explícito el comportamiento no cambia; sin política en el registro la regla da «no cubre» y la corrida se detiene con el mismo texto de antes (conserva `--reason`), así que las pruebas existentes no se editan. (c) Una sesión desatendida sigue sin poder decidir una compuerta (`packages/server/src/gates.ts:655`). (d) Hashes: añadir la entrada bajo `## Evidencia` y un evento no cambia `hashDelPlan` ni el estado de la compuerta (probado en FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129, C7). (e) La decisión del recibo y el evento con su entrada son dos escrituras (`recordHumanDecision` es del servidor); se escribe primero la decisión y después el evento, y un corte entre ambas dejaría la decisión sin entrada. La ventana es una llamada síncrona; si ocurre, `valmen resume` ve el recibo ya aprobado y la persona lo ve al ratificar porque la decisión humana con actor de delegación sigue en el recibo. Se acepta y queda dicho.
- Impactos de sync, migración, Docker o despliegue: ninguno; es lógica de CLI, motor y texto del registro de tickets, sin sincronización, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan): Juan David Andrade, 2026-11-29, por AskUserQuestion: «Apruebo el plan (Recomendado)». Lo aprueba una persona: este ticket conecta la autonomía de aprobación de REVIEW a los consumidores y un gate no amplía su propia autoridad; ni la política por defecto ni `review-agent` aprueban este plan.
- Alcance: tres consumidores usan la regla ya integrada (`decidirAprobacionDeReview`) y dejan la aprobación escrita. (1) `resolverCompuerta` aprueba un REVIEW de `analysis` o `plan` sin `--reason` cuando el origen es una delegación y la regla dice «aprueba el agente»; lo usan `delegation advance` y `avanzar_ticket_delegado`, y por tanto la corrida orquestada. (2) `computeNextStep` (`valmen resume` y la salida de `delegation advance --phase`) nombra el paso o el alto según la regla. (3) La aprobación deja un evento `review-approved` y una entrada en `### Aprobaciones del agente`, y `decisionesPorRatificar` la lista.
- Exclusiones: la regla y su lectura no cambian; `valmen approve` (`approveCommand`) sigue pidiendo `--reason`; el brief del subagente no cambia (`packages/engine/src/journey-brief.ts:475`); `review-agent`, `approve-by-authorization` y los umbrales no cambian; `valmen ratify --feature` y el informe de cierre son de FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129 y FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129; la versión nueva de POLITICA-POR-DEFECTO la aplica el PO y este plan no depende de ella.
- Pasos ordenados:
  1. Pruebas primero, en rojo (C1 a C15). `tests/autoaprobar-review-corrida.test.ts`: `advanceDelegated` con un registro temporal que siembra la política (fixtures de `tests/review-aprobacion-lectura.test.ts` y de `tests/delegation.test.ts`, funciones `avanzar` y `escribirA`), un caso por criterio de C1 a C11, C14 y C15 (herramienta MCP con `callTool`, como `tests/delegation-mcp.test.ts`). `tests/autoaprobar-review-siguiente-paso.test.ts`: `computeNextStep` con recibos en REVIEW para C12 y C13. Se observa el rojo con `npx vitest run tests/autoaprobar-review-corrida.test.ts` y `npx vitest run tests/autoaprobar-review-siguiente-paso.test.ts` antes de implementar. (C1 a C15)
  2. Motivo legible en `packages/engine/src/review-approval.ts`: función pura `motivoDeAprobacionDeReview(recibo, decision, politicaId)` que escribe en español las proposiciones en banda con su puntaje (coma decimal), que ninguna está bajo 0,5, que no hay supuestos ni repetición y la política que cubre al ticket; se exporta ya por el `export *` de `packages/engine/src/index.ts`. (C3, C9)
  3. En `packages/cli/src/ceremony.ts`, `OrigenDeDecision` gana el campo opcional `reglaDeReview?: boolean`; en `resolverCompuerta`, la rama de `recibo.outcome === "review" && motivo === undefined` (`:143-148`) pasa a: si `origen.reglaDeReview` y la compuerta es `analysis` o `plan`, llama `leerDecisionDeAprobacionDeReview(paths, ticketId, gateId)`; con «aprueba-el-agente» sigue con el motivo de `motivoDeAprobacionDeReview`; con «frena» o «de-una-persona» devuelve el alto con los `motivos` y las `citas` de la regla y conserva la frase «repetí con --reason»; si la lectura lanza, devuelve el alto con el error y no aprueba. Sin `reglaDeReview`, el comportamiento no cambia. (C1, C2, C4 a C8)
  4. En la misma función, tras `deps.decide` correcto y solo cuando la regla aprobó, `registrarAprobacionDelAgente` (`packages/engine/src/approval-register.ts:166`) con acción `review-approved`, `details` con actor, `source: "politica"`, `quote` de la política, `authorizationId`, `stage`, `receiptId` y `receiptStateHash`, `quien` = la política más la delegación, y el `motivo` generado: una sola mutación para el evento y la entrada. No consume cupo (D-001). (C9, C10)
  5. En `packages/cli/src/delegation.ts`, `resolverPorDelegacion` pasa `reglaDeReview: true` en el origen que construye (`:153-168`); `options.reason` explícito sigue ganando. `packages/mcp/src/tools.ts`: la descripción de `avanzar_ticket_delegado` (`:2183`) y la de su parámetro `motivo` dicen que sin motivo aplica la regla; el cable no cambia. (C1, C2, C14, C16)
  6. En `packages/engine/src/agent-decisions.ts`, `ACCIONES_DE_APROBACION` (`:26`) y `decisionesPorRatificar` (`:119`) reconocen `review-approved` con el resumen «la política por defecto aprobó el REVIEW del <etapa> (recibo …): <motivo>», para que `valmen ratify` lo liste y el cierre lo exija ratificado. (C11)
  7. En `packages/engine/src/next-step.ts`, dentro de `porAutorizacion` (`:208`) y antes de la rama del revisor (`:236`), se consulta la regla con un `try`: «aprueba-el-agente» devuelve el paso «aprueba el agente con `valmen delegation advance --id <ID>` sin `--reason`; la persona lo ratifica en lote»; «frena» devuelve un alto con los motivos y pide la decisión en lote al PO con AskUserQuestion; «de-una-persona» o un error siguen el camino de antes. Cubre `analyzed` (`:329`) y `planned` (`:404`), y de paso la línea «Siguiente» de `cerrarFase`. (C12, C13)
  8. Skills: `skills/corrida-delegada/SKILL.md` (línea 23) y `skills/corrida-orquestada/SKILL.md` (línea 35) y sus copias en `.valmen/skills/`: una línea nueva que dice que `delegation advance` sin `--reason` aprueba un REVIEW cuando la regla lo permite y que frena citando motivos; la línea del revisor de la orquestada se conserva intacta para no editar `tests/skill-corrida-orquestada.test.ts:208`. (C15)
  9. Regresión por comando tocado, sin editar nada que ya exista: `npx vitest run tests/delegation.test.ts tests/delegation-mcp.test.ts tests/next-step.test.ts tests/skill-corrida-orquestada.test.ts tests/decisiones-del-agente.test.ts tests/registro-aprobacion-agente.test.ts`. Si una prueba existente sale en rojo, se detiene y se reporta en el ticket: no se edita. Cierra con `npx tsc` y `valmen secrets`. (C16)
- Impactos declarados: sincronización, migración y contenedores: ninguno (no hay datos sincronizados, migraciones ni imagen que publicar); despliegue: ninguno. Compatibilidad: con `--reason` y sin política vigente el comportamiento es el de hoy, y los clientes que no se actualicen siguen leyendo los mismos eventos y recibos; un ticket sin la sección `### Aprobaciones del agente` la recibe en la primera aprobación.
- Tamaño previsto: unas 480 líneas (150 de producción, 330 de pruebas), 16 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket (`git revert <hash>`) devuelve `resolverCompuerta`, `computeNextStep`, `decisionesPorRatificar`, la descripción MCP y las skills a su estado anterior; las entradas y eventos `review-approved` ya escritos son append-only y quedan como prosa y eventos inertes (si una resultara errónea se añade otra que la corrige). Si solo hay que apagar la aprobación automática sin revertir, basta revocar la política (`valmen approval-authorize revoke --id POLITICA-POR-DEFECTO --actor <persona> --reason "<motivo>"`): la regla lee la política en cada decisión y vuelve a «de una persona».

### Enmienda E-001 (2026-11-29)

- Motivo: La implementación pone en rojo tests/delegation.test.ts «una REVIEW sin motivo detiene la corrida y no decide nada»: con esta feature un REVIEW sin --reason ya no detiene por sí solo, que es el cambio pedido. El PO lo aprobó por AskUserQuestion: «Apruebo la enmienda (Recomendado)».

Enmienda: este plan cambia a propósito el comportamiento que describe tests/delegation.test.ts:312 («una REVIEW sin motivo detiene la corrida y no decide nada»). Un REVIEW sin --reason en una delegación ya no se detiene si la regla aprueba; se detiene cuando la regla frena. La prueba se ajusta para que conserve su intención con un REVIEW que frena: analysis en 0,45 (proposición bajo 0,5, sigue en la banda de REVIEW), y sigue afirmando que no se decide nada ni se avanza de analyzed.

### Enmienda E-002 (2026-11-30)

- Motivo: Revisión final de la feature (POINT-004 a POINT-007): --reason no puede saltar el freno ni lo de una persona (R-AREV-002, R-AREV-003). El PO lo aprobó por AskUserQuestion: «Corregir todo ahora (Recomendado)».

Enmienda E-002: cambia lo que la E-001 y el plan decían de --reason. Con o sin --reason, un REVIEW que la regla frena (supuesto pendiente, proposición bajo 0,5, REVIEW repetido) o que es de una persona (SECURITY, migración, despliegue, riesgo alto o crítico, BLOCK, rechazo humano, política que no cubre) se detiene sin decidir el recibo; --reason solo suma su motivo a un REVIEW que la regla aprueba. La aprobación por la regla exige una delegación viva que cubra el ticket (ticketEnDelegacionViva), en delegation advance, resolverCompuerta y la herramienta MCP. Todo REVIEW aprobado en una delegación, con o sin --reason, deja su entrada en ### Aprobaciones del agente con la autorización que realmente lo cubre. El siguiente paso de resume nombra la delegación viva con --delegation. Pruebas: una por cada caso (supuesto pendiente con --reason, proposición bajo 0,5 con --reason, SECURITY con --reason, delegación terminada sin --reason, entrada escrita con --reason, autorización distinta de la política por defecto, paso con --delegation). Si una prueba existente describe que --reason aprueba un REVIEW que la regla frena, esta enmienda declara ese cambio a propósito y la prueba se ajusta citando E-002.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1. R-AREV-001: `delegation advance` sin `--reason` aprueba el REVIEW de `analysis` cuando la regla dice «aprueba el agente»
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "aprueba el review del analisis" -->
- [x] C2. R-AREV-001: `delegation advance` sin `--reason` aprueba el REVIEW de `plan` cuando la regla dice «aprueba el agente»
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "aprueba el review del plan" -->
- [x] C3. R-AREV-001: el motivo que guarda el recibo nombra cada proposición en banda con su puntaje
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "motivo legible en el recibo" -->
- [x] C4. R-AREV-002: con una proposición bajo 0,5 la corrida se detiene sin decidir el recibo
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "proposicion bajo el piso" -->
- [x] C5. R-AREV-002: con un supuesto pendiente la corrida se detiene citando su pregunta
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "supuesto pendiente" -->
- [x] C6. R-AREV-002: con el mismo REVIEW repetido sobre el mismo estado la corrida se detiene
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "review repetido" -->
- [x] C7. R-AREV-002: con un ticket SECURITY la corrida se detiene sin decidir el recibo
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "es de una persona" -->
- [x] C8. R-AREV-002: con la política revocada la corrida se detiene sin decidir el recibo
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "politica revocada" -->
- [x] C9. R-AREG-001: la entrada de `### Aprobaciones del agente` lleva el recibo, el puntaje de cada proposición en duda, el motivo y la política
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "entrada legible" -->
- [x] C10. Repetir `delegation advance` no duplica el evento `review-approved` ni su entrada
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "sin duplicar" -->
- [x] C11. `decisionesPorRatificar` lista el REVIEW aprobado por la regla
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "ratificar" -->
- [x] C12. El siguiente paso de `valmen resume` con un REVIEW que la regla aprueba nombra `valmen delegation advance` sin `--reason`
      <!-- test: npx vitest run tests/autoaprobar-review-siguiente-paso.test.ts -t "paso aprueba" -->
- [x] C13. El siguiente paso con un REVIEW que la regla frena es un alto con los motivos de la regla
      <!-- test: npx vitest run tests/autoaprobar-review-siguiente-paso.test.ts -t "paso frena" -->
- [x] C14. La herramienta MCP `avanzar_ticket_delegado` sin `motivo` aprueba el REVIEW igual que el CLI
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "herramienta MCP" -->
- [x] C15. Las skills `corrida-delegada` y `corrida-orquestada` describen la aprobación sin `--reason`
      <!-- test: npx vitest run tests/autoaprobar-review-corrida.test.ts -t "skills" -->
- [x] C16. Regresión: las suites existentes de los comandos tocados siguen en verde
      <!-- test: npx vitest run tests/delegation.test.ts tests/delegation-mcp.test.ts tests/next-step.test.ts tests/skill-corrida-orquestada.test.ts tests/decisiones-del-agente.test.ts tests/registro-aprobacion-agente.test.ts -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "Suite S2 con dos pruebas existentes en rojo por este ticket",
    "status": "closed",
    "severity": "normal",
    "actual": "En la suite completa del commit 0490f921 fallan dos pruebas existentes. Uno, tests/politica-por-defecto.test.ts:223 (con el plan en review, lo manda al revisor), porque computeNextStep sugiere valmen delegation advance a un ticket que no está en ninguna delegación. Dos, tests/skill-corrida-relevo-retomar.test.ts C17, porque la copia generada de corrida-orquestada pasa del presupuesto (6654 B contra 6500 B) por el texto que el ticket añadió a skills/corrida-orquestada/SKILL.md",
    "expected": "El siguiente paso nombra delegation advance solo cuando el ticket está en una delegación vigente, como dice el plan; fuera de ella sigue nombrando valmen review-agent. La skill corrida-orquestada queda dentro de 6500 B tras valmen sync. Ninguna prueba existente se edita",
    "evidence": [
      "EVIDENCE-005"
    ],
    "affected_files": [
      "packages/engine/src/next-step.ts",
      "skills/corrida-orquestada/SKILL.md"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
    "title": "La suite del sprint S2 quedó en rojo",
    "status": "closed",
    "severity": "normal",
    "actual": "La suite completa del sprint S2 falló sobre commit:0490f92106210783e59afca8d37ef189a3131d89",
    "expected": "La suite completa del sprint S2 en verde",
    "evidence": [
      "EVIDENCE-001"
    ],
    "affected_files": [],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-003",
    "title": "Falló una prueba del PO",
    "status": "closed",
    "severity": "normal",
    "actual": "Anota fallo (Recomendado)",
    "expected": "La prueba del guion pasa.",
    "evidence": [],
    "affected_files": [],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-004",
    "title": "Con reason se salta el freno y lo de una persona",
    "status": "closed",
    "severity": "high",
    "actual": "packages/cli/src/ceremony.ts:163 consulta la regla solo sin --reason; con un supuesto pendiente y analysis en 0,30, delegation advance --reason menor aprueba y deja el ticket en in_progress",
    "expected": "Con o sin --reason, un REVIEW que la regla frena o que es de una persona se detiene sin decidir el recibo; --reason solo añade el motivo a un REVIEW que la regla aprueba",
    "evidence": [],
    "affected_files": [
      "packages/cli/src/ceremony.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-005",
    "title": "Aprueba sin reason con la delegación terminada",
    "status": "closed",
    "severity": "high",
    "actual": "advanceDelegated (packages/cli/src/delegation.ts:188) y resolverCompuerta no comprueban la delegación viva; tras un evento finish, advance sin --reason aprueba REVIEW de 0,72 y escribe review-approved",
    "expected": "Sin delegación viva que cubra el ticket, un REVIEW no se aprueba por la regla y la corrida se detiene",
    "evidence": [],
    "affected_files": [
      "packages/cli/src/delegation.ts",
      "packages/cli/src/ceremony.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-006",
    "title": "El REVIEW aprobado con reason no queda en Aprobaciones del agente",
    "status": "closed",
    "severity": "normal",
    "actual": "ceremony.ts:204 solo escribe la entrada cuando aprueba la regla; el informe y ratify no ven el REVIEW aprobado con --reason, y el motivo siempre nombra POLITICA-POR-DEFECTO aunque lo cubra otra autorización (ceremony.ts:186 y :231)",
    "expected": "Todo REVIEW aprobado en una delegación deja su entrada con recibo, puntajes, motivo y la autorización que realmente lo cubre",
    "evidence": [],
    "affected_files": [
      "packages/cli/src/ceremony.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-007",
    "title": "El siguiente paso no nombra la delegación",
    "status": "closed",
    "severity": "low",
    "actual": "next-step.ts:248 sugiere delegation advance --id sin --delegation y resolveDelegation toma el archivo más reciente, que puede ser otra delegación",
    "expected": "El paso sugerido nombra la delegación viva que cubre el ticket",
    "evidence": [],
    "affected_files": [
      "packages/engine/src/next-step.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-008",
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
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Hecho (pasos 1 a 8 del plan, sin commitear aún): pruebas nuevas en `tests/autoaprobar-review-corrida.test.ts` y `tests/autoaprobar-review-siguiente-paso.test.ts` (14 de 15 en rojo antes, 15 en verde ahora); `motivoDeAprobacionDeReview` en `packages/engine/src/review-approval.ts`; `reglaDeReview` y `registrarAprobacionDeReview` en `packages/cli/src/ceremony.ts`; `resolverPorDelegacion` en `packages/cli/src/delegation.ts`; `review-approved` en `packages/engine/src/agent-decisions.ts`; la regla en `porAutorizacion` de `packages/engine/src/next-step.ts`; descripción MCP en `packages/mcp/src/tools.ts`; skills `corrida-delegada` y `corrida-orquestada` (`skills/` y `.valmen/skills/`).

### ALTO: una prueba existente quedó en rojo (no se edita)

- Prueba: `tests/delegation.test.ts` > «compuertas por delegación > una REVIEW sin motivo detiene la corrida y no decide nada».
- Comando: `npx vitest run tests/delegation.test.ts -t "REVIEW sin motivo"`.
- Salida: `expected +0 to be 3` (la corrida llega a `in_progress` y exit 0).
- Hipótesis: la prueba describe el comportamiento previo (REVIEW 0,72 en `analysis` sin `--reason` detiene). El ticket FEATURE/INVENTARIO de riesgo normal, sin supuestos, queda cubierto por la política por defecto y la regla dice «aprueba el agente»: justo el cambio que pide este ticket (C1). El plan aprobado no declara que esa prueba cambia a propósito, así que no se tocó.
- Decisión que falta (de una persona): autorizar que esa prueba se actualice (por ejemplo, que su ticket tenga un supuesto pendiente o una proposición bajo 0,5 para seguir cubriendo «sin `--reason` detiene») o enmendar el plan para declararlo.
- Hallazgo aparte: la regla frena si una proposición `choice` llega sin `confidence` (su `value` es 0): `evaluateChoice` usa `answer.confidence ?? 0`. En recibos reales la trae; no se cambió (la lectura queda fuera del alcance).

### Alto resuelto (2026-11-29)

- El PO aprobó por AskUserQuestion la enmienda E-001: «Apruebo la enmienda (Recomendado)». El plan declara ahora que el ticket cambia a propósito el comportamiento de `tests/delegation.test.ts:312`.
- Cambio en la prueba, citado: el caso pasa a «una REVIEW sin motivo que la regla frena detiene la corrida y no decide nada» con `analysis` en 0,45 (proposición bajo 0,5, sigue en banda REVIEW); conserva su intención (exit 3, menciona `--reason`, el ticket sigue en `analyzed`, ningún recibo decidido).
- El plan enmendado dio REVIEW (recibo plan-2) y lo decidió el PO con `gate-decide`.
- `npx tsc --build tsconfig.build.json` sin errores tras recompilar `dist`.

### Corrección de la revisión final (E-002, 2026-11-30)

- POINT-004: `resolverCompuerta` (`packages/cli/src/ceremony.ts`) consulta la regla con o sin `--reason` en el REVIEW de `analysis` y `plan` de una delegación; si frena o es de una persona, se detiene sin decidir el recibo y el mensaje ya no sugiere «repetí con --reason». `--reason` solo se suma al motivo de un REVIEW que la regla aprueba.
- POINT-005: la regla exige una delegación viva que cubra el ticket; `delegacionVivaQueCubre` (`packages/engine/src/delegation.ts`) la devuelve y `ticketEnDelegacionViva` la usa. Cubre `delegation advance`, `resolverCompuerta` y la herramienta MCP (comparten `resolverPorDelegacion`).
- POINT-006: todo REVIEW aprobado por la regla, con o sin `--reason`, deja el evento y su entrada; el motivo y la línea `autorización:` nombran la autorización que lo cubre (`autorizacionDeAprobacionQueCubre`), no siempre la política por defecto.
- POINT-007: `packages/engine/src/next-step.ts` nombra `--delegation <DEL-…>` con la delegación viva que cubre el ticket.
- Pruebas (rojo y luego verde): 8 nuevas, 7 en `tests/autoaprobar-review-corrida.test.ts` (describe «E-002») y 1 en `tests/autoaprobar-review-siguiente-paso.test.ts`; todas fallaban antes del arreglo. Ninguna prueba existente describía que `--reason` aprueba un REVIEW que la regla frena: no se editó ninguna.
- Skills: sin cambio; `corrida-delegada` ya dice que `--reason` no salta la regla y `corrida-orquestada` está al borde del presupuesto (una línea más lo supera: lo comprueba `tests/skill-corrida-relevo-retomar.test.ts` C17). `valmen sync` no avisa del presupuesto.
- Retest de POINT-004 a POINT-007: no anotado; `add-retest` exige `in_qa` y la confirmación del PO, y el ticket está en `in_progress`. Quedan para el QA. POINT-008 es del resultado del PO («Corregir todo ahora») y se cierra con ellos.

## Pruebas

Directorio: la raíz del repositorio. Sin requisitos de ambiente (registros temporales, sin red ni modelo).

- `npx vitest run tests/autoaprobar-review-corrida.test.ts tests/autoaprobar-review-siguiente-paso.test.ts` → 23 en verde (C1 a C15 y los 8 casos de E-002).
- `npx vitest run tests/delegation.test.ts tests/ratify-feature-lote.test.ts tests/informe-cierre-feature.test.ts tests/review-aprobacion-regla.test.ts tests/review-aprobacion-lectura.test.ts tests/registro-aprobacion-agente.test.ts tests/next-step.test.ts tests/decisiones-del-agente.test.ts` → verde (C16); con las dos anteriores, 193 de 193.
- `npx tsc --build tsconfig.build.json` → sin errores.
- `valmen secrets` → sin hallazgos.

- Resultado del PO: falló — «Anota fallo (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

- Resultado del PO: falló — «Corregir todo ahora (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-30)

- Resultado del PO: pasaron — «Puedes probar ratificar y cerrar tu» (Juan David Andrade, Mission Control, 2026-11-30)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:a2ddecbaa3c7530796e16f56e0f7af0d2e55c5a9b9df02ec35dc68b69d552fc5",
    "environment": "checkout principal, suite completa (npx vitest run)",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "failed",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "POINT-001: tests/politica-por-defecto.test.ts:223 y C17 de tests/skill-corrida-relevo-retomar.test.ts en rojo en la suite S2 (commit 0490f921)"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:5f50c41033cda498353c5d38fc2655c36407cda5e4e7a24d53e35a8de620b1cd",
    "environment": "revisión final Opus sobre main",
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
    "result": "failed",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "Hallazgos de la revisión final de la feature: puntos abiertos del ticket"
    ]
  },
  {
    "id": "QA-005",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:ec5e3c74c529c8bef4405c076307a899e6e6e8eefe6d3bf4dabd2899c68a7195",
    "environment": "checkout principal, main",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-006",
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
    "point_id": "POINT-002"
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
    "reference": "worktree:sha256:ec5e3c74c529c8bef4405c076307a899e6e6e8eefe6d3bf4dabd2899c68a7195",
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
  },
  {
    "id": "RETEST-003",
    "date": "2026-11-30",
    "point_id": "POINT-003",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
  },
  {
    "id": "RETEST-004",
    "date": "2026-11-30",
    "point_id": "POINT-004",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
  },
  {
    "id": "RETEST-005",
    "date": "2026-11-30",
    "point_id": "POINT-005",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
  },
  {
    "id": "RETEST-006",
    "date": "2026-11-30",
    "point_id": "POINT-006",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
  },
  {
    "id": "RETEST-007",
    "date": "2026-11-30",
    "point_id": "POINT-007",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
  },
  {
    "id": "RETEST-008",
    "date": "2026-11-30",
    "point_id": "POINT-008",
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
    "technical_summary": "delegation advance aprueba un REVIEW sin --reason cuando la regla no frena y hay delegación viva; --reason no salta el freno; evento review-approved con entrada en Aprobaciones del agente; resume nombra la delegación viva",
    "functional_summary": "Las corridas ya no se detienen por REVIEW menores: el agente los aprueba, lo documenta en el ticket y el PO lo ratifica al final",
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
    "at": "2026-11-29T21:44:13.801Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T04:18:20.811Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Un REVIEW aprobado por la regla en una delegación consume cupo de la política?\",\"eleccion\":\"No consume cupo: la autorización de la corrida es del PO y el cupo es de approve-by-authorization\",\"alternativas\":[\"Consumir cupo diario de POLITICA-POR-DEFECTO por cada REVIEW aprobado\"],\"criterio\":\"Igual que hoy con --reason; consumir cupo cambiaría el contrato de la política sin que el PO lo pidiera\",\"fuente\":\"packages/cli/src/ceremony.ts:149-166\",\"reversion\":\"Llamar registrarUsoDeCupoDeAprobacion tras la decisión en resolverCompuerta\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T04:18:21.364Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué evento deja la aprobación de un REVIEW por la regla?\",\"eleccion\":\"Acción nueva review-approved escrita con registrarAprobacionDelAgente, y decisionesPorRatificar la reconoce\",\"alternativas\":[\"Reutilizar analysis-approved o plan-approved\"],\"criterio\":\"plan-approved ya lo escribe aprobarPlanConFrase con el hash del plan; duplicarlo ensucia la última aprobación\",\"fuente\":\"packages/cli/src/ceremony.ts:183; packages/engine/src/agent-decisions.ts:26\",\"reversion\":\"Quitar review-approved de ACCIONES_DE_APROBACION y del escritor; las entradas ya escritas quedan como prosa inerte\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T04:18:24.217Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T04:20:40.707Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T04:24:13.616Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129-plan-1, canal cli, decidida 2026-11-30T04:24:13.609Z): Ninguna proposición bajo 0,5: criterio_10 en 0,72 (idempotencia de delegation advance, con prueba propia en el plan); criterio_04, criterio_05, criterio_07, criterio_08, criterio_14 y compatibilidad_hacia_atras en 0,895; criterio_06 en 0,881; cubre_todos_los_criterios y corresponde_a_la_investigacion en 0,86. Lo aprueba una persona porque el ticket conecta la aprobación autónoma de REVIEW: el PO por AskUserQuestion, «Apruebo el plan (Recomendado)»."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T04:24:14.188Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:8be60b2d0c702cd9c8c8c410fbb4ee1e7b096b2c03713e828a55a04f8f850ee9\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T04:24:14.721Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:8be60b2d0c702cd9c8c8c410fbb4ee1e7b096b2c03713e828a55a04f8f850ee9."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T04:24:14.721Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T04:29:19.573Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T04:31:10.358Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"La implementación pone en rojo tests/delegation.test.ts «una REVIEW sin motivo detiene la corrida y no decide nada»: con esta feature un REVIEW sin --reason ya no detiene por sí solo, que es el cambio pedido. El PO lo aprobó por AskUserQuestion: «Apruebo la enmienda (Recomendado)».\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:8be60b2d0c702cd9c8c8c410fbb4ee1e7b096b2c03713e828a55a04f8f850ee9\",\"planHash\":\"sha256:4501418168690ddba90e5b944a93779177dc5b7912533f555413923f6a10a061\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T04:34:20.203Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129-plan-2, canal cli, decidida 2026-11-30T04:34:20.199Z): Plan enmendado (E-001). Ninguna proposición bajo 0,5: criterio_10 0,65 (idempotencia, con prueba propia); cubre_todos_los_criterios 0,79; clasificacion 0,82; criterio_09 0,86; corresponde_a_la_investigacion 0,874; compatibilidad_hacia_atras, criterio_04, criterio_05, criterio_06, criterio_07, criterio_08 y criterio_14 en 0,895. La enmienda declara el cambio a propósito de tests/delegation.test.ts:312. El PO la aprueba por AskUserQuestion: «Apruebo la enmienda (Recomendado)»."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-30T04:34:20.758Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo la enmienda (Recomendado)\",\"planHash\":\"sha256:4501418168690ddba90e5b944a93779177dc5b7912533f555413923f6a10a061\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-30T04:35:39.846Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-30T04:35:43.070Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":577,\"borradas\":17,\"total\":594,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/ceremony.ts\",\"packages/cli/src/delegation.ts\",\"packages/engine/src/agent-decisions.ts\",\"packages/engine/src/next-step.ts\",\"packages/engine/src/review-approval.ts\",\"packages/mcp/src/tools.ts\",\"skills/corrida-delegada/SKILL.md\",\"skills/corrida-orquestada/SKILL.md\",\"tests/autoaprobar-review-corrida.test.ts\",\"tests/autoaprobar-review-siguiente-paso.test.ts\",\"tests/delegation.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-30T04:42:58.859Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-30T04:43:05.003Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-30T04:43:05.337Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-30T04:54:29.300Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-30T04:54:29.733Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-30T04:54:30.006Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-30T04:54:47.702Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-30T04:54:48.324Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado failed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-30T04:54:48.903Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-30T04:59:22.123Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-30",
    "at": "2026-11-30T05:01:53.623Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-30",
    "at": "2026-11-30T05:02:14.374Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":54,\"borradas\":11,\"total\":65,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/delegation.ts\",\"packages/engine/src/next-step.ts\",\"skills/corrida-orquestada/SKILL.md\",\"tests/autoaprobar-review-siguiente-paso.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-30",
    "at": "2026-11-30T05:05:27.268Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-30",
    "at": "2026-11-30T05:05:42.208Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:36.555Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:37.196Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:38.285Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:39.399Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-007."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:49.237Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:49.592Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-008."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:49.873Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:52.920Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:53.534Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado failed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:54.144Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-30",
    "at": "2026-11-30T05:18:09.014Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-30",
    "at": "2026-11-30T05:18:09.572Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-002\",\"motivo\":\"Revisión final de la feature (POINT-004 a POINT-007): --reason no puede saltar el freno ni lo de una persona (R-AREV-002, R-AREV-003). El PO lo aprobó por AskUserQuestion: «Corregir todo ahora (Recomendado)».\",\"fecha\":\"2026-11-30\",\"planHashAnterior\":\"sha256:4501418168690ddba90e5b944a93779177dc5b7912533f555413923f6a10a061\",\"planHash\":\"sha256:b17870c7c904513cb713bdb0b1231760264b3812e489eace9e9b493ccbe7b34d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-30",
    "at": "2026-11-30T05:20:33.298Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261130-FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129-plan-1, canal cli, decidida 2026-11-30T05:20:33.291Z): Plan enmendado (E-002). Ninguna proposición bajo 0,5: criterio_10 0,685 (idempotencia, con prueba propia); clasificacion 0,8; compatibilidad_hacia_atras 0,804 (E-002 declara el cambio de --reason a propósito); criterio_06 0,874; cubre_todos_los_criterios, corresponde_a_la_investigacion y criterio_14 0,86; criterio_05, criterio_07, criterio_08 y criterio_09 0,895. El PO aprobó corregir los hallazgos de la revisión final por AskUserQuestion: «Corregir todo ahora (Recomendado)»."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-30",
    "at": "2026-11-30T05:20:33.996Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Corregir todo ahora (Recomendado)\",\"planHash\":\"sha256:b17870c7c904513cb713bdb0b1231760264b3812e489eace9e9b493ccbe7b34d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-30",
    "at": "2026-11-30T05:25:32.733Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-30",
    "at": "2026-11-30T05:25:53.699Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":201,\"borradas\":45,\"total\":246,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/ceremony.ts\",\"packages/engine/src/delegation.ts\",\"packages/engine/src/next-step.ts\",\"tests/autoaprobar-review-corrida.test.ts\",\"tests/autoaprobar-review-siguiente-paso.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-30",
    "at": "2026-11-30T05:28:52.228Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:00.277Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Puedes probar ratificar y cerrar tu\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-048",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:35.339Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-049",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:35.612Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-050",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:43.273Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-051",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:43.826Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-052",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:44.359Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-053",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:44.887Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-054",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:45.434Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-055",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:45.974Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-056",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:46.521Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-057",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:47.071Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-058",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:47.611Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-059",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:48.150Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-060",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:48.701Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-061",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:49.259Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-062",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:49.808Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-003 para POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-063",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:50.358Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-064",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:50.892Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-065",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:51.438Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-066",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:51.973Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-004 para POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-067",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:52.504Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-005: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-068",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:53.053Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-005: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-069",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:53.593Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-005: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-070",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:54.110Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-005 para POINT-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-071",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:54.640Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-006: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-072",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:55.164Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-006: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-073",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:55.695Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-006: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-074",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:56.233Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-006 para POINT-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-075",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:56.771Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-007: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-076",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:57.311Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-007: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-077",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:57.846Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-007: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-078",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:58.397Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-007 para POINT-007."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-079",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:58.926Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-008: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-080",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:59.486Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-008: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-081",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:00.011Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-008: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-082",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:00.562Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-008 para POINT-008."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-083",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:01.095Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-006 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-084",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:01.657Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-085",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:02.184Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-086",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:02.754Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-087",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:03.326Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-088",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:03.879Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-089",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:04.414Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-005: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-090",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:04.965Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-006: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-091",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:05.503Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-007: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-092",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:06.030Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-008: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-093",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:15.459Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-094",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:15.790Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-095",
    "date": "2026-11-30",
    "at": "2026-11-30T05:48:16.069Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-096",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:22.367Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
