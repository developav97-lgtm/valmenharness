---
schema_version: 2
id: corrida-autonoma
title: Corrida orquestada autónoma de punta a punta, con E2E, cierre y reporte de decisiones
state: decomposed
created: 2026-10-23
updated: 2026-10-23
---

# Corrida orquestada autónoma de punta a punta, con E2E, cierre y reporte de decisiones

## Problema

En la semana del 19 al 23 de octubre de 2026 todo SaiOpenCloud se ejecutó en corridas
orquestadas, y la revisión (`docs/revision-corridas-saiopencloud-20261019-23.md`) muestra que la
corrida no termina sola. Con las palabras del PO del 2026-10-23:

- «yo le he pedido generar corridas orquestadas y veo que siempre quedan como los tickets de las
  anteriores como que no se limpian». La jornada se arma bien (`JOR-20261023` trae los 7 de
  llaves), pero la vista Corrida suma las 9 jornadas (`packages/server/web/index.html:10948`) y
  los subagentes de la última sesión tocada (`packages/server/src/agentes.ts:476`).
- «en la ultima me gusto mucho el feature de login con llaves, el corrio todo, aprobo todo, al
  final ejecuto pruebas de punta a punta y cerro todo el feature […] eso es lo que yo esperaria de
  una corrida orquestada». Eso salió porque el PO lo pidió en el prompt y el agente improvisó: la
  skill `corrida-orquestada` termina en `journey handoff` (`skills/corrida-orquestada/SKILL.md:69-71`),
  no tiene E2E, ni cierre de feature, ni reporte de decisiones, y manda «lo demás, en lote al PO»
  (`:39`).
- «la idea es que claude code pueda tomar todas las decisiones y que al final me diga que
  decisiones tomo y porque. y que haga las pruebas E2E o de punta a punta para que pueda cerrar.
  la idea es que yo no tenga que estar diciendole que lo haga si no que asi deberia funcionar por
  defecto».

Los números de la semana: unas 60 AskUserQuestion en sincronizador-mejoras antes de delegar, 29 en
sync-saiopen-v2; `analysis` aprobó 13 de 103 corridas, con `nombra_archivos_reales` en banda en 83
de los 90 REVIEW mientras `archivos_existen` daba `pass`; 47 cierres sin E2E ni prueba del PO; 14
puntos que quedaron en `verified`; 12 particiones de tickets a mitad de corrida.

## Objetivo

Que pedir «ejecuta el feature X» o «los tickets A, B, C» baste para que la corrida orquestada
analice, decida lo validable, apruebe por la política por defecto, implemente, pruebe de punta a
punta en el ambiente de pruebas, cierre los tickets y la feature, y entregue al PO un reporte con
qué quedó, cómo funciona, cómo revisarlo, cada decisión con su motivo y cada REVIEW resuelto con
su porqué. Que el PO solo intervenga en lo que es de una persona y en la ratificación final; y que
la vista de la corrida muestre solo la corrida en curso.

## Alcance

- Dentro:
  - La skill `corrida-orquestada` con el recorrido completo por defecto: delegación registrada al
    pedir, decisiones validables sin preguntar, E2E de la feature, cierre de la feature, sin
    turnos que terminen en «¿hago el commit?».
  - Un reporte final de forma fija armado por el motor desde los recibos y `agent-decision`.
  - La vista Corrida y `/api/journeys` limitadas a la jornada vigente, y los agentes a esa
    jornada.
  - La compuerta `analysis` sin el REVIEW estructural de `nombra_archivos_reales`, y
    `qa-mechanical` sin REVIEW por falla de entorno o por no tener proposiciones.
  - El cierre que no deja puntos en `verified` ni criterios diferidos sin seguimiento, y sin el
    punto sintético de «Verificación delegada».
  - La limpieza al terminar: jornada cerrada con evento, parte siempre, vista previa de
    `valmen cleanup`, nombre de jornada en hora local y heredados dichos.
  - El tope de tamaño medido al descomponer, y los ids de `AP` y `ADR` asignados por el
    orquestador.
- Fuera:
  - Ampliar la autoridad de aprobación más allá de la política por defecto del 2026-10-13: SECURITY,
    despliegue a producción, migraciones y un BLOCK que persiste siguen siendo de una persona.
  - Crear o ampliar autorizaciones de aprobación o de QA (no se automatiza, AGENTS.md).
  - Ejecutar `valmen cleanup --confirm`, `git push` o un despliegue sin la persona.
  - Los cambios del proyecto SaiOpenCloud: se aplican después con `valmen sync`.

## Restricciones

- Lo que hoy está escrito en `.valmen/journeys/events.jsonl` de cualquier proyecto se sigue
  leyendo igual: un evento nuevo se añade, no reescribe (invariante 4).
- La política por defecto (`packages/engine/src/approval-authorization.ts:363-400`) no cambia de
  alcance en esta feature.
- Las pruebas existentes no se editan para que pasen.

## Supuestos y decisiones pendientes

- ¿La frase del PO al pedir la corrida puede aprobar los planes SECURITY y el despliegue a dev de
  esa corrida, como pasó en llaves (`approve-plan --quote` y `git push` con autorización en la
  sesión)? Mientras no se decida, la opción conservadora: no los cubre; el orquestador los junta en
  **una sola** AskUserQuestion al empezar y otra al final, y no los aprueba con la frase del
  pedido.
- ¿Un despliegue a dev cuenta como «despliegue» para la elegibilidad
  (`packages/engine/src/approval-eligibility.ts:131-136`)? Hoy cualquier mención manda el ticket a
  una persona. Conservador: sigue contando hasta que el PO decida.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
- `assets/revision-corridas-saiopencloud-20261019-23.md` — la revisión que origina la feature.
