---
schema_version: 2
id: IMPROVEMENT-ENGINE-SPRINT-SOLAPA-SUITE-20261110
title: El sprint siguiente se analiza y planea mientras corre la suite del anterior, y la corrida no se frena por un paso manual
type: IMPROVEMENT
module: ENGINE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-10
updated: 2026-11-10
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-ENGINE-SPRINT-SOLAPA-SUITE-20261110

## Solicitud original

estoy validando que las corridas en saiopencloud estan demorando mucho pero como en los procesos de correr ejemplo django cuando toca correr todas las pruebas o toca ejectar regresiones completas y mas cuando estan haciendose en paralelo creo o es lo que siento por esto estaba pensando esta manera nosotros actualmente madamos todo el ticket y lo mandamos paralelo ejemplo con otro. y si lo que hicieramos fuera mandar paralelo en subagentes parte solamente ejemplo el analisis de 3 tickets y ya y luego el plan igual se manda asi y las implementaciones se mandan una por una porque siento que quiza el intentar correr dos regresiones o cosas pesadas en paralelo puede demorarse mas o no es asi. podriasmo analisar las alternativas, para mejorar el tiempo de esasa corridas, entre ayer y hoy hicimos corrida en saiopencloud podrias revisarla — Elección del PO tras el análisis: «Esperas y solapar suite» — Registro: «Un ticket con ambos (Recomendado)»

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la ola de la jornada (`calcularOlaDeJornada`), el texto del paso `suite` del siguiente paso de la jornada y la skill `corrida-orquestada` (catálogo `skills/` y copia `.valmen/skills/`).
- Usuario o rol afectado: el orquestador de una corrida con feature por sprints y el PO que la espera.
- Comportamiento actual: con un sprint cerrado al que le falta la suite completa o el E2E del sprint, la ola deja en espera, con motivo `sprint`, a **todo** ticket del sprint siguiente, aunque esté en `intake` y solo vaya a analizarse. El paso `suite` dice «No se despacha el sprint siguiente hasta anexarla». La skill pide preguntar al PO al empezar y al final, pero no nombra lo que el E2E va a necesitar de una persona, y un paso manual que aparece a mitad deja la corrida parada.
- Comportamiento esperado: mientras corre la suite (o el E2E) del sprint cerrado, la ola ofrece los tickets del sprint siguiente que están en `intake` o `analyzed`, para analizar y planear. El que ya está en `approved` sigue esperando la suite, porque implementar sobre un sprint sin probar es lo que R-SPR-002 evita. La skill pide, en la pregunta del inicio, lo que el E2E va a necesitar de una persona. Un paso manual que aparece a mitad se aparta al parte y la corrida sigue con lo que no depende de él.

## Diagnóstico

Sin síntoma de defecto: es un cambio de cadencia pedido tras medir una corrida (AP-005: el gate de análisis no aplica la proposición de síntoma a un requisito nuevo).

- Causa comprobada (con `ruta:línea`):
  - `packages/engine/src/journey-wave.ts:396-407`: `sprintCerradoSinSuite` se evalúa para todo ticket que no está entregado, en curso ni con plan por aprobar, sin mirar su estado. Un ticket en `intake` del sprint siguiente queda en espera `sprint` igual que uno `approved`.
  - `packages/engine/src/journey-wave.ts:272-291`: el sprint anterior bloquea si está cerrado y tiene `sinSuite` o `sinE2ESprint` (`packages/engine/src/sprint-cierre.ts:96-100`).
  - `packages/engine/src/journey-next-step.ts:231`: el paso `suite` termina con «No se despacha el sprint siguiente hasta anexarla.».
  - `.valmen/skills/corrida-orquestada/SKILL.md:49` (igual en `skills/corrida-orquestada/SKILL.md`): la suite corre una sola vez al cerrar el sprint; no dice que mientras tanto se adelante el sprint siguiente. `SKILL.md:15` pide una pregunta al empezar y otra al final, sin nombrar lo que el E2E necesita de una persona.
  - Medido en la corrida DEL-20261109-002 de SaiOpenCloud (9 tickets, 2 a la vez; transcripción `ceb6be60-844a-412c-8f6a-379f2027bfef`): la suite de Django corrió sola y bloqueó el sprint siguiente en S1 (16:03–16:33), S2 (17:08–18:03, 54 min), S3 (21:07–21:45) y S5 (08:20–08:51), hora de Colombia. El análisis del sprint siguiente arrancó apenas se anexó la suite (S3: subagentes `aa013d9c4` y `a610bcaf6` a las 18:03). Ese análisis más el plan toma de 15 a 33 min por ticket, y es tiempo que se puede solapar con la suite. Las esperas al PO a mitad de corrida: la pregunta del E2E de las 21:46 se respondió a las 22:43, y el paso manual C14 del canario dejó la corrida quieta de 01:35 a 08:05.
  - Las pruebas de cada ticket en los subagentes tardaron de 12 a 43 s, cada una con su propia base. Correr en paralelo no causó contención: la suite pesada nunca corrió dos veces a la vez, y así se mantiene.
- Hipótesis pendientes: ninguna.
- Consumidores afectados: `valmen journey next --wave` (CLI, `packages/cli/src/commands.ts`), la herramienta MCP que expone la ola y el siguiente paso, y el orquestador que sigue la skill. Las pruebas `tests/cadencia-suite-sprint.test.ts` (C7, C8) y `tests/evidencia-suite-sprint.test.ts` (C14, C15) ponen al ticket del sprint siguiente en `approved`: siguen valiendo. `tests/evidencia-suite-sprint.test.ts:313` (C17) exige la frase «No se despacha el sprint siguiente hasta anexarla», y cambia a propósito con este pedido. `tests/skill-corrida-orquestada.test.ts:57` exige `version: 1.7.0`.
- Archivos y flujo investigados: `journey-wave.ts` (clasificación de la ola), `sprint-cierre.ts` (sprints y faltantes), `journey-next-step.ts` (texto del paso), `suite-sprint.ts` (anexo de la suite), la skill y sus pruebas (`tests/skill-corrida-orquestada.test.ts`, `tests/brief-pruebas-puntuales.test.ts:96`, `tests/skills-catalogo-tope.test.ts`, que compara el catálogo con la copia solo de las skills recortadas, no de esta).
- Riesgos y compatibilidad: si la suite sale en rojo y el arreglo cambia código del sprint cerrado, un plan del sprint siguiente puede quedar desfasado. Lo cubre `plan-amend`, y la implementación sigue frenada hasta la suite en verde. El cupo de simultáneos no cambia: los tickets adelantados cuentan en él como cualquier otro. La skill está a 6269 B con `skill-budget: 6500` y unos 165 B de marca al proyectar: el texto nuevo tiene que reemplazar texto, no sumarse.
- Impactos de sync, migración, Docker o despliegue: ninguno. Cambia el texto proyectado de la skill, que llega a los proyectos con `valmen sync`.

## Plan

- Gate de plan y aprobación:
- Pasos ordenados:
  <!-- Cada paso nombra archivo, símbolo o comando, y los criterios que cubre, por ejemplo
       «(C1, C2)». Un paso que no dice dónde ni con qué se toca no se puede ejecutar ni
       revisar, y la compuerta lo lee así. -->
  1.
  2.
- Impactos declarados:
  <!-- Una línea por cada impacto que el ticket declara, con las palabras de su proposición:
       sincronización (datos ya sincronizados y clientes que todavía no se actualizaron),
       migración (orden de aplicación y reversión) o contenedores (imagen y publicación). -->
- Tamaño previsto:
  <!-- «N líneas» de producción y pruebas, más el número de criterios, por ejemplo
       «unas 360 líneas (90 de producción, 270 de pruebas), 19 criterios». Se estima contra
       `delivery-budget` de `.valmen/config.yaml`. -->
- Si excede el tope:
  <!-- Con más líneas que `delivery-budget`: «se parte en <tickets dependientes>» o
       «sigue: <motivo>». Sin exceder, «no excede el tope». Lo decide quien planifica, sin
       esperar a una persona. Se parte solo en tickets que lleven cada uno su código y sus
       pruebas; si no hay un corte así, sigue. -->
- Rollback (obligatorio):

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] C1: Con un sprint cerrado sin `x-suite`, la ola ofrece como listo al ticket del sprint siguiente que está en `intake`
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C2: Con un sprint cerrado sin `x-suite`, la ola ofrece como listo al ticket del sprint siguiente que está en `analyzed`
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C3: Con un sprint cerrado sin `x-suite`, el ticket del sprint siguiente en `approved` queda en espera con motivo `sprint`
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts tests/cadencia-suite-sprint.test.ts -->
- [ ] C4: Con un sprint cerrado con `x-suite` y sin `x-e2e-sprint`, la ola ofrece al ticket en `intake` del sprint siguiente
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C5: Con la última `x-suite` del sprint cerrado en rojo, la ola ofrece al ticket en `intake` del sprint siguiente
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C6: Con la última `x-suite` del sprint cerrado en rojo, el ticket del sprint siguiente en `approved` queda en espera con motivo `sprint`
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts tests/evidencia-suite-sprint.test.ts -->
- [ ] C7: El detalle de la espera `sprint` dice que el ticket espera la suite para implementar
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C8: El paso `suite` de un sprint cerrado dice que el sprint siguiente se analiza y planea mientras tanto
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C9: El paso `suite` de un sprint cerrado dice que el sprint siguiente no se implementa hasta anexarla
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts tests/evidencia-suite-sprint.test.ts -->
- [ ] C10: La skill `corrida-orquestada` dice que la suite del sprint corre en segundo plano mientras se analizan y planean los tickets del sprint siguiente
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C11: La skill `corrida-orquestada` pide, en la pregunta del inicio, lo que el E2E va a necesitar de una persona
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C12: La skill `corrida-orquestada` dice que un paso manual que aparece a mitad se aparta al parte y la corrida sigue con lo que no depende de él
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C13: El `SKILL.md` de `corrida-orquestada` del catálogo no pasa de 6335 bytes
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [ ] C14: La copia `.valmen/skills/corrida-orquestada` es igual al catálogo `skills/corrida-orquestada`
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Pendiente de ejecución.

## QA

```json
[]
```

## Evidencia

```json
[]
```

## Retests

```json
[]
```

## Cierre

```json
[]
```

## Consumo de IA

```json
[]
```

## Release

Sin publicar todavía.

## Eventos

```json
[
  {
    "kind": "ticket-event",
    "id": "EVENT-001",
    "date": "2026-11-10",
    "at": "2026-11-11T01:40:25.155Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-10",
    "at": "2026-11-11T01:42:57.770Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
