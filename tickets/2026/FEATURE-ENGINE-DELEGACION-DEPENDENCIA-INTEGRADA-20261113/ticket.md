---
schema_version: 2
id: FEATURE-ENGINE-DELEGACION-DEPENDENCIA-INTEGRADA-20261113
title: La delegación sigue con dependencias integradas y reporta lo que queda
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
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-DELEGACION-DEPENDENCIA-INTEGRADA-20261113

## Solicitud original

Parte del sprint: Delegación sin altos por dependencias integradas y con cierre que reporta worktrees y reservas. Brief con contexto contenido (subagente nuevo, comandos exactos, presupuesto y sección única).
- R-ESP-001: La delegación NO DEBE detenerse por una dependencia entregada e integrada
- R-MED-003: El cierre de la delegación DEBE reportar los worktrees y las reservas que quedan
Depende de: FEATURE-ENGINE-CARRIL-UNICO-PRUEBAS-20261113.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La delegación NO DEBE detenerse por una dependencia entregada e integrada El cierre de la delegación DEBE reportar los worktrees y las reservas que quedan
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Modo de trabajo: harness completo; es una funcionalidad de la feature corrida-liviana (sprint S2) que toca motor y CLI de la delegación.
- Alcance: `valmen delegation close`, `delegation next`/`status` y `delegation finish` (motor `packages/engine/src/delegation.ts` y CLI `packages/cli/src/delegation.ts`), y una lectura sin escritura de worktrees en `packages/engine/src/limpieza.ts`. Fuera: la guarda de cierre R-DEP-002 de `transition.ts`, que se conserva (decisión del PO del 2026-11-01, `tickets/2026/BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101/ticket.md:52`).
- Usuario o rol afectado: el orquestador de una corrida delegada u orquestada y el PO, que hoy recibe un «DETENIDO» por cada dependiente cuya dependencia solo espera su prueba.
- Comportamiento actual: el inicio del dependiente ya sigue la regla única (entregada e integrada), pero el cierre delegado se detiene y anota `stop` cuando una dependencia del grafo no está `closed`, aunque esté entregada e integrada; `delegation finish` solo cuenta tickets cerrados y los que quedan, sin worktrees ni reservas de cupo.
- Comportamiento esperado: R-ESP-001 — una dependencia entregada e integrada no produce un `stop`: el dependiente queda en `qa_approved` a la espera del cierre de su dependencia, se anota como `note`, la corrida sigue, y el dependiente vuelve a salir para cerrarse cuando la dependencia cierra; el `stop` queda solo para una dependencia sin entregar o sin integrar, con el motivo que nombra cuál. R-MED-003 — `delegation finish` lista los worktrees de `.claude/worktrees/` con su tamaño y estado (integrado, con cambios sin commitear, con commits sin integrar), las reservas de cupo del proyecto, libera las huérfanas y da el comando de limpieza sin borrar nada.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - Medición: en SaiOpenCloud, del 2 al 13-nov hubo 17 eventos `stop` de delegación (7 en el registro de delegaciones DEL-20261111-002 y 10 en DEL-20261112-001 de ese proyecto); 13 dicen «closed requiere que sus dependencias estén cerradas: … (awaiting_user_tests|qa_approved)». Ninguno es del inicio del dependiente: todos salen al cerrarlo.
  - El inicio ya cumple R-ESP-001: `delegationProgress` (`packages/engine/src/delegation.ts:373`) evalúa cada dependencia con `evaluarDependenciaDelRegistro` (`delegation.ts:432-440`, regla de `packages/engine/src/dependencias.ts:99-137`) y solo detiene si falta entregar o integrar, con un motivo que dice cuál (`delegation.ts:445-449`). Lo prueban `tests/regla-dependencia.test.ts:162` (C3) y `:220-237` (C8).
  - El cierre no la aplica: `closeDelegated` (`packages/cli/src/delegation.ts:451`) llama a `cerrarConQaDelPo` (`packages/cli/src/ceremony.ts:244`), que lleva el ticket a `qa_approved` (`ceremony.ts:338-339`) y luego a `closed` (`ceremony.ts:367-368`). La transición a `closed` exige todas las dependencias del grafo en `closed` (`packages/engine/src/transition.ts:657-670`, R-DEP-002); el fallo vuelve como `cerrado: false` (`ceremony.ts:373-374`) y `closeDelegated` lo convierte en `parada` (`packages/cli/src/delegation.ts:606-607`), que anexa un `stop` (`delegation.ts:119-131`) y sale con `EXIT_INVARIANT`. No distingue una dependencia entregada e integrada de una que no lo está.
  - Tras el `stop`, el dependiente queda en `qa_approved` y `delegationProgress` lo devuelve como `next` (no tiene caso para `qa_approved`, `delegation.ts:410-459`), pero `closeDelegated` rechaza ese estado (`packages/cli/src/delegation.ts:463-468`): el cierre pendiente no se puede retomar por la delegación y queda para una persona. En SaiOpenCloud esos 13 tickets terminaron en `closed` a mano (p. ej. FEATURE-INVENTARIO-TRASLADO-API-20261104, hoy `closed` en el registro de SaiOpenCloud).
  - R-MED-003: `finishDelegation` (`packages/engine/src/delegation.ts:244-282`) solo lee el estado de los tickets del alcance, y `finishDelegated` (`packages/cli/src/delegation.ts:626-639`) imprime cerrados y los que quedan. Nada mira `.claude/worktrees/` ni `machine-capacity.json`.
  - La clasificación de worktrees ya existe pero exige estar en la rama base: `vistaDeLimpieza` (`packages/engine/src/limpieza.ts:279-291`) llama a `exigirRamaBase` (`:282`) y clasifica con `clasificarWorktree` (`:191-224`: «árbol sucio», «commits sin integrar», «ticket sin cerrar», «integrado … y limpio») y `tamanoAparente` (`:110-120`). Liberar un cupo de worktree está en `liberarCupo` (`:308-333`).
  - Las reservas de worktree registran el PID del proceso de `valmen worktree add` (`packages/engine/src/machine-capacity.ts:89-92`, llamado desde `packages/engine/src/worktree.ts:231-245`), que termina en segundos: su proceso «ya no existe» siempre, aunque el worktree siga en uso. `reconcileMachineCapacity` las conserva por no tener actividad (`machine-capacity.ts:194`). Hoy `~/.valmen/machine-capacity.json` tiene dos reservas de este proyecto, ambas con worktree en disco.
- Hipótesis pendientes (se resuelven en el plan):
  - «Reserva cuyo proceso ya no existe» no puede leerse solo por el PID para las de worktree (ver arriba). Propuesta conservadora: es huérfana la reserva de worktree cuyo PID no existe **y** cuya carpeta `.claude/worktrees/ticket-<slug>` ya no está; las demás se listan sin liberar. Se registra con `valmen agent-decision`.
  - `finish` corre en el checkout principal, pero puede no estar en la rama base: la lectura de worktrees para `finish` no exige la rama base (no borra nada) y, si git falla, la salida lo dice y `finish` no se detiene.
- Consumidores afectados: `valmen delegation close` y `cerrar_ticket_delegado` (`packages/mcp/src/tools.ts:3545`), `valmen delegation next`/`status` y `ver_delegacion` (`packages/mcp/src/tools.ts:3508-3511`) sobre `delegationProgress`, `valmen delegation finish`; las skills `corrida-delegada` y `corrida-orquestada` leen esas salidas. `valmen cleanup` no cambia.
- Archivos y flujo investigados: `packages/engine/src/delegation.ts`, `dependencias.ts`, `transition.ts`, `limpieza.ts`, `machine-capacity.ts`, `worktree.ts`; `packages/cli/src/delegation.ts`, `ceremony.ts`; `packages/mcp/src/tools.ts`; pruebas `tests/regla-dependencia.test.ts`, `tests/delegation.test.ts`, `tests/delegacion-cierre-corrida.test.ts`; spec `.valmen/features/corrida-liviana/spec/p2-espera` y `p5-medicion`; registros de SaiOpenCloud citados. `buscar_memoria` devolvió `BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101` (cerrado), que fijó la regla única y, por decisión del PO, la guarda de cierre: este ticket no la relaja.
- Riesgos y compatibilidad:
  - `close` de un dependiente con dependencia entregada e integrada pasa de salida 1 con `stop` a salida 0 con `note` y el ticket en `qa_approved`: un orquestador que leía la salida 1 como alto ya no se detiene, que es lo pedido.
  - `delegationProgress` deja de devolver como `next` un ticket en `qa_approved` con dependencias abiertas: se agrega una lista nueva en el resultado y en `status`, sin quitar campos.
  - `finish` agrega líneas a su salida y campos al evento `finish`; el formato `.jsonl` admite campos nuevos y los existentes (`closed`, `remaining`, `detail`) no cambian.
  - Liberar una reserva de un worktree en uso le quitaría el cupo: por eso solo se libera la que no tiene carpeta.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica del motor y del CLI del harness; no cambia el registro de tickets ni hay migración.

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

- [ ] R-ESP-001: La delegación NO DEBE detenerse por una dependencia entregada e integrada
- [ ] R-MED-003: El cierre de la delegación DEBE reportar los worktrees y las reservas que quedan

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
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:12.905Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:47:53.798Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué reserva de cupo libera delegation finish como huérfana?\",\"eleccion\":\"La reserva de worktree cuyo PID no existe y cuya carpeta .claude/worktrees/ticket-<slug> ya no está; las demás se listan sin liberar\",\"alternativas\":[\"liberar toda reserva con PID muerto\",\"no liberar ninguna y solo listar\"],\"criterio\":\"El PID de una reserva de worktree es el del proceso corto de valmen worktree add y siempre está muerto; liberarla por PID quitaría el cupo a un worktree en uso. Es la opción conservadora y reversible.\",\"fuente\":\"packages/engine/src/machine-capacity.ts:89-92; packages/engine/src/worktree.ts:231-245; packages/engine/src/machine-capacity.ts:194\",\"reversion\":\"Revertir el commit; una reserva liberada de más se vuelve a reclamar con valmen worktree add del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T03:47:54.198Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo deja de detenerse el cierre delegado por una dependencia entregada e integrada sin relajar R-DEP-002?\",\"eleccion\":\"El dependiente queda en qa_approved con un evento note, sale 0 y vuelve a salir en delegation next cuando sus dependencias cierran; close acepta retomarlo desde qa_approved\",\"alternativas\":[\"permitir closed con dependencias entregadas e integradas\",\"mantener el stop\"],\"criterio\":\"La guarda de cierre es decisión del PO del 2026-11-01; esperar en qa_approved cumple R-ESP-001 sin cambiarla\",\"fuente\":\"tickets/2026/BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101/ticket.md:52; packages/engine/src/transition.ts:657-670\",\"reversion\":\"Revertir el commit: vuelve el stop en el cierre\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T03:48:04.602Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
