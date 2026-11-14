---
schema_version: 2
id: FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113
title: El cierre lee el consumo de la transcripción del subagente
type: FEATURE
module: CLI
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

# FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-MED-002: El cierre DEBE leer el consumo de la transcripción del subagente cuando existe
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El cierre DEBE leer el consumo de la transcripción del subagente cuando existe
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Modo de trabajo: harness completo. Motivo: funcionalidad nueva que toca el motor (registro de fases), el CLI (cierre y delegación) y el brief del subagente (EST-008).
- Alcance: R-MED-002. El registro de fases (`.valmen/journeys/fases.jsonl`) conoce la transcripción del subagente que hizo cada fase de un ticket, y los cierres (`valmen close`, `delegation close`/`cerrar_ticket_delegado` y los demás que pasan por `guardarConsumoDeSesiones`) escriben en `## Consumo de IA` una entrada con los números de cada transcripción conocida. `manual:` queda solo cuando no hay transcripción utilizable, y la nota dice por qué. Fuera: la duración de las fases (R-MED-001, FEATURE-ENGINE-FASES-DURACION-REAL-20261113), la foto heurística de la línea de tiempo (no cambia) y el esquema del bloque de consumo (no cambia).
- Usuario o rol afectado: el PO que audita cuánto costó cada ticket de una corrida orquestada o delegada, y el orquestador que hoy registra a mano cada subagente.
- Comportamiento actual: el subagente de implementación escribe `manual:` sin números porque el brief se lo pide; el cierre delegado agrega otro `manual:` si el bloque está vacío; los números reales solo aparecen si el orquestador corre a mano `add-ai-usage --subagent-id` por cada subagente.
- Comportamiento esperado: el orquestador registra una vez, por fase, el identificador del subagente que la hizo; al cerrar, cada subagente registrado deja una entrada `claude:<madre>/agent-<id>` con sus números, sin `manual:`. Sin transcripción registrada o legible, el cierre sigue con `manual:` y la nota lo dice.

## Diagnóstico

- Memoria consultada (`buscar_memoria` «consumo de IA desde transcripción del subagente en el cierre add-ai-usage --transcript»): precedentes FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101 (lectura de una transcripción en `add-ai-usage`, fórmula uniforme del total; `tickets/2026/FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101/ticket.md:54`) e IMPROVEMENT-ENGINE-CONSUMO-SUBAGENTES-POR-TICKET-20261009 (la foto separa un subagente que escribió el registro de un solo ticket). Este ticket los reutiliza: no hay un lector nuevo de transcripciones.
- Causa comprobada (con `ruta:línea`):
  1. El registro de fases no guarda la transcripción. `RegistroDeFase` (`packages/engine/src/journey-phases.ts:31-50`) trae ticket, fase, ejecutor, modelo, esfuerzo, duración y resultado, pero ningún identificador de subagente ni ruta de transcripción; `leerFases` (`journey-phases.ts:89-117`) solo lee filas `kind: "journey-phase"`. Ningún cierre puede saber qué transcripción es de qué fase.
  2. El cierre delegado no lee ninguna transcripción. `closeDelegated` (`packages/cli/src/delegation.ts:432`) llama a `cerrarConQaDelPo` con `usageSource` por defecto `manual:sesión de Claude Code por delegación <DEL>` y la nota «sin números por ticket» (`delegation.ts:571-578`); `cerrarConQaDelPo` escribe ese `manual:` si el bloque está vacío (`packages/cli/src/ceremony.ts:341-354`) y pasa a `closed` con la transición del motor, no con la del CLI, así que tampoco corre la foto de `packages/cli/src/main.ts:1364-1367`. `cerrar_ticket_delegado` (`packages/mcp/src/tools.ts:3540-3567`) delega en la misma función.
  3. `valmen close` (`packages/cli/src/ceremony.ts:538-540`) y los demás cierres (`close-attempt` en `main.ts:1208`, transición a `closed` en `main.ts:1364-1367`, `preparar_cierre` en `tools.ts:3617`, `mover_ticket` en `tools.ts:3724-3727`) llaman a `guardarConsumoDeSesiones` (`packages/cli/src/commands.ts:2205-2212`), que solo toma la foto heurística `guardarFotoEnTicket` (`packages/server/src/timeline.ts:1379`): separa un subagente únicamente si escribió el registro de un solo ticket (`packages/server/src/claude.ts:868-876`) y si su madre no quedó ya contada (`claude.ts:868`, `timeline.ts:1389`). No consulta el registro de fases.
  4. El brief le pide al subagente el `manual:`. `contratoDeEntrega` (`packages/engine/src/journey-brief.ts:372`) dice «con los números de la sesión o `manual:` sin números si no los expone», y la fase de implementación lista `valmen add-ai-usage --id <ID> --source <origen>:<referencia>` (`journey-brief.ts:345`). Un subagente no conoce su propio `agentId`; solo el orquestador lo recibe al terminar el subagente.
  5. Reproducción con datos reales: de los tickets de las features cerradas el 2026-11-09 y 2026-11-10 (por ejemplo `tickets/2026/FEATURE-CORE-SUITE-PROYECTO-20261109/ticket.md`, bloque `## Consumo de IA`) cada uno tiene una entrada `manual:subagente-implementacion-sonnet` (`confidence: low`, sin números) más dos o cuatro `claude:<madre>/agent-<id>` que el orquestador agregó a mano con `--subagent-id`; los cuatro tickets en `awaiting_user_tests` del 2026-11-13 (FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113, FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113, IMPROVEMENT-GATE-ANALYSIS-PLAN-MISMO-ESTADO-20261113, IMPROVEMENT-GATE-REINTENTO-FALLO-AMBIENTE-20261113) tienen solo el `manual:`. En todo el registro hay 243 tickets cerrados con alguna entrada `manual:`.
- Hipótesis pendientes:
  1. Abierta, no bloquea: el `agentId` que el cliente devuelve al orquestador es el mismo `<id>` de `agent-<id>.jsonl`. Así lo usan las 77 entradas `claude:<madre>/agent-<id>` del registro registradas con `--subagent-id` (`packages/engine/src/transcript-usage.ts:168-223` las resuelve por ese id), así que se toma como comprobada por uso; la prueba usa transcripciones de fixture.
- Consumidores afectados:
  - `packages/engine/src/journey-phases.ts:31-117` — no cambia: la fila nueva es de otra clase (`kind: "journey-phase-transcript"`) y `leerFases` la ignora por su filtro de `kind` (`journey-phases.ts:97`). FEATURE-ENGINE-FASES-DURACION-REAL-20261113 agrega a ese archivo filas `journey-phase` con campos opcionales y filas `journey-phase-start` que también se filtran por `kind`; las tres clases conviven sin que ninguna lectura vea la de otra.
  - `packages/cli/src/commands.ts:2205-2212` (`guardarConsumoDeSesiones`) — cambia: antes de la foto, registra las transcripciones de fase del ticket. Llamadores que heredan el cambio sin tocarse: `main.ts:1208`, `main.ts:1366`, `ceremony.ts:540`, `tools.ts:3617`, `tools.ts:3726`, y `packages/server/src/server.ts` (foto desde Mission Control, a través de `guardarFotoEnTicket` directamente: no cambia).
  - `packages/cli/src/delegation.ts:432-590` (`closeDelegated`) — cambia: lee las transcripciones de fase antes de `cerrarConQaDelPo`; el `manual:` por defecto se conserva (misma fuente) con una nota que dice que no había transcripción utilizable. `cerrar_ticket_delegado` (`tools.ts:3540-3567`) hereda el cambio.
  - `packages/cli/src/delegation.ts:659-720` (`runDelegation`), `packages/cli/src/command-table.ts:307-330` y la ayuda de `main.ts` — subcomando nuevo `delegation transcript`.
  - `packages/engine/src/journey-brief.ts:345` y `:372` — cambian: la fase de implementación deja de listar `add-ai-usage` y el contrato dice que el consumo lo registra el orquestador.
  - `.valmen/skills/corrida-orquestada/SKILL.md` y `.valmen/skills/corrida-delegada/SKILL.md:26` — el orquestador registra el subagente de cada fase; se proyectan con `valmen sync`.
  - Pruebas existentes que fijan el comportamiento que cambia a propósito: `tests/journey-brief-comandos.test.ts:75` (lista `valmen add-ai-usage …` en la fase de implementación).
  - Pruebas existentes que fijan lo que se conserva: `tests/delegation.test.ts:450` (sin transcripción registrada, el cierre delegado escribe `manual:sesión de Claude Code por delegación`), `tests/approve-close-shortcut.test.ts:313` (C16: `valmen close` sin `--source` ni consumo se detiene) y `:354` (la foto de sesiones antes de cerrar), `tests/consumo-transcripcion.test.ts:227-496` (lectura de transcripción y regla de sesión única), `tests/cierre-consumo.test.ts:109-240`.
- Archivos y flujo investigados: `add-ai-usage --subagent-id` (`main.ts:1225-1247`) → `addAiUsage` (`packages/engine/src/append.ts:463`) → `derivadoDeTranscripcion` (`append.ts:416-461`) → `resolveSubagentTranscript` (`transcript-usage.ts:168-223`) y `usageFromTranscript`; regla de sesión única `sessionNumbersOwner` (`append.ts:367`). Cierre: `closeCommand` (`ceremony.ts:484-590`) y `closeDelegated` → `cerrarConQaDelPo` (`ceremony.ts:244-375`). Foto: `guardarFotoEnTicket` (`timeline.ts:1379-1510`) con deduplicación por `session_reference` (`sesionesRegistradas`, `timeline.ts:1518`).
- Riesgos y compatibilidad:
  - `fases.jsonl` está versionado y lo escriben dos tickets de la misma feature; la clase de fila nueva evita tocar `RegistroDeFase`, que FEATURE-ENGINE-FASES-DURACION-REAL-20261113 modificó, y el subcomando nuevo sigue el patrón de su `delegation start` (sin delegación, con `--id` y `--phase`). Al integrar puede haber conflicto textual en `delegation.ts`, `command-table.ts` y `main.ts`; ninguno de comportamiento.
  - La fila guarda solo la referencia `<madre>/agent-<id>`, no la ruta absoluta: el archivo versionado no lleva la carpeta del usuario.
  - Entradas append-only: una transcripción ya registrada en el ticket (misma `session_reference`) no se repite; una con números en otro ticket se omite y se dice (R-CTRL-005), en vez de fallar el cierre.
  - La foto heurística sigue igual y deduplica por `session_reference`, así que un subagente leído de la fase no se cuenta dos veces si la foto también lo separa.
  - Un ticket ya cerrado no se reescribe; los `manual:` ya escritos quedan.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es el propio harness: no toca sincronización, migraciones, contenedores ni despliegue, y el esquema de `## Consumo de IA` no cambia.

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

- [ ] R-MED-002: El cierre DEBE leer el consumo de la transcripción del subagente cuando existe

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
    "at": "2026-11-14T02:24:12.545Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:26:00.489Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
