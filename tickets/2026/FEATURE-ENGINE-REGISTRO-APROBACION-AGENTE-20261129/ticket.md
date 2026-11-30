---
schema_version: 2
id: FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129
title: Registro append-only de aprobaciones y sección Aprobaciones del agente
type: FEATURE
module: ENGINE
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

# FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129

## Solicitud original

Parte del sprint: Queda el registro append-only de la aprobación con su sección legible en el ticket, y la regla de la compuerta que decide cuándo aprueba el agente, cuándo frena y qué sigue siendo de una persona.
- R-AREG-001: Cada aprobación del agente o del revisor DEBE quedar escrita en el ticket en lenguaje legible
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Cada aprobación del agente o del revisor DEBE quedar escrita en el ticket en lenguaje legible
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-AREG-001: lo cubre FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 (Aprobación de REVIEW sin --reason en corrida delegada, orquestada y resume)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el motor (`@valmen/engine`) deja, además del evento JSON y el recibo, una entrada legible por cada aprobación que el agente o el revisor registran (R-AREG-001, solo la parte del registro). Entra una primitiva `registrarAprobacionDelAgente` y la sección `### Aprobaciones del agente` del ticket, y se cablean los dos escritores que ya existen en el motor: `aprobarPorAutorizacion` (política o autorización) y `registrarDecisionDelRevisor` (revisor con `approve`). Fuera de alcance, por el grafo: llamar a la primitiva desde la corrida delegada, la orquestada y `resume` (FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129), `ratify --feature` (FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129) y el informe de cierre (FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129).
- Usuario o rol afectado: el PO que ratifica antes de cerrar y quien audita un ticket meses después; hoy deben reconstruir quién aprobó, con qué recibo y por qué leyendo un evento con JSON dentro de `## Eventos` y el recibo en `.valmen/receipts/`.
- Comportamiento actual: `aprobarPorAutorizacion` anexa un evento `plan-approved` o `analysis-approved` con JSON en `details` (`packages/engine/src/approval-eligibility.ts:465-476`) y `registrarDecisionDelRevisor` hace lo mismo más una versión nueva del recibo (`packages/engine/src/reviewer.ts:682-703`). En el cuerpo del ticket no queda nada legible: ninguna sección dice la fecha, el veredicto de la compuerta, las proposiciones en duda con su puntaje, quién aprobó ni el motivo.
- Comportamiento esperado: cada vez que el motor registra una aprobación del agente o del revisor, en la misma escritura atómica del evento se añade una entrada a `### Aprobaciones del agente` (sección append-only, se crea si no existe) con fecha, compuerta, etapa, id del recibo, veredicto, proposiciones que no pasaron con su puntaje, quién aprobó, motivo y autorización. Una aprobación con compuerta APPROVE dice «compuerta APPROVE, sin proposiciones en duda». Una aprobación humana (`approve-plan`, `gate-decide`) no deja entrada: la sección es del agente.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no hay ningún escritor de texto legible para las aprobaciones del agente; el motor solo escribe eventos JSON. (1) `aprobarPorAutorizacion` (`packages/engine/src/approval-eligibility.ts:385`) arma `detalles` (`:465-475`) y llama `appendEvent` (`:476`); esa función (`packages/engine/src/mutate.ts:283`) pasa por `finalizeMutation` (`:234`) con `text: document.text`, es decir, no modifica el cuerpo. (2) `registrarDecisionDelRevisor` (`packages/engine/src/reviewer.ts:581` en adelante), con `approve`, consume el cupo (`:675`), versiona el recibo (`:682`) y anexa el evento (`:687`), también sin tocar el cuerpo. (3) `aprobarPlanConFrase` (`packages/cli/src/ceremony.ts:183`) registra la aprobación por delegación con `registrarAprobacionDePlan` (`packages/engine/src/plan-approval.ts:173`), que tampoco escribe nada legible. Ninguna parte del motor conoce el encabezado `### Aprobaciones del agente` (búsqueda en `packages/*/src`, `tests` y `.valmen`: solo aparece en la spec de la feature).
- Hipótesis pendientes: (a) dónde va la sección sin invalidar aprobaciones: no puede ir en `## Plan`, `## Diagnóstico`, `## Descripción funcional`, `## Criterios de aceptación` ni `## Solicitud original`, porque `buildGateState` (`packages/engine/src/state.ts:25-47`) las hashea en el recibo y `hashDelPlan` (`packages/engine/src/plan-approval.ts:40`) hashea `## Plan`; escribir ahí después de aprobar volvería vencido el recibo (AP-007: `reviewer.ts:241`, `approval-eligibility.ts:415`) y el plan aprobado. Falta comprobar en la prueba (C7) que ningún hash cambia al añadir la sección bajo `## Evidencia`. (b) `## Implementación` la lee `journey-report.ts:164` como «cómo funciona» y `release.ts:114` busca SHAs, así que mezclar ahí contaminaría esas lecturas; `## Evidencia` no la lee ningún consumidor como prosa (búsqueda de `sections.Evidencia` sin resultados en `packages/*/src`) y su contrato (append-only, hechos registrados) es el mismo.
- Consumidores afectados: `parseBlocks` (`packages/core/src/parser.ts:309`) exige exactamente un bloque json en `## Evidencia`; la prosa posterior al bloque no cuenta y `replaceBlock` (`packages/core/src/edit.ts:105`, regex perezoso hasta el primer cierre) no la toca, así que anexarla conserva el esquema de 15 secciones (`packages/core/src/contract.ts:59`). Los lectores de eventos de aprobación no cambian (`approval-eligibility.ts:554-620`, `agent-decisions.ts:113-160`, `plan-approval.ts:100-140`): siguen leyendo el evento. Tests que inspeccionan el ticket tras aprobar: `tests/elegibilidad-aprobacion.test.ts`, `tests/agente-revisor.test.ts`, `tests/autorizacion-aprobacion.test.ts`, `tests/autorizacion-aprobacion-canales.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/approval-eligibility.ts:385-482` (aprobación por autorización, con su salida «ya vigente» en `:435-452` que no escribe), `packages/engine/src/reviewer.ts:560-720` (registro del revisor; `reject` no aprueba y no genera entrada), `packages/engine/src/plan-approval.ts:28-60,160-260` (eventos y fuentes), `packages/engine/src/mutate.ts:150-310` (mutación atómica: valida el registro, añade evento, revalida, escribe), `packages/engine/src/state.ts:25-47`, `packages/core/src/{contract,parser,edit}.ts`, `packages/gate/src/decide.ts:436-460` (forma de cada proposición evaluada: `id`, `value`, `inBand`, `reason`, `description`) y la spec `a2-registro`. Memoria consultada: AP-007 (una compuerta en bloque no impide avanzar si la aprobación no queda en el recibo) y SECURITY-ENGINE-APROBACION-POR-REVISOR-20261007, de donde salen las barreras que no se tocan.
- Riesgos y compatibilidad: el riesgo central es que añadir texto al ticket cambie un hash que respalda una aprobación; se mitiga eligiendo `## Evidencia` y con una prueba que compara `hashDelPlan`, `hashState(buildGateState(...))` y `aprobacionDePlanVigente` antes y después. Segundo riesgo: la entrada y el evento deben ser una sola escritura; por eso se escribe con `finalizeMutation` y un texto nuevo en vez de dos llamadas. Tercero: un ticket viejo sin la sección la recibe al primer registro; uno que ya la tiene, solo una línea más; nada se reescribe. Compatibilidad: ningún evento ni recibo cambia de forma, y los clientes que no actualicen siguen leyendo los mismos eventos.
- Decisión del agente (validable): la sección vive bajo `## Evidencia`, no bajo `## Plan`. Alternativa descartada: `## Implementación`. Criterio: no invalida hashes ni contamina lectores de prosa. Se revierte moviendo la constante `SECCION_DE_APROBACIONES` a otra sección canónica.
- Impactos de sync, migración, Docker o despliegue: ninguno; es texto del registro de tickets, sin sincronización, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan): Juan David Andrade, 2026-11-29, por AskUserQuestion: «Apruebo el plan (Recomendado)»; REVIEW del recibo plan-1 decidido con gate-decide.
- Pasos ordenados:
  1. Pruebas primero (rojo): crear `tests/registro-aprobacion-agente.test.ts` con un caso por regla del ticket (C1 a C10) y reutilizar los fixtures de `tests/elegibilidad-aprobacion.test.ts` (ticket, recibos, autorización) y de `tests/agente-revisor.test.ts` (revisor); verlas fallar sin el código. (C1 a C12)
  2. Crear `packages/engine/src/approval-register.ts` con: la constante `SECCION_DE_APROBACIONES`, el tipo `EntradaDeAprobacionDelAgente` (fecha, etapa, recibo, veredicto, proposiciones, quién, motivo, autorización), `renderEntradaDeAprobacion` (texto en español, decimales con coma), `anexarEntradaDeAprobacion(texto, entrada)` pura (crea `### Aprobaciones del agente` al final de `## Evidencia`, después del bloque JSON, solo si falta; añade siempre al final de la sección; no toca una línea previa) y `proposicionesEnDuda(recibo)` (las de banda media que no aprobaron, con su `value`). (C2, C4, C5)
  3. En el mismo archivo, `appendEventoConAprobacion(paths, ticketId, action, details, entrada, now?)`: igual que `appendEvent` (`packages/engine/src/mutate.ts:283`) pero llama `finalizeMutation` con el texto que devuelve `anexarEntradaDeAprobacion`, de modo que evento y entrada son una escritura atómica; calcula la fecha con `fechaDelDia` y `zonaDelProyecto` y el id del evento como `EVENT-` más la longitud de `Eventos` más uno. Se exporta también `registrarAprobacionDelAgente` (la entrada completa a partir de un recibo y quién aprueba), que es lo que usará FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129 desde delegación y `resume`. (C6)
  4. Cablear `aprobarPorAutorizacion` en `packages/engine/src/approval-eligibility.ts:476`: cambiar `appendEvent` por `appendEventoConAprobacion` con la entrada de la política o la autorización («compuerta APPROVE, sin proposiciones en duda»); la salida «ya vigente» (`registrada: false`) no escribe nada. (C1, C2, C8)
  5. Cablear `registrarDecisionDelRevisor` en `packages/engine/src/reviewer.ts:687` solo para `approve`: la entrada lleva las proposiciones del recibo con su puntaje, el motivo del revisor, su modelo (`resultado.revisor.model`) y la autorización; el `reject` y las barreras que fallan siguen sin escribir sección. (C3, C9)
  6. Exportar el módulo nuevo desde `packages/engine/src/index.ts` y correr `npx tsc` sobre el motor. (C4)
  7. Pasar el rojo a verde, y correr las regresiones por comando tocado: `tests/elegibilidad-aprobacion.test.ts` (`approve-by-authorization`), `tests/agente-revisor.test.ts` (`review-agent --record`) y `tests/autorizacion-aprobacion.test.ts`. Una prueba existente en rojo no se edita: se detiene y se reporta. (C7, C10, C11, C12)
- Impactos declarados: ninguno. Sincronización, migración y contenedores no aplican: es texto del registro de tickets; un ticket sin la sección la recibe en el primer registro y los clientes que no se actualicen siguen leyendo los mismos eventos y recibos.
- Tamaño previsto: unas 480 líneas (130 de producción, 350 de pruebas), 12 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit; la sección es solo texto añadido y no la lee ningún consumidor, así que quitar el código deja las entradas ya escritas como prosa inerte en `## Evidencia`. Si una entrada resultara errónea, no se edita (append-only): se añade otra que la corrige. Se vuelve al comportamiento anterior reponiendo `appendEvent` en los dos escritores.

Decisión sobre lo no resuelto: la delegación (`registrarAprobacionDePlan` con `viaDelegacion`, `packages/engine/src/plan-approval.ts:173`) y el REVIEW aprobado con `--reason` no se cablean aquí: el grafo las asigna a FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129, que depende de este ticket y consume `registrarAprobacionDelAgente`.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: aprobar un análisis con compuerta APPROVE por `aprobarPorAutorizacion` crea `### Aprobaciones del agente` con la entrada «compuerta APPROVE, sin proposiciones en duda»
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C2: la entrada lleva fecha, compuerta, etapa, id del recibo, veredicto, quién aprobó, motivo, autorización
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C3: una aprobación del revisor tras un REVIEW escribe la proposición en duda con su puntaje, el motivo del revisor y su modelo
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C4: la sección queda dentro de `## Evidencia`, con el ticket todavía válido para `parseTicket`
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C5: una segunda aprobación añade una entrada al final, con las líneas anteriores de la sección idénticas
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C6: la entrada y el evento de aprobación se escriben en una sola mutación: el ticket nunca tiene uno sin el otro
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C7: añadir la sección no cambia `hashDelPlan`, el hash de estado de la compuerta ni el resultado de `aprobacionDePlanVigente`
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C8: repetir `aprobarPorAutorizacion` con la aprobación vigente no duplica la entrada
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C9: un `reject` del revisor o una barrera que falla no escriben entrada ni evento de aprobación
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C10: una aprobación de una persona por `registrarAprobacionDePlan` no escribe la sección
      <!-- test: npx vitest run tests/registro-aprobacion-agente.test.ts -->
- [x] C11: el ticket aprobado por autorización avanza a `approved` como antes
      <!-- test: npx vitest run tests/elegibilidad-aprobacion.test.ts tests/autorizacion-aprobacion.test.ts -->
- [x] C12: `review-agent --record` conserva su comportamiento anterior
      <!-- test: npx vitest run tests/agente-revisor.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho (prueba primero: 11 de 16 casos en rojo sin el código, 16 en verde con él).

- `packages/engine/src/approval-register.ts` (nuevo): `SECCION_DE_APROBACIONES`, `EntradaDeAprobacionDelAgente`, `renderEntradaDeAprobacion`, `anexarEntradaDeAprobacion` (pura), `proposicionesEnDuda`, `appendEventoConAprobacion` (evento y entrada en una sola `finalizeMutation`) y `registrarAprobacionDelAgente`, que consumirá FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129.
- `packages/engine/src/approval-eligibility.ts`: `aprobarPorAutorizacion` escribe el evento con su entrada; la salida «ya vigente» no escribe nada.
- `packages/engine/src/reviewer.ts`: `registrarDecisionDelRevisor` escribe la entrada solo en `approve`; `reject` y las barreras siguen sin sección.
- `packages/engine/src/index.ts`: exporta el módulo.
- Pruebas: `tests/registro-aprobacion-agente.test.ts`. Sin cambios en pruebas existentes.

## Pruebas

Directorio de ejecución: la raíz del repositorio (o de este worktree). Sin requisitos de ambiente ni validaciones manuales.

- `npx vitest run tests/registro-aprobacion-agente.test.ts` — esperado: 16 pruebas en verde (C1 a C10).
- `npx vitest run tests/elegibilidad-aprobacion.test.ts tests/autorizacion-aprobacion.test.ts` — esperado: en verde (C11).
- `npx vitest run tests/agente-revisor.test.ts` — esperado: en verde (C12).
- `npx tsc -p packages/engine --noEmit` — esperado: sin errores.

- Resultado del PO: Puedes probar ratificar y cerrar tu. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Las 19 suites de la feature: 467 de 467 en verde; suite completa 6617 en verde en 32e3d2c1

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "commit:8cc9f37c31322384acb553230ea7174e6880c348",
    "environment": "checkout principal, main en 8cc9f37c",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Puedes probar ratificar y cerrar tu"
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
    "description": "Suite del sprint S1 de aprobacion-autonoma-informada en verde: `npx vitest run`",
    "reference": "commit:cdb5a0dbf5e1d95c42a039545da79b853f970aa1",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e-sprint",
    "description": "E2E S1 sobre el registro real, sin pantalla (motor y CLI): (1) approve-by-authorization del plan de FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129 en su worktree escribió «### Aprobaciones del agente» bajo ## Evidencia con recibo, veredicto, motivo, en duda y autorización POLITICA-POR-DEFECTO; (2) leerDecisionDeAprobacionDeReview sobre los recibos reales de REGISTRO y DECISION (plan, ya decididos por el PO) devuelve «frena: el último recibo no es un REVIEW» y sobre AUTOAPROBAR (análisis sin recibo) «frena: la compuerta no tiene recibo»: no aprueba nada que no sea un REVIEW vigente.",
    "reference": "commit:cdb5a0dbf5e1d95c42a039545da79b853f970aa1",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de aprobacion-autonoma-informada en verde: `npx vitest run`",
    "reference": "commit:32e3d2c1679560abe07207775d81b11878d108b0",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "Las 19 suites de la feature: 467 de 467 en verde; suite completa 6617 en verde en 32e3d2c1",
    "reference": "worktree:sha256:fbe65a47a4ca36bf54d55586b5b28b3ce3c68f093f57ea9fcf56e3dd98f85924",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/approval-register.ts",
      "packages/engine/src/approval-eligibility.ts",
      "packages/engine/src/reviewer.ts",
      "packages/engine/src/index.ts",
      "tests/registro-aprobacion-agente.test.ts"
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
    "date": "2026-11-30",
    "technical_summary": "Primitiva registrarAprobacionDelAgente: entrada append-only en ### Aprobaciones del agente bajo ## Evidencia, sin cambiar el hash del plan",
    "functional_summary": "Cada aprobación del agente queda documentada en el ticket con recibo, veredicto, motivo, proposiciones en duda y autorización",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: motor local, sin migración ni despliegue"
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
    "at": "2026-11-29T21:44:13.079Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T03:51:43.892Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T03:53:27.734Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T03:56:37.328Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129-plan-1, canal cli, decidida 2026-11-30T03:56:37.324Z): Ninguna proposición bajo 0,5: criterio_02=0.82, criterio_04=0.895, criterio_07=0.79, criterio_10=0.82, criterio_11=0.895, cubre_todos_los_criterios=0.87, corresponde_a_la_investigacion=0.78 y compatibilidad_hacia_atras=0.895 son detalle de redacción de criterios que el plan ya cubre con pruebas; el revisor no pudo decidir (mismo modelo que el productor). El PO lo aprueba por AskUserQuestion: «Apruebo el plan (Recomendado)»."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T03:56:37.886Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:f0091acf920071a2918e18a505f41873538bc1f3d9f13f61cbd8262b6cf27ddb\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T03:56:47.834Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:f0091acf920071a2918e18a505f41873538bc1f3d9f13f61cbd8262b6cf27ddb."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T03:56:47.834Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T04:01:05.731Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T04:01:26.104Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T04:02:15.573Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":702,\"borradas\":7,\"total\":709,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/approval-eligibility.ts\",\"packages/engine/src/approval-register.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/reviewer.ts\",\"tests/registro-aprobacion-agente.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T04:16:49.845Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T04:17:24.053Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-30",
    "at": "2026-11-30T05:28:53.617Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:06.180Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:06.585Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:07.052Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:07.334Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:07.639Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:07.921Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:08.173Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:08.424Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
