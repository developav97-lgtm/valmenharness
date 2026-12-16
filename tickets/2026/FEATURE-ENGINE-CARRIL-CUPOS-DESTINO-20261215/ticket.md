---
schema_version: 2
id: FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215
title: Carril de pruebas con N cupos, salto en torre y variables VALMEN_PRUEBAS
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

- [ ] R-CUP-001: El carril local DEBE admitir tantos comandos a la vez como cupos declare la máquina
- [ ] R-CUP-002: Con destino torre, el motor NO DEBE tomar el candado local
- [ ] R-CUP-003: El motor DEBE pasar el destino, los cupos y el paralelo a los comandos de prueba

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
  }
]
```
