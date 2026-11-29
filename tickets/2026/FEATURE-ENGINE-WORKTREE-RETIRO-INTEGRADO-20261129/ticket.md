---
schema_version: 2
id: FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129
title: Retiro seguro de worktrees integrados al integrar y con worktree prune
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

- [ ] R-WT-001: `journey worktree integrate` DEBE retirar el worktree por defecto cuando la rama quedó integrada
- [ ] R-WT-003: La limpieza automática NO DEBE borrar un worktree con cambios sin commit ni uno de una sesión viva (solo la parte de «Retiro seguro de worktrees integrados al integrar y con worktree prune»; el resto lo cubre FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129)
- [ ] R-WT-004: `valmen worktree prune` DEBE hacer lo mismo a pedido, primero en vista previa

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
  }
]
```
