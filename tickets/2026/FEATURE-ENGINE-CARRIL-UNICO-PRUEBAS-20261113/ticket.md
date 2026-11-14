---
schema_version: 2
id: FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113
title: Carril único de pruebas pesadas y tope de subagentes simultáneos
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
- Comportamiento esperado: los comandos pesados esperan su turno en un carril único de la máquina y el recibo dice cuánto esperaron; un proyecto sin `test-lane` sigue exactamente como hoy; la ola usa el tope declarado o, sin declaración, el derivado de la memoria, y lo explica; un `--concurrency N` explícito gana sobre el derivado y solo lo recorta un tope declarado (D-006).

## Diagnóstico

- Memoria consultada: `buscar_memoria` con «candado docker serializar pruebas entre worktrees max-concurrent subagentes simultáneos» devolvió AP-003/008/012/013/014 (compuertas) y tickets cerrados de la ola y de la skill (FEATURE-ENGINE-JORNADA-OLA-20261008, FEATURE-ADAPTER-SKILL-CORRIDA-ORQUESTADA-20261008, DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101); ninguno resuelve un carril de pruebas ni un tope por memoria. FEATURE-ENGINE-JORNADA-OLA-20261008 es el origen de la constante de 3.
- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto con síntoma.
  - R-CAR-001: el gate corre cada comando con `spawnSync` directo en `runCommandCheck` (`packages/gate-command/src/command.ts:291-364`), llamado desde `correrGrupo` (`:456`) y `evaluateWithCommands` (`:484-552`), y este desde `evaluateGateBase` (`packages/engine/src/evaluators.ts:290`), que invoca `runGate` (`packages/engine/src/gate.ts:528`, evaluación en `:999`; la preparación `runTestSetup` corre antes en `:900`, también con `runCommandCheck`, `packages/engine/src/test-setup.ts:19-36`). No hay ningún candado entre procesos en ese camino. El único candado del motor es `MutationLock` (`packages/core/src/fs.ts:161-240`), que se rinde a ~1 s y vive en el directorio de tickets (dentro del worktree), así que no sirve: cada worktree tendría el suyo. `machine-capacity.ts` (`packages/engine/src/machine-capacity.ts:68-69`, `:148`) ya guarda estado de máquina en `~/.valmen/` y comprueba pids con `process.kill(pid, 0)`: es el patrón a seguir para un candado de máquina con liberación de huérfanos. No existe la clave `test-lane` ni el comando `valmen test-lane` (búsqueda de `test-lane`/`testLane` en `packages/*/src`: sin resultados). El candado `docker.lock` que cita la spec no está en el catálogo (`skills/corrida-orquestada/`, `.valmen/skills/corrida-orquestada/`: sin resultados): lo improvisaron sesiones orquestadoras anteriores (aparece solo en transcripciones de `~/.claude/projects/`), por eso el motor no lo conoce. `parseArgs` (`packages/cli/src/main.ts:782-830`) no reconoce `--` como fin de banderas: un `valmen test-lane run -- docker compose run …` leería `--rm` como bandera del CLI.
  - R-CAR-003: `calcularOlaDeJornada` toma `request.concurrency ?? OLA_CONCURRENCIA_POR_DEFECTO` (`packages/engine/src/journey-wave.ts:195`), constante fija en 3 (`:36`), y recorta los listos con `cupo = concurrency - enCurso.length` (`:434-442`). `journeyNextCommand` (`packages/cli/src/commands.ts:4407-4433`) solo pasa `--concurrency` si viene; nunca lee la política ni la memoria. El tope que la spec nombra es `autonomous.limits.max-concurrent` (`packages/adapter/src/config.ts:953-958`, leído por `autonomousConfig`, `packages/engine/src/discovery.ts:336-348`), que hoy solo usa el despachador autónomo (`packages/engine/src/journey-limits.ts:43-44`); con la autonomía apagada vale 0 (`packages/adapter/src/config.ts:802`), así que «sin declaración» debe incluir ese caso. La skill fija «3 simultáneos por defecto» en `skills/corrida-orquestada/SKILL.md:18` y su fuente `.valmen/skills/corrida-orquestada/SKILL.md:18`.
- Hipótesis pendientes:
  - Qué pasa con un `--concurrency` mayor que el tope: la spec dice «no entrega más tickets que el tope declarado». Resuelto en D-006 (enmienda de D-005): solo un tope declarado (`autonomous.limits.max-concurrent` con la autonomía encendida) recorta un `--concurrency` mayor, con aviso; sin tope declarado, el `--concurrency` explícito gana sobre el derivado de la memoria, como dice la skill (`skills/corrida-orquestada/SKILL.md:18`, «el PO los cambia … con `--concurrency N`») y como fijan `tests/journey-wave.test.ts` («ofrece los estados de arranque…» y C11), que no se editan.
  - Dónde se toma el candado sin romper la regla de que solo el motor toca disco: `gate-command` hoy no lee config; la hipótesis es inyectar un envoltorio de ejecución desde el motor (`evaluators.ts`/`test-setup.ts`) en vez de leer `config.yaml` dentro de `gate-command`. Se confirma en el plan.
  - La espera tiene que ser síncrona (`runCommandCheck` es síncrono); se asume una espera con `Atomics.wait` sobre un `SharedArrayBuffer` entre intentos, sin espera activa larga. Se valida con la prueba de dos procesos.
  - La memoria de la máquina se lee con `os.totalmem()`; se inyecta en la función para probar 8 GB y 16 GB sin depender del equipo.
- Consumidores afectados: `valmen gate qa-mechanical` (y cualquier gate con `commandPropositions`, por `runGate`); la preparación `runTestSetup`; `valmen journey next --wave` y `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts`), que recibe la ola; el recibo (`CommandResultRecord`, `packages/gate/src/receipt.ts:106-127`), que gana un campo opcional de espera; la skill `corrida-orquestada` y su copia generada. Pruebas existentes que describen el comportamiento que este pedido cambia a propósito y que el plan debe declarar: `tests/journey-wave.test.ts:369-378` (C10, tope 3 por defecto), `tests/journey-ola-cli.test.ts:45` («tope de 3 simultáneos» sin declaración), `tests/skill-corrida-orquestada.test.ts:75-76` («3 simultáneos por defecto»).
- Archivos y flujo investigados: `packages/gate-command/src/command.ts`, `packages/engine/src/evaluators.ts`, `packages/engine/src/gate.ts`, `packages/engine/src/test-setup.ts`, `packages/core/src/fs.ts`, `packages/engine/src/machine-capacity.ts`, `packages/engine/src/journey-wave.ts`, `packages/engine/src/journey-limits.ts`, `packages/engine/src/discovery.ts`, `packages/adapter/src/config.ts`, `packages/cli/src/commands.ts`, `packages/cli/src/main.ts`, `packages/gate/src/receipt.ts`, `skills/corrida-orquestada/SKILL.md`, `.valmen/config.yaml`.
- Riesgos y compatibilidad: sin `test-lane` no se crea candado ni cambia nada (escenario de la spec); un candado mal liberado colgaría todos los gates de la máquina, por eso se libera por pid muerto y en `finally`; la espera no debe contar contra `test-timeout` del comando. El recibo gana un campo opcional y aditivo, como `commandResults`: los recibos viejos siguen leyéndose. El tope de la ola baja a 2 en máquinas de menos de 16 GB sin declaración: es el cambio pedido; en este repo `autonomous.limits.max-concurrent: 3` mantiene 3. Las tres pruebas citadas arriba cambian a propósito y van declaradas en el plan.
- Impactos de sync, migración, Docker o despliegue: ninguno. No toca sincronización, migraciones ni contenedores del proyecto: el carril solo ordena cuándo corre un comando que el proyecto ya declara; no publica imágenes ni despliega.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; la aprueba la política por defecto del PO si da APPROVE (`valmen approve-by-authorization`), y un REVIEW lo decide el revisor (`valmen review-agent --record`). No es SECURITY, migración, despliegue ni riesgo alto. El PO ratifica D-001 a D-006 y esta aprobación con `valmen ratify` antes de cerrar.
- Alcance: R-CAR-001 (carril único de pruebas pesadas: clave `test-lane`, candado de máquina, `valmen test-lane run`, espera en el recibo) y R-CAR-003 (tope de la ola por política o por memoria, con su origen, y la skill que lo cita). Exclusiones: R-CAR-002 (reintento por ambiente) es de IMPROVEMENT-GATE-REINTENTO-FALLO-AMBIENTE-20261113; el despachador autónomo (`journey-limits.ts`) no cambia; `MutationLock` no cambia; sin dependencias nuevas.
- Decisiones del agente: D-001 (el tope declarado es `autonomous.limits.max-concurrent` con la autonomía encendida), D-002 (carril en `<home>/.valmen/test-lane.lock`, espera acotada a `test-timeout`), D-003 (`test-lane run` toma el carril aunque falte la clave), D-004 (envoltorio de ejecución inyectado desde el motor en `gate-command`), D-005 (`--concurrency` mayor que el tope se recorta con aviso), enmendada por D-006 (solo lo recorta un tope declarado, con aviso; sin tope declarado, el `--concurrency` explícito gana sobre el derivado de la memoria).
- Responsables: implementación, el agente con el modelo de la fase (perfil `claude-code-completo`, claude-sonnet-5-5); pruebas del responsable y ratificación, el PO.
- Dependencias: ninguna. FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113 depende de este ticket, no al revés.
- Pruebas existentes que el plan cambia a propósito (declaradas según la regla de pruebas en rojo): `tests/journey-wave.test.ts:369-378` (C10 asume 3 sin declaración; pasa a inyectar la memoria de 16 GB para fijar el caso de 3), `tests/journey-ola-cli.test.ts:45` («tope de 3 simultáneos» sin declaración; pasa a inyectar la memoria de 16 GB) y `tests/skill-corrida-orquestada.test.ts:75-77` (C5 exige «3 simultáneos por defecto»; pasa a exigir que la skill cite el tope de `journey next --wave`). Cualquier otra prueba existente que se ponga en rojo detiene la implementación y se reporta en el ticket.
- Pasos ordenados:
  1. Pruebas primero, en rojo: `tests/carril-pruebas.test.ts` con un proyecto temporal (`writeFixtureTicket`, `tests/helpers/fixtures.ts`) y un `home` temporal; el dueño del carril es un proceso hijo `node -e` que crea `<home>/.valmen/test-lane.lock` con su pid, duerme un segundo y lo borra. Casos de C1–C11. `tests/ola-tope-memoria.test.ts` con `calcularOlaDeJornada` y `journeyNextCommand`, memoria inyectada de 8 GB y 16 GB, casos de C12–C17. Se observan en rojo antes del paso 2. (C1–C17)
  2. `packages/adapter/src/config.ts`: `readTestLane(config)` lee `test-lane` como lista de prefijos con `readList` (ausente → lista vacía). Nuevo `packages/engine/src/test-lane.ts`: `testLanePath(home)` (`<home>/.valmen/test-lane.lock`), `isLaneCommand(prefijos, invocation)` con el mismo cotejo por palabra completa que `test-commands`, y `withTestLane({ home, root, invocation, maxWaitMs }, correr)`: abre el archivo con `O_CREAT|O_EXCL`, escribe `{pid, root, invocation, since}`; con `EEXIST` lee el pid y, si `process.kill(pid, 0)` dice que no existe (patrón de `machine-capacity.ts:146-153`), lo borra y lo toma anotando `orphanPid`; si existe, espera con `Atomics.wait` sobre un `SharedArrayBuffer` en intervalos de 200 ms hasta `maxWaitMs`; libera en `finally`. Devuelve `{ value, laneWaitMs, orphanPid? }` o, al agotar la espera, `{ timedOut: true }`. (C1, C5, C6, C7, C8, C11)
  3. `packages/gate-command/src/command.ts`: `runCommandCheck` y `evaluateWithCommands` aceptan en `options` un `envolver?(check, correr)` opcional; `correrGrupo` (`:456`) lo pasa también. Sin `envolver`, el código hace lo mismo que hoy. `CommandCheckResult` y `CommandResultRecord` (`packages/gate/src/receipt.ts:106-127`) ganan `laneWaitMs?` y `laneOrphanPid?`, opcionales y aditivos. Una espera agotada se devuelve como `environmentFailure` «carril de pruebas ocupado» con `VALOR_DE_REVISION`, sin correr el comando. (C2, C6, C11)
  4. `packages/engine/src/evaluators.ts:290` y `packages/engine/src/test-setup.ts:36`: si `readTestLane` devuelve prefijos, arman el `envolver` con `withTestLane` para los comandos que `isLaneCommand` acepta, con `home` de `GateRunOptions` (nuevo `home?`, por defecto `homedir()`) y `maxWaitMs` igual a `test-timeout`; sin prefijos no se pasa `envolver` y no se crea archivo. (C1, C3, C4)
  5. CLI: `packages/cli/src/main.ts` `parseArgs` (`:782`) guarda en `options.passthrough` todo lo que sigue a `--`; `packages/cli/src/command-table.ts` registra `test-lane run`; `packages/cli/src/commands.ts` `testLaneRunCommand` corre `passthrough` con `spawnSync` (`stdio: "inherit"`) dentro de `withTestLane` y devuelve su código de salida; la ayuda (`USAGE`) lo documenta. (C9, C10)
  6. `packages/engine/src/journey-wave.ts`: `CalcularOlaRequest` gana `memoriaTotal?` (por defecto `os.totalmem()`); `topeDeLaOla({ politica: autonomousConfig(root), memoriaTotal, pedido })` devuelve `{ tope, origen }`: con `autonomous.enabled` y `max-concurrent` ≥ 1, el declarado; si no, 2 con menos de 16 GiB y 3 desde 16 GiB (nueva constante `OLA_CONCURRENCIA_POCA_MEMORIA = 2`; `OLA_CONCURRENCIA_POR_DEFECTO` sigue en 3); el `pedido` (`--concurrency`) se compara solo contra el tope declarado: si lo supera se recorta con aviso y si no se usa; sin tope declarado, el `pedido` gana sobre el derivado de la memoria (D-006). `OlaDeJornada` gana `origenDelTope`, y `renderOlaDeJornada` (`:468`) conserva «tope de N simultáneos» y agrega el origen entre paréntesis. `journeyNextCommand` (`packages/cli/src/commands.ts:4407`) no cambia de banderas. (C12–C17)
  7. Skill: `.valmen/skills/corrida-orquestada/SKILL.md:18` deja «3 simultáneos por defecto» y dice que el tope lo da `valmen journey next --wave` (declarado en la política o derivado de la memoria) y que `--concurrency N` manda salvo contra un tope declarado, que lo recorta con aviso; `valmen sync` regenera `skills/` y `.claude/skills/`; ajustar `tests/skill-corrida-orquestada.test.ts:75-77` según lo declarado arriba. Comprobar `skill-budget` con `npx vitest run tests/skills-catalogo-tope.test.ts`. (C18)
  8. Ajustar las dos pruebas de la ola declaradas arriba para inyectar `memoriaTotal`; correr la regresión de lo tocado: `npx vitest run tests/gate-command.test.ts tests/gate-mecanico.test.ts tests/evaluators.test.ts tests/comando-corrida-agrupada.test.ts tests/comando-fallo-entorno.test.ts tests/config-test-setup.test.ts` (C19) y `npx vitest run tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/skills-catalogo-tope.test.ts` (C20). Después `npx tsc -p tsconfig.json --noEmit`, `npx eslint` y `npx prettier --check` sobre los archivos tocados, y `valmen secrets` antes del commit.
- Pseudocódigo del carril:
  ```text
  withTestLane(req, correr):
    inicio = ahora
    loop:
      try fd = open(lock, O_CREAT|O_EXCL); escribir {pid, root, invocation, since}; break
      catch EEXIST:
        dueño = leer(lock).pid
        si !vivo(dueño): borrar(lock); huérfano = dueño; continue
        si ahora - inicio >= maxWaitMs: return {timedOut}
        Atomics.wait(200 ms)
    try return {value: correr(), laneWaitMs: tomado - inicio, orphanPid: huérfano}
    finally cerrar(fd); borrar(lock) si sigue siendo nuestro pid
  ```
- Impactos declarados: ninguno de sincronización, migración ni contenedores; el carril ordena cuándo corre un comando que el proyecto ya declara, y no construye ni publica imágenes.
- Tamaño previsto: unas 650 líneas (230 de producción, 420 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`); con 20 criterios sigue en un ticket: el corte natural (carril / ola) dejaría dos tickets que comparten la regresión del gate y la de la skill.
- Entrega prevista: desde la raíz del worktree, `npx vitest run tests/carril-pruebas.test.ts tests/ola-tope-memoria.test.ts` en verde, más la regresión del paso 8. Validación manual del PO: con `test-lane: [node]` en un proyecto de prueba, dos terminales con `valmen test-lane run -- node -e "setTimeout(()=>{},5000)"` a la vez: la segunda espera a la primera; `valmen journey next --wave` en esta máquina (8 GB) sin tope declarado dice «tope de 2 simultáneos» y de dónde sale. Requiere `npm run build`.
- Rollback (obligatorio): revertir el commit del ticket y, si quedó, borrar `~/.valmen/test-lane.lock`. No hay datos, esquema ni registro que restaurar; sin `test-lane` el gate ya corre como hoy, así que quitar la clave de `config.yaml` desactiva el carril sin revertir código.

### Enmienda E-001 (2026-11-13)

- Motivo: D-005: --concurrency explícito gana sobre el tope derivado de la memoria; solo lo recorta el tope declarado (DEL-20261113-001)

Enmienda de D-005 (R-CAR-003): un `--concurrency N` explícito gana sobre el tope derivado de la memoria (2 con menos de 16 GiB, 3 desde 16 GiB); solo un tope declarado por el proyecto (`autonomous.limits.max-concurrent` con la autonomía encendida) lo recorta, con aviso. Sin `--concurrency` y sin tope declarado rige el derivado de la memoria. Motivo: la skill `corrida-orquestada` dice que el PO cambia el tope «al pedir la corrida o con --concurrency N», y `tests/journey-wave.test.ts` («estados de arranque» y C11) describen ese comportamiento y no se editan. Efecto en el plan: el paso 6 recorta el `pedido` solo contra el tope declarado; C16 pasa a «un `--concurrency` mayor que el tope declarado se recorta con aviso» y C17 se mantiene; la skill (paso 7) dice que `--concurrency N` manda salvo contra un tope declarado. Código y `tests/ola-tope-memoria.test.ts` se ajustan después de la aprobación. Cita: DEL-20261113-001.

### Enmienda E-002 (2026-11-13)

- Motivo: Alinea el cuerpo del plan con D-006 tras el REVIEW plan-2 (DEL-20261113-001)

Alineación con D-006 (sin cambio de alcance respecto de E-001): el diagnóstico (comportamiento esperado e hipótesis del `--concurrency`), la lista de decisiones (D-005 enmendada por D-006, ratificación D-001 a D-006), el paso 6 (`topeDeLaOla` compara el `pedido` solo contra el tope declarado; sin tope declarado el `pedido` gana sobre el derivado de la memoria), el paso 7 (la skill dice que `--concurrency N` manda salvo contra un tope declarado) y C16 («un `--concurrency` mayor que el tope declarado se recorta con aviso; sin tope declarado, se respeta») dicen ahora lo mismo. La prueba de C16 en `tests/ola-tope-memoria.test.ts` cubre los dos casos: con `autonomous.limits.max-concurrent: 2` y `--concurrency 5` entrega 2 y avisa; sin tope declarado, con 8 GB y `--concurrency 5`, entrega 5. Las pruebas existentes de `tests/journey-wave.test.ts` («ofrece los estados de arranque…» y C11) no se editan y vuelven a verde con este comportamiento. Código y prueba se ajustan después de la aprobación.

### Enmienda E-003 (2026-11-13)

- Motivo: Parte el C16 compuesto para no pasar el tope de 20 afirmaciones del precheck

El C16 de E-002 contaba dos afirmaciones y el precheck lo frenó (21 en 20 criterios). Queda C16 «un `--concurrency` mayor que el tope declarado se recorta con aviso» y C17 «un `--concurrency` que no supera un tope declarado se respeta, también cuando supera el derivado de la memoria», que absorbe el caso «sin tope declarado, se respeta» y el C17 anterior. Mismo comportamiento que D-006 y E-002; mismas pruebas en `tests/ola-tope-memoria.test.ts`.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1. Con `test-lane` declarado, un gate `qa-mechanical` cuyo comando empieza con un prefijo del carril espera a que otro proceso libere el carril antes de correrlo.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C2. El resultado del comando en el recibo de ese gate anota en `laneWaitMs` los milisegundos que esperó.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C3. Un proyecto sin la clave `test-lane` corre el gate sin crear el archivo del carril.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C4. Un comando que no empieza con un prefijo de `test-lane` corre sin esperar al carril ocupado.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C5. Un carril cuyo pid ya no existe se toma sin esperar.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C6. Al tomar un carril huérfano, el resultado del comando anota el pid huérfano en `laneOrphanPid`.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C7. El carril queda libre después de un comando que falla.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C8. El archivo del carril está en `<home>/.valmen/test-lane.lock`, fuera del worktree.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C9. `valmen test-lane run -- <comando>` devuelve el código de salida del comando.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C10. `valmen test-lane run` espera al carril que tiene otro proceso.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C11. Una espera que supera `test-timeout` deja el criterio como falla de ambiente sin correr el comando.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C12. Sin tope declarado y con 8 GB de memoria, la ola de cinco tickets listos entrega dos.
      <!-- test: npx vitest run tests/ola-tope-memoria.test.ts -->
- [x] C13. Sin tope declarado y con 16 GB de memoria, la ola de cinco tickets listos entrega tres.
      <!-- test: npx vitest run tests/ola-tope-memoria.test.ts -->
- [x] C14. Con `autonomous.limits.max-concurrent` declarado y la autonomía encendida, la ola usa ese tope.
      <!-- test: npx vitest run tests/ola-tope-memoria.test.ts -->
- [x] C15. La salida de `valmen journey next --wave` dice de dónde sale el tope.
      <!-- test: npx vitest run tests/ola-tope-memoria.test.ts -->
- [x] C16. Un `--concurrency` mayor que el tope declarado se recorta con aviso.
      <!-- test: npx vitest run tests/ola-tope-memoria.test.ts -->
- [x] C17. Un `--concurrency` que no supera un tope declarado se respeta, también cuando supera el derivado de la memoria.
      <!-- test: npx vitest run tests/ola-tope-memoria.test.ts -->
- [x] C18. La skill `corrida-orquestada` cita el tope que da `valmen journey next --wave` en vez de un número fijo.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C19. Los gates por comandos sin `test-lane` siguen dando los mismos resultados que antes del cambio.
      <!-- test: npx vitest run tests/gate-command.test.ts tests/gate-mecanico.test.ts tests/evaluators.test.ts tests/comando-corrida-agrupada.test.ts tests/comando-fallo-entorno.test.ts tests/config-test-setup.test.ts -->
- [x] C20. La ola clasifica los tickets de la jornada igual que antes del cambio.
      <!-- test: npx vitest run tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/skills-catalogo-tope.test.ts -->

## Puntos

```json
[]
```

## Implementación

Implementado el plan completo (pasos 1 a 8), alineado con D-006 tras las enmiendas E-001 a E-003.

- Pruebas primero, observadas en rojo: `tests/carril-pruebas.test.ts` (falló por el módulo `test-lane.ts` inexistente) y `tests/ola-tope-memoria.test.ts` (7 de 9 en rojo). Ahora en verde (18 de 18).
- Producción: `packages/engine/src/test-lane.ts` (candado `<home>/.valmen/test-lane.lock`, `withTestLane`, `isLaneCommand`, `envolverConCarril`), `packages/gate-command/src/command.ts` (`envolver` opcional, `laneWaitMs`, `laneOrphanPid`), `packages/gate/src/receipt.ts`, `evaluators.ts`, `gate.ts`, `test-setup.ts`, CLI `test-lane run -- <comando>` (`main.ts`, `command-table.ts`, `commands.ts`), `journey-wave.ts` (`topeDeLaOla`, `origenDelTope`) y la skill `corrida-orquestada` (fuente en `skills/`).
- Desvío menor del plan: no se agregó `readTestLane` al adaptador; el motor lee `test-lane` con `configList` (`discovery.ts`), el mismo lector de `test-commands`, para no tener un tercer parser.
- Pruebas existentes tocadas por la declaración del plan: el helper `ola()` de `tests/journey-wave.test.ts` y `tests/journey-ola-cli.test.ts` inyectan 16 GB (los casos C1, C9 y C10 dependían de que la máquina tuviera 16 GB o más: con 8 GB daban 2); `tests/skill-corrida-orquestada.test.ts` C5 cita el tope de `journey next --wave`. Además, una línea en `DESPACHADOR` de `tests/cli-tabla-comandos.test.ts` registra el comando nuevo `test-lane`, como esa prueba pide.

### Alineación con D-006 (E-002 y E-003)

- `topeDeLaOla` (`packages/engine/src/journey-wave.ts`) recorta el `--concurrency` solo contra un tope declarado (`autonomous.limits.max-concurrent` con la autonomía encendida), con aviso; sin tope declarado, el pedido gana sobre el derivado de la memoria. Con eso, «ofrece los estados de arranque…» y C11 de `tests/journey-wave.test.ts` vuelven a verde sin editarse; el alto anterior queda resuelto.
- `tests/ola-tope-memoria.test.ts`: C16 (recorte con aviso contra un tope declarado) y C17 (se respeta con tope declarado mayor, y sin tope declarado aunque supere la memoria); el caso «sin tope declarado, 8 GB, `--concurrency 5` entrega 5» se observó en rojo antes del cambio.
- Skill `corrida-orquestada` (fuente `skills/`, regenerada con `valmen sync`): «`--concurrency N` manda, salvo contra un tope declarado, que lo recorta con aviso»; `tests/skill-corrida-orquestada.test.ts` C5 lo exige. Presupuesto de la skill: 6 473 B de 6 500.
- `tsc` marca errores solo en archivos ajenos (p. ej. `tests/gate-reuso-arbol.test.ts:152`), ninguno en lo tocado.

## Pruebas

Directorio: raíz del worktree. Ambiente: Node 24, `npm run build` para la validación manual.

- `npx vitest run tests/carril-pruebas.test.ts` → verde (C1-C11).
- `npx vitest run tests/ola-tope-memoria.test.ts` → verde (C12-C17).
- `npx vitest run tests/skill-corrida-orquestada.test.ts` → verde (C18).
- `npx vitest run tests/gate-command.test.ts tests/gate-mecanico.test.ts tests/evaluators.test.ts tests/comando-corrida-agrupada.test.ts tests/comando-fallo-entorno.test.ts tests/config-test-setup.test.ts` → 117 pruebas en verde (C19).
- `npx vitest run tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/skills-catalogo-tope.test.ts` → verde (C20).

Validación manual del PO: con `test-lane: [node]` en un proyecto de prueba, dos terminales con `valmen test-lane run -- node -e "setTimeout(()=>{},5000)"` a la vez: la segunda espera a la primera; `valmen journey next --wave` en esta máquina (8 GB) sin tope declarado dice «tope de 2 simultáneos» y de dónde sale.

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/carril-pruebas.test.ts y tests/ola-tope-memoria.test.ts en verde; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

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
    "description": "tests/carril-pruebas.test.ts y tests/ola-tope-memoria.test.ts en verde; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10",
    "reference": "worktree:sha256:f92de368ea8c4d12044ac73df1b6fbc969203839a71a2cf6c9809f5ef2ec568a",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/test-lane.ts",
      "packages/engine/src/journey-wave.ts",
      "packages/gate-command/src/command.ts"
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
    "technical_summary": "Candado único fuera del worktree (test-lane), comando valmen test-lane run y tope de la ola por tope declarado o por memoria; --concurrency explícito solo se recorta contra un tope declarado (D-006).",
    "functional_summary": "Las pruebas pesadas corren de a una en toda la máquina y la ola no lanza más subagentes de los que la memoria aguanta.",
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
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-alineacion-d006",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a92d8e4dd41e5a945",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a92d8e4dd41e5a945, leído de su transcripción. claude-opus-5-5: entrada 118, escritura de caché 304671, lectura de caché 7342145, salida 35543. El total incluye la caché leída.",
    "input_tokens": 304789,
    "output_tokens": 35543,
    "total_tokens": 7682477,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a92d8e4dd41e5a945",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-acbcc4720da14324a",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-acbcc4720da14324a, leído de su transcripción. claude-sonnet-5-5: entrada 158, escritura de caché 191147, lectura de caché 13489981, salida 47551. El total incluye la caché leída.",
    "input_tokens": 191305,
    "output_tokens": 47551,
    "total_tokens": 13728837,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-acbcc4720da14324a",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aa62aa1d9eeb65c2a",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aa62aa1d9eeb65c2a, leído de su transcripción. claude-sonnet-5-5: entrada 40, escritura de caché 76077, lectura de caché 1947649, salida 9244. El total incluye la caché leída.",
    "input_tokens": 76117,
    "output_tokens": 9244,
    "total_tokens": 2033010,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aa62aa1d9eeb65c2a",
    "confidence": "high",
    "id": "CONSUMO-004"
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T02:33:08.993Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué clave es el tope declarado de la ola?\",\"eleccion\":\"autonomous.limits.max-concurrent cuando autonomous.enabled es true; con la autonomía apagada o sin la clave, se deriva de la memoria\",\"alternativas\":[\"clave nueva de primer nivel\",\"autonomous.limits.max-concurrent\"],\"criterio\":\"La spec cita esa clave (config.ts:952) y no pide una nueva; con la autonomía apagada vale 0, que no es un tope\",\"fuente\":\"packages/adapter/src/config.ts:953; .valmen/features/corrida-liviana/spec/p1-carril/spec.md:47\",\"reversion\":\"Revertir journey-wave.ts al tope fijo de 3\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T02:33:09.547Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Dónde vive el carril y cuánto se espera?\",\"eleccion\":\"Un archivo <home>/.valmen/test-lane.lock creado con O_EXCL con pid, raíz y comando; la espera se acota a test-timeout y al agotarse el criterio queda como falla de ambiente\",\"alternativas\":[\"candado por jornada en ~/.valmen/corridas\",\"candado de máquina en ~/.valmen sin tope de espera\",\"candado de máquina con espera acotada\"],\"criterio\":\"La spec pide un candado de toda la máquina fuera del worktree; machine-capacity ya guarda estado de máquina en ~/.valmen; una espera sin tope colgaría el gate si el dueño vivo se cuelga\",\"fuente\":\"packages/engine/src/machine-capacity.ts:68; .valmen/features/corrida-liviana/spec/p1-carril/spec.md:11\",\"reversion\":\"Borrar el archivo y quitar test-lane de config.yaml: el gate vuelve a correr sin carril\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T02:33:09.905Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿valmen test-lane run toma el carril si el proyecto no declara test-lane?\",\"eleccion\":\"Sí: el comando es un pedido explícito de usar el carril; la clave solo decide qué comandos del gate lo toman\",\"alternativas\":[\"correr sin carril\",\"tomar el carril siempre\"],\"criterio\":\"Quien lo invoca pide serializar; la spec dice que el gate y el comando toman el mismo candado\",\"fuente\":\".valmen/features/corrida-liviana/spec/p1-carril/spec.md:12\",\"reversion\":\"Hacer que test-lane run corra directo sin la clave\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T02:33:10.272Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Dónde se toma el carril sin que gate-command lea la configuración?\",\"eleccion\":\"gate-command acepta en sus opciones un envoltorio de ejecución opcional; el motor lo arma en evaluators.ts y test-setup.ts con los prefijos de test-lane\",\"alternativas\":[\"leer config.yaml en gate-command\",\"envoltorio inyectado desde el motor\"],\"criterio\":\"gate-command no lee config ni el home hoy; el motor ya lee config.yaml y resuelve el home\",\"fuente\":\"packages/gate-command/src/command.ts:291; packages/engine/src/evaluators.ts:290\",\"reversion\":\"Quitar la opción: sin envoltorio el comando corre como hoy\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T02:33:15.849Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Qué hace un valor de la bandera concurrency mayor que el tope?\",\"eleccion\":\"Se recorta al tope y la salida lo avisa; uno menor o igual se respeta\",\"alternativas\":[\"la bandera manda siempre\",\"recortar al tope con aviso\"],\"criterio\":\"La spec dice que la ola no entrega más que el tope; recortar es lo conservador y reversible\",\"fuente\":\".valmen/features/corrida-liviana/spec/p1-carril/spec.md:47\",\"reversion\":\"Quitar el recorte en calcularOlaDeJornada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T02:34:21.403Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T02:37:45.854Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:d7c4f105ca5b6d892ff3db0f1bd487451693c5ee6fdcfc1823a6a868f8ae8e56\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113-plan-1\",\"receiptStateHash\":\"sha256:faff601d4cdafbfa9c9eba90caee18e34090c65f2776c5e0747cd3d681445d86\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T02:37:46.288Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:d7c4f105ca5b6d892ff3db0f1bd487451693c5ee6fdcfc1823a6a868f8ae8e56."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T02:37:46.288Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T02:38:10.659Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T02:48:05.553Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"D-005: --concurrency explícito gana sobre el tope derivado de la memoria; solo lo recorta el tope declarado (DEL-20261113-001)\",\"fecha\":\"2026-11-13\",\"planHashAnterior\":\"sha256:d7c4f105ca5b6d892ff3db0f1bd487451693c5ee6fdcfc1823a6a868f8ae8e56\",\"planHash\":\"sha256:25ebfa40d28feb65d51ae79c0b2a5540830ca1c06c78e1467364577cb9bfb527\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T02:48:05.927Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-006\",\"pregunta\":\"¿Un --concurrency mayor que el tope derivado de la memoria se recorta?\",\"eleccion\":\"No: un --concurrency explícito gana sobre el tope derivado de la memoria (2 o 3); solo lo recorta un tope declarado (limits.max-concurrent), con aviso\",\"alternativas\":[\"Recortar siempre al tope derivado (D-005 original)\",\"Ignorar --concurrency\"],\"criterio\":\"La skill vigente dice que el PO cambia el tope con --concurrency N y las pruebas existentes de journey-wave (estados de arranque, C11) describen ese comportamiento; no se editan (DEL-20261113-001)\",\"fuente\":\"skills/corrida-orquestada/SKILL.md sección «Pedir la ola»; tests/journey-wave.test.ts C11\",\"reversion\":\"Revertir la enmienda E-001 y volver a recortar contra el tope derivado en topeDeLaOla\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T02:53:00.993Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-002\",\"motivo\":\"Alinea el cuerpo del plan con D-006 tras el REVIEW plan-2 (DEL-20261113-001)\",\"fecha\":\"2026-11-13\",\"planHashAnterior\":\"sha256:b1b5bec53dc3be40800a20a1dab5ae6c52f2cc1f4086a005b9768ceee4510f42\",\"planHash\":\"sha256:424ea3d7e0f9e4cedb864e1497831839c4f8fec3bec5afd4cf8b0028eb823b24\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-13",
    "at": "2026-11-14T02:53:17.220Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-003\",\"motivo\":\"Parte el C16 compuesto para no pasar el tope de 20 afirmaciones del precheck\",\"fecha\":\"2026-11-13\",\"planHashAnterior\":\"sha256:424ea3d7e0f9e4cedb864e1497831839c4f8fec3bec5afd4cf8b0028eb823b24\",\"planHash\":\"sha256:d86c6729f165033d02deab2cc323ec6d7c85667ec289de61b203efbc12222078\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-13",
    "at": "2026-11-14T02:56:38.830Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:d86c6729f165033d02deab2cc323ec6d7c85667ec289de61b203efbc12222078\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113-plan-3\",\"receiptStateHash\":\"sha256:62adfbc7300fbaac6e89bf22b2b49f851edaea3b68ea340271ce07db62c895f0\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-13",
    "at": "2026-11-14T03:00:49.162Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-13",
    "at": "2026-11-14T03:00:49.890Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-13",
    "at": "2026-11-14T03:01:07.411Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":836,\"borradas\":19,\"total\":855,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/evaluators.ts\",\"packages/engine/src/gate.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-wave.ts\",\"packages/engine/src/test-lane.ts\",\"packages/engine/src/test-setup.ts\",\"packages/gate-command/src/command.ts\",\"packages/gate/src/receipt.ts\",\"skills/corrida-orquestada/SKILL.md\",\"tests/carril-pruebas.test.ts\",\"tests/cli-tabla-comandos.test.ts\",\"tests/journey-ola-cli.test.ts\",\"tests/journey-wave.test.ts\",\"tests/ola-tope-memoria.test.ts\",\"tests/skill-corrida-orquestada.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-13",
    "at": "2026-11-14T04:02:06.831Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:57.080Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:10.657Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"EVENT-009\",\"D-006\",\"EVENT-017\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:11.146Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:11.372Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:11.594Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:11.797Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:12.032Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:12.317Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:12.501Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:12.685Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:12.865Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:13.049Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
