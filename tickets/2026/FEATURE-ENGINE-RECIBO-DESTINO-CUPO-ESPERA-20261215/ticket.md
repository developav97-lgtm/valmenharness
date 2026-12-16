---
schema_version: 2
id: FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215
title: Recibo con destino, cupo usado y espera del carril de pruebas
type: FEATURE
module: ENGINE
workflow_status: awaiting_user_tests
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
  1. Pruebas en rojo primero, en `tests/recibo-destino-cupo.test.ts` (archivo nuevo; no se editan `tests/carril-cupos-destino.test.ts` ni `tests/carril-pruebas.test.ts`): corren `runGate` de `qa-mechanical` sobre un laboratorio como el de `carril-cupos-destino.test.ts` y leen `commandResults` del recibo con `readReceipts` (C1, C2, C3, C4, C5, C6). Se ven fallar antes de implementar.
  2. `packages/gate-command/src/command.ts`, interfaz `CommandCheckResult` (junto a `laneWaitMs`, línea ~128): añadir `laneDestination?: "local" | "torre"` y `laneSlot?: number`, ambos opcionales (C1, C2, C3).
  3. `packages/gate/src/receipt.ts`, interfaz `CommandResultRecord` (junto a `laneWaitMs`, línea ~133): los mismos dos campos opcionales; el recibo guarda el resultado sin mapear (`receipt.ts:549-551`), así que no se toca más (C1, C2, C3, C5).
  4. `packages/engine/src/test-lane.ts`, `withTestLane` y el tipo `TestLaneOutcome`: en el caso `timedOut: false` añadir `slot: number` con el `cupo` cuyo candado se tomó (C1).
  5. `packages/engine/src/test-lane.ts`, `envolverConCarril`: con destino torre devolver `{ ...correr(entorno), laneWaitMs: 0, laneDestination: "torre" }` sin `laneSlot` (C2); con cupo tomado, añadir `laneDestination: "local"` y `laneSlot: salida.slot` (C1); con la espera agotada, añadir `laneDestination: "local"` sin `laneSlot` (C3); un comando fuera del carril sigue devolviendo `correr()` tal cual (C4).
  6. `packages/cli/src/commands.ts`, `testLaneRunCommand` (~4947): el literal de torre `{ timedOut: false, value, laneWaitMs: 0 }` añade `slot: 0` o `slot` opcional para seguir compilando; `valmen test-lane run` no escribe recibo y su comportamiento no cambia (C7).
  7. Verificar con los comandos de los criterios: `npx vitest run tests/recibo-destino-cupo.test.ts`, las dos pruebas existentes del carril y `npx tsc` (C1–C8). Una prueba existente en rojo se detiene y se reporta, no se edita.
- Impactos declarados: sincronización: ninguno (no hay datos sincronizados ni clientes que dependan de los campos; son opcionales y un recibo anterior sin ellos se sigue leyendo igual); migración: ninguna (no hay esquema ni datos que migrar); contenedores: ninguno (sin imagen ni publicación).
- Tamaño previsto: unas 190 líneas (40 de producción, 150 de pruebas), 8 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket con `git revert`; los campos son opcionales y aditivos, así que los recibos ya escritos con ellos siguen siendo legibles y los lectores existentes los ignoran. No hay datos que deshacer.

## Criterios de aceptación

- [x] C1: con destino local y un cupo tomado, el resultado del comando en el recibo lleva `laneDestination: "local"` y `laneSlot` igual al cupo cuyo candado tomó
  <!-- test: npx vitest run tests/recibo-destino-cupo.test.ts -->
- [x] C2: con destino torre, el resultado lleva `laneDestination: "torre"` y `laneWaitMs: 0`, sin `laneSlot`
  <!-- test: npx vitest run tests/recibo-destino-cupo.test.ts -->
- [x] C3: con la espera agotada, el resultado lleva `laneDestination: "local"` y su `laneWaitMs`, sin `laneSlot`
  <!-- test: npx vitest run tests/recibo-destino-cupo.test.ts -->
- [x] C4: un comando que no es del carril no recibe ninguno de los campos nuevos
  <!-- test: npx vitest run tests/recibo-destino-cupo.test.ts -->
- [x] C5: un recibo anterior sin los campos nuevos se sigue leyendo con `readReceipts`
  <!-- test: npx vitest run tests/recibo-destino-cupo.test.ts -->
- [x] C6: con dos cupos y el primero ocupado, el segundo comando queda con `laneSlot: 2`
  <!-- test: npx vitest run tests/recibo-destino-cupo.test.ts -->
- [x] C7: `valmen test-lane run` mantiene su comportamiento anterior en torre y en local
  <!-- test: npx vitest run tests/carril-cupos-destino.test.ts -->
- [x] C8: el comportamiento anterior del carril único (espera, huérfano y espera agotada) se mantiene
  <!-- test: npx vitest run tests/carril-pruebas.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado:
- `tests/recibo-destino-cupo.test.ts` (nuevo, 6 pruebas): vistas en rojo C1, C2, C3 y C6 antes de implementar; C4 y C5 son de regresión y pasaron desde el inicio.
- `packages/gate-command/src/command.ts` y `packages/gate/src/receipt.ts`: `laneDestination?` y `laneSlot?` opcionales.
- `packages/engine/src/test-lane.ts`: `withTestLane` devuelve `slot` (el cupo tomado); `envolverConCarril` anota destino y cupo (torre sin cupo, espera agotada sin cupo, fuera del carril sin cambios).
- `packages/cli/src/commands.ts`: el literal de torre de `testLaneRunCommand` añade `slot: 0`; sin cambio de comportamiento.

## Pruebas

Directorio: raíz del repositorio (o del worktree). Ambiente: Node 24, sin servicios externos.
- `npx vitest run tests/recibo-destino-cupo.test.ts` — esperado: 6 pruebas en verde (C1-C6).
- `npx vitest run tests/carril-cupos-destino.test.ts` — esperado: 11 en verde (C7).
- `npx vitest run tests/carril-pruebas.test.ts` — esperado: 9 en verde (C8).
- `npx tsc` — esperado: sin errores.
Validaciones manuales: ninguna.

## QA

```json
[]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de pruebas-por-equipo en verde: `npx vitest run`",
    "reference": "commit:d6b7cc8fa9c66b1d1c86f7e1f81c90e7e6265cd2",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S3: tests/recibo-destino-cupo.test.ts ejerce ejecutarCheck con el envoltorio real del carril (local con cupo, torre sin candado) y el recibo guarda laneDestination, laneSlot y laneWaitMs; valmen precision lee los 413 recibos qa-mechanical anteriores sin error. Sin qa-mechanical real con carril: ValmenHarness no declara test-lane; la primera corrida en SaiOpenCloud lo mostrará.",
    "reference": "commit:d6b7cc8fa9c66b1d1c86f7e1f81c90e7e6265cd2",
    "point_id": null
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_05 (0,86), criterio_06 (0,86)
  - autorización: POLITICA-POR-DEFECTO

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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T01:23:30.509Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T01:25:03.799Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:d480e5beef2e3a6671e409e9aec4b8c3126306af8a0208e4dfcc789899ac435f\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215-plan-1\",\"receiptStateHash\":\"sha256:9d928ffa16e6b61f8d8639a8a4d6f0efa7596e8ff98e229b111e3fe1aee4472f\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T01:25:03.799Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:d480e5beef2e3a6671e409e9aec4b8c3126306af8a0208e4dfcc789899ac435f."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T01:25:03.799Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T01:27:41.425Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T01:28:13.539Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T01:28:25.797Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":178,\"borradas\":4,\"total\":182,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/engine/src/test-lane.ts\",\"packages/gate-command/src/command.ts\",\"packages/gate/src/receipt.ts\",\"tests/recibo-destino-cupo.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T01:31:49.942Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T01:31:50.266Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T01:37:51.637Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-006\"]}"
  }
]
```
