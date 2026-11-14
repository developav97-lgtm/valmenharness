---
schema_version: 2
id: FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113
title: Carril único de pruebas pesadas y tope de subagentes simultáneos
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

# FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-CAR-001: El motor DEBE serializar los comandos de prueba pesados entre worktrees
- R-CAR-003: La corrida orquestada DEBE respetar el tope de subagentes simultáneos del proyecto
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El motor DEBE serializar los comandos de prueba pesados entre worktrees La corrida orquestada DEBE respetar el tope de subagentes simultáneos del proyecto
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: dos reglas de la spec `p1-carril` (`.valmen/features/corrida-liviana/spec/p1-carril/spec.md`). R-CAR-001: los comandos de prueba que el proyecto declare pesados en una clave nueva `test-lane` de `.valmen/config.yaml` (prefijos, como `test-commands`) corren de a uno en toda la máquina; el gate `qa-mechanical` y un comando nuevo `valmen test-lane run -- <comando>` toman el mismo candado, que vive fuera del worktree, se libera solo si su proceso ya no existe, y el recibo anota los milisegundos de espera. R-CAR-003: `valmen journey next --wave` no entrega más tickets que el tope del proyecto; sin tope declarado, 2 con menos de 16 GB de memoria y 3 desde 16 GB, y dice de dónde sale; la skill `corrida-orquestada` deja de fijar el número. R-CAR-002 (reintento por ambiente) es de IMPROVEMENT-GATE-REINTENTO-FALLO-AMBIENTE-20261113 y queda fuera.
- Usuario o rol afectado: la sesión orquestadora y sus subagentes en worktrees paralelos (cada uno corre su `valmen gate qa-mechanical`), y el PO, que hoy ve colgarse la máquina cuando dos suites o dos `docker compose run` coinciden.
- Comportamiento actual: cada gate corre sus comandos en cuanto se lo pide, sin coordinar con otros worktrees; la ola entrega hasta 3 tickets por una constante fija, sin mirar la memoria de la máquina ni la política del proyecto.
- Comportamiento esperado: los comandos pesados esperan su turno en un carril único de la máquina y el recibo dice cuánto esperaron; un proyecto sin `test-lane` sigue exactamente como hoy; la ola recorta al tope declarado o derivado de la memoria y lo explica.

## Diagnóstico

- Memoria consultada: `buscar_memoria` con «candado docker serializar pruebas entre worktrees max-concurrent subagentes simultáneos» devolvió AP-003/008/012/013/014 (compuertas) y tickets cerrados de la ola y de la skill (FEATURE-ENGINE-JORNADA-OLA-20261008, FEATURE-ADAPTER-SKILL-CORRIDA-ORQUESTADA-20261008, DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101); ninguno resuelve un carril de pruebas ni un tope por memoria. FEATURE-ENGINE-JORNADA-OLA-20261008 es el origen de la constante de 3.
- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto con síntoma.
  - R-CAR-001: el gate corre cada comando con `spawnSync` directo en `runCommandCheck` (`packages/gate-command/src/command.ts:291-364`), llamado desde `correrGrupo` (`:456`) y `evaluateWithCommands` (`:484-552`), y este desde `evaluateGateBase` (`packages/engine/src/evaluators.ts:290`), que invoca `runGate` (`packages/engine/src/gate.ts:528`, evaluación en `:999`; la preparación `runTestSetup` corre antes en `:900`, también con `runCommandCheck`, `packages/engine/src/test-setup.ts:19-36`). No hay ningún candado entre procesos en ese camino. El único candado del motor es `MutationLock` (`packages/core/src/fs.ts:161-240`), que se rinde a ~1 s y vive en el directorio de tickets (dentro del worktree), así que no sirve: cada worktree tendría el suyo. `machine-capacity.ts` (`packages/engine/src/machine-capacity.ts:68-69`, `:148`) ya guarda estado de máquina en `~/.valmen/` y comprueba pids con `process.kill(pid, 0)`: es el patrón a seguir para un candado de máquina con liberación de huérfanos. No existe la clave `test-lane` ni el comando `valmen test-lane` (búsqueda de `test-lane`/`testLane` en `packages/*/src`: sin resultados). El candado `docker.lock` que cita la spec no está en el catálogo (`skills/corrida-orquestada/`, `.valmen/skills/corrida-orquestada/`: sin resultados): lo improvisaron sesiones orquestadoras anteriores (aparece solo en transcripciones de `~/.claude/projects/`), por eso el motor no lo conoce. `parseArgs` (`packages/cli/src/main.ts:782-830`) no reconoce `--` como fin de banderas: un `valmen test-lane run -- docker compose run …` leería `--rm` como bandera del CLI.
  - R-CAR-003: `calcularOlaDeJornada` toma `request.concurrency ?? OLA_CONCURRENCIA_POR_DEFECTO` (`packages/engine/src/journey-wave.ts:195`), constante fija en 3 (`:36`), y recorta los listos con `cupo = concurrency - enCurso.length` (`:434-442`). `journeyNextCommand` (`packages/cli/src/commands.ts:4407-4433`) solo pasa `--concurrency` si viene; nunca lee la política ni la memoria. El tope que la spec nombra es `autonomous.limits.max-concurrent` (`packages/adapter/src/config.ts:953-958`, leído por `autonomousConfig`, `packages/engine/src/discovery.ts:336-348`), que hoy solo usa el despachador autónomo (`packages/engine/src/journey-limits.ts:43-44`); con la autonomía apagada vale 0 (`packages/adapter/src/config.ts:802`), así que «sin declaración» debe incluir ese caso. La skill fija «3 simultáneos por defecto» en `skills/corrida-orquestada/SKILL.md:18` y su fuente `.valmen/skills/corrida-orquestada/SKILL.md:18`.
- Hipótesis pendientes:
  - Qué pasa con un `--concurrency` mayor que el tope: la spec dice «no entrega más tickets que el tope declarado»; se decide en el plan con la opción conservadora (recortar al tope y avisar) y se registra con `valmen agent-decision`.
  - Dónde se toma el candado sin romper la regla de que solo el motor toca disco: `gate-command` hoy no lee config; la hipótesis es inyectar un envoltorio de ejecución desde el motor (`evaluators.ts`/`test-setup.ts`) en vez de leer `config.yaml` dentro de `gate-command`. Se confirma en el plan.
  - La espera tiene que ser síncrona (`runCommandCheck` es síncrono); se asume una espera con `Atomics.wait` sobre un `SharedArrayBuffer` entre intentos, sin espera activa larga. Se valida con la prueba de dos procesos.
  - La memoria de la máquina se lee con `os.totalmem()`; se inyecta en la función para probar 8 GB y 16 GB sin depender del equipo.
- Consumidores afectados: `valmen gate qa-mechanical` (y cualquier gate con `commandPropositions`, por `runGate`); la preparación `runTestSetup`; `valmen journey next --wave` y `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts`), que recibe la ola; el recibo (`CommandResultRecord`, `packages/gate/src/receipt.ts:106-127`), que gana un campo opcional de espera; la skill `corrida-orquestada` y su copia generada. Pruebas existentes que describen el comportamiento que este pedido cambia a propósito y que el plan debe declarar: `tests/journey-wave.test.ts:369-378` (C10, tope 3 por defecto), `tests/journey-ola-cli.test.ts:45` («tope de 3 simultáneos» sin declaración), `tests/skill-corrida-orquestada.test.ts:75-76` («3 simultáneos por defecto»).
- Archivos y flujo investigados: `packages/gate-command/src/command.ts`, `packages/engine/src/evaluators.ts`, `packages/engine/src/gate.ts`, `packages/engine/src/test-setup.ts`, `packages/core/src/fs.ts`, `packages/engine/src/machine-capacity.ts`, `packages/engine/src/journey-wave.ts`, `packages/engine/src/journey-limits.ts`, `packages/engine/src/discovery.ts`, `packages/adapter/src/config.ts`, `packages/cli/src/commands.ts`, `packages/cli/src/main.ts`, `packages/gate/src/receipt.ts`, `skills/corrida-orquestada/SKILL.md`, `.valmen/config.yaml`.
- Riesgos y compatibilidad: sin `test-lane` no se crea candado ni cambia nada (escenario de la spec); un candado mal liberado colgaría todos los gates de la máquina, por eso se libera por pid muerto y en `finally`; la espera no debe contar contra `test-timeout` del comando. El recibo gana un campo opcional y aditivo, como `commandResults`: los recibos viejos siguen leyéndose. El tope de la ola baja a 2 en máquinas de menos de 16 GB sin declaración: es el cambio pedido; en este repo `autonomous.limits.max-concurrent: 3` mantiene 3. Las tres pruebas citadas arriba cambian a propósito y van declaradas en el plan.
- Impactos de sync, migración, Docker o despliegue: ninguno. No toca sincronización, migraciones ni contenedores del proyecto: el carril solo ordena cuándo corre un comando que el proyecto ya declara; no publica imágenes ni despliega.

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

- [ ] R-CAR-001: El motor DEBE serializar los comandos de prueba pesados entre worktrees
- [ ] R-CAR-003: La corrida orquestada DEBE respetar el tope de subagentes simultáneos del proyecto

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
    "at": "2026-11-14T02:24:11.485Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T02:30:33.135Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
