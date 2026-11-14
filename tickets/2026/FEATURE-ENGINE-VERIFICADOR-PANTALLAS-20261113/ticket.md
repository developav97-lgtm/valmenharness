---
schema_version: 2
id: FEATURE-ENGINE-VERIFICADOR-PANTALLAS-20261113
title: Verificador de pantallas antes de entregar un ticket de pantalla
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

- [ ] R-CTX-005: Un ticket de pantalla DEBE verificarse con un subagente verificador antes de entregarse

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
  }
]
```
