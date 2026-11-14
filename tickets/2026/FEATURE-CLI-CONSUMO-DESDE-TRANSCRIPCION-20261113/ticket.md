---
schema_version: 2
id: FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113
title: El cierre lee el consumo de la transcripción del subagente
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

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; la aprueba la política por defecto del PO si da APPROVE (`valmen approve-by-authorization`), y un REVIEW lo decide el revisor (`valmen review-agent --record`). No es SECURITY, migración, despliegue ni riesgo alto. El PO ratifica D-001 a D-005 y esta aprobación con `valmen ratify` antes de cerrar.
- Alcance: R-MED-002 —el registro de fases guarda el subagente de cada fase y los cierres escriben una entrada con números por cada transcripción registrada; `manual:` solo sin transcripción utilizable, con el motivo en la nota—. Exclusiones: la duración de las fases y las filas `journey-phase`/`journey-phase-start` (R-MED-001, FEATURE-ENGINE-FASES-DURACION-REAL-20261113, que no se toca ni se reimplementa); la foto heurística de `guardarFotoEnTicket` (`packages/server/src/timeline.ts:1379`), que no cambia; el esquema de `## Consumo de IA`; una herramienta MCP nueva para registrar la transcripción (el orquestador usa el CLI); los `manual:` ya escritos, que son append-only.
- Decisiones del agente: D-001 (fila `kind: "journey-phase-transcript"` en `fases.jsonl`), D-002 (`valmen delegation transcript`, lo corre el orquestador), D-003 (una transcripción inutilizable se omite y se dice), D-004 (solo la referencia, sin ruta absoluta), D-005 (el brief deja de pedir el `manual:` al subagente).
- Responsables: implementación, el agente con el modelo de la fase (perfil `claude-code-completo`, claude-sonnet-5-5); pruebas del responsable y ratificación, el PO.
- Dependencias: ninguna de código. La rama parte de `90bbe978`, anterior a la integración de FEATURE-ENGINE-FASES-DURACION-REAL-20261113; al integrar puede haber conflicto textual en `packages/cli/src/delegation.ts` (`runDelegation`), `packages/cli/src/command-table.ts` (subcomandos de `delegation`) y la ayuda de `packages/cli/src/main.ts`, donde aquel ticket agregó `delegation start`: las dos entradas conviven.
- Pruebas existentes que el plan cambia a propósito (regla de pruebas en rojo):
  - `tests/journey-brief-comandos.test.ts:75` — la secuencia de `approved` lista `valmen add-ai-usage --id ${ID} --source <origen>:<referencia> --confidence <high|medium|low>`; R-MED-002 y D-005 quitan ese comando del brief de implementación, así que la línea se quita de la lista esperada. Es el único cambio a una prueba existente.
  - Cualquier otra prueba existente que se ponga en rojo detiene la implementación y se reporta en el ticket.
- Pruebas existentes que fijan lo que se conserva y no se editan: `tests/delegation.test.ts:450` (sin transcripción registrada el cierre delegado sigue escribiendo `manual:sesión de Claude Code por delegación`), `tests/approve-close-shortcut.test.ts:313` (C16: `valmen close` sin `--source` ni consumo se detiene) y `:354` (la foto de sesiones antes de cerrar deja una sola entrada `claude:`), `tests/consumo-transcripcion.test.ts:227-496` (lectura de una transcripción, regla de sesión única), `tests/cierre-consumo.test.ts:109-240`, `tests/cli-tabla-comandos.test.ts` (banderas declaradas por subcomando).
- Consumidores cuyo comportamiento cambia (compatibilidad hacia atrás):
  - `guardarConsumoDeSesiones` (`packages/cli/src/commands.ts:2205-2212`): antes de la foto llama a `guardarConsumoDeFases`; sin filas `journey-phase-transcript` del ticket devuelve exactamente lo mismo que hoy. Lo heredan sin tocarse `valmen close` (`packages/cli/src/ceremony.ts:540`), `close-attempt` (`packages/cli/src/main.ts:1208`), `valmen transition --to closed` (`main.ts:1366`), `preparar_cierre` (`packages/mcp/src/tools.ts:3617`) y `mover_ticket` a `closed` (`tools.ts:3726`).
  - `closeDelegated` (`packages/cli/src/delegation.ts:432-590`) y `cerrar_ticket_delegado` (`tools.ts:3540-3567`): llaman a `guardarConsumoDeFases` antes de `cerrarConQaDelPo`; el `manual:` por defecto conserva su fuente (`delegation.ts:572`) y su nota pasa a decir que no hubo transcripción utilizable en el registro de fases, con el motivo de cada omitida. `--usage-source` explícito se respeta igual que hoy.
  - `leerFases` (`packages/engine/src/journey-phases.ts:89-117`): sin cambio de código ni de resultado; la fila nueva no pasa su filtro de `kind` (`journey-phases.ts:97`). Lo mismo para las marcas `journey-phase-start` de FEATURE-ENGINE-FASES-DURACION-REAL-20261113, que leen solo su propia clase.
  - Brief de subagente (`packages/engine/src/journey-brief.ts:345` y `:372`): la fase de implementación deja de listar `add-ai-usage` y el contrato de entrega dice que el consumo lo registra el orquestador con `valmen delegation transcript` y lo lee el cierre.
  - `runDelegation` (`packages/cli/src/delegation.ts:659-720`) y `COMANDOS.delegation` (`packages/cli/src/command-table.ts:307`): subcomando nuevo; `grant`, `advance`, `status`, `next`, `finish` y `close` no cambian.
  - Skills `.valmen/skills/corrida-orquestada/SKILL.md` y `.valmen/skills/corrida-delegada/SKILL.md:26`: el orquestador corre `valmen delegation transcript` al recibir el `agentId` de cada subagente; se proyectan con `valmen sync`.
- Pasos ordenados:
  1. Pruebas primero, en rojo: `tests/consumo-desde-fases.test.ts` con un proyecto temporal (`writeFixtureTicket`, `tests/helpers/fixtures.ts`), un `home` temporal con transcripciones de fixture en `<home>/.claude/projects/<p>/<madre>/subagents/agent-<id>.jsonl` (mensajes con `message.id` y `usage`, como `tests/consumo-transcripcion.test.ts`), y `closeDelegated` con `deps` falsos como `tests/delegation.test.ts:400-430`. Casos de C1–C14. Se observan en rojo antes del paso 2. (C1–C14)
  2. `packages/engine/src/phase-transcripts.ts` (nuevo, exportado desde `packages/engine/src/index.ts`): `registrarTranscripcionDeFase(root, { ticketId, fase, subagentId?, transcript?, home? })` valida la fase (`analysis|plan|implementation`), resuelve con `resolveSubagentTranscript` (`packages/engine/src/transcript-usage.ts:168`) y anexa `{kind: "journey-phase-transcript", version: 1, ticketId, fase, subagente: <madre>/agent-<id>, registradoEn}` a `fasesPath(root)`; `transcripcionesDeFase(root, ticketId)` lee solo esa clase y deduplica por `subagente`; `guardarConsumoDeFases(paths, ticketId, { home?, now? })` llama a `addAiUsage({ subagentId, confidence: "high", home })` (`packages/engine/src/append.ts:463`) por cada subagente cuya referencia el ticket no tenga ya como `session_reference`, y devuelve `{ entradas, omitidas: [{ subagente, motivo }] }` sin propagar el error de una omitida (sesión con números en otro ticket, transcripción que ya no existe). (C1–C5, C8–C12)
  3. `packages/cli/src/delegation.ts` `runDelegation` (`:659`): subcomando `delegation transcript --id <ID> --phase <fase> (--subagent-id <id> | --transcript <ruta>)`, despachado antes de `resolveDelegation` como `advance --phase`, sin pedir delegación; responde una línea con la referencia registrada. `packages/cli/src/command-table.ts:307` declara sus banderas y la ayuda de `packages/cli/src/main.ts` (bloque de `delegation`, `:495-515`) lo documenta. (C1–C4)
  4. Cierres: `guardarConsumoDeSesiones` (`packages/cli/src/commands.ts:2205`) llama primero a `guardarConsumoDeFases` y antepone su resumen al de la foto; `closeDelegated` (`packages/cli/src/delegation.ts:432`) la llama antes de `cerrarConQaDelPo` (`:566`) con `deps.home` (nuevo campo opcional de `DelegationDeps`, `delegation.ts:74`) y arma la nota del `manual:` por defecto con las omitidas. (C6–C13)
  5. `packages/engine/src/journey-brief.ts`: quita el comando `add-ai-usage` de la fase de implementación (`:345`) y reescribe la línea del contrato (`:372`). `.valmen/skills/corrida-orquestada/SKILL.md` y `.valmen/skills/corrida-delegada/SKILL.md:26`: el paso del orquestador; `valmen sync` regenera la proyección. (C15, C16)
  6. Regresión de lo tocado, sin editar pruebas salvo la declarada: `npx vitest run tests/delegation.test.ts tests/approve-close-shortcut.test.ts tests/consumo-transcripcion.test.ts tests/cierre-consumo.test.ts tests/cli-tabla-comandos.test.ts tests/journey-brief-comandos.test.ts tests/fases-duracion-real.test.ts` (C17, C18; `tests/fases-duracion-real.test.ts` solo existe tras integrar la rama de R-MED-001 y se corre si está). Después `npx tsc --build tsconfig.build.json` (C19), `npx eslint` y `npx prettier --check` sobre los archivos tocados, y `valmen secrets` antes del commit.
- Pseudocódigo del cierre:
  ```text
  guardarConsumoDeFases(paths, ticketId, opts):
    ya = session_reference de las entradas de "Consumo de IA" del ticket
    para cada subagente en transcripcionesDeFase(root, ticketId) (único):
      si subagente en ya: seguir
      intentar addAiUsage({ subagentId: id(subagente), confidence: high, home })
        → entradas += 1
      si falla: omitidas += { subagente, motivo del error }
    devolver { entradas, omitidas }

  closeDelegated(...):
    fases = guardarConsumoDeFases(...)
    cerrarConQaDelPo(..., usageSource por defecto manual:…, notes por defecto =
      "Sin transcripción utilizable en el registro de fases" + motivos de fases.omitidas)
  ```
- Impactos declarados: ninguno de sincronización, migración ni contenedores; `fases.jsonl` es un archivo local append-only del harness y no se construye ni publica ninguna imagen.
- Tamaño previsto: unas 480 líneas (170 de producción, 310 de pruebas), 19 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Entrega prevista: desde la raíz del worktree, `npm run build` y `npx vitest run tests/consumo-desde-fases.test.ts` en verde, más la regresión del paso 6. Validación manual del PO: tras la próxima corrida orquestada, el orquestador corre `valmen delegation transcript --id <ID> --phase implementation --subagent-id <agentId>`; al cerrar el ticket, `## Consumo de IA` trae una entrada `claude:<madre>/agent-<id>` con números por cada subagente registrado y ninguna `manual:`.
- Rollback (obligatorio): revertir el commit de implementación con `git revert`. Las filas `journey-phase-transcript` ya escritas quedan en `fases.jsonl` sin efecto (ningún lector las ve sin el código), y las entradas de consumo ya anexadas son válidas con el esquema de siempre.

## Criterios de aceptación

- [x] C1: `valmen delegation transcript --id <ID> --phase implementation --subagent-id <id>` anexa a `fases.jsonl` una fila `journey-phase-transcript` con la referencia `<madre>/agent-<id>`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C2: La fila de transcripción no contiene la ruta absoluta del archivo
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C3: `delegation transcript` con un subagente sin transcripción sale con código distinto de cero sin escribir `fases.jsonl`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C4: `delegation transcript` con una fase que no es «analysis|plan|implementation» sale con código distinto de cero sin escribir `fases.jsonl`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C5: Con filas de transcripción en el archivo, `leerFases` devuelve las mismas filas que sin ellas
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C6: (R-MED-002) Con tres subagentes registrados, `valmen close` deja tres entradas `claude:<madre>/agent-<id>` con `total_tokens`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C7: (R-MED-002) Con tres subagentes registrados, `valmen close` no deja ninguna entrada `manual:`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C8: (R-MED-002) Con tres subagentes registrados, `delegation close` deja tres entradas `claude:<madre>/agent-<id>` con `total_tokens`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C9: (R-MED-002) Con tres subagentes registrados, `delegation close` no deja ninguna entrada `manual:`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C10: Un subagente registrado en dos fases deja una sola entrada de consumo
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C11: Guardar el consumo dos veces sobre el mismo ticket no duplica las entradas de las transcripciones
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C12: La salida del guardado nombra al subagente con números en otro ticket, sin cargarlo a este
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C13: Sin transcripción registrada, `delegation close` escribe el `manual:` con una nota que dice que no hubo transcripción en el registro de fases
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C14: Una transcripción registrada que ya no existe en disco no detiene `delegation close`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C15: El brief de un ticket en approved no lista `valmen add-ai-usage`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C16: El contrato de entrega del brief nombra `valmen delegation transcript`
      <!-- test: npx vitest run tests/consumo-desde-fases.test.ts -->
- [x] C17: Las pruebas existentes del cierre delegado, del cierre corto, del consumo leído de transcripción, del consumo exigido al cierre siguen en verde
      <!-- test: npx vitest run tests/delegation.test.ts tests/approve-close-shortcut.test.ts tests/consumo-transcripcion.test.ts tests/cierre-consumo.test.ts -->
- [x] C18: Las pruebas existentes de `cli-tabla-comandos` con `journey-brief-comandos` siguen en verde
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts tests/journey-brief-comandos.test.ts -->
- [x] C19: El monorepo compila sin errores de tipos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/phase-transcripts.ts` (nuevo, exportado desde el índice del motor): `registrarTranscripcionDeFase` anexa la fila `journey-phase-transcript` (solo la referencia `<madre>/agent-<id>`) a `fases.jsonl`; `transcripcionesDeFase` la lee sin repetir; `guardarConsumoDeFases` llama a `addAiUsage` por subagente aún no guardado y devuelve `{ entradas, omitidas }` sin propagar el error de una omitida.
- `packages/cli/src/delegation.ts`: subcomando `delegation transcript` (sin delegación, como `start`), `DelegationDeps.home` opcional y `closeDelegated` guarda el consumo de las fases antes de `cerrarConQaDelPo`; la nota del `manual:` por defecto dice que no hubo transcripción utilizable en el registro de fases y cita los motivos de las omitidas. Banderas en `command-table.ts` y ayuda en `main.ts`.
- `packages/cli/src/commands.ts`: `guardarConsumoDeSesiones` llama primero a `guardarConsumoDeFases` (lo heredan `valmen close`, `close-attempt`, la transición a closed y las herramientas MCP de cierre).
- `packages/engine/src/journey-brief.ts`: la fase de implementación deja de listar `add-ai-usage` y el contrato dice que el orquestador registra la transcripción.
- Skills `corrida-orquestada` (con su referencia `subagentes-por-fase.md`) y `corrida-delegada` en el catálogo `skills/`, proyectadas con `valmen sync`. Aviso: `corrida-orquestada` ya pasaba del presupuesto de 6 500 B antes de este cambio (6 574 B proyectados) y ahora queda en 6 641 B; recortarla es del catálogo.
- Única prueba existente editada, la que el plan declara: `tests/journey-brief-comandos.test.ts` (se quita la línea de `add-ai-usage` de la secuencia de `approved`).
- Prueba nueva: `tests/consumo-desde-fases.test.ts` (14 casos, C1–C16). Se observó en rojo (12 de 14 fallaban) antes de implementar.

## Pruebas

Directorio de ejecución: la raíz del repositorio (`/Users/juanandrade/Desktop/ValmenHarness`, tras integrar la rama). Ambiente: Node 24, `npm install` hecho, `npm run build` para el CLI.

Comandos y resultado esperado (todo en verde):

- `npx vitest run tests/consumo-desde-fases.test.ts` — 14 de 14 (C1–C16).
- `npx vitest run tests/delegation.test.ts tests/approve-close-shortcut.test.ts tests/consumo-transcripcion.test.ts tests/cierre-consumo.test.ts` — C17.
- `npx vitest run tests/cli-tabla-comandos.test.ts tests/journey-brief-comandos.test.ts` — C18.
- `npx tsc --build tsconfig.build.json` — sin errores (C19).

Corridos en el worktree: la regresión del paso 6 (7 archivos, 111 de 111 en verde, con `fases-duracion-real`), `tsc`, `eslint` y `prettier` sobre los archivos tocados.

Validación manual del PO: en la próxima corrida orquestada, el orquestador corre `valmen delegation transcript --id <ID> --phase implementation --subagent-id <agentId>` por cada subagente; al cerrar el ticket, `## Consumo de IA` trae una entrada `claude:<madre>/agent-<id>` con números por subagente y ninguna `manual:`.

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/consumo-desde-fases.test.ts 14/14; suite completa del sprint S1 (6201 pasan, 2 conocidas vencidas por fecha); E2E de la feature 10/10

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
    "description": "Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.",
    "reference": "commit:a8c2f5a4c26bdc34888b622c4af24a364a285baa",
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
    "description": "tests/consumo-desde-fases.test.ts 14/14; suite completa del sprint S1 (6201 pasan, 2 conocidas vencidas por fecha); E2E de la feature 10/10",
    "reference": "worktree:sha256:01e6e01867de7c9612d4320809c1a87327cfc741e96d5d0decc4b021c3ad178f",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/phase-transcripts.ts",
      "packages/cli/src/delegation.ts",
      "packages/engine/src/journey-brief.ts"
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
    "technical_summary": "Fila journey-phase-transcript en fases.jsonl, comando valmen delegation transcript y cierre que lee el consumo de la transcripción registrada; manual: queda como respaldo.",
    "functional_summary": "El consumo de IA de un ticket sale de la transcripción de cada subagente, con números, en lugar de una entrada manual sin cifras.",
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
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a2280ca8319116cd1",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a2280ca8319116cd1, leído de su transcripción. claude-opus-5-5: entrada 130, escritura de caché 352576, lectura de caché 8561220, salida 38892. El total incluye la caché leída.",
    "input_tokens": 352706,
    "output_tokens": 38892,
    "total_tokens": 8952818,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a2280ca8319116cd1",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a7ea8650e1523b157",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a7ea8650e1523b157, leído de su transcripción. claude-sonnet-5-5: entrada 78, escritura de caché 174752, lectura de caché 5432278, salida 29097. El total incluye la caché leída.",
    "input_tokens": 174830,
    "output_tokens": 29097,
    "total_tokens": 5636205,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a7ea8650e1523b157",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T03:27:44.449Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde guarda el registro de fases la transcripción del subagente?\",\"eleccion\":\"Una fila nueva kind journey-phase-transcript en .valmen/journeys/fases.jsonl, con ticketId, fase, subagente (<madre>/agent-<id>) y registradoEn\",\"alternativas\":[\"campo opcional en RegistroDeFase\",\"archivo aparte\"],\"criterio\":\"leerFases filtra por kind y FEATURE-ENGINE-FASES-DURACION-REAL-20261113 ya modificó RegistroDeFase: otra clase de fila no lo contradice ni choca con su interfaz\",\"fuente\":\"packages/engine/src/journey-phases.ts:97\",\"reversion\":\"revertir el commit; las filas nuevas quedan ignoradas por leerFases\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T03:27:44.839Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Quién registra la transcripción de cada fase y con qué comando?\",\"eleccion\":\"El orquestador, con valmen delegation transcript --id <ID> --phase analysis|plan|implementation --subagent-id <agentId>, sin pedir delegación, como delegation start\",\"alternativas\":[\"el subagente al terminar\",\"deducirla al cerrar por heurística\"],\"criterio\":\"solo el orquestador recibe el agentId del subagente; la heurística ya existe y deja manual:\",\"fuente\":\"packages/engine/src/journey-brief.ts:372\",\"reversion\":\"revertir el commit; el subcomando desaparece y add-ai-usage --subagent-id sigue disponible\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T03:27:45.197Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué hace el cierre con una transcripción registrada que no se puede usar (ya con números en otro ticket o borrada)?\",\"eleccion\":\"La omite, lo dice en la salida y, si el bloque queda vacío, el manual: por defecto nombra el motivo\",\"alternativas\":[\"fallar el cierre\",\"escribirla sin números\"],\"criterio\":\"R-CTRL-005 prohíbe cargar una sesión a dos tickets y fallar el cierre por otro ticket castiga a este; opción conservadora y reversible\",\"fuente\":\"packages/server/src/timeline.ts:1379\",\"reversion\":\"revertir el commit\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T03:27:45.557Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿La fila guarda la ruta absoluta de la transcripción?\",\"eleccion\":\"No: solo la referencia <madre>/agent-<id>; la ruta se resuelve al cerrar con resolveSubagentTranscript\",\"alternativas\":[\"ruta absoluta\",\"ambas\"],\"criterio\":\"fases.jsonl está versionado y una ruta absoluta lleva la carpeta del usuario; el id ya resuelve una única transcripción\",\"fuente\":\"packages/engine/src/transcript-usage.ts:168-223\",\"reversion\":\"revertir el commit\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T03:27:45.916Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿El subagente sigue registrando su consumo manual: antes de awaiting_user_tests?\",\"eleccion\":\"No: el brief deja de listar add-ai-usage en la implementación y el contrato dice que lo registra el orquestador con delegation transcript\",\"alternativas\":[\"mantener el manual: del subagente\"],\"criterio\":\"el escenario de R-MED-002 pide ninguna entrada manual: y el bloque es append-only; el motor no exige consumo antes de closed\",\"fuente\":\"packages/engine/src/journey-brief.ts:345\",\"reversion\":\"revertir el commit; el brief vuelve a pedir el manual:\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T03:29:25.731Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T03:35:17.581Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:7f1239cefe90d07d9be1d2883acf26fc6e56f56281537552c4f7bf850c0dc665\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113-plan-1\",\"receiptStateHash\":\"sha256:6dba6e56fdca78fd8ea18b0eeb93cf0f0c801abcfefcde1998647f128aa2330a\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T03:35:18.036Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:7f1239cefe90d07d9be1d2883acf26fc6e56f56281537552c4f7bf850c0dc665."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T03:35:18.036Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T03:38:26.855Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T03:42:19.377Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T03:43:06.890Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":606,\"borradas\":10,\"total\":616,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/delegation.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-brief.ts\",\"packages/engine/src/phase-transcripts.ts\",\"skills/corrida-delegada/SKILL.md\",\"skills/corrida-orquestada/SKILL.md\",\"skills/corrida-orquestada/referencias/subagentes-por-fase.md\",\"tests/consumo-desde-fases.test.ts\",\"tests/journey-brief-comandos.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T04:02:07.761Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:55.890Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:43.507Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"EVENT-009\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:44.083Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:44.303Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:44.498Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:44.731Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:45.024Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:45.213Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:45.395Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:45.580Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-13",
    "at": "2026-11-14T04:48:45.765Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
