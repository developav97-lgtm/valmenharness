---
schema_version: 2
id: FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215
title: Fila de pruebas livianas con prefijos y cupos propios en el carril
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

# FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215

## Solicitud original

Parte del sprint: Segunda fila de pruebas livianas con cupos propios y recheck de qa-mechanical sobre un ticket entregado.
- R-LIV-001: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados
- R-LIV-002: El binding DEBE poder declarar cuántas pruebas livianas caben a la vez
- R-LIV-003: Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento
- R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando
Depende de: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados El binding DEBE poder declarar cuántas pruebas livianas caben a la vez Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento El recibo DEBE decir en qué fila corrió cada comando
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-LIV-004: lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 (Recibo con la fila de cada comando y la marca de recheck tras la entrega)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el carril de pruebas de la máquina (`packages/engine/src/test-lane.ts`), el bloque `pruebas` del binding (`packages/adapter/src/machine-bindings.ts`) y la clave `test-lane-light` de `.valmen/config.yaml`. R-LIV-004 (campo `laneRow` del recibo) ya está en main por IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215; este ticket solo lo llena con `light`.
- Usuario o rol afectado: quien corre los gates de pruebas en una máquina con varios proyectos (caso real: TORRE-LAB con `pruebas: { destino: local, cupos: 1 }` y SaiOpenCloud con `test-lane` solo para los pesados) y los subagentes de una corrida que lanzan pruebas livianas a la vez.
- Comportamiento actual: el carril tiene una sola fila. `envolverConCarril` solo conoce `test-lane` (`test-lane.ts:238-239`) y marca todo con `laneRow: "heavy"` (`:248,:262,:270`). Un comando liviano no está en `test-lane`, así que corre sin tope: con tres livianas a la vez en TORRE-LAB no hay forma de limitarlas a 3 sin mezclarlas con los pesados (cupos: 1).
- Comportamiento esperado: una segunda fila. `test-lane-light` lista los prefijos livianos; `cupos-livianos` (entero >= 1) en `pruebas` fija cuántos caben a la vez; candados propios (`test-lane-light.lock`, `test-lane-light.<n>.lock`), sin esperarse con los pesados; el recibo guarda `laneRow: "light"`. Sin `test-lane-light` o sin `cupos-livianos`, todo queda como hoy.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta, por diseño de una sola fila. (1) `testLanePath(home, cupo)` solo produce `test-lane.lock` / `test-lane.<n>.lock` (`packages/engine/src/test-lane.ts:36-38`); no hay parámetro de fila. (2) `TestLaneRequest` y `withTestLane` toman `cupos` pero no fila (`:83-91`, `:128-137`), y `withTestLane` abre los candados con `testLanePath(request.home, cupo)` (`:143`). (3) `envolverConCarril` lee solo `configList(root, "test-lane")` y devuelve `undefined` si está vacío (`:238-239`), clasifica con `isLaneCommand(prefijos, invocation)` (`:243`) y pasa `cupos: pruebas.cupos` (`:249`). (4) `ResolvedMachineTests`/`MachineTestsBlock` no tienen `cuposLivianos` (`packages/adapter/src/machine-bindings.ts:24-37`); `resolveMachineTests` (`:167-174`), `parseTestsBlock` con `assertOnlyKeys(map, ["destino","cupos","paralelo"], ...)` (`:278`) y la serialización (`:152-158`) rechazarían `cupos-livianos` hoy. (5) `laneRow?: "heavy" | "light"` ya existe en `packages/gate/src/receipt.ts:141` y `packages/gate-command/src/command.ts:136`; solo se escribe `"heavy"`.
- Decisión de diseño ya tomada (design.md D1, opción B): clave nueva `test-lane-light` y `cupos-livianos`, sin tocar `test-lane` ni `cupos`; candados en archivos propios con el mismo mecanismo de N cupos. Interpretación de R-LIV-003: la fila de livianas solo actúa si están declarados `test-lane-light` Y `cupos-livianos`; si falta cualquiera, los livianos corren sin fila (como hoy) y `envolverConCarril` sigue devolviendo `undefined` si tampoco hay `test-lane`. Si un prefijo coincide con ambas listas, gana la pesada (la conservadora: no relaja un tope existente). En destino torre el cupo lo gobierna la torre: no se toma candado local, y el recibo lleva la fila que corresponda.
- Hipótesis pendientes: (a) `variablesDePruebas` exporta `VALMEN_PRUEBAS_CUPOS`; no se sabe si los scripts livianos necesitan `VALMEN_PRUEBAS_CUPOS_LIVIANOS`; no se agrega (no lo pide ninguna R-LIV) y se anota como decisión por defecto conservadora. (b) `valmen test-lane run --` toma siempre el carril pesado (D-003, `commands.ts:4937-4960`); no se le agrega opción de fila, porque ningún R-LIV lo pide. (c) El caso de TORRE-LAB no tiene datos reales reproducibles aquí: se cubre con una prueba determinista de 4 livianos y 2 pesados con candados reales en un `home` temporal.
- Consumidores afectados: `envolverConCarril` lo usan `evaluators.ts:295` (gate qa-mechanical/command) y `test-setup.ts:62` (preparación del ambiente); `pruebasDeLaMaquina`/`variablesDePruebas` los usa `qa-agent.ts:29`; `testLaneRunCommand` (`packages/cli/src/commands.ts:4944`) llama a `withTestLane` con la firma actual (debe seguir compilando y comportándose igual, fila pesada). Pruebas existentes que no deben cambiar: `tests/carril-pruebas.test.ts`, `tests/carril-cupos-destino.test.ts`, `tests/machine-bindings.test.ts`. Documentación: `docs/08-ADOPCION.md` §8 describe `pruebas`.
- Archivos y flujo investigados: `packages/engine/src/test-lane.ts` completo (270 líneas); `packages/adapter/src/machine-bindings.ts:20-37,145-175,270-295`; `packages/cli/src/commands.ts:4935-4983`; `packages/engine/src/evaluators.ts:285-300`; `packages/engine/src/test-setup.ts:50-80`; `packages/gate/src/receipt.ts:141`; spec m1 y design.md D1; memoria: FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215 y FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215 (mismo diseño de N cupos y bloque `pruebas`).
- Riesgos y compatibilidad: `withTestLane` y `testLanePath` son exportados por `@valmen/engine`; la fila nueva entra como parámetro opcional con defecto pesada para no romper llamadores. `cupos-livianos` debe validarse como entero >= 1 con el mismo `optionalPositiveInteger`; un binding existente sin la clave no cambia. Riesgo de cruce: los nombres `test-lane-light*.lock` no deben colisionar con `test-lane.<n>.lock` (no colisionan). Un cambio en `config.yaml` del proyecto requiere reiniciar nada: se lee en cada corrida.
- Impactos de sync, migración, Docker o despliegue: ninguno
- Supuestos: sin decisiones pendientes que requieran al PO; lo decidido arriba (D1, precedencia pesada, torre) se registra con `valmen agent-decision` al planificar.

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

- [ ] R-LIV-001: El proyecto DEBE poder declarar los prefijos de sus pruebas livianas aparte de los pesados
- [ ] R-LIV-002: El binding DEBE poder declarar cuántas pruebas livianas caben a la vez
- [ ] R-LIV-003: Sin la fila de livianas declarada, el carril NO DEBE cambiar de comportamiento
- [ ] R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando (solo la parte de «Fila de pruebas livianas con prefijos y cupos propios en el carril»; el resto lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215)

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
    "at": "2026-12-16T03:52:40.102Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:07.253Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
