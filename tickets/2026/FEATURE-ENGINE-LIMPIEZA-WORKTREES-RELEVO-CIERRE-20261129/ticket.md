---
schema_version: 2
id: FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129
title: Relevo y cierre de jornada retiran worktrees integrados y reportan espacio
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

# FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129

## Solicitud original

Parte del sprint: Al cerrar un tramo se registra el consumo del orquestador, el relevo y el cierre de jornada retiran solos los worktrees integrados, y la skill manda lanzar los tramos como hermanos.
- R-WT-002: `relevo --escribir` y el cierre de jornada DEBEN retirar los worktrees integrados y reportar el espacio liberado
- R-WT-003: La limpieza automática NO DEBE borrar un worktree con cambios sin commit ni uno de una sesión viva
Depende de: FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129, FEATURE-ENGINE-RELEVO-TRAMO-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `relevo --escribir` y el cierre de jornada DEBEN retirar los worktrees integrados y reportar el espacio liberado La limpieza automática NO DEBE borrar un worktree con cambios sin commit ni uno de una sesión viva
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-WT-003: lo cubre FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129 (Retiro seguro de worktrees integrados al integrar y con worktree prune)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen journey relevo --journey <JOR> --escribir` y el cierre de jornada (`valmen journey handoff --id <JOR>`, que es el que anexa `journey-closed`: `packages/cli/src/journey-handoff.ts:100-104` llama a `cerrarJornada`, `packages/engine/src/journeys.ts:152`) retiran solos los worktrees integrados y limpios de `.claude/worktrees/`, y dicen cuántos retiraron y cuánto espacio (tamaño aparente) liberaron. Lo que conservan lo listan con su motivo («árbol sucio», «sesión viva», «commits sin integrar»). Fuera de alcance: el motivo «sesión viva», `worktree prune` y el retiro por defecto de `integrate` (ya integrados por FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129); los respaldos de sync, que siguen siendo de `valmen cleanup`; `delegation finish`, que sigue solo informando.
- Usuario o rol afectado: la sesión orquestadora de una corrida (corre `relevo --escribir` en cada borde de tramo y `journey handoff` al final, `skills/corrida-orquestada/referencias/cierre.md:31`) y el PO, que hoy recibe al final una lista de worktrees para borrar a mano con `cleanup --confirm`.
- Comportamiento actual: `relevo --escribir` solo lista los worktrees vivos de la jornada en `tramo-<N>.json`/`.md` y no borra nada; `journey handoff` no mira los worktrees; la skill deja la limpieza en vista previa y el `--confirm` a la persona (`skills/corrida-orquestada/referencias/cierre.md:31`, `skills/corrida-orquestada/SKILL.md:76`). Los worktrees integrados se acumulan entre tramos y jornadas.
- Comportamiento esperado: R-WT-002 (`.valmen/features/orquestacion-tramos/spec/t5-worktrees/spec.md:16-25`): con tres worktrees integrados y limpios, al cerrar la jornada los tres quedan retirados (worktree, rama con `git branch -d` y cupo) y la salida dice el espacio liberado; lo mismo `relevo --escribir`. R-WT-003 (`spec.md:27-41`), la parte de este ticket: ninguno de los dos comandos retira un worktree con cambios sin commit ni uno de sesión viva; los lista como «árbol sucio» o «sesión viva» y los deja. Nunca `--force` ni `git branch -D`.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no hay código de retiro en ninguno de los dos caminos; es funcionalidad nueva, no un defecto.
  - `relevo --escribir`: `journeyRelevoCommand` (`packages/cli/src/commands.ts:4662-4701`) llama a `escribirRelevo` (`packages/engine/src/journey-relevo.ts:383-408`), que dentro de `MutationLock.run` arma `estadoDelTramo` y escribe `tramo-<N>.json` y `.md`. `estadoDelTramo` (`journey-relevo.ts:228-336`) solo lee los worktrees con el lector inyectable `LectorDeWorktrees` (`:49-52`, `:249-255`, por defecto `listarWorktreesDeGit`) y los guarda en `worktrees` y `avisoWorktrees` (`:81-82`); nunca llama al motor de limpieza. La salida es una línea fija: `Relevo del tramo ${r.tramo} escrito en ${r.json} y ${r.md}.` (`commands.ts:4696`).
  - Cierre de jornada: `journeyHandoffCommand` (`packages/cli/src/journey-handoff.ts:50-136`) arma y guarda el parte (`:98-99`), cierra la jornada (`:100-104`) y opcionalmente lo envía (`:115-130`); no toca worktrees. `--saved` (`:80-96`) no escribe nada y así debe seguir.
  - El motor que hace falta ya existe y es seguro: `vistaDePoda`/`aplicarPoda` (`packages/engine/src/limpieza.ts:343-349`, `:414-416`) clasifican con `clasificarWorktree` (`:211-263`): conservan «árbol sucio» (`status --porcelain -uall`, `:238-240`), «sesión viva» (`sesionVivaDelWorktree`, `packages/engine/src/worktree.ts:419-453`, que ante cualquier error devuelve `true`) y «commits sin integrar» (`merge-base --is-ancestor`, `:251-257`), y en modo `prune` no miran el estado del ticket (`:258-262`). `aplicarVista` (`:418-517`) deja antes el recibo de recuperación en `.valmen/backups/cleanup/` (`:426-457`), quita con `git worktree remove` sin `--force` (`:462`), borra la rama con `git branch -d` (`:474-479`) y libera el cupo (`liberarCupo`, `:366`). El tamaño aparente ya viene por elemento en `bytes` (`:62`, `tamanoAparente` `:126`); `worktree prune` ya suma los liberables (`packages/cli/src/worktree-prune.ts:71`, `:88`).
- Hipótesis pendientes (para el plan, sin decidirlas aquí):
  - H1 — Qué worktrees toca. La spec dice «cuya rama ya está en la base o cuyo ticket está cerrado, con el criterio de `vistaDeLimpieza`» (`spec.md:18-19`), pero `vistaDeLimpieza` usa el modo `cleanup`, que conserva «ticket sin cerrar» (`limpieza.ts:258-262`): con él, al cerrar una jornada cuyos tickets están en `awaiting_user_tests` no se retiraría ninguno y el escenario de `spec.md:22-25` no se cumple. «Ticket cerrado» sin rama integrada tampoco se puede retirar (queda «commits sin integrar»). Lo que cumple el escenario es el criterio de `prune` (integrado y limpio, sin sesión viva). A decidir con `valmen agent-decision` en el plan.
  - H2 — Riesgo de un worktree recién creado: un worktree sin commits propios está en la punta de la base, así que `merge-base --is-ancestor` da integrado y, limpio, sería retirable (`limpieza.ts:251-257`). Lo protege solo «sesión viva», y la reserva guarda el pid del `create` (que ya murió, H3 de FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129) más la actividad `started`/`active` (`worktree.ts:438-449`). Con tramos hermanos corriendo a la vez (t3) eso no alcanza. Opción conservadora a evaluar en el plan: retirar solo los worktrees de tickets de la jornada (`esWorktreeDelTicket`, ya usado en `journey-relevo.ts:253`) cuyo ticket está en un estado entregado (`ESTADOS_ENTREGADOS`, `packages/engine/src/dependencias.ts:16-21`), y conservar el resto con su motivo.
  - H3 — La guarda de agente: `cleanup --confirm` y `prune --confirm` se niegan con `CLAUDECODE`/`VALMEN_UNATTENDED` (`packages/cli/src/limpieza.ts:29-37`, `:58-64`), pero R-WT-002 pide que el retiro lo haga el orquestador, que es un agente. El retiro automático de estos dos comandos no puede pasar por esa guarda; se justifica con el mismo precedente que `integrate` retira por defecto desde un agente (R-WT-001) y porque solo trata worktrees integrados y limpios, con recibo, sin respaldos de sync. A registrar como decisión del agente.
  - H4 — Repo o rama no aptos: `worktreesClasificados` exige estar en la rama base (`exigirRamaBase`, `limpieza.ts:192-209`) y `worktreesDeLaCarpeta` lanza si `git worktree list` falla (`:149-150`). Ni el relevo ni el handoff deben fallar por eso (el relevo ya tolera un git caído, `tests/journey-relevo.test.ts:296-301`): el retiro se captura y se reporta como aviso.
  - H5 — Orden y candado: el retiro va antes de `estadoDelTramo` para que «Worktrees vivos» refleje lo que quedó, y fuera de `MutationLock.run` del relevo (`journey-relevo.ts:387`) si el motor de limpieza toma candados propios; verificar reentrada en el plan.
- Consumidores afectados: `journeyRelevoCommand` (`packages/cli/src/commands.ts:4662`) y su salida; `TramoGuardado` (`journey-relevo.ts:67-109`), que ganaría un campo con lo retirado (aditivo, `esquema: 1`), leído por `renderResumenDelTramo` (`:338`) y `renderBriefDelTramo`/`leerRelevo` (`:410-485`); `journeyHandoffCommand` y su salida; la skill `corrida-orquestada` (`skills/corrida-orquestada/SKILL.md:76`, `skills/corrida-orquestada/referencias/cierre.md:31`), que hoy dice que la limpieza es de la persona; `delegation finish` (`packages/cli/src/delegation.ts:714-746`), que tras el handoff verá menos worktrees en su inventario.
- Archivos y flujo investigados: `packages/engine/src/journey-relevo.ts`, `packages/cli/src/commands.ts:4662-4701`, `packages/cli/src/journey-handoff.ts`, `packages/engine/src/journeys.ts:152-180`, `packages/engine/src/limpieza.ts`, `packages/engine/src/worktree.ts:419-453`, `packages/cli/src/limpieza.ts`, `packages/cli/src/worktree-prune.ts`, `packages/cli/src/delegation.ts:706-746`, `packages/engine/src/dependencias.ts:16-30`, `skills/corrida-orquestada/referencias/cierre.md`, la spec t5 y el plan de FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129. `buscar_memoria` («worktree limpieza relevo cierre jornada») no trae una causa resuelta; cita DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101 y FEATURE-CLI-LIMPIEZA-INTEGRADOS-20261010 como antecedentes del relevo y de `cleanup`.
- Riesgos y compatibilidad:
  - Borrado de trabajo: el retiro es irreversible en disco salvo por el recibo de `.valmen/backups/cleanup/` y la rama integrada (se recrea con `valmen journey worktree create --id <ID>`). Lo acotan las guardas de `clasificarWorktree` y H2.
  - Pruebas existentes que fijan la salida: `tests/journey-relevo.test.ts` (C3 `:261` espera el worktree de T2 en `worktrees`, con un lector falso y un root sin git: el retiro real fallaría con aviso y no cambiaría esa lista) y `tests/jornada-handoff.test.ts` (C16 `:467`: los `ticket.md` quedan iguales y `events.jsonl` solo gana un `journey-closed`; sin nada que retirar no se escribe recibo). `tests/delegacion-dependencia-integrada.test.ts:296` (C14: tras `delegation finish` cada carpeta sigue) no cambia porque `finish` no se toca. Si el plan cambia alguna aserción, la declara con `ruta:línea`.
  - Choque con tickets hermanos del sprint S3: FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 también toca el cierre de tramo (posible conflicto en `journey-relevo.ts`/`commands.ts`) y DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129 edita la skill `corrida-orquestada`, cuya versión fija `tests/skill-corrida-orquestada.test.ts:57`. Si este ticket edita la skill, el plan lo declara.
- Impactos de sync, migración, Docker o despliegue: ninguno; sin sincronización, migración ni contenedores. Cambia lo que hacen en disco dos órdenes del CLI del harness (retiran worktrees integrados).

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

- [ ] R-WT-002: `relevo --escribir` y el cierre de jornada DEBEN retirar los worktrees integrados y reportar el espacio liberado
- [ ] R-WT-003: La limpieza automática NO DEBE borrar un worktree con cambios sin commit ni uno de una sesión viva (solo la parte de «Relevo y cierre de jornada retiran worktrees integrados y reportan espacio»; el resto lo cubre FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129)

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
    "at": "2026-11-29T15:48:26.666Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T16:44:14.374Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T16:52:27.716Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El diagnóstico identifica una causa concreta y verificable con referencias ruta:línea. Es una funcionalidad ausente: ni `relevo --escribir` ni `journey handoff` tienen código de retiro. Las incertidumbres se separan como hipótesis para el plan y no debilitan la causa.\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129-analysis-1\",\"receiptStateHash\":\"sha256:01475c38304e9961d1a41a8f6bf90b185a13b1be713b2c2ac156dec767b563db\"}"
  }
]
```
