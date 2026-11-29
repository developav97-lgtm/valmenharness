---
schema_version: 2
id: FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129
title: Retiro seguro de worktrees integrados al integrar y con worktree prune
type: FEATURE
module: ENGINE
workflow_status: planned
qa_status: pending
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

# FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129

## Solicitud original

Parte del sprint: Base independiente. `journey plan --tramos` parte la feature sin romper dependencias, el registro acepta el consumo del orquestador como dato aparte y el worktree se retira al integrar, con `worktree prune` en vista previa.
- R-WT-001: `journey worktree integrate` DEBE retirar el worktree por defecto cuando la rama quedó integrada
- R-WT-003: La limpieza automática NO DEBE borrar un worktree con cambios sin commit ni uno de una sesión viva
- R-WT-004: `valmen worktree prune` DEBE hacer lo mismo a pedido, primero en vista previa
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `journey worktree integrate` DEBE retirar el worktree por defecto cuando la rama quedó integrada La limpieza automática NO DEBE borrar un worktree con cambios sin commit ni uno de una sesión viva `valmen worktree prune` DEBE hacer lo mismo a pedido, primero en vista previa
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-WT-003: lo cubre FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129 (Relevo y cierre de jornada retiran worktrees integrados y reportan espacio)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el retiro del worktree de ticket al integrar (`valmen journey worktree integrate`) pasa a ser el comportamiento por defecto, con `--conservar` para evitarlo; y un comando nuevo `valmen worktree prune` que retira a pedido los worktrees integrados y limpios, en vista previa sin `--confirm`. Ambos caminos conservan un worktree con cambios sin commit o de una sesión viva y lo listan con su motivo. R-WT-002 (relevo y cierre de jornada) y el resto de R-WT-003 quedan en FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129.
- Usuario o rol afectado: el orquestador de la corrida orquestada (integra un ticket por vez) y la persona que limpia la máquina a mano.
- Comportamiento actual: `journey worktree integrate` solo integra; el retiro exige `--retirar` y sin él el worktree, la rama y el cupo quedan (`packages/cli/src/worktree.ts:80`). No existe `valmen worktree prune`: la limpieza a pedido es `valmen cleanup`, que además quita respaldos de sync y conserva todo worktree de un ticket sin cerrar. Ningún camino mira si la sesión del worktree sigue viva.
- Comportamiento esperado: `integrate --id <ID>` integra y retira worktree, rama y cupo; si el retiro falla, la integración sigue valiendo y la salida dice cómo retirarlo; con `--conservar` no retira. `valmen worktree prune` lista lo que retiraría y el espacio que liberaría sin tocar nada; con `--confirm` lo retira. Un worktree sucio queda como «árbol sucio» y uno con sesión viva como «sesión viva»; nunca se usa `--force` ni `git branch -D`.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - H1. El retiro es opt-in: `packages/cli/src/worktree.ts:80` devuelve solo la integración si `opciones.retirar !== true`, y `packages/cli/src/worktree.ts:124` lo lee de `flags["retirar"]`; la bandera se declara en `packages/cli/src/command-table.ts:368` (`booleanas: ["--retirar"]`) y la ayuda en `packages/cli/src/main.ts:394-398`. El camino de retiro tras integrar y su fallo ya existen (`packages/cli/src/worktree.ts:81-90`, con la orden `valmen journey worktree remove`): falta invertir el valor por defecto y añadir `--conservar`.
  - H2. El retiro protege el árbol sucio pero no la sesión viva: `quitarWorktree` rechaza un worktree con cambios sin commit (`packages/engine/src/worktree.ts:444-451`) y uno sin integrar (`packages/engine/src/worktree.ts:428-433`), sin consultar la reserva de cupo ni la actividad. La clasificación masiva hace lo mismo: «árbol sucio» en `packages/engine/src/limpieza.ts:223`, «commits sin integrar» y «ticket sin cerrar» en `packages/engine/src/limpieza.ts:224-233`; no hay motivo «sesión viva».
  - H3. La reserva no sirve sola para saber si hay sesión viva: `claimMachineCapacity` guarda `pid: process.pid` (`packages/engine/src/machine-capacity.ts:91`), que es el pid del `valmen journey worktree create` que la reservó y muere al terminar ese comando. El precedente que sí decide vida es `reconcileMachineCapacity`, que cruza la actividad de ejecución (`readExecutionActivity`, `packages/engine/src/execution-activity.ts:68`) con el pid (`packages/engine/src/machine-capacity.ts:189-195`); `inventarioDelCierre` usa el pid para reservas huérfanas (`packages/engine/src/limpieza.ts:484-492` y siguientes).
  - H4. No existe `valmen worktree prune`: el despacho solo conoce `journey worktree` (`packages/cli/src/main.ts:2223-2228`) y `cleanup` (`packages/cli/src/main.ts:1639-1640`). `cleanupCommand` (`packages/cli/src/limpieza.ts:51-98`) ya da vista previa sin `--confirm`, el tamaño aparente por worktree (`packages/cli/src/limpieza.ts:43`), recibo de recuperación y la guarda de sesión de agente para `--confirm` (`packages/cli/src/limpieza.ts:56-65`), sobre `vistaDeLimpieza`/`aplicarLimpieza` (`packages/engine/src/limpieza.ts:290`, `:362`), con git de lista cerrada sin `--force` ni `-D` (`packages/engine/src/limpieza-git.ts:20`, `:36-38`). `prune` puede reutilizar ese motor.
- Hipótesis pendientes:
  - P1. Criterio de «sesión viva»: con H3, el plan debe decidir la señal (actividad `started`/`active` de la ejecución `worktree-<slug>` del cupo, y además un pid vivo si lo hubiera). Se decide en el plan con `valmen agent-decision` por la opción conservadora (ante la duda, se conserva).
  - P2. `prune` frente a «ticket sin cerrar»: `clasificarWorktree` conserva un worktree integrado cuyo ticket no está `closed` (`packages/engine/src/limpieza.ts:232-233`, probado en `tests/limpieza.test.ts:294`). La spec de R-WT-002 habla de rama en la base «o» ticket cerrado; para `prune` el plan decide si un worktree integrado de un ticket abierto se retira (como ya hace `integrate`) o se conserva como hoy en `cleanup`. Sin tocar `cleanup`, que conserva su comportamiento.
  - P3. Si `prune --confirm` hereda la guarda de sesión de agente de `cleanup --confirm` («Fuera de una sesión de agente lo puede correr la persona»). Lo conservador es heredarla.
  - P4. Si `prune` incluye los respaldos de sync (`cleanup` sí); la spec habla solo de worktrees.
- Consumidores afectados:
  - `packages/cli/src/worktree.ts` (subcomando `integrate`), `packages/cli/src/command-table.ts:368`, la ayuda de `packages/cli/src/main.ts:394-398` y el despacho de `packages/cli/src/main.ts`.
  - La skill `corrida-orquestada`: `.valmen/skills/corrida-orquestada/SKILL.md:43` nombra `--retirar`, y `.valmen/skills/corrida-orquestada/referencias/relevo-y-retomar.md:26` integra en un borde de fase (plan aprobado) un worktree que después sigue con implementación: con el retiro por defecto ese worktree desaparece y la implementación lo vuelve a crear con `journey worktree create` (la rama se borró con `branch -d`, así que el alta no choca) o se integra con `--conservar`. Se proyecta con `valmen sync`.
  - Pruebas existentes cuyo comportamiento cambia a propósito y el plan debe declarar: `tests/worktree-integrar-retirar.test.ts:101` («sin la opción el worktree, la rama y el cupo se conservan») y `tests/worktree-cli.test.ts:107` (integra sin opción y luego escribe en el worktree). Sin esa declaración en el plan aprobado no se editan.
  - El motor de limpieza (`packages/engine/src/limpieza.ts`) lo comparte FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129: un motivo «sesión viva» en `clasificarWorktree` le sirve a los dos.
- Archivos y flujo investigados: `packages/cli/src/worktree.ts`, `packages/cli/src/limpieza.ts`, `packages/cli/src/command-table.ts`, `packages/cli/src/main.ts`, `packages/engine/src/worktree.ts` (`quitarWorktree`, `crearWorktree`), `packages/engine/src/worktree-integrar.ts:79-140`, `packages/engine/src/limpieza.ts`, `packages/engine/src/limpieza-git.ts`, `packages/engine/src/machine-capacity.ts`, `.valmen/features/orquestacion-tramos/spec/t5-worktrees/spec.md`, `tests/worktree-integrar-retirar.test.ts`, `tests/worktree-cli.test.ts`, `tests/limpieza.test.ts`. Memoria: `valmen memory search` cita FEATURE-CLI-LIMPIEZA-INTEGRADOS-20261010 (origen de `cleanup` y su lista cerrada de git) y BUGFIX-ENGINE-AVISOS-WORKTREE-ENGANOSOS-20261014 (avisos de `integrate`); ninguno resuelve este pedido.
- Riesgos y compatibilidad:
  - Cambio de valor por defecto: quien corría `integrate` sin opción esperando conservar el worktree lo pierde; mitigación, `--conservar` y que `--retirar` siga aceptado sin efecto adicional para no romper órdenes escritas.
  - Retiro destructivo: solo `git worktree remove` sin `--force` y `git branch -d` (rechazan solos lo no integrado o sucio); se mantiene la lista cerrada de `limpieza-git.ts` y el recibo de recuperación de `aplicarLimpieza`.
  - Falso «muerta» de una sesión (H3): borrar el worktree de un subagente activo pierde su trabajo sin commit; por eso la duda se resuelve conservando.
  - Choque con el ticket hermano en `limpieza.ts`: se integra de a uno; el orquestador resuelve el conflicto.
- Impactos de sync, migración, Docker o despliegue: ninguno; es CLI y motor local del harness, sin datos sincronizados, migraciones, contenedores ni despliegue. La proyección de la skill se regenera con `valmen sync`, que es configuración del propio harness.

## Plan

- Gate de plan y aprobación: pendiente. Compuerta `plan` con el evaluador `cascade`; con APPROVE la aprueba la política por defecto (`valmen approve-by-authorization --stage plan`), con REVIEW decide el revisor. Decisiones del agente D-001 (señal de sesión viva), D-002 (`prune` no mira el estado del ticket) y D-003 (`prune --confirm` hereda la guarda de agente y solo trata worktrees), por ratificar; D-004 (el proceso que llama no cuenta como sesión viva), por ratificar.
- Alcance: retiro por defecto en `journey worktree integrate` con `--conservar`; motivo «sesión viva» compartido por el retiro, `cleanup` y `prune`; comando nuevo `valmen worktree prune [--confirm] [--json]` sobre el motor de limpieza. Exclusiones: `relevo --escribir` y el cierre de jornada (R-WT-002, FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129); los respaldos de sync en `prune` (D-003); registrar el pid de la sesión que trabaja en el worktree (hoy la reserva guarda el del `create`, H3).
- Pasos ordenados:
  1. Prueba primero: `tests/worktree-retiro-por-defecto.test.ts` (C1–C6) y `tests/worktree-prune.test.ts` (C7–C15), observadas en rojo antes de implementar, en laboratorio git temporal como `tests/worktree-integrar-retirar.test.ts`, con `procesoVivo` inyectado para la sesión viva.
  2. `packages/engine/src/worktree.ts`: función exportada `sesionVivaDelWorktree({ paths, home, ticketSlug, procesoVivo })` que devuelve `true` si la reserva de intento `worktree` con `executionId` `worktree-<slug>` tiene un `pid` vivo distinto de `process.pid` (D-004: el proceso que llama no es la sesión del worktree), o si la última `readExecutionActivity` de esa ejecución está en `started` o `active`; si la lectura falla, `true` (se conserva ante la duda, D-001). `quitarWorktree` (`:400`) la consulta tras el chequeo de árbol sucio (`:444-451`) y falla con «sesión viva: se conservan el worktree y la rama»; `WorktreeRequest` acepta `procesoVivo` opcional (C5).
  3. `packages/engine/src/limpieza.ts`: `clasificarWorktree` (`:202`) suma el motivo «sesión viva» después de «árbol sucio» y antes de «commits sin integrar», y un parámetro `modo: "cleanup" | "prune"` que en `prune` omite «ticket sin cerrar» (`:232-233`, D-002); `ESTADO_DEL_CIERRE` (`:493`) y `WorktreeDelCierre.estado` (`:468`) suman «sesión viva». El bucle de retiro de `aplicarLimpieza` (`:410-450`) pasa a una función interna compartida; nuevas `vistaDePoda(request)` y `aplicarPoda(request)` exportadas en `packages/engine/src/index.ts`, solo con worktrees, con el recibo de recuperación en `.valmen/backups/cleanup/` y el git de `limpieza-git.ts` sin ampliarlo (C7–C14, C16).
  4. `packages/cli/src/worktree.ts`: `OpcionesDeWorktree.retirar` pasa a `conservar`; `integrate` retira salvo `flags["conservar"] === true`; `--retirar` sigue admitido y no cambia nada (compatibilidad). El fallo del retiro conserva la salida de `:83-90`. `packages/cli/src/command-table.ts:368` declara `booleanas: ["--retirar", "--conservar"]`; la ayuda de `packages/cli/src/main.ts:394-398` lo dice (C1–C4, C6).
  5. `packages/cli/src/worktree-prune.ts` (nuevo): `worktreePruneCommand(paths, rest, flags, opciones)` exige `rest[0] === "prune"` (si no, salida 2 con lo admitido), reutiliza `variableDeSesionDeAgente` y el formato de líneas de `packages/cli/src/limpieza.ts` (exportándolos desde ahí) y muestra el total de bytes que liberaría. Despacho `case "worktree"` en `packages/cli/src/main.ts` junto a `cleanup` (`:1639`), entrada `worktree: { conValor: [], booleanas: ["--confirm", "--json"] }` en `packages/cli/src/command-table.ts` y línea de ayuda (C7–C15).
  6. Skill: `.valmen/skills/corrida-orquestada/SKILL.md:43` pasa a «integra y retira por defecto; `--conservar` si el worktree sigue con otra fase», y `.valmen/skills/corrida-orquestada/referencias/relevo-y-retomar.md:26` dice que tras integrar en un borde de fase la siguiente fase vuelve a crear el worktree con `journey worktree create`; proyectar con `valmen sync` (C19).
  7. Pruebas existentes que el pedido cambia a propósito (regla de prueba en rojo): `tests/worktree-integrar-retirar.test.ts:101` («sin la opción … se conservan») pasa a pasar `--conservar`, porque R-WT-001 invierte ese valor por defecto; `tests/worktree-cli.test.ts:107` agrega `conservar` a la primera `integrate` porque luego escribe en el worktree. Ninguna otra prueba existente se edita; si otra se pone en rojo, se detiene y se reporta en el ticket.
  8. Regresión de lo tocado sin editar: `tests/limpieza.test.ts` (`cleanup` conserva «ticket sin cerrar» y su recibo), `tests/limpieza-solo-persona.test.ts`, `tests/worktree-git.test.ts` y `tests/worktree-integrar.test.ts` (C16, C17, C18); tipos con `npx tsc --build tsconfig.build.json` (C20).
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores. Cambia el valor por defecto de una orden del CLI (`integrate`), documentado en la ayuda y la skill.
- Tamaño previsto: unas 520 líneas (190 de producción, 300 de pruebas, 30 de skill y ayuda), 20 criterios.
- Si excede el tope: no excede el tope (900).
- Rollback (obligatorio): `git revert` del commit del ticket. `worktree-prune.ts` y las dos pruebas son nuevos; en lo existente se revierte el valor por defecto de `integrate`, el motivo «sesión viva» y la skill, y `valmen sync` vuelve a proyectarla. Un worktree ya retirado se recrea con `valmen journey worktree create --id <ID>` (su rama estaba integrada) y el recibo de `.valmen/backups/cleanup/` dice carpeta, rama y commit.

## Criterios de aceptación

- [ ] C1 R-WT-001: `valmen journey worktree integrate --id <ID>` sin opciones retira el worktree tras integrar la rama.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [ ] C2 R-WT-001: `integrate` sin opciones borra la rama `valmen/ticket-<slug>` con `git branch -d`.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [ ] C3 R-WT-001: `integrate --conservar` conserva el worktree tras integrar la rama.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [ ] C4 R-WT-001: `integrate --retirar` sigue admitido con el mismo efecto que sin opciones.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [ ] C5 R-WT-003: `integrate` conserva un worktree cuya reserva tiene un proceso vivo, con el motivo «sesión viva».
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [ ] C6 R-WT-001: un retiro fallido tras integrar deja en la salida la orden `valmen journey worktree remove --id <ID>`.
      <!-- test: npx vitest run tests/worktree-integrar-retirar.test.ts -->
- [ ] C7 R-WT-004: `valmen worktree prune` lista como retirables exactamente los dos worktrees integrados limpios de un total de cinco.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C8 R-WT-004: `valmen worktree prune` sin `--confirm` no retira ningún worktree.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C9 R-WT-004: la vista previa de `prune` dice el espacio total que liberaría.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C10 R-WT-004: `valmen worktree prune --confirm` retira los worktrees retirables con su rama.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C11 R-WT-003: `prune --confirm` conserva un worktree integrado con un archivo modificado sin commit, con el motivo «árbol sucio».
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C12 R-WT-003: `prune --confirm` conserva un worktree cuya reserva tiene un proceso vivo, con el motivo «sesión viva».
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C13 R-WT-004: `prune` retira un worktree integrado limpio de un ticket sin cerrar.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C14 R-WT-003: ninguna invocación de git de `prune --confirm` lleva `--force` ni `-D`.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C15 R-WT-004: `prune --confirm` sale con 3 sin retirar nada cuando `CLAUDECODE` está en el entorno.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [ ] C16 Regresión de `valmen cleanup`: sigue conservando un worktree de un ticket sin cerrar con el motivo «ticket sin cerrar».
      <!-- test: npx vitest run tests/limpieza.test.ts -->
- [ ] C17 Regresión de `valmen cleanup --confirm`: sigue rechazándose en una sesión de agente.
      <!-- test: npx vitest run tests/limpieza-solo-persona.test.ts -->
- [ ] C18 Regresión de `journey worktree create`: su salida sigue igual que antes del cambio.
      <!-- test: npx vitest run tests/worktree-cli.test.ts -->
- [ ] C19 La skill proyectada coincide con su fuente tras `valmen sync`.
      <!-- test: node packages/cli/dist/main.js sync --check -->
- [ ] C20 El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->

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
    "date": "2026-11-29",
    "at": "2026-11-29T15:48:25.726Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T16:05:33.491Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T16:07:00.628Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"Qué señal decide que un worktree es de una sesión viva\",\"eleccion\":\"La reserva de cupo intento worktree del ticket tiene un pid vivo, o la última actividad de su ejecución worktree-<slug> está en started o active; ante la duda (lectura fallida) se conserva\",\"alternativas\":[\"solo pid de la reserva\",\"solo actividad de ejecución\"],\"criterio\":\"La spec define sesión viva por la reserva con proceso vivo; la actividad cubre que ese pid sea el del create (H3); conservar ante la duda es lo reversible\",\"fuente\":\".valmen/features/orquestacion-tramos/spec/t5-worktrees/spec.md:34; packages/engine/src/machine-capacity.ts:91\",\"reversion\":\"Quitar el motivo sesión viva de clasificarWorktree y de quitarWorktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T16:07:01.216Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"Si valmen worktree prune retira un worktree integrado de un ticket sin cerrar\",\"eleccion\":\"Sí: prune aplica el mismo criterio que integrate (integrado en la base, limpio y sin sesión viva) sin mirar el estado del ticket; valmen cleanup conserva su motivo ticket sin cerrar\",\"alternativas\":[\"prune conserva ticket sin cerrar como cleanup\"],\"criterio\":\"R-WT-004 pide que prune haga lo mismo que el retiro al integrar, que no mira el estado; con la rama integrada y branch -d no se pierde nada y la carpeta se recrea con journey worktree create\",\"fuente\":\"packages/engine/src/limpieza.ts:232-233; packages/cli/src/worktree.ts:80-90\",\"reversion\":\"Pasar a prune la clasificación de cleanup con ticket sin cerrar\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T16:07:01.694Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"Si prune --confirm corre en una sesión de agente y si incluye respaldos de sync\",\"eleccion\":\"Hereda la guarda de cleanup --confirm (CLAUDECODE o VALMEN_UNATTENDED lo rechazan con salida 3; la vista previa sigue) y solo trata worktrees, sin respaldos\",\"alternativas\":[\"permitir --confirm al agente\",\"incluir respaldos de sync\"],\"criterio\":\"La spec dice que fuera de una sesión de agente lo corre la persona y solo nombra worktrees; heredar la guarda es lo conservador\",\"fuente\":\"packages/cli/src/limpieza.ts:56-65; .valmen/features/orquestacion-tramos/spec/t5-worktrees/spec.md:39-41\",\"reversion\":\"Quitar la guarda de prune o sumar los respaldos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T16:08:24.805Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"Si el pid del propio proceso que retira cuenta como sesión viva\",\"eleccion\":\"No: un pid igual a process.pid es quien llama, no la sesión del worktree\",\"alternativas\":[\"contarlo como sesión viva\"],\"criterio\":\"En las pruebas en proceso y en un create seguido de integrate en el mismo proceso la reserva lleva el pid de quien retira; contarlo dejaría siempre el worktree y pondría en rojo las pruebas existentes de retiro\",\"fuente\":\"packages/engine/src/machine-capacity.ts:91; tests/worktree-integrar-retirar.test.ts:46\",\"reversion\":\"Quitar la excepción de process.pid en sesionVivaDelWorktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T16:09:30.801Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T16:14:36.934Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"El plan respalda C2 y la correspondencia con el diagnóstico. No respalda C6, C15 ni C19, porque les faltan evidencias concretas. Tampoco respalda del todo la cobertura de criterios ni la compatibilidad hacia atrás. Basta una proposición sin respaldo para rechazar.\"}"
  }
]
```
