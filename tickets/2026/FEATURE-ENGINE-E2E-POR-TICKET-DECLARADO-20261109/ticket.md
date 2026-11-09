---
schema_version: 2
id: FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109
title: El ticket corre su E2E solo si lo declara y no se repite sobre el mismo commit
type: FEATURE
module: ENGINE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109

## Solicitud original

Parte del sprint: El gate reutiliza una corrida aprobada sobre el mismo árbol, la jornada pide la suite y el E2E al cerrar cada sprint y al final de la feature, y el E2E por ticket corre solo si se declara.
- R-E2N-002: Un ticket DEBE correr su propio E2E solo si lo declara
- R-E2N-003: Un E2E anexado NO DEBE repetirse sobre el mismo commit
Depende de: FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Un ticket DEBE correr su propio E2E solo si lo declara Un E2E anexado NO DEBE repetirse sobre el mismo commit
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-E2N-002: lo cubre FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109 (Un criterio puede declarar verify e2e-ambiente y los tickets viejos se siguen leyendo)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el siguiente paso —el del ticket (`computeNextStep`, que imprime `valmen resume`/`reanudar_ticket`) y el de la jornada (`siguientePasoDeJornada`, que imprime `valmen journey next --wave`)— pide el E2E propio de un ticket entregado solo cuando alguno de sus criterios declara `<!-- verify: e2e-ambiente -->` (R-E2N-002), y deja de pedirlo cuando el ticket ya tiene una evidencia `x-e2e` cuya referencia `commit:<sha>` tiene el mismo código que el árbol vigente (R-E2N-003). La lectura de la anotación (`e2eAmbiente: true`) ya la entregó FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109; aquí solo se consume. El E2E de la feature y el del sprint (R-E2N-001) no se tocan: son de FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109.
- Usuario o rol afectado: el agente que retoma un ticket con `resume`, el orquestador de una corrida que sigue el «Siguiente paso de la jornada» y el PO, que recibe el ticket con su E2E de ambiente real antes del cierre.
- Comportamiento actual: ningún siguiente paso pide el E2E de un ticket individual. El del ticket pasa de `awaiting_user_tests` a `qa_approved` y al cierre sin mencionar E2E (`packages/engine/src/next-step.ts:524-574`). El de la jornada solo pide el E2E de la feature completa, cuando todos sus tickets de la jornada están entregados, y lo da por hecho con cualquier evidencia `x-e2e`, sin mirar sobre qué commit se corrió (`packages/engine/src/journey-next-step.ts:164-180`, `:252-269`). Un criterio `verify: e2e-ambiente` hoy solo cuenta como manual para `qa-mechanical`.
- Comportamiento esperado: un ticket entregado (`awaiting_user_tests`, `in_qa` o `qa_approved`) con al menos un criterio `e2eAmbiente` y sin evidencia `x-e2e` vigente recibe un paso que nombra esos criterios y el comando `valmen add-evidence --id <ID> --kind x-e2e --description <ruta o pasos> --reference commit:<sha>`; en `qa_approved` ese paso va antes de `preparar_cierre`. Un ticket sin la anotación (el BUGFIX de backend del escenario) no recibe paso de E2E propio. Una evidencia `x-e2e` del 5-nov cuyo commit tiene el mismo código que el árbol actual hace que el paso del 8-nov no la pida de nuevo; si el código cambió desde ese commit, se vuelve a pedir.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no existe consumidor de la marca. `packages/gate/src/dynamic.ts:86` define `e2eAmbiente?: true` y `:173`/`:221` la emiten solo cuando se declara, pero `grep -rn e2eAmbiente packages` no devuelve ningún uso fuera de `packages/gate/src/dynamic.ts`. `computeNextStep` (`packages/engine/src/next-step.ts:162`) solo lee los criterios para contar los que no declaran verificación (`:150-155`), y sus ramas `awaiting_user_tests` (`:524-533`), `in_qa` (`:535-540`) y `qa_approved` (`:562-574`) son textos fijos. En la jornada, `TipoDePasoDeJornada` (`packages/engine/src/journey-next-step.ts:30-31`) no tiene un tipo para el E2E de un ticket, y `tieneEvidenciaE2E` (`:252-269`) compara solo `kind === "x-e2e"` (`KIND_E2E`, `packages/engine/src/journey-report.ts:40`), sin leer `reference`: no hay noción de «commit vigente» para una evidencia.
- Hipótesis pendientes: ninguna sobre el flujo. Qué cuenta como «commit integrado vigente» no lo define la spec (`.valmen/features/pruebas-por-nivel/spec/p3-e2e/spec.md:31-38`); se decide en el plan (comparar el código del commit de la evidencia con el árbol de trabajo, sin `tickets/` ni `.valmen/`, porque tras integrar siempre llegan commits solo de registro —`c60b157e` regenera `tickets/index.md`— y comparar el sha exacto pediría el E2E otra vez sin cambios de código, contra el escenario de R-E2N-003).
- Consumidores afectados: `valmen resume` y `reanudar_ticket` (renderizan `computeNextStep` con `renderNextStep`, `packages/engine/src/next-step.ts:598`); el brief de delegación que copia ese siguiente paso; `valmen journey next --wave` (`packages/cli/src/commands.ts:4433-4434`, `renderSiguientePasoDeJornada`, `packages/engine/src/journey-next-step.ts:272`); la skill `corrida-orquestada` (`.valmen/skills/corrida-orquestada/referencias/cierre.md` §1-§2), que dice cómo se anexa el E2E. El paso E2E de la feature (`journey-next-step.ts:164-180`), el reporte (`journey-report.ts:162-171`) y el E2E visual (`e2e-visual.ts`) no cambian.
- Archivos y flujo investigados: `packages/engine/src/next-step.ts:1-619` (ramas por estado, `motivoDeArbolNoVigente` como precedente de git de solo lectura en el siguiente paso, `:501`), `packages/engine/src/journey-next-step.ts:1-281`, `packages/engine/src/arbol-probado.ts:47-88` (`git` sin shell, `esDelRegistro` excluye `tickets/`, `.valmen/` y `.valmen.lock`) y `:133-203`, `packages/engine/src/integration-commit.ts:296-401` (el commit por ticket de la jornada), `packages/engine/src/append.ts:222-290` (`addEvidence`: `reference` es texto libre), `packages/engine/src/journey-report.ts:36-60` y `:162-171`, `packages/gate/src/dynamic.ts:73-223`, `docs/03-GATES.md:825-829`, `.valmen/features/pruebas-por-nivel/design.md` (D3), `.valmen/features/pruebas-por-nivel/tickets.yaml` (S2, 480 líneas y 11 criterios estimados). Las evidencias `x-e2e` del registro usan `commit:<sha de 40>` y una trae `reference: null`. Pruebas que fijan el comportamiento actual: `tests/next-step.test.ts:509-548` (los altos y `qa_approved` sin alto) y `tests/jornada-siguiente-paso.test.ts:128-204` (paso E2E de la feature, evidencia de otro tipo, ticket sin feature). `buscar_memoria` con «E2E por ticket siguiente paso evidencia x-e2e commit repetido e2e-ambiente» no devolvió antecedentes de este síntoma (AP-006 a AP-014 son de compuertas).
- Riesgos y compatibilidad: (1) llamar a git desde el siguiente paso en cada `resume`; se acota a tickets entregados con al menos un criterio `e2eAmbiente` y a evidencias `x-e2e` con `commit:`, con la misma lectura sin shell de `arbol-probado.ts`, y un fallo de git se trata como «no vigente» con aviso, no como error. (2) Conflicto de integración con FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109, que también tocará `journey-next-step.ts` en S2; se mitiga poniendo la lógica en un módulo nuevo y dejando en `journey-next-step.ts` un bloque corto y aditivo. (3) Hoy ningún ticket del registro declara `verify: e2e-ambiente` (lo midió FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109), así que ningún siguiente paso existente cambia: el comportamiento nuevo solo aparece con la anotación. (4) El paso E2E de la feature sigue contando cualquier `x-e2e`; cambiarlo es de R-E2N-001.
- Impactos de sync, migración, Docker o despliegue: ninguno; es una consulta de solo lectura del motor (lee el ticket y git), sin datos, sin esquema y sin contenedores.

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

- [ ] R-E2N-002: Un ticket DEBE correr su propio E2E solo si lo declara (solo la parte de «El ticket corre su E2E solo si lo declara y no se repite sobre el mismo commit»; el resto lo cubre FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109)
- [ ] R-E2N-003: Un E2E anexado NO DEBE repetirse sobre el mismo commit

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
    "date": "2026-11-09",
    "at": "2026-11-09T05:06:45.498Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:25:23.186Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
