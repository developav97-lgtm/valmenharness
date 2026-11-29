---
schema_version: 2
id: FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129
title: Relevo y cierre de jornada retiran worktrees integrados y reportan espacio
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

- Gate de plan y aprobación: pendiente. Compuerta `plan` con el evaluador `cascade`; con APPROVE la aprueba la política por defecto (`valmen approve-by-authorization --stage plan`), con REVIEW decide el revisor. Decisiones del agente D-001 (H1: criterio de `prune`), D-002 (H2: solo tickets entregados de la jornada), D-003 (H3: el retiro automático no pasa por la guarda de agente), D-004 (H4/H5: el retiro fallido es un aviso; orden y candado), por ratificar.
- Alcance: `valmen journey relevo --journey <JOR> --escribir` y `valmen journey handoff --id <JOR>` (sin `--saved`) retiran los worktrees integrados y limpios de los tickets entregados de la jornada y dicen cuántos retiraron, cuántos bytes (tamaño aparente) liberaron y qué conservaron con su motivo. Exclusiones: `--saved` y `relevo --leer` siguen sin escribir; `delegation finish` sigue solo informando (`packages/cli/src/delegation.ts:714-746`); los respaldos de sync siguen en `valmen cleanup`; `cleanup --confirm` y `worktree prune --confirm` no cambian (ni su guarda de agente); ninguna bandera nueva.
- Hechos de los que depende el plan (comprobados en el código):
  - `aplicarPoda` (`packages/engine/src/limpieza.ts:414-416`) ya clasifica con el modo `prune` (sin «ticket sin cerrar», `:256-262`), conserva «árbol sucio» (`:238-240`), «sesión viva» (`:242-251`) y «commits sin integrar» (`:252-257`), deja el recibo en `.valmen/backups/cleanup/` (`:426-457`), quita con `git worktree remove` sin `--force` (`:462`), borra la rama con `git branch -d` (`:474-479`), libera el cupo (`:366-392`) y trae `bytes` por elemento (`:62`).
  - `worktreesClasificados` lanza fuera de la rama base o del checkout principal (`exigirRamaBase`, `:192-209`) y si `git worktree list` falla (`:149-150`): de ahí el aviso de D-004.
  - El motor de limpieza no toma `MutationLock` sobre la raíz del proyecto (solo `machine-capacity.ts:93`, `:126`, `:171`, sobre el home), y `MutationLock.run` no es reentrante (`packages/core/src/…`, `static run`: `acquire` + `release`). El relevo escribe dentro de `MutationLock.run(project.root, …)` (`packages/engine/src/journey-relevo.ts:387`) y `cerrarJornada` toma el suyo (`packages/engine/src/journeys.ts:162`).
  - Los estados entregados son `ESTADOS_ENTREGADOS` (`packages/engine/src/dependencias.ts:16-21`); el nombre de carpeta de un ticket sale de `nombresDeWorktree(id).slug` (`packages/engine/src/worktree-git.ts`, ya usado en `limpieza.ts:185`).
  - La skill `corrida-orquestada` está en `version: 1.9.0` en el catálogo (`skills/corrida-orquestada/SKILL.md:4`) e idéntica a `.valmen/skills/corrida-orquestada/` (`diff -r` sin diferencias). `tests/skill-corrida-relevo-retomar.test.ts:191-192` fija `1.8.0` y hoy está en rojo (corrida del 2026-11-29 en este worktree: 1 fallo de 55): lo dejó el paso 6 de FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129, cuya enmienda E-001 declaró solo `tests/skill-corrida-orquestada.test.ts:57`.
- Pasos ordenados:
  1. Prueba primero, observada en rojo antes de implementar: `tests/jornada-retiro-worktrees.test.ts` (nuevo), sobre el laboratorio git de `tests/helpers/worktree-lab.ts` (`crearLaboratorio`, `gitRegistrado`, `procesoSimulado`) con una jornada dada de alta con `createJourney` (`packages/engine/src/journeys.ts:122`) y siete carpetas en `.claude/worktrees/`: tres `ticket-<slug>` de tickets de la jornada en `awaiting_user_tests` integrados y limpios; uno entregado con un archivo modificado sin commit; uno entregado cuya reserva tiene un `pid` vivo (`procesoVivo` inyectado, como `tests/worktree-prune.test.ts:44-55`); uno de un ticket de la jornada en `planned` integrado y limpio; y `listo` (fuera de la jornada) integrado y limpio. Casos: `journeyHandoffCommand` (C1–C3, C7–C12, C14), `journeyRelevoCommand` con `--escribir` (C4–C6, C8), el handoff sobre una raíz sin git (C12), el relevo con git fallando (C13) y `env` con `CLAUDECODE=1` (C14). Más un caso de la skill (C19): `skills/corrida-orquestada/referencias/cierre.md` y su copia en `.valmen/skills/` son idénticas y dicen que `journey handoff` retira los worktrees integrados.
  2. `packages/engine/src/limpieza.ts`: `aplicarPoda(request, acotar?)` gana un segundo parámetro opcional `acotar?: (carpeta: string) => string | null`; sobre la vista de `vistaDePoda`, a cada elemento `accion: "quitar"` cuyo `acotar(basename)` devuelve un texto lo pasa a `accion: "conservar"` con ese motivo, antes de `aplicarVista`. Sin `acotar`, igual que hoy (C9, C10, C11, C17).
  3. `packages/engine/src/jornada-retiro.ts` (nuevo), exportado en `packages/engine/src/index.ts`: `retirarWorktreesDeLaJornada({ project, journeyId, git?, home?, procesoVivo?, ahora? })` lee los tickets de la jornada (`readJourneys`, `journeys.ts:213`), su estado en el registro de la base (`findTicket` + `parseTicket`), y llama a `aplicarPoda` con un `acotar` que conserva «ticket sin entregar» para una carpeta `ticket-<slug>` de la jornada cuyo estado no está en `ESTADOS_ENTREGADOS` y «fuera de la jornada» para cualquier otra (D-002). Devuelve `RetiroDeJornada { retirados: {ruta, rama, bytes}[], conservados: {ruta, motivo}[], errores: {ruta, error}[], bytesLiberados, recibo, aviso }`; si `aplicarPoda` lanza, devuelve todo vacío con `aviso: "No se revisaron los worktrees: <mensaje>"` (D-004). No llama a `variableDeSesionDeAgente` (D-003). `renderRetiroDeJornada(r): string[]` arma las líneas: `Worktrees retirados: N (B bytes liberados).`, una por retirado, `- <ruta>: se conserva (<motivo>)` por conservado, los errores, `Recibo de recuperación: <ruta>` y el aviso (C1–C3, C7–C12, C14).
  4. `packages/engine/src/journey-relevo.ts`: `OpcionesDelRelevo` (`:54-59`) gana `retiro?: { git?: EjecutorDeGit; home?: string; procesoVivo?: (pid: number) => boolean }`; `escribirRelevo` (`:383-408`), dentro de su `MutationLock.run`, llama a `featureDeLaJornada` (valida D-005 antes de tocar nada, `tests/journey-relevo.test.ts:415` sigue sin escribir), luego a `retirarWorktreesDeLaJornada` y después a `estadoDelTramo`, así «Worktrees vivos» lista lo que quedó; `TramoGuardado` (`:67-109`) gana `retiro?: RetiroDeJornada` (opcional: un `tramo-<N>.json` anterior sigue legible por `leerRelevo`, `esquema: 1` no cambia) y `renderResumenDelTramo` (`:338`) un apartado «## Worktrees retirados» con `renderRetiroDeJornada`. `escribirRelevo` devuelve el retiro (C4–C6, C13).
  5. `packages/cli/src/commands.ts:4662-4701` (`journeyRelevoCommand`): pasa `opciones.retiro`/`home` al motor y añade a la línea de `:4696` las de `renderRetiroDeJornada` (C5). `packages/cli/src/journey-handoff.ts`: `OpcionesDeHandoff` (`:34-40`) gana `git?` y `procesoVivo?`; tras `cerrarJornada` (`:100-104`), fuera de su candado, llama a `retirarWorktreesDeLaJornada` y suma sus líneas a `lineas` antes del envío (`:115`); la rama `--saved` (`:80-96`) no cambia (C1–C3, C12).
  6. Skill, en su fuente: `skills/corrida-orquestada/referencias/cierre.md:31` dice que `journey handoff` retira los worktrees integrados y limpios de los tickets entregados y dice el espacio liberado, y que `valmen cleanup` en vista previa queda para lo que conservó y los respaldos de sync, con el `--confirm` de la persona (se conserva el texto que exige `tests/skill-corrida-orquestada.test.ts:268-270`); la referencia del relevo (`skills/corrida-orquestada/referencias/relevo-y-retomar.md`) dice lo mismo de `relevo --escribir`; `version: 1.9.0` → `1.10.0` (`skills/corrida-orquestada/SKILL.md:4`) y `valmen sync` lo instala en `.valmen/skills/` (C19).
  7. Regresión sin editar: `tests/jornada-handoff.test.ts` (C16 `:467`: sin git en la raíz no hay nada que retirar, no se escribe recibo y `events.jsonl` solo gana el `journey-closed`), `tests/journey-relevo.test.ts` (C3 `:261`, git caído `:296-301`, jornada mixta `:415`), `tests/worktree-prune.test.ts`, `tests/limpieza.test.ts`, `tests/limpieza-solo-persona.test.ts`, `tests/delegacion-dependencia-integrada.test.ts` (C14 `:296`) y `tests/skill-corrida-orquestada.test.ts` salvo `:57`; tipos con `npx tsc --build tsconfig.build.json` (C15–C20).
- Compatibilidad hacia atrás:
  - Cambia a propósito (lo pide R-WT-002): `journey handoff` y `relevo --escribir` pasan de no tocar worktrees a retirar los integrados y limpios de tickets entregados de la jornada, con worktree, rama (`git branch -d`) y cupo, y su salida gana las líneas del retiro. Solo se retira lo que `worktree prune --confirm` ya retiraría, menos lo acotado por D-002.
  - Cambia a propósito: `tramo-<N>.json` y `.md` ganan el campo opcional `retiro` y el apartado «Worktrees retirados»; ningún campo existente cambia.
  - Cambia a propósito: el texto de la skill `corrida-orquestada` y su versión.
  - Pruebas existentes que cambian, y solo estas (regla de prueba en rojo: se modifican porque este plan lo declara): `tests/skill-corrida-orquestada.test.ts:57` (C1 «declara nombre, versión y origen») pasa a esperar `version: 1.10.0`, y `tests/skill-corrida-relevo-retomar.test.ts:191-192` (C18 «la skill declara `version: 1.8.0`», hoy en rojo por la subida a 1.9.0 de FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129) pasa a título y aserción `1.10.0`, porque el paso 6 sube la versión. Ninguna otra aserción de esos archivos cambia.
  - Se mantiene: `journey handoff --saved` y `relevo --leer` (no escriben ni retiran); `cleanup` y `prune`, con o sin `--confirm`, y su guarda de agente; `aplicarPoda` sin `acotar`; la lista cerrada de git sin `--force` ni `-D`; el recibo de recuperación; `delegation finish`. Si otra prueba existente se pone en rojo, se detiene la implementación y se reporta en el ticket.
  - Choque con hermanos del sprint S3: FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129 puede tocar `escribirRelevo`/`journeyRelevoCommand` y DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129 la skill y su versión; el conflicto se resuelve sumando al integrar (orquestador), con la versión final una sola subida por encima de la integrada.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores. Cambia lo que hacen en disco dos órdenes del CLI del harness.
- Tamaño previsto: unas 480 líneas (150 de producción, 310 de pruebas, 20 de skill), 20 criterios.
- Si excede el tope: no excede el tope (900).
- Rollback (obligatorio): `git revert` del commit del ticket; `jornada-retiro.ts` y su prueba son nuevos; en lo existente se revierte el parámetro `acotar`, las llamadas en el relevo y el handoff, las dos pruebas de versión y la skill, y `valmen sync` la vuelve a proyectar. Un worktree ya retirado se recrea con `valmen journey worktree create --id <ID>` (su rama estaba integrada) y el recibo de `.valmen/backups/cleanup/` dice carpeta, rama y commit.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 R-WT-002: `valmen journey handoff --id <JOR>` retira los tres worktrees integrados, limpios, de tickets entregados de la jornada.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C2 R-WT-002: `journey handoff` borra la rama de cada worktree retirado.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C3 R-WT-002: la salida de `journey handoff` dice el número de worktrees retirados junto al espacio liberado en bytes.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C4 R-WT-002: `valmen journey relevo --journey <JOR> --escribir` retira los tres worktrees integrados, limpios, de tickets entregados de la jornada.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C5 R-WT-002: la salida de `relevo --escribir` dice el número de worktrees retirados junto al espacio liberado en bytes.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C6 R-WT-002: el `tramo-<N>.json` escrito no lista en `worktrees` los worktrees que retiró.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C7 R-WT-003: `journey handoff` conserva un worktree integrado con un archivo modificado sin commit, listado como «árbol sucio».
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C8 R-WT-003: los dos comandos conservan un worktree cuya reserva tiene un proceso vivo, listado como «sesión viva».
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C9 R-WT-003: `journey handoff` conserva el worktree integrado, limpio, de un ticket de la jornada en `planned`, con el motivo «ticket sin entregar».
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C10 R-WT-003: `journey handoff` conserva un worktree integrado, limpio, ajeno a los tickets de la jornada, con el motivo «fuera de la jornada».
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C11 R-WT-003: ninguna invocación de git del retiro de `journey handoff` lleva alguna de las banderas `--force`, `-D`.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C12 `journey handoff` sobre una raíz sin git cierra la jornada con salida 0, con un aviso de que no revisó los worktrees.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C13 `relevo --escribir` con git fallando escribe `tramo-<N>.json` con el aviso del retiro.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C14 `journey handoff` retira los worktrees retirables con `CLAUDECODE=1` en el entorno.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts -->
- [x] C15 Regresión de `journey handoff`: sus pruebas existentes siguen en verde sin editarlas.
      <!-- test: npx vitest run tests/jornada-handoff.test.ts -->
- [x] C16 Regresión de `journey relevo`: sus pruebas existentes siguen en verde sin editarlas.
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C17 Regresión del motor de limpieza (`worktree prune`, `cleanup`): sus pruebas existentes siguen en verde sin editarlas.
      <!-- test: npx vitest run tests/worktree-prune.test.ts tests/limpieza.test.ts tests/limpieza-solo-persona.test.ts -->
- [x] C18 Regresión de `delegation finish`: sigue sin retirar worktrees.
      <!-- test: npx vitest run tests/delegacion-dependencia-integrada.test.ts -->
- [x] C19 Tras `valmen sync`, la copia instalada de la skill `corrida-orquestada` coincide con la del catálogo, que dice que `journey handoff` retira los worktrees integrados.
      <!-- test: npx vitest run tests/jornada-retiro-worktrees.test.ts tests/skill-corrida-orquestada.test.ts tests/skill-corrida-relevo-retomar.test.ts -->
- [x] C20 El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->

Cobertura: R-WT-002 en C1–C6; R-WT-003 (la parte de estos dos comandos) en C7–C11, con «sesión viva» en los dos; D-004 en C12 y C13; D-003 en C14; regresiones en C15–C18.

## Puntos

```json
[]
```

## Implementación

Hecho según el plan, con la prueba primero (`tests/jornada-retiro-worktrees.test.ts` observada en rojo: 6 de 6 fallaban).

- `packages/engine/src/limpieza.ts`: `aplicarPoda(request, acotar?)` pasa a «conservar» lo que `acotar` rechaza.
- `packages/engine/src/jornada-retiro.ts` (nuevo): `retirarWorktreesDeLaJornada` y `renderRetiroDeJornada`; el fallo del retiro es un aviso (D-004) y no pasa por la guarda de agente (D-003).
- `packages/engine/src/journey-relevo.ts` y `packages/cli/src/commands.ts`: `escribirRelevo` valida la jornada, retira y luego lee el estado; el tramo guarda `retiro` y el apartado «Worktrees retirados».
- `packages/cli/src/journey-handoff.ts`: retira tras `cerrarJornada`, fuera de su candado; `--saved` no cambia.
- Skill `corrida-orquestada` 1.10.0 (cierre.md y relevo-y-retomar.md), proyectada con `valmen sync`.
- Pruebas existentes cambiadas, las declaradas por el plan: `tests/skill-corrida-orquestada.test.ts:57` y `tests/skill-corrida-relevo-retomar.test.ts:191-192` (versión 1.10.0; en main ya esperaban 1.9.0).

## Pruebas

Directorio: raíz del worktree del ticket, con `node_modules` y `npm run build` hecho. Requisitos: git y Node 24; todo corre en repositorios temporales.

- `npx vitest run tests/jornada-retiro-worktrees.test.ts`: 6 pruebas en verde.
- `npx vitest run tests/jornada-handoff.test.ts`, `tests/journey-relevo.test.ts`, `tests/delegacion-dependencia-integrada.test.ts`: en verde sin editarlas.
- `npx vitest run tests/worktree-prune.test.ts tests/limpieza.test.ts tests/limpieza-solo-persona.test.ts`: en verde sin editarlas.
- `npx vitest run tests/jornada-retiro-worktrees.test.ts tests/skill-corrida-orquestada.test.ts tests/skill-corrida-relevo-retomar.test.ts`: en verde.
- `npx tsc --build tsconfig.build.json`: sin salida.
- Validación manual: ninguna.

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
    "kind": "x-suite",
    "description": "Suite del sprint S3 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.",
    "reference": "commit:9aa86173e5c29d6318efeab6cc7b3068f584a68d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log",
    "reference": "commit:903f39afa2b9f8440203ff8f9da43f331d3fcb7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores",
    "reference": "worktree:sha256:63c82a67a292c33ea736fa6a9595c830add550757a600c9c31426c33e2d5fda2",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/commands.ts",
      "packages/cli/src/journey-handoff.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/jornada-retiro.ts",
      "packages/engine/src/journey-relevo.ts",
      "packages/engine/src/limpieza.ts",
      "skills/corrida-orquestada/SKILL.md",
      "skills/corrida-orquestada/referencias/cierre.md",
      "skills/corrida-orquestada/referencias/relevo-y-retomar.md",
      "tests/jornada-retiro-worktrees.test.ts",
      "tests/skill-corrida-orquestada.test.ts",
      "tests/skill-corrida-relevo-retomar.test.ts"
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
    "technical_summary": "Relevo y cierre de jornada retiran worktrees integrados y reportan espacio; detalle en Plan e Implementación del ticket",
    "functional_summary": "Relevo y cierre de jornada retiran worktrees integrados y reportan espacio",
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
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-af2a7fbbde3951f84",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-af2a7fbbde3951f84, leído de su transcripción. claude-opus-5-5: entrada 74, escritura de caché 112012, lectura de caché 4119761, salida 20148. El total incluye la caché leída.",
    "input_tokens": 112086,
    "output_tokens": 20148,
    "total_tokens": 4251995,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-af2a7fbbde3951f84",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ab6e0aa6874b507fa",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ab6e0aa6874b507fa, leído de su transcripción. claude-opus-5-5: entrada 74, escritura de caché 130441, lectura de caché 4647817, salida 29848. El total incluye la caché leída.",
    "input_tokens": 130515,
    "output_tokens": 29848,
    "total_tokens": 4808180,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ab6e0aa6874b507fa",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae2b18b640c4ac732",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae2b18b640c4ac732, leído de su transcripción. claude-sonnet-5-5: entrada 54, escritura de caché 159601, lectura de caché 3404938, salida 22293. El total incluye la caché leída.",
    "input_tokens": 159655,
    "output_tokens": 22293,
    "total_tokens": 3586886,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae2b18b640c4ac732",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T16:57:57.243Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"H1: ¿con qué criterio retiran worktrees relevo --escribir y journey handoff?\",\"eleccion\":\"El de prune (integrado en la base, limpio y sin sesión viva), sin mirar si el ticket está cerrado\",\"alternativas\":[\"criterio de cleanup (conserva ticket sin cerrar)\",\"ticket cerrado aunque la rama no esté integrada\"],\"criterio\":\"Con cleanup, al cerrar una jornada con tickets en awaiting_user_tests no se retira ninguno y el escenario de spec.md:22-25 no se cumple; un ticket cerrado sin rama integrada queda «commits sin integrar» y no se puede retirar sin --force\",\"fuente\":\"packages/engine/src/limpieza.ts:256-262; .valmen/features/orquestacion-tramos/spec/t5-worktrees/spec.md:16-25\",\"reversion\":\"Pasar modo cleanup en retirarWorktreesDeLaJornada o revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T16:57:57.747Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"H2: ¿cómo se protege un worktree recién creado o de un tramo hermano, que git ve integrado?\",\"eleccion\":\"Solo se retiran los worktrees ticket-<slug> de tickets de la jornada en un estado entregado (ESTADOS_ENTREGADOS); el resto se conserva con «ticket sin entregar» o «fuera de la jornada»\",\"alternativas\":[\"confiar solo en «sesión viva»\",\"retirar todo .claude/worktrees integrado\"],\"criterio\":\"Un worktree sin commits propios está en la punta de la base y da integrado; la reserva guarda el pid del create, que ya murió; con tramos hermanos a la vez «sesión viva» no alcanza. Es la opción conservadora y reversible\",\"fuente\":\"packages/engine/src/limpieza.ts:251-257; packages/engine/src/worktree.ts:419-453; packages/engine/src/dependencias.ts:16-21\",\"reversion\":\"Quitar el acotado (parámetro de aplicarPoda) o revertir el commit\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T16:57:58.210Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"H3: ¿el retiro automático pasa por la guarda de agente de cleanup/prune --confirm?\",\"eleccion\":\"No: el retiro va dentro de relevo --escribir y journey handoff y corre también con CLAUDECODE o VALMEN_UNATTENDED; cleanup --confirm y prune --confirm conservan su guarda\",\"alternativas\":[\"aplicar la guarda y dejar el retiro a la persona\",\"bandera --confirm en los dos comandos\"],\"criterio\":\"R-WT-002 pide que lo haga el orquestador, que es un agente; mismo precedente que integrate retira por defecto desde un agente (R-WT-001); solo trata worktrees integrados, limpios y de tickets entregados, con recibo en .valmen/backups/cleanup, sin respaldos de sync\",\"fuente\":\"packages/cli/src/limpieza.ts:29-37; packages/cli/src/limpieza.ts:58-64; packages/cli/src/worktree.ts:80\",\"reversion\":\"Llamar a variableDeSesionDeAgente antes del retiro o revertir el commit\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T16:57:58.657Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"H4/H5: ¿qué pasa si el retiro no puede correr, y dónde va respecto del candado?\",\"eleccion\":\"El retiro captura su error y lo reporta como aviso sin hacer fallar relevo ni handoff; en relevo va dentro de MutationLock.run tras validar la feature (featureDeLaJornada) y antes de estadoDelTramo; en handoff va después de cerrarJornada, fuera de su candado\",\"alternativas\":[\"fallar el comando\",\"retirar después de escribir el tramo\"],\"criterio\":\"El relevo ya tolera git caído (tests/journey-relevo.test.ts:296-301); el motor de limpieza no toma el candado del proyecto (solo el de la capacidad en el home, machine-capacity.ts:93-171) y MutationLock no es reentrante; el tramo debe listar lo que quedó vivo\",\"fuente\":\"packages/engine/src/journey-relevo.ts:383-408; packages/engine/src/journeys.ts:152-162; packages/engine/src/limpieza.ts:149-150,192-209\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T16:59:43.538Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T17:04:42.421Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:31286d2bc2004b1a371a6bf1011513a6577757829546f8e504d4d3fb84c4143a\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129-plan-1\",\"receiptStateHash\":\"sha256:3d14f5cc121cceb3a4e5258510cc3c0a808d9218cf95718cde436590884c2f04\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T17:04:42.977Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:31286d2bc2004b1a371a6bf1011513a6577757829546f8e504d4d3fb84c4143a."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T17:04:42.977Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T17:05:06.133Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T17:08:43.146Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T17:08:55.788Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":441,\"borradas\":14,\"total\":455,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/cli/src/journey-handoff.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/jornada-retiro.ts\",\"packages/engine/src/journey-relevo.ts\",\"packages/engine/src/limpieza.ts\",\"skills/corrida-orquestada/SKILL.md\",\"skills/corrida-orquestada/referencias/cierre.md\",\"skills/corrida-orquestada/referencias/relevo-y-retomar.md\",\"tests/jornada-retiro-worktrees.test.ts\",\"tests/skill-corrida-orquestada.test.ts\",\"tests/skill-corrida-relevo-retomar.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:52.691Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-009\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T17:40:52.194Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:21.039Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:53.504Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:53.876Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:54.179Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:55.756Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:56.282Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:57.238Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:57.594Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:57.869Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:58.164Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:05.520Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
