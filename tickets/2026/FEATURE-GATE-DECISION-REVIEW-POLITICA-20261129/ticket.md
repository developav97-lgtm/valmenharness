---
schema_version: 2
id: FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129
title: Regla de aprobación de REVIEW por política por defecto con freno por falta de datos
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
created: 2026-11-29
updated: 2026-11-30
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

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan): Juan David Andrade, 2026-11-29, por AskUserQuestion: «Apruebo el plan (Recomendado)». Lo aprueba solo el PO (la regla cambia quién decide un REVIEW y un gate no amplía su propia autoridad): ni la política, ni `approve-by-authorization`, ni `review-agent`.
- Alcance: una regla nueva, pura y de solo lectura, con su lectura del registro y la versión nueva de POLITICA-POR-DEFECTO (S-1, respuesta del PO «Versión nueva»). Ningún veredicto escribe en el registro.
- Exclusiones: conectar la regla a `resolverCompuerta`, a `computeNextStep`, a `avanzar_ticket_delegado` y escribir el evento de aprobación (FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129); la sección `### Aprobaciones del agente` (FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129); la banda del REVIEW y sus umbrales; `review-agent`, `registrarDecisionDelRevisor` y `approval-eligibility` no cambian de comportamiento.
- Pasos ordenados:
  1. Pruebas primero, en rojo (C1 a C13). `tests/review-aprobacion-regla.test.ts`: la función pura con entradas planas, un caso por regla y por barrera. `tests/review-aprobacion-lectura.test.ts`: la lectura del registro con un registro temporal. Se observa el rojo con `npx vitest run tests/review-aprobacion-regla.test.ts` antes de implementar.
  2. Regla pura en `packages/gate/src/review-approval.ts`, exportada desde `packages/gate/src/index.ts`: `decidirAprobacionDeReview(entrada): DecisionDeAprobacionDeReview`. Entrada plana: proposiciones `{id, value, verdict}`, `outcome` del último recibo, `stateHash` de los dos últimos recibos de la compuerta, tipo, riesgo, impactos (`migration_impact`, despliegue declarado), `politica: "vigente" | "revocada" | "no-cubre"`, rechazo humano, supuestos pendientes `{id, pregunta}` y estado del revisor (`aprobo | rechazo | no-aplica | sin-revisar`; es dato de auditoría, no cambia el veredicto). Salida: `{veredicto: "aprueba-el-agente" | "frena" | "de-una-persona", motivos: [...], citas: [...]}`. Orden de decisión: primero lo de una persona (SECURITY, `migration_impact`, despliegue, riesgo `high`/`critical`, BLOCK, rechazo humano, política revocada o que no cubre), después los frenos por falta de información (supuesto pendiente, proposición con `verdict: true` bajo 0,5, REVIEW repetido con el mismo `stateHash`), y si nada frena, aprueba (C1 a C10).
  3. Lectura del registro en `packages/engine/src/review-approval.ts`, exportada desde `packages/engine/src/index.ts`: `leerDecisionDeAprobacionDeReview(paths, ticketId, etapa, ahora?)`. Arma la entrada con `readReceipts`/`currentReceipts` (`packages/engine/src/receipts.ts:44-75`), el ticket parseado, `politicaPorDefectoVigente` y `autorizacionDeAprobacionQueCubre` (`packages/engine/src/approval-authorization.ts:456-466`, `:544`) y las comprobaciones de SECURITY y despliegue de `elegibilidadDeAprobacion` (`packages/engine/src/approval-eligibility.ts:121-140`), reutilizadas y no copiadas. Lee la política en el instante de decidir, sin caché (C9, C11).
  4. Lectura de supuestos en la misma función de `packages/engine/src/review-approval.ts` (`supuestosPendientes(ticketText)`), según D-001 (`valmen agent-decision`, EVENT-002): resuelto solo si el elemento cita «Decidido», «Respuesta del PO», «decidido por el PO» o «Resuelto»; sección vacía, comentario, «Ninguno» o «Sin decisiones pendientes» no cuentan; el resto es pendiente (C6, C12).
  5. Regresión de lo existente (C13): se corren sin editarlas `tests/elegibilidad-aprobacion.test.ts`, `tests/autorizacion-aprobacion.test.ts`, `tests/politica-por-defecto-versiones.test.ts` y `tests/next-step.test.ts`. Si alguna sale en rojo, se detiene la implementación y se reporta en el ticket: no se edita.
  6. Versión nueva de POLITICA-POR-DEFECTO (S-1), constante nueva en `packages/engine/src/approval-authorization.ts` añadida a `VERSIONES_DE_POLITICA_POR_DEFECTO` tras `POLITICA_POR_DEFECTO`, sin tocar las dos versiones anteriores (append-only): mismo `id`, tipos, módulos, riesgo normal, impactos y etapas que la de 2026-11-01; `quote` literal del PO del 2026-11-29 tomada de `.valmen/features/aprobacion-autonoma-informada/feature.md:18`; `validFrom` y `createdAt` los fija la persona al activarla. Crearla es de una persona: el subagente de implementación deja el cambio en el árbol de trabajo, pero no lo commitea ni lo activa. El comando para el PO (queda en `## Pruebas` al entregar): `git add packages/engine/src/approval-authorization.ts tests/politica-por-defecto-versiones.test.ts && git commit -m "registro(FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129): versión nueva de POLITICA-POR-DEFECTO por frase del PO del 2026-11-29"`, tras revisar el diff y confirmar el hash nuevo con `valmen approval-authorize list`. Una prueba en `tests/politica-por-defecto-versiones.test.ts` fija que las dos versiones anteriores conservan su hash y que la nueva tiene hash distinto (C14).
  7. Entrega: `npx tsc` sin errores, `valmen secrets`, y la sección `## Pruebas` con el contrato; el ticket pasa a `awaiting_user_tests`.
- Impactos declarados: sincronización, migración y contenedores: ninguno (no hay datos sincronizados, ni migraciones, ni imagen que publicar). Despliegue: ninguno.
- Tamaño previsto: unas 560 líneas (190 de producción, 370 de pruebas), 14 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): el código es aditivo y nadie lo consume aún, así que revertir el commit del ticket (`git revert <hash>`) lo retira sin efecto sobre el motor. Si la versión nueva de la política ya se activó, se revoca con `valmen approval-authorize revoke --id POLITICA-POR-DEFECTO --actor <persona> --reason "<motivo>"` o se revierte su commit; las versiones anteriores siguen válidas por su hash.

## Criterios de aceptación

- [x] C1. R-AREV-001: con todas las proposiciones con veredicto en 0,5 o más, sin supuestos pendientes ni repetición, un REVIEW de un FEATURE normal devuelve «aprueba el agente»
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "aprueba con una proposicion menor" -->
- [x] C2. R-AREV-001: con un revisor que no aplica, un REVIEW sin otra falta devuelve «aprueba el agente»
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "revisor no aplica" -->
- [x] C3. R-AREV-001: con un revisor que rechazó, un REVIEW con todas las proposiciones en 0,5 o más devuelve «aprueba el agente» con el rechazo en los motivos
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "revisor rechazo" -->
- [x] C4. R-AREV-002: con una proposición con veredicto en 0,31, un REVIEW devuelve «frena» citando su puntaje
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "proposicion baja" -->
- [x] C5. R-AREV-002: con dos recibos REVIEW seguidos de igual stateHash, la regla devuelve «frena»
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "review repetido" -->
- [x] C6. R-AREV-002: con un supuesto sin resolver, la regla devuelve «frena» citando su pregunta
      <!-- test: npx vitest run tests/review-aprobacion-lectura.test.ts -t "supuestos" -->
- [x] C7. R-AREV-003: con un ticket SECURITY en REVIEW sobre 0,5, la regla devuelve «de una persona»
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "security" -->
- [x] C8. R-AREV-003: con migration_impact, despliegue declarado o riesgo alto, la regla devuelve «de una persona»
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "barreras" -->
- [x] C9. R-AREV-003: con la política revocada, la regla devuelve «de una persona» sin reiniciar
      <!-- test: npx vitest run tests/review-aprobacion-lectura.test.ts -t "politica revocada" -->
- [x] C10. Con una proposición aislada en 0,04 por contradicción del evaluador, la regla devuelve «frena»
      <!-- test: npx vitest run tests/review-aprobacion-regla.test.ts -t "contradiccion del evaluador" -->
- [x] C11. La lectura del registro deja idénticos los archivos del ticket y los recibos
      <!-- test: npx vitest run tests/review-aprobacion-lectura.test.ts -t "solo lectura" -->
- [x] C12. Con un recibo aprobado o bloqueado, la regla no devuelve «aprueba el agente»
      <!-- test: npx vitest run tests/review-aprobacion-lectura.test.ts -t "sin review" -->
- [x] C13. Regresión: la elegibilidad, la aprobación por autorización y el siguiente paso mantienen su comportamiento
      <!-- test: npx vitest run tests/elegibilidad-aprobacion.test.ts tests/autorizacion-aprobacion.test.ts tests/next-step.test.ts -->
- [x] C14. La versión nueva de POLITICA-POR-DEFECTO deja intactos los hashes de las versiones anteriores
      <!-- verify: manual -->
      <!-- Lo verifica el PO al aplicar el parche `politica-por-defecto-20261129.patch` (decisión del PO del 2026-11-29 por AskUserQuestion: «Parche para el final (Recomendado)»): crear la versión es de una persona. -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "Un supuesto pendiente se lee como resuelto",
    "status": "closed",
    "severity": "high",
    "actual": "packages/engine/src/review-approval.ts:41 RESUELTO_RE busca decidido, resuelto o respuesta del PO en cualquier parte; Pendiente de respuesta del PO y Aún no decidido por el PO devuelven sin pendientes",
    "expected": "Solo cuenta como resuelto un elemento que empieza su resolución con la marca (Resuelto, Decidido, Respuesta del PO seguido de dos puntos o guion); una negación o un pendiente sigue pendiente",
    "evidence": [
      "EVIDENCE-005"
    ],
    "affected_files": [
      "packages/engine/src/review-approval.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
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
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Hecho (modo del plan aprobado, prueba primero: rojo observado antes de cada pieza):

1. `tests/review-aprobacion-regla.test.ts` (22 casos) y `tests/review-aprobacion-lectura.test.ts` (15), en rojo antes de implementar.
2. Regla pura `decidirAprobacionDeReview` en `packages/gate/src/review-approval.ts`, exportada desde `packages/gate/src/index.ts`. Orden: de una persona (SECURITY, migration_impact, despliegue, riesgo fuera de low/normal, block, rechazo humano, política revocada o que no cubre), luego «no hay REVIEW» y los frenos (supuesto pendiente, proposición con veredicto bajo 0,5, REVIEW repetido con igual stateHash), y si nada frena, aprueba el agente. El estado del revisor solo queda en los motivos.
3. Lectura `leerDecisionDeAprobacionDeReview` en `packages/engine/src/review-approval.ts`, exportada desde `packages/engine/src/index.ts`: reutiliza `elegibilidadDeAprobacion` (despliegue), `autorizacionDeAprobacionQueCubre` y `politicaPorDefectoVigente` (política leída en el instante de decidir, sin caché) y `readReceipts`/`currentReceipts`. No escribe nada.
4. `supuestosPendientes(ticketText)` en el mismo módulo, según D-001.
5. Regresión de lo existente, sin editar: `elegibilidad-aprobacion`, `autorizacion-aprobacion`, `next-step` en verde.
6. Versión nueva `POLITICA_POR_DEFECTO_20261129` en `packages/engine/src/approval-authorization.ts` (añadida al final de `VERSIONES_DE_POLITICA_POR_DEFECTO`) y prueba C14 en `tests/politica-por-defecto-versiones.test.ts`. **Sin commitear ni activar**: queda en el árbol de trabajo para que la persona la revise. `validFrom` y `createdAt` son el marcador `2026-11-30T00:00:00.000Z`; cambiarlos cambia el hash.

### Corrección de la revisión final: marca de resolución de los supuestos

Punto abierto de la revisión final (`packages/engine/src/review-approval.ts`): `RESUELTO_RE` buscaba «decidido», «resuelto» o «respuesta del PO» en cualquier parte del elemento, así que «Pendiente de respuesta del PO.» y «Aún no decidido por el PO.» contaban como resueltos y el freno no saltaba. Corregido con prueba primero (rojo observado en `tests/review-aprobacion-lectura.test.ts`, verde después): un elemento solo está resuelto si lleva la marca como tal (`Resuelto`, `Decidido`, `Respuesta del PO`, `decidido por el PO`) seguida de `:`, `—`, `–`, `-` o del cierre del negrita, con paréntesis de fecha opcional; un «no», «sin», «falta» o «pendiente de» justo antes la anula; ante la duda, pendiente (D-001). El S-1 del propio ticket (`**Resuelto — Respuesta del PO** (2026-11-29, …)`) sigue contando como resuelto: lo fija una prueba.

### Alto: una prueba existente se pone en rojo por el paso 6

`tests/politica-por-defecto-versiones.test.ts`, caso C7 («la versión del 2026-10-13 conserva el hash…»), afirma que `VERSIONES_DE_POLITICA_POR_DEFECTO` tiene exactamente dos `validFrom`. Con la tercera versión que ordena el paso 6 falla: `expected [ '2026-10-13…', …(2) ] to deeply equal [ '2026-10-13…', …(1) ]`. Hipótesis: C7 fija la lista completa y no solo el hash de la primera; el plan no declara que C7 cambie. Por la regla de pruebas existentes **no se editó**. La persona decide: ajustar C7 a tres versiones al revisar el diff, o ajustar C14. Hasta entonces el comando de C14 (el archivo entero) sale en rojo solo por C7; el caso C14 en sí pasa.

Fuera del plan, sin tocar: conectar la regla a `resolverCompuerta`, `computeNextStep` y `avanzar_ticket_delegado` (FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129).

## Pruebas

Directorio de ejecución: la raíz del repositorio (el worktree del ticket). Sin requisitos de ambiente: registros temporales, sin red ni modelo.

Comandos y resultado esperado:

- `npx vitest run tests/review-aprobacion-regla.test.ts` → 22 pasan (C1 a C5, C7, C8, C10).
- `npx vitest run tests/review-aprobacion-lectura.test.ts` → 15 pasan (C6, C9, C11, C12).
- `npx vitest run tests/elegibilidad-aprobacion.test.ts tests/autorizacion-aprobacion.test.ts tests/next-step.test.ts` → verde (C13, 155 pruebas).
- `npx vitest run tests/politica-por-defecto-versiones.test.ts` → verde sin el parche (la versión nueva no está en la rama).
- Paso 6, de una persona (PO, 2026-11-29, AskUserQuestion: «Parche para el final (Recomendado)»): la versión nueva `POLITICA_POR_DEFECTO_20261129` y C7 ajustada a tres versiones (el plan aprobado añade a propósito una tercera versión, que es lo que C7 contaba) van en `tickets/2026/FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129/politica-por-defecto-20261129.patch`. El PO, en la raíz del repositorio y con `main` integrado:
  1. Revisar el parche y, si quiere, fijar `validFrom`/`createdAt` (hoy `2026-11-30T00:00:00.000Z`; cambiarlos cambia el hash).
  2. `git apply tickets/2026/FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129/politica-por-defecto-20261129.patch`
  3. `npx vitest run tests/politica-por-defecto-versiones.test.ts` → 12 en verde (C7 con tres versiones y C14). Con el parche, las cinco suites del ticket dieron 138 en verde en el worktree.
  4. `valmen approval-authorize list` → la versión del 2026-11-30 con hash distinto de las dos anteriores.
  5. `git add packages/engine/src/approval-authorization.ts tests/politica-por-defecto-versiones.test.ts && git commit -m "registro(FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129): versión nueva de POLITICA-POR-DEFECTO por frase del PO del 2026-11-29"`
- `npx tsc --build tsconfig.build.json` → sin errores. (`tsc --noEmit -p tsconfig.json` ya traía errores ajenos en `tests/barra-movil-mas`, `mapa-corrida-v2` y `mapa-flujo-corrida`.)
- `valmen secrets` → sin hallazgos.

Validación manual de la persona, versión nueva de POLITICA-POR-DEFECTO (paso 6, no commiteada):

1. Revisar el diff: `git diff packages/engine/src/approval-authorization.ts tests/politica-por-defecto-versiones.test.ts`.
2. Decidir qué pasa con C7 (ajustarla a tres versiones) y fijar `validFrom` y `createdAt` al activar.
3. Confirmar el hash nuevo y que las dos anteriores no cambian: `valmen approval-authorize list`.
4. Commitear: `git add packages/engine/src/approval-authorization.ts tests/politica-por-defecto-versiones.test.ts && git commit -m "registro(FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129): versión nueva de POLITICA-POR-DEFECTO por frase del PO del 2026-11-29"`.
5. Rollback: `valmen approval-authorize revoke --id POLITICA-POR-DEFECTO --actor <persona> --reason "<motivo>"` o revertir ese commit.

- Resultado del PO: falló — «Corregir todo ahora (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-30)

- Resultado del PO: pasaron — «Ya lo apliqué» (Juan David Andrade, Mission Control, 2026-11-30)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:4197c74aadebf829ab5bd55db6366392bb6c7d5bf7bc936adcc2d23a15a9ceee",
    "environment": "revisión final Opus sobre main",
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
    "result": "failed",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "Hallazgos de la revisión final de la feature: puntos abiertos del ticket"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:53508474cb21ee03d429cc99dc1629a49bb58101c0afecd1eb52fdc1f2bb923f",
    "environment": "checkout principal, main",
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
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ya lo apliqué",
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
    "description": "C14: el PO aplicó el parche («Ya lo apliqué»); VERSIONES_DE_POLITICA_POR_DEFECTO tiene 2026-10-13 sha256:c1bb46dd…, 2026-11-01 sha256:4d0ec2c1… (sin cambio) y 2026-11-30 sha256:e02bad87…; tests/politica-por-defecto-versiones.test.ts 12/12 y 26 suites de aprobación 474/474 en verde",
    "reference": "commit:e14ccb44b3a120082afbffb98e250befcdb9a5b3",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "Las 19 suites de la feature: 467 de 467 en verde; suite completa 6617 en verde en 32e3d2c1",
    "reference": "worktree:sha256:53508474cb21ee03d429cc99dc1629a49bb58101c0afecd1eb52fdc1f2bb923f",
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
    "po_confirmation": "Ya lo apliqué"
  },
  {
    "id": "RETEST-002",
    "date": "2026-11-30",
    "point_id": "POINT-002",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Ya lo apliqué"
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
    "technical_summary": "Regla pura decidirAprobacionDeReview (gate) y su lectura del registro (engine): aprueba el agente, frena por falta de información o es de una persona; versión nueva de POLITICA-POR-DEFECTO del 2026-11-30",
    "functional_summary": "Un REVIEW por detalles menores lo aprueba el agente bajo la política del PO; lo que falta información o es de una persona sigue deteniéndose",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:12.921Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T04:01:50.636Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129-plan-1, canal cli, decidida 2026-11-30T04:01:50.633Z): criterio_12=0.78 es la única proposición en banda: C12 fija que un recibo approve o block no deja aprobar al agente y el plan lo cubre con la prueba «sin review»; el PO aprueba el plan por AskUserQuestion: «Apruebo el plan (Recomendado)». Lo decide una persona porque el ticket cambia quién decide un REVIEW."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T04:01:58.677Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:78c299d66cd3cbb8d71f7592160cf03b799611fe90a1b014b413ca6e17ed9c55\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T04:01:59.203Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:78c299d66cd3cbb8d71f7592160cf03b799611fe90a1b014b413ca6e17ed9c55."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T04:01:59.203Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T04:02:15.644Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T04:11:15.662Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T04:11:21.061Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":688,\"borradas\":0,\"total\":688,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/index.ts\",\"packages/engine/src/review-approval.ts\",\"packages/gate/src/index.ts\",\"packages/gate/src/review-approval.ts\",\"tests/review-aprobacion-lectura.test.ts\",\"tests/review-aprobacion-regla.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-30T04:16:50.166Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-30T04:17:24.669Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:40.184Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:50.211Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:50.561Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:50.825Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:54.785Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:55.362Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado failed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:55.943Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T05:18:24.105Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T05:20:02.483Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T05:20:35.827Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":35,\"borradas\":4,\"total\":39,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/review-approval.ts\",\"tests/review-aprobacion-lectura.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T05:28:54.134Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-30",
    "at": "2026-11-30T05:44:59.875Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Puedes probar ratificar y cerrar tu\",\"source\":\"cli\",\"ratifica\":[\"D-001\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-30",
    "at": "2026-11-30T06:06:49.135Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-30",
    "at": "2026-11-30T06:06:53.501Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-30",
    "at": "2026-11-30T06:06:54.989Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-30",
    "at": "2026-11-30T06:06:57.669Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:00.725Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:02.060Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:02.762Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:03.521Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:04.260Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:05.032Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:05.705Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:06.431Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:07.021Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:07.625Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:08.217Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:08.783Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:15.260Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:15.593Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:15.882Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-30",
    "at": "2026-11-30T06:07:16.157Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
