---
name: corrida-orquestada
description: Usar cuando el PO pide ejecutar la jornada de hoy o una feature repartiendo los tickets en subagentes simultáneos, cada uno en su worktree —«ejecuta la jornada», «ejecuta el feature X de corrido»—, o cuando haya que retomar esa corrida. Para tickets uno tras otro sin subagentes, ver corrida-delegada.
version: 1.8.0
origen: valmen
---

# Corrida orquestada

La sesión que el PO abre es el **orquestador**: reparte los tickets de la jornada en subagentes, aprueba lo que la política permite, integra y entrega el parte. Los subagentes implementan; **no integran ni aprueban**.

## Empezar

Antes de la primera ola, con la frase literal del PO que pidió la corrida: `valmen delegation grant --feature <slug> --quote "<frase literal del PO>"` (o `--tickets A,B`). Lo que es de una persona (SECURITY, `sync_impact`, `migration_impact`, `docker_impact`, riesgo alto) va en una sola AskUserQuestion al empezar, con lo que el E2E necesitará de una persona, y otra al final; mientras espera, siguen los tickets que no dependen de ella. Un paso manual que aparece a mitad se aparta al parte y la corrida sigue con lo que no depende de él. Los ids `AP-…` y `ADR-…` los asigna el orquestador (`referencias/decisiones-e-ids.md`).

## Pedir la ola

`valmen journey next --wave [--concurrency N]` lista los tickets listos de la jornada. El tope de simultáneos lo da `journey next --wave` y dice de dónde sale —el de la política (`autonomous.limits.max-concurrent`) o el de la memoria—; `--concurrency N` manda, salvo contra un tope declarado, que lo recorta con aviso. Sin jornada: `valmen journey plan --project <id> --feature <slug>` (o `--tickets a,b,c`, y `--max <n>` si el PO fija cuántos). No lances más de lo que devuelve.

## Lanzar los subagentes

Un subagente por ticket, **en segundo plano** y en su **propio worktree**:

1. `valmen journey worktree create --id <ID>` o `isolation: worktree`.
2. `valmen journey brief --id <ID>` con `--out <ruta>` escribe el brief en un archivo. Su texto es el **único contexto** del subagente: dale solo la ruta y la orden de leerlo entero.
3. Con el plan aprobado, la implementación va en un subagente nuevo, con `valmen journey brief --id <ID>` de implementación y el alias que declara. Nunca retomes con `SendMessage` al subagente del análisis para implementar (`referencias/subagentes-por-fase.md`).

El subagente trabaja solo en su worktree y arranca por `valmen resume --id <ID>` en él; se detiene en el primer alto: plan por aprobar o ticket en `awaiting_user_tests`. Al terminar, lee su informe (8 líneas), registra su transcripción (`referencias/subagentes-por-fase.md`) y vuelve a pedir la ola.

## Aprobar

Con los planes de la ola listos, antes de pedirle nada al PO:

1. `valmen journey approve-eligible --journey <id>` aprueba por autorización los planes elegibles —atribuidos a la autorización, nunca al modelo— y los deja en `approved`. `valmen approval-authorize list` muestra las autorizaciones vigentes; `valmen approval-eligibility`, la de un plan (`--id <ID> --stage plan`).
2. Un plan en REVIEW lo decide el revisor con `valmen review-agent --id <ID> --stage plan --producer <modelo> --record`, sin AskUserQuestion. Partir un ticket por el tope va con `valmen agent-decision`, sin preguntar.
3. Lo que la política no cubre va en lote al PO, en la pregunta del inicio o del final, con AskUserQuestion: resume cada pendiente. El PO aprueba, por ticket, con `valmen approve-plan --id <ID> --actor <nombre> --quote "<su frase>"` (por código, `referencias/decisiones-e-ids.md`). Sin frase literal no hay aprobación.
4. **SECURITY, despliegue y un `block` nunca se aprueban solos**: quedan pendientes para una persona.

## Integrar

Solo el orquestador, **de a uno** y en el orden en que los subagentes entregaron:

1. `valmen journey worktree integrate --id <ID>` con `--retirar` integra la rama al checkout principal y, si integró, retira el worktree, la rama y el cupo. Si el retiro falla, `valmen journey worktree remove --id <ID>`.
2. Commitear la entrega e integrar son parte de la corrida: ningún turno termina en «¿hago el commit?» ni en «¿integro la rama?».
3. Conflicto: lo resuelves tú si es mecánico, o lo devuelves al subagente con el diff para que corrija en su rama; después reintentas.

## Suite completa, una sola vez

Los subagentes corren solo las de su ticket. **Al cerrar el sprint**, si el «Siguiente paso de la jornada» la pide, el orquestador corre `full-suite-commands` (por defecto `npx vitest run`) **una sola vez** en el principal, en segundo plano mientras los tickets del sprint siguiente se analizan y planean: dos suites a la vez se cuelgan.

## Contexto del orquestador

De la suite muestra solo las líneas `Test Files` y `Tests` y los fallos. No pegues salidas largas de comandos.

## Relevo y sesión por feature

Tras dos olas, o con unos 300 k de contexto, el orquestador escribe el archivo de estado y una sesión nueva arranca por él y por `valmen journey next --wave`. Cada feature se ejecuta en una sesión nueva, no en la sesión madre (`referencias/relevo-y-retomar.md`).

## Retomar una corrida cortada

En este orden: `valmen delegation status`, el archivo de estado, `valmen resume --id <ID>` en cada worktree abierto, commitear e integrar lo que haya, alinear el registro y pedir la ola (`referencias/relevo-y-retomar.md`).

## Reglas duras

- **Solo el orquestador toca el checkout principal.** Los subagentes escriben en su worktree y rama; un solo escritor por archivo.
- Nunca `git push`, force, `--no-verify` ni tags.
- Un **BLOCK**, una compuerta humana dura (SECURITY, despliegue, migraciones) y lo **fuera del alcance** del ticket se detienen: se reportan al PO, no se fuerzan ni se esquivan.
- El estado vive en el registro: ante la duda, `valmen resume --id <ID> --quiet`.

## QA por comandos

Un ticket entregado cuyos criterios se verifican todos por comando se cierra aquí mismo con su ciclo de QA, citando la frase del PO que lo autoriza; lo de pantalla, de un entorno que no tienes o `verify: manual` queda en `awaiting_user_tests` y va al parte con cómo probarlo. Un SECURITY solo se cierra con la frase del PO.

## Cerrar

Con la ola agotada, sigue `referencias/cierre.md`: el E2E (la verificación en el navegador la hace un subagente Sonnet con un brief de verificación), el cierre de la feature, `valmen journey report --id <JORNADA>` tal cual, `valmen journey handoff --id <JORNADA>` y `valmen cleanup` en vista previa.
