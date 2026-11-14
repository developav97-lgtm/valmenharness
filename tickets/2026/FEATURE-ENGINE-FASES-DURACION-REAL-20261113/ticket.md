---
schema_version: 2
id: FEATURE-ENGINE-FASES-DURACION-REAL-20261113
title: El registro de fases guarda la duración real, incluida la implementación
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

# FEATURE-ENGINE-FASES-DURACION-REAL-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-MED-001: El registro de fases DEBE guardar la duración real de cada fase, incluida la implementación
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El registro de fases DEBE guardar la duración real de cada fase, incluida la implementación
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el registro de fases (`.valmen/journeys/fases.jsonl`, `packages/engine/src/journey-phases.ts`) y los caminos por los que un subagente o una sesión cierra una fase: `valmen transition`, `mover_ticket`, `delegation advance --phase` y el cierre de la implementación de la delegación. No incluye el consumo de la transcripción (R-MED-002, FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113) ni el reporte de worktrees (R-MED-003).
- Usuario o rol afectado: el PO y el orquestador, que leen cuánto duró cada fase en el parte diario (`hermes`), en Mission Control (`/api/modelos/fases`) y al calibrar el reparto de modelos por fase.
- Comportamiento actual: solo la jornada sin sesión (`runAutonomous`, `prepararTicket`) deja filas medidas; una fase hecha por un subagente de la corrida orquestada o delegada no deja ninguna, y la de una sesión interactiva queda «declarada» con `duracionMs: 0`. La implementación por subagente no tiene fila.
- Comportamiento esperado: cada fase que cierra un subagente —análisis, plan, implementación— deja una fila con su inicio, su fin y su duración medidos; una fila «declarada» sigue existiendo y se distingue de una medida. Escenario de la spec: una implementación de 14 minutos deja `duracionMs` cercano a 840000 y resultado medido.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  1. Solo tres escritores llaman a `registrarFase` (`packages/engine/src/journey-phases.ts:57-85`), y ninguno es el camino del subagente: `runAutonomous` (`packages/engine/src/autonomous-run.ts:366`), `prepararTicket` (`packages/engine/src/journey-preparation.ts:213` y `:277`), ambos de la jornada sin sesión, y `review-agent --producer` (`packages/cli/src/commands.ts:3916`), que escribe `duracionMs: 0` y `resultado: "declarado"`.
  2. Los caminos por donde cierra una fase un subagente mueven el ticket sin tocar el registro de fases: `valmen transition` (`packages/cli/src/main.ts:1349`), `mover_ticket` (`packages/mcp/src/tools.ts:3703`), `cerrarFase` de `delegation advance --phase` (`packages/cli/src/delegation.ts:350`) y el paso a `awaiting_user_tests` de `closeDelegated` (`packages/cli/src/delegation.ts:530`).
  3. `RegistroDeFase` (`packages/engine/src/journey-phases.ts:30-50`) no tiene `inicio` ni `fin`, solo `duracionMs`, ni un campo que distinga lo medido de lo declarado: hoy la única marca es `resultado: "declarado"`.
  4. Evidencia en el registro real (`.valmen/journeys/fases.jsonl` del checkout principal, 50 filas): 9 de implementación, todas de la jornada sin sesión y la última del 2026-10-08; 27 «declaradas» con `duracionMs: 0` (24 de plan, 3 de análisis); ninguna fila de un subagente, aunque desde noviembre la corrida orquestada implementó todos los tickets de las features cerradas.
  5. El tiempo ya está en el ticket: cada transición deja su `at` en `## Eventos`, y `fasesPorTicket` (`packages/engine/src/fases.ts:137-167`) convierte esas marcas en tramos con `inicio`, `fin` y `ms`. La implementación es el tramo `in_progress` (abre `transition --to in_progress`, que el subagente corre al empezar, y cierra `--to awaiting_user_tests`); el plan es el tramo `analyzed`. El análisis es el tramo `intake`, que abre la creación del ticket: incluye la espera en cola hasta que se lanza el subagente, así que necesita una marca de inicio propia.
- Hipótesis pendientes:
  - H1: el tramo `intake` sobrestima el análisis en los tickets que nacen de una feature descompuesta (se crean en lote y se lanzan después). Este mismo ticket se creó a las 02:24 Z y el subagente empezó más tarde. Se resuelve con una marca de inicio de fase (decisión D-001 del plan), no con un ajuste a ojo.
  - H2: no se sabe en la transición qué modelo usó el subagente; el brief lo declara, pero el subagente puede correr otro. Se deja `modelo: ""` (sin reportar) y lo une R-MED-002 con la transcripción, sin inventar un número.
- Consumidores afectados (cambian o podrían cambiar de comportamiento):
  - `productoresDelTicket` (`packages/engine/src/reviewer.ts:165-183`): lee las filas de análisis y plan para elegir un revisor distinto del productor. Una fila medida con `modelo: ""` se descarta en `:178`, así que no cambia ni bloquea `review-agent --producer` (`packages/cli/src/commands.ts:3911-3914`).
  - `/api/modelos/fases` (`packages/server/src/server.ts:1876-1906`): toma la fila más reciente de cada fase como «usado»; una fila medida sin modelo taparía la última que sí lo trae. Hay que excluirla de esa elección para conservar la respuesta actual.
  - El parte diario de `hermes` (`packages/cli/src/hermes.ts:1486-1515`): suma `duracionMs` por fase y lista los modelos; con filas nuevas la suma crece (es lo que se pide) y `modelos` no debe listar `""`.
  - La línea WIP de `delegation advance` (`packages/cli/src/delegation.ts:277-300`): hoy nombra solo el ticket y su recibo; si la fase deja una fila en `fases.jsonl` del worktree, esa fila tiene que entrar en el commit WIP o se pierde al quitar el worktree.
  - El brief de subagente (`packages/engine/src/journey-brief.ts:288-365`): lista los comandos por fase; si hay marca de inicio, va primero en cada fase.
  - Pruebas existentes que leen el registro: `tests/jornada-ejecucion.test.ts:246`, `:307`, `:407-500`, `tests/jornada-preparacion.test.ts:268`, `tests/agente-revisor.test.ts:190`, `:1004`, `:1188`, `tests/routing.test.ts:1604`, `tests/vigilante-jornada.test.ts:147-212`, `tests/delegation-fase.test.ts:289-307` y `tests/journey-brief-comandos.test.ts:49-85`.
- Archivos y flujo investigados: `packages/engine/src/journey-phases.ts` (tipo, escritor y lector), `packages/engine/src/fases.ts` (tramos desde eventos), `packages/engine/src/transition.ts:138-170` (la transición escribe el evento con `at` bajo el lock), `packages/engine/src/autonomous-run.ts:355-390` y `packages/engine/src/journey-preparation.ts:205-300` (los ejecutores sin sesión, que lanzan al cliente con `VALMEN_UNATTENDED=1`, `packages/engine/src/plan-approval.ts:31`), `packages/cli/src/delegation.ts:164-396` y `:500-535`, `packages/cli/src/main.ts:1330-1375`, `packages/mcp/src/tools.ts:3699-3720`, los tres lectores y `.gitattributes` (`fases.jsonl merge=union`).
- Riesgos y compatibilidad:
  - Doble fila: el ejecutor de la jornada sin sesión corre `valmen transition` dentro de una corrida que ya registra su fila. Se evita omitiendo la fila medida cuando `VALMEN_UNATTENDED` está puesto, la misma marca que ya usa la aprobación.
  - Filas viejas: `leerFases` (`packages/engine/src/journey-phases.ts:88-114`) filtra por `kind` y `version: 1`. Los campos nuevos son opcionales al leer y `version` sigue en 1, así que un lector anterior no pierde filas; una fila vieja se lee con `inicio`/`fin` en `null` y su medición deducida (`declarada` si `resultado` es «declarado», `medida` si no).
  - Una marca de inicio con `kind` distinto no la lee `leerFases` como fila, así que ningún lector actual la cuenta como sesión.
  - Concurrencia entre worktrees: `fases.jsonl` se une por líneas (`.gitattributes`, `merge=union`) y el integrador lo une con `unirRegistro`; anexar filas en cada rama no genera conflicto.
  - Llamada en proceso: las pruebas de la jornada llaman a `transition` del motor directamente; por eso la fila medida se escribe en los cuatro puntos de entrada (CLI, MCP y los dos de la delegación) y no dentro de `transition`, que dejaría filas extra en esas pruebas.
- Impactos de sync, migración, Docker o despliegue: ninguno; es un archivo del registro local, append-only, con campos nuevos opcionales y compatibles con las filas existentes.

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

- [ ] R-MED-001: El registro de fases DEBE guardar la duración real de cada fase, incluida la implementación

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
    "at": "2026-11-14T02:24:12.365Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:06:13.825Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
