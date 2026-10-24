---
schema_version: 2
id: BUGFIX-ENGINE-CIERRE-SIN-VERIFIED-NI-DIFERIDOS-20261023
title: Cierre sin puntos en verified, sin diferidos huérfanos ni punto sintético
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
created: 2026-10-23
updated: 2026-10-23
related_ticket: null
target_release: null
released_in: null
---

# BUGFIX-ENGINE-CIERRE-SIN-VERIFIED-NI-DIFERIDOS-20261023

## Solicitud original

Parte del sprint: Las piezas del motor y de las compuertas, cada una verificable sola. Analysis y qa-mechanical sin REVIEW espurio, evento de cierre de jornada, nombre en fecha local con los heredados, cierre sin puntos en verified, reporte final armado por el motor y tope de tamaño al descomponer.
- R-CIE-001: El motor NO DEBE cerrar un ticket con un punto en verified
- R-CIE-002: El motor NO DEBE cerrar un ticket con un criterio diferido sin ticket de seguimiento
- R-CIE-003: El cierre delegado NO DEBE crear un punto sintético
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El motor NO DEBE cerrar un ticket con un punto en verified El motor NO DEBE cerrar un ticket con un criterio diferido sin ticket de seguimiento El cierre delegado NO DEBE crear un punto sintético
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la transición de un ticket a `closed` en el motor (`packages/engine/src/transition.ts`) y el cierre delegado que comparten `valmen close` y `valmen delegation close` (`packages/cli/src/ceremony.ts`, `cerrarConQaDelPo`). Tres reglas: R-CIE-001 (ningún punto en `verified` al cerrar), R-CIE-002 (ningún criterio diferido sin el id del ticket que lo retoma) y R-CIE-003 (el cierre delegado no inventa un punto).
- Usuario o rol afectado: el PO y quien audita un ticket cerrado, que hoy leen como cerrados tickets con hallazgos sin cerrar, criterios aplazados que nadie retoma y un punto «Verificación delegada» que nadie abrió; y el agente u orquestador que cierra por la vía delegada.
- Comportamiento actual: el motor cierra un ticket con puntos en `verified` (55 de 137 puntos históricos, y 58 tickets cerrados de SaiOpenCloud con al menos uno); cierra con un criterio «no aplica: … en la próxima release» o «… es otro ticket» sin id de seguimiento; y el cierre delegado crea `POINT-001 «Verificación delegada de <ID>»` y lo pasa por cinco estados en segundos (83 tickets del harness y 102 de SaiOpenCloud lo llevan).
- Comportamiento esperado: `closed` se rechaza nombrando cada punto en `verified` (se cierra antes el punto); `closed` se rechaza nombrando el criterio diferido que no cita un ticket de seguimiento existente y pide ese ticket; y un ticket sin puntos se cierra por la vía delegada con el bloque `Puntos` vacío, con la evidencia y el ciclo de QA anclados a los archivos de `--files` y al HEAD.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - R-CIE-001: la rama `to === "closed"` de `packages/engine/src/transition.ts:582-605` comprueba QA aprobada (`:584-589`), criterios marcados (`:593-594`), cierre coherente (`:595-600`) y ratificación (`:601-604`), pero no mira `Puntos`. El único filtro de puntos es el de `qa_approved` (`:572-579`) con `BLOCKING_POINT_STATES`, y `packages/core/src/contract.ts:190-195` excluye `verified` a propósito (el comentario de `:182-189` documenta los 55 puntos que quedaron así). Nada entre `qa_approved` y `closed` obliga a pasar el punto de `verified` a `closed`.
  - R-CIE-002: el único control de criterios en el cierre es `unmarkedCriteria` (`packages/engine/src/criteria-marks.ts:78-80`), que acepta cualquier criterio con `declaresNotApplicable` (`:71-75`): basta «no aplica:» y ocho caracteres de motivo. No se distingue un «no aplica» genuino de uno que difiere el trabajo, ni se busca un id de ticket en el motivo. Casos reales que pasaron así en SaiOpenCloud: `SECURITY-BACKEND-SECRET-KEY-PRODUCCION-20261021` C10 («se verifica … en la próxima release (POINT-001)»), `SECURITY-BACKEND-SNS-ROL-TAREA-20261022` C15 («endurecerlo es otro ticket»), `SECURITY-MODULOS-GUARDA-FRONT-20261015` C15 y C16 («el PO lo difirió»); en cambio `INTEGRATION-SINCRONIZADOR-ROL-COLA-AWS-20261021` C16-C18 («pasa a SECURITY-BACKEND-SNS-ROL-TAREA-20261022») es la forma correcta.
  - R-CIE-003: `cerrarConQaDelPo` crea el punto cuando `Puntos` está vacío (`packages/cli/src/ceremony.ts:277-296`: `addPoint` en `:283` con el título `Verificación delegada de ${ticketId}` y las transiciones `analyzed → in_progress → awaiting_retest` en `:293-295`), le cuelga la evidencia (`:300-310`, `pointId: "POINT-001"` en `:308`), le anota un retest (`:323-331`) y lo cierra (`:333-346`). El punto existe porque es el único portador de `affected_files`: `declaredFunctionalFiles` (`packages/engine/src/references.ts:103-121`) solo los lee de `Puntos`, y `qaStart` con `commit:<sha>` (`packages/engine/src/append.ts:563-573`) falla si no hay archivos declarados. Sin punto, el hash cae en `modifiedFunctionalFiles` (`references.ts:131-153`), que con el árbol limpio y la rama ya integrada no encuentra nada y falla (`references.ts:167-173`).
- Hipótesis pendientes (las decide el plan, con `valmen agent-decision`):
  - Cómo se detecta un criterio «diferido»: por vocabulario en el motivo del «no aplica» («próxima release/entrega», «siguiente release/entrega», «otra entrega», «otro ticket», «queda para», «queda pendiente», «difer…», «posterior», «más adelante», «se retoma», «pasa a»), aplicado a criterios marcados y sin marcar. Un «no aplica» que no difiere nada sigue cerrando como hoy.
  - Si el id citado debe existir en el registro (conservador: sí, con `findTicket`, para que no vuelva a pasar lo de los dos hallazgos propuestos como ticket aparte que nunca se crearon) o basta su forma `TIPO-MÓDULO-…-AAAAMMDD`.
  - Dónde viajan los archivos de `--files` sin punto. Dos candidatos: (a) una lista explícita que `addEvidence` y `qaStart` reciben y pasan al hash; (b) una clave opcional `affected_files` en la entrada de `Evidencia` sin punto, que `declaredFunctionalFiles` lee junto con la de los puntos. `validateEvidence` exige las claves de `packages/core/src/blocks.ts:290-294`, pero `requireExactKeys` admite opcionales (`packages/core/src/validators.ts:210-223`, como `not_covered` del QA), así que (b) no rompe el historial. Corrección posterior al recibo de analysis: la primera versión de esta línea decía que ampliar `Evidencia` no era barato; leer `requireExactKeys` lo desmintió.
  - Si R-CIE-001 se aplica también en la validación (`packages/core/src/validate.ts:678-704`, R25 y R26): no, porque invalidaría los tickets ya cerrados con puntos en `verified` (2 en este registro, 58 en SaiOpenCloud). La regla vive solo en la transición.
- Consumidores afectados:
  - `valmen close` (`packages/cli/src/main.ts:2121` → `closeCommand`, `packages/cli/src/ceremony.ts:497-599`, que hoy exige `--files` solo para anotar el punto en `:545-550`).
  - `valmen delegation close` (`packages/cli/src/delegation.ts:399-416`, que pasa `files: o.files` en `:401`).
  - `valmen transition --to closed` y la herramienta MCP `mover_ticket`, que llegan a la misma rama de `transition.ts:582`.
  - Lectores de `declaredFunctionalFiles` que hoy obtienen los archivos de un ticket cerrado del punto sintético: la propuesta de manuales (`packages/engine/src/manuales.ts:295-303`, que deja en `sinArchivos` un ticket sin archivos declarados) y el plan de colisiones de la corrida autónoma (`packages/engine/src/autonomous-collisions.ts:80-83`). Sin el punto y sin otro portador, los tickets cerrados por la vía delegada dejarían de declarar archivos.
  - Pruebas que describen el punto sintético y cambian a propósito con R-CIE-003: `tests/approve-close-shortcut.test.ts:281-291` (espera `"src/a.ts"` en el ticket, que hoy sale del `affected_files` del punto) y `:333-351` (espera `"id": "POINT-001"` una vez); `tests/delegation.test.ts:435-452` (espera `"src/a.ts"`). Y una que cambia con R-CIE-002: `tests/cierre-criterios.test.ts:85-93` cierra con «(no aplica: el alcance pasó a otro ticket)» sin id, justo el caso que la regla prohíbe. El plan debe declararlas como cambio intencional.
- Archivos y flujo investigados: `packages/engine/src/transition.ts:549-605` (rama de `qa_approved` y de `closed`), `packages/engine/src/criteria-marks.ts:35-94`, `packages/core/src/contract.ts:180-195`, `packages/core/src/validate.ts:353-372` (`hasApprovedQaCycle`, que no exige puntos ni retests) y `:675-705`, `packages/core/src/blocks.ts:282-318`, `packages/engine/src/references.ts:103-173` y `:219-243`, `packages/engine/src/append.ts:228-283` (`addEvidence`, que acepta `pointId` opcional), `:512-631` (`qaStart`) y `:681-745` (`qaClose`), `packages/cli/src/ceremony.ts:244-391` y `:497-599`, `packages/cli/src/delegation.ts:360-425`. Memoria consultada (`valmen memory search` «cierre punto verified closed» y «verificación delegada punto sintético ceremony»): AP-007, AP-009, AP-012 y AP-014, ninguno sobre este síntoma. Origen: `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:87-90` y la spec `s4-cierre`.
- Riesgos y compatibilidad:
  - Tickets ya cerrados: no cambian. Las reglas nuevas se aplican en la transición, no en `validate`, así que `valmen validate --all` sigue en verde sobre el historial.
  - Tickets en curso con un punto en `verified` (incluidos los que tienen el punto sintético a medio camino, en `in_qa` o `qa_approved`): al cerrar, el motor los detiene y nombra el punto; `cerrarConQaDelPo` ya cierra el suyo antes (`ceremony.ts:333-346`), así que una repetición del cierre delegado los retoma sin intervención.
  - El cierre delegado sin punto pierde el retest (`addRetest` exige `pointId`): `hasApprovedQaCycle` no lo pide, y la confirmación del PO queda en el ciclo de QA y en `## Pruebas`.
  - La detección de «diferido» por vocabulario puede dar falsos positivos («no aplica: lo cubre la prueba posterior de C3»); el mensaje tiene que decir qué palabra lo disparó y cómo citar el ticket, y la lista de palabras queda fija en una constante con su prueba.
  - `affected_files` de un punto real sigue funcionando igual: el cambio de R-CIE-003 solo cubre el caso sin puntos.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica del motor y del CLI del harness, sin datos sincronizados, sin migraciones, sin imágenes y sin despliegue; el formato del ticket no cambia.

## Plan

- Gate de plan y aprobación: pendiente. Compuerta `plan` con el evaluador `cascade`; con APPROVE la aprueba la política por defecto (`valmen approve-by-authorization --stage plan`), con REVIEW decide el revisor.
- Modo: harness completo, porque el cambio toca tres módulos (`core`, `engine` y `cli`) y cambia a propósito el comportamiento de dos comandos de cierre.
- Alcance: la rama `closed` de `packages/engine/src/transition.ts`, la detección de criterios diferidos en `packages/engine/src/criteria-marks.ts`, la clave opcional `affected_files` de `Evidencia` (`packages/core/src/blocks.ts`, `packages/engine/src/references.ts`, `packages/engine/src/append.ts`) y `cerrarConQaDelPo`/`closeCommand` en `packages/cli/src/ceremony.ts`. Decisiones del agente D-001, D-002 y D-003 en `## Eventos`.
- Exclusiones: no se toca la validación de tickets ya cerrados (`packages/core/src/validate.ts:678-704`); no se migran ni se reescriben los puntos sintéticos ni los puntos en `verified` del historial; no se agrega bandera nueva a `valmen add-evidence` ni a la herramienta MCP; `BLOCKING_POINT_STATES` y la regla de `qa_approved` quedan como están.
- Pasos ordenados:
  1. Prueba primero: crear `tests/cierre-honesto.test.ts` con un caso por criterio C1–C10 —transición a `closed` sobre un ticket en `qa_approved` armado con `renderFixtureTicket`, y `closeCommand`/`closeDelegated` sobre una raíz temporal con git, como `tests/approve-close-shortcut.test.ts:150-168`— y verlos en rojo con `npx vitest run tests/cierre-honesto.test.ts`. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10)
  2. R-CIE-001: en la rama `to === "closed"` de `packages/engine/src/transition.ts:582`, después de la comprobación de QA, filtrar `document.blocks.Puntos` con `status === "verified"` y fallar con `EXIT_INVARIANT` y un mensaje que nombra cada punto y el comando `valmen transition --entity point --point-id <ID> --to closed`. (C1)
  3. R-CIE-002: en `packages/engine/src/criteria-marks.ts`, exportar la constante `DEFERRAL_RE` con el vocabulario de D-001, que se aplica sin distinguir mayúsculas al motivo del «no aplica»: «próxima» o «siguiente» seguidas de release, entrega, versión o sprint (C2); «otro ticket», «otra entrega» u «otra release» (C5); las formas de diferir, `dif(?:er(?:id|ir)|ier|ir)` —diferido, diferir, difiere, difirió, y no «diferente»— (C6); «posterior» (C7); «queda para», «queda pendiente», «queda como pendiente», «más adelante» y «se retoma», `motivoNoAplica(box)` (el texto tras «no aplica:»), `deferredWithoutFollowUp(ticketText, ownId, existe)` —los criterios cuyo motivo casa con `DEFERRAL_RE` y no cita un id con la forma de `ID_RE` distinto de `ownId` que `existe` encuentre— y `deferredMessage(lista)`, que nombra el criterio, la palabra que lo disparó y pide «no aplica: … sigue en <TICKET-ID>». En `transition.ts`, después de `unmarkedCriteria` (`:593-594`), llamarla con `existe = (id) => findTicket(request.paths, id) !== undefined`. (C2, C3, C4, C5, C6, C7)
  4. Clave `affected_files` en `Evidencia`: `validateEvidence` (`packages/core/src/blocks.ts:290-294`) la acepta como opcional y exige un arreglo de textos no vacíos; `declaredFunctionalFiles` (`packages/engine/src/references.ts:103-121`) suma los `affected_files` de las entradas de `Evidencia` a los de `Puntos`; `addEvidence` (`packages/engine/src/append.ts:217-283`) recibe `affectedFiles` opcional, valida cada ruta con `validateFunctionalFile` y la escribe solo si viene. (C10, C16, C17, C18)
  5. R-CIE-003: en `cerrarConQaDelPo` (`packages/cli/src/ceremony.ts:277-296`) quitar `addPoint` y las tres transiciones del punto; si el ticket no tiene puntos, la evidencia (`:300-310`) va sin `pointId` y con `affectedFiles: o.files`, y se saltan el retest (`:323-331`) y el cierre del punto (`:333-346`); con puntos reales el camino sigue igual. En `closeCommand` (`:545-550`) el mensaje de `--files` habla de los archivos de la entrega, no del punto. `valmen delegation close` (`packages/cli/src/delegation.ts:399`) hereda el cambio sin tocarse. (C8, C9, C10, C11, C12, C13)
  6. Pruebas existentes que cambian a propósito, citadas aquí como exige la regla: `tests/approve-close-shortcut.test.ts:333-351` dejaba esperar `"id": "POINT-001"` una vez y pasa a esperar el bloque `Puntos` vacío y una sola evidencia con árbol; el comentario de `:386` deja de hablar del punto; `tests/cierre-criterios.test.ts:85-93` cierra con «(no aplica: el alcance pasó a otro ticket)» sin id, que es justo lo que R-CIE-002 prohíbe, y su motivo pasa a uno que no difiere («no aplica: la proposición se retiró del gate»). Ninguna otra prueba existente se edita; si otra se pone en rojo, se detiene y se reporta. (C11, C14)
  7. Verde y regresión: `npx vitest run tests/cierre-honesto.test.ts tests/approve-close-shortcut.test.ts tests/delegation.test.ts tests/delegation-mcp.test.ts tests/cierre-criterios.test.ts tests/transitions.test.ts tests/qa-commit-referencia.test.ts tests/manuales-pendientes.test.ts tests/autonomous-collisions.test.ts` —`tests/delegation.test.ts` y `tests/delegation-mcp.test.ts` cubren `valmen delegation close`, `tests/transitions.test.ts` las transiciones que pasan por la rama de `closed`, `tests/qa-commit-referencia.test.ts` el `qaStart` con `commit:` que ahora lee también la evidencia, y `tests/manuales-pendientes.test.ts` y `tests/autonomous-collisions.test.ts` los lectores de `declaredFunctionalFiles`—, `npx tsc --build tsconfig.build.json` y `node packages/cli/dist/main.js validate --all` sobre el registro. (C11, C12, C13, C14, C15, C16, C17, C18, C19, C20)
- Impactos declarados: ninguno. Sin sincronización, sin migración y sin contenedores; el formato del ticket gana una clave opcional que el historial no usa.
- Tamaño previsto: unas 400 líneas (unas 120 de producción entre `transition.ts`, `criteria-marks.ts`, `blocks.ts`, `references.ts`, `append.ts` y `ceremony.ts`, y unas 280 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 600`).
- Rollback (obligatorio): `git revert` del commit del ticket. No hay datos que migrar. Un ticket que se haya cerrado por la vía delegada con la versión nueva lleva `affected_files` en `Evidencia` y no valida con el motor anterior: antes del revert se buscan con `grep -l '"affected_files"' tickets/*/*/ticket.md` fuera de `Puntos` y se decide con el PO si se quita la clave o se conserva la versión.

## Criterios de aceptación

- [x] C1 (R-CIE-001): La transición a `closed` de un ticket con POINT-001 en `verified` falla con un mensaje que nombra POINT-001.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C1:" -->
- [x] C2 (R-CIE-002): La transición a `closed` con un criterio «no aplica: queda para la próxima release» sin id de ticket falla con un mensaje que pide el ticket de seguimiento.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C2:" -->
- [x] C3 (R-CIE-002): Un criterio diferido que cita un id de ticket que no existe en el registro impide la transición a `closed`.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C3:" -->
- [x] C4 (R-CIE-002): Un criterio diferido que cita un ticket que existe en el registro deja completar la transición a `closed`.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C4:" -->
- [x] C5 (R-CIE-002): Un criterio con «no aplica: endurecerlo es otro ticket», sin id de ticket, impide la transición a `closed`.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C5:" -->
- [x] C6 (R-CIE-002): Un criterio con «no aplica: el PO lo difirió», sin id de ticket, impide la transición a `closed`.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C6:" -->
- [x] C7 (R-CIE-002): Un criterio con «no aplica: queda como verificación de QA posterior», sin id de ticket, impide la transición a `closed`.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C7:" -->
- [x] C8 (R-CIE-003): `valmen close` sobre un ticket sin puntos lo deja en `closed` con el bloque `Puntos` vacío.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C8:" -->
- [x] C9 (R-CIE-003): `valmen delegation close` sobre un ticket sin puntos lo deja en `closed` con el bloque `Puntos` vacío.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C9:" -->
- [x] C10 (R-CIE-003): La evidencia que deja el cierre delegado de un ticket sin puntos guarda en `affected_files` los archivos de `--files`.
      <!-- test: npx vitest run tests/cierre-honesto.test.ts -t "C10:" -->
- [x] C11: Las pruebas existentes de `valmen close` en `tests/approve-close-shortcut.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/approve-close-shortcut.test.ts -->
- [x] C12: Las pruebas existentes de `valmen delegation close` por CLI en `tests/delegation.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/delegation.test.ts -->
- [x] C13: Las pruebas existentes de la delegación por MCP en `tests/delegation-mcp.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/delegation-mcp.test.ts -->
- [x] C14: Las pruebas existentes del cierre con criterios en `tests/cierre-criterios.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/cierre-criterios.test.ts -->
- [x] C15: Las pruebas existentes de transiciones en `tests/transitions.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/transitions.test.ts -->
- [x] C16: Las pruebas existentes de `qa-start` con `commit:<sha>` en `tests/qa-commit-referencia.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/qa-commit-referencia.test.ts -->
- [x] C17: Las pruebas existentes de la propuesta de manuales en `tests/manuales-pendientes.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/manuales-pendientes.test.ts -->
- [x] C18: Las pruebas existentes del plan de colisiones en `tests/autonomous-collisions.test.ts` pasan en verde.
      <!-- test: npx vitest run tests/autonomous-collisions.test.ts -->
- [x] C19: El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C20: Los tickets del registro siguen siendo válidos con el motor nuevo.
      <!-- test: node packages/cli/dist/main.js validate --all -->

## Puntos

```json
[]
```

## Implementación

- Modo: harness completo (declarado en `## Plan`).
- R-CIE-001: `packages/engine/src/transition.ts`, rama `to === "closed"`: rechaza con `EXIT_INVARIANT` si algún punto sigue en `verified`, nombrándolo y con el comando para cerrarlo.
- R-CIE-002: `packages/engine/src/criteria-marks.ts` exporta `DEFERRAL_RE` (vocabulario de D-001), `motivoNoAplica`, `deferredWithoutFollowUp` y `deferredMessage`; `transition.ts` la llama después de `unmarkedCriteria`, con `findTicket` como comprobación de existencia (D-002).
- R-CIE-003: `packages/core/src/blocks.ts` acepta `affected_files` opcional en `Evidencia`; `packages/engine/src/references.ts` (`declaredFunctionalFiles`) lo lee junto con el de los puntos; `packages/engine/src/append.ts` (`addEvidence`) recibe `affectedFiles` y calcula la referencia `worktree` con ellos (D-003); `packages/cli/src/ceremony.ts` (`cerrarConQaDelPo`) deja de crear `POINT-001`: sin punto, la evidencia lleva `affectedFiles: o.files` y se saltan el retest y el cierre del punto; un ticket que ya trae `POINT-001` (incluido un cierre a medias con el punto sintético viejo) sigue el camino anterior.
- Pruebas: nueva `tests/cierre-honesto.test.ts` (C1–C10, vistas en rojo antes del cambio: 9 fallaron y C4, el control, pasó). Editadas a propósito según el paso 6 del plan: `tests/approve-close-shortcut.test.ts` (C18–C20 espera `Puntos` vacío y una sola evidencia; comentario de la evidencia) y `tests/cierre-criterios.test.ts` (motivo del «no aplica» que no difiere). Ninguna otra prueba se tocó.
- Tamaño: 168 líneas añadidas y 42 borradas en código y pruebas existentes, más 304 de la prueba nueva (unas 514), bajo `delivery-budget: 600`.

## Pruebas

- Directorio: `/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-cierre-sin-verified-ni-diferidos` (o la raíz del repositorio tras integrar).
- Requisitos de ambiente: Node 24, `npm install` hecho y `git` en el PATH (las pruebas crean repositorios temporales). Sin red.
- Comando 1: `npx vitest run tests/cierre-honesto.test.ts tests/approve-close-shortcut.test.ts tests/delegation.test.ts tests/delegation-mcp.test.ts tests/cierre-criterios.test.ts tests/transitions.test.ts tests/qa-commit-referencia.test.ts tests/manuales-pendientes.test.ts tests/autonomous-collisions.test.ts` — resultado esperado: 9 archivos y 99 pruebas en verde (resultado de la corrida del agente: 9 de 9 archivos, 99 de 99 pruebas).
- Comando 2: `npx tsc --build tsconfig.build.json` — resultado esperado: sale con 0 y sin errores (corrida del agente: 0).
- Comando 3: `npm run build && node packages/cli/dist/main.js validate --all` — resultado esperado: «Tickets válidos: 253» o más, salida 0 (corrida del agente: 253 válidos).
- Validación manual (opcional): sobre un ticket de prueba en `qa_approved` con un punto en `verified`, `node packages/cli/dist/main.js transition --id <ID> --entity ticket --to closed` sale con 3 y el mensaje nombra el punto; con un criterio «- [x] … — no aplica: queda para la próxima release», el mismo comando sale con 3 y pide el ticket de seguimiento.

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-10-24",
    "build_reference": "commit:58011e85138dfdf4ea05949fdb850d68902b37b3",
    "environment": "local, main 58011e85, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-10-24",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar y cerrar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-10-24",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-autonoma sobre una copia del repositorio con el CLI de main: siguiente paso pide E2E, reporte con 6 secciones, jornada en fecha local con UTC ya en 24-oct, parte que anexa journey-closed una sola vez, /api/journeys con la vigente y ?todas=1; salida en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "commit:17c5fd77628907f4b542729c593375bdf032d0b6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-10-24",
    "kind": "automated-test",
    "description": "npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "worktree:sha256:ccc220522d7c2ddc006cd6beb69dcede163585d83455ed6908021cc02ed24c43",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/ceremony.ts",
      "packages/core/src/blocks.ts",
      "packages/engine/src/append.ts",
      "packages/engine/src/criteria-marks.ts",
      "packages/engine/src/references.ts",
      "packages/engine/src/transition.ts",
      "tests/approve-close-shortcut.test.ts",
      "tests/cierre-criterios.test.ts",
      "tests/cierre-honesto.test.ts"
    ]
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-10-24",
    "kind": "test",
    "description": "Corrección del falso diferido hallado al cerrar: npx vitest run tests/cierre-honesto.test.ts tests/cierre-criterios.test.ts tests/approve-close-shortcut.test.ts tests/delegation.test.ts → 61 de 61 en verde; la prueba nueva «POINT-001» se vio en rojo antes del arreglo",
    "reference": "commit:5ceda34779022071c6651ad8a90a518be9a40a6d",
    "point_id": null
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
    "date": "2026-10-24",
    "technical_summary": "La transición a closed rechaza puntos en verified y criterios diferidos sin ticket de seguimiento existente; el cierre delegado ya no crea el punto sintético.",
    "functional_summary": "Un ticket no se cierra con un punto sin cerrar ni con un criterio aplazado sin quién lo retome.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Más estricto al cerrar: tickets nuevos con puntos en verified deben cerrarlos antes."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-10-24",
    "session_reference": null,
    "model": "claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Sin números: el subagente no ve el consumo de su sesión y no se inventa una estimación; análisis, plan e implementación en una sola sesión de este ticket.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de Claude Code (opus) lanzado por el orquestador para este ticket; el subagente no expone sus números de sesión",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-10-24",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 14 tickets (BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023 ×20, BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023 ×16, FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023 ×16, FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023 ×15, FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023 ×14), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 1198957 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Revisión ejecuciones saiopencloud semana\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-10-24",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a880aec51bfaebc42",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 29 intervención(es) sobre el registro, 0 con fallo. 29 de 106 mensajes tocaron el registro. Subagente de la sesión 4ded9408-c2af-4689-b69a-d5d649c8b21b; su gasto no está en la madre. Duró 31 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. Caché leída 16362181 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 205935,
    "output_tokens": 75930,
    "total_tokens": 281865,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a880aec51bfaebc42",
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
    "date": "2026-10-23",
    "at": "2026-10-23T22:43:26.728Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-23T23:47:06.386Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-23T23:50:30.693Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo reconoce el motor un criterio diferido (R-CIE-002)?\",\"eleccion\":\"Por vocabulario fijo en el motivo del «no aplica» (próxima/siguiente release o entrega, otro ticket u otra entrega, queda para, queda pendiente, difer-/difir-, posterior, más adelante, se retoma), en criterios marcados y sin marcar; el texto del criterio antes del «no aplica» no cuenta\",\"alternativas\":[\"Todo «no aplica» exige ticket\",\"Una etiqueta nueva «diferido:» en el criterio\"],\"criterio\":\"Conservador y reversible: no rompe los «no aplica» genuinos ni los criterios cuyo enunciado habla de la siguiente release (CHORE-DEPLOY-LLAVE-CIFRADO-20261007 C9 de SaiOpenCloud), y atrapa los cuatro casos reales de la revisión\",\"fuente\":\"packages/engine/src/criteria-marks.ts:71-75; .valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:87\",\"reversion\":\"Revertir el commit: la constante y su uso en transition.ts desaparecen y el cierre vuelve a aceptar cualquier «no aplica» con motivo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-23T23:50:31.105Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿El ticket de seguimiento que cita un criterio diferido tiene que existir en el registro?\",\"eleccion\":\"Sí: el id con la forma de ID_RE y que findTicket lo encuentre en el registro, distinto del propio ticket\",\"alternativas\":[\"Basta la forma del id\"],\"criterio\":\"La revisión encontró hallazgos propuestos como ticket aparte que nunca se crearon; solo la existencia lo impide, y crear el ticket antes de cerrar es reversible\",\"fuente\":\"packages/engine/src/discovery.ts:453; packages/core/src/contract.ts:321-322; .valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:87-89\",\"reversion\":\"Quitar la comprobación con findTicket y dejar solo la forma del id\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-23T23:50:31.451Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Dónde quedan los archivos de --files cuando el cierre delegado ya no crea el punto (R-CIE-003)?\",\"eleccion\":\"En una clave opcional affected_files de la entrada de Evidencia sin punto; declaredFunctionalFiles la lee junto con la de los puntos\",\"alternativas\":[\"Una lista explícita que addEvidence y qaStart reciben y no se guarda\",\"Calcular el hash desde git diff sin lista\"],\"criterio\":\"Es el único portador durable: qaStart con commit:, la propuesta de manuales y el plan de colisiones siguen leyendo los archivos; requireExactKeys admite opcionales, así que el historial sigue válido\",\"fuente\":\"packages/core/src/validators.ts:210-223; packages/engine/src/references.ts:103-121; packages/engine/src/manuales.ts:295-303\",\"reversion\":\"Revertir el commit; un ticket cerrado con la clave nueva necesita esa versión del motor para validar, así que el revert se hace antes de cerrar tickets con ella o quita la clave de esos tickets\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-23T23:51:52.717Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-24T00:06:10.923Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:f7477e7d1fbfc3c5f060ced22e48fdd0939344c7c3744bb626ea213bcf267840\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261024-BUGFIX-ENGINE-CIERRE-SIN-VERIFIED-NI-DIFERIDOS-20261023-plan-2\",\"receiptStateHash\":\"sha256:b81068f9e9fd1fe699927807f57a73fedadc83a7e6d5e521106885d71142710e\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-24T00:06:19.734Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:f7477e7d1fbfc3c5f060ced22e48fdd0939344c7c3744bb626ea213bcf267840."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-24T00:06:19.734Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-24T00:06:28.324Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-24T00:12:31.670Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-24T00:12:32.347Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-24T00:13:08.577Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":472,\"borradas\":42,\"total\":514,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:06.463Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T01:12:58.266Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:46.254Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:46.602Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:46.969Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:47.219Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:47.440Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:47.667Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:15:12.749Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo se corrige el falso diferido que detuvo el cierre de este ticket, si qa_approved solo admite pasar a closed y no se puede anotar un punto?\",\"eleccion\":\"Corregir motivoNoAplica para ignorar lo citado entre «», con prueba en rojo primero, en un commit aparte, y cerrar con el motor corregido\",\"alternativas\":[\"Reabrir el ticket tras cerrarlo a la fuerza\",\"Reescribir los criterios del ticket para que no citen el ejemplo\"],\"criterio\":\"El defecto es del código, no de los criterios; reescribir el registro para esquivar la regla escondería el defecto\",\"fuente\":\"packages/engine/src/criteria-marks.ts:110 y packages/core/src/transitions.ts:65 (qa_approved solo va a closed)\",\"reversion\":\"git revert 5ceda34779022071c6651ad8a90a518be9a40a6d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-10-23",
    "at": "2026-10-24T01:15:13.244Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-10-23",
    "at": "2026-10-24T01:15:44.107Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-10-23",
    "at": "2026-10-24T01:15:50.722Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-10-23",
    "at": "2026-10-24T01:15:55.973Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-10-23",
    "at": "2026-10-24T01:15:56.668Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  }
]
```
