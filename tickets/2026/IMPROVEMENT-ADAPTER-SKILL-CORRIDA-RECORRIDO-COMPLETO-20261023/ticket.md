---
schema_version: 2
id: IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023
title: Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto
type: IMPROVEMENT
module: ADAPTER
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

# IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023

## Solicitud original

Parte del sprint: La skill corrida-orquestada con el recorrido completo por defecto. Delegación registrada, decisiones sin preguntar, preguntas en lote, E2E, cierre, parte y limpieza, ids de AP y ADR, y reporte entregado sin preguntar por el commit.
- R-COR-001: La corrida DEBE registrar la delegación con la frase del pedido
- R-COR-002: La corrida NO DEBE preguntar al PO lo que el agente puede validar
- R-COR-003: La corrida DEBE detenerse solo ante lo que es de una persona, y en lote
- R-COR-004: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets
- R-COR-005: La corrida DEBE cerrar la feature
- R-COR-006: La corrida NO DEBE terminar un turno preguntando por commit o integración
- R-COR-008: La corrida DEBE entregar el reporte del motor al terminar
- R-LIM-004: El paso Cerrar de la skill DEBE correr el parte y la vista previa de limpieza
- R-DIM-002: El orquestador DEBE asignar los ids de AP y ADR de la corrida
Depende de: FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023, FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023, FEATURE-ENGINE-TOPE-TAMANO-DESCOMPOSICION-20261023, FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La corrida DEBE registrar la delegación con la frase del pedido La corrida NO DEBE preguntar al PO lo que el agente puede validar La corrida DEBE detenerse solo ante lo que es de una persona, y en lote La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets La corrida DEBE cerrar la feature La corrida NO DEBE terminar un turno preguntando por commit o integración La corrida DEBE entregar el reporte del motor al terminar El paso Cerrar de la skill DEBE correr el parte y la vista previa de limpieza El orquestador DEBE asignar los ids de AP y ADR de la corrida
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-COR-004: lo cubre FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023 (Siguiente paso de la jornada exige E2E, cierre de feature y reporte)
- R-COR-005: lo cubre FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023 (Siguiente paso de la jornada exige E2E, cierre de feature y reporte)

### Referencias de diseño

Adjuntos que cita la spec del dominio de este ticket (ningún requisito suyo cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
- ¿La frase del PO al pedir la corrida puede aprobar los planes SECURITY y el despliegue a dev de esa corrida, como pasó en llaves-de-acceso (`approve-plan --quote` y `git push` con autorización en la sesión)? Conservador mientras no se decida: no los cubre; el orquestador los junta en una sola AskUserQuestion al empezar y otra al final (R-COR-003), y `SKILL.md:40` y `:60` quedan como están.
- ¿Un despliegue a dev cuenta como «despliegue» para la elegibilidad (`packages/engine/src/approval-eligibility.ts:131-136`)? Conservador: sigue contando hasta que el PO decida; cambiarlo es otro ticket, porque toca la autoridad de aprobación.

## Descripción funcional

- Alcance: el texto de la skill `corrida-orquestada` (fuente `.valmen/skills/corrida-orquestada/SKILL.md`, catálogo `skills/corrida-orquestada/SKILL.md`), para que el recorrido completo sea el de por defecto (diseño D1-A, «A para el tono», `.valmen/features/corrida-autonoma/design.md:3-11`): registrar la delegación al pedir (R-COR-001), resolver sin preguntar lo validable (R-COR-002), juntar lo de una persona en una pregunta al empezar y otra al final (R-COR-003), seguir el paso E2E y el de cierre de feature que ya pide el motor (parte de skill de R-COR-004 y R-COR-005), no terminar un turno preguntando por commit o integración (R-COR-006), entregar el reporte del motor con la ratificación en lote (R-COR-008), correr siempre el parte y la vista previa de `valmen cleanup` (R-LIM-004) y que el orquestador sea quien asigna los ids de `AP` y `ADR` (R-DIM-002). Fuera de alcance: el motor (el paso de la jornada ya está en `packages/engine/src/journey-next-step.ts`, de FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023; el reporte en `packages/engine/src/journey-report.ts`, de FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023), el brief (`packages/engine/src/journey-brief.ts`), la política de aprobación y su elegibilidad (`packages/engine/src/approval-eligibility.ts`), `.valmen/config.yaml` y la skill `corrida-delegada`.
- Usuario o rol afectado: la sesión orquestadora que obedece la skill y, a través de ella, el PO, que hoy tiene que pedir en el prompt el E2E, el cierre de la feature y el reporte, y empujar los commits («Haz commit», «Integra la rama», `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:49-53`).
- Comportamiento actual: la skill arranca pidiendo la ola (`.valmen/skills/corrida-orquestada/SKILL.md:18-20`) sin registrar la delegación; manda «lo demás, en lote al PO» (`:39`) también para lo que la política por defecto cubre; cierra por comandos un ticket entregado sin mirar si su feature tiene E2E (`:65-67`); y termina en `journey handoff` (`:69-71`), sin reporte del motor, sin cierre de la feature, sin `valmen cleanup` y sin decir que el parte corre aunque no quede nada en espera. No dice nada de commits ni de los ids de `aprendizajes.md` y `decisions.md`.
- Comportamiento esperado: la skill manda como paso 1 `valmen delegation grant --feature <slug>` (o `--tickets`) con la frase literal del PO antes de la primera ola, y cada `agent-decision` de la corrida cita ese `DEL-…` en `--source`; un REVIEW lo decide el revisor y un plan elegible lo aprueba la política, sin AskUserQuestion, y partir un ticket, renovar una aprobación o correr una prueba van con `valmen agent-decision`; SECURITY, despliegue, migración, riesgo alto, un BLOCK que persiste y lo fuera del alcance se juntan en una AskUserQuestion al empezar y otra al final, y mientras tanto siguen los tickets que no dependen de ellos; tras cada ola sigue el «Siguiente paso de la jornada» de `journey next --wave`: el E2E de la feature en el ambiente de pruebas del proyecto, con su evidencia `x-e2e`, antes de cerrar sus tickets (sin ambiente declarado, el E2E queda para la persona y se dice por qué), y `valmen feature verify <slug>` y `valmen feature advance <slug> --to complete` con el grafo cerrado; commitear la entrega e integrar la ola son parte de la corrida y ningún turno termina en «¿hago el commit?» o «¿integro la rama?»; el paso «Cerrar» corre `valmen journey report --id <JORNADA>` y entrega su salida tal cual seguida de una sola pregunta de ratificación (`valmen ratify`), y corre siempre `valmen journey handoff` y `valmen cleanup` en vista previa, con el `--confirm` para la persona; los subagentes no escriben `aprendizajes.md` ni `decisions.md`: el orquestador asigna esos ids.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la skill es la que corta la corrida antes de tiempo, y no el motor. El motor ya pide todo lo que falta: `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts:56`) calcula el paso E2E con el comando `valmen add-evidence --kind x-e2e` (`:88-104`, `KIND_E2E` en `packages/engine/src/journey-report.ts:40`), el de cierre de feature con `feature verify` y `feature advance --to complete` (`:106-129`) y, con la ola agotada, el reporte y el parte (`:144-151`), y `journey next --wave` lo imprime (ayuda en `packages/cli/src/main.ts:277-280`). Existen también `valmen delegation grant` (`packages/engine/src/delegation.ts:91`, ayuda en `packages/cli/src/main.ts:475`), `valmen journey report` (`packages/cli/src/journey-report.ts:43`, `packages/cli/src/main.ts:289`), `valmen cleanup` sin `--confirm` como vista previa (`packages/engine/src/limpieza.ts:279`, `packages/cli/src/main.ts:247`), `valmen ratify` (`packages/cli/src/main.ts:307`) y `valmen agent-decision` (`:304`). Pero la skill no los nombra: la sección «Dependencias» lista solo `journey next --wave`, `brief`, `worktree`, `handoff` y la aprobación (`.valmen/skills/corrida-orquestada/SKILL.md:16`); «Pedir la ola» es el primer paso, sin delegación (`:18-20`); «Aprobar» manda «Lo demás, en lote al PO» sin distinguir lo que cubre la política (`:39`), una de las tres causas de las ~60 AskUserQuestion de sincronizador-mejoras (`.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:42-48`); «QA por comandos» cierra un ticket entregado «aquí mismo» (`:67`), antes de cualquier E2E de su feature (los 19 de 40 cerrados antes del E2E, `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:84-85`); y «Cerrar» termina en `journey handoff` y entregar lo detenido (`:69-71`). Los ids: `saveLearning` numera `AP-<n+1>` contando las entradas del `aprendizajes.md` del árbol donde corre (`packages/engine/src/memory.ts:404-416`), así que dos subagentes de la misma ola, cada uno en su worktree con la misma base, obtienen el mismo id; es el origen de los 13 conflictos en `aprendizajes.md` y `decisions.md` (`.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:78-79`). `memory save` no acepta un id (`packages/cli/src/commands.ts:1790-1808`) y el brief no reserva ninguno (`packages/engine/src/journey-brief.ts:126-197`). La búsqueda en la memoria (`valmen memory search "corrida-orquestada skill cierre reporte"` y «ids duplicados aprendizajes conflicto») no trae una causa ya resuelta; AP-011 (`.valmen/memory/aprendizajes.md:92`) es de otra skill.
- Hipótesis pendientes: ninguna bloquea el plan; cuatro se resuelven en el plan con `valmen agent-decision`, a ratificar. D-001 (R-DIM-002): cómo «asigna» el orquestador los ids si el brief del motor no tiene dónde y `memory save` numera solo; la opción conservadora y reversible, sin tocar el motor, es que el orquestador sea el único escritor de `aprendizajes.md` y `decisions.md` durante la corrida —el subagente deja el aprendizaje o la decisión en su ticket y el orquestador lo registra en el checkout principal tras integrar, donde el id sale en orden—; reservar ids en `journey brief` y aceptar `--id` en `memory save` es del motor y sería otro ticket. D-002 (R-COR-004): no hay una clave «ambiente E2E» en la configuración; `test-setup` (`packages/adapter/src/config.ts:677`) prepara el ambiente de `qa-mechanical`, no un E2E. La skill dirá «el ambiente de pruebas que declaran las reglas del proyecto» y, sin él, que el E2E queda para la persona. D-003: el presupuesto de la skill, 6500 B (`.valmen/config.yaml:41`, fijado por `tests/skills-catalogo-tope.test.ts:120-135`), contra 6283 B de hoy: el recorrido nuevo no cabe en `SKILL.md` y tiene que ir a `referencias/` (solo `SKILL.md` cuenta, `tests/skills-catalogo-tope.test.ts:56-57`; las referencias se citan desde el cuerpo, `:85-101`). D-004 (R-COR-001, «cada aprobación cita ese registro»): `journey approve-eligible` y `approve-by-authorization` atribuyen la aprobación a la autorización y no leen delegaciones; la skill no cambia eso (supuesto 1, conservador): la cita del `DEL-…` va en el `--source` de cada `agent-decision` y en el texto de lo que el orquestador pide al PO, y `SKILL.md:40` y `:60` quedan como están.
- Consumidores afectados: las pruebas que leen el texto de la skill: `tests/skill-corrida-orquestada.test.ts` (fija la versión `1.4.0` en `:45`, «en lote al PO» en `:86`, la regla de SECURITY en `:92`, «Nunca» en cada línea con `git push` en `:142-150`, y que la copia de `adopt`/`sync` sea idéntica al catálogo en `:168-175`), `tests/contexto-orquestador.test.ts:163-185` (frases de brief, `resume --quiet`, suite y que catálogo y fuente sean iguales), `tests/cli-mensajes-coherencia.test.ts:599-607,693-702` (toda cita `valmen …` de `skills/` y `.valmen/skills/`, referencias incluidas, debe existir en la tabla del CLI) y `tests/skills-catalogo-tope.test.ts:128-135` (presupuesto) y `:136-170` (referencias citadas y sin huérfanas). La proyección: `derivaPublicada` (`packages/adapter/src/skills.ts:599-640`) trata una copia con la misma versión y otro texto como «editada» y la pisa con aviso; con versión nueva es una actualización limpia, así que la versión sube (precedente b214de1). SaiOpenCloud la recibe al próximo `valmen sync`, fuera de este ticket. `packages/adapter/src/templates.ts:63` y `packages/engine/src/next-step.ts:98` solo nombran la skill y no cambian.
- Archivos y flujo investigados: el pedido «ejecuta el feature X» carga la skill (`.valmen/skills/corrida-orquestada/SKILL.md:3`) → «Pedir la ola» (`:18-20`) → «Lanzar los subagentes» con `journey brief --out` (`:22-31`) → «Aprobar» (`:33-40`) → «Integrar» con `journey worktree integrate --retirar`, que ya commitea el índice (`packages/engine/src/worktree-integrar.ts:235`) (`:42-47`) → «Suite completa» (`:49-51`) → «QA por comandos» (`:65-67`) → «Cerrar» (`:69-71`). Del lado del motor: `journey next --wave` → `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts:56-154`); `journey report` → `armarReporteDeJornada` (`packages/engine/src/journey-report.ts:282`); `journey handoff` cierra la jornada con `journey-closed` (`packages/engine/src/journeys.ts:38,152`); `cleanup` → `vistaDeLimpieza` (`packages/engine/src/limpieza.ts:279`). La skill hermana `corrida-delegada` ya cierra la feature con `feature verify` y `feature advance --to complete` (`skills/corrida-delegada/SKILL.md:46-50`). La elegibilidad (`packages/engine/src/approval-eligibility.ts:119-136`) excluye SECURITY y un diagnóstico que declara despliegue.
- Riesgos y compatibilidad: es texto que un agente obedece; el riesgo es que diga de más. No debe ampliar la autoridad de aprobación (supuestos 1 y 2: la frase del pedido no aprueba SECURITY ni despliegue, y `SKILL.md:40` y `:60` quedan), ni autorizar `git push` (cada línea que lo nombre lleva «Nunca», `tests/skill-corrida-orquestada.test.ts:142-150`), ni `cleanup --confirm`. Tiene que conservar las frases que fijan las pruebas existentes; la única que cambia a propósito es la versión (`tests/skill-corrida-orquestada.test.ts:45`, de `1.4.0` a `1.5.0`), y el plan lo declara. El presupuesto de 6500 B obliga a llevar el detalle a `referencias/`. Las dos copias (`skills/` y `.valmen/skills/`) deben quedar idénticas, referencias incluidas. Los proyectos que ya tienen la skill la reciben con `valmen sync` como cambio de versión; nada del registro (append-only) se toca.
- Impactos de sync, migración, Docker o despliegue: ninguno: cambia el texto de una skill del harness y sus pruebas, sin datos sincronizados, sin migraciones ni contenedores.

## Plan

- Gate de plan y aprobación: pendiente; se evalúa con `valmen gate plan --evaluator cascade` y la aprobación es del orquestador por la política por defecto (IMPROVEMENT de riesgo normal, sin impactos), atribuida a la autorización y ratificada por el PO antes de cerrar.
- Modo: harness completo (el ticket viene del grafo de la feature `corrida-autonoma`, sprint S3).
- Alcance: el texto de la skill `corrida-orquestada` en el catálogo (`skills/corrida-orquestada/`) y su copia idéntica en `.valmen/skills/corrida-orquestada/`, con dos referencias nuevas, y sus pruebas en `tests/skill-corrida-orquestada.test.ts`. Exclusiones: el motor y el CLI (`journey-next-step.ts`, `journey-report.ts`, `journey-brief.ts`, `memory.ts`, `approval-eligibility.ts`), `.valmen/config.yaml` (el presupuesto de 6500 B no cambia), la skill `corrida-delegada`, `AGENTS.md` y su plantilla, y la proyección a SaiOpenCloud (`valmen sync` en ese proyecto, después). Las decisiones D-001 a D-004 están registradas con `valmen agent-decision` en este ticket; los dos supuestos de «Supuestos y decisiones pendientes» se planifican sobre su opción conservadora: la frase del pedido no aprueba SECURITY ni despliegue, y `SKILL.md:40` y `:60` quedan con el mismo texto.
- Pasos ordenados:
  1. Prueba primero: en `tests/skill-corrida-orquestada.test.ts`, una constante `RECORRIDO` con el texto de `skills/corrida-orquestada/SKILL.md` más el de cada `skills/corrida-orquestada/referencias/*.md` (leídos con `readdirSync`, vacío si la carpeta falta), y un `describe("el recorrido completo por defecto")` con una prueba por criterio C1–C16 sobre `plano(RECORRIDO)` (C1 sobre `plano(texto)`, porque el paso 1 va en el cuerpo); cambiar a propósito la prueba existente «C1: declara nombre, versión y origen» (`tests/skill-corrida-orquestada.test.ts:45`) de `1\.4\.0` a `1\.5\.0`, que es el comportamiento que este plan cambia (C17); correr `npx vitest run tests/skill-corrida-orquestada.test.ts` y ver en rojo C1–C17 antes del paso 2. No hace falta una prueba nueva para las citas de las referencias: `tests/cli-mensajes-coherencia.test.ts` ya las recorre, porque `archivosDe` baja a cada subcarpeta (`:474-491`), `deLasSkillsDelRegistro` y `deLasSkillsDelCatalogo` leen todo `.md` de `.valmen/skills` y `skills` (`:520-525`), `EXCLUIDOS` no excluye ninguna de las dos (`:75-89`) y C2 y C3 exigen cero hallazgos (`:599-605`); así `skills/corrida-orquestada/referencias/*.md` entra en C20 sin otra prueba (C1–C17).
  2. `skills/corrida-orquestada/SKILL.md`: `version: 1.5.0`; en «Dependencias» (`:16`) sumar `delegation grant`, `journey report`, `cleanup`, `feature verify`/`advance`, `agent-decision` y `ratify`; una sección nueva «Empezar» antes de «Pedir la ola» con el paso 1 —`valmen delegation grant --feature <slug>` (o `--tickets A,B`) `--quote "<frase literal del PO>"` antes de la primera ola, y el `DEL-…` citado en el `--source` de cada `valmen agent-decision`— y la pregunta en lote del inicio (lo que el grafo ya dice que es de una persona: SECURITY, `sync_impact`, `migration_impact`, `docker_impact`, riesgo alto, en una sola AskUserQuestion; los demás tickets siguen sin esperarla) (C1, C2, C6, C7); «Aprobar» (`:33-40`): el paso 3 deja de decir «Lo demás, en lote al PO» y dice que lo que la política no cubre se junta en la pregunta en lote del inicio o del final, con la frase literal; se agrega que un REVIEW se decide con `review-agent --record` y un plan elegible con la política, sin AskUserQuestion, y que partir un ticket por el tope, renovar una aprobación o correr una prueba van con `valmen agent-decision` sin preguntar; el paso 4 (`:40`) queda igual (C3, C4, C5); «Integrar» (`:42-47`): commitear la entrega e integrar la ola son parte de la corrida, y un turno no termina en «¿hago el commit?» ni en «¿integro la rama?» (C11); «Lanzar los subagentes» (`:22-31`): la orden de lanzamiento dice además que el subagente deja sus aprendizajes y decisiones en su ticket y no escribe `aprendizajes.md` ni `decisions.md` (C16); «QA por comandos» (`:65-67`): un ticket de una feature no se cierra antes del E2E de esa feature (C8); «Cerrar» (`:69-71`): remite a `referencias/cierre.md` y nombra en el cuerpo `valmen journey report --id <JORNADA>`, `valmen journey handoff --id <JORNADA>` y `valmen cleanup` (C12, C14, C15). Las frases que fijan `tests/skill-corrida-orquestada.test.ts` y `tests/contexto-orquestador.test.ts:163-185` se conservan, y cada línea que nombre `git push` lleva «Nunca». Tamaño: `SKILL.md` pesa hoy 6283 B (`wc -c`). El cuerpo agrega unos 810 B: «Empezar» con el paso 1 (~300 B), la regla de commit e integración (~160 B), «Cerrar» reescrito citando las dos referencias (~180 B), la línea de ids en «Lanzar» (~90 B) y la cláusula del E2E en «QA por comandos» (~60 B); el paso 3 de «Aprobar» se reescribe con el mismo largo y el paso 2 gana «sin AskUserQuestion» (~20 B). Saca a `referencias/decisiones-e-ids.md` unos 850 B que ninguna prueba fija: la sección «Dependencias» (`:12-16`, 408 B, queda una línea de ~100 B que remite a la referencia), la regla de modelo de `:29` (245 B), la frase del propio harness de `:31` (~150 B) y la de traer `main` de `:27` (149 B). Estimación final: 6283 + 810 − 850 ≈ 6250 B, bajo los 6500 B; se mide con `wc -c` al implementar y, si pasa, se saca más texto no fijado por pruebas a las referencias. El cuerpo cita las dos referencias por su ruta, `referencias/cierre.md` en «Cerrar» y `referencias/decisiones-e-ids.md` en «Empezar» y «Aprobar», como exigen las pruebas de citas y huérfanas de `tests/skills-catalogo-tope.test.ts:85-101` (C18). Comandos y flags que se citan, todos en `packages/cli/src/command-table.ts`: `delegation grant` con `--feature`, `--tickets`, `--quote` (`:311`); `journey report --id` (`:352`); `journey handoff --id` (`:351`); `cleanup` y su `--confirm` (`:230`); `feature advance --to` (`:293`); `feature verify` (`:295`); `agent-decision` con `--source` (`:372-383`); `ratify` con `--id`, `--actor`, `--quote` (`:384`); `review-agent --record` (`:362-365`); `add-evidence` con `--id`, `--kind`, `--description`, `--reference` (`:472-474`); `memory save` con `--title`, `--body`, `--tickets` (`:128`) (C20).
  3. `skills/corrida-orquestada/referencias/cierre.md` (nuevo): el orden del cierre según el «Siguiente paso de la jornada» de `journey next --wave`: el E2E de la feature en el ambiente de pruebas que declaran las reglas del proyecto, con la evidencia `valmen add-evidence --id <ID> --kind x-e2e --description <ruta o pasos> --reference <commit:…>`, antes de cerrar sus tickets, y un defecto encontrado vuelve como punto al ticket que lo causó y el E2E se repite; sin ambiente declarado, el E2E queda para la persona, se dice por qué y el reporte lo nombra (C8, C9); con el grafo cerrado, `valmen feature verify <slug>` y `valmen feature advance <slug> --to complete` (C10); `valmen journey report --id <JORNADA>` entregado tal cual al PO, seguido de una sola pregunta de ratificación con la lista del reporte y, con la frase, `valmen ratify --id <ID> --actor <nombre> --quote "<su frase>"` por ticket (C12, C13); `valmen journey handoff --id <JORNADA>` siempre, aunque nada quede en espera, y `valmen cleanup` en vista previa, con su lista entregada al PO y el `--confirm` para la persona; cada corrida abre una sesión nueva del orquestador (C14, C15).
  4. `skills/corrida-orquestada/referencias/decisiones-e-ids.md` (nuevo): lo que se decide sin preguntar y cómo se registra (`valmen agent-decision` con el `DEL-…` en `--source`), lo que es de una persona y va en lote (SECURITY, despliegue, migración sobre una base compartida, un BLOCK que persiste, lo fuera del alcance), y los ids: el orquestador es el único escritor de `.valmen/memory/aprendizajes.md` y del archivo de decisiones del proyecto durante la corrida; tras integrar cada rama registra con `valmen memory save --title <t> --body <b> --tickets <ID>` lo que el subagente dejó en su ticket, en el orden de integración, y escribe el `ADR` siguiente en el checkout principal, de modo que dos tickets de la misma ola no reciben el mismo id (D-001) (C2, C4, C6, C16).
  5. Copiar con shell, sin pasar bytes por el modelo: `cp skills/corrida-orquestada/SKILL.md .valmen/skills/corrida-orquestada/SKILL.md` y `cp -R skills/corrida-orquestada/referencias .valmen/skills/corrida-orquestada/`, verificado con `cmp` de los tres archivos (C19).
  6. Verde y regresión: `npx vitest run tests/skill-corrida-orquestada.test.ts tests/contexto-orquestador.test.ts tests/skills-catalogo-tope.test.ts tests/cli-mensajes-coherencia.test.ts tests/plantillas-compactas.test.ts tests/next-step.test.ts`; `node packages/cli/dist/main.js sync --check` como verificación funcional de la proyección; `tests/plantillas-compactas.test.ts` y `tests/next-step.test.ts` son regresión de los consumidores que nombran la skill, sin criterio propio (C17–C20).
- Impactos declarados: ninguno; sin sincronización, migración, contenedores ni despliegue.
- Tamaño previsto: unas 420 líneas (unas 260 de texto de skill, contando las dos copias de `SKILL.md` y de las dos referencias; unas 160 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (600 líneas, 20 criterios).
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <hash>`): la skill vuelve a la 1.4.0, se borran las dos referencias en las dos copias y la prueba vuelve a la anterior. No escribe en el registro de datos; un proyecto que ya hizo `valmen sync` con la 1.5.0 vuelve a la anterior con el próximo `sync`.

## Criterios de aceptación

- [x] C1: (R-COR-001) el cuerpo de la skill manda como paso 1, antes de la primera ola, `valmen delegation grant --feature <slug>` con la frase literal del PO.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C2: (R-COR-001) la skill manda citar el `DEL-…` de la delegación en el `--source` de cada `valmen agent-decision` de la corrida.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C3: (R-COR-002) la skill manda decidir un REVIEW con `valmen review-agent` `--record`, sin AskUserQuestion.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C4: (R-COR-002) la skill manda registrar con `valmen agent-decision`, sin preguntar, la partición de un ticket por el tope.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C5: (R-COR-002) la skill ya no dice «Lo demás, en lote al PO».
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C6: (R-COR-003) la skill junta lo que es de una persona en una sola AskUserQuestion al empezar, más otra al final.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C7: (R-COR-003) la skill manda seguir, mientras esa pregunta espera, con los tickets que no dependen de ella.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C8: (R-COR-004) la skill manda anexar el E2E de la feature con `valmen add-evidence --id <ID> --kind x-e2e` antes de cerrar sus tickets.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C9: (R-COR-004) la skill dice que, sin ambiente de pruebas declarado, el E2E queda para la persona.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C10: (R-COR-005) la skill manda `valmen feature advance <slug> --to complete` tras `valmen feature verify <slug>`.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C11: (R-COR-006) la skill prohíbe terminar un turno con las preguntas «¿hago el commit?», «¿integro la rama?».
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C12: (R-COR-008) el paso «Cerrar» manda entregar tal cual la salida de `valmen journey report --id <JORNADA>`.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C13: (R-COR-008) tras el reporte, la skill manda una sola pregunta de ratificación con `valmen ratify`.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C14: (R-LIM-004) el paso «Cerrar» manda `valmen journey handoff --id <JORNADA>` aunque nada quede en espera.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C15: (R-LIM-004) el paso «Cerrar» manda `valmen cleanup` en vista previa, con el `--confirm` para la persona.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C16: (R-DIM-002) la skill dice que el orquestador, no el subagente, asigna los ids `AP-…`, `ADR-…` de la corrida.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C17: la skill declara la versión 1.5.0.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -->
- [x] C18: `SKILL.md` de la skill queda bajo el presupuesto de 6500 B, con sus referencias citadas desde el cuerpo.
      <!-- test: npx vitest run tests/skills-catalogo-tope.test.ts -->
- [x] C19: la copia de `.valmen/skills/corrida-orquestada/SKILL.md` es idéntica a la del catálogo.
      <!-- test: npx vitest run tests/contexto-orquestador.test.ts -->
- [x] C20: cada cita `valmen …` de la skill, referencias incluidas, existe con sus flags en la tabla del CLI.
      <!-- test: npx vitest run tests/cli-mensajes-coherencia.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho siguiendo el plan aprobado, sin salirse de él.

- Prueba primero: `tests/skill-corrida-orquestada.test.ts` ganó la constante `RECORRIDO` (SKILL.md más cada `referencias/*.md`) y el `describe("el recorrido completo por defecto")` con una prueba por criterio C1–C16; la prueba existente «C1: declara nombre, versión y origen» pasó de `1.4.0` a `1.5.0` a propósito (C17, lo declara el plan). Se vieron en rojo las 17 antes de tocar la skill.
- `skills/corrida-orquestada/SKILL.md` 1.5.0: sección «Empezar» (delegation grant con la frase literal, `DEL-…` en el `--source` de cada `agent-decision`, una AskUserQuestion al empezar y otra al final), «Aprobar» sin «Lo demás, en lote al PO» (REVIEW con `review-agent --record`, partir por el tope, renovar y probar con `agent-decision`), commit e integración sin preguntar, ids `AP-…`/`ADR-…` del orquestador, E2E antes de cerrar tickets y «Cerrar» que remite a `referencias/cierre.md`. Pesa 6324 B (tope 6500 B; la proyección con la marca queda bajo el tope, sin el aviso de `sync`).
- Nuevas: `skills/corrida-orquestada/referencias/cierre.md` (E2E con `x-e2e`, `feature verify`/`advance --to complete`, `journey report` tal cual, ratificación, `journey handoff` siempre, `cleanup` en vista previa) y `referencias/decisiones-e-ids.md` (decisiones sin preguntar, lo de una persona en lote, modelo por fase, ids de AP y ADR). Las dos reciben lo que salió del cuerpo para caber en el presupuesto.
- Copia idéntica en `.valmen/skills/corrida-orquestada/` con `cp`, verificada con `cmp` de los tres archivos.
- Fuera del plan, nada: motor, CLI, `.valmen/config.yaml`, `corrida-delegada` y `AGENTS.md` no se tocaron. Una prueba existente de `cli-mensajes-coherencia.test.ts` (C16) exige la cita `valmen approval-eligibility` en el cuerpo: se conservó en la forma desnuda sin editar la prueba.

## Pruebas

Directorio de ejecución: la raíz del worktree (o del repositorio tras integrar). Requisitos: Node 24 y `npm install` hecho; sin servicios ni datos.

- `npx vitest run tests/skill-corrida-orquestada.test.ts` — esperado: 36 pruebas en verde (C1–C17).
- `npx vitest run tests/skills-catalogo-tope.test.ts tests/contexto-orquestador.test.ts tests/cli-mensajes-coherencia.test.ts` — esperado: en verde (C18–C20).
- Regresión: `npx vitest run tests/plantillas-compactas.test.ts tests/next-step.test.ts tests/retiro-disparador.test.ts` — esperado: en verde.
- Resultado de la corrida de las siete: 7 archivos, 337 pruebas en verde.
- Compuerta `node packages/cli/dist/main.js gate qa-mechanical --id IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023 --evaluator command`: APPROVE.
- Validación manual: ninguna. `node packages/cli/dist/main.js sync --check` solo avisa de archivos proyectados ausentes en el worktree (ya ocurría sin el cambio) y no avisa de presupuesto.
- La suite completa la corre el orquestador al integrar.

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
    "reference": "worktree:sha256:6ebab607f90880d91bc05975ee215005c12070c66829bdd36e3f61c1d1b39e27",
    "point_id": null,
    "affected_files": [
      ".valmen/skills/corrida-orquestada/SKILL.md",
      ".valmen/skills/corrida-orquestada/referencias/cierre.md",
      ".valmen/skills/corrida-orquestada/referencias/decisiones-e-ids.md",
      "skills/corrida-orquestada/SKILL.md",
      "skills/corrida-orquestada/referencias/cierre.md",
      "skills/corrida-orquestada/referencias/decisiones-e-ids.md",
      "tests/skill-corrida-orquestada.test.ts"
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
    "date": "2026-10-24",
    "technical_summary": "Skill corrida-orquestada 1.5.0: delegación al empezar, decisiones validables sin preguntar, preguntas en lote, E2E, cierre de feature, reporte y limpieza (referencias/cierre.md y decisiones-e-ids.md).",
    "functional_summary": "Una corrida orquestada hace por defecto el recorrido completo y al final entrega el reporte con las decisiones.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Proyectar a SaiOpenCloud con valmen sync."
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
    "model": "claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual: subagente de implementación (claude-sonnet-5-5) lanzado por el orquestador; la sesión no expone sus tokens",
    "confidence": "low",
    "id": "CONSUMO-001"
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
    "at": "2026-10-23T22:43:27.734Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-24T00:41:08.809Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-24T00:43:05.268Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"D-001 (R-DIM-002): ¿cómo asigna el orquestador los ids de AP y ADR si el brief no reserva ids y memory save numera solo?\",\"eleccion\":\"El orquestador es el único escritor de aprendizajes.md y decisions.md durante la corrida: el subagente deja el aprendizaje o la decisión en su ticket y el orquestador lo registra en el checkout principal tras integrar, donde el id sale en orden; el motor no cambia\",\"alternativas\":[\"reservar ids en journey brief y aceptar --id en memory save (motor, otro ticket)\",\"que cada subagente use un id que le dicte el orquestador a mano\"],\"criterio\":\"Invariante 3 (un solo escritor) y la opción conservadora y reversible dentro del módulo ADAPTER; memory save numera contando el archivo del árbol donde corre, así que dos worktrees con la misma base sacan el mismo id\",\"fuente\":\"packages/engine/src/memory.ts:404-416; packages/cli/src/commands.ts:1790-1808; packages/engine/src/journey-brief.ts:126-197\",\"reversion\":\"Revertir el commit del ticket: la skill vuelve a no decir nada de los ids\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-24T00:43:05.693Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"D-002 (R-COR-004): ¿qué es el ambiente de pruebas del E2E si la configuración no tiene una clave para él?\",\"eleccion\":\"La skill nombra el ambiente de pruebas que declaran las reglas del proyecto (.valmen/rules/); sin él, el E2E queda para la persona, se dice por qué y el reporte lo nombra\",\"alternativas\":[\"usar test-setup de config.yaml como ambiente E2E\",\"agregar una clave nueva de ambiente E2E (config, otro ticket)\"],\"criterio\":\"test-setup prepara el ambiente de qa-mechanical, no un E2E; la spec ya prevé el caso sin ambiente declarado; .valmen/config.yaml no se toca\",\"fuente\":\"packages/adapter/src/config.ts:661-690; .valmen/features/corrida-autonoma/spec/s1-corrida/spec.md\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-24T00:43:06.052Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"D-003: ¿dónde cabe el recorrido nuevo si la skill pesa 6283 B y el presupuesto es 6500 B?\",\"eleccion\":\"El detalle del cierre (E2E, cierre de feature, reporte, ratificación, parte y limpieza) y el de decisiones e ids va a referencias/ citadas desde el cuerpo; SKILL.md queda bajo 6500 B y sube a la versión 1.5.0\",\"alternativas\":[\"subir skill-budget (config, no se toca)\",\"recortar frases que fijan las pruebas existentes\"],\"criterio\":\"Solo SKILL.md cuenta para el presupuesto y las referencias se proyectan con la skill; la versión nueva hace que sync la actualice sin marcarla como editada\",\"fuente\":\"tests/skills-catalogo-tope.test.ts:56-57,128-135; packages/adapter/src/skills.ts:599-640; .valmen/config.yaml:41\",\"reversion\":\"Revertir el commit del ticket: borra las referencias y la versión vuelve a 1.4.0\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-24T00:43:06.442Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"D-004 (R-COR-001): ¿cómo cita cada aprobación la delegación si approve-eligible y approve-by-authorization no leen delegaciones?\",\"eleccion\":\"La skill manda citar el DEL-… en el --source de cada agent-decision y en lo que se pide al PO; las aprobaciones por política siguen atribuidas a la autorización y la frase del pedido no aprueba SECURITY ni despliegue (SKILL.md:40 y :60 quedan)\",\"alternativas\":[\"aprobar con approve-plan --quote usando la frase del pedido\",\"cambiar el motor para que la aprobación lea la delegación (otro ticket)\"],\"criterio\":\"Supuesto conservador 1 del ticket: no ampliar la autoridad de aprobación\",\"fuente\":\"packages/engine/src/delegation.ts:91-145; packages/engine/src/approval-eligibility.ts:119-136; .valmen/skills/corrida-orquestada/SKILL.md:40,60\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-24T00:45:26.719Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-24T00:48:35.585Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261024-IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C7 y la compatibilidad hacia atrás están respaldadas. C18, C20 y la correspondencia con la investigación no lo están, porque el artefacto no muestra lo que cada una exige. Basta una proposición sin respaldo para rechazar.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-24T00:53:43.938Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan respalda las cuatro proposiciones. C8 está en `cierre.md` y en «QA por comandos». Los 20 criterios tienen paso y prueba. El plan responde al ticket y a los requisitos R-* que cita. La compatibilidad hacia atrás se protege con la conservación de las frases fijadas, la regresión y el rollback.\",\"planHash\":\"sha256:6dd3577bbef778c0ee686fc6bfab19852398a4bf1ba7dd1abe1c16fa9d00bd64\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261024-IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023-plan-2\",\"receiptStateHash\":\"sha256:f31a0fbc5e91f39b612ebc804e448817b678faa7037e71cd6a2d57724215a3de\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-24T00:53:50.578Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:6dd3577bbef778c0ee686fc6bfab19852398a4bf1ba7dd1abe1c16fa9d00bd64."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-24T00:53:50.578Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-24T00:54:03.956Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-24T00:58:22.645Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-24T00:59:22.915Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T00:59:39.859Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":153,\"borradas\":20,\"total\":173,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:09.912Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:02.072Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-009\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:55.398Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:55.696Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:56.007Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:56.218Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:56.394Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:56.589Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:56.779Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
