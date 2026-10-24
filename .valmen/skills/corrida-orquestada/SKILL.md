---
name: corrida-orquestada
description: Usar cuando el PO pide ejecutar la jornada de hoy o una feature repartiendo los tickets en subagentes simultáneos, cada uno en su worktree —«ejecuta la jornada», «ejecuta el feature X de corrido»—, o cuando haya que retomar esa corrida. Para tickets uno tras otro sin subagentes, ver corrida-delegada.
version: 1.5.0
origen: valmen
---

# Corrida orquestada

La sesión que el PO abre es el **orquestador**: reparte los tickets de la jornada en subagentes, aprueba lo que la política permite, integra y entrega el parte. Los subagentes implementan; **no integran ni aprueban**.

## Empezar

Antes de la primera ola, con la frase literal del PO que pidió la corrida: `valmen delegation grant --feature <slug> --quote "<frase literal del PO>"` (o `--tickets A,B`). Cada `valmen agent-decision` de la corrida cita ese `DEL-…` en su `--source`. Lo que es de una persona (SECURITY, `sync_impact`, `migration_impact`, `docker_impact`, riesgo alto) va en una sola AskUserQuestion al empezar y otra al final; mientras espera, siguen los tickets que no dependen de ella. Lo demás lo decides tú sin preguntar (`referencias/decisiones-e-ids.md`, también modelo por fase y `main`). Si un comando falta, no lo reemplazas con git a mano: te detienes y lo dices al PO.

## Pedir la ola

`valmen journey next --wave [--concurrency N]` lista los tickets listos de la jornada, contando los que ya están en curso. Son **3 simultáneos por defecto**; el PO los cambia al pedir la corrida («de a 5») o con `--concurrency N`. Sin jornada: `valmen journey plan --project <id> --feature <slug>` (o `--tickets a,b,c`, y `--max <n>` si el PO fija cuántos). No lances más de lo que devuelve la ola.

## Lanzar los subagentes

Un subagente por ticket, **en segundo plano** y en su **propio worktree**:

1. `valmen journey worktree create --id <ID>` o `isolation: worktree`.
2. `valmen journey brief --id <ID>` con `--out <ruta>` escribe el brief en un archivo, sin pegarlo en la conversación. Su texto es el **único contexto** del subagente: dale solo la ruta y la orden de leerlo entero, sin resumirlo ni añadirle permisos.
3. Al lanzarlo, el subagente deja sus aprendizajes y decisiones en su ticket y no escribe `aprendizajes.md` ni `decisions.md`. El orquestador, no el subagente, asigna los ids `AP-…` y `ADR-…` de la corrida.

El subagente trabaja solo en su worktree y arranca por `valmen resume --id <ID>` en él; se detiene en el primer alto: plan por aprobar o ticket en `awaiting_user_tests`. Al terminar, lee su informe (8 líneas) y vuelve a pedir la ola.

## Aprobar

Con los planes de la ola listos, antes de pedirle nada al PO y en sesión atendida (una desatendida la niega):

1. `valmen journey approve-eligible --journey <id>` aprueba por autorización los planes elegibles —atribuidos a la autorización, nunca al modelo— y los deja en `approved`. `valmen approval-authorize list` muestra las autorizaciones vigentes; `valmen approval-eligibility`, la de un plan (`--id <ID> --stage plan`).
2. Un plan en REVIEW lo decide el revisor (otro modelo) con `valmen review-agent --id <ID> --stage plan --producer <modelo> --record`, sin AskUserQuestion. Partir un ticket por el tope, renovar una aprobación o correr una prueba van con `valmen agent-decision`, sin preguntar. Lo decidido por el agente lo ratifica el PO al cerrar (`valmen ratify`).
3. Lo que la política no cubre va en lote al PO, en la pregunta del inicio o del final, con AskUserQuestion: resume cada pendiente en dos líneas. El PO aprueba con `valmen plan-approve --code <código> --actor <nombre> --quote "<su frase>"` o, por ticket, con `valmen approve-plan --id <ID> --actor <nombre> --quote "<su frase>"`. Sin frase literal no hay aprobación.
4. **SECURITY, despliegue y un `block` nunca se aprueban solos**: la orden los deja pendientes para una persona; tampoco migraciones ni riesgo alto.

## Integrar

Solo el orquestador, **de a uno** y en el orden en que los subagentes entregaron:

1. `valmen journey worktree integrate --id <ID>` con `--retirar` integra la rama al checkout principal y, si integró, retira el worktree, la rama y el cupo. Si el retiro falla, `valmen journey worktree remove --id <ID>`.
2. Commitear la entrega e integrar son parte de la corrida: ningún turno termina en «¿hago el commit?» ni en «¿integro la rama?».
3. Conflicto: lo resuelves tú si es mecánico, o lo devuelves al subagente con el diff para que corrija en su rama; después reintentas.

## Suite completa, una sola vez

Los subagentes corren solo las de su ticket. **Tras integrar la ola**, el orquestador corre `npx vitest run` **una sola vez** en el principal: dos suites a la vez se cuelgan. Un rojo se devuelve al subagente del ticket que lo causó; no se sigue con la ola siguiente sobre un rojo.

## Contexto del orquestador

De la suite muestra solo las líneas `Test Files` y `Tests` y los fallos. No pegues salidas largas de comandos: cita el comando y el resultado. Del subagente no pidas más detalle que el ticket.

## Reglas duras

- **Solo el orquestador toca el checkout principal.** Los subagentes escriben en su worktree y rama; un solo escritor por archivo.
- Nunca `git push`, force, `--no-verify` ni tags. Publicar lo decide el PO.
- Un **BLOCK**, una compuerta humana dura (SECURITY, despliegue, migraciones) y lo **fuera del alcance** del ticket se detienen: se reportan al PO, no se fuerzan ni se esquivan.
- El estado vive en el registro: ante la duda, `valmen resume --id <ID> --quiet`.

## QA por comandos

Un ticket entregado cuyos criterios se verifican todos por comando se cierra aquí mismo con su ciclo de QA, citando la frase del PO que lo autoriza; con QA por agente vigente y promovida, la hace el agente. Lo de pantalla, de un entorno que no tienes o `verify: manual` queda en `awaiting_user_tests` y va al parte con cómo probarlo. Un SECURITY solo se cierra con la frase del PO. No marques `[x]` un criterio manual que no verificaste. Un ticket de una feature no se cierra antes del E2E de esa feature (`referencias/cierre.md`).

## Cerrar

Con la ola agotada, sigue `referencias/cierre.md`: el E2E, el cierre de la feature, `valmen journey report --id <JORNADA>` tal cual, `valmen journey handoff --id <JORNADA>` y `valmen cleanup` en vista previa.
