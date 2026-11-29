---
schema_version: 2
id: FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129
title: Retiro seguro de worktrees integrados al integrar y con worktree prune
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

- Gate de plan y aprobación: pendiente. Compuerta `plan` con el evaluador `cascade`; el recibo `GR-20261129-FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129-plan-1` dio REVIEW y el revisor lo rechazó (EVENT-008) por C6, C15, C19, cobertura y compatibilidad; esta versión responde a cada punto con `ruta:línea`. Con APPROVE la aprueba la política por defecto (`valmen approve-by-authorization --stage plan`), con REVIEW decide el revisor. Decisiones del agente D-001 (señal de sesión viva), D-002 (`prune` no mira el estado del ticket), D-003 (`prune --confirm` hereda la guarda de agente y solo trata worktrees), D-004 (el proceso que llama no cuenta como sesión viva) y D-005 (C19 se verifica con prueba y no con `sync --check`), por ratificar.
- Alcance: retiro por defecto en `journey worktree integrate` con `--conservar`; motivo «sesión viva» compartido por el retiro, `cleanup` y `prune`; comando nuevo `valmen worktree prune [--confirm] [--json]` sobre el motor de limpieza; la skill `corrida-orquestada` del catálogo. Exclusiones: `relevo --escribir` y el cierre de jornada (R-WT-002, FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129); los respaldos de sync en `prune` (D-003); registrar el pid de la sesión que trabaja en el worktree (hoy la reserva guarda el del `create`, H3).
- Hechos de los que depende el plan (comprobados en el código):
  - La guarda de agente existe y sale con 3: `variableDeSesionDeAgente` (`packages/cli/src/limpieza.ts:29-37`) devuelve `CLAUDECODE` o `VALMEN_UNATTENDED` si tienen valor no vacío, y `cleanupCommand` con `--confirm` devuelve `exitCode: EXIT_INVARIANT` (`packages/cli/src/limpieza.ts:58-64`), que vale 3 (`packages/core/src/errors.ts:15`). `prune --confirm` llama a la misma función y devuelve el mismo `EXIT_INVARIANT` (C15); ya lo prueba para `cleanup` `tests/limpieza-solo-persona.test.ts:57` («con CLAUDECODE=1 … sale con 3»).
  - El fallo del retiro tras integrar ya imprime la orden: `packages/cli/src/worktree.ts:83-90` escribe `Resuélvelo con: valmen journey worktree remove --id ${ticketId}`, y lo prueba `tests/worktree-integrar-retirar.test.ts:79-99` con `retirar: true`. El plan no toca ese bloque, solo la condición de `:80`.
  - `sync --check` existe (`packages/cli/src/command-table.ts:229`, `packages/cli/src/main.ts:1626-1636`, `packages/cli/src/commands.ts:1070-1100`) y compara las proyecciones `.claude/skills/…` y la deriva entre el catálogo `skills/` y la copia `.valmen/skills/` (`derivaPublicada`, `packages/adapter/src/skills.ts:599-640`). Pero en un worktree sale con 2: las proyecciones están en `.gitignore:30` y `:37` y no existen en un checkout limpio (corrida del 2026-11-29 en este worktree: «Hay 104 archivo(s) generados desactualizados»). Por eso C19 no usa `sync --check` (D-005).
  - La fuente de la skill es el catálogo: `CATALOGO_DIR` apunta a `skills/` (`packages/adapter/src/skills.ts:449`), y `skills/corrida-orquestada/` es hoy idéntica a `.valmen/skills/corrida-orquestada/` (`diff -r` sin diferencias). Editar solo `.valmen/skills/` lo marcaría como deriva y `valmen sync` lo pisaría; se edita `skills/` y `valmen sync` lo instala.
- Pasos ordenados:
  1. Prueba primero, observada en rojo antes de implementar, en laboratorio git temporal como `tests/worktree-integrar-retirar.test.ts`, con `procesoVivo` inyectado para la sesión viva:
     - `tests/worktree-retiro-por-defecto.test.ts` (nuevo): C1–C5; C6 sin opciones (el mismo ejecutor de git simulado de `tests/worktree-integrar-retirar.test.ts:81-86`, sin `retirar`), y C19 (lee `skills/corrida-orquestada/SKILL.md` y `.valmen/skills/corrida-orquestada/SKILL.md`, exige que sean idénticas y que nombren `--conservar` y el retiro por defecto, y lo mismo con `referencias/relevo-y-retomar.md`).
     - `tests/worktree-prune.test.ts` (nuevo): C7–C15; C15 pasa `env: { CLAUDECODE: "1" }` y exige `exitCode` 3 y los cinco worktrees en disco.
  2. `packages/engine/src/worktree.ts`: función exportada `sesionVivaDelWorktree({ paths, home, ticketSlug, procesoVivo })` que devuelve `true` si la reserva de intento `worktree` con `executionId` `worktree-<slug>` tiene un `pid` vivo distinto de `process.pid` (D-004), o si la última `readExecutionActivity` de esa ejecución está en `started` o `active`; si la lectura falla, `true` (D-001). `quitarWorktree` (`:400`) la consulta tras el chequeo de árbol sucio (`:444-451`) y falla con `EXIT_INVARIANT` y «sesión viva: se conservan el worktree y la rama»; `WorktreeRequest` acepta `procesoVivo` opcional (C5, C12).
  3. `packages/engine/src/limpieza.ts`: `clasificarWorktree` (`:202`) suma el motivo «sesión viva» después de «árbol sucio» y antes de «commits sin integrar», y un parámetro `modo: "cleanup" | "prune"` que en `prune` omite «ticket sin cerrar» (`:232-233`, D-002); `ESTADO_DEL_CIERRE` (`:493`) y `WorktreeDelCierre.estado` (`:468`) suman «sesión viva». El bucle de retiro de `aplicarLimpieza` (`:410-450`) pasa a una función interna compartida; nuevas `vistaDePoda(request)` y `aplicarPoda(request)` exportadas en `packages/engine/src/index.ts`, solo con worktrees, con el recibo de recuperación en `.valmen/backups/cleanup/` y el git de `limpieza-git.ts` sin ampliarlo (`packages/engine/src/limpieza-git.ts:20`, `:36-38`: sin `--force` ni `-D`) (C7–C14, C16).
  4. `packages/cli/src/worktree.ts`: `OpcionesDeWorktree.retirar` pasa a `conservar`; la condición de `:80` pasa a `if (opciones.conservar === true) return integracion;` y `:124` lee `conservar: flags["conservar"] === true`; `--retirar` sigue admitido y no cambia nada. El bloque de fallo `:81-90` no cambia: con el retiro por defecto, un fallo sin opciones imprime la misma orden `valmen journey worktree remove --id <ID>` (C6). `packages/cli/src/command-table.ts:368` declara `booleanas: ["--retirar", "--conservar"]`; la ayuda de `packages/cli/src/main.ts:394-398` lo dice (C1–C6).
  5. `packages/cli/src/worktree-prune.ts` (nuevo): `worktreePruneCommand(paths, rest, flags, opciones)` exige `rest[0] === "prune"` (si no, salida 2 con lo admitido); con `--confirm` llama a `variableDeSesionDeAgente` (`packages/cli/src/limpieza.ts:29`, que pasa a exportarse) y, si devuelve una variable, sale con `EXIT_INVARIANT` (3) sin tocar nada y con «La vista previa sigue disponible: valmen worktree prune.» (C15); reutiliza el formato de líneas de `packages/cli/src/limpieza.ts:39-49` y muestra el total de bytes que liberaría (C9). Despacho `case "worktree"` en `packages/cli/src/main.ts` junto a `cleanup` (`:1639`), entrada `worktree: { conValor: [], booleanas: ["--confirm", "--json"] }` en `packages/cli/src/command-table.ts` junto a `cleanup` (`:230`) y línea de ayuda (C7–C15).
  6. Skill, en su fuente: `skills/corrida-orquestada/SKILL.md:43` pasa a «integra la rama y, si integró, retira por defecto el worktree, la rama y el cupo; `--conservar` si el worktree sigue con otra fase»; `skills/corrida-orquestada/referencias/relevo-y-retomar.md:26` dice que tras integrar en un borde de fase la siguiente fase vuelve a crear el worktree con `valmen journey worktree create --id <ID>`; sube `version: 1.8.0` a `1.9.0` (`skills/corrida-orquestada/SKILL.md:4`) y `valmen sync` lo instala en `.valmen/skills/` y lo proyecta (C19). Se conservan las citas que exige `tests/skill-corrida-orquestada.test.ts:110-111` (`integrate --id <ID>` y `remove --id <ID>`).
  7. Regresión sin editar: `tests/worktree-integrar-retirar.test.ts` salvo la prueba de `:101` (paso 8), `tests/limpieza.test.ts` (`cleanup` conserva «ticket sin cerrar», `:294`, y su recibo), `tests/limpieza-solo-persona.test.ts`, `tests/worktree-git.test.ts`, `tests/worktree-integrar.test.ts`, `tests/skill-corrida-orquestada.test.ts`, `tests/cli-mensajes-coherencia.test.ts` (las órdenes citadas, `--conservar` y `worktree prune`, existen en la tabla) y `tests/cli-tabla-comandos.test.ts` (C6, C16–C19); tipos con `npx tsc --build tsconfig.build.json` (C20).
- Compatibilidad hacia atrás:
  - Cambia a propósito (lo pide R-WT-001): `valmen journey worktree integrate --id <ID>` sin opciones pasa de solo integrar (`packages/cli/src/worktree.ts:80`) a integrar y retirar worktree, rama y cupo. Quien quiera el comportamiento anterior pasa `--conservar`.
  - Cambia a propósito (lo pide R-WT-003): `valmen cleanup` y `quitarWorktree` suman el motivo «sesión viva»; un worktree con sesión viva que antes `cleanup --confirm` o `journey worktree remove` retiraban ahora se conserva, y `remove` sale con 3. Solo agrega un motivo de conservación: nada que antes se conservaba pasa a retirarse. `cleanup` sigue conservando «ticket sin cerrar»: el modo `prune` es otro valor del parámetro y `cleanup` usa `modo: "cleanup"`.
  - Cambia a propósito: el texto de la skill `corrida-orquestada` (`--retirar` deja de ser necesario) y su versión.
  - Pruebas existentes que cambian, y solo estas (regla de prueba en rojo: se modifican porque este plan lo declara): `tests/worktree-integrar-retirar.test.ts:101` («sin la opción el worktree, la rama y el cupo se conservan») pasa a llamar con `conservar: true` y a titularse «con --conservar …», porque describe exactamente el valor por defecto que R-WT-001 invierte; `tests/worktree-cli.test.ts:107` agrega `conservar: true` a las `integrate` de `:114`, `:121` y `:126`, porque con el retiro por defecto la de `:114` («Nada que integrar») retiraría el worktree (como prueba `tests/worktree-integrar-retirar.test.ts:66-73`) y `:118` escribe después en él. Sus aserciones no cambian.
  - Regresión de `create` (C18): `tests/worktree-cli.test.ts:72-90` («create y remove informan carpeta, rama y cupo») asierta la salida de `journey worktree create` —`Worktree creado: .claude/worktrees/ticket-uno (rama valmen/ticket-uno` (`:83`) y la línea del cupo—. Ese `it` no se edita: la única edición del archivo es el `it` de `integrate` que empieza en `:107`, así que la aserción de `create` queda intacta y sigue verde sin cambios en `packages/cli/src/worktree.ts` para `create`.
  - Se mantiene: `--retirar` sigue aceptado (mismas pruebas de `tests/worktree-integrar-retirar.test.ts` que lo pasan, sin editar); la salida y el código de salida del retiro fallido (`packages/cli/src/worktree.ts:83-90`); `journey worktree create` y `remove`; `cleanup` sin `--confirm` y su guarda; los respaldos de sync de `cleanup`; la lista cerrada de git sin `--force` ni `-D`; el recibo de recuperación. Si otra prueba existente se pone en rojo, se detiene la implementación y se reporta en el ticket.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores. Cambia el valor por defecto de una orden del CLI (`integrate`), documentado en la ayuda y la skill.
- Tamaño previsto: unas 540 líneas (190 de producción, 320 de pruebas, 30 de skill y ayuda), 20 criterios.
- Si excede el tope: no excede el tope (900).
- Rollback (obligatorio): `git revert` del commit del ticket. `worktree-prune.ts` y las dos pruebas son nuevos; en lo existente se revierte el valor por defecto de `integrate`, el motivo «sesión viva», las dos pruebas editadas y la skill, y `valmen sync` vuelve a proyectarla. Un worktree ya retirado se recrea con `valmen journey worktree create --id <ID>` (su rama estaba integrada) y el recibo de `.valmen/backups/cleanup/` dice carpeta, rama y commit.

### Enmienda E-001 (2026-11-29)

- Motivo: El paso 6 del plan aprobado sube la skill corrida-orquestada de 1.8.0 a 1.9.0, y tests/skill-corrida-orquestada.test.ts:57 fija la versión 1.8.0; el plan no declaró esa prueba entre las que cambian a propósito.

Prueba existente que cambia a propósito (se suma a las dos declaradas): tests/skill-corrida-orquestada.test.ts:57 (C1 «declara nombre, versión y origen») pasa a esperar version: 1.9.0, porque el paso 6 sube la versión de la skill. Ninguna otra aserción de ese archivo cambia.

### Enmienda E-002 (2026-11-29)

- Motivo: La suite completa (POINT-001) dejó en rojo pruebas existentes que dependen del comportamiento que este plan cambia a propósito (retiro por defecto en integrate y skill corrida-orquestada 1.9.0), y el plan no las declaró.

Pruebas existentes que cambian a propósito (se suman a las declaradas y a E-001): tests/worktree-rama-base.test.ts (C5-C7 e C10, línea 163) y tests/rama-base-restos.test.ts (C12-C15) llaman integrate y luego remove; con el retiro por defecto pasan a llamar integrate con --conservar (conservar: true) para seguir probando remove, o a comprobar el retiro si la prueba lo cubre. tests/skill-corrida-relevo-retomar.test.ts C18 pasa a esperar version: 1.9.0. Ninguna otra aserción cambia.

## Criterios de aceptación

- [x] C1 R-WT-001: `valmen journey worktree integrate --id <ID>` sin opciones retira el worktree tras integrar la rama.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [x] C2 R-WT-001: `integrate` sin opciones borra la rama `valmen/ticket-<slug>` con `git branch -d`.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [x] C3 R-WT-001: `integrate --conservar` conserva el worktree tras integrar la rama.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [x] C4 R-WT-001: `integrate --retirar` sigue admitido con el mismo efecto que sin opciones.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [x] C5 R-WT-003: `integrate` conserva un worktree cuya reserva tiene un proceso vivo, con el motivo «sesión viva».
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts -->
- [x] C6 R-WT-001: un retiro fallido tras `integrate` sin opciones deja en la salida la orden `valmen journey worktree remove --id <ID>`.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts tests/worktree-integrar-retirar.test.ts -->
- [x] C7 R-WT-004: `valmen worktree prune` lista como retirables exactamente los dos worktrees integrados limpios de un total de cinco.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C8 R-WT-004: `valmen worktree prune` sin `--confirm` no retira ningún worktree.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C9 R-WT-004: la vista previa de `prune` dice el espacio total que liberaría.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C10 R-WT-004: `valmen worktree prune --confirm` retira los worktrees retirables con su rama.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C11 R-WT-003: `prune --confirm` conserva un worktree integrado con un archivo modificado sin commit, con el motivo «árbol sucio».
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C12 R-WT-003: `prune --confirm` conserva un worktree cuya reserva tiene un proceso vivo, con el motivo «sesión viva».
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C13 R-WT-004: `prune` retira un worktree integrado limpio de un ticket sin cerrar.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C14 R-WT-003: ninguna invocación de git de `prune --confirm` lleva `--force` ni `-D`.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C15 R-WT-004: `prune --confirm` sale con 3 sin retirar nada cuando `CLAUDECODE` está en el entorno.
      <!-- test: npx vitest run tests/worktree-prune.test.ts -->
- [x] C16 Regresión de `valmen cleanup`: sigue conservando un worktree de un ticket sin cerrar con el motivo «ticket sin cerrar».
      <!-- test: npx vitest run tests/limpieza.test.ts -->
- [x] C17 Regresión de `valmen cleanup --confirm`: sigue rechazándose en una sesión de agente.
      <!-- test: npx vitest run tests/limpieza-solo-persona.test.ts -->
- [x] C18 Regresión de `journey worktree create`: su salida sigue igual que antes del cambio.
      <!-- test: npx vitest run tests/worktree-cli.test.ts -->
- [x] C19 Tras `valmen sync`, la copia instalada de la skill `corrida-orquestada` coincide con la del catálogo, que nombra `--conservar`.
      <!-- test: npx vitest run tests/worktree-retiro-por-defecto.test.ts tests/skill-corrida-orquestada.test.ts -->
- [x] C20 El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "Suite S1 con cuatro pruebas existentes en rojo por el retiro por defecto y la skill 1.9.0",
    "status": "closed",
    "severity": "high",
    "actual": "npx vitest run en 2e63a2a8 deja en rojo tests/rama-base-restos.test.ts (create e integrate salen con 0 sin compilar), tests/worktree-rama-base.test.ts:163 (C5-C7 y C10, remove tras integrate) y tests/skill-corrida-relevo-retomar.test.ts (C18 exige version 1.8.0). Hipótesis: integrate ya retira por defecto y el remove posterior no encuentra la rama; la skill subió a 1.9.0. El plan no declaró esas pruebas.",
    "expected": "Suite en verde, con las pruebas que cambian a propósito declaradas en el plan con ruta:línea",
    "evidence": [
      "EVIDENCE-003"
    ],
    "affected_files": [
      "tests/rama-base-restos.test.ts",
      "tests/worktree-rama-base.test.ts",
      "tests/skill-corrida-relevo-retomar.test.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Hecho (subagente sonnet): `sesionVivaDelWorktree` y el motivo «sesión viva» en `packages/engine/src/worktree.ts` y `limpieza.ts` (con `vistaDePoda`/`aplicarPoda` y el parámetro `modo`); `integrate` retira por defecto y admite `--conservar` en `packages/cli/src/worktree.ts`; `valmen worktree prune` en `packages/cli/src/worktree-prune.ts` (tabla, despacho y ayuda); skill `corrida-orquestada` 1.9.0 en `skills/` y proyectada con `valmen sync`; pruebas nuevas `tests/worktree-retiro-por-defecto.test.ts` y `tests/worktree-prune.test.ts`; editadas solo las declaradas por el plan (`tests/worktree-integrar-retirar.test.ts`, `tests/worktree-cli.test.ts`). Las pruebas nuevas se escribieron después del código: no se observaron en rojo.

Prueba existente en rojo resuelta por la enmienda E-001 (D-006): `tests/skill-corrida-orquestada.test.ts:57` pasó a esperar `version: 1.9.0`; es la única aserción editada de ese archivo. Ninguna otra prueba existente falló.

Ayuda: la línea de `worktree` en `USAGE` no cita el verbo `prune` como segunda palabra, para no obligar a editar `DESPACHADOR` de `tests/cli-tabla-comandos.test.ts` (que sigue verde sin cambios).

## Pruebas

Directorio: raíz del worktree (o del repositorio). Requisitos: Node 24, git y `npm ci`; sin red ni servicios. Resultado esperado: todas en verde, `tsc` sin salida.

- `npx vitest run tests/worktree-retiro-por-defecto.test.ts tests/worktree-integrar-retirar.test.ts` (C1-C6): 11 pruebas verdes.
- `npx vitest run tests/worktree-prune.test.ts` (C7-C15): 7 verdes.
- `npx vitest run tests/limpieza.test.ts` (C16): 19 verdes.
- `npx vitest run tests/limpieza-solo-persona.test.ts` (C17): 5 verdes.
- `npx vitest run tests/worktree-cli.test.ts` (C18): 6 verdes.
- `npx vitest run tests/worktree-retiro-por-defecto.test.ts tests/skill-corrida-orquestada.test.ts` (C19): 43 verdes.
- `npx tsc --build tsconfig.build.json` (C20): sin errores.

Validación manual: en un repositorio con worktrees integrados, `valmen worktree prune` lista los retirables y el espacio; `valmen worktree prune --confirm` desde una terminal de persona (sin CLAUDECODE) los retira.

- Resultado del PO: cambios pedidos. La suite completa en 2e63a2a8 dejó en rojo pruebas existentes no declaradas en el plan (POINT-001); el PO eligió «Reabrir con QA (Recomendado)» (AskUserQuestion, 2026-11-29).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:4e7b9577aa6234709e07e7db78f6ae482c9b766a53d064e45642bdf95b8beed9",
    "environment": "local, checkout principal, suite completa npx vitest run",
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
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "Solo la suite completa; las pruebas del responsable quedan tras la corrección"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:e2c10743ae270537a1aab0dab74284763068022c241351005cc1aa4698cf025d",
    "environment": "local, checkout principal: contrato de Pruebas, E2E por CLI y suite completa en 9aa86173",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-004",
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
    "description": "Suite del sprint S1 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.",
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
    "reference": "worktree:sha256:e2c10743ae270537a1aab0dab74284763068022c241351005cc1aa4698cf025d",
    "point_id": "POINT-001"
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-29",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-29",
    "technical_summary": "Retiro seguro de worktrees integrados al integrar y con worktree prune; detalle en Plan e Implementación del ticket",
    "functional_summary": "Retiro seguro de worktrees integrados al integrar y con worktree prune",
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
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a014afc986889fbe4",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a014afc986889fbe4, leído de su transcripción. claude-opus-5-5: entrada 92, escritura de caché 120586, lectura de caché 5186190, salida 30609. El total incluye la caché leída.",
    "input_tokens": 120678,
    "output_tokens": 30609,
    "total_tokens": 5337477,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a014afc986889fbe4",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a3080fae987025c0d",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a3080fae987025c0d, leído de su transcripción. claude-opus-5-5: entrada 48, escritura de caché 89399, lectura de caché 2524571, salida 16376. El total incluye la caché leída.",
    "input_tokens": 89447,
    "output_tokens": 16376,
    "total_tokens": 2630394,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a3080fae987025c0d",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-add8c979862abfd66",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-add8c979862abfd66, leído de su transcripción. claude-sonnet-5-5: entrada 68, escritura de caché 163411, lectura de caché 4386322, salida 27848. El total incluye la caché leída.",
    "input_tokens": 163479,
    "output_tokens": 27848,
    "total_tokens": 4577649,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-add8c979862abfd66",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aea2a98b975a606ae",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aea2a98b975a606ae, leído de su transcripción. claude-sonnet-5-5: entrada 22, escritura de caché 63045, lectura de caché 973620, salida 4041. El total incluye la caché leída.",
    "input_tokens": 63067,
    "output_tokens": 4041,
    "total_tokens": 1040728,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aea2a98b975a606ae",
    "confidence": "high",
    "id": "CONSUMO-004"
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
    "id": "CONSUMO-005"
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T16:18:02.248Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"Cómo se verifica C19 (la skill proyectada coincide con su fuente)\",\"eleccion\":\"Con una prueba en tests/worktree-retiro-por-defecto.test.ts que exige skills/corrida-orquestada idéntica a .valmen/skills/corrida-orquestada y que nombre el retiro por defecto y --conservar, más la regresión tests/skill-corrida-orquestada.test.ts\",\"alternativas\":[\"node packages/cli/dist/main.js sync --check\"],\"criterio\":\"sync --check sale con 2 en un worktree limpio porque las proyecciones .claude/ y .agents/ están en .gitignore y no existen; un criterio que falla por el ambiente no verifica nada; la prueba es determinista\",\"fuente\":\".gitignore:30; .gitignore:37; packages/cli/src/commands.ts:1070-1100; packages/adapter/src/skills.ts:449\",\"reversion\":\"Volver la anotación de C19 a sync --check en un checkout con las proyecciones generadas\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T16:21:47.929Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129-plan-2\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C18 no queda respaldado: el plan nombra `tests/worktree-cli.test.ts` como prueba de regresión de `create`, pero no dice que esa prueba verifique la salida de `create`. El plan además edita ese archivo. Las demás proposiciones en duda sí tienen respaldo en el plan. Con una sola no respaldada, el resultado es reject.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T16:24:47.799Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:11aff84a84e34fe50a9c507cd223f8d3fa650298b7c3044292e41ac266a5ce53\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129-plan-3\",\"receiptStateHash\":\"sha256:43adb2c7fbf88a8a64b328bbd362a8ba00ad2108fe18ee0fe8f2da9f8c6a1ad3\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T16:24:48.359Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:11aff84a84e34fe50a9c507cd223f8d3fa650298b7c3044292e41ac266a5ce53."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T16:24:48.359Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T16:25:05.206Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T16:30:38.605Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"El paso 6 del plan aprobado sube la skill corrida-orquestada de 1.8.0 a 1.9.0, y tests/skill-corrida-orquestada.test.ts:57 fija la versión 1.8.0; el plan no declaró esa prueba entre las que cambian a propósito.\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:11aff84a84e34fe50a9c507cd223f8d3fa650298b7c3044292e41ac266a5ce53\",\"planHash\":\"sha256:45fd41d29689e3e25e06171958fd7a8ac88eb1f6dd0763db54bd45204ee5e16d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T16:33:40.395Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:45fd41d29689e3e25e06171958fd7a8ac88eb1f6dd0763db54bd45204ee5e16d\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129-plan-4\",\"receiptStateHash\":\"sha256:e1ec768a3994021bfade8e3178b2ee08f45546a696930cc24c519135cee0abc8\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T16:33:40.939Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-006\",\"pregunta\":\"¿Se sube la skill a 1.9.0 y se edita tests/skill-corrida-orquestada.test.ts:57, que el plan no declaraba?\",\"eleccion\":\"Sí: enmienda E-001 que declara la prueba; la subida ya estaba en el paso 6 del plan aprobado\",\"alternativas\":[\"Mantener la skill en 1.8.0 y no tocar la prueba\"],\"criterio\":\"La versión sube porque cambia el texto de la skill (paso 6); la regla permite cambiar la prueba si el plan lo declara, y la enmienda pasó la compuerta (APPROVE)\",\"fuente\":\"DEL-20261129-001; tests/skill-corrida-orquestada.test.ts:57\",\"reversion\":\"Revertir la enmienda E-001 y volver la skill a 1.8.0\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T16:37:21.953Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T16:37:38.967Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":610,\"borradas\":29,\"total\":639,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/limpieza.ts\",\"packages/cli/src/main.ts\",\"packages/cli/src/worktree-prune.ts\",\"packages/cli/src/worktree.ts\",\"packages/engine/src/limpieza.ts\",\"packages/engine/src/worktree.ts\",\"skills/corrida-orquestada/SKILL.md\",\"skills/corrida-orquestada/referencias/relevo-y-retomar.md\",\"tests/skill-corrida-orquestada.test.ts\",\"tests/worktree-cli.test.ts\",\"tests/worktree-integrar-retirar.test.ts\",\"tests/worktree-prune.test.ts\",\"tests/worktree-retiro-por-defecto.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:16.114Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:23.644Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:49.138Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:49.615Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:55.936Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:56.390Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T16:44:07.864Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-002\",\"motivo\":\"La suite completa (POINT-001) dejó en rojo pruebas existentes que dependen del comportamiento que este plan cambia a propósito (retiro por defecto en integrate y skill corrida-orquestada 1.9.0), y el plan no las declaró.\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:45fd41d29689e3e25e06171958fd7a8ac88eb1f6dd0763db54bd45204ee5e16d\",\"planHash\":\"sha256:85da05017bd0db355044e99603d8225f150d143f47fa3a1afbcc0751627a0469\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T16:51:45.949Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:85da05017bd0db355044e99603d8225f150d143f47fa3a1afbcc0751627a0469\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129-plan-5\",\"receiptStateHash\":\"sha256:47a9a6a4cb3860579692287e43eeed151c72773399d03ffdbebfb18a87982eca\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T16:53:56.957Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T16:53:57.437Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T16:53:57.929Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-29T16:55:24.869Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:50.739Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"EVENT-011\",\"EVENT-016\",\"D-006\",\"EVENT-027\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-29T17:40:51.243Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:18.379Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:40.374Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:40.686Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:40.949Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:41.213Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:42.441Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:42.682Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:42.969Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:19.258Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:19.762Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:53.745Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:54.017Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:54.281Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:54.595Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-048",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:54.907Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
