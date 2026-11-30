---
schema_version: 2
id: FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129
title: Ratificación en lote por feature con motivo en valmen ratify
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

# FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129

## Solicitud original

Parte del sprint: Las corridas aprueban REVIEW sin pedir nada al PO y lo dejan en el ticket, el PO ratifica en lote por feature y recibe el informe de cierre escrito y citado.
- R-AREG-002: `valmen ratify` DEBE poder ratificar en lote por feature y mostrar el motivo
Depende de: FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen ratify` DEBE poder ratificar en lote por feature y mostrar el motivo
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

Ninguno.

## Descripción funcional

- Alcance: `valmen ratify` (CLI) y el motor de ratificación (`packages/engine/src/agent-decisions.ts`). Se añade `--feature <slug>` y el motivo de cada aprobación en la lista. Fuera de alcance: el informe de cierre (a3) y quién escribe la sección `### Aprobaciones del agente` (FEATURE-ENGINE-REGISTRO-APROBACION-AGENTE-20261129, ya integrado).
- Usuario o rol afectado: el PO, que ratifica antes de `closed` y hoy tiene que correr `ratify --id` ticket por ticket sin ver por qué se aprobó cada REVIEW.
- Comportamiento actual: `ratify` exige `--id`; sin `--actor` lista `resumen` de cada pendiente (solo «el revisor aprobó el plan (recibo X)», sin proposiciones, puntaje ni motivo); con `--actor` y `--quote` anexa un evento `agent-decisions-ratified` al ticket. Solo cuentan como pendientes las decisiones `agent-decision`, las aprobaciones con `authorizationId` de la política por defecto y el cierre de QA por corrida; una aprobación de REVIEW por delegación (`gate-approved` con canal `delegation`, o `plan-approved` con fuente `delegacion`) no aparece.
- Comportamiento esperado: (1) `ratify --feature <slug>` lista, agrupado por ticket de la feature, todo lo pendiente del agente; cada aprobación con sus proposiciones en duda, puntaje y motivo. (2) `ratify --feature <slug> --actor A --quote Q` ratifica en un paso lo pendiente de todos los tickets de la feature. (3) La aprobación de REVIEW por delegación entra como pendiente. (4) `ratify --id` se comporta como antes.

- Decisiones del agente en el análisis (supuestos pendientes: ninguno) (a registrar con `valmen agent-decision` al planificar): D-A, un ticket de la feature sin nada pendiente se omite en la ratificación en lote y no la falla (el lote ratifica «todo lo pendiente», y `ratificarDecisiones` falla hoy con «nada por ratificar» solo para `--id`); D-B, la ratificación en lote escribe un evento `agent-decisions-ratified` por ticket con la misma frase (el cierre y `decisionesPorRatificar` leen ese evento por ticket); D-C, `--feature` y `--id` juntos se rechazan por ambiguos.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto. (1) `ratifyCommand` (`packages/cli/src/commands.ts:4164-4204`) exige `--id` (`:4172`) y no conoce `--feature`; la tabla de banderas `ratify` (`packages/cli/src/command-table.ts:414`) solo admite `--id`, `--actor`, `--quote`. (2) La lista muestra `PorRatificar.resumen` (`packages/engine/src/agent-decisions.ts:47-51`, armado en `:119-170`); para una aprobación del revisor o de la política solo dice quién y el recibo, aunque el motivo y las proposiciones ya están escritos en `### Aprobaciones del agente` al final de `## Evidencia` (`packages/engine/src/approval-register.ts:28-31,75-85,164-175`, entrada por recibo con `motivo`, `en duda` y `autorización`). (3) `esDeLaPolitica` (`agent-decisions.ts:113-116`) exige `authorizationId === POLITICA_POR_DEFECTO_ID`, así que la aprobación de REVIEW por delegación queda fuera: `ceremony.ts:146-151,179-190` la registra con `deps.decide` (`recordHumanDecision`, `packages/server/src/gates.ts:648-760`) que escribe un evento `gate-approved` cuyo texto lleva «canal delegation» y la frase (`describirDecisionHumana`, `packages/engine/src/receipts.ts`), y `aprobarPlanConFrase` registra `plan-approved` con fuente `delegacion` (`packages/engine/src/plan-approval.ts:158-185`) sin `authorizationId`. (4) La feature no tiene lectura de «sus tickets» fuera de `readDecomposition(paths, slug).tickets` (`packages/engine/src/materialize.ts:223`), que ya usan `delegation.ts:121,330` y `journey-tramos.ts:343`.
- Hipótesis pendientes: (a) si la delegación puede además dejar entrada en `### Aprobaciones del agente` (la hacen otros tickets de S2: FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129); este ticket no depende de ello: el motivo sale de la entrada si existe y, si no, del texto del evento (`quote` o frase del `gate-approved`). (b) Un ticket del grafo aún no materializado no existe en el registro: se informa como «sin ticket» y se omite.
- Consumidores afectados: `ratifyCommand` y `ratify` en `main.ts:2265` y el texto de ayuda `main.ts:347-349`; `decisionesPorRatificar` lo usan también `transition.ts:712` (rechazo de `closed`), `journey-report.ts`, `journey-relevo.ts`, `server/src/{inicio,turno,resumen-corrida,server}.ts` y `mensajeDeRatificacionPendiente`; agregar el campo opcional `motivo` a `PorRatificar` y los pendientes por delegación les llega a todos. Pruebas existentes: `tests/decisiones-del-agente.test.ts`, `tests/jornada-reporte.test.ts`, `tests/qa-corrida-cierre.test.ts`, `tests/plan-amend.test.ts`.
- Archivos y flujo investigados: `packages/cli/src/commands.ts`, `command-table.ts`, `main.ts`, `ceremony.ts`; `packages/engine/src/agent-decisions.ts`, `approval-register.ts`, `approval-eligibility.ts:440-500`, `reviewer.ts:640-720`, `plan-approval.ts`, `features.ts`, `materialize.ts`; `packages/server/src/gates.ts`; spec `.valmen/features/aprobacion-autonoma-informada/spec/a2-registro/spec.md` (R-AREG-002). Memoria: `buscar_memoria` no trae un caso previo de ratificación por feature.
- Riesgos y compatibilidad: (1) incluir la delegación como pendiente cambia lo que bloquea `closed` en tickets abiertos con `gate-approved` por delegación posterior a su última ratificación: es lo que pide la spec, y los tickets ya cerrados no se reevalúan. (2) `ratify --id` no debe cambiar: la prueba de regresión fija salida y evento. (3) Ratificar en lote es una escritura en varios tickets: se precalcula todo y se valida la sesión atendida y el actor/frase antes de escribir el primero; un fallo a medias deja tickets ya ratificados y los demás pendientes, y repetir el comando es idempotente (los ratificados no tienen pendientes). (4) El motivo se lee como texto del ticket, no como dato: un formato de entrada distinto cae en el texto del evento, sin romper.
- Impactos de sync, migración, Docker o despliegue: ninguno (CLI y motor locales; sin migración, sin contenedores, sin sincronización).

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (toca código del motor y del CLI y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente: D-001 un ticket sin pendientes se omite en el lote; D-002 un evento `agent-decisions-ratified` por ticket con la misma frase; D-003 `--feature` junto a `--id` se rechaza.
- Modo: harness completo (funcionalidad nueva sobre motor y CLI, parte de la feature aprobacion-autonoma-informada).
- Alcance: R-AREG-002. Fuera de alcance: escribir `### Aprobaciones del agente` desde la delegación y `resume` (FEATURE-CLI-AUTOAPROBAR-REVIEW-CORRIDA-20261129) y el informe de cierre (FEATURE-ENGINE-INFORME-CIERRE-FEATURE-20261129).
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/ratify-feature-lote.test.ts` con un caso por criterio C1–C12 (proyecto de prueba con `tickets.yaml` de una feature de tres tickets, un plan aprobado tras REVIEW con su entrada en `### Aprobaciones del agente`, una `agent-decision`, un `gate-approved` por delegación y uno de una persona; el estilo de `tests/decisiones-del-agente.test.ts`) y observarlas fallar con `npx vitest run tests/ratify-feature-lote.test.ts`. (C1–C12)
  2. En `packages/engine/src/agent-decisions.ts`: ampliar `PorRatificar` con `motivo?: string` y `proposiciones?: string` opcionales; en `decisionesPorRatificar` leer, para cada aprobación de política o revisor, la entrada de `### Aprobaciones del agente` cuyo `recibo` coincide (helper `entradaDeAprobacion(documento, recibo)` que lee `motivo` y `en duda` del texto del ticket, con respaldo en el `quote` del evento) y añadirlos al `resumen`; incluir como pendientes los `gate-approved` cuyo texto dice «canal delegation» y los `plan-approved` con fuente `delegacion`; los de canal `cli` o `mission-control` (una persona) siguen sin entrar. (C2, C3, C5, C12)
  3. En el mismo archivo, nueva `pendientesDeFeature(paths, slug)` (lee los ids con `readDecomposition(paths, slug).tickets`, ubica cada ticket con `findTicket`, omite los que no existen y devuelve `{ticketId, pendientes}[]`) y `ratificarFeature(request)`: valida sesión atendida, actor y frase **antes** de escribir, y por cada ticket con pendientes llama a `ratificarDecisiones`; los que no tienen nada se omiten. Exportarlas desde `packages/engine/src/index.ts`. (C1, C4, C6, C7, C8)
  4. En `ratifyCommand` (`packages/cli/src/commands.ts:4164`): aceptar `--feature <slug>`; sin `--actor`/`--quote` imprimir la lista agrupada por ticket (`<ID>: N por ratificar` y una línea por pendiente, con proposición, puntaje, motivo o criterio); con ambos, `ratificarFeature` e imprimir los tickets ratificados; `--feature` con `--id` sale con código de esquema; feature inexistente sale con código de esquema; sin `--feature` el camino actual no cambia. Añadir `--feature` a `ratify` en `packages/cli/src/command-table.ts:414` y a la ayuda de `packages/cli/src/main.ts:347`. (C1, C4, C6, C9, C10, C11)
  5. Verde: `npx vitest run tests/ratify-feature-lote.test.ts tests/decisiones-del-agente.test.ts tests/qa-corrida-cierre.test.ts tests/plan-amend.test.ts tests/jornada-reporte.test.ts` y `npx tsc -b` sin errores; refactorizar con las pruebas en verde. Una prueba existente en rojo no se edita: se detiene y se reporta. (C1–C12)
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en `false`).
- Tamaño previsto: unas 340 líneas (110 de producción, 230 de pruebas), 12 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; la ratificación escribe eventos append-only en los tickets de la feature y no se borran: una ratificación hecha por error se corrige reabriendo con `changes_requested`, y el código no deja datos que limpiar.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 R-AREG-002: `valmen ratify --feature <slug>` agrupa lo pendiente por ticket de la feature
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C2 R-AREG-002: la lista muestra, de un plan aprobado tras REVIEW, la proposición en duda con su puntaje
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C3 R-AREG-002: la lista muestra el motivo de esa aprobación
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C4 R-AREG-002: la lista muestra el criterio de una `agent-decision`
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C5 R-AREG-002: un REVIEW aprobado por delegación aparece como pendiente de ratificar
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C6 R-AREG-002: `valmen ratify --feature <slug> --actor PO --quote "<frase>"` deja un evento de ratificación en cada ticket con pendientes
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C7 R-AREG-002: tras la ratificación en lote, `valmen ratify --id <ID>` de cada ticket no lista nada pendiente
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C8 R-AREG-002: sin `--actor` ni `--quote`, `ratify --feature` no escribe en ningún ticket
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C9 R-AREG-002: `ratify --feature` con un slug que no existe sale con el código de esquema
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C10 R-AREG-002: `ratify --id <ID>` lista lo pendiente con el mismo texto de antes
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C11 R-AREG-002: `ratify --id <ID> --actor --quote` ratifica con el mismo evento de antes
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

- [x] C12 R-AREG-002: un `gate-approved` de una persona (canal `cli`) no entra como pendiente del agente
  <!-- test: npx vitest run tests/ratify-feature-lote.test.ts -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "delegation close choca con la ratificación y apaga la delegación",
    "status": "closed",
    "severity": "normal",
    "actual": "esDeLaDelegacion (packages/engine/src/agent-decisions.ts:149) vuelve pendiente cada plan-approved de fuente delegacion; transition.ts:712 rechaza closed y delegation.ts:633 escribe un stop que delegationCierre cuenta como fin, vence la QA de la corrida y apaga la aprobación sin reason",
    "expected": "Un closed rechazado por ratificación pendiente no termina la delegación; delegation close lo informa como pendiente de ratificar y la delegación sigue viva",
    "evidence": [
      "EVIDENCE-005"
    ],
    "affected_files": [
      "packages/engine/src/agent-decisions.ts",
      "packages/cli/src/delegation.ts",
      "packages/engine/src/delegation.ts"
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

Hecho con prueba primero (cinco casos en rojo, luego verde):
- `packages/engine/src/agent-decisions.ts`: `PorRatificar` con `motivo` y `proposiciones`; `entradaDeAprobacion` lee la entrada de `### Aprobaciones del agente` por recibo; los `gate-approved` de canal delegation y los `plan-approved` con fuente `delegacion` entran como pendientes (canal `cli` no); `pendientesDeFeature` y `ratificarFeature` (valida sesión, actor y frase antes de escribir; omite tickets sin pendientes, D-001; un evento por ticket, D-002). Un slug sin `tickets.yaml` sale con código de esquema.
- `packages/cli/src/commands.ts`, `command-table.ts`, `main.ts`: `ratify --feature <slug>` (lista agrupada o ratificación en lote); `--feature` con `--id` se rechaza (D-003); sin `--feature` el camino no cambia.
- Prueba: `tests/ratify-feature-lote.test.ts` (C1-C12 en cinco casos).

Corrección de la revisión final (un `closed` rechazado por ratificación pendiente terminaba la delegación):
- Reproducido primero con `tests/delegacion-cierre-ratificacion.test.ts` (en rojo: `delegation close` escribía un `stop` y decía «DETENIDO»; `delegationCierre` pasaba a `terminada`, venciendo la autorización de QA de la corrida).
- `packages/cli/src/delegation.ts`: `esperaPorRatificacion`, junto a `esperaPorDependencia`, detecta el paso `paso a closed` con el ticket en `qa_approved` y pendientes de ratificar; anota un `note`, informa «pendiente de ratificar» con `valmen ratify --id <ID>` y `valmen ratify --feature <slug>` y la delegación sigue viva. La aprobación por delegación sigue siendo pendiente y `closed` sigue bloqueado (`transition.ts` no cambia). Un fallo que no es de ratificación sigue deteniendo la corrida (caso de control).
- Verde: ese archivo, `ratify-feature-lote`, `delegation`, `delegacion-cierre-corrida`, `decisiones-del-agente` y `qa-corrida-cierre` (67 de 67).

## Pruebas

Directorio: raíz del worktree/repositorio. Sin requisitos de ambiente.
- `npx vitest run tests/ratify-feature-lote.test.ts` — esperado: 5 pruebas verdes.
- Regresión: `npx vitest run tests/decisiones-del-agente.test.ts tests/qa-corrida-cierre.test.ts tests/plan-amend.test.ts tests/jornada-reporte.test.ts` — esperado: verdes (66 en total con la anterior).
- `npx tsc -b packages/engine packages/cli` sin errores (los errores de `npx tsc -b` completo están en `tests/barra-movil-mas`, `mapa-corrida-v2` y `mapa-flujo-corrida`, ajenos al ticket).
- Manual: `valmen ratify --feature <slug>` lista por ticket; con `--actor` y `--quote` ratifica.

- Resultado del PO: falló — «Corregir todo ahora (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-30)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:09506ad572d13900603a8a86f6518ab18b5f3f5840219b26b3e636e33deb584a",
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
    "build_reference": "worktree:sha256:79cd867706b983bd6e3c48a8b708ea1757239bbd2056e527a156f132fce5e08e",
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
    "po_confirmation": "Puedes probar ratificar y cerrar tu",
    "not_covered": []
  },
  {
    "id": "QA-005",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:79cd867706b983bd6e3c48a8b708ea1757239bbd2056e527a156f132fce5e08e",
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
    "point_id": null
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
    "reference": "worktree:sha256:79cd867706b983bd6e3c48a8b708ea1757239bbd2056e527a156f132fce5e08e",
    "point_id": "POINT-001"
  }
]
```

### Aprobaciones del agente

- 2026-11-29 · compuerta plan · etapa plan · recibo GR-20261129-FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_02 (0,86), criterio_04 (0,83), criterio_07 (0,86), criterio_08 (0,9), criterio_10 (0,86), criterio_11 (0,86), corresponde_a_la_investigacion (0,75), compatibilidad_hacia_atras (0,86)
  - autorización: POLITICA-POR-DEFECTO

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
    "technical_summary": "ratify --feature lista y ratifica en lote por feature con motivo y puntajes; la aprobación por delegación cuenta como pendiente; un closed rechazado por ratificación pendiente no termina la delegación",
    "functional_summary": "El PO ratifica en un paso todo lo que aprobó o decidió el agente en una feature, viendo el porqué de cada aprobación",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: CLI local, sin migración ni despliegue"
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
    "at": "2026-11-29T21:44:14.044Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T04:06:30.619Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T04:07:34.188Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Un ticket de la feature sin nada pendiente falla el lote?\",\"eleccion\":\"Se omite y el lote sigue\",\"alternativas\":[\"Se omite y el lote sigue\",\"Falla todo el lote\"],\"criterio\":\"el lote ratifica todo lo pendiente; fallar por un ticket limpio impediría ratificar los demás\",\"fuente\":\".valmen/features/aprobacion-autonoma-informada/spec/a2-registro/spec.md (R-AREG-002) y packages/engine/src/agent-decisions.ts:204-207\",\"reversion\":\"cambiar la rama de omisión por fail en ratificarFeature\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T04:07:34.748Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Un evento de ratificación por ticket o uno solo para la feature?\",\"eleccion\":\"Uno por ticket con la misma frase\",\"alternativas\":[\"Uno por ticket con la misma frase\",\"Un evento en un archivo de la feature\"],\"criterio\":\"decisionesPorRatificar y el rechazo de closed leen el evento en el propio ticket\",\"fuente\":\"packages/engine/src/agent-decisions.ts:119-125 y packages/engine/src/transition.ts:712\",\"reversion\":\"los eventos son append-only: se reabre con changes_requested\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T04:07:35.230Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué pasa con --feature junto a --id?\",\"eleccion\":\"Se rechaza con código de esquema por ambiguo\",\"alternativas\":[\"Se rechaza con código de esquema por ambiguo\",\"Gana --id\"],\"criterio\":\"opción conservadora: no adivinar el alcance de una escritura\",\"fuente\":\"packages/cli/src/commands.ts:4172\",\"reversion\":\"quitar la validación\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T04:07:37.816Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T04:09:08.745Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:195aeaedb3df772b5b5f5e338e243d70ac8c3a63d091ec6b3442a5ec6be782e9\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-CLI-RATIFY-FEATURE-LOTE-20261129-plan-1\",\"receiptStateHash\":\"sha256:f5dbcd8e655456bc39ecc77c640a3f4e477ba61290d36dc12bdb80a87675c026\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T04:09:14.708Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:195aeaedb3df772b5b5f5e338e243d70ac8c3a63d091ec6b3442a5ec6be782e9."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T04:09:14.708Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T04:09:25.677Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T04:11:58.714Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T04:17:30.274Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":293,\"borradas\":9,\"total\":302,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/agent-decisions.ts\",\"tests/ratify-feature-lote.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-30T04:43:05.652Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T05:05:27.553Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T05:05:42.795Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:40.959Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:51.109Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:51.361Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:51.614Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:56.549Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:57.113Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado failed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T05:17:57.671Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T05:18:24.657Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T05:22:28.266Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T05:22:38.977Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":293,\"borradas\":0,\"total\":293,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/delegation.ts\",\"tests/delegacion-cierre-ratificacion.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-30",
    "at": "2026-11-30T05:28:52.510Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:00.539Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Puedes probar ratificar y cerrar tu\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:14.159Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:14.527Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-30",
    "at": "2026-11-30T05:45:22.861Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-30",
    "at": "2026-11-30T05:46:40.042Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:05.334Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:05.974Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:06.564Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:07.237Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:07.838Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:08.466Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:09.105Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:09.791Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:10.471Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:11.086Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-006 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:11.720Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:16.733Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:17.058Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:19.890Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:20.395Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-30",
    "at": "2026-11-30T05:47:29.344Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
