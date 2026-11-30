---
schema_version: 2
id: BUGFIX-ENGINE-CUPO-RESERVA-WORKTREE-20261129
title: Reservas de worktree muertas se liberan solas al pedir la ola o crear worktree
type: BUGFIX
module: ENGINE
workflow_status: analyzed
qa_status: pending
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

- [ ] R-CUPO-001: Una reserva de worktree DEBE liberarse cuando su worktree ya no existe o su rama quedó integrada y retirada
- [ ] R-CUPO-002: Una reserva con worktree vivo y sin integrar NO DEBE liberarse
- [ ] R-CUPO-003: La reconciliación DEBE correr sola al pedir la ola y al crear un worktree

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
  }
]
```
