---
schema_version: 2
id: BUGFIX-ENGINE-CUPO-RESERVA-WORKTREE-20261129
title: Reservas de worktree muertas se liberan solas al pedir la ola o crear worktree
type: BUGFIX
module: ENGINE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# BUGFIX-ENGINE-CUPO-RESERVA-WORKTREE-20261129

## Solicitud original

Parte del sprint: Contexto base y cupo. valmen sync genera el AGENTS corto, valmen contexto mide en vista previa, el brief arranca con un prefijo estable, el plan y el brief del tramo cuentan solo la dependencia integrada, y las reservas de worktree muertas se liberan solas.
- R-CUPO-001: Una reserva de worktree DEBE liberarse cuando su worktree ya no existe o su rama quedó integrada y retirada
- R-CUPO-002: Una reserva con worktree vivo y sin integrar NO DEBE liberarse
- R-CUPO-003: La reconciliación DEBE correr sola al pedir la ola y al crear un worktree
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Una reserva de worktree DEBE liberarse cuando su worktree ya no existe o su rama quedó integrada y retirada Una reserva con worktree vivo y sin integrar NO DEBE liberarse La reconciliación DEBE correr sola al pedir la ola y al crear un worktree
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la reserva de cupo de la máquina (`~/.valmen/machine-capacity.json`) que `journey worktree create` toma con intento `worktree` y que hoy solo se libera con `journey worktree remove`/`integrate` o con `cleanup`. Se añade la reconciliación de esas reservas y se dispara sola al pedir la ola y al crear un worktree.
- Usuario o rol afectado: la sesión orquestadora y el PO que lanzan corridas con worktree por ticket.
- Comportamiento actual: una reserva de worktree cuyo worktree se retiró a mano (o cuya rama ya se integró y se retiró por fuera de `remove`) queda para siempre en el archivo; con el tope de la máquina lleno, `journey worktree create` falla con «La capacidad de la máquina no tiene cupo» y nadie la libera salvo `valmen cleanup` explícito.
- Comportamiento esperado: R-CUPO-001 libera la reserva cuyo worktree ya no existe; R-CUPO-002 conserva la de un worktree vivo y sin integrar; R-CUPO-003 reconcilia sola antes de contar el cupo en `journey next --wave` y en `journey worktree create`, e informa cuántas liberó.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `reconcileMachineCapacity` (`packages/engine/src/machine-capacity.ts:164-230`) solo recupera por actividad: libera si la última actividad es `finished`/`failed` (`:187-190`) o si es `started`/`active` con pid muerto y tope vencido (`:191-195`). Para una reserva de intento `worktree` no hay actividad (`readExecutionActivity` devuelve vacío), así que `activity?.state !== "started" && ... !== "active"` retorna `true` y la reserva se conserva siempre (`:191`). Además el pid que guarda `claimMachineCapacity` (`:100`) es el del comando `create`, que termina en segundos, por lo que no sirve como señal de vida del worktree (la propia spec k5 lo dice). Ningún llamador reconcilia: `crearWorktree` solo hace `claimMachineCapacity` (`packages/engine/src/worktree.ts:236-247`) y falla si no hay cupo (`:242-246`); `journeyNextCommand` (`packages/cli/src/commands.ts:4489-4540`) no toca la capacidad; solo el despachador de preparación reconcilia (`packages/engine/src/journey-preparation.ts:478`), y `cleanup` libera una forma parecida y propia (`packages/engine/src/limpieza.ts:623-640`, exige pid muerto y carpeta ausente, pero solo corre a mano).
- Reproducción con datos reales (solo lectura, sin tocar `~/.valmen`): copia de `~/.valmen/bindings.local.yaml` y de `machine-capacity.json` a un HOME temporal, más una reserva `worktree-fantasma-muerto` (ticket inexistente, carpeta `.claude/worktrees/ticket-fantasma-muerto` ausente, pid 1999999 inexistente). `reconcileMachineCapacity({home})` devuelve `recuperadas: 0` y las 4 reservas siguen, con `libres: 0 de 3`. Estado real de la máquina al medir: 3 reservas `worktree` (agents-corto-subagente, tramo-dependencia-integrada, cupo-reserva-worktree), las tres con pid muerto (`kill -0` falla con «no such process») y las tres con worktree vivo en `git worktree list`: ejemplifica por qué el pid no puede decidir (R-CUPO-002) y por qué la carpeta sí. El archivo real no se modificó (mtime 01:31 sin cambio).
- Hipótesis pendientes: (H1) una reserva toma el cupo antes de que `git worktree add` cree la carpeta (`worktree.ts:236` frente a `:296`), de modo que una reconciliación concurrente vería «carpeta ausente» en un create en curso; se mitiga exigiendo además que el pid de la reserva no esté vivo. (H2) `journey next --wave` no cuenta reservas: su cupo sale de `concurrency - enCurso` (`packages/engine/src/journey-wave.ts:520`), con `enCurso` de señales de estado/worktree/actividad; por eso en la ola la reconciliación es de higiene y de aviso, no cambia cuántos tickets lista. (H3) `journey next` corre en modo `ask` (`commands.ts:4509`) y `MutationLock.run`/`atomicWrite` fallan en ese modo (`packages/core/src/fs.ts:109,183`): la reconciliación debe correr antes del `withAccessMode("ask")`, escribe fuera del registro, en `~/.valmen`.
- Consumidores afectados: `crearWorktree` (`worktree.ts:236`) y su salida CLI (`packages/cli/src/worktree.ts:48-55`); `journeyNextCommand` y su salida; `reconcileMachineCapacity` y su otro llamador, el despachador (`journey-preparation.ts:478`, que ganaría la regla sin cambio de código); `sesionVivaDelWorktree` (`worktree.ts:419-460`) y `limpieza.ts:623` leen las mismas reservas y no cambian. Pruebas vecinas: `tests/machine-capacity.test.ts` (reservas huérfanas), `tests/worktree-cli.test.ts`, `tests/worktree-avisos.test.ts`, `tests/journey-ola-cli.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/machine-capacity.ts`, `worktree.ts`, `worktree-git.ts` (`nombresDeWorktree`, carpeta `.claude/worktrees/ticket-<slug>`), `limpieza.ts`, `journey-limits.ts`, `journey-wave.ts`, `journey-preparation.ts`, `packages/cli/src/commands.ts`, `packages/cli/src/worktree.ts`, `packages/core/src/permissions.ts`, `~/.valmen/bindings.local.yaml` (capacidad 3) y la spec `.valmen/features/orquestacion-costos/spec/k5-cupo/spec.md`. La memoria (`buscar_memoria`) no trae un caso resuelto de este síntoma; los tickets FEATURE-ENGINE-INTEGRACION-WORKTREE-20261008 y FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129 explican de dónde sale la reserva y cuándo se libera hoy.
- Riesgos y compatibilidad: liberar una reserva viva dejaría correr más sesiones que el tope de la máquina, por eso la regla es conservadora: solo libera con carpeta ausente y pid ausente o muerto; ante un error leyendo, conserva. Una reserva de otro proyecto o máquina se trata igual que hoy (se retiene si el proyecto no resuelve). El formato de `machine-capacity.json` no cambia. La salida de `create` y de la ola gana una línea; ninguna línea existente cambia. `reconcileMachineCapacity` seguiría recuperando por actividad exactamente como hoy.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambio de motor y CLI local sobre un archivo de la máquina, sin migración ni despliegue.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan). La compuerta `plan` (cascade) dio REVIEW dos veces (recibos plan-1 y plan-2, ninguna proposición bajo 0,5); el PO aprobó el 2026-11-30 con AskUserQuestion: «Apruebo el plan (Recomendado)». Decisiones del agente D-001 (señal de reserva muerta) y D-002 (la ola reconcilia y avisa, no recorta), por ratificar.
- Alcance: regla de reservas de intento `worktree` en `reconcileMachineCapacity`, y su disparo en `crearWorktree` y `journey next --wave`. Exclusiones: el cálculo del cupo de la ola (D-002), `limpieza.ts:623` (su regla propia sigue), registrar el pid de la sesión que trabaja en el worktree.
- Pasos ordenados:
  1. Pruebas primero en rojo, `tests/cupo-reserva-worktree.test.ts` (fixture de `tests/machine-capacity.test.ts` y `tests/helpers/worktree-lab.ts`): una por regla y una de regresión por comando tocado (C1 a C8).
  2. `packages/engine/src/machine-capacity.ts`: exportar `INTENTO_DE_WORKTREE` (hoy en `worktree.ts:51`, que lo reexporta para no romper importadores); en el filtro de `reconcileMachineCapacity`, antes de la lectura de actividad, si `attemptId === INTENTO_DE_WORKTREE`: calcular la carpeta `join(project.root, ".claude/worktrees/ticket-<slug>")` con `slug = executionId` sin `worktree-`; liberar si no existe y (`pid` ausente o `!procesoVivo(pid)`); si existe, conservar; cualquier error de lectura conserva. Añadir `carpetaExiste?` inyectable y `motivos` en `ReconcileMachineCapacityResult` («worktree inexistente: <ticket>») (C1, C2, C3).
  3. `packages/engine/src/worktree.ts`, `crearWorktree` (antes de `claimMachineCapacity`, `:236`): con proyecto declarado, `reconcileMachineCapacity({ home, procesoVivo })` y devolver `liberadas` en `WorktreeCreado`; un fallo al reconciliar se anota en `avisos` y no impide crear (C4, C7).
  4. `packages/cli/src/worktree.ts` (`create`, `:48-55`): imprimir «Reservas muertas liberadas: N» solo si N > 0 (C4).
  5. `packages/cli/src/commands.ts`, `journeyNextCommand` (`:4489`): antes de `withAccessMode("ask")`, reconciliar con el `home` de las opciones y anteponer a la salida de la ola «Reservas de worktree liberadas: N» si N > 0; un error se vuelve aviso y la ola sigue (C5, C6).
  6. Correr los tres archivos de prueba del ticket y `npx tsc`, `valmen secrets`, y pasar el ticket a `awaiting_user_tests`.
- Impactos declarados: sin sincronización, sin migración y sin contenedores: no cambia el formato de `machine-capacity.json` ni hay datos ya sincronizados que tocar; la reconciliación escribe solo ese archivo local de la máquina, fuera del registro.
- Tamaño previsto: unas 230 líneas (70 de producción, 160 de pruebas), 8 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit; la regla de worktree sale de `reconcileMachineCapacity` y las reservas vuelven a conservarse todas, como hoy; `valmen cleanup` sigue liberando a mano. Una reserva ya liberada por error se restituye con otro `journey worktree create` (la carpeta existe y falla con «ya existe»: se reclama a mano con `claimMachineCapacity`), por eso la regla exige carpeta y pid ausentes.

## Criterios de aceptación

- [x] C1: la reconciliación libera una reserva de intento `worktree` cuya carpeta no existe y cuyo pid no está vivo, y lo dice con «worktree inexistente» (R-CUPO-001)
<!-- test: npx vitest run tests/cupo-reserva-worktree.test.ts -t "worktree inexistente" -->
- [x] C2: la reconciliación conserva una reserva de intento `worktree` cuya carpeta existe y cuya rama no está integrada, aunque su pid esté muerto (R-CUPO-002)
<!-- test: npx vitest run tests/cupo-reserva-worktree.test.ts -t "worktree vivo" -->
- [x] C3: la reconciliación conserva una reserva sin carpeta cuyo pid sigue vivo, porque su creación está en curso
<!-- test: npx vitest run tests/cupo-reserva-worktree.test.ts -t "creación en curso" -->
- [x] C4: `journey worktree create` reconcilia antes de reclamar el cupo, crea el worktree con el tope lleno de reservas muertas y dice cuántas liberó (R-CUPO-003)
<!-- test: npx vitest run tests/cupo-reserva-worktree.test.ts -t "al crear" -->
- [x] C5: `journey next --wave` libera dos reservas de worktrees inexistentes con tope 2, lista dos tickets y dice «liberadas: 2» (R-CUPO-003)
<!-- test: npx vitest run tests/cupo-reserva-worktree.test.ts -t "ola" -->
- [x] C6: `journey next --wave` sin reservas muertas imprime la misma salida que antes, sin línea de liberadas
<!-- test: npx vitest run tests/journey-ola-cli.test.ts -->
- [x] C7: `journey worktree create` con el tope lleno de reservas vivas sigue fallando con «no tiene cupo»
<!-- test: npx vitest run tests/worktree-cli.test.ts -->
- [x] C8: la reconciliación por actividad `finished` o `failed` sigue recuperando como antes
<!-- test: npx vitest run tests/machine-capacity.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado (D-001, D-002), prueba primero: `tests/cupo-reserva-worktree.test.ts` nació en rojo (6 de 10 fallaban) y quedó en verde.

- `packages/engine/src/machine-capacity.ts`: `INTENTO_DE_WORKTREE` vive aquí (`worktree.ts` lo reexporta); `reconcileMachineCapacity` libera una reserva de intento `worktree` cuando su carpeta `.claude/worktrees/ticket-<slug>` no existe y el pid falta o no está vivo; carpeta presente, pid vivo o cualquier error de lectura la conservan. Nuevos `carpetaExiste?` inyectable y `motivos` («worktree inexistente: <ticket>»).
- `packages/engine/src/worktree.ts`: `crearWorktree` reconcilia antes de reclamar el cupo y devuelve `liberadas`; un fallo al reconciliar se anota en `avisos` y no impide crear.
- `packages/cli/src/worktree.ts`: `create` imprime «Reservas muertas liberadas: N» solo si N > 0.
- `packages/cli/src/commands.ts`: `journey next --wave` reconcilia antes de calcular la ola y antepone «Reservas de worktree liberadas: N» si N > 0; un error se vuelve aviso y la ola sigue. El cálculo del cupo de la ola no cambia (D-002).
- Sin tocar: `limpieza.ts`, el formato de `machine-capacity.json`, el pid de la sesión del worktree.

## Pruebas

Directorio: raíz del repositorio (o su worktree). Ambiente: Node 24, `npm install` hecho; las pruebas usan HOME temporal y no tocan `~/.valmen/machine-capacity.json`.

- `npx vitest run tests/cupo-reserva-worktree.test.ts` (C1 a C5, C7; filtros `-t "worktree inexistente"`, `"worktree vivo"`, `"creación en curso"`, `"al crear"`, `"ola"`): 11 pruebas en verde.
- `npx vitest run tests/journey-ola-cli.test.ts` (C6): 12 en verde.
- `npx vitest run tests/worktree-cli.test.ts` (C7): 6 en verde.
- `npx vitest run tests/machine-capacity.test.ts` (C8): 12 en verde.
- Validación manual: ninguna; el cambio no toca interfaz.

- Resultado del PO: Ratifico todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "commit:b1401b8ab71cb679db010223961eae3d86e3b53a",
    "environment": "checkout principal, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan",
    "reference": "commit:e39a031de1cda4fbeadddfa81da5aa80f0d466e7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-30",
    "kind": "x-e2e",
    "description": "E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt",
    "reference": "worktree:sha256:61f97d5dd29d6de14f2419bfbac9cc7e18cada84c69930d41cef03640f5f3c8c",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/machine-capacity.ts",
      "packages/engine/src/worktree.ts",
      "packages/cli/src/worktree.ts",
      "packages/cli/src/commands.ts",
      "tests/cupo-reserva-worktree.test.ts"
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
    "date": "2026-11-30",
    "technical_summary": "reconcileMachineCapacity libera la reserva de worktree con carpeta ausente y pid muerto; corre al crear worktree y al pedir la ola.",
    "functional_summary": "El cupo de la máquina ya no queda tomado por reservas muertas.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: el formato de machine-capacity.json no cambia."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-aeec5c5bc5daefa14",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-aeec5c5bc5daefa14, leído de su transcripción. claude-sonnet-5-5: entrada 58, escritura de caché 109330, lectura de caché 3165241, salida 19996. El total incluye la caché leída.",
    "input_tokens": 109388,
    "output_tokens": 19996,
    "total_tokens": 3294625,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-aeec5c5bc5daefa14",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ab8bb111358447642",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ab8bb111358447642, leído de su transcripción. claude-sonnet-5-5: entrada 54, escritura de caché 136947, lectura de caché 3051212, salida 18266. El total incluye la caché leída.",
    "input_tokens": 137001,
    "output_tokens": 18266,
    "total_tokens": 3206479,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ab8bb111358447642",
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
    "date": "2026-11-29",
    "at": "2026-11-29T15:54:10.040Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T06:34:21.666Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Con qué señal se da por muerta una reserva de worktree?\",\"eleccion\":\"Carpeta .claude/worktrees/ticket-<slug> ausente y pid de la reserva ausente o no vivo (conserva ante error de lectura)\",\"alternativas\":[\"Solo carpeta ausente\",\"Carpeta ausente o rama integrada (aunque la carpeta exista)\",\"Usar el pid como señal de vida\"],\"criterio\":\"El pid es el del comando create y muere en segundos (las 3 reservas reales tienen pid muerto con worktree vivo), así que no decide la vida; la carpeta sí. El pid vivo solo protege un create en curso, que reserva antes de crear la carpeta. Una rama integrada con carpeta presente puede ser un --conservar deliberado.\",\"fuente\":\"packages/engine/src/worktree.ts:236-296; packages/engine/src/machine-capacity.ts:100,191; .valmen/features/orquestacion-costos/spec/k5-cupo/spec.md:7-12\",\"reversion\":\"Quitar la rama de worktree de reconcileMachineCapacity: vuelve a retener todas las de intento worktree; cleanup sigue disponible\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T06:34:22.426Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿La ola cuenta reservas de la máquina?\",\"eleccion\":\"No: la ola solo reconcilia y avisa cuántas liberó; su cupo sigue siendo concurrency - enCurso, y la reconciliación corre antes del modo ask\",\"alternativas\":[\"Recortar la ola por availableSlots de la máquina\",\"No reconciliar en la ola\"],\"criterio\":\"journey-wave no lee capacidad hoy; sumarla cambia el reparto de la ola y excede la spec, que pide reconciliar antes de contar y decir cuántas se liberaron. El escenario de R-CUPO-003 se cumple igual.\",\"fuente\":\"packages/engine/src/journey-wave.ts:520; packages/cli/src/commands.ts:4509; .valmen/features/orquestacion-costos/spec/k5-cupo/spec.md:26-31\",\"reversion\":\"Quitar la llamada de reconciliación en journeyNextCommand; la ola vuelve a su salida actual\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T06:34:27.233Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T06:35:56.766Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-30",
    "at": "2026-11-30T12:58:29.381Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:7c7b98dd4c1dc531d0d4d9842f595121573ba8c178d8c509ec183de51e05fad6\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-30",
    "at": "2026-11-30T12:59:00.184Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261130-BUGFIX-ENGINE-CUPO-RESERVA-WORKTREE-20261129-plan-2, canal cli, decidida 2026-11-30T12:59:00.180Z): PO por AskUserQuestion el 2026-11-30: «Apruebo el plan (Recomendado)». La pregunta le mostró criterio_06=0.88, criterio_07=0.69 y criterio_08=0.66 en banda (ninguna bajo 0,5): son criterios de regresión (salida de la ola sin reservas muertas, fallo «no tiene cupo» con reservas vivas, reconciliación por actividad) que el plan cubre con pruebas en tests/cupo-reserva-worktree.test.ts; el cambio es reversible con revert."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-30",
    "at": "2026-11-30T12:59:00.743Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:7c7b98dd4c1dc531d0d4d9842f595121573ba8c178d8c509ec183de51e05fad6."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-30",
    "at": "2026-11-30T12:59:00.743Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-30",
    "at": "2026-11-30T12:59:01.204Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-30",
    "at": "2026-11-30T13:05:01.166Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-30",
    "at": "2026-11-30T13:13:12.412Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":312,\"borradas\":4,\"total\":316,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/cli/src/worktree.ts\",\"packages/engine/src/machine-capacity.ts\",\"packages/engine/src/worktree.ts\",\"tests/cupo-reserva-worktree.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-30",
    "at": "2026-11-30T15:52:42.169Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T16:07:50.626Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T16:08:31.503Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T16:10:38.974Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:32.346Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:32.714Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:32.982Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:33.384Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:33.911Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:34.222Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:34.524Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:34.779Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:35.055Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
