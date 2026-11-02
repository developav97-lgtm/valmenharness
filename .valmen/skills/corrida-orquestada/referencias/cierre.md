# Cerrar la corrida

Detalle de «Cerrar» y de «QA por comandos» en `SKILL.md`. Tras cada ola, el orquestador sigue el «Siguiente paso de la jornada» que imprime `valmen journey next --wave`, en este orden.

## 1. El E2E de la feature

El E2E de la feature se corre en el ambiente de pruebas que declaran las reglas del proyecto, antes de cerrar sus tickets. Su evidencia se anexa a cada ticket de la feature con `valmen add-evidence --id <ID> --kind x-e2e --description <ruta o pasos> --reference <commit:…>`.

- Un defecto que el E2E encuentre vuelve como punto al ticket que lo causó; se corrige en su rama, se integra y el E2E se repite.
- Sin ambiente de pruebas declarado, el E2E queda para la persona: se dice por qué y el reporte lo nombra. No se inventa un ambiente ni se corre contra producción.

## 2. Cerrar la feature

Con el grafo cerrado y los tickets verificados: `valmen feature verify <slug>` y, si pasa, `valmen feature advance <slug> --to complete`. Si `verify` devuelve pendientes, se resuelven o se entregan a la persona; no se salta el paso.

## 3. El reporte

`valmen journey report --id <JORNADA>` se entrega al PO tal cual, sin resumirlo ni reescribirlo. Después, una sola pregunta de ratificación (AskUserQuestion) con la lista de lo que decidió o aprobó el agente según el reporte. Con su frase, por ticket: `valmen ratify --id <ID> --actor <nombre> --quote "<su frase>"`. Lo que no ratifique vuelve como `changes_requested`.

## 4. El parte y la limpieza

`valmen journey handoff --id <JORNADA>` corre siempre, aunque nada quede en espera: cierra la jornada. Después `valmen delegation finish --delegation <DEL-…>` cierra la delegación de la corrida con los tickets cerrados y los que quedan. Después `valmen cleanup` en vista previa, con su lista entregada al PO; el `--confirm` lo ejecuta la persona, nunca el orquestador.

## Después

Al PO se le entrega además lo detenido y por qué: planes sin frase, BLOCK, conflictos, ramas sin integrar. Un REVIEW lo decide un revisor distinto de quien produjo el artefacto. Cada corrida nueva abre una sesión nueva del orquestador. Nunca `git push` ni tags: publicar lo decide el PO.
