---
schema_version: 2
id: FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109
title: La jornada pide la suite y el E2E al cerrar el sprint y el E2E final de la feature
type: FEATURE
module: ENGINE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109

## Solicitud original

Parte del sprint: El gate reutiliza una corrida aprobada sobre el mismo árbol, la jornada pide la suite y el E2E al cerrar cada sprint y al final de la feature, y el E2E por ticket corre solo si se declara.
- R-SPR-002: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola
- R-E2N-001: El E2E DEBE correr una vez por sprint sobre lo integrado y una vez al final de la feature
Depende de: FEATURE-CORE-SUITE-PROYECTO-20261109.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola El E2E DEBE correr una vez por sprint sobre lo integrado y una vez al final de la feature
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-SPR-002: lo cubre IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109 (El brief y la skill piden solo las pruebas del ticket y no repetir sin editar)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el «Siguiente paso de la jornada» que imprime `valmen journey next --wave` (`packages/engine/src/journey-next-step.ts`) y la ola que lo acompaña (`packages/engine/src/journey-wave.ts`). Cubre la parte de motor de R-SPR-002 (pedir la suite completa al cerrar cada sprint, y no tras cada ola) y R-E2N-001 (un E2E por sprint sobre lo integrado y uno al final de la feature). Quedan fuera, porque el grafo los asigna a otros tickets: el texto de la skill `corrida-orquestada` y del brief (IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109), el registro y el reparto de la evidencia de la suite y el rojo que vuelve como punto (R-SPR-003, FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109) y el E2E por ticket declarado y su no repetición sobre el mismo commit (R-E2N-002, R-E2N-003, FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109).
- Usuario o rol afectado: la sesión orquestadora de una corrida (`corrida-orquestada`), que sigue el «Siguiente paso de la jornada» tras cada ola (`skills/corrida-orquestada/referencias/cierre.md:3`), y el PO, que paga en tiempo las suites y los E2E repetidos (`.valmen/features/pruebas-por-nivel/feature.md:31-36`).
- Comportamiento actual: el motor no pide nunca la suite completa. La pide solo la skill, «tras integrar la ola» y con `npx vitest run` (`skills/corrida-orquestada/SKILL.md:47-49`), aunque el proyecto ya declare otra suite con `full-suite-commands` (`packages/engine/src/suite-completa.ts:38-56`). El único E2E que pide el motor es «el de la feature», y lo pide en cuanto los tickets de esa feature **que están en la jornada** quedan entregados (`packages/engine/src/journey-next-step.ts:164-180`), aunque el grafo tenga sprints posteriores sin hacer. No existe un E2E por sprint, y la ola despacha los tickets de un sprint posterior sin esperar ninguna prueba del sprint anterior: solo mira dependencias, ventana y cupo (`packages/engine/src/journey-wave.ts:337-380`).
- Comportamiento esperado: cuando todos los tickets de un sprint de `tickets.yaml` están entregados e integrados en la rama base, el siguiente paso pide la suite completa del proyecto (los comandos de `full-suite-commands`, o `npx vitest run` sin la clave) y el E2E de ese sprint, cada uno para anexar a los tickets abiertos del sprint. Una ola que integra solo parte del sprint no pide nada de eso. Mientras un sprint cerrado no tenga anexadas la suite y su E2E, la ola no despacha los tickets de los sprints siguientes de la misma feature. El E2E de la feature se pide una sola vez, al cerrar el último sprint del grafo; en ese sprint sustituye al E2E del sprint. En una corrida sin feature, la ola agotada cuenta como sprint: antes del reporte se pide la suite para los tickets entregados que no la tengan.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - `packages/engine/src/journey-next-step.ts:30-31` define solo cinco tipos de paso (`e2e-visual`, `e2e`, `cerrar-feature`, `reporte`, `cerrada`): no hay paso de suite ni de E2E por sprint, y `ORDEN` (`:53-59`) no los contempla.
  - `packages/engine/src/journey-next-step.ts:72-80` agrupa los tickets de la jornada por feature con `procedenciaDeTicket` y descarta el sprint, que la procedencia sí trae (`packages/engine/src/provenance.ts:28-30`, `:71-78`).
  - `packages/engine/src/journey-next-step.ts:165` pide el E2E de la feature con `ids.every((id) => estados.has(id))`, donde `ids` son solo los tickets de la feature que están en la jornada y `estados` sale de `ola.entregados` (`:70`): no mira el resto del grafo ni si la rama está integrada.
  - `packages/engine/src/journey-next-step.ts:217-227` pide el reporte con la ola agotada sin ningún paso de suite antes; en una jornada de tickets sueltos (`:75-76`, procedencia `null`) no se pide ninguna prueba integrada.
  - `packages/engine/src/journey-wave.ts:75-76` (`MotivoDeEspera`) y `:337-380`: la ola solo deja en espera por ausencia, dependencia, plan sin aprobar, parada, ventana o cupo; no conoce el sprint.
  - `packages/engine/src/suite-completa.ts:38-56` (FEATURE-CORE-SUITE-PROYECTO-20261109, ya integrado) da los comandos y su origen, pero solo lo consume `valmen doctor` (`packages/cli/src/setup.ts:703`); nadie lo usa en la jornada.
- Hipótesis pendientes:
  - El tipo de evidencia del E2E de sprint no existe en el registro. Se propone `x-e2e-sprint`, válido hoy como tipo propio (`CUSTOM_EVIDENCE_KIND_RE`, `packages/core/src/contract.ts:253`), y dejar `x-e2e` para el E2E de la feature, que es lo que ya leen el paso actual (`journey-next-step.ts:252-269`) y el reporte (`packages/engine/src/journey-report.ts:40`, `:164`). Lo registra el plan con `valmen agent-decision`.
  - Con `x-suite` pasa lo mismo: `valmen add-evidence --kind x-suite` ya se acepta hoy por la misma expresión. El formato de su descripción y el reparto a cada ticket son de R-SPR-003, así que este ticket solo lee si existe la entrada.
  - Un sprint del grafo con tickets que no están en la jornada no se cierra dentro de ella. Para que no se pierda cobertura (`feature.md:66`), el plan hace que la suite de la ola agotada cubra también los tickets entregados de un sprint sin cerrar. Se comprueba con una prueba.
- Consumidores afectados:
  - `valmen journey next --wave` (`packages/cli/src/commands.ts:4418-4439`), el único que llama a `siguientePasoDeJornada` y a `renderSiguientePasoDeJornada`. Ni el servidor ni el MCP los usan (búsqueda en `packages/server/src` y `packages/mcp/src`: solo un texto en `packages/mcp/src/tools.ts:2822`).
  - `calcularOlaDeJornada` lo consumen solo `journey next --wave` y `siguientePasoDeJornada`. Un motivo nuevo en `MotivoDeEspera` lo muestra `renderOlaDeJornada` (`journey-wave.ts:445-451`) sin cambios, porque imprime el motivo tal cual.
  - Las pruebas que fijan la lista exacta de pasos cambian a propósito, porque el pedido agrega un paso de suite: `tests/jornada-siguiente-paso.test.ts:241-248` (C11–C12, reporte con la ola agotada) y `:256-262` (C14), y `tests/e2e-visual-por-ticket.test.ts:229-234` (C5) y `:289-304` (C11). El plan declara la adaptación, que solo toca el fixture: se anexa `x-suite` para que cada prueba siga probando lo que probaba. Línea base de hoy: `npx vitest run tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts` da 3 archivos y 70 pruebas en verde.
  - La skill `corrida-orquestada` (`skills/corrida-orquestada/SKILL.md:47-49`, `skills/corrida-orquestada/referencias/cierre.md:5-10`) seguirá diciendo «tras integrar la ola» hasta que se integre IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109. Mientras tanto, el motor la contradice a favor de la spec.
- Archivos y flujo investigados: `journey next --wave` (`packages/cli/src/commands.ts:4402-4445`) llama primero a `calcularOlaDeJornada` (`packages/engine/src/journey-wave.ts:191-415`), que clasifica cada ticket con el estado del registro principal (`:221-226`) y con la regla de dependencia cumplida = entregada e integrada (`packages/engine/src/dependencias.ts:17-22`, `:99-139`, `ramaIntegrada` en `:73-90`). Después llama a `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts:65-230`), que lee la procedencia de cada ticket (`packages/engine/src/provenance.ts:55-88`, sobre `previewTicketsYaml` y `decompositionTickets` de `@valmen/core`), la feature (`packages/engine/src/features.ts:132`) y la evidencia del ticket (`:252-269`). Se leyeron también la suite del proyecto (`packages/engine/src/suite-completa.ts`, `packages/adapter/src/config.ts:1201-1219`), el cierre de la feature (`packages/engine/src/feature-verify.ts:54`), la spec (`.valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md`, `.valmen/features/pruebas-por-nivel/spec/p3-e2e/spec.md`), el diseño D2 (`design.md`) y las pruebas actuales (`tests/jornada-siguiente-paso.test.ts`, `tests/e2e-visual-por-ticket.test.ts`, `tests/journey-wave.test.ts`, `tests/regla-dependencia.test.ts:48-70` para armar ramas de git en una prueba). `buscar_memoria` («siguiente paso de la jornada suite completa al cerrar sprint…») no trae ningún antecedente de esta causa: AP-014 trata otra consulta del siguiente paso.
- Riesgos y compatibilidad:
  - Una corrida en curso con una feature de varios sprints dejará de recibir el E2E de la feature al entregar solo una parte del grafo y recibirá, en su lugar, el E2E del sprint y la suite. Es el cambio pedido; los tickets ya `closed` no reciben ningún paso nuevo (la misma regla que `journey-next-step.ts:134` y `:167`).
  - La ola puede dejar en espera tickets que hoy despacha. Se acota a los sprints posteriores de una feature con un sprint anterior **cerrado** y sin su evidencia; un sprint todavía abierto no frena a nadie, para no cambiar el despacho de hoy más allá de lo que pide la spec.
  - Leer git (`ramaIntegrada`) para cada ticket de cada sprint suma una llamada por ticket entregado, la misma que ya hace la ola con las dependencias. Sin repositorio, la función da integrada (`dependencias.ts:73-90`), así que los registros temporales de las pruebas no cambian.
  - Un `full-suite-commands` inválido hace fallar `suiteCompletaDelProyecto` (`suite-completa.ts:44-46`). El siguiente paso lo captura y lo convierte en aviso, para que `journey next --wave` no se caiga.
  - Los registros append-only no se tocan: el paso sigue siendo de solo lectura (`journey-next-step.ts:8-9`, prueba C1/C18 en `tests/jornada-siguiente-paso.test.ts:312-328`).
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica de lectura del motor del harness: no hay datos sincronizados, esquema, imagen ni despliegue.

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

- [ ] R-SPR-002: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola (solo la parte de «La jornada pide la suite y el E2E al cerrar el sprint y el E2E final de la feature»; el resto lo cubre IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109)
- [ ] R-E2N-001: El E2E DEBE correr una vez por sprint sobre lo integrado y una vez al final de la feature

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
    "date": "2026-11-09",
    "at": "2026-11-09T05:06:45.243Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:40:03.967Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
