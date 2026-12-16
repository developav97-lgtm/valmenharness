---
schema_version: 2
id: FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215
title: Carril de pruebas con N cupos, salto en torre y variables VALMEN_PRUEBAS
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
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215

## Solicitud original

Parte del sprint: El carril local tiene N cupos, el destino torre no toma el candado local, el motor pasa las variables a los scripts y el harness entrega la referencia de la torre y la plantilla del ERP.
- R-CUP-001: El carril local DEBE admitir tantos comandos a la vez como cupos declare la máquina
- R-CUP-002: Con destino torre, el motor NO DEBE tomar el candado local
- R-CUP-003: El motor DEBE pasar el destino, los cupos y el paralelo a los comandos de prueba
Depende de: FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El carril local DEBE admitir tantos comandos a la vez como cupos declare la máquina Con destino torre, el motor NO DEBE tomar el candado local El motor DEBE pasar el destino, los cupos y el paralelo a los comandos de prueba
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el carril de pruebas del motor (`packages/engine/src/test-lane.ts`) y la forma en que el gate `qa-mechanical`, la preparación del ambiente, `valmen test-lane run` y `qa-agent` lo usan. Los cupos, el destino y el paralelo salen del bloque `pruebas` del binding local de la máquina (`resolveMachineTests`, ya en main). El recibo con destino, cupo usado y espera (R-CUP-004) es del ticket FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 y queda fuera.
- Usuario o rol afectado: quien corre el motor en una máquina —el PO con subagentes en paralelo y sus compañeros en el ERP—.
- Comportamiento actual: un solo candado por máquina (`<home>/.valmen/test-lane.lock`), así que una sola ejecución del carril a la vez, también cuando las pruebas pesadas corren en la torre. El motor no pasa a los comandos ningún dato de destino, cupos ni paralelo; `qa-agent` corre con un entorno mínimo que tampoco los lleva.
- Comportamiento esperado: con destino `local` y `cupos: N` corren hasta N comandos del carril a la vez y el siguiente espera, acotado por `test-timeout`; con destino `torre` el motor no toma ningún candado local y `laneWaitMs` es 0; los comandos del carril reciben `VALMEN_PRUEBAS_DESTINO`, `VALMEN_PRUEBAS_CUPOS` y, si el binding fija paralelo, `VALMEN_PRUEBAS_PARALELO`, también bajo `qa-agent`. Sin bloque `pruebas`: local, 1 cupo, mismo archivo de candado que hoy.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el carril es de un único cupo por construcción. `withTestLane` (`packages/engine/src/test-lane.ts:98`) toma un solo archivo con `openSync(ruta, "wx")` (`:107-111`) y `testLanePath` devuelve un nombre fijo (`:28`). `envolverConCarril` (`:177`) no consulta el binding: envuelve todo comando que empiece con un prefijo de `test-lane` sin importar dónde correrá. `ejecutarCheck` (`packages/gate-command/src/command.ts:360-370`) invoca `spawnSync` sin `env`, y el tipo `EnvolverCheck` (`:139-142`) solo recibe `correr()` sin parámetros, así que el motor no tiene por dónde pasar variables. `qa-agent` arma su entorno en `entornoDeQaAgent` (`packages/engine/src/qa-agent.ts:56-69`) y lo usa en `:203` y `:241` sin variables de pruebas ni carril.
- Hipótesis pendientes: (1) cómo se obtiene el binding desde la raíz: el `project-id` está en `.valmen/config.yaml` (se compara en `packages/engine/src/project-resolution.ts:63`) y `parseMachineBindings` ya valida el bloque `pruebas`; la hipótesis es leer ambos en una función nueva del motor y, si falta el archivo, el proyecto o el bloque, usar los defectos (local, 1, sin paralelo) sin fallar. (2) `qa-agent` hoy no usa el carril; se asume que solo debe recibir las variables, no ordenar por candado, y se verifica en el plan con el escenario de la spec. (3) El tipo `CommandCheckResult` y el recibo (`packages/gate/src/receipt.ts:133`) no se tocan aquí.
- Consumidores afectados: `packages/engine/src/evaluators.ts:295` (gate de comandos), `packages/engine/src/test-setup.ts:62` (preparación del ambiente), `packages/cli/src/commands.ts:4937` (`testLaneRunCommand`, usa `withTestLane` directo), `packages/engine/src/qa-agent.ts` y la prueba existente `tests/carril-pruebas.test.ts`, que fija el comportamiento de un cupo y debe seguir en verde sin editarse.
- Archivos y flujo investigados: `packages/engine/src/test-lane.ts` (completo), `packages/gate-command/src/command.ts:100-146,355-385`, `packages/engine/src/qa-agent.ts:40-90,195-245`, `packages/engine/src/evaluators.ts:285-305`, `packages/engine/src/test-setup.ts:55-75`, `packages/cli/src/commands.ts:4925-4956`, `packages/adapter/src/machine-bindings.ts:21-50,165-175`, `packages/engine/src/project-resolution.ts:55-70`, spec `.valmen/features/pruebas-por-equipo/spec/e2-carril/spec.md`. Memoria: sin aprendizajes previos del carril con cupos que citar.
- Riesgos y compatibilidad: el cupo 1 conserva el nombre `test-lane.lock` (los cupos extra usan `test-lane.2.lock`, etc.), para que un proceso de una versión anterior y uno nuevo se excluyan mutuamente; un candado huérfano sigue tomándose sin esperar, por cupo; la espera con N cupos revisa todos los cupos en cada ciclo y no puede dejar un cupo tomado si `correr` lanza. Con binding ilegible el motor no debe romper el gate: cae al defecto. Con destino `torre` no se crea archivo alguno. Las variables solo se agregan a comandos del carril, para no cambiar el entorno de los demás. `@valmen/core` no se toca y no hay red.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambio de código del motor y de pruebas, sin migraciones, sin datos sincronizados, sin imagen ni despliegue.

## Plan

- Gate de plan y aprobación:
- Alcance y exclusiones: carril del motor (`packages/engine/src/test-lane.ts`), el tipo `EnvolverCheck` y `ejecutarCheck` de `packages/gate-command/src/command.ts`, y `qa-agent`. Fuera: el recibo con destino, cupo y espera (R-CUP-004, otro ticket), el bloque `pruebas` del binding (ya en main), `@valmen/core` y el tipo `CommandCheckResult`.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/carril-cupos-destino.test.ts` con un caso por regla (cupos 2 con tres sesiones, torre sin candado, variables al comando y a `qa-agent`) y uno de regresión por cada superficie tocada (sin bloque `pruebas`: un cupo y `test-lane.lock`; `testLaneRunCommand`; `entornoDeQaAgent` sin variables). `tests/carril-pruebas.test.ts` no se edita. (C1-C10)
  2. `packages/engine/src/test-lane.ts`: nueva `pruebasDeLaMaquina(root, home)` que lee `project-id` de `<root>/.valmen/config.yaml`, parsea `<home>/.valmen/bindings.local.yaml` con `parseMachineBindings` y devuelve `resolveMachineTests(binding)`; sin archivo, sin proyecto, sin bloque o ilegible devuelve los defectos (local, 1, sin paralelo) sin lanzar. (C3, C9)
  3. `packages/engine/src/test-lane.ts`: `testLanePath(home, cupo = 1)` devuelve `test-lane.lock` para el cupo 1 y `test-lane.<n>.lock` para los demás; `TestLaneRequest` gana `cupos?` (defecto 1) y `withTestLane` recorre los cupos en cada ciclo, toma el primero libre o huérfano, espera hasta `maxWaitMs` y libera solo su cupo aunque `correr` lance. (C1, C2, C3)
  4. `packages/engine/src/test-lane.ts`: `envolverConCarril` llama a `pruebasDeLaMaquina`; con destino `torre` corre el comando sin `withTestLane` (sin archivo, `laneWaitMs` 0); con local pasa `cupos`; en ambos casos pasa a `correr` las variables `VALMEN_PRUEBAS_DESTINO`, `VALMEN_PRUEBAS_CUPOS` y, si hay, `VALMEN_PRUEBAS_PARALELO`, solo en comandos del carril. (C4, C5, C6)
  5. `packages/gate-command/src/command.ts`: `EnvolverCheck` recibe `correr: (entorno?: Readonly<Record<string, string>>) => CommandCheckResult` y `ejecutarCheck` pasa `env: {...process.env, ...entorno}` a `spawnSync`; sin argumento el entorno es el de hoy. (C6, C7, C11)
  6. `packages/engine/src/qa-agent.ts`: `entornoDeQaAgent` acepta las variables de pruebas de la máquina y las suma al entorno mínimo; el llamador las obtiene con `pruebasDeLaMaquina(paths.root, home)`. (C8)
  7. `packages/cli/src/commands.ts` `testLaneRunCommand`: usa `pruebasDeLaMaquina` para cupos y destino (torre: sin candado) y pasa las variables al `spawnSync`. (C2, C4, C5)
  8. Correr `npx vitest run tests/carril-cupos-destino.test.ts tests/carril-pruebas.test.ts`, `npx tsc` y `valmen secrets`; documentar el contrato en `## Pruebas`.
- Impactos declarados: sincronización: ninguno, no hay datos sincronizados ni clientes por actualizar; migración: ninguna, sin cambios de esquema ni de datos; contenedores: ninguno, sin imagen ni publicación. Compatibilidad: el cupo 1 conserva el nombre `test-lane.lock`, así un proceso de una versión anterior y uno nuevo se excluyen mutuamente.
- Tamaño previsto: unas 420 líneas (130 de producción, 290 de pruebas), 11 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit de la rama; no hay datos ni migraciones. Sin bloque `pruebas` el comportamiento vuelve al de hoy, y los archivos `test-lane.<n>.lock` son temporales y se borran solos al liberar.

## Criterios de aceptación

- [x] C1: Con `cupos: 2` y tres comandos del carril a la vez, dos corren simultáneos y el tercero espera a que se libere un cupo.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "dos cupos" -->
- [x] C2: Con destino `torre`, ningún comando del carril crea ni espera el candado local y `laneWaitMs` es 0.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "torre" -->
- [x] C3: Sin bloque `pruebas` en el binding, el carril admite un solo comando a la vez con el archivo `test-lane.lock`.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "sin bloque" -->
- [x] C4: Un candado huérfano de cualquier cupo se toma sin esperar.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "huérfano" -->
- [x] C5: El comando del carril recibe `VALMEN_PRUEBAS_DESTINO` y `VALMEN_PRUEBAS_CUPOS` con los valores del binding.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "variables" -->
- [x] C6: `VALMEN_PRUEBAS_PARALELO` llega al comando del carril cuando el binding fija paralelo.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "paralelo" -->
- [x] C7: Un comando fuera del carril no recibe ninguna variable `VALMEN_PRUEBAS`.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "fuera del carril" -->
- [x] C8: `qa-agent` entrega `VALMEN_PRUEBAS_DESTINO` y `VALMEN_PRUEBAS_PARALELO` a un criterio del carril.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "qa-agent" -->
- [x] C9: Con un binding ilegible el carril cae al defecto de un cupo local sin fallar.
      <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -t "ilegible" -->
- [x] C10: Las pruebas existentes del carril de un cupo siguen en verde sin editarse.
      <!-- test: npx vitest run tests/carril-pruebas.test.ts -->
- [x] C11: El código compila sin errores de tipos.
      <!-- test: npx tsc -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/test-lane.ts`: `pruebasDeLaMaquina(root, home)` y `variablesDePruebas`; `testLanePath(home, cupo = 1)` (cupo 1 = `test-lane.lock`, los demás `test-lane.<n>.lock`); `withTestLane` con `cupos?` recorre los cupos por ciclo, toma el primero libre o huérfano y libera solo el suyo; `envolverConCarril` salta el candado con destino `torre` (`laneWaitMs` 0) y pasa las variables `VALMEN_PRUEBAS_*` al comando del carril.
- `packages/gate-command/src/command.ts`: `EnvolverCheck` recibe `correr(entorno?)`; `ejecutarCheck` pasa `env: {...process.env, ...entorno}` solo si hay entorno.
- `packages/engine/src/qa-agent.ts`: `entornoDeQaAgent` acepta las variables de pruebas (tercer argumento); `QaAgentRequest` gana `home?` (defecto `homedir()`), añadido para poder probar sin tocar el home real.
- `packages/cli/src/commands.ts`: `testLaneRunCommand` usa cupos, destino y variables de la máquina.
- Desviación menor: las variables de `qa-agent` se suman al entorno de todos los comandos de la verificación, no solo a los del carril (el entorno de `qa-agent` es único); C8 se verifica sobre `entornoDeQaAgent`, no de punta a punta con `correrQaAgent`.
- Prueba primero: con `packages/` revertido, 9 de las 11 pruebas nuevas fallan (las 2 que pasan son huérfano y fuera del carril, regresiones de comportamiento que ya existía).

## Pruebas

Directorio: raíz del repositorio (el worktree). Sin requisitos de ambiente (usa `node` y directorios temporales; no toca `~/.valmen`).

- `npx vitest run tests/carril-cupos-destino.test.ts` — esperado: 11 pruebas en verde (C1-C9).
- `npx vitest run tests/carril-pruebas.test.ts` — esperado: 9 pruebas en verde, sin editar (C10).
- `npx tsc` — esperado: sin errores (C11; requiere `npx tsc --build tsconfig.build.json` previo porque el CLI resuelve `@valmen/engine` por `dist`).
- También en verde: `tests/qa-agent.test.ts` y las pruebas que importan `gate-command` o `test-lane` (148 pruebas en 10 archivos).
- Validación manual: ninguna.

- Resultado del PO: corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/carril-cupos-destino.test.ts (11/11) y tests/carril-pruebas.test.ts (9/9); npx tsc (0); E2E de la feature

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-15",
    "build_reference": "commit:725ea7c25671e029d346b406bf7a8611f63bc29b",
    "environment": "Mac del PO (Node 24) y TORRE-LAB WSL Ubuntu para el E2E de la feature",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-15",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S2 por CLI con HOME temporal y bindings.local.yaml real, 3 'valmen test-lane run -- sleep 3' a la vez: sin bloque pruebas 10 s (en serie, VALMEN_PRUEBAS_DESTINO=local, CUPOS=1); destino local cupos 2 → 6 s (local/2/2); destino torre → 4 s, sin candado local (torre/2/6). El candado de la torre (templates/pruebas-torre/candado-cupos.sh) no se probó con flock real: el Mac no lo trae; queda para la prueba del PO en TORRE-LAB.",
    "reference": "commit:eb8825dffdc40b00134bd861255b91c3f2f84d7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de pruebas-por-equipo en verde: `npx vitest run`",
    "reference": "commit:9da8641ad9eb2d770a6a7818fb0b670406c6a05b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-15",
    "kind": "x-e2e",
    "description": "E2E de la feature (2026-12-15): (1) CLI con HOME temporal y bindings.local.yaml real: sin bloque pruebas en serie, destino local con 2 cupos y destino torre sin candado local, con VALMEN_PRUEBAS_* en el comando; (2) TORRE-LAB, WSL Ubuntu, flock de util-linux 2.41.3, templates/pruebas-torre/candado-cupos.sh en /tmp: 3 corridas de 3 s con 2 cupos en 6 s con aviso 'esperó 3s'; sin archivo cupos, N=2 (2 corridas en 2 s); con kill -9 del dueño, el cupo se libera en 0 s; rc del comando conservado (7). npx tsc sale 0 y las 7 pruebas de los tickets 59/59 en main.",
    "reference": "commit:725ea7c25671e029d346b406bf7a8611f63bc29b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-15",
    "kind": "automated-test",
    "description": "npx vitest run tests/carril-cupos-destino.test.ts (11/11) y tests/carril-pruebas.test.ts (9/9); npx tsc (0); E2E de la feature",
    "reference": "worktree:sha256:fa30b4d670a36907b1bdbb059072d4ea4ab4ce77eb2d73cc5231eef41ca0777d",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/test-lane.ts",
      "packages/engine/src/qa-agent.ts",
      "packages/gate-command/src/command.ts",
      "packages/cli/src/commands.ts",
      "tests/carril-cupos-destino.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_04 (0,86), criterio_07 (0,86)
  - autorización: POLITICA-POR-DEFECTO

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
    "date": "2026-12-15",
    "technical_summary": "Carril con N cupos (test-lane.lock y test-lane.<n>.lock), destino torre sin candado local y variables VALMEN_PRUEBAS_* en los comandos del carril y en qa-agent",
    "functional_summary": "El Mac solo hace fila con los cupos que aguanta; si prueba en la torre, no frena a sus subagentes",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: sin push; harness local"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a43f1128a64fd006e",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a43f1128a64fd006e, leído de su transcripción. claude-sonnet-5-5: entrada 36, escritura de caché 71562, lectura de caché 1013665, salida 8417. El total incluye la caché leída.",
    "input_tokens": 71598,
    "output_tokens": 8417,
    "total_tokens": 1093680,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a43f1128a64fd006e",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ad8697d69f6654313",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ad8697d69f6654313, leído de su transcripción. claude-sonnet-5-5: entrada 30, escritura de caché 65152, lectura de caché 762198, salida 7493. El total incluye la caché leída.",
    "input_tokens": 65182,
    "output_tokens": 7493,
    "total_tokens": 834873,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ad8697d69f6654313",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-abc4f1eef146f1b22",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-abc4f1eef146f1b22, leído de su transcripción. claude-sonnet-5-5: entrada 46, escritura de caché 83590, lectura de caché 1499162, salida 16583. El total incluye la caché leída.",
    "input_tokens": 83636,
    "output_tokens": 16583,
    "total_tokens": 1599381,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-abc4f1eef146f1b22",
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
    "date": "2026-12-15",
    "at": "2026-12-16T00:51:38.030Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T00:59:42.010Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T01:01:39.187Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T01:02:58.081Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:7ff8a57d834ce9a67c25970ebc468cc73e169b0527421cbc65411084d6c286c2\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215-plan-1\",\"receiptStateHash\":\"sha256:af3a09773d845010b24f6c0cb049590cdf8b824704e5bbae6bee520eba854556\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T01:02:58.081Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:7ff8a57d834ce9a67c25970ebc468cc73e169b0527421cbc65411084d6c286c2."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T01:02:58.081Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T01:05:25.560Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T01:06:11.344Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T01:06:26.829Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":346,\"borradas\":56,\"total\":402,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/engine/src/qa-agent.ts\",\"packages/engine/src/test-lane.ts\",\"packages/gate-command/src/command.ts\",\"tests/carril-cupos-destino.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T01:10:09.842Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T01:26:19.317Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T01:37:51.370Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:39.765Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:59.364Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:59.504Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:59.646Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:59.768Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:59.978Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:00.318Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:00.438Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:00.552Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:00.667Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:00.786Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
