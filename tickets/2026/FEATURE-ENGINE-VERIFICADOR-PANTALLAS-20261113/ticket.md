---
schema_version: 2
id: FEATURE-ENGINE-VERIFICADOR-PANTALLAS-20261113
title: Verificador de pantallas antes de entregar un ticket de pantalla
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
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-VERIFICADOR-PANTALLAS-20261113

## Solicitud original

Parte del sprint: Los tickets de pantalla pasan por un subagente verificador antes de entregarse.
- R-CTX-005: Un ticket de pantalla DEBE verificarse con un subagente verificador antes de entregarse
Depende de: FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Un ticket de pantalla DEBE verificarse con un subagente verificador antes de entregarse
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: R-CTX-005 (`.valmen/features/corrida-liviana/spec/p4-contexto/spec.md:49-66`). Un ticket de pantalla —el que toca `e2e-visual-paths`— no pasa de `in_progress` a `awaiting_user_tests` sin la verificación de un subagente del rol `agent-verification` con capturas en tema claro, tema oscuro y 390 px; un defecto que encuentre vuelve al subagente de implementación y exige capturas nuevas. Un ticket que no toca `e2e-visual-paths` sigue como hoy.
- Usuario o rol afectado: el orquestador de la corrida (skill `corrida-orquestada`), el subagente de implementación de un ticket de pantalla, la corrida autónoma y `valmen delegation close`; el PO recibe pantallas ya revisadas en claro, oscuro y 390 px.
- Comportamiento actual: la revisión visual existe, pero a nivel de jornada y **después** de entregar: el paso `e2e-visual` de `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts:169-202`) mira los tickets ya entregados (`ola.entregados`, `:93`) y la entrada a `awaiting_user_tests` (`packages/engine/src/transition.ts:584-593`) no mira la evidencia visual. Un ticket de pantalla llega al PO sin que nadie lo haya mirado en oscuro ni a 390 px.
- Comportamiento esperado: con `e2e-visual-paths` declarado y un ticket cuyas rutas de interfaz no estén vacías, (1) `computeNextStep` en `in_progress` pide la verificación de pantalla por un subagente `agent-verification` contra `### Referencias de diseño` antes de entregar; (2) `transition` a `awaiting_user_tests` rechaza el ticket sin una evidencia `x-e2e-visual` vigente —que cite claro, oscuro y 390 y sea posterior al último punto registrado—; (3) la corrida autónoma y `delegation close` se detienen con el motivo en vez de fallar; (4) la skill `corrida-orquestada` dice quién lanza al verificador y qué pasa con un defecto.

## Diagnóstico

- Memoria consultada: `buscar_memoria` («subagente verificador de pantallas antes de entregar, E2E visual en el navegador») devolvió FEATURE-ENGINE-E2E-VISUAL-POR-TICKET-DE-PANTALLA-20261101 (crea el paso de jornada `e2e-visual` y `e2e-visual.ts`), DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101 (sección «La verificación en el navegador») y FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109 (pasos de sprint). Ninguno pone la verificación antes de `awaiting_user_tests`: esto se construye sobre ellos, no los repite.
- Causa comprobada (con `ruta:línea`):
  - Lo que **ya existe** y se reutiliza: `patronesDeE2EVisual` lee `e2e-visual-paths` (`packages/engine/src/e2e-visual.ts:22-24`); `rutasDeInterfaz` decide qué rutas del ticket son de pantalla, del `delivery-size` o, si no lo hay, de las citas del `## Plan` (`e2e-visual.ts:50-65`) —en `in_progress` aún no hay `delivery-size`, así que vale el Plan—; `evidenciaVisual` devuelve la última `x-e2e-visual` y las capturas que le faltan (`e2e-visual.ts:75-87`). El rol `agent-verification` ya está declarado en el routing (`packages/adapter/src/routing.ts:178-182`) y el brief ya imprime su modelo en «Modelos por fase», fila `verification`.
  - Lo que **falta**: (a) `computeNextStep`, caso `in_progress` (`packages/engine/src/next-step.ts:459-528`), va de la verificación mecánica a la revisión del diff y a «entrega» sin mirar si el ticket es de pantalla; (b) `transition` a `awaiting_user_tests` exige la enmienda, la verificación mecánica y la revisión del diff (`transition.ts:584-593`) y nada visual; (c) el paso de jornada `e2e-visual` es posterior a la entrega por diseño (`journey-next-step.ts:170-173` filtra por `ola.entregados` y salta `closed`); (d) la referencia «La verificación en el navegador» (`skills/corrida-orquestada/referencias/subagentes-por-fase.md:20-29`) solo cubre el E2E de la feature y el E2E visual de jornada (`skills/corrida-orquestada/referencias/cierre.md:13-19`), con un subagente Sonnet fijo, y dice que la evidencia la anexa el orquestador en el checkout principal; antes de entregar el ticket vive en su worktree y la evidencia tiene que estar ahí para que `transition` la lea.
  - «Capturas nuevas» se puede decidir en código sin inventar campos: cada `add-evidence` y cada `add-point` dejan un evento append-only (`evidence-added`, `point-added`) en `## Eventos` (`packages/engine/src/append.ts:216`, `:310`), en orden. Una evidencia `x-e2e-visual` anterior al último `point-added` no prueba la corrección del defecto registrado como punto.
  - La evidencia no envejece la verificación mecánica: `buildGateState` no incluye `## Evidencia` (`packages/engine/src/state.ts:25-48`) y el árbol probado excluye el registro (`transition.ts:220-224`), así que el orden verificar → anexar → `qa-mechanical` o al revés da lo mismo.
- Hipótesis pendientes:
  - Sin ambiente de pruebas declarado la referencia ya dice que no se lanza el subagente (`skills/corrida-orquestada/referencias/subagentes-por-fase.md:29`): el ticket de pantalla quedará en `in_progress` hasta que una persona anexe la evidencia. Es el efecto que pide R-CTX-005 («DEBE»); se registra como decisión, no como hueco.
- Consumidores afectados:
  - `transition` (CLI `valmen transition`, MCP `mover_ticket`) a `awaiting_user_tests`: nuevo rechazo solo con `e2e-visual-paths` y rutas de interfaz.
  - `computeNextStep` (CLI `valmen resume`, MCP `reanudar_ticket`, el brief que lo cita): paso nuevo «verificación de pantalla» en `in_progress`.
  - `runAutonomous` (`packages/engine/src/autonomous-run.ts:641-671`): hoy llamaría a `transition` y fallaría con excepción; debe detenerse con `verification-failed` como ya hace con la revisión del diff (`:644-664`).
  - `delegation close` (`packages/cli/src/delegation.ts:538-560`): igual, debe devolver una parada en vez de fallar.
  - El paso de jornada `e2e-visual` (`journey-next-step.ts:169-202`) no cambia: con la evidencia ya anexada antes de entregar deja de aparecer para ese ticket (`:183-185`).
  - En este repositorio no hay efecto: `.valmen/config.yaml` no declara `e2e-visual-paths` (`grep` sin coincidencias), así que `patronesDeE2EVisual` devuelve vacío. El efecto es en proyectos que lo declaran (SaiOpenCloud).
- Archivos y flujo investigados: `packages/engine/src/e2e-visual.ts:1-87`, `packages/engine/src/journey-next-step.ts:87-202`, `packages/engine/src/next-step.ts:163-200`, `:459-528`, `:551-565`, `packages/engine/src/transition.ts:200-275`, `:584-593`, `packages/engine/src/state.ts:25-48`, `packages/engine/src/append.ts:63-117`, `:237-312`, `packages/engine/src/autonomous-run.ts:630-700`, `packages/cli/src/delegation.ts:538-565`, `packages/engine/src/journey-brief.ts:375-410`, `packages/adapter/src/routing.ts:178-182`, `packages/engine/src/materialize.ts:97` (`### Referencias de diseño`), `skills/corrida-orquestada/SKILL.md:26-28`, `:76`, `skills/corrida-orquestada/referencias/subagentes-por-fase.md:20-29`, `skills/corrida-orquestada/referencias/cierre.md:13-19`; pruebas que citan esas piezas: `tests/e2e-visual-por-ticket.test.ts`, `tests/skill-corrida-e2e-visual.test.ts`, `tests/skill-corrida-relevo-retomar.test.ts:103-119`, `:183-205`.
- Riesgos y compatibilidad:
  - `skills/corrida-orquestada/SKILL.md` está en 6314 bytes con tope 6335 y sus frases las exigen `tests/skill-corrida-relevo-retomar.test.ts:103-107` (`subagente Sonnet con un brief de verificación`) y `:191-193` (`version: 1.8.0`): no se toca; lo nuevo va a `skills/corrida-orquestada/referencias/subagentes-por-fase.md` sin borrar las frases que piden `:109-119`, y `.valmen/skills/corrida-orquestada/` se copia idéntica (`:195-205`, `tests/skill-corrida-e2e-visual.test.ts:40`).
  - Un ticket de pantalla ya en `in_progress` en un proyecto con `e2e-visual-paths` no podrá entregarse sin la evidencia: es el comportamiento pedido; se revierte quitando la comprobación de `transition`.
  - El rechazo se ata al destino `awaiting_user_tests`, como la verificación mecánica, así que no se esquiva por `blocked`.
- Impactos de sync, migración, Docker o despliegue: ninguno — cambia el motor del harness y una referencia de skill; no toca datos sincronizados, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código del motor y del CLI, y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente registradas: D-001 «capturas nuevas» = la última `x-e2e-visual` con su `evidence-added` después del último `point-added` (`packages/engine/src/append.ts:216`, `:310`); D-002 al verificador lo lanza el orquestador y su evidencia se anexa en el worktree del ticket; D-003 sin ambiente de pruebas el ticket de pantalla queda en `in_progress` para una persona.
- Alcance y exclusiones: solo lo que falta de R-CTX-005.
  - Ya lo hace, sin cambio: detectar el ticket de pantalla (`packages/engine/src/e2e-visual.ts:22-24` lee `e2e-visual-paths`, `:50-65` saca las rutas del Plan cuando no hay `delivery-size`); leer la última evidencia y las capturas que le faltan (`e2e-visual.ts:75-87`); el rol `agent-verification` (`packages/adapter/src/routing.ts:178-182`) y su modelo en «Modelos por fase» del brief; el paso de jornada `e2e-visual` posterior a la entrega (`packages/engine/src/journey-next-step.ts:169-202`), que se deja como está y deja de pedirse cuando la evidencia ya existe (`:183-185`).
  - Falta: el paso por ticket en `in_progress` (`packages/engine/src/next-step.ts:459-528`), el rechazo de `transition` a `awaiting_user_tests` (`packages/engine/src/transition.ts:584-593`), la parada en la corrida autónoma (`packages/engine/src/autonomous-run.ts:641-671`) y en `delegation close` (`packages/cli/src/delegation.ts:538-560`), y la receta en `skills/corrida-orquestada/referencias/subagentes-por-fase.md:20-29`.
  - Fuera del alcance: `skills/corrida-orquestada/SKILL.md` no se toca (6314 B, tope 6335 B en `tests/solapa-suite-sprint.test.ts:234-236`; frases de `tests/skill-corrida-relevo-retomar.test.ts:103-107`, `:191-193`); no cambia `journey-next-step.ts`, ni `journey-brief.ts`, ni `routing.ts`, ni la forma de la evidencia `x-e2e-visual`; no se agrega omisión de la verificación.
- Pruebas existentes que cambian a propósito: ninguna. Sus fixtures no declaran `e2e-visual-paths` (las de `tests/next-step.test.ts:439-500`, `tests/transitions.test.ts`, `tests/code-review-exigida-entregas.test.ts:215-405`) o no llegan a `transition` (`tests/e2e-visual-por-ticket.test.ts:176-311`), así que la comprobación nueva devuelve `null` en todas. Si una se pone en rojo, se detiene y se reporta en el ticket.
- Consumidores cuyo comportamiento cambia: `transition` (CLI `valmen transition`, MCP `mover_ticket`) rechaza la entrada a `awaiting_user_tests` de un ticket de pantalla sin verificación vigente; `computeNextStep` (CLI `valmen resume`, MCP `reanudar_ticket`) da en `in_progress` el paso «verificación de pantalla»; `runAutonomous` se detiene con `verification-failed` en vez de lanzar la excepción de `transition`; `closeDelegated` devuelve una parada con el motivo. Los cuatro, solo con `e2e-visual-paths` declarado y rutas de interfaz en el ticket.
- Pasos ordenados:
  1. Pruebas primero, en rojo. Nuevo `tests/verificador-pantallas.test.ts`: un proyecto de laboratorio con `e2e-visual-paths: ["FrontEnd/src/**"]` en `.valmen/config.yaml` y un ticket que cita `FrontEnd/src/app/caja.component.ts` en `## Plan` (como `tests/e2e-visual-por-ticket.test.ts:176-228`), otro que cita solo `BackEnd/apps/caja/views.py`, y el mismo ticket de pantalla en un proyecto sin la clave. `computeNextStep` con un recibo `qa-mechanical` vigente (como `tests/next-step.test.ts:486-499`) para C1–C5; `transition` a `awaiting_user_tests` tras `addEvidence`/`addPoint` reales (`packages/engine/src/append.ts`) para C6–C11; `runAutonomous` y `closeDelegated` con el andamiaje de `tests/code-review-exigida-entregas.test.ts:215-242` y `:385-405` para C12–C13; lectura de `skills/corrida-orquestada/referencias/subagentes-por-fase.md` para C14–C16. Correr `npx vitest run tests/verificador-pantallas.test.ts` y verlas en rojo salvo C5, C10 y C11, que fijan lo de hoy. (C1–C16)
  2. `packages/engine/src/e2e-visual.ts`: función exportada `verificacionDePantallaPendiente(root, doc): { rutas: string[]; motivo: string } | null`. Devuelve `null` sin patrones o sin rutas de interfaz (reusa `patronesDeE2EVisual` y `rutasDeInterfaz`); si no, el motivo cuando no hay `x-e2e-visual` («falta la verificación de pantalla de un subagente `agent-verification`»), cuando a la última le faltan capturas (las nombra, con `evidenciaVisual`) o cuando su `evidence-added` en `## Eventos` es anterior al último `point-added` (nombra el punto). (C6–C11)
  3. `packages/engine/src/transition.ts`: `exigirVerificacionDePantalla(document, paths)` llamada en el bloque `to === "awaiting_user_tests"` (`:584-593`) tras `exigirVerificacionMecanica`; con motivo, `fail(motivo, EXIT_INVARIANT)`. (C6–C11)
  4. `packages/engine/src/next-step.ts`, caso `in_progress` (`:459-528`): con la verificación mecánica vigente y `verificacionDePantallaPendiente` no nula, antes de la revisión del diff, devuelve `paso("verificación de pantalla", …)` con el texto: un subagente nuevo del rol `agent-verification` (alias de la fila `verification` de «Modelos por fase») revisa cada pantalla (las rutas) contra `### Referencias de diseño` en tema claro, tema oscuro y 390 px, y la evidencia se anexa en el worktree con `valmen add-evidence --kind x-e2e-visual`; un defecto se registra como punto y vuelve a implementación; y `alto`: «la verificación de pantalla la lanza el orquestador: si eres el subagente de implementación, entrega aquí tu informe». Sin recibo mecánico, la lista de `:472-482` suma una línea que anuncia esa verificación antes de entregar. (C1–C5)
  5. `packages/engine/src/autonomous-run.ts`: antes de `transition` (`:666`), con `verificacionDePantallaPendiente` no nula, `stopResult(..., "verification-failed", motivo)`, como la revisión del diff (`:655-663`). `packages/cli/src/delegation.ts`: antes de `transition` (`:559`), `return parada(paths, delegation, ticketId, motivo)`, como la parada de la revisión en `:543-544`. (C12, C13)
  6. `skills/corrida-orquestada/referencias/subagentes-por-fase.md`: párrafo nuevo en «## La verificación en el navegador» (`:20-29`), sin tocar las frases que exigen `tests/skill-corrida-relevo-retomar.test.ts:109-119`: un ticket de pantalla se verifica antes de `awaiting_user_tests` con un subagente nuevo del rol `agent-verification`, que lanza el orquestador cuando el de implementación se detiene en ese alto; la evidencia `x-e2e-visual` se anexa en el worktree del ticket; un defecto vuelve como punto al subagente de implementación y las capturas se repiten. Después `valmen sync` y comprobar que `.valmen/skills/corrida-orquestada/` queda idéntica. (C14–C17)
  7. Regresión y compilación, sin editar nada existente: `npx vitest run tests/next-step.test.ts tests/transitions.test.ts tests/e2e-visual-por-ticket.test.ts tests/code-review-exigida-entregas.test.ts tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-e2e-visual.test.ts tests/solapa-suite-sprint.test.ts` y `npx tsc --build tsconfig.build.json`. (C17–C20)
  8. Entrega: contrato en `## Pruebas`, criterios marcados, `valmen secrets` y commit WIP en la rama con `git add` explícito de los cuatro archivos de `packages/`, la referencia y su copia en `.valmen/skills/`, la prueba nueva y el ticket.
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados ni clientes desactualizados, no hay migración que ordenar ni revertir, y no hay imagen que publicar.
- Tamaño previsto: unas 330 líneas (80 de producción, 15 de la referencia, 235 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit del ticket; `transition`, `computeNextStep`, la corrida autónoma y `delegation close` vuelven a entregar sin mirar la evidencia visual. No hay datos que deshacer: la evidencia ya anexada queda en los tickets y la sigue leyendo el paso de jornada.

## Criterios de aceptación

- [x] C1: En `in_progress` con la verificación mecánica vigente, `computeNextStep` de un ticket de pantalla sin `x-e2e-visual` da la fase «verificación de pantalla» con el rol `agent-verification` (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C2: El texto de ese paso pide las tres capturas «tema claro, tema oscuro, 390 px» (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C3: El texto de ese paso cita `### Referencias de diseño` (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C4: Ese paso declara un alto que deja el lanzamiento del verificador al orquestador (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C5: Un ticket que solo cita rutas de backend sigue recibiendo el paso «entrega» con la verificación mecánica vigente (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C6: `transition` a `awaiting_user_tests` rechaza un ticket de pantalla sin evidencia `x-e2e-visual` (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C7: `transition` rechaza un ticket de pantalla cuya última `x-e2e-visual` no cita «oscuro», con un mensaje que nombra «oscuro» (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C8: `transition` rechaza un ticket de pantalla con un punto agregado después de su última `x-e2e-visual`, con un mensaje que nombra ese punto (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C9: `transition` acepta el ticket de pantalla con una `x-e2e-visual` nueva, posterior al punto, que cita «claro, oscuro, 390» (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C10: `transition` acepta un ticket que solo cita rutas de backend sin evidencia visual (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C11: Sin `e2e-visual-paths` declarado, `transition` acepta el ticket que cita rutas de pantalla sin evidencia visual (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C12: `runAutonomous` se detiene con `verification-failed` ante un ticket de pantalla sin verificación, con el ticket todavía en `in_progress` (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C13: `closeDelegated` devuelve una parada ante un ticket de pantalla sin verificación, con el ticket todavía en `in_progress` (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C14: `referencias/subagentes-por-fase.md` manda verificar un ticket de pantalla antes de `awaiting_user_tests` con un subagente del rol `agent-verification` (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C15: La referencia manda anexar esa evidencia `x-e2e-visual` en el worktree del ticket (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C16: La referencia manda repetir las capturas tras devolver un defecto como punto al subagente de implementación (R-CTX-005)
      <!-- test: npx vitest run tests/verificador-pantallas.test.ts -->
- [x] C17: La copia de `.valmen/skills/corrida-orquestada/` es idéntica al catálogo, referencias incluidas (R-CTX-005)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -->
- [x] C18: `skills/corrida-orquestada/SKILL.md` no pasa de 6335 bytes (R-CTX-005)
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [x] C19: Las pruebas existentes que nombra el comando de este criterio pasan sin editarse (R-CTX-005)
      <!-- test: npx vitest run tests/next-step.test.ts tests/transitions.test.ts tests/e2e-visual-por-ticket.test.ts tests/code-review-exigida-entregas.test.ts tests/skill-corrida-e2e-visual.test.ts -->
- [x] C20: El monorepo compila sin errores de tipos (R-CTX-005)
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan: `verificacionDePantallaPendiente` en `packages/engine/src/e2e-visual.ts`; rechazo de `transition` a `awaiting_user_tests` (`packages/engine/src/transition.ts`); paso «verificación de pantalla» con su alto en `packages/engine/src/next-step.ts`; parada `verification-failed` en `packages/engine/src/autonomous-run.ts` y en `packages/cli/src/delegation.ts`; párrafo nuevo en `skills/corrida-orquestada/referencias/subagentes-por-fase.md`. `valmen sync` no copia a `.valmen/skills/`: la referencia se copió a mano y `diff -r` queda idéntico. `SKILL.md` sin cambios (6314 B). Pruebas primero: sin la producción fallan 9 de 14 (C9 y las de regresión C5, C10, C11 pasan antes y después, como fija el plan).

## Pruebas

Directorio de ejecución: la raíz del repositorio (worktree del ticket). Requisitos de ambiente: Node 24, sin red.

- `npx vitest run tests/verificador-pantallas.test.ts` — esperado: 14 en verde (C1–C16).
- `npx vitest run tests/skill-corrida-relevo-retomar.test.ts` — esperado: en verde (C17).
- `npx vitest run tests/solapa-suite-sprint.test.ts` — esperado: en verde (C18).
- `npx vitest run tests/next-step.test.ts tests/transitions.test.ts tests/e2e-visual-por-ticket.test.ts tests/code-review-exigida-entregas.test.ts tests/skill-corrida-e2e-visual.test.ts` — esperado: en verde sin editar (C19).
- `npx tsc --build tsconfig.build.json` — esperado: sin errores (C20).

Validación manual: ninguna; el ticket no toca interfaz.

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/verificador-pantallas.test.ts 14/14 y 700 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-13",
    "build_reference": "commit:be6d9cc430d7e4552ae4dbe0be51e5f334bfe492",
    "environment": "checkout principal, Node 24, main en be6d9cc4",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-13",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Si ya hiciste las pruebas y pasaron ratifica y cierra"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-13",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de corrida-liviana en verde: `npx vitest run` — 6246 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; decisión del PO del 2026-11-09 «Verde + BUGFIX aparte»). Ningún rojo causado por el sprint.",
    "reference": "commit:9ceade9b8bab85bfecc633ab343ae4ccad22879f",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-13",
    "kind": "x-e2e",
    "description": ".valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish",
    "reference": "commit:1c791c3a631df5a107967a93e38128c1d7aa7113",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-13",
    "kind": "automated-test",
    "description": "tests/verificador-pantallas.test.ts 14/14 y 700 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10",
    "reference": "worktree:sha256:769c78baaa64dc5bb99e16af46672757e04be710c39a67159ec00caaf8a470c1",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/e2e-visual.ts",
      "packages/engine/src/transition.ts",
      "packages/engine/src/next-step.ts"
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
    "date": "2026-11-13",
    "technical_summary": "verificacionDePantallaPendiente rechaza la transición a awaiting_user_tests de un ticket de pantalla sin evidencia x-e2e-visual vigente y el siguiente paso pide el verificador.",
    "functional_summary": "Una pantalla no se entrega al PO sin capturas del verificador en claro, oscuro y 390 px.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: cambio del harness, sin despliegue."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a2d457c9e8ff6cc42",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a2d457c9e8ff6cc42, leído de su transcripción. claude-opus-5-5: entrada 114, escritura de caché 130748, lectura de caché 7033816, salida 34111. El total incluye la caché leída.",
    "input_tokens": 130862,
    "output_tokens": 34111,
    "total_tokens": 7198789,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a2d457c9e8ff6cc42",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a792e5657e12e8bb0",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a792e5657e12e8bb0, leído de su transcripción. claude-sonnet-5-5: entrada 64, escritura de caché 151215, lectura de caché 3860248, salida 20965. El total incluye la caché leída.",
    "input_tokens": 151279,
    "output_tokens": 20965,
    "total_tokens": 4032492,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a792e5657e12e8bb0",
    "confidence": "high",
    "id": "CONSUMO-002"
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
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:13.262Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T04:20:47.363Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T04:22:50.956Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se decide en código que las capturas son nuevas tras un defecto?\",\"eleccion\":\"La última evidencia x-e2e-visual vale solo si su evento evidence-added va después del último point-added del ticket\",\"alternativas\":[\"Comparar fechas de la evidencia (solo día, no alcanza); atar la evidencia al árbol probado de qa-mechanical (campo nuevo)\"],\"criterio\":\"Usa eventos append-only que ya existen, sin campos nuevos; el defecto se registra como punto\",\"fuente\":\"packages/engine/src/append.ts:216, packages/engine/src/append.ts:310\",\"reversion\":\"Quitar la comparación de orden en verificacionDePantallaPendiente\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T04:22:51.351Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Quién lanza al subagente verificador y dónde se anexa su evidencia?\",\"eleccion\":\"Lo lanza el orquestador al ver el alto del subagente de implementación; la evidencia x-e2e-visual se anexa en el worktree del ticket\",\"alternativas\":[\"Que el subagente de implementación lance al verificador (re-delegaría); anexar en el checkout principal (transition no la vería)\"],\"criterio\":\"Un subagente no re-delega; transition lee el registro del worktree donde vive el ticket en in_progress\",\"fuente\":\"skills/corrida-orquestada/referencias/subagentes-por-fase.md:29, skills/corrida-orquestada/SKILL.md:28\",\"reversion\":\"Revertir el párrafo de la referencia y el alto del paso\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T04:22:51.716Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué pasa con un ticket de pantalla sin ambiente de pruebas para el verificador?\",\"eleccion\":\"Queda en in_progress hasta que una persona anexe la evidencia; no hay omisión automática\",\"alternativas\":[\"Permitir entregar con un aviso (contradice el DEBE de R-CTX-005)\"],\"criterio\":\"Opción conservadora; la referencia ya deja para la persona lo que no tiene ambiente\",\"fuente\":\".valmen/features/corrida-liviana/spec/p4-contexto/spec.md:49, skills/corrida-orquestada/referencias/subagentes-por-fase.md:29\",\"reversion\":\"Agregar una omisión explícita en un ticket posterior\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T04:24:32.092Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T04:27:03.683Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:8d04136f6c7e2f3242a07396da4aaf46008c9b440f7aac9e5a904b7edcc13b82\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-VERIFICADOR-PANTALLAS-20261113-plan-1\",\"receiptStateHash\":\"sha256:c92338abd74e94ab19cdeccf18aabc3442c269f050a474a21dead4e2d1a6e0df\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T04:27:04.119Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:8d04136f6c7e2f3242a07396da4aaf46008c9b440f7aac9e5a904b7edcc13b82."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T04:27:04.119Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T04:27:22.022Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T04:30:14.362Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T04:30:46.965Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":457,\"borradas\":0,\"total\":457,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/delegation.ts\",\"packages/engine/src/autonomous-run.ts\",\"packages/engine/src/e2e-visual.ts\",\"packages/engine/src/next-step.ts\",\"packages/engine/src/transition.ts\",\"skills/corrida-orquestada/referencias/subagentes-por-fase.md\",\"tests/verificador-pantallas.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T04:33:03.664Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:58.534Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:25.750Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:26.238Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:26.452Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:26.649Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:26.874Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:27.157Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:27.343Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:27.527Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:27.714Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:27.898Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
