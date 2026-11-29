# Cerrar la corrida

Detalle de «Cerrar» y de «QA por comandos» en `SKILL.md`. Tras cada ola, el orquestador sigue el «Siguiente paso de la jornada» que imprime `valmen journey next --wave`, en este orden.

## 1. El E2E de la feature

El E2E de la feature se corre en el ambiente de pruebas que declaran las reglas del proyecto, antes de cerrar sus tickets. Su evidencia se anexa a cada ticket de la feature con `valmen add-evidence --id <ID> --kind x-e2e --description <ruta o pasos> --reference <commit:…>`.

- Un defecto que el E2E encuentre vuelve como punto al ticket que lo causó; se corrige en su rama, se integra y el E2E se repite.
- Sin ambiente de pruebas declarado, el E2E queda para la persona: se dice por qué y el reporte lo nombra. No se inventa un ambiente ni se corre contra producción.
- El ticket que declara `verify: e2e-ambiente` en un criterio corre su E2E propio cuando el «Siguiente paso de la jornada» lo nombra (`e2e-ticket`); se anexa con `--kind x-e2e --reference <commit:…>` y no se repite sobre un commit con el mismo código (sin contar `tickets/` ni `.valmen/`).

## 2. El E2E visual de cada ticket de pantalla

Solo si el proyecto declara `e2e-visual-paths` en su `config.yaml`. Por cada ticket que el «Siguiente paso de la jornada» nombra con el E2E visual, se toma una captura por pantalla del ticket en tema claro, otra en tema oscuro y otra a 390 px de ancho, guardadas con rutas propias del ticket. Se anexan con `valmen add-evidence --id <ID> --kind x-e2e-visual --description "claro: <ruta>; oscuro: <ruta>; 390 px: <ruta>" --reference <commit:…>`, sin copiar la descripción de otro ticket: cada uno cita sus propias capturas.

- La navegación la hace un subagente Sonnet en el ambiente de pruebas; sin ambiente, queda para la persona y el reporte lo nombra.
- Un defecto visual vuelve como punto al ticket que lo causó; se corrige en su rama, se integra y las capturas se repiten.
- Mientras el paso siga en el «Siguiente paso de la jornada», no se pide la ratificación.

## 3. Cerrar la feature

Con el grafo cerrado y los tickets verificados: `valmen feature verify <slug>` y, si pasa, `valmen feature advance <slug> --to complete`. Si `verify` devuelve pendientes, se resuelven o se entregan a la persona; no se salta el paso.

## 4. El reporte

`valmen journey report --id <JORNADA>` se entrega al PO tal cual, sin resumirlo ni reescribirlo. Después, y solo con la evidencia `x-e2e-visual` de cada ticket de pantalla anexada, una sola pregunta de ratificación (AskUserQuestion) con la lista de lo que decidió o aprobó el agente según el reporte. Con su frase, por ticket: `valmen ratify --id <ID> --actor <nombre> --quote "<su frase>"`. Lo que no ratifique vuelve como `changes_requested`.

## 5. El parte y la limpieza

`valmen journey handoff --id <JORNADA>` corre siempre, aunque nada quede en espera: cierra la jornada y retira los worktrees integrados y limpios de los tickets entregados, y dice cuántos retiró y cuántos bytes liberó y qué conservó con su motivo. Después `valmen delegation finish --delegation <DEL-…>` cierra la delegación de la corrida con los tickets cerrados y los que quedan. Después `valmen cleanup` en vista previa (queda para lo que se conservó y los respaldos de sync), con su lista entregada al PO; el `--confirm` lo ejecuta la persona, nunca el orquestador.

## Después

Un rojo de la suite completa se devuelve al subagente del ticket que lo causó; no se sigue con la ola siguiente sobre un rojo. Al PO se le entrega además lo detenido y por qué: planes sin frase, BLOCK, conflictos, ramas sin integrar. Un REVIEW lo decide un revisor distinto de quien produjo el artefacto. Cada corrida nueva abre una sesión nueva del orquestador. Nunca `git push` ni tags: publicar lo decide el PO.

## QA por comandos

Con QA por agente vigente y promovida, el ciclo de QA de un ticket verificable por comandos lo hace el agente. Un ticket de una feature no se cierra antes del E2E de esa feature (§1). No marques `[x]` un criterio manual que no verificaste.
