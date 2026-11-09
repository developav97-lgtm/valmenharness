---
schema_version: 2
id: FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109
title: El ticket corre su E2E solo si lo declara y no se repite sobre el mismo commit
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

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Modo: harness completo, porque toca dos consumidores del motor (el siguiente paso del ticket y el de la jornada), la skill de cierre y la documentación. Decisiones del agente registradas: D-001 «commit vigente» = mismo código que el árbol de trabajo, sin `tickets/`, `.valmen/` ni `.valmen.lock`; D-002 lo piden los dos siguientes pasos, sin guarda nueva en `transition`; D-003 referencia que no es `commit:`, sha que git no resuelve o git que no responde = no vigente, y sin repositorio git cualquier `x-e2e` cuenta; D-004 el paso de la jornada aplica a cualquier ticket entregado que declare la anotación, venga o no de una feature.
- Alcance y exclusiones: un módulo nuevo `packages/engine/src/e2e-ticket.ts`, las ramas de entrega de `packages/engine/src/next-step.ts`, un bloque aditivo en `packages/engine/src/journey-next-step.ts`, la exportación en `packages/engine/src/index.ts`, un archivo de prueba nuevo `tests/e2e-por-ticket-declarado.test.ts`, un párrafo en `docs/03-GATES.md` y una viñeta en la receta de cierre (`skills/corrida-orquestada/referencias/cierre.md` y su copia idéntica en `.valmen/skills/`). Fuera: el paso E2E de la feature (`journey-next-step.ts:164-180`) y `tieneEvidenciaE2E` siguen contando cualquier `x-e2e` (R-E2N-001 es de FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109); `transition` no gana una guarda; `addEvidence`, el reporte, el E2E visual, `packages/core/src/validate.ts` y `packages/server/src/turno.ts` no cambian; la lectura de la anotación (`packages/gate/src/dynamic.ts`) ya está hecha y no se toca.
- Pasos ordenados:
  1. Pruebas primero, en `tests/e2e-por-ticket-declarado.test.ts`: un laboratorio en un directorio temporal con `git init` y commits hechos con `spawnSync("git", …)` (`-c user.email=… -c user.name=…`), un ticket escrito con `writeFixtureTicket` (`tests/helpers/fixtures.ts:236`) cuyos criterios llevan `<!-- verify: e2e-ambiente -->` o no, y la evidencia `x-e2e` inyectada en `## Evidencia` como hace `conEvidencia` en `tests/jornada-siguiente-paso.test.ts:46-69`. Casos de `computeNextStep` con `renderNextStep` (C1–C8) y de `siguientePasoDeJornada` con `crearEntornoOla`, `crearJornada` y `ticketEn` de `tests/helpers/ola.ts` (C9–C11). Se corren y C1–C3, C5–C7 y C9, C11 se ven en rojo; C4, C8 y C10 fijan lo que no debe cambiar y pasan antes y después. (C1–C11)
  2. `packages/engine/src/e2e-ticket.ts`, de solo lectura: `criteriosE2EAmbiente(doc: ParsedTicket)` devuelve los criterios de `## Criterios de aceptación` leídos con `extractCriteriaSpecs` que traen `e2eAmbiente === true`, con su etiqueta `Cn` (la del texto si empieza por `Cn:`, si no su posición); `evidenciaE2EVigente(paths, doc)` recorre las evidencias `kind === KIND_E2E` de la última a la primera y devuelve la primera cuya `reference` es `commit:<sha>` (7 a 40 hex) y cuyo código es el del árbol actual, o `null` con el motivo; `mismoCodigo(paths, sha)` corre git sin shell como `arbol-probado.ts:47-58` —`rev-parse --verify -q <sha>^{commit}`, `diff --quiet <sha> -- . ":(exclude)<ticketsDir>" ":(exclude).valmen" ":(exclude).valmen.lock"` (0 igual, 1 distinto, otro = fallo) y `ls-files -z --others --exclude-standard` filtrado con la misma regla de registro: un no versionado de código es distinto—; sin repositorio (`esRepositorioGit`, `packages/engine/src/integration-commit.ts:46`, y `rev-parse --show-toplevel` fallido) cualquier `x-e2e` cuenta (D-003); `e2ePropioPendiente(paths, doc)` devuelve `{ criterios, motivo }` o `null` si no hay criterios `e2eAmbiente` o hay evidencia vigente; `textoDelPasoE2EPropio(id, pendiente)` arma la frase con los `Cn`, el motivo y `valmen add-evidence --id <ID> --kind x-e2e --description <ruta o pasos> --reference commit:<sha>`. (C1, C2, C5–C8)
  3. `packages/engine/src/next-step.ts`: en `awaiting_user_tests` (`:524-533`) e `in_qa` (`:535-540`), si `e2ePropioPendiente` no es `null` se antepone el paso del E2E y el `alto` no cambia; en `qa_approved` (`:562-574`) el paso del E2E va antes del de `preparar_cierre`, y este dice «con el E2E anexado». Sin criterios `e2eAmbiente` las tres ramas devuelven exactamente lo de hoy. Un fallo de lectura se trata como pendiente con su motivo, nunca como excepción. (C1–C8)
  4. `packages/engine/src/journey-next-step.ts`: `TipoDePasoDeJornada` (`:30-31`) y `ORDEN` (`:53-59`) ganan `"e2e-ticket"` después de `"e2e-visual"`; tras el bucle de features, un bloque recorre `journey.tickets` con estado entregado y distinto de `closed` en `estados` (`:71`), lee el ticket y empuja un paso `{ tipo: "e2e-ticket", feature: <slug o null>, tickets: [id], texto: textoDelPasoE2EPropio(...) }` cuando `e2ePropioPendiente` no es `null`; un ticket ilegible deja un aviso y se omite. Los pasos entran en `[...visuales, ...e2eTicket, ...e2e, ...cierres]` (`:207`), así un E2E propio pendiente impide el paso de reporte como ya lo hace el de la feature. (C9–C11)
  5. `packages/engine/src/index.ts`: exporta `criteriosE2EAmbiente`, `evidenciaE2EVigente` y `e2ePropioPendiente` para las pruebas. (C1–C11)
  6. `docs/03-GATES.md` (`:825-829`, el párrafo de `verify: e2e-ambiente`): describe que el siguiente paso del ticket y el de la jornada piden el E2E solo con esa anotación y que una `x-e2e` sobre un commit con el mismo código no se pide otra vez. (C14)
  7. `skills/corrida-orquestada/referencias/cierre.md` §1 y su copia `.valmen/skills/corrida-orquestada/referencias/cierre.md`, idénticas: una viñeta que dice que el ticket que declara `verify: e2e-ambiente` corre su E2E propio cuando el «Siguiente paso de la jornada» lo nombra, se anexa con `--kind x-e2e --reference <commit:…>` y no se repite sobre un commit con el mismo código; después `valmen sync`. (C15)
  8. Verde y regresión: `npx vitest run tests/e2e-por-ticket-declarado.test.ts tests/next-step.test.ts tests/next-step-wip.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/skill-corrida-e2e-visual.test.ts tests/mcp-resumen-siguiente-paso.test.ts tests/criterio-verify-e2e-ambiente.test.ts` y `npx tsc --build tsconfig.build.json`. Una prueba existente en rojo no se edita: se detiene y se reporta en el ticket. (C12, C13)
- Impactos declarados: ninguno de sincronización, migración ni contenedores: el cambio es una consulta de solo lectura del motor; no hay datos sincronizados, esquema ni imagen.
- Tamaño previsto: unas 560 líneas (220 de producción —130 de `e2e-ticket.ts`, 30 de `next-step.ts`, 35 de `journey-next-step.ts`, 25 de documentación y skill— y 340 de pruebas), 15 criterios, contra `delivery-budget: 900`.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit de la rama `valmen/ticket-e2e-por-ticket-declarado` (o no integrarla). No hay datos ni migraciones: al revertir, ningún siguiente paso pide el E2E por ticket, que es lo de hoy, y las evidencias `x-e2e` ya anexadas quedan como están (append-only, no se reescriben).

## Criterios de aceptación

- [x] C1: En `awaiting_user_tests`, un ticket con un criterio `verify: e2e-ambiente` y sin evidencia `x-e2e` recibe un paso que pide su E2E con `--kind x-e2e` (R-E2N-002)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C1:" -->
- [x] C2: El paso del E2E propio nombra por su etiqueta `Cn` el criterio que declara `verify: e2e-ambiente` (R-E2N-002)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C2:" -->
- [x] C3: En `qa_approved`, el paso del E2E propio pendiente va antes del paso de `preparar_cierre` (R-E2N-002)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C3:" -->
- [x] C4: Un ticket sin criterio `verify: e2e-ambiente` recibe en `awaiting_user_tests`, `in_qa` y `qa_approved` el mismo siguiente paso que antes del cambio (R-E2N-002)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C4:" -->
- [x] C5: Una evidencia `x-e2e` con `commit:<HEAD>` sobre un árbol sin cambios de código hace que el siguiente paso no pida el E2E propio (R-E2N-003)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C5:" -->
- [x] C6: Una evidencia `x-e2e` sobre un commit seguido solo de commits de `tickets/` y `.valmen/` hace que el siguiente paso no pida el E2E propio (R-E2N-003)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C6:" -->
- [x] C7: Una evidencia `x-e2e` sobre un commit cuyo código difiere del árbol actual hace que el siguiente paso pida el E2E propio otra vez (D-001)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C7:" -->
- [x] C8: Una evidencia `x-e2e` cuya referencia no es `commit:<sha>` no cuenta como vigente para el E2E propio (D-003)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C8:" -->
- [x] C9: `siguientePasoDeJornada` devuelve un paso `e2e-ticket` para un ticket entregado de la jornada con un criterio `verify: e2e-ambiente` y sin evidencia vigente (R-E2N-002)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C9:" -->
- [x] C10: `siguientePasoDeJornada` no devuelve un paso `e2e-ticket` para un ticket entregado sin criterio `verify: e2e-ambiente` (R-E2N-002)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C10:" -->
- [x] C11: Con un paso `e2e-ticket` pendiente, el siguiente paso de una jornada con la ola agotada no pide el reporte (R-E2N-002)
      <!-- test: npx vitest run tests/e2e-por-ticket-declarado.test.ts -t "C11:" -->
- [x] C12: Las pruebas existentes del siguiente paso del ticket, de la jornada, del E2E visual y de la receta de cierre pasan sin editarse
      <!-- test: npx vitest run tests/next-step.test.ts tests/next-step-wip.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/skill-corrida-e2e-visual.test.ts tests/mcp-resumen-siguiente-paso.test.ts tests/criterio-verify-e2e-ambiente.test.ts -->
- [x] C13: El monorepo compila con `tsc --build`
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C14: `docs/03-GATES.md` describe cuándo el siguiente paso pide el E2E propio de un ticket
      <!-- verify: manual -->
- [x] C15: La receta `corrida-orquestada/referencias/cierre.md` describe el E2E propio del ticket que declara `verify: e2e-ambiente`
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan: `packages/engine/src/e2e-ticket.ts` (nuevo), ramas de entrega de `next-step.ts`, bloque `e2e-ticket` en `journey-next-step.ts`, exportación en `index.ts`, `tests/e2e-por-ticket-declarado.test.ts`, párrafo en `docs/03-GATES.md` y viñeta en `cierre.md` (catálogo `skills/` y copia `.valmen/skills/`, proyectada con `valmen sync` ejecutado desde el worktree: `npx valmen` resuelve al checkout principal y su catálogo no trae el cambio). Rojo observado sin las ramas de `next-step.ts` y `journey-next-step.ts`: C1, C2, C3, C7, C8, C9 y C11 fallan; C4, C5, C6 y C10 pasan antes y después.

## Pruebas

Directorio: raíz del worktree (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-e2e-por-ticket-declarado`). Ambiente: Node 24, `git` en el PATH; sin red ni servicios.

- `npx vitest run tests/e2e-por-ticket-declarado.test.ts` — esperado: 11 pruebas en verde (C1–C11).
- `npx vitest run tests/next-step.test.ts tests/next-step-wip.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/skill-corrida-e2e-visual.test.ts tests/mcp-resumen-siguiente-paso.test.ts tests/criterio-verify-e2e-ambiente.test.ts` — esperado: todo en verde sin editar pruebas existentes (C12). También en verde: `skill-corrida-orquestada`, `skill-corrida-relevo-retomar`, `skills-publicadas`, `skill-presupuesto`, `formato-prettier`.
- `npx tsc --build tsconfig.build.json` — esperado: sin salida (C13).
- Manual (C14, C15): leer el párrafo de `verify: e2e-ambiente` en `docs/03-GATES.md` y la viñeta nueva de `skills/corrida-orquestada/referencias/cierre.md` §1 (idéntica en `.valmen/skills/`, `valmen sync --check` en 0).

- Resultado del PO: Ratificar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-09",
    "build_reference": "commit:1611c2c186bae076daf2d8d457ded67909599a8f",
    "environment": "checkout principal de ValmenHarness (main) y copia del repositorio para el E2E",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-09",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-09",
    "kind": "x-e2e-sprint",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S2-20261109.md: E2E del sprint S2 en una copia de main con el CLI compilado (un segundo ticket reutiliza el qa-mechanical aprobado con reusedFrom y --force-reason vuelve a correr, la ola pide suite y E2E de sprint y deja S3 en espera por sprint, resume pide el E2E declarado y deja de pedirlo con x-e2e)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-09",
    "kind": "x-e2e",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-09",
    "kind": "automated-test",
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia",
    "reference": "worktree:sha256:c127c69eaca41957b6e7905211988c1e0debf3ad37031e7eedba5017a6c898de",
    "point_id": null,
    "affected_files": [
      "docs/03-GATES.md",
      "packages/engine/src/e2e-ticket.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-next-step.ts",
      "packages/engine/src/next-step.ts",
      "skills/corrida-orquestada/referencias/cierre.md",
      "tests/e2e-por-ticket-declarado.test.ts"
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
    "date": "2026-11-09",
    "technical_summary": "packages/engine/src/e2e-ticket.ts: el paso del ticket y el de la jornada (e2e-ticket) piden el E2E solo si un criterio declara verify: e2e-ambiente y no lo repiten con una x-e2e vigente sobre el mismo código",
    "functional_summary": "El E2E por ticket corre solo si el ticket lo declara y no se repite sobre el mismo commit",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: sin la anotación no hay pedido de E2E por ticket"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-sonnet-5-5",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a52e5754dcdd926d1",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a52e5754dcdd926d1, leído de su transcripción. claude-opus-5-5: entrada 96, escritura de caché 126679, lectura de caché 5322488, salida 29722. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 126775,
    "output_tokens": 29722,
    "total_tokens": 5478985,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a52e5754dcdd926d1",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a5357ed4ba291e7a4",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a5357ed4ba291e7a4, leído de su transcripción. claude-sonnet-5-5: entrada 88, escritura de caché 121372, lectura de caché 5270475, salida 30044. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 121460,
    "output_tokens": 30044,
    "total_tokens": 5421979,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a5357ed4ba291e7a4",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:09.107Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué cuenta como «commit integrado vigente» para no repetir un E2E (R-E2N-003)?\",\"eleccion\":\"La evidencia x-e2e con reference commit:<sha> es vigente si el código de ese commit es igual al del árbol de trabajo, sin tickets/, .valmen/ ni .valmen.lock (git diff --quiet <sha> más los no versionados no ignorados)\",\"alternativas\":[\"sha exacto igual a HEAD\",\"cualquier evidencia x-e2e cuenta, como el paso de la feature\",\"hash del árbol probado guardado en la evidencia\"],\"criterio\":\"Tras integrar siempre llegan commits solo de registro (c60b157e regenera tickets/index.md): el sha exacto pediría el E2E otra vez sin cambios de código, contra el escenario de R-E2N-003; cualquier evidencia nunca lo repetiría tras un cambio de código; la evidencia no guarda hash de árbol y add-evidence no cambia\",\"fuente\":\".valmen/features/pruebas-por-nivel/spec/p3-e2e/spec.md:31-38; packages/engine/src/arbol-probado.ts:82-88\",\"reversion\":\"Revertir el commit del ticket: el paso vuelve a no pedir E2E por ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:09.533Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué siguiente paso pide el E2E del ticket declarado?\",\"eleccion\":\"Los dos: el del ticket (computeNextStep en awaiting_user_tests, in_qa y qa_approved, antes de preparar_cierre) y el de la jornada (un paso nuevo e2e-ticket por ticket entregado y no cerrado)\",\"alternativas\":[\"solo el de la jornada\",\"solo el del ticket\",\"además exigirlo en la transición a closed\"],\"criterio\":\"El escenario dice «el siguiente paso pide su E2E antes del cierre»: resume lo lee el agente del ticket y journey next --wave el orquestador (cierre.md §1); exigirlo en transition sería una guarda nueva que la spec no pide, y se deja fuera por conservador\",\"fuente\":\"packages/engine/src/next-step.ts:524-574; packages/engine/src/journey-next-step.ts:164-180; .valmen/skills/corrida-orquestada/referencias/cierre.md:3\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:09.922Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué pasa con una evidencia x-e2e cuya referencia no es un commit, con un sha que git no resuelve o con git sin responder?\",\"eleccion\":\"No es vigente: el paso vuelve a pedir el E2E, y en la jornada deja un aviso; en un proyecto sin repositorio git cualquier evidencia x-e2e cuenta como vigente\",\"alternativas\":[\"contarla como vigente\",\"fallar el siguiente paso\"],\"criterio\":\"Lo conservador para un E2E de ambiente real es pedirlo cuando no se puede comprobar sobre qué código corrió; sin git no hay commit que comparar y repetirlo siempre violaría R-E2N-003; el siguiente paso es de solo lectura y no debe tumbar resume\",\"fuente\":\"packages/engine/src/arbol-probado.ts:133-150; packages/engine/src/journey-next-step.ts:252-269\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T05:27:10.331Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿El paso e2e-ticket de la jornada aplica solo a tickets que vienen de una feature?\",\"eleccion\":\"A cualquier ticket entregado y no cerrado de la jornada que declare un criterio verify: e2e-ambiente\",\"alternativas\":[\"solo tickets de una feature, como el paso e2e (D-002 de la jornada)\"],\"criterio\":\"La anotación la pone el ticket que necesita el ambiente real (design.md D3), sea o no de una feature; el filtro por feature es del E2E de la feature\",\"fuente\":\".valmen/features/pruebas-por-nivel/design.md:22-25; packages/engine/src/journey-next-step.ts:72-80\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T05:28:11.469Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T05:29:40.551Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:d9cfa629b1167cae80e966fa9531c795b153e77f41d701514bef7528526e029e\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109-plan-1\",\"receiptStateHash\":\"sha256:2fabf255494576a11c0fb3080fcac993b390779c5504652a7227d51134d6f1cf\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T05:29:41.019Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:d9cfa629b1167cae80e966fa9531c795b153e77f41d701514bef7528526e029e."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T05:29:41.019Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T05:29:52.494Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T05:34:41.458Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T05:34:42.223Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T05:35:43.213Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":444,\"borradas\":8,\"total\":452,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"docs/03-GATES.md\",\"packages/engine/src/e2e-ticket.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-next-step.ts\",\"packages/engine/src/next-step.ts\",\"skills/corrida-orquestada/referencias/cierre.md\",\"tests/e2e-por-ticket-declarado.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T05:59:41.014Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:02:34.635Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:38.994Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:01.462Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:03.039Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:25.922Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:09.344Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:09.657Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:09.970Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:10.165Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:10.358Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:10.553Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:10.762Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
