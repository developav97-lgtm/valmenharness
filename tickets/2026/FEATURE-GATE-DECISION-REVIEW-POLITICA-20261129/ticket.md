---
schema_version: 2
id: FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129
title: Regla de aprobación de REVIEW por política por defecto con freno por falta de datos
type: FEATURE
module: GATE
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

# FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129

## Solicitud original

Parte del sprint: Queda el registro append-only de la aprobación con su sección legible en el ticket, y la regla de la compuerta que decide cuándo aprueba el agente, cuándo frena y qué sigue siendo de una persona.
- R-AREV-001: El agente DEBE aprobar un análisis o plan en REVIEW dentro de la política por defecto cuando recomienda aprobar
- R-AREV-002: El agente NO DEBE aprobar un REVIEW cuando falta información
- R-AREV-003: La aprobación por el agente NO DEBE cubrir lo que es de una persona
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El agente DEBE aprobar un análisis o plan en REVIEW dentro de la política por defecto cuando recomienda aprobar El agente NO DEBE aprobar un REVIEW cuando falta información La aprobación por el agente NO DEBE cubrir lo que es de una persona
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-AREV-001: lo cubre FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 (Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume)
- R-AREV-002: lo cubre FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 (Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
- S-1 — Atribución de la aprobación nueva. La spec (`.valmen/features/aprobacion-autonoma-informada/spec/a1-review/spec.md:7`) atribuye la aprobación a POLITICA-POR-DEFECTO **y** a la frase del PO del 2026-11-29, pero la versión vigente de la política (`packages/engine/src/approval-authorization.ts:418-440`) cita la frase del 2026-11-01 y dice «un review lo decide el revisor»; aprobar un REVIEW que el revisor rechazó o no pudo revisar es más de lo que esa versión dice. Pregunta al PO: ¿la frase del 2026-11-29 entra como **versión nueva** de POLITICA-POR-DEFECTO (otro hash, append-only, como la del 2026-11-01), o la aprobación cita la versión vigente y lleva la frase del 2026-11-29 solo como cita en el evento? Recomendación del análisis: versión nueva —crear o ampliar una autorización es de una persona (AGENTS.md, «Acciones que nunca se automatizan»), y el hash nuevo deja auditable desde cuándo rige la regla—. Se resuelve en la aprobación humana del plan; el plan se escribe con la recomendación y queda sujeto a esta respuesta. **Resuelto — Respuesta del PO** (2026-11-29, AskUserQuestion): «Versión nueva (Recomendado)». La frase entra como versión nueva de POLITICA-POR-DEFECTO; crearla es de una persona y el plan deja el comando listo.

## Descripción funcional

- Alcance: una regla decidida en código —sin modelo— que, dado el último recibo REVIEW de la compuerta `analysis` o `plan` de un ticket, devuelve uno de tres veredictos con su motivo y sus citas: **aprueba el agente** bajo POLITICA-POR-DEFECTO, **frena por falta de información** (alto para el PO en lote) o **es de una persona**. Este ticket entrega la regla y su lectura del registro (R-AREV-001 y R-AREV-002 en su parte de decisión; R-AREV-003 completo). Conectarla a `delegation advance`, a la corrida orquestada y al siguiente paso de `resume`, y escribir el evento de aprobación, es de FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129; la sección legible `### Aprobaciones del agente` es de FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129.
- Usuario o rol afectado: el PO, que hoy recibe por AskUserQuestion REVIEW que él mismo aprueba porque la recomendación es aprobar; el agente orquestador y los subagentes de una corrida delegada u orquestada, que hoy se detienen.
- Comportamiento actual: un REVIEW solo avanza sin el PO si el revisor (otro modelo) respalda **cada** proposición en banda media, o en delegación si el agente pasa `--reason` a mano. Con productor desconocido, mismo modelo o un rechazo del revisor por una proposición menor, el ticket espera a una persona. Nadie distingue hoy un REVIEW por un detalle de uno por falta de información.
- Comportamiento esperado: con la regla, un REVIEW de un ticket que POLITICA-POR-DEFECTO cubre se aprueba por el agente cuando todas las proposiciones con veredicto valen 0,5 o más, no hay supuestos sin resolver y el REVIEW no se repite sobre el mismo `stateHash` —aunque el revisor no aplique o haya rechazado—; frena con la lista exacta de lo que falta en cualquiera de esos tres casos; y devuelve «de una persona» para SECURITY, `migration_impact`, despliegue declarado, riesgo `high` o `critical`, un BLOCK, un rechazo humano o la política revocada. Ningún veredicto escribe en el registro.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - Síntoma: en vista-corrida la segunda compuerta del resumen quedó esperando al PO (`.valmen/features/aprobacion-autonoma-informada/feature.md`, «Problema»), con un REVIEW que el PO aprobó por recomendación del agente.
  - `packages/cli/src/ceremony.ts:143-147`: `resolverCompuerta` devuelve un alto ante `outcome === "review"` si no llega `motivo` (`--reason`); con motivo aprueba con cualquier recibo REVIEW, sin mirar puntajes, supuestos ni repetición. No hay regla en código: decide quien escribe el motivo.
  - `packages/gate-llm-judge/src/reviewer.ts:122-123`: el revisor decide `approve` solo si el artefacto respalda **cada** proposición en duda; una sola menor da `reject`, y `packages/engine/src/reviewer.ts:518` exige lo mismo para registrar el approve.
  - `packages/engine/src/reviewer.ts:495-503` y `:522-526`: el registro del revisor se niega si hay una proposición fuera de banda sin aprobar o si el ticket no tiene productor registrado; `packages/engine/src/approval-eligibility.ts:287-291` (`derivableAlRevisor`) solo deriva al revisor y `packages/engine/src/next-step.ts:236-247` solo ofrece `review-agent`: no existe un camino donde el agente apruebe un REVIEW cuando el revisor no aplica o rechaza.
  - No existe lectura en código de `### Supuestos y decisiones pendientes`: solo la escribe la plantilla (`packages/core/src/template.ts:80`) y la ubica `packages/engine/src/materialize.ts:117`; ningún paso la consulta antes de aprobar.
  - La repetición de un REVIEW sobre el mismo estado se evita al correr (`packages/engine/src/gate.ts:662-691` reutiliza el recibo con mismo `stateHash` y evaluador), pero nada mira, al aprobar, si los dos últimos recibos distintos de la compuerta (forzados con `--force-reason` o con otro evaluador) son REVIEW con el mismo `stateHash`.
- Hipótesis pendientes:
  - H1 (diseño, a confirmar en el plan): la regla va como función pura en `packages/gate/src/` (el paquete solo depende de `@valmen/core`, `packages/gate/package.json`), con entrada plana —proposiciones con `value` y `verdict`, tipo, riesgo, impactos, despliegue, estado de la política, supuestos pendientes, `stateHash` de los dos últimos recibos y estado del revisor— y una lectura en `packages/engine/src/` que la arma desde el ticket, los recibos (`readReceipts`/`currentReceipts`, `packages/engine/src/receipts.ts:44-75`) y `politicaPorDefectoVigente` (`packages/engine/src/approval-authorization.ts:456-466`). Así la decisión se prueba sin disco.
  - H2: el umbral 0,5 se compara contra `EvaluatedProposition.value` (`packages/gate/src/decide.ts:433`) solo de proposiciones con `verdict: true` (`:448`); las descriptivas no votan. Un bloqueo aislado degradado a REVIEW por contradicción (`packages/gate/src/decide.ts:607`, regla de AP-004) trae su proposición en valores como 0,04, así que frena por el umbral y sigue en una persona, que es lo que esa regla pide.
  - H3: un supuesto se lee como resuelto si su elemento cita una decisión («Decidido», «Respuesta del PO», «decidido por el PO», «Resuelto»); la sección vacía, un comentario solo, «Ninguno» o «Sin decisiones pendientes» cuentan como sin pendientes. El registro no tiene marca uniforme (se revisaron los tickets de `tickets/2026/`), así que el resto cuenta como pendiente: es la lectura conservadora. Queda registrada con `valmen agent-decision`.
  - H4: «riesgo alto o crítico», tipo fuera de la política y `migration_impact` se resuelven con `autorizacionDeAprobacionQueCubre` (`packages/engine/src/approval-authorization.ts:544`) contra la versión vigente; SECURITY y despliegue con las mismas comprobaciones de `packages/engine/src/approval-eligibility.ts:121` y `:132`, reutilizadas, no copiadas.
- Consumidores afectados: ninguno cambia en este ticket, porque la regla es nueva y de solo lectura. La consumirán `resolverCompuerta` (`packages/cli/src/ceremony.ts:109`), `computeNextStep` en `packages/engine/src/next-step.ts:208-260` y la herramienta MCP `avanzar_ticket_delegado` (`packages/mcp/src/tools.ts:2183`), todos en FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129. `review-agent` (`packages/cli/src/commands.ts:3914`), `approval-eligibility` y `registrarDecisionDelRevisor` (`packages/engine/src/reviewer.ts:581`) no se tocan: el revisor sigue existiendo y su decisión es una entrada más de la regla.
- Archivos y flujo investigados: `packages/cli/src/ceremony.ts` (`resolverCompuerta`), `packages/engine/src/reviewer.ts` (`prepararRevision`, `barrerasDelRegistro`, `registrarDecisionDelRevisor`, `motivoDeDecisionDelRevisorInvalida`), `packages/engine/src/approval-eligibility.ts` (`elegibilidadDeAprobacion`), `packages/engine/src/approval-authorization.ts` (POLITICA-POR-DEFECTO y sus versiones, revocación en `:329-360`), `packages/engine/src/next-step.ts` (`porAutorizacion`, `aprobadoPorRevisor`), `packages/engine/src/receipts.ts` (`veredictoDeCompuerta`), `packages/engine/src/gate.ts` (reutilización por `stateHash`), `packages/gate/src/decide.ts` (`EvaluatedProposition`, `aplicarBanda`), `packages/gate-llm-judge/src/reviewer.ts` (prompt del revisor). Pruebas vecinas: `tests/elegibilidad-aprobacion.test.ts`, `tests/autorizacion-aprobacion.test.ts`, `tests/next-step.test.ts`, `tests/delegation.test.ts`. Memoria: AP-014 (la autonomía existía y el siguiente paso no la consultaba), AP-012 (110 de 110 REVIEW aprobados sin cambios), AP-004/AP-005 (contradicción del evaluador), FEATURE-GATE-POLITICA-BANDA-REVIEW-20261010 (banda aplazada, fuera de alcance).
- Riesgos y compatibilidad:
  - Autoridad: este ticket cambia quién decide un REVIEW, y un gate no amplía su propia autoridad. Por eso su propio análisis y su plan los aprueba una persona, no POLITICA-POR-DEFECTO ni el revisor (precedente: BUGFIX-GATE-STATEHASH-ARCHIVOS-CITADOS-20261009), y la atribución queda sujeta a S-1.
  - Lo que es de una persona no se afloja: SECURITY, `migration_impact`, despliegue, riesgo `high`/`critical`, BLOCK y rechazo humano devuelven «de una persona» antes de mirar puntajes; las pruebas lo fijan con un caso por barrera.
  - Revocación: la regla lee la política en el instante de decidir (`politicaPorDefectoVigente`), así que revocarla apaga la aprobación por el agente desde ese momento, sin caché.
  - El freno es solo por falta de información (supuesto pendiente, proposición bajo 0,5, REVIEW repetido sin corrección); cualquier otro REVIEW de un ticket cubierto se aprueba. Un error en la lectura de supuestos (H3) aprobaría sin datos: por eso lo dudoso cuenta como pendiente.
  - Compatibilidad: no cambia umbrales, recibos, eventos ni el contrato del revisor; `--reason` en `resolverCompuerta` sigue igual hasta el ticket de la CLI. Los recibos ya escritos se leen tal cual.
- Impactos de sync, migración, Docker o despliegue: ninguno.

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

- [ ] R-AREV-001: El agente DEBE aprobar un análisis o plan en REVIEW dentro de la política por defecto cuando recomienda aprobar (solo la parte de «Regla de aprobación de REVIEW por política por defecto con freno por falta de datos»; el resto lo cubre FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129)
- [ ] R-AREV-002: El agente NO DEBE aprobar un REVIEW cuando falta información (solo la parte de «Regla de aprobación de REVIEW por política por defecto con freno por falta de datos»; el resto lo cubre FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129)
- [ ] R-AREV-003: La aprobación por el agente NO DEBE cubrir lo que es de una persona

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
    "at": "2026-11-29T21:44:13.517Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T03:50:19.818Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cuándo cuenta como resuelto un elemento de «Supuestos y decisiones pendientes»?\",\"eleccion\":\"Resuelto solo si cita una decisión (Decidido, Respuesta del PO, decidido por el PO, Resuelto); vacío, comentario, Ninguno o Sin decisiones pendientes = sin pendientes; el resto, pendiente\",\"alternativas\":[\"Cualquier contenido es pendiente\",\"Solo los elementos con signo de pregunta son pendientes\"],\"criterio\":\"El registro no tiene marca uniforme; lo dudoso como pendiente es la lectura conservadora: frena en vez de aprobar sin datos\",\"fuente\":\"tickets/2026/BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101/ticket.md; packages/core/src/template.ts:80\",\"reversion\":\"Cambiar la lista de marcas de resolución en la función de lectura del plan y su prueba\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T03:50:23.861Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T03:56:28.688Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129-analysis-1, canal cli, decidida 2026-11-30T03:56:28.684Z): causa_especifica=0.895 queda a 0,005 del umbral y el diagnóstico cita la causa con ruta:línea (approval-authorization.ts:418-440, decide.ts:433); el PO lo aprueba por AskUserQuestion: «Apruebo el análisis (Recomendado)». Lo decide una persona porque el ticket cambia quién decide un REVIEW. S-1: «Versión nueva (Recomendado)»."
  }
]
```
