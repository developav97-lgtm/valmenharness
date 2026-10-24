---
schema_version: 2
id: FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023
title: Jornada nombrada por fecha local y plan del día con los tickets heredados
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
created: 2026-10-23
updated: 2026-10-23
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023

## Solicitud original

Parte del sprint: Las piezas del motor y de las compuertas, cada una verificable sola. Analysis y qa-mechanical sin REVIEW espurio, evento de cierre de jornada, nombre en fecha local con los heredados, cierre sin puntos en verified, reporte final armado por el motor y tope de tamaño al descomponer.
- R-LIM-002: La jornada DEBE nombrarse por la fecha local
- R-LIM-003: El plan del día DEBE decir los tickets heredados
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La jornada DEBE nombrarse por la fecha local El plan del día DEBE decir los tickets heredados
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno abierto. «La zona horaria del proyecto» (R-LIM-002) no existe en el código ni en `.valmen/config.yaml`; se tradujo a una clave opcional nueva `time-zone` (IANA) y quedó decidido por el agente en D-001 (`valmen agent-decision`): sin la clave se nombra en UTC, como hoy. La persona lo ratifica antes de cerrar.

## Descripción funcional

- Alcance: el nombre (`journeyId`) de la jornada que arma `armarJornada` y el de «la jornada del día» que buscan `jornadaVigente` y `avanzarJornada` (R-LIM-002), y el texto del plan del día cuando la jornada nueva hereda tickets sin cerrar de la anterior (R-LIM-003). Fuera de alcance: el resto de fechas UTC del motor (ids `QAA-`/`APA-`, eventos, recibos de gate, parte diario), la rama `valmen/jornada-<AAAAMMDD>` y nombrar la jornada por la feature (lo menciona la revisión de origen, no la spec).
- Usuario o rol afectado: el PO que recibe el plan del día por Telegram o lo lee en el CLI/MCP, y el orquestador de la corrida que busca la jornada vigente.
- Comportamiento actual: la jornada se nombra con la fecha UTC del instante en que se arma: una corrida de las 21:55 en Colombia (UTC−5) el 21-oct crea `JOR-20261022`. Al heredar, el plan añade una sola línea final `Heredados de <JOR>: <id>, <id>` sin el estado de cada ticket, y los heredados se mezclan con los pedidos en la lista numerada.
- Comportamiento esperado: con la zona del proyecto declarada (p. ej. `America/Bogota`), la jornada armada el 2026-10-21T21:55−05:00 se llama `JOR-20261021`, y la jornada del día que buscan el avance y la vigencia es la misma; el plan del día lista aparte los tickets heredados de la jornada anterior, cada uno con su estado (`workflow_status`), para que la persona los acepte o los saque.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - R-LIM-002: `fechaCompacta` (`packages/engine/src/journey-plan.ts:71-73`) hace `fecha.toISOString().slice(0, 10)`, que es la fecha **UTC** del instante; `armarJornada` la usa para el id (`journey-plan.ts:151-152`). La misma fórmula está duplicada en `jornadaDelDia` (`packages/engine/src/journey-advance.ts:84-86`), que usan `jornadaVigente` (`journey-advance.ts:111-119`), `avanzarJornada` (`journey-advance.ts:131`) y el CLI `journey advance` (`packages/cli/src/commands.ts:3155-3158`). No hay ninguna zona del proyecto: `.valmen/config.yaml` no tiene clave de zona y la única validación IANA del motor es la de ventanas de jornada (`packages/engine/src/journey-windows.ts:25-29`, `journeys.ts:349`). Comprobado con la revisión de origen (`.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:112-113`).
  - R-LIM-003: la herencia ya existe y funciona (`journey-plan.ts:149-182`: toma los pendientes de `jornadaVigente`, los antepone con `unshift` y llena `heredados = { desde, tickets }`), pero `renderPlanDelDia` (`journey-plan.ts:76-95`) solo añade `Heredados de ${desde}: ${ids}` en una línea (`journey-plan.ts:91-93`): no dice el estado de cada ticket, que es lo que la spec pide para decidir si se aceptan o se sacan. El estado se lee del ticket, pero hoy solo se usa para el título (`journey-plan.ts:166-171`).
  - Defecto adyacente comprobado en el mismo bloque: con `--max`, `heredados.tickets` se calcula con todos los `previos` (`journey-plan.ts:176-179`) antes del recorte `elegidos.slice(0, maximo)` (`journey-plan.ts:183-184`), así que el plan puede anunciar como heredado un ticket que no entró al día.
- Hipótesis pendientes:
  - La forma exacta de la sección de heredados (encabezado y una línea por ticket con id, título y estado) se fija en el plan; se busca conservar el prefijo `Heredados de <JOR>` para no romper la prueba existente `tests/jornada-diaria.test.ts:342`, que hace `toContain("Heredados de <JOR>: A, B")`. Si el formato nuevo no puede contener esa subcadena, el plan debe declarar el cambio a propósito de esa prueba.
  - Si el recorte por `--max` debe dejar fuera de `heredados` los que no entraron al día: se propone que sí (el plan describe solo lo que la jornada contiene); se confirma en el plan.
- Consumidores afectados:
  - `armarJornada` → CLI `valmen journey plan` (`packages/cli/src/commands.ts:4442`) y la herramienta MCP de armar jornada (`packages/mcp/src/tools.ts:2765`, que expone `heredados` en `tools.ts:458-460` y `2801-2806`); el aviso por Telegram usa `cuerpo.split(":")[0]` del plan como clave de deduplicación (`commands.ts:4464`, `tools.ts:2780`), así que la primera línea del plan no debe cambiar de forma.
  - `jornadaDelDia` / `jornadaVigente` → `avanzarJornada`, `journey-wave.ts:206` (`valmen journey next --wave`) y CLI `journey advance`.
  - Pruebas que fijan nombres por día UTC: `tests/avance-jornada.test.ts:253-310` y `tests/jornada-diaria.test.ts:302-349` (AYER `2026-10-06T22:00Z`, HOY `2026-10-07T01:00Z`: en UTC−5 caerían el mismo día local); siguen verdes porque sus proyectos temporales no declaran `time-zone` (D-001).
- Archivos y flujo investigados: `packages/engine/src/journey-plan.ts` (completo), `packages/engine/src/journey-advance.ts:60-160`, `packages/engine/src/journey-windows.ts`, `packages/engine/src/journeys.ts:25,349`, `packages/engine/src/discovery.ts:291-302` (lectura de config del motor), `packages/engine/src/tamano-entrega.ts:55-72` (patrón de clave opcional con valor por defecto), `packages/adapter/src/config.ts:1084-1140` (`resolveWorkBranch`, también UTC, fuera de alcance), `packages/cli/src/commands.ts:3150-3160,4430-4475`, `packages/mcp/src/tools.ts:2760-2815`, `.valmen/config.yaml`, la spec `.valmen/features/corrida-autonoma/spec/s5-limpieza/spec.md:21-39` y las pruebas citadas. Memoria: `valmen memory search` con «jornada fecha UTC zona horaria» y «armarJornada heredados» no devolvió un caso previo de este síntoma (solo AP-005, sobre gates de requisitos nuevos, `.valmen/memory/aprendizajes.md:41`).
- Riesgos y compatibilidad:
  - Un proyecto que declare `time-zone` y ya tenga una jornada con nombre UTC del mismo día puede ver, en la franja nocturna, una jornada «nueva» con la fecha local que hereda los pendientes de la anterior: no pierde tickets (la herencia los arrastra) y no se duplica la del día. Sin la clave, nada cambia.
  - `fechaCompacta` y `jornadaDelDia` deben dar el mismo id para la misma zona: si solo cambia uno, `jornadaVigente` busca una jornada del día que no existe y cae a «la más reciente con pendientes», que enmascara el error. Se unifican en una sola función.
  - `jornadaDelDia` es exportada y la usan el CLI y las pruebas con un argumento: la zona entra como parámetro opcional (UTC por defecto) para no romper firmas.
  - Una zona inválida en `time-zone` debe fallar con un mensaje en español al armar, no producir un id silenciosamente en UTC.
  - Colisión con el ticket hermano FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023 (R-LIM-001), que también toca `jornadaVigente` en `journey-advance.ts`: el orquestador debe integrarlos en serie.
  - La clave de deduplicación del aviso (`journey-plan:<primera parte del plan>`) depende de la primera línea; el cambio solo agrega líneas al final.
- Impactos de sync, migración, Docker o despliegue: ninguno — cambio del motor del harness (lectura de una clave opcional de `.valmen/config.yaml` y texto del plan), sin sincronización de datos, sin migraciones, sin contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: pendiente — `valmen gate plan --evaluator cascade`; con APPROVE aprueba la política por defecto del PO (`valmen approve-by-authorization`) si hay autorización vigente; con REVIEW decide el revisor (`valmen review-agent --record`); un BLOCK es de una persona.
- Modo: harness completo (FEATURE de la feature corrida-autonoma; toca motor, CLI y configuración).
- Alcance: el id de la jornada en la zona del proyecto (R-LIM-002) y la sección de heredados con su estado en el plan del día (R-LIM-003). Exclusiones: las demás fechas UTC del motor, la rama `valmen/jornada-<AAAAMMDD>` (`packages/adapter/src/config.ts:1095`), la salida estructurada de la herramienta MCP (sigue con `desde` y `tickets`) y el config de SaiOpenCloud.
- Pasos ordenados:
  1. Prueba primero: `tests/jornada-fecha-local-heredados.test.ts`, con el armado de fixtures de `tests/jornada-diaria.test.ts:9-60` (`writeFixtureTicket`, `resolveAuthorizedProject`, config con `autonomous.executor`); un caso por criterio C1–C7, con `ahora` fijo en `2026-10-22T02:55:00.000Z` (21:55−05:00 del 21-oct). Se corre y se ve en rojo antes de tocar el motor. (C1, C2, C3, C4, C5, C6, C7)
  2. `packages/engine/src/discovery.ts`: nueva `zonaDelProyecto(root: string): string`, junto a `autonomousConfig` (`discovery.ts:291`), que lee `time-zone` de `.valmen/config.yaml` con `parseYamlSubset` (patrón de `tamano-entrega.ts:56-72`); sin la clave o sin config devuelve `"UTC"`; una zona que `Intl.DateTimeFormat` rechaza hace `fail(..., EXIT_SCHEMA)` con un mensaje en español que nombra `time-zone`. (C3, C4)
  3. `packages/engine/src/journey-advance.ts:84`: `jornadaDelDia(fecha, zona = "UTC")` calcula `AAAAMMDD` con `Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" })`; `jornadaVigente` (`:111`) y `avanzarJornada` (`:131`) le pasan `zonaDelProyecto(project.root)`. Con un argumento sigue dando el día UTC, como lo usan las pruebas existentes. (C1, C2)
  4. `packages/engine/src/journey-plan.ts`: se borra `fechaCompacta` (`:71-73`) y el id sale de `jornadaDelDia(ahora, zonaDelProyecto(project.root))` (`:152`), así hay una sola fórmula. En la herencia (`:160-181`) cada previo guarda su `workflow_status`; tras el recorte por `maximo` (`:183-184`) `heredados` se queda solo con los que entraron al día (`null` si ninguno) y suma `detalle: { ticketId, title, estado }[]`. `renderPlanDelDia` (`:76-95`) conserva la línea `Heredados de <JOR>: <ids>` y debajo escribe `- <id> — <título> (<estado>)` por heredado; la primera línea del plan no cambia (clave del aviso, `packages/cli/src/commands.ts:4464`). (C1, C5, C6, C7)
  5. `packages/cli/src/commands.ts:3155-3158` (`journey advance`): `jornadaDelDia(ahora, zonaDelProyecto(project.root))`, para que el CLI busque el mismo día que el motor. (C9)
  6. `.valmen/config.yaml`: `time-zone: America/Bogota` con un comentario que dice qué nombra y que sin la clave se usa UTC (D-003). (C8)
  7. Verificación: `npx vitest run tests/jornada-fecha-local-heredados.test.ts` en verde; las pruebas existentes de jornadas en verde sin editarlas; `npx tsc --build tsconfig.build.json`. (C9, C10)
- Impactos declarados: ninguno — sin sincronización de datos, sin migración, sin contenedores; la clave nueva es opcional y un proyecto sin ella nombra igual que hoy.
- Tamaño previsto: unas 270 líneas (75 de producción, 190 de pruebas, 5 de configuración), 10 criterios.
- Si excede el tope: no excede el tope (600 de `delivery-budget`).
- Rollback (obligatorio): revertir el commit del ticket en la rama; para volver al nombre UTC sin revertir basta borrar `time-zone` de `.valmen/config.yaml`. Las jornadas ya escritas con nombre local siguen siendo ids válidos (`JOURNEY_ID_RE`, `packages/engine/src/journeys.ts:25`): no hay datos que migrar ni deshacer.

## Criterios de aceptación

- [x] C1 (R-LIM-002): con `time-zone: America/Bogota`, `armarJornada` a las `2026-10-22T02:55:00Z` devuelve el id `JOR-20261021`
      <!-- test: npx vitest run tests/jornada-fecha-local-heredados.test.ts -->
- [x] C2 (R-LIM-002): con esa zona, `jornadaVigente` a esa hora devuelve `JOR-20261021` cuando esa jornada existe
      <!-- test: npx vitest run tests/jornada-fecha-local-heredados.test.ts -->
- [x] C3 (R-LIM-002): sin la clave `time-zone`, `armarJornada` a esa misma hora devuelve el id UTC `JOR-20261022`
      <!-- test: npx vitest run tests/jornada-fecha-local-heredados.test.ts -->
- [x] C4 (R-LIM-002): con una `time-zone` que no es IANA, `armarJornada` falla con un mensaje que nombra `time-zone`
      <!-- test: npx vitest run tests/jornada-fecha-local-heredados.test.ts -->
- [x] C5 (R-LIM-003): con una jornada anterior de 2 tickets sin cerrar, el plan de la nueva lista una línea por cada heredado bajo `Heredados de <jornada anterior>`
      <!-- test: npx vitest run tests/jornada-fecha-local-heredados.test.ts -->
- [x] C6 (R-LIM-003): cada línea de heredado del plan termina con el `workflow_status` del ticket entre paréntesis
      <!-- test: npx vitest run tests/jornada-fecha-local-heredados.test.ts -->
- [x] C7 (R-LIM-003): con un `maximo` que deja fuera un heredado, `heredados.tickets` no lo nombra
      <!-- test: npx vitest run tests/jornada-fecha-local-heredados.test.ts -->
- [x] C8: `.valmen/config.yaml` del harness declara `time-zone: America/Bogota`
      <!-- test: node -e "process.exit(require('fs').readFileSync('.valmen/config.yaml','utf8').includes('time-zone: America/Bogota')?0:1)" -->
- [x] C9: las pruebas existentes de jornadas siguen en verde sin editarlas
      <!-- test: npx vitest run tests/avance-jornada.test.ts tests/jornada-diaria.test.ts tests/jornada-preparacion.test.ts tests/jornada-topes.test.ts tests/integracion-autonoma.test.ts tests/jornada-handoff.test.ts -->
- [x] C10: el proyecto compila sin errores de tipos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- Plan aprobado por la política por defecto del PO tras `gate plan` APPROVE (recibo GR-20261023-FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023-plan-1, autorización POLITICA-POR-DEFECTO); decisiones del agente D-001, D-002 y D-003, pendientes de ratificar.
- Paso 1: `tests/jornada-fecha-local-heredados.test.ts` escrito primero; en rojo 5 de 6 (el caso sin `time-zone` ya pasaba: es la regresión del nombre UTC).
- Paso 2: `zonaDelProyecto(root)` en `packages/engine/src/discovery.ts` (antes de `autonomousConfig`): `time-zone` opcional, `"UTC"` sin la clave, `fail(EXIT_SCHEMA)` con una zona que `Intl` rechaza.
- Paso 3: `jornadaDelDia(fecha, zona = "UTC")` en `packages/engine/src/journey-advance.ts` con `Intl.DateTimeFormat("en-CA").formatToParts`; `jornadaVigente` y `avanzarJornada` le pasan la zona del proyecto.
- Paso 4: `packages/engine/src/journey-plan.ts`: se borró `fechaCompacta`; el id sale de `jornadaDelDia`; los heredados guardan su `workflow_status`, se filtran al recorte de `maximo` y `renderPlanDelDia` escribe `- <id> — <título> (<estado>)` debajo de la línea `Heredados de …`. Desvío menor del paso 4, en la dirección conservadora: el `detalle` no se agrega al objeto `heredados` que devuelve `armarJornada` (tipo nuevo `HeredadosDelPlan`, solo para el texto), porque sumarlo puso en rojo `tests/jornada-diaria.test.ts:333` y `:341`, que fijan con `toEqual` la forma `{ desde, tickets }`. Esas pruebas no se editaron: se ajustó el código y volvieron a verde. La salida de la herramienta MCP no cambia.
- Paso 5: `packages/cli/src/commands.ts` (`journey advance`) pasa `zonaDelProyecto(project.root)` a `jornadaDelDia`.
- Paso 6: `.valmen/config.yaml` declara `time-zone: America/Bogota` con su comentario (D-003).
- Tamaño real: 119 líneas de producción y configuración (+119 −22 en `packages/` y config) más 174 de prueba; no excede el tope.

## Pruebas

Contrato para el responsable. Directorio: la raíz del repositorio (`/Users/juanandrade/Desktop/ValmenHarness` tras integrar, o el worktree `.claude/worktrees/ticket-jornada-fecha-local-heredados`). Entorno: Node 24 con `npm install` hecho; sin servicios, red ni credenciales.

1. `npx vitest run tests/jornada-fecha-local-heredados.test.ts` → `Tests 6 passed (6)`. Confirma C1–C7: `JOR-20261021` con `America/Bogota` a las 21:55−05:00, `JOR-20261022` sin la clave, vigencia del día local, error que nombra `time-zone`, sección de heredados con estado y recorte por `maximo`.
2. `npx vitest run tests/avance-jornada.test.ts tests/jornada-diaria.test.ts tests/jornada-preparacion.test.ts tests/jornada-topes.test.ts tests/integracion-autonoma.test.ts tests/jornada-handoff.test.ts` → `Test Files 6 passed (6)` (105 pruebas). Confirma C9: `journey plan`, `journey advance` y la herramienta MCP se comportan como antes sin `time-zone`.
3. `node -e "process.exit(require('fs').readFileSync('.valmen/config.yaml','utf8').includes('time-zone: America/Bogota')?0:1)"` → código de salida 0 (C8).
4. `npx tsc --build tsconfig.build.json` → sin salida, código 0 (C10).

Corrido por el agente en el worktree el 2026-10-23: los cuatro en verde; además `tests/retiro-disparador.test.ts`, `tests/skills-catalogo-tope.test.ts`, `tests/routing.test.ts`, `tests/contexto-orquestador.test.ts` y `tests/mcp-server.test.ts` (leen el config del repositorio o la herramienta MCP): 369 en verde. La suite completa la corre el orquestador al integrar.

Validación manual (opcional): en un proyecto con `time-zone: America/Bogota`, después de las 19:00 hora de Colombia, `valmen journey plan --project <id> --tickets <ID>` debe imprimir `Plan del día JOR-<fecha de hoy en Colombia>`; si la jornada anterior tenía tickets sin cerrar, debajo de `Heredados de JOR-…` aparece una línea por ticket con su estado entre paréntesis.

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-10-24",
    "build_reference": "commit:58011e85138dfdf4ea05949fdb850d68902b37b3",
    "environment": "local, main 58011e85, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-10-24",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar y cerrar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-10-24",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-autonoma sobre una copia del repositorio con el CLI de main: siguiente paso pide E2E, reporte con 6 secciones, jornada en fecha local con UTC ya en 24-oct, parte que anexa journey-closed una sola vez, /api/journeys con la vigente y ?todas=1; salida en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "commit:17c5fd77628907f4b542729c593375bdf032d0b6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-10-24",
    "kind": "automated-test",
    "description": "npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "worktree:sha256:6ca8eaec9a317f54da6271098ce585e25c76f9a2c61b06388a0dbcbc68f8f3c3",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/commands.ts",
      "packages/engine/src/discovery.ts",
      "packages/engine/src/journey-advance.ts",
      "packages/engine/src/journey-plan.ts",
      "tests/jornada-fecha-local-heredados.test.ts"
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
    "date": "2026-10-24",
    "technical_summary": "La jornada se nombra con la zona time-zone del proyecto (America/Bogota en el harness) y el plan del día lista los heredados con su estado.",
    "functional_summary": "Una corrida de noche en Colombia cae en la jornada de ese día y el plan dice qué tickets vienen de la jornada anterior.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: clave opcional; sin ella se nombra en UTC como antes."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-10-23",
    "session_reference": null,
    "model": "claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente de la corrida orquestada (análisis, plan e implementación en esta sesión, un solo ticket); el cliente no expone tokens ni costo al subagente, así que no se declaran números. El gasto completo queda en la sesión del orquestador.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-opus-orquestada-20261023",
    "confidence": "low",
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
    "date": "2026-10-23",
    "at": "2026-10-23T22:43:26.538Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-23T23:30:35.957Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde sale «la zona horaria del proyecto» (R-LIM-002), si el código no tiene ninguna?\",\"eleccion\":\"Clave opcional nueva time-zone (IANA) en .valmen/config.yaml, validada con Intl; sin la clave, UTC como hoy\",\"alternativas\":[\"zona del proceso (Intl resolvedOptions / TZ del sistema)\",\"zona fija America/Bogota en el código\",\"clave obligatoria\"],\"criterio\":\"Conservadora y reversible: un proyecto sin la clave nombra igual que hoy y las pruebas existentes con días UTC (tests/avance-jornada.test.ts:254, tests/jornada-diaria.test.ts:303) no cambian; la zona del proceso haría el id depender de la máquina; journey-windows.ts ya valida zonas IANA con Intl\",\"fuente\":\"packages/engine/src/journey-plan.ts:71; packages/engine/src/journey-advance.ts:84; packages/engine/src/journey-windows.ts:26; .valmen/config.yaml (sin clave de zona)\",\"reversion\":\"Quitar la clave time-zone del config.yaml del proyecto vuelve al nombre UTC; revertir el commit quita la lectura\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-23T23:31:47.309Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-23T23:33:25.051Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué forma lleva la sección de heredados del plan y qué pasa con los que --max deja fuera?\",\"eleccion\":\"Se conserva la línea «Heredados de <JOR>: <ids>» y debajo va una línea por ticket «- <id> — <título> (<estado>)»; solo se listan los heredados que entraron al día\",\"alternativas\":[\"reemplazar la línea por un bloque nuevo (rompe tests/jornada-diaria.test.ts:342)\",\"sacar los heredados de la lista numerada\",\"listar también los recortados por --max\"],\"criterio\":\"Mantiene verde la prueba existente que fija la línea y la clave de aviso (primera línea) intacta; el plan describe solo lo que la jornada contiene\",\"fuente\":\"packages/engine/src/journey-plan.ts:91-93,176-184; tests/jornada-diaria.test.ts:342; packages/cli/src/commands.ts:4464\",\"reversion\":\"Revertir el commit del ticket devuelve la línea única sin estados\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-23T23:33:25.469Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Se declara la zona en el config.yaml de este repositorio?\",\"eleccion\":\"Sí: time-zone: America/Bogota en .valmen/config.yaml del harness, con su comentario\",\"alternativas\":[\"no declararla y dejarlo al PO\",\"declararla también en SaiOpenCloud (otro repositorio, fuera del alcance)\"],\"criterio\":\"Sin la clave el cambio no tiene efecto aquí; el PO trabaja en hora de Colombia (revisión de origen :112-113); es configuración del propio harness, reversible borrando una línea\",\"fuente\":\".valmen/config.yaml; .valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:112-113\",\"reversion\":\"Borrar la línea time-zone del .valmen/config.yaml\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-23T23:34:23.617Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-23T23:35:58.648Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:dce755ba88a921498020e9d949625ee719da6b8826c3059ddc1bfe3b388aa4da\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261023-FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023-plan-1\",\"receiptStateHash\":\"sha256:7be9e6b53144f043880a7b853326abbcc04d1f85b5e485245c519f59dca0c9da\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:02.222Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:dce755ba88a921498020e9d949625ee719da6b8826c3059ddc1bfe3b388aa4da."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:02.222Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-23T23:36:12.347Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-23T23:40:22.144Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-23T23:40:31.289Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-23T23:41:24.712Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":290,\"borradas\":22,\"total\":312,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-23T23:41:42.805Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo llega time-zone a la configuración del harness si el integrador no deja pasar .valmen/config.yaml desde una rama?\",\"eleccion\":\"Se saca de la rama y el orquestador la commitea en main aparte\",\"alternativas\":[\"Integrar a mano con git\",\"Dejar el harness en UTC\"],\"criterio\":\"El integrador protege la configuración; el cambio es de configuración del propio harness (modo directo) y reversible\",\"fuente\":\"packages/engine journey worktree integrate: «.valmen/config.yaml es un archivo que una jornada no commitea»\",\"reversion\":\"Quitar la clave time-zone de .valmen/config.yaml\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:08.139Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:00.159Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\",\"D-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:14.677Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:14.963Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:15.287Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:15.484Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:15.684Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:15.878Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:16.068Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
