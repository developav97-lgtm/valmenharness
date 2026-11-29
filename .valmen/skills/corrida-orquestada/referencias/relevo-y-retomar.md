# Relevo, sesión por feature y retomar un corte

Detalle de «Relevo y sesión por feature» y de «Retomar una corrida cortada» en `SKILL.md`. El estado de la corrida vive en el registro y en un archivo de estado, no en la conversación.

## El relevo

Se hace tras dos olas, o con unos 300 k de contexto, lo que llegue antes. El orquestador escribe el archivo de estado de la corrida, entre olas y nunca con un subagente a medias de integrar.

- Contenido: jornada, delegación, tickets por fase, worktrees y decisiones pendientes. Cada ticket lleva su fase y su estado; cada worktree, su ruta y su rama; cada decisión pendiente, su pregunta y a quién toca.
- Ruta: `~/.valmen/corridas/<proyecto>-<JORNADA>.md`. Es texto que escribe el orquestador, no un comando; fuera del repositorio, para no commitearlo.
- La sesión nueva lee el archivo de estado entero, comprueba con `valmen delegation status` que la delegación sigue abierta y después pide la ola con `valmen journey next --wave`.

`valmen journey relevo --journey <JORNADA> --escribir` también retira los worktrees integrados y limpios de los tickets entregados de la jornada y dice cuántos retiró y cuántos bytes liberó; lo que conservó lleva su motivo y queda en el apartado «Worktrees retirados» del tramo.

Un subagente que vuelve con el informe «relevo por presupuesto» dejó en el ticket lo hecho y lo que falta, y su commit WIP en la rama: se releva con un subagente nuevo armado con `valmen journey brief --id <ID>`, sin `SendMessage` al anterior.

## La sesión por feature

Cada feature se ejecuta en una sesión nueva, no en la sesión madre: la madre solo la abre, la nombra y recibe su parte. Así el contexto de una feature no pesa en la siguiente y cada sesión se costea por separado.

## Retomar una corrida cortada

Tras un corte (la sesión se cerró, el equipo se apagó, el contexto se llenó) se sigue en este orden y sin lanzar nada antes:

1. `valmen delegation status --delegation <DEL-…>`: dónde va la delegación y qué tickets quedan.
2. El archivo de estado de la corrida, si existe; si no, el registro manda.
3. `valmen resume --id <ID>` en cada worktree abierto: estado y siguiente paso salen del ticket que está ahí.
4. Commitear e integrar lo que haya. Un worktree con trabajo sin commitear se commitea WIP en su rama, con `git add` explícito de los archivos del ticket. `valmen journey worktree integrate --id <ID>` solo integra lo que está en un borde de fase (plan aprobado, ticket en `awaiting_user_tests`). Un worktree en `in_progress` se commitea WIP en su rama y sigue con un subagente nuevo de implementación en su worktree, sin integrarse a medias. Tras integrar en un borde de fase, `integrate` retira el worktree por defecto (`--conservar` lo deja): la siguiente fase vuelve a crearlo con `valmen journey worktree create --id <ID>`.
5. Alinear el registro: el estado del ticket en el principal refleja el de la rama integrada, y lo que el corte dejó huérfano (un worktree sin ticket, una delegación sin tickets) se dice al PO, no se borra.
6. Pedir la ola con `valmen journey next --wave`, que cuenta los tickets en curso.

Lo que el corte dejó a medias de una persona (una aprobación, una pregunta sin respuesta) sigue pendiente: se retoma en el lote del PO, no se resuelve por él.
