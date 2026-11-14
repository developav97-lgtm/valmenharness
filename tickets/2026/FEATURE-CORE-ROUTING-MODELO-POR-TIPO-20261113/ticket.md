---
schema_version: 2
id: FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113
title: Modelo de fase por tipo de ticket y aviso del modelo del orquestador
type: FEATURE
module: CORE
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

# FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-MOD-001: El routing DEBE poder fijar el modelo de una fase por tipo de ticket
- R-MOD-003: La jornada DEBERÍA avisar cuando el modelo de la sesión orquestadora no es el del routing
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El routing DEBE poder fijar el modelo de una fase por tipo de ticket La jornada DEBERÍA avisar cuando el modelo de la sesión orquestadora no es el del routing
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: R-MOD-001 y R-MOD-003 de la spec `.valmen/features/corrida-liviana/spec/p3-modelo/spec.md`. (1) `.valmen/routing.yaml` admite una excepción por tipo de ticket para los cuatro roles de fase (`agent-analysis`, `agent-plan`, `agent-implementation`, `agent-verification`); `valmen journey brief`, `valmen resume`, `valmen perfiles`/`ver_perfiles` y el despacho desatendido resuelven el modelo de la fase con el tipo del ticket y dicen el origen («perfil …» o «excepción del tipo SYNC»). (2) `valmen journey next --wave` acepta el modelo que declara la sesión orquestadora y, si no es el del rol `orchestrator`, lo avisa en una línea con el modelo esperado, sin detener la ola. R-MOD-002 (subagente nuevo en implementación) queda en FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113, según `tickets.yaml` de la feature.
- Usuario o rol afectado: el PO que configura el routing (quiere Opus solo donde el tipo lo justifica, por ejemplo SYNC y SECURITY) y la sesión orquestadora que lanza subagentes con el alias del brief.
- Comportamiento actual: el modelo de una fase es el mismo para todos los tipos de ticket; la resolución no recibe el tipo (`rutasDelProyecto` solo admite `ejecutor` y `preset`). Ninguna salida de la corrida compara el modelo de la sesión orquestadora con el rol `orchestrator`.
- Comportamiento esperado: con `por-tipo:` declarado, un SYNC resuelve `agent-implementation` con la excepción y un BUGFIX con el perfil; sin `por-tipo:`, todas las salidas son idénticas a las de hoy. `journey next --wave --modelo-sesion claude-opus-5-5` con `orchestrator` en Sonnet imprime el aviso y la ola completa.

## Diagnóstico

- Memoria consultada (`buscar_memoria` «routing modelo por tipo de ticket excepción rol fase orchestrator aviso modelo sesión»): sin causa raíz previa. Precedentes citados: FEATURE-ADAPTER-CONTEXTO-FASES-SUBAGENTE-20261007 (`tickets/2026/FEATURE-ADAPTER-CONTEXTO-FASES-SUBAGENTE-20261007/ticket.md:55`, origen de `fasesDeSesion`) y FEATURE-MC-VISTA-MODELOS-EFECTIVOS-20261007 (`tickets/2026/FEATURE-MC-VISTA-MODELOS-EFECTIVOS-20261007/ticket.md:57`, el origen por fase que ya muestra la vista).
- Causa comprobada (con `ruta:línea`):
  - El formato no tiene dónde declarar el tipo: `analizarRouting` (`packages/adapter/src/routing.ts:928`) solo lee `preset` y `roles` (`packages/adapter/src/routing.ts:930`, `packages/adapter/src/routing.ts:937`) y el tipo `Routing` (`packages/adapter/src/routing.ts:842`) no tiene campo para excepciones.
  - La resolución no conoce el tipo: `resolveRouting` (`packages/adapter/src/routing.ts:993`) elige con la precedencia override → `playwright:` → perfil → preset → sistema (`packages/adapter/src/routing.ts:1029`), y `rutasDelProyecto` (`packages/adapter/src/routing.ts:1544`) solo recibe `ejecutor` y `preset`.
  - El tipo del ticket no viaja hasta la fase: `buildResumeContext` llama a `fasesDeSesion` con `cliente` y `estado` (`packages/engine/src/resume.ts:122`) aunque tiene `fields.type` a mano; `fasesDeSesion` (`packages/adapter/src/routing.ts:1286`) resuelve con `rutasDelProyecto(root, { ejecutor })` (`packages/adapter/src/routing.ts:1298`). El brief hereda esas fases (`packages/engine/src/journey-brief.ts:196`) y su «Modelo de tu fase».
  - El origen solo distingue fuente y perfil: `RouteSource` (`packages/adapter/src/routing.ts:849`) y `renderFases` (`packages/engine/src/resume.ts:216`) imprimen `perfil <id>` o la fuente; no hay forma de decir «excepción del tipo SYNC».
  - Las claves del YAML del harness son minúsculas: `parseConfig` exige `^[a-z][a-z0-9-]*$` (`packages/adapter/src/config.ts:42`), así que `SYNC:` como clave se rechaza; el tipo se declara en minúsculas (`sync:`) y se normaliza contra `TICKET_TYPES` (`packages/core/src/contract.ts:96`).
  - R-MOD-003: el rol `orchestrator` (`packages/adapter/src/routing.ts:96`) solo tiene de consumidor el chat de Mission Control; `journeyNextCommand` (`packages/cli/src/commands.ts:4407`) no recibe ningún modelo de sesión (banderas en `packages/cli/src/command-table.ts:353`) y no hay en el harness una bandera que declare el modelo de la sesión (búsqueda de `--modelo`/`modelo-sesion` en `packages/cli/src`, `packages/engine/src` y `packages/mcp/src`: sin resultados). El perfil vigente `claude-code-completo` pone `orchestrator` en `claude-sonnet-5-5` (`packages/adapter/src/routing.ts:521`).
- Hipótesis pendientes:
  - Ninguna sobre la causa. Por confirmar al implementar: que `parseYamlSubset` (`packages/core/src/yaml.ts:532`) lee un mapa de tres niveles (`por-tipo` → tipo → rol) igual que `profiles.yaml`; si no, la excepción admite la forma corta `rol: <modelo>` y se dice en el plan.
- Consumidores afectados:
  - Resuelven fases y cambian solo si hay `por-tipo:`: `fasesDeSesion` en `buildResumeContext` (`packages/engine/src/resume.ts:122`) → `valmen resume`, `reanudar_ticket` y `valmen journey brief` (`packages/engine/src/journey-brief.ts:196`); `valmen perfiles` (`packages/cli/src/setup.ts:438`) y `ver_perfiles` (`packages/mcp/src/tools.ts:2245`, `packages/mcp/src/tools.ts:3667`), que hoy no reciben ticket ni tipo; `GET /api/modelos/fases` (`packages/server/src/server.ts:1872`), que sigue sin tipo.
  - Despacho desatendido: `resolverModeloDeFase` y `resolverDespachoDeFase` (`packages/engine/src/journey-phases.ts:120`, `packages/engine/src/journey-phases.ts:138`), llamados desde `packages/engine/src/autonomous-run.ts:451` y `packages/engine/src/journey-preparation.ts:211`, `packages/engine/src/journey-preparation.ts:257`; sin el tipo, un SYNC desatendido correría con el modelo del perfil mientras su brief dice el de la excepción.
  - Escritores de `routing.yaml` que perderían la sección: `renderRouting` (`packages/adapter/src/routing.ts:1774`) solo escribe `preset` y `roles`; lo usan `routingFromForm` (`packages/server/src/routing.ts:329`), llamado por `PUT /api/routing` (`packages/server/src/server.ts:1796`), la vista previa (`packages/server/src/server.ts:2014`) y `valmen routing set/clear` (`packages/cli/src/setup.ts:292`, `packages/cli/src/setup.ts:364`), y `migrateRouting` (`packages/cli/src/commands.ts:815`). Guardar desde Mission Control borraría `por-tipo:` en silencio.
  - Pruebas que fijan lo actual y deben seguir verdes: el render y el parser inversos (`tests/routing.test.ts:405`), el consumidor no vacío de cada rol (`tests/routing.test.ts:130`), «Modelos por fase (cliente: claude)» y «perfil claude-code-completo» (`tests/mcp-server.test.ts:1888`, `tests/mcp-server.test.ts:1889`, `tests/next-step.test.ts:733`).
- Archivos y flujo investigados: `.valmen/routing.yaml` y `.valmen/profiles.yaml` (perfil `claude-code-completo` elegido para el proyecto y para `claude`) → `readProjectRouting` (`packages/adapter/src/routing.ts:1491`) → `rutasDelProyecto` → `resolveRouting` → `fasesDeSesion` → `buildResumeContext` → `renderFases` / `renderBriefDeSubagente` (`packages/engine/src/journey-brief.ts:165`); `journeyNextCommand` → `calcularOlaDeJornada` (`packages/engine/src/journey-wave.ts:193`) → `renderOlaDeJornada` (`packages/engine/src/journey-wave.ts:468`); skill `corrida-orquestada` (`.valmen/skills/corrida-orquestada/SKILL.md:18`), donde la sesión orquestadora pide la ola.
- Riesgos y compatibilidad: sin `por-tipo:` y sin `--modelo-sesion`, ninguna salida cambia (el campo nuevo de `Routing` solo aparece si se declara, y el origen nuevo es un campo opcional, no un valor nuevo de `RouteSource`, para no romper los `switch` de la vista ni el JSON de `/api/routing`). Riesgo principal: un escritor de `routing.yaml` que no conozca la sección la borra; se cubre haciendo que `renderRouting` la escriba y que `routingFromForm` reciba la declarada. Una excepción con un rol que no es de fase o un tipo inexistente se rechaza al leer, con el mismo criterio que un rol inexistente (`packages/adapter/src/routing.ts:947`). El aviso del orquestador es informativo: no cambia el código de salida.
- Impactos de sync, migración, Docker o despliegue: ninguno; es configuración del propio harness (`.valmen/routing.yaml`), sin migración de datos: un archivo sin la sección se lee igual.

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

- [ ] R-MOD-001: El routing DEBE poder fijar el modelo de una fase por tipo de ticket
- [ ] R-MOD-003: La jornada DEBERÍA avisar cuando el modelo de la sesión orquestadora no es el del routing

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
    "at": "2026-11-14T02:24:12.165Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:42.350Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde y cómo se declara la excepción por tipo de ticket en routing.yaml?\",\"eleccion\":\"Sección de primer nivel por-tipo: con el tipo en minúsculas (sync:) y debajo solo roles de fase agent-*; se normaliza contra TICKET_TYPES\",\"alternativas\":[\"clave por-tipo dentro de cada rol de roles:\",\"tipo en mayúsculas como clave\"],\"criterio\":\"Una excepción dentro de roles: obligaría a fijar el rol base y anularía el perfil; las claves del YAML del harness solo admiten minúsculas\",\"fuente\":\"packages/adapter/src/config.ts:42\",\"reversion\":\"Quitar la sección por-tipo: del archivo; sin ella la resolución es la de hoy\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:42.761Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo declara la sesión orquestadora su modelo para el aviso de R-MOD-003?\",\"eleccion\":\"Bandera opcional --modelo-sesion <id> en valmen journey next --wave; sin ella no se imprime aviso\",\"alternativas\":[\"variable de entorno\",\"leer el modelo del transcript del cliente\"],\"criterio\":\"No hay en el harness una forma de declarar el modelo de la sesión; journey next --wave es el comando con que la corrida arranca y se retoma; opcional y sin aviso por defecto conserva la salida actual\",\"fuente\":\"packages/cli/src/commands.ts:4407\",\"reversion\":\"Retirar la bandera; la ola no cambia\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:43.122Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿El despacho desatendido también aplica la excepción por tipo?\",\"eleccion\":\"Sí: resolverModeloDeFase y resolverDespachoDeFase reciben el tipo opcional del ticket que ya tienen sus llamadores\",\"alternativas\":[\"dejarlo fuera del alcance y documentar la divergencia\"],\"criterio\":\"Sin el tipo, un SYNC desatendido correría con otro modelo que el que dice su brief; es la opción que mantiene una sola resolución\",\"fuente\":\"packages/engine/src/journey-phases.ts:138\",\"reversion\":\"No pasar el tipo en los llamadores; vuelve al modelo del perfil\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:48.312Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
