---
schema_version: 2
id: FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101
title: valmen plan-amend enmienda el plan en in_progress con compuerta y aprobación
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
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101

## Solicitud original

Parte del sprint: Un plan se enmienda en in_progress con compuerta plan, aprobación propia y aparece en la ratificación.
- R-ENM-001: El harness DEBE permitir enmendar el plan de un ticket en `in_progress` sin salir de ese estado
- R-ENM-002: Una enmienda DEBE pasar la compuerta `plan` y aprobarse antes de seguir implementando
- R-ENM-003: La ratificación DEBE listar las enmiendas aprobadas por el agente
Depende de: IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101, BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE permitir enmendar el plan de un ticket en `in_progress` sin salir de ese estado Una enmienda DEBE pasar la compuerta `plan` y aprobarse antes de seguir implementando La ratificación DEBE listar las enmiendas aprobadas por el agente
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un comando nuevo, `valmen plan-amend --id <ID> --reason "<motivo>" --text "<enmienda>"` (o `--file <ruta>`), que anexa al final de `## Plan` de un ticket en `in_progress` una enmienda numerada (`E-001`, `E-002`…) con fecha del proyecto, motivo y texto, sin reescribir lo ya escrito del plan y sin mover el estado; la compuerta `plan` sobre el plan enmendado en `in_progress`; la entrega (`awaiting_user_tests`) rechazada mientras la enmienda no tenga una aprobación vigente; y la enmienda visible en `valmen ratify` cuando la aprobó la política o el revisor. Fuera: la herramienta MCP equivalente, el siguiente paso de `valmen resume` para una enmienda pendiente, las skills que documentan el flujo, la máquina de estados (`packages/core/src/transitions.ts`) y los umbrales de la compuerta.
- Usuario o rol afectado: el agente que implementa un ticket y descubre que el plan aprobado tiene que cambiar (por ejemplo, una prueba existente que cae y cuyo comportamiento el pedido cambia a propósito); el PO, que ratifica antes de cerrar lo que el agente aprobó.
- Comportamiento actual: en `in_progress` no hay forma registrada de enmendar el plan. La máquina de estados solo deja salir de `in_progress` hacia `awaiting_user_tests` o `blocked` (`packages/core/src/transitions.ts:60`), la compuerta `plan` solo se evalúa en `planned` (`packages/gate/src/definitions.ts:45`) y la entrega no mira la aprobación del plan (`packages/engine/src/transition.ts:528`). En BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101 la enmienda D-005 se escribió a mano dentro del paso 7 del plan aprobado, sin compuerta ni aprobación propia (`.valmen/features/hallazgos-corrida-eficiente/feature.md:27`).
- Comportamiento esperado: la enmienda queda anexada al plan y como evento del ticket, que sigue en `in_progress`; fuera de `in_progress` el comando falla y dice que el plan se corrige antes de aprobar o con `changes_requested`; el hash del plan cambia y la aprobación anterior queda `plan-cambiado`; la compuerta `plan` corre sobre el plan completo y la aprueba la política (APPROVE y ticket elegible), el revisor (REVIEW) o una persona (SECURITY o BLOCK); mientras no esté aprobada, pasar a `awaiting_user_tests` falla nombrando `plan-cambiado` y el comando para aprobarla; y `valmen ratify` lista la enmienda con su motivo y quién la aprobó (`.valmen/features/hallazgos-corrida-eficiente/spec/h3-enmienda/spec.md:8`, `:24`, `:42`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el comportamiento no existe; falta en cuatro puntos del flujo, comprobados leyendo el código.
  1. No hay comando: `COMANDOS` (`packages/cli/src/command-table.ts:100`) no declara `plan-amend` y el despacho de `packages/cli/src/main.ts:2113` no lo conoce.
  2. La compuerta `plan` se niega en `in_progress`: `PLAN_GATE.appliesTo` es `["planned"]` (`packages/gate/src/definitions.ts:45`) y `runGate` corta antes de llamar a nadie si el estado no está en la lista (`packages/engine/src/gate.ts:559`).
  3. La entrega no exige un plan aprobado vigente: el bloque de `to === "awaiting_user_tests"` (`packages/engine/src/transition.ts:528`) solo pide la verificación mecánica y la revisión del diff; la comprobación de la aprobación vigente (`aprobacionDePlanVigente`, `packages/engine/src/plan-approval.ts:117`) y la re-verificación de la fuente `autorizacion` o `revisor` solo corren al entrar a `approved` (`packages/engine/src/transition.ts:460`–`:526`).
  4. La ratificación no distingue una enmienda: `decisionesPorRatificar` (`packages/engine/src/agent-decisions.ts:117`) lista una aprobación de la política como «aprobó el plan» (`:133`–`:141`), sin motivo ni número de enmienda.
- Lo que ya existe y se reusa (comprobado):
  - `hashDelPlan` (`packages/engine/src/plan-approval.ts:40`) hashea las líneas de `## Plan` salvo la de «Gate de plan y aprobación»; anexar texto al plan cambia el hash, y `aprobacionDePlanVigente` devuelve entonces `plan-cambiado` (`packages/engine/src/plan-approval.ts:131`).
  - `aprobarPorAutorizacion` (`packages/engine/src/approval-eligibility.ts:385`) no mira `workflow_status`: exige un recibo `approve` de la etapa sobre el texto de ahora y registra un `plan-approved` nuevo con el hash del plan actual, consumiendo cupo.
  - `registrarDecisionDelRevisor` (`packages/engine/src/reviewer.ts:581`) tampoco mira el estado y escribe `plan-approved` con fuente `revisor` y el hash del plan actual.
  - `registrarAprobacionDePlan` (`packages/engine/src/plan-approval.ts:173`) registra la aprobación de una persona sin mirar el estado.
  - `finalizeMutation` (`packages/engine/src/mutate.ts:196`) escribe el texto nuevo y el evento en una sola escritura atómica, y el patrón con `MutationLock.run` está en `packages/engine/src/append.ts:90`.
  - `fechaLocal` (`packages/engine/src/discovery.ts:327`) da la fecha de día con el `time-zone` del proyecto (dependencia BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101, integrada en 727ed944).
  - `buildGateState` (`packages/engine/src/state.ts:45`) mete el `## Plan` en el estado del recibo: tras la enmienda, el recibo de `plan` anterior y el de `qa-mechanical` dejan de ser del estado actual, y la entrega ya exige repetir la verificación mecánica (`packages/engine/src/transition.ts:240`).
- Hipótesis pendientes:
  - La regla 4 de elegibilidad (`packages/engine/src/approval-eligibility.ts:144`) no deja aprobar por la política si el último recibo de `qa-mechanical` bloqueó. Si el agente corrió la verificación mecánica antes de enmendar y una prueba cayó, la enmienda iría a una persona aunque la compuerta `plan` dé APPROVE. Se deja la regla como está (es conservadora) y el caso se documenta en el plan; no se comprobó con un caso real.
  - Un `### ` dentro de `## Plan` no rompe el parser: `parseSections` (`packages/core/src/parser.ts:139`) solo parte por encabezados `## `. Se comprueba con la prueba del paso que anexa la enmienda.
- Consumidores afectados: `transition` hacia `awaiting_user_tests` (solo en tickets con enmienda); `runGate` con la compuerta `plan` (`packages/engine/src/gate.ts:559`), que también usan la herramienta MCP `evaluar_compuerta` y `delegation advance`; `valmen ratify` y el rechazo de `closed` (`mensajeDeRatificacionPendiente`, `packages/engine/src/agent-decisions.ts:148`); y las pruebas que citan el mensaje «solo aplica a un ticket en `planned`» (`tests/gate-command.test.ts:609`, `tests/code-review.test.ts:1480`, `tests/mcp-server.test.ts:621`), que deben seguir pasando sin editarse.
- Archivos y flujo investigados: `packages/core/src/transitions.ts:54`, `packages/engine/src/plan-approval.ts`, `packages/engine/src/transition.ts:397`–`:560`, `packages/gate/src/definitions.ts:25`–`:60`, `packages/engine/src/gate.ts:540`–`:570`, `packages/engine/src/approval-eligibility.ts:96`–`:470`, `packages/engine/src/reviewer.ts:581`–`:720`, `packages/engine/src/agent-decisions.ts`, `packages/engine/src/mutate.ts:150`–`:270`, `packages/engine/src/append.ts:60`–`:120`, `packages/cli/src/commands.ts:4039`–`:4160`, `packages/cli/src/command-table.ts:369`–`:390`, `packages/engine/src/next-step.ts:452`–`:520`; spec y diseño en `.valmen/features/hallazgos-corrida-eficiente/spec/h3-enmienda/spec.md` y `.valmen/features/hallazgos-corrida-eficiente/design.md:26` (alternativa B elegida: enmienda anexada, sin tocar la máquina de estados). Memoria: `buscar_memoria` no trae un caso resuelto; AP-009 (`.valmen/memory/aprendizajes.md`) recuerda que `blocked` deja volver a `planned`, el atajo que este comando reemplaza.
- Riesgos y compatibilidad:
  - Exigir la aprobación vigente en la entrega a **todos** los tickets rompería a los que se aprobaron antes de que existiera el evento `plan-approved` o editaron el plan tras aprobar; por eso la exigencia se ata a la existencia de un evento `plan-amended` y los tickets sin enmienda entregan como hoy.
  - La compuerta `plan` en `in_progress` sin una enmienda pendiente mediría otra cosa (`packages/gate/src/definitions.ts:43`); se abre solo cuando hay una enmienda sin aprobación vigente y el mensaje de rechazo conserva el texto actual.
  - Un texto de enmienda con un encabezado `## ` rompería el ticket, y uno con la línea «Gate de plan y aprobación» quedaría fuera del hash y simularía una aprobación; ambos se rechazan sin escribir.
  - Lo ya escrito del plan no se reescribe: la enmienda se inserta al final de la sección, antes del comentario HTML que la cierra, y el evento se anexa (invariante 4 de `AGENTS.md`).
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

- [ ] R-ENM-001: El harness DEBE permitir enmendar el plan de un ticket en `in_progress` sin salir de ese estado
- [ ] R-ENM-002: Una enmienda DEBE pasar la compuerta `plan` y aprobarse antes de seguir implementando
- [ ] R-ENM-003: La ratificación DEBE listar las enmiendas aprobadas por el agente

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
    "date": "2026-11-01",
    "at": "2026-11-02T02:34:54.486Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T03:09:59.384Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
