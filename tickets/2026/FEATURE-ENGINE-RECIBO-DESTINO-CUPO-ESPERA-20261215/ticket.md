---
schema_version: 2
id: FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215
title: Recibo con destino, cupo usado y espera del carril de pruebas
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

# FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215

## Solicitud original

Parte del sprint: El recibo guarda el destino, el cupo usado y la espera, y los recibos anteriores se siguen leyendo.
- R-CUP-004: El recibo DEBE guardar el destino, el cupo usado y la espera
Depende de: FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El recibo DEBE guardar el destino, el cupo usado y la espera
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el resultado de cada comando del carril de pruebas que queda en el recibo de `qa-mechanical` (`commandResults`) guarda tres datos nuevos: el destino (`laneDestination`: `local` o `torre`), el cupo local que ocupó (`laneSlot`, entero desde 1) y la espera (`laneWaitMs`, que ya existe).
- Usuario o rol afectado: el PO y quien mide la holgura de cada equipo y de la torre (R-CUP-004); ningún usuario final ve cambios de pantalla.
- Comportamiento actual: el recibo guarda `laneWaitMs` y `laneOrphanPid` (`packages/gate-command/src/command.ts:128-130`, `packages/gate/src/receipt.ts:133-135`), pero no dice si el comando corrió en local o en la torre ni qué cupo ocupó; una espera de 0 en torre es indistinguible de una espera de 0 en local.
- Comportamiento esperado: con destino local el resultado lleva `laneDestination: "local"` y `laneSlot: N` (el cupo cuyo candado tomó); con destino torre lleva `laneDestination: "torre"`, `laneWaitMs: 0` y sin `laneSlot`; con la espera agotada lleva `laneDestination: "local"`, la espera y sin `laneSlot` (no ocupó cupo). Un recibo anterior, sin esos campos, se sigue leyendo igual: los campos son opcionales y aditivos.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta. `withTestLane` toma el candado de un cupo (`packages/engine/src/test-lane.ts:148-161`) pero no devuelve cuál: `TestLaneOutcome` solo trae `value`, `laneWaitMs` y `orphanPid` (`test-lane.ts:91-102`, `:196-201`). `envolverConCarril` conoce el destino (`test-lane.ts:229-232`) pero solo lo usa para decidir si toma el candado y para fijar `laneWaitMs: 0` en torre (`:232`); no lo escribe en el resultado (`:237-259`). `CommandCheckResult` (`gate-command/src/command.ts:86-131`) y `CommandResultRecord` (`gate/src/receipt.ts:~110-136`) no tienen los campos. El resultado entero viaja al recibo sin mapear: `evaluators.ts:325` y `:343` pasan `outcome.results` como `commandResults` y `receipt.ts:549-551` los guarda, así que basta añadir los campos en los dos tipos y en el envoltorio.
- Hipótesis pendientes: nombre del campo del cupo (`laneSlot`, decisión del agente por simetría con `laneWaitMs`/`laneOrphanPid`; reversible, solo es un nombre); no hay consumidor que agregue las esperas por destino aún (el escenario «un mes de recibos» de la spec se cubre con que el dato exista y se pueda sumar, sin informe nuevo; un informe sería otro ticket).
- Consumidores afectados: `envolverConCarril` y `withTestLane` (`packages/engine/src/test-lane.ts`), `valmen test-lane run` (`packages/cli/src/commands.ts:4942-4950`, usa `withTestLane` y construye `{timedOut:false,...laneWaitMs:0}` a mano para torre; no escribe recibo, solo se mantiene compilando si el tipo de salida cambia), `correrGrupo` (`command.ts:532`, copia el resultado con spread, por lo que los campos se propagan), `gate.ts:1113` (lee `commandResults`, sin tocar los campos nuevos) y las pruebas `tests/carril-cupos-destino.test.ts` y `tests/carril-pruebas.test.ts`, que deben seguir en verde sin editarse.
- Archivos y flujo investigados: `packages/engine/src/test-lane.ts` (completo), `packages/gate-command/src/command.ts:86-145,500-545`, `packages/gate/src/receipt.ts:85-150,246,549`, `packages/engine/src/evaluators.ts:295-343`, `packages/cli/src/commands.ts:4930-4968`, spec `.valmen/features/pruebas-por-equipo/spec/e2-carril/spec.md` (R-CUP-004). Memoria consultada con `buscar_memoria`: sin causa raíz previa; precedente directo FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113 (introdujo `laneWaitMs`).
- Riesgos y compatibilidad: campos opcionales y aditivos, como `commandResults` y `laneWaitMs` (`receipt.ts:252`): un recibo anterior no los trae y se sigue leyendo; ningún lector exige su presencia. El cambio de `TestLaneOutcome` añade un campo (`slot`) al caso `timedOut: false`; el único otro llamador, `commands.ts:4947`, debe seguir compilando (se le añade `slot` o se vuelve opcional). Riesgo de reutilización de recibo aprobado de `qa-mechanical` sobre el mismo árbol: no cambia.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin sincronización, sin migración, sin contenedores ni despliegue; solo tipos y un envoltorio del motor, con campos opcionales en el recibo).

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

- [ ] R-CUP-004: El recibo DEBE guardar el destino, el cupo usado y la espera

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
    "at": "2026-12-16T00:51:38.506Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T01:07:38.272Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T01:22:52.389Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por develop.av97 (recibo GR-20261215-FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215-analysis-1, canal cli, decidida 2026-12-16T01:22:52.384Z): Aprobado por el PO con AskUserQuestion: «Aprobar el análisis (Recomendado)». Proposición en banda: diagnostico_ubica_el_cambio=0,895; ninguna bajo 0,5. La regla de la delegación no aplicó porque un stop de otro ticket da por terminada DEL-20261215-001 (packages/engine/src/delegation.ts:271)."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T01:23:00.104Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se llama el campo del cupo en el resultado de un comando del carril?\",\"eleccion\":\"laneSlot, junto a laneDestination\",\"alternativas\":[\"laneCupo\",\"slot\"],\"criterio\":\"simetría con laneWaitMs y laneOrphanPid, que ya están en el recibo en inglés\",\"fuente\":\"packages/gate-command/src/command.ts:128\",\"reversion\":\"renombrar el campo opcional; los recibos anteriores no lo tienen\"}"
  }
]
```
