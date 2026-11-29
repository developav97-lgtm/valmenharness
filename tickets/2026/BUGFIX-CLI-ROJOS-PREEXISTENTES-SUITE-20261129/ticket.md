---
schema_version: 2
id: BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129
title: Rojos preexistentes de la suite y de tsc -b
type: BUGFIX
module: CLI
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129

## Solicitud original

La suite completa (npx vitest run) en 20ca0a66 deja en rojo tests/qa-agent.test.ts («imprime el veredicto, sale con éxito si aprueba y no escribe en el ticket», sale con 3 en lugar de 0) y tests/qa-por-politica.test.ts («una sesión desatendida puede cerrar por política, pero qa-close sigue rechazándola», sale con 3). Ambas ya fallaban en la base 2f5eeab7, antes de la corrida JOR-20261129, y siguen fallando con CLAUDECODE y VALMEN_UNATTENDED fuera del entorno. Además, npx tsc -b da tres errores de tipos en pruebas: tests/comando-unico-ngtest.test.ts:75 (TS2322), tests/gate-reuso-arbol.test.ts:152 (TS18048) y tests/verificador-pantallas.test.ts:177 (TS2322). Por estos rojos no se pudo anexar la evidencia x-suite de los sprints S1 y S3 de orquestacion-tramos, porque add-evidence exige un ticket causante. Se pide diagnosticar la causa de cada uno, corregirla y dejar la suite y tsc -b en verde. Decisión del PO del 2026-11-29 (AskUserQuestion): «Proponer BUGFIX (Recomendado)»; pedido de abrirlo: «abre el BUGFIX de los rojos preexistentes».

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: dos pruebas de vitest en rojo (`tests/qa-agent.test.ts:336` y `tests/qa-por-politica.test.ts:327`) y tres errores de `npx tsc -b` en pruebas (`tests/comando-unico-ngtest.test.ts:75`, `tests/gate-reuso-arbol.test.ts:152`, `tests/verificador-pantallas.test.ts:177`). Todo está en archivos de prueba: el código de producción se comporta como piden sus tickets.
- Usuario o rol afectado: el orquestador y el PO, que no pueden anexar la evidencia x-suite de un sprint (add-evidence exige un ticket causante) mientras la suite y `tsc -b` no estén en verde.
- Comportamiento actual: `npx vitest run tests/qa-agent.test.ts tests/qa-por-politica.test.ts` da 2 fallidas de 25 (exit 3 en lugar de 0), con y sin `CLAUDECODE`, `VALMEN_UNATTENDED` y `CLAUDE_CODE_ENTRYPOINT` en el entorno; `npx tsc -b` da TS2322, TS18048 y TS2322.
- Comportamiento esperado: las 25 pruebas de esos dos archivos pasan sin depender de la fecha real, y `npx tsc -b` termina sin errores; ninguna aserción cambia.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  1. Rojos de vitest — bomba de tiempo en las pruebas, no un defecto del entorno ni del código. Las dos pruebas crean la autorización de QA con el reloj fijo `AHORA = 2026-10-06T08:00Z` (`tests/qa-agent.test.ts:31`, `tests/qa-por-politica.test.ts:31`) y `validDays: 30` (`tests/qa-agent.test.ts:99-111`, `tests/qa-por-politica.test.ts:127-139`), así que vence el 2026-11-05 (`packages/engine/src/qa-authorization.ts:220`). Pero los comandos que prueban no reciben reloj: `qaAgentCommand` llama a `correrQaAgent` sin `ahora` (`packages/cli/src/commands.ts:4318-4337`) y `qaPolicyCloseCommand` a `cerrarQaPorPolitica` sin `ahora` (`packages/cli/src/commands.ts:4294-4301`), y ambos toman `new Date()` (`packages/engine/src/qa-agent.ts:92`, `packages/engine/src/qa-policy-close.ts:41`). Desde el 2026-11-05 la autorización ya no está vigente con la fecha real (`packages/engine/src/qa-authorization.ts:293`): la salida capturada del comando es «NO APRUEBA ✗ no elegible (autorizacion): ninguna autorización vigente cubre el tipo BUGFIX y el módulo POS» y «El ticket ya no es elegible: autorizacion (…)», exit 3. Las pruebas se introdujeron en 793479cf (2026-10-06, SECURITY-ENGINE-COMPUERTA-QA-AGENT-20261005) y 794e31f3 (2026-10-07, SECURITY-ENGINE-QA-POR-POLITICA-20261005), cuando la fecha real caía dentro de los 30 días; por eso ya fallaban en 2f5eeab7. Comprobación: en copias temporales de los dos archivos, fijar solo `Date` en `AHORA` alrededor de la llamada al comando (`vi.useFakeTimers({ toFake: ["Date"], now: AHORA })`) deja 25 de 25 en verde, con las variables de Claude presentes en el entorno.
  2. `tests/comando-unico-ngtest.test.ts:75` (TS2322): la función auxiliar `valores` declara `(number | null)[]` pero `PropositionAnswer.value` es opcional (`packages/gate/src/decide.ts:409`, así desde 67f978f7 del 2026-09-21); el error nació con la prueba en 1b0dc56c (2026-11-09, IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109).
  3. `tests/gate-reuso-arbol.test.ts:152` (TS18048): `nuevo.notes.join` sobre `notes?: readonly string[]` (`packages/gate/src/receipt.ts:487`); nació con la prueba en 6b0b4dde (2026-11-09, FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109).
  4. `tests/verificador-pantallas.test.ts:177` (TS2322): `const conRecibo = (): void => appendReceipt(...)` devuelve en expresión el `string` de `appendReceipt` (`packages/engine/src/receipts.ts:193-197`, que devuelve `string` desde antes de la prueba); nació con la prueba en cf861b7f (2026-11-13, FEATURE-ENGINE-VERIFICADOR-PANTALLAS-20261113).
  Los tres errores de tipos no se ven en vitest porque vitest no comprueba tipos; precedente con la misma forma: CHORE-ENGINE-TIPOS-PRUEBAS-TYPECHECK-VERDE-20261101 (`tickets/2026/CHORE-ENGINE-TIPOS-PRUEBAS-TYPECHECK-VERDE-20261101/ticket.md:49`), corregido sin tocar aserciones.
- Hipótesis pendientes: ninguna; la hipótesis ambiental (CLAUDECODE, VALMEN_UNATTENDED, CLAUDE_CODE_ENTRYPOINT) quedó descartada: fallan igual con `env -u` y pasan con el reloj fijo aun con esas variables puestas.
- Consumidores afectados: solo la suite (`npx vitest run`) y `npx tsc -b`; la evidencia x-suite de los sprints S1 y S3 de orquestacion-tramos. Ningún comando ni paquete de producción cambia.
- Archivos y flujo investigados: `tests/qa-agent.test.ts`, `tests/qa-por-politica.test.ts`, `packages/cli/src/commands.ts:4294-4345`, `packages/engine/src/qa-agent.ts:92`, `packages/engine/src/qa-policy-close.ts:41`, `packages/engine/src/qa-authorization.ts:210-295`, `packages/gate/src/decide.ts:405-409`, `packages/gate/src/receipt.ts:487`, `packages/engine/src/receipts.ts:193`, `tsconfig.json` (strict, exactOptionalPropertyTypes); memoria consultada con `buscar_memoria` (sin aprendizaje previo sobre la bomba de tiempo).
- Riesgos y compatibilidad: bajo; cambios solo en pruebas. Fijar el reloj con `toFake: ["Date"]` no congela temporizadores ni los procesos `git` que lanzan las pruebas. Alternativa descartada: añadir una bandera `--ahora` a los comandos, que amplía la superficie de producción para servir a una prueba.
- Impactos de sync, migración, Docker o despliegue: ninguno.

## Plan

- Gate de plan y aprobación: pendiente; lo decide la política por defecto del PO sobre el recibo del gate de plan (BUGFIX elegible, sin SECURITY ni impactos).
- Modo de trabajo: harness completo, porque el ticket ya está registrado y lo pidió el PO; el cambio es chico y solo de pruebas.
- Pasos ordenados:
  1. `tests/qa-agent.test.ts:336` («imprime el veredicto…»): importar `vi` de vitest (`:19`) y fijar solo `Date` en `AHORA` alrededor de `qaAgentCommand` (`:342`) con `vi.useFakeTimers({ toFake: ["Date"], now: AHORA })` y `vi.useRealTimers()` en un `finally`. Las aserciones `:343-345` no cambian. Es la corrección del reloj de la prueba (bomba de tiempo de 793479cf, SECURITY-ENGINE-COMPUERTA-QA-AGENT-20261005), no un cambio de comportamiento: se declara aquí por la regla de pruebas en rojo. (C1)
  2. `tests/qa-por-politica.test.ts:327` («una sesión desatendida…»): importar `vi` (`:12`) y fijar `Date` en `AHORA` alrededor de `qaPolicyCloseCommand` (`:339`), restaurando el reloj en el `finally` existente (`:340`). Aserciones sin cambio; bomba de tiempo de 794e31f3 (SECURITY-ENGINE-QA-POR-POLITICA-20261005). (C2)
  3. `tests/comando-unico-ngtest.test.ts:73`: el tipo de retorno de `valores` pasa a `(number | null | undefined)[]`, que es lo que devuelve el `map` sobre `PropositionAnswer.value?` (`packages/gate/src/decide.ts:409`); el valor en tiempo de ejecución y las aserciones no cambian. Error de tipos nacido en 1b0dc56c (IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109). (C3, C4)
  4. `tests/gate-reuso-arbol.test.ts:152`: `(nuevo.notes ?? []).join("\n")`; la aserción `toContain(origen.id)` sigue igual y sigue fallando si no hay notas. Error nacido en 6b0b4dde (FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109). (C3, C4)
  5. `tests/verificador-pantallas.test.ts:177`: `conRecibo` pasa a cuerpo de bloque `{ appendReceipt(PATHS(), ID, reciboVigente()); }`, descartando el `string` devuelto; mismo efecto. Error nacido en cf861b7f (FEATURE-ENGINE-VERIFICADOR-PANTALLAS-20261113). (C3, C4)
  6. Correr `npx vitest run tests/qa-agent.test.ts tests/qa-por-politica.test.ts`, `npx vitest run tests/comando-unico-ngtest.test.ts tests/gate-reuso-arbol.test.ts tests/verificador-pantallas.test.ts` y `npx tsc -b`, y revisar con `git diff --stat` que solo cambian los cinco archivos de prueba. (C1, C2, C3, C4, C5)
- Pruebas: no se agregan pruebas nuevas; las dos pruebas en rojo son la reproducción del defecto (rojo antes del arreglo, comprobado el 2026-11-29 con y sin las variables de Claude) y `npx tsc -b` es la de los tres errores de tipos. No se toca ningún comando, así que no hay prueba de regresión por comando.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores.
- Tamaño previsto: unas 20 líneas, todas de pruebas (0 de producción), 5 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit de implementación (`git revert <hash>`); solo toca cinco archivos de `tests/`.

## Criterios de aceptación

- [x] C1: la prueba «imprime el veredicto, sale con éxito si aprueba y no escribe en el ticket» de tests/qa-agent.test.ts pasa con la fecha real posterior al vencimiento de la autorización
      <!-- test: npx vitest run tests/qa-agent.test.ts -->
- [x] C2: la prueba «una sesión desatendida puede cerrar por política, pero qa-close sigue rechazándola» de tests/qa-por-politica.test.ts pasa con la fecha real posterior al vencimiento de la autorización
      <!-- test: npx vitest run tests/qa-por-politica.test.ts -->
- [x] C3: npx tsc -b termina sin errores de tipos
      <!-- test: npx tsc -b -->
- [x] C4: las pruebas de los tres archivos corregidos por tipos siguen en verde
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts tests/gate-reuso-arbol.test.ts tests/verificador-pantallas.test.ts -->
- [x] C5: el diff de implementación solo toca los cinco archivos de tests/ nombrados en el plan, sin cambiar ninguna aserción
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Rojo confirmado antes de editar: 2 pruebas (qa-agent, qa-por-politica) y 3 errores de `tsc -b`. Cambios solo en tests/, sin tocar ninguna aserción:
- tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: `vi.useFakeTimers({ toFake: ["Date"], now: AHORA })` alrededor del comando, `vi.useRealTimers()` en `finally` (corrección del reloj de la prueba, no cambio de comportamiento).
- tests/comando-unico-ngtest.test.ts: tipo de retorno `(number | null | undefined)[]`.
- tests/gate-reuso-arbol.test.ts: `(nuevo.notes ?? []).join("\n")`.
- tests/verificador-pantallas.test.ts: `conRecibo` con cuerpo de bloque.

## Pruebas

Directorio: raíz del repositorio. Ambiente: Node 24, sin variables especiales.
- `npx vitest run tests/qa-agent.test.ts tests/qa-por-politica.test.ts` → 25 pruebas en verde.
- `npx vitest run tests/comando-unico-ngtest.test.ts tests/gate-reuso-arbol.test.ts tests/verificador-pantallas.test.ts` → 40 en verde.
- `npx tsc -b` → sin errores.
- Manual (C5): `git diff --stat` solo muestra los cinco archivos de tests/ del plan.

- Resultado del PO: Apruebo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "commit:00728cac95eb02c44d2ed33ed1ee2e366e811676",
    "environment": "local, checkout principal: contrato de Pruebas, E2E por CLI y suite completa en 9aa86173",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores",
    "reference": "worktree:sha256:1e9fe36cd4295595a52bc81f507be0ceac0a697df44ecba8f28d7d22b5cbc6e7",
    "point_id": null,
    "affected_files": [
      "tests/comando-unico-ngtest.test.ts",
      "tests/gate-reuso-arbol.test.ts",
      "tests/qa-agent.test.ts",
      "tests/qa-por-politica.test.ts",
      "tests/verificador-pantallas.test.ts"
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
    "date": "2026-11-29",
    "technical_summary": "Rojos preexistentes de la suite y de tsc -b; detalle en Plan e Implementación del ticket",
    "functional_summary": "Rojos preexistentes de la suite y de tsc -b",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "none"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a69e421e5342162a0",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a69e421e5342162a0, leído de su transcripción. claude-opus-5-5: entrada 84, escritura de caché 119653, lectura de caché 3864976, salida 19190. El total incluye la caché leída.",
    "input_tokens": 119737,
    "output_tokens": 19190,
    "total_tokens": 4003903,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a69e421e5342162a0",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a42aa3434ceeead62",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a42aa3434ceeead62, leído de su transcripción. claude-sonnet-5-5: entrada 18, escritura de caché 90040, lectura de caché 677957, salida 4433. El total incluye la caché leída.",
    "input_tokens": 90058,
    "output_tokens": 4433,
    "total_tokens": 772448,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a42aa3434ceeead62",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 4 tickets (FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129 ×108, FEATURE-ENGINE-RELEVO-TRAMO-20261129 ×93, FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129 ×63, BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129 ×22), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 108772790 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: orquestacion-tramos\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde",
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
    "date": "2026-11-29",
    "at": "2026-11-29T17:25:10.555Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T17:32:38.789Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T17:34:18.067Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T17:35:19.572Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:e30a64445ef017848caf4d5b10baabb58c6f956ed725d1050ff5a5f5b2f6ae6d\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129-plan-1\",\"receiptStateHash\":\"sha256:a6a456cf06b9ed8dfcc4b4d5d53ff4aad2a7ff11de0aebf1dd6d07808b8b2234\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T17:35:20.145Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:e30a64445ef017848caf4d5b10baabb58c6f956ed725d1050ff5a5f5b2f6ae6d."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T17:35:20.145Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T17:35:36.132Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T17:37:54.485Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T17:38:06.204Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":16,\"borradas\":6,\"total\":22,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"tests/comando-unico-ngtest.test.ts\",\"tests/gate-reuso-arbol.test.ts\",\"tests/qa-agent.test.ts\",\"tests/qa-por-politica.test.ts\",\"tests/verificador-pantallas.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:05.174Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:05.568Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:07.213Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:07.494Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:07.882Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:08.401Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:08.716Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:09.118Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:09.485Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:22.489Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Apruebo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:09.303Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
