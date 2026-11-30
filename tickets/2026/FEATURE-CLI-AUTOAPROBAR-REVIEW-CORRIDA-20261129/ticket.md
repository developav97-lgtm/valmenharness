---
schema_version: 2
id: FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129
title: Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume
type: FEATURE
module: CLI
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

- [ ] R-AREV-001: El agente DEBE aprobar un análisis o plan en REVIEW dentro de la política por defecto cuando recomienda aprobar (solo la parte de «Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume»; el resto lo cubre FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129)
- [ ] R-AREV-002: El agente NO DEBE aprobar un REVIEW cuando falta información (solo la parte de «Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume»; el resto lo cubre FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129)
- [ ] R-AREG-001: Cada aprobación del agente o del revisor DEBE quedar escrita en el ticket en lenguaje legible (solo la parte de «Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume»; el resto lo cubre FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129)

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
  }
]
```
