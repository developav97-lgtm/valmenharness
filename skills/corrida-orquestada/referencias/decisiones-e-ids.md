# Decisiones sin preguntar e ids de la corrida

Detalle de «Empezar», «Lanzar los subagentes» y «Aprobar» en `SKILL.md`.

## Lo que el orquestador decide sin preguntar

Lo que puede validar con la documentación del proyecto, el código o su recomendación: partir un ticket por el tope de tamaño, renovar una aprobación vencida, correr una prueba, elegir entre dos opciones equivalentes. Se registra con `valmen agent-decision`, que lleva en `--source` el `DEL-…` de la delegación de la corrida y la `ruta:línea` de la fuente, y `--rollback` con cómo se revierte. Ante la duda, la opción conservadora y reversible. Un REVIEW lo decide `valmen review-agent --record`; un plan elegible, la política. Lo decidido por el agente lo ratifica el PO al cerrar (`valmen ratify`). Si un comando falta, no lo reemplazas con git a mano: te detienes y lo dices al PO.

## Lo que es de una persona, en lote

SECURITY, despliegue, migración sobre una base compartida, `sync_impact`, `docker_impact`, riesgo alto, un BLOCK que persiste y lo fuera del alcance. Se juntan en una sola AskUserQuestion al empezar y otra al final, cada pendiente con su efecto y la opción recomendada primero. La frase del pedido de la corrida no aprueba SECURITY ni despliegue.

## Aprobar por código

Lo que la política no cubre va en lote al PO. Además de `valmen approve-plan --id <ID>` por ticket, el PO puede aprobar por código con `valmen plan-approve --code <código> --actor <nombre> --quote "<su frase>"`. Sin frase literal no hay aprobación.

## Integrar un cambio de la configuración

Si la rama cambia `.valmen/config.yaml` o `.valmen/routing.yaml`, `integrate` la rechaza. Solo una persona lo aprueba: muestra al PO el diff de `.valmen/config.yaml` o `.valmen/routing.yaml` antes de pedirle la frase (`git diff <base>...<rama> -- .valmen/config.yaml .valmen/routing.yaml`) y pídele la decisión con AskUserQuestion; su respuesta literal es la frase. Después, desde el checkout principal y en sesión atendida: `valmen journey worktree integrate --id <ID> --aprueba-config --actor <nombre> --quote "<su frase>"`. Deja el evento `config-approved` en el ticket y cita actor y frase en el commit. Credenciales y `.valmen/delegations/` se rechazan siempre; una sesión desatendida no puede usarla.

## Antes de lanzar

El modelo y el esfuerzo son los que el brief declara para la fase. Análisis y plan pueden ir a `sonnet` solo en BUGFIX, CHORE o IMPROVEMENT de riesgo bajo, sin impactos ni tocar motor, compuertas o permisos. Trae `main` a la rama del subagente y comprueba que no hay conflicto; no lo lances en paralelo al merge. Si el ticket cambia el propio harness, el subagente corre compuertas y entrega con `node packages/cli/dist/main.js` de su worktree, no con el `valmen` del PATH.

## Los ids de AP y ADR

El subagente deja sus aprendizajes y decisiones en su ticket y no escribe `aprendizajes.md` ni `decisions.md`. El orquestador, no el subagente, asigna los ids `AP-…` y `ADR-…` de la corrida.

El orquestador es el único escritor de `.valmen/memory/aprendizajes.md` y del archivo de decisiones del proyecto durante la corrida. `valmen memory save` numera `AP-<n+1>` contando el árbol donde corre: dos subagentes con la misma base obtendrían el mismo id. Por eso el subagente deja el aprendizaje o la decisión en su ticket, y tras integrar cada rama el orquestador, en el orden de integración, registra en el checkout principal `valmen memory save --title <t> --body <b> --tickets <ID>` y escribe el `ADR` siguiente. Dos tickets de la misma ola no reciben el mismo id.

## Tope de la ola y elegibilidad

El tope de simultáneos lo da `valmen journey next --wave` y dice de dónde sale: el de la política (`autonomous.limits.max-concurrent`) o el de la memoria; contra un tope declarado, `--concurrency N` se recorta con aviso. `valmen approval-eligibility` da la elegibilidad de un plan (`--id <ID> --stage plan`).
