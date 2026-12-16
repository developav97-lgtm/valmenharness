---
schema_version: 2
id: FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215
title: Recibo con destino, cupo usado y espera del carril de pruebas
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

- Resultado del PO: corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/recibo-destino-cupo.test.ts (6/6), carril-cupos-destino (11/11), carril-pruebas (9/9); npx tsc (0)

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
    "description": "npx vitest run tests/recibo-destino-cupo.test.ts (6/6), carril-cupos-destino (11/11), carril-pruebas (9/9); npx tsc (0)",
    "reference": "worktree:sha256:ca0df0e6a5d678ea6e27e7d466bc3d7257836c4a90d47646714a35e5572e7642",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/test-lane.ts",
      "packages/gate-command/src/command.ts",
      "packages/gate/src/receipt.ts",
      "packages/cli/src/commands.ts",
      "tests/recibo-destino-cupo.test.ts"
    ]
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
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-12-15",
    "technical_summary": "laneDestination y laneSlot opcionales en el resultado de cada comando del carril y en el recibo",
    "functional_summary": "El recibo dice dónde corrió cada prueba, qué cupo usó y cuánto esperó, para medir la holgura",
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
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a91a583fee8ba1e06",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a91a583fee8ba1e06, leído de su transcripción. claude-sonnet-5-5: entrada 44, escritura de caché 68706, lectura de caché 1156091, salida 7861. El total incluye la caché leída.",
    "input_tokens": 68750,
    "output_tokens": 7861,
    "total_tokens": 1232702,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a91a583fee8ba1e06",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a908ea389b910be0b",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a908ea389b910be0b, leído de su transcripción. claude-sonnet-5-5: entrada 22, escritura de caché 64033, lectura de caché 496292, salida 4841. El total incluye la caché leída.",
    "input_tokens": 64055,
    "output_tokens": 4841,
    "total_tokens": 565188,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a908ea389b910be0b",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ae71bdb43646dd214",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ae71bdb43646dd214, leído de su transcripción. claude-sonnet-5-5: entrada 26, escritura de caché 64027, lectura de caché 709265, salida 9279. El total incluye la caché leída.",
    "input_tokens": 64053,
    "output_tokens": 9279,
    "total_tokens": 782597,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ae71bdb43646dd214",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:40.471Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:03.664Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:03.799Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:03.940Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:04.062Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:04.267Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:04.597Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:04.713Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:04.831Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:04.962Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:05.082Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
