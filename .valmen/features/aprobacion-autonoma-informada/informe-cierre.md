# Informe de cierre de la feature aprobacion-autonoma-informada

## Tickets (5)

- FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129 — closed
- FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 — closed
- FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 — closed
- FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129 — closed
- FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129 — closed

## REVIEW aprobados por el agente

- FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129 · 2026-11-30 · etapa plan · recibo GR-20261129-FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129-plan-1 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: Ninguna proposición bajo 0,5: criterio_02=0.82, criterio_04=0.895, criterio_07=0.79, criterio_10=0.82, criterio_11=0.895, cubre_todos_los_criterios=0.87, corresponde_a_la_investigacion=0.78 y compatibilidad_hacia_atras=0.895 son detalle de redacción de criterios que el plan ya cubre con pruebas; el revisor no pudo decidir (mismo modelo que el productor). El PO lo aprueba por AskUserQuestion: «Apruebo el plan (Recomendado)».
  - en duda: criterio_02 (0,825), criterio_04 (0,895), criterio_07 (0,7899999999999999), criterio_10 (0,825), criterio_11 (0,895), cubre_todos_los_criterios (0,8739999999999999), corresponde_a_la_investigacion (0,776), compatibilidad_hacia_atras (0,895)
- FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 · 2026-11-30 · etapa analysis · recibo GR-20261129-FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129-analysis-1 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: causa_especifica=0.895 queda a 0,005 del umbral y el diagnóstico cita la causa con ruta:línea (approval-authorization.ts:418-440, decide.ts:433); el PO lo aprueba por AskUserQuestion: «Apruebo el análisis (Recomendado)». Lo decide una persona porque el ticket cambia quién decide un REVIEW. S-1: «Versión nueva (Recomendado)».
  - en duda: causa_especifica (0,895), nombra_archivos_reales (0,895), riesgos_cubren_impactos (0,895)
- FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 · 2026-11-30 · etapa plan · recibo GR-20261129-FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129-plan-1 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: criterio_12=0.78 es la única proposición en banda: C12 fija que un recibo approve o block no deja aprobar al agente y el plan lo cubre con la prueba «sin review»; el PO aprueba el plan por AskUserQuestion: «Apruebo el plan (Recomendado)». Lo decide una persona porque el ticket cambia quién decide un REVIEW.
  - en duda: criterio_01 (0,895), criterio_02 (0,8739999999999999), criterio_03 (0,8459999999999999), criterio_04 (0,895), criterio_10 (0,8599999999999999), criterio_11 (0,8599999999999999), criterio_12 (0,776), cubre_todos_los_criterios (0,8599999999999999), corresponde_a_la_investigacion (0,7899999999999999), compatibilidad_hacia_atras (0,825)
- FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 · 2026-11-30 · etapa plan · recibo GR-20261129-FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129-plan-1 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: Ninguna proposición bajo 0,5: criterio_10 en 0,72 (idempotencia de delegation advance, con prueba propia en el plan); criterio_04, criterio_05, criterio_07, criterio_08, criterio_14 y compatibilidad_hacia_atras en 0,895; criterio_06 en 0,881; cubre_todos_los_criterios y corresponde_a_la_investigacion en 0,86. Lo aprueba una persona porque el ticket conecta la aprobación autónoma de REVIEW: el PO por AskUserQuestion, «Apruebo el plan (Recomendado)».
  - en duda: criterio_04 (0,895), criterio_05 (0,895), criterio_06 (0,881), criterio_07 (0,895), criterio_08 (0,895), criterio_10 (0,72), criterio_14 (0,895), cubre_todos_los_criterios (0,8599999999999999), corresponde_a_la_investigacion (0,8599999999999999), compatibilidad_hacia_atras (0,895)
- FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 · 2026-11-30 · etapa plan · recibo GR-20261129-FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129-plan-2 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: Plan enmendado (E-001). Ninguna proposición bajo 0,5: criterio_10 0,65 (idempotencia, con prueba propia); cubre_todos_los_criterios 0,79; clasificacion 0,82; criterio_09 0,86; corresponde_a_la_investigacion 0,874; compatibilidad_hacia_atras, criterio_04, criterio_05, criterio_06, criterio_07, criterio_08 y criterio_14 en 0,895. La enmienda declara el cambio a propósito de tests/delegation.test.ts:312. El PO la aprueba por AskUserQuestion: «Apruebo la enmienda (Recomendado)».
  - en duda: criterio_04 (0,895), criterio_05 (0,895), criterio_06 (0,895), criterio_07 (0,895), criterio_08 (0,895), criterio_09 (0,8599999999999999), criterio_10 (0,6499999999999999), criterio_14 (0,895), cubre_todos_los_criterios (0,7899999999999999), corresponde_a_la_investigacion (0,8739999999999999), compatibilidad_hacia_atras (0,895)
- FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 · 2026-11-30 · etapa plan · recibo GR-20261130-FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129-plan-1 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: Plan enmendado (E-002). Ninguna proposición bajo 0,5: criterio_10 0,685 (idempotencia, con prueba propia); clasificacion 0,8; compatibilidad_hacia_atras 0,804 (E-002 declara el cambio de --reason a propósito); criterio_06 0,874; cubre_todos_los_criterios, corresponde_a_la_investigacion y criterio_14 0,86; criterio_05, criterio_07, criterio_08 y criterio_09 0,895. El PO aprobó corregir los hallazgos de la revisión final por AskUserQuestion: «Corregir todo ahora (Recomendado)».
  - en duda: criterio_05 (0,895), criterio_06 (0,8739999999999999), criterio_07 (0,895), criterio_08 (0,895), criterio_09 (0,895), criterio_10 (0,685), criterio_14 (0,8599999999999999), cubre_todos_los_criterios (0,8599999999999999), corresponde_a_la_investigacion (0,8599999999999999), compatibilidad_hacia_atras (0,804)
- FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129 · 2026-11-30 · etapa analysis · recibo GR-20261129-FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129-analysis-1 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: causa_especifica=0.895 queda a 0,005 del umbral y el diagnóstico nombra la causa con ruta:línea; el revisor no pudo decidir (mismo modelo que el productor). El PO lo aprueba por AskUserQuestion: «Apruebo el análisis (Recomendado)».
  - en duda: causa_especifica (0,895)
- FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129 · 2026-11-30 · etapa plan · recibo GR-20261129-FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129-plan-1 · aprobó una persona: Juan David Andrade (canal cli)
  - motivo: Ninguna proposición bajo 0,5: criterio_04, criterio_05 y criterio_06 en 0,79; criterio_03, criterio_08, criterio_16, cubre_todos_los_criterios y corresponde_a_la_investigacion en 0,86; criterio_01, criterio_02, criterio_07, criterio_09 y compatibilidad_hacia_atras en 0,895; clasificacion 0,80. Son detalle de redacción: cada criterio declara su prueba por comando. El revisor no pudo decidir (mismo modelo que el productor); el PO lo aprueba por AskUserQuestion: «Apruebo el plan (Recomendado)».
  - en duda: criterio_01 (0,895), criterio_02 (0,895), criterio_03 (0,8599999999999999), criterio_04 (0,7899999999999999), criterio_05 (0,7899999999999999), criterio_06 (0,7899999999999999), criterio_07 (0,895), criterio_08 (0,8599999999999999), criterio_09 (0,895), criterio_16 (0,8599999999999999), cubre_todos_los_criterios (0,8599999999999999), corresponde_a_la_investigacion (0,8599999999999999), compatibilidad_hacia_atras (0,895)

## QA cerrada por comando

- FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129 · ciclo QA-002 · 2026-11-30 · confirmó: Puedes probar ratificar y cerrar tu
  - marcado · test: C1: aprobar un análisis con compuerta APPROVE por `aprobarPorAutorizacion` crea `### Aprobaciones del agente` con la entrada «compuerta APPROVE, sin proposiciones en duda»
  - marcado · test: C2: la entrada lleva fecha, compuerta, etapa, id del recibo, veredicto, quién aprobó, motivo, autorización
  - marcado · test: C3: una aprobación del revisor tras un REVIEW escribe la proposición en duda con su puntaje, el motivo del revisor y su modelo
  - marcado · test: C4: la sección queda dentro de `## Evidencia`, con el ticket todavía válido para `parseTicket`
  - marcado · test: C5: una segunda aprobación añade una entrada al final, con las líneas anteriores de la sección idénticas
  - marcado · test: C6: la entrada y el evento de aprobación se escriben en una sola mutación: el ticket nunca tiene uno sin el otro
  - marcado · test: C7: añadir la sección no cambia `hashDelPlan`, el hash de estado de la compuerta ni el resultado de `aprobacionDePlanVigente`
  - marcado · test: C8: repetir `aprobarPorAutorizacion` con la aprobación vigente no duplica la entrada
  - marcado · test: C9: un `reject` del revisor o una barrera que falla no escriben entrada ni evento de aprobación
  - marcado · test: C10: una aprobación de una persona por `registrarAprobacionDePlan` no escribe la sección
  - marcado · test: C11: el ticket aprobado por autorización avanza a `approved` como antes
  - marcado · test: C12: `review-agent --record` conserva su comportamiento anterior
- FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 · ciclo QA-006 · 2026-11-30 · confirmó: Puedes probar ratificar y cerrar tu
  - marcado · test: C1. R-AREV-001: `delegation advance` sin `--reason` aprueba el REVIEW de `analysis` cuando la regla dice «aprueba el agente»
  - marcado · test: C2. R-AREV-001: `delegation advance` sin `--reason` aprueba el REVIEW de `plan` cuando la regla dice «aprueba el agente»
  - marcado · test: C3. R-AREV-001: el motivo que guarda el recibo nombra cada proposición en banda con su puntaje
  - marcado · test: C4. R-AREV-002: con una proposición bajo 0,5 la corrida se detiene sin decidir el recibo
  - marcado · test: C5. R-AREV-002: con un supuesto pendiente la corrida se detiene citando su pregunta
  - marcado · test: C6. R-AREV-002: con el mismo REVIEW repetido sobre el mismo estado la corrida se detiene
  - marcado · test: C7. R-AREV-002: con un ticket SECURITY la corrida se detiene sin decidir el recibo
  - marcado · test: C8. R-AREV-002: con la política revocada la corrida se detiene sin decidir el recibo
  - marcado · test: C9. R-AREG-001: la entrada de `### Aprobaciones del agente` lleva el recibo, el puntaje de cada proposición en duda, el motivo y la política
  - marcado · test: C10. Repetir `delegation advance` no duplica el evento `review-approved` ni su entrada
  - marcado · test: C11. `decisionesPorRatificar` lista el REVIEW aprobado por la regla
  - marcado · test: C12. El siguiente paso de `valmen resume` con un REVIEW que la regla aprueba nombra `valmen delegation advance` sin `--reason`
  - marcado · test: C13. El siguiente paso con un REVIEW que la regla frena es un alto con los motivos de la regla
  - marcado · test: C14. La herramienta MCP `avanzar_ticket_delegado` sin `motivo` aprueba el REVIEW igual que el CLI
  - marcado · test: C15. Las skills `corrida-delegada` y `corrida-orquestada` describen la aprobación sin `--reason`
  - marcado · test: C16. Regresión: las suites existentes de los comandos tocados siguen en verde
- FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129 · ciclo QA-006 · 2026-11-30 · confirmó: Puedes probar ratificar y cerrar tu
  - marcado · test: C1 R-AREG-002: `valmen ratify --feature <slug>` agrupa lo pendiente por ticket de la feature
  - marcado · test: C2 R-AREG-002: la lista muestra, de un plan aprobado tras REVIEW, la proposición en duda con su puntaje
  - marcado · test: C3 R-AREG-002: la lista muestra el motivo de esa aprobación
  - marcado · test: C4 R-AREG-002: la lista muestra el criterio de una `agent-decision`
  - marcado · test: C5 R-AREG-002: un REVIEW aprobado por delegación aparece como pendiente de ratificar
  - marcado · test: C6 R-AREG-002: `valmen ratify --feature <slug> --actor PO --quote "<frase>"` deja un evento de ratificación en cada ticket con pendientes
  - marcado · test: C7 R-AREG-002: tras la ratificación en lote, `valmen ratify --id <ID>` de cada ticket no lista nada pendiente
  - marcado · test: C8 R-AREG-002: sin `--actor` ni `--quote`, `ratify --feature` no escribe en ningún ticket
  - marcado · test: C9 R-AREG-002: `ratify --feature` con un slug que no existe sale con el código de esquema
  - marcado · test: C10 R-AREG-002: `ratify --id <ID>` lista lo pendiente con el mismo texto de antes
  - marcado · test: C11 R-AREG-002: `ratify --id <ID> --actor --quote` ratifica con el mismo evento de antes
  - marcado · test: C12 R-AREG-002: un `gate-approved` de una persona (canal `cli`) no entra como pendiente del agente
- FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129 · ciclo QA-004 · 2026-11-30 · confirmó: Puedes probar ratificar y cerrar tu
  - marcado · test: C1: `valmen feature report <slug>` imprime el informe de una feature con código de salida 0
  - marcado · test: C2: la sección de tickets los lista en el orden del grafo, cada uno con su estado
  - marcado · test: C3: la sección de REVIEW lista cada entrada de `### Aprobaciones del agente` con veredicto review, con su ticket, recibo, etapa y aprobador
  - marcado · test: C4: cada entrada de REVIEW muestra el motivo de la aprobación
  - marcado · test: C16: cada entrada de REVIEW muestra sus proposiciones en duda con su puntaje
  - marcado · test: C5: una aprobación con veredicto approve no aparece en la sección de REVIEW
  - marcado · test: C6: la sección de QA por comando lista los ciclos aprobados por política con sus criterios `test:` marcados
  - marcado · test: C7: la sección de validación del PO lista los ciclos aprobados con confirmación de una persona, sin los de política
  - marcado · test: C8: la sección de validación del PO lista cada criterio `verify: manual` con su estado de marca
  - marcado · test: C9: un ticket sin la sección de aprobaciones se informa «sin dato» en la sección de REVIEW
  - marcado · test: C17: una entrada de aprobaciones que no se puede leer se cuenta como ilegible sin tumbar el informe
  - marcado · test: C10: un secreto en el texto del registro no aparece en el informe
  - marcado · test: C11: un slug sin feature registrada falla con mensaje y código de salida distinto de 0
  - marcado · test: C12: `delegation finish` de una delegación con feature escribe `.valmen/features/<slug>/informe-cierre.md` citando su ruta
  - marcado · test: C13: `delegation finish` de una delegación con lista de tickets termina igual que hoy
  - marcado · test: C18: `delegation finish` con el informe fallando termina como hoy, con el fallo dicho en su salida
  - marcado · test: C14: `delegation finish` conserva las líneas de salida que ya fijaba su prueba
  - marcado · test: C15: `journey report` conserva su comportamiento anterior

## Validación del PO en pantalla

- FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 · ciclo QA-004 · 2026-11-30 · confirmó: Ya lo apliqué
- FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129 · criterio manual · marcado · C14. La versión nueva de POLITICA-POR-DEFECTO deja intactos los hashes de las versiones anteriores
