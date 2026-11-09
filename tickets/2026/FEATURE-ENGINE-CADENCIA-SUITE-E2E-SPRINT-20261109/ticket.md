---
schema_version: 2
id: FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109
title: La jornada pide la suite y el E2E al cerrar el sprint y el E2E final de la feature
type: FEATURE
module: ENGINE
workflow_status: closed
qa_status: approved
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

- Gate de plan y aprobación: gate `plan` con evaluador `cascade`, porque el plan toca código y su veredicto cierra la transición `planned → approved`. La aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Las decisiones del agente están registradas con `valmen agent-decision`: D-001 (`x-e2e-sprint` para el E2E del sprint y `x-e2e` para el de la feature), D-002 (con el grafo completo se pide solo el E2E de la feature), D-003 (un solo paso `suite` por feature), D-004 (qué cubre la suite de la ola agotada) y D-005 (la ola espera solo detrás de un sprint cerrado sin pruebas).
- Alcance y exclusiones: se crea `packages/engine/src/sprint-cierre.ts` con su `export *` en `packages/engine/src/index.ts`. Se tocan `packages/engine/src/journey-next-step.ts` y `packages/engine/src/journey-wave.ts`. Se crea un archivo de pruebas, `tests/cadencia-suite-sprint.test.ts`, y se adaptan los fixtures de cuatro pruebas existentes (paso 6). No se tocan la skill `corrida-orquestada` ni `journey-brief.ts` (IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109), `add-evidence` ni el reparto de `x-suite` (FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109), el E2E por ticket (FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109), `journey-report.ts` ni `suite-completa.ts`.
- Pasos ordenados:
  1. Pruebas primero, en rojo. Se crea `tests/cadencia-suite-sprint.test.ts` sobre `crearEntornoOla`, `ticketEn`, `enJornada` y `crearJornada` de `tests/helpers/ola.ts`, con una feature `kardex` de dos sprints (S1: A, B; S2: C, que depende de B) escrita en `tickets.yaml` como en `tests/jornada-siguiente-paso.test.ts:70-109`. Un `describe` por requisito: «R-SPR-002: la suite al cerrar el sprint» (C1 a C8, C13 y C14), «R-E2N-001: el E2E por sprint y el final de la feature» (C9 a C12) y «config inválida» (C15, C16). Para C3, el repositorio git y la rama `valmen/ticket-<slug>` con un commit fuera de `main` se arman como en `tests/regla-dependencia.test.ts:48-70`. Se corre `npx vitest run tests/cadencia-suite-sprint.test.ts` y se observa el rojo: no existen los pasos `suite` ni `e2e-sprint` ni el motivo `sprint`. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12, C13, C14, C15, C16)
  2. Se crea `packages/engine/src/sprint-cierre.ts` con:
     - `export const KIND_SUITE = "x-suite"` y `export const KIND_E2E_SPRINT = "x-e2e-sprint"`.
     - `export interface SprintDeFeature { slug; id; indice; tickets; cerrado; abiertos; sinSuite; sinE2ESprint }`.
     - `export interface LecturaDeSprints { estado(id): string | null; ramaBase(): string; tipos(id): readonly string[] }`.
     - `export function sprintsDeFeature(root, slug, lectura): SprintDeFeature[]`. Lee `tickets.yaml` con `previewTicketsYaml` y `decompositionTickets` de `@valmen/core`, igual que `packages/engine/src/provenance.ts:55-88`, en el orden de `decomposition.sprints`. Un sprint está `cerrado` si cada ticket da `cumplida` con `evaluarDependenciaDelRegistro` (`packages/engine/src/dependencias.ts:126-139`, es decir, entregado en el registro principal e integrado en la rama base). Si falta un ticket en el registro, el sprint no está cerrado. `abiertos` son los tickets que no están `closed`. `sinSuite` y `sinE2ESprint` son los abiertos sin evidencia `x-suite` o `x-e2e-sprint`.
     - `export function grafoCerrado(sprints): boolean`.
     Se agrega `export * from "./sprint-cierre.js";` en `packages/engine/src/index.ts`, junto a `./journey-next-step.js` (`:55`). (C2, C3, C6)
  3. En `packages/engine/src/journey-next-step.ts`:
     - `TipoDePasoDeJornada` (`:30-31`) suma `"suite"` y `"e2e-sprint"`. `ORDEN` (`:53-59`) queda `e2e-visual, suite, e2e-sprint, e2e, cerrar-feature, reporte, cerrada`. `PasoDeJornada` suma `readonly sprints: readonly string[]` (vacío si no aplica).
     - Una sola `LecturaDeSprints` por llamada, con caché: el estado sale de `allDocuments(project.paths)` (`packages/engine/src/mutate.ts`), la rama base de `ramaBaseDelProyecto`, leída solo si hace falta, y los tipos de evidencia del `## Evidencia` de cada ticket.
     - Dentro del bucle por feature (`:117-205`), después del E2E visual, se calcula `sprintsDeFeature`:
       - Paso `suite`: uno por feature, si algún sprint cerrado tiene `sinSuite`. Nombra los sprints y los tickets, los comandos de `suiteCompletaDelProyecto(project.root)` (`packages/engine/src/suite-completa.ts:38`) entre comillas invertidas y unidos por « · », el aviso de correrla una sola vez en el checkout principal, `valmen add-evidence --id <ID> --kind x-suite --description "<comandos>: <resultado>" --reference <commit:…>` y que no se despacha el sprint siguiente hasta anexarla. Un comando en `noAutorizados` deja un aviso. Si `suiteCompletaDelProyecto` lanza, se captura y queda un aviso con su mensaje: no se emite el paso y el comando no se cae.
       - Paso `e2e-sprint`: uno por cada sprint cerrado con `sinE2ESprint`, solo si `grafoCerrado` da falso (D-002). El texto pide una sola navegación sobre lo integrado por los flujos de sus tickets y `--kind x-e2e-sprint`.
     - El paso `e2e` de la feature (`:164-180`) cambia de condición: ya no es `ids.every((id) => estados.has(id))`, sino `grafoCerrado(sprints)`. Nombra los tickets abiertos del grafo sin `x-e2e`. El texto no cambia.
     - En la rama de jornada abierta (`:217-227`), con `olaAgotada(ola)`, se agrega un paso `suite` con `feature: null` para los tickets de `ola.entregados` que no están `closed`, no tienen `x-suite`, no los nombró ya un paso `suite` de sprint y no son de una feature omitida por `feature.md` inválido (D-004). El paso `reporte` queda solo si no hay ningún otro paso.
     (C1, C2, C3, C4, C5, C6, C9, C10, C11, C12, C13, C14, C15, C16)
  4. En `packages/engine/src/journey-wave.ts`:
     - `MotivoDeEspera` (`:75-76`) suma `"sprint"`.
     - En `calcularOlaDeJornada`, después del control de dependencias (`:337-368`) y antes de la ventana (`:370`), cada ticket con procedencia (`procedenciaDeTicket`) busca, con `sprintsDeFeature` en caché por slug, un sprint anterior de su feature (de índice menor) que esté cerrado y tenga `sinSuite` o `sinE2ESprint`. Si lo hay, queda en espera con motivo `sprint` y el detalle «Espera la suite completa y el E2E del sprint <S> de <slug>: faltan en <ids>.».
     - La `LecturaDeSprints` reutiliza `estados` (`:221-226`) y `ramaBase` (`:255`).
     (C7, C8)
  5. Verde: `npx vitest run tests/cadencia-suite-sprint.test.ts`. (C1–C16)
  6. Regresión, con la adaptación de fixtures que el pedido exige: el paso `suite` es comportamiento nuevo pedido por R-SPR-002, y estas pruebas fijan la lista exacta de pasos de un sprint cerrado o de una ola agotada. A cada una se le anexa `x-suite` en el fixture, para que siga probando lo mismo, sin cambiar ninguna aserción:
     - `tests/jornada-siguiente-paso.test.ts:241-248` (C11–C12: `conEvidencia(SUELTO, "x-suite")`).
     - `tests/jornada-siguiente-paso.test.ts:256-262` (C14: `conEvidencia(A, "x-suite")` y `conEvidencia(B, "x-suite")`).
     - `tests/e2e-visual-por-ticket.test.ts:229-234` (C5: `conEvidencias` con `x-suite` en A y B).
     - `tests/e2e-visual-por-ticket.test.ts:289-304` (C11: se suma `{ kind: "x-suite", … }` a las listas de `conEvidencias`).
     Después se corre `npx vitest run tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/regla-dependencia.test.ts tests/suite-proyecto.test.ts`. Si falla cualquier otra prueba existente, o una de estas por un motivo que no sea el paso `suite`, se detiene la implementación y se reporta en el ticket. (C17)
  7. `npx tsc --build tsconfig.build.json`. (C18)
  8. Entrega: el contrato va en `## Pruebas`, se marcan los criterios, se registra el consumo de IA, se corre `valmen secrets` y se hace el commit WIP en la rama del worktree con `git add` explícito de los cuatro archivos de código, las tres pruebas, el ticket y sus recibos, sin `tickets/index.md`.
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados, orden de migración ni imagen que publicar. El cambio es una consulta de solo lectura del motor, y los registros ya escritos se leen igual.
- Tamaño previsto: unas 680 líneas (280 de producción y 400 de pruebas, de ellas unas 20 de adaptación de fixtures), 18 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): se revierte el commit del ticket. No hay datos que deshacer: las evidencias `x-suite` y `x-e2e-sprint` que se hayan anexado siguen siendo entradas válidas de tipo propio y el motor anterior las ignora. Si ya se integraron FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109 o IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109, que dependen de este, se revierten primero.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: Con solo parte de los tickets de un sprint entregados, el siguiente paso de la jornada no trae paso `suite` (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C2: Con todos los tickets de un sprint entregados e integrados, el siguiente paso trae un paso `suite` que nombra sus tickets abiertos (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C3: Un ticket entregado cuya rama `valmen/ticket-<slug>` no está integrada en la rama base deja su sprint sin paso `suite` (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C4: Con `full-suite-commands` declarada, el paso `suite` nombra esos comandos (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C5: Sin `full-suite-commands`, el paso `suite` nombra `npx vitest run` (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C6: Un ticket del sprint con evidencia `x-suite` no aparece en el paso `suite` (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C7: Con un sprint cerrado sin `x-suite` anexada, la ola deja en espera con motivo `sprint` al ticket listo del sprint siguiente de la feature (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C8: Con `x-suite` y `x-e2e-sprint` anexadas en los tickets abiertos del sprint cerrado, la ola ofrece como listo al ticket del sprint siguiente (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C9: Al cerrarse un sprint que no es el último del grafo, el siguiente paso trae un paso `e2e-sprint` con `--kind x-e2e-sprint` para sus tickets abiertos (R-E2N-001)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C10: Con los tickets de la feature que están en la jornada entregados y un sprint posterior del grafo sin entregar, el siguiente paso no trae paso `e2e` de la feature (R-E2N-001)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C11: Con todo el grafo entregado e integrado, el siguiente paso trae el paso `e2e` de la feature con `--kind x-e2e` (R-E2N-001)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C12: Con todo el grafo entregado e integrado, el siguiente paso no trae ningún paso `e2e-sprint` (R-E2N-001)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C13: En una jornada de tickets sueltos con la ola agotada, el siguiente paso trae un paso `suite` con los entregados sin `x-suite` en lugar del paso `reporte` (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C14: Con la suite de la ola agotada anexada en cada ticket entregado, el siguiente paso trae el paso `reporte` (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C15: Un `full-suite-commands` inválido deja en el siguiente paso un aviso que nombra la clave (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C16: Con un `full-suite-commands` inválido, `valmen journey next --wave` sale con código 0 (R-SPR-002)
      <!-- test: npx vitest run tests/cadencia-suite-sprint.test.ts -->
- [x] C17: Las pruebas existentes de la jornada, la ola, la regla de dependencia y la suite del proyecto pasan con solo las cuatro adaptaciones de fixture declaradas en el paso 6
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/regla-dependencia.test.ts tests/suite-proyecto.test.ts -->
- [x] C18: El monorepo compila con los pasos y el motivo nuevos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "El paso suite de varios sprints dice «Cerrón los sprints»",
    "status": "closed",
    "severity": "low",
    "actual": "Con dos o más sprints el texto del paso suite empieza por «Cerrón los sprints S1, S2»",
    "expected": "Con dos o más sprints dice «Cerraron los sprints S1, S2»; con uno, «Cerró el sprint S1»",
    "evidence": [
      "EVIDENCE-001",
      "EVIDENCE-005"
    ],
    "affected_files": [
      "packages/engine/src/journey-next-step.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-001"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Hecho según el plan: `packages/engine/src/sprint-cierre.ts` (nuevo, exportado en `index.ts`), pasos `suite` y `e2e-sprint` y condición del `e2e` de la feature en `journey-next-step.ts`, motivo de espera `sprint` en `journey-wave.ts`. Las pruebas nuevas están en `tests/cadencia-suite-sprint.test.ts` (vistas en rojo antes: 10 de 16 fallaban). Se adaptaron solo los cuatro fixtures del paso 6 (anexar `x-suite`), sin tocar aserciones. Decisión de lectura: la suite de la ola agotada (D-004) se emite también para entregados de una feature con un sprint sin cerrar; C3 afirma por eso que no hay paso `suite` de la feature `kardex`.

## Pruebas

Directorio: raíz del repositorio (worktree del ticket). Ambiente: Node 24, sin servicios; C3 crea un repositorio git temporal.

- `npx vitest run tests/cadencia-suite-sprint.test.ts` — esperado: 16 pruebas en verde (C1 a C16).
- `npx vitest run tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/regla-dependencia.test.ts tests/suite-proyecto.test.ts` — esperado: todo en verde (C17).
- `npx tsc --build tsconfig.build.json` — esperado: sin salida y código 0 (C18).

Resultado local: 135 pruebas en verde en los siete archivos; tsc sin errores. Validación manual: ninguna.

- Resultado del PO: Ratificar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-09",
    "build_reference": "commit:1611c2c186bae076daf2d8d457ded67909599a8f",
    "environment": "checkout principal de ValmenHarness (main) y copia del repositorio para el E2E",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-09",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar todo (Recomendado)",
    "not_covered": []
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-09",
    "kind": "test",
    "description": "npx vitest run tests/cadencia-suite-sprint.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts: 88/88; la prueba POINT-001 en rojo sin el arreglo (AssertionError)",
    "reference": "commit:cd5f1109e5103995112ee8b0d1641481e6c1841d",
    "point_id": "POINT-001"
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-09",
    "kind": "x-e2e-sprint",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S2-20261109.md: E2E del sprint S2 en una copia de main con el CLI compilado (un segundo ticket reutiliza el qa-mechanical aprobado con reusedFrom y --force-reason vuelve a correr, la ola pide suite y E2E de sprint y deja S3 en espera por sprint, resume pide el E2E declarado y deja de pedirlo con x-e2e)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-09",
    "kind": "x-e2e",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-09",
    "kind": "automated-test",
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S2 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia",
    "reference": "worktree:sha256:c97e1e1afaf85d738a311b05c92cebd2bba549a32feca12f148455c016edc62c",
    "point_id": "POINT-001"
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-09",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Ratificar todo (Recomendado)"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-09",
    "technical_summary": "packages/engine/src/sprint-cierre.ts y los pasos suite, e2e-sprint y e2e en journey-next-step.ts; la ola espera con motivo sprint hasta anexar x-suite y x-e2e-sprint del sprint cerrado (POINT-001: texto en plural corregido)",
    "functional_summary": "La jornada pide la suite y el E2E al cerrar cada sprint y el E2E final al cerrar la feature",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Cambia la cadencia de las corridas orquestadas: el sprint siguiente espera a la suite y al E2E del anterior"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-sonnet-implementacion",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a3ed222332fdbdcad",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a3ed222332fdbdcad, leído de su transcripción. claude-opus-5-5: entrada 126, escritura de caché 156815, lectura de caché 8411650, salida 44379. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 156941,
    "output_tokens": 44379,
    "total_tokens": 8612970,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a3ed222332fdbdcad",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac66841d3e0f11f54",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac66841d3e0f11f54, leído de su transcripción. claude-sonnet-5-5: entrada 46, escritura de caché 132890, lectura de caché 2344309, salida 23624. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 132936,
    "output_tokens": 23624,
    "total_tokens": 2500869,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac66841d3e0f11f54",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 4 tickets (FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 ×66, FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109 ×65, FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109 ×50, BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 ×3), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 97721824 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada de pruebas-por-nivel\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377",
    "confidence": "high",
    "id": "CONSUMO-004"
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:42:16.140Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Con qué tipo de evidencia se anexa el E2E de un sprint?\",\"eleccion\":\"x-e2e-sprint para el E2E del sprint; x-e2e queda para el E2E final de la feature\",\"alternativas\":[\"x-e2e para los dos, distinguidos por la descripción\",\"x-e2e para el sprint y x-e2e-feature para la feature\"],\"criterio\":\"Conserva lo que hoy significa x-e2e para el paso de la feature y para el reporte, sin reinterpretar evidencias ya escritas; el tipo propio ya lo acepta CUSTOM_EVIDENCE_KIND_RE\",\"fuente\":\"packages/engine/src/journey-next-step.ts:252-269; packages/engine/src/journey-report.ts:40; packages/core/src/contract.ts:253\",\"reversion\":\"Revertir el commit del ticket: ninguna evidencia escrita cambia de significado\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:42:16.934Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿El último sprint de la feature pide su E2E de sprint además del E2E de la feature?\",\"eleccion\":\"No: con todo el grafo entregado e integrado se pide solo el E2E de la feature (x-e2e), que recorre el pedido completo\",\"alternativas\":[\"Pedir los dos sobre el mismo commit\"],\"criterio\":\"El objetivo de la feature es que cada nivel pruebe una sola vez; el E2E del pedido completo cubre los flujos del último sprint\",\"fuente\":\".valmen/features/pruebas-por-nivel/feature.md:38-44; .valmen/features/pruebas-por-nivel/spec/p3-e2e/spec.md:6-10\",\"reversion\":\"Quitar la condición de grafo completo en el paso e2e-sprint\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T05:42:17.726Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cuántos pasos de suite se piden si hay varios sprints cerrados sin suite en la misma feature?\",\"eleccion\":\"Un solo paso suite por feature que nombra los tickets de todos sus sprints cerrados sin x-suite\",\"alternativas\":[\"Un paso suite por sprint\"],\"criterio\":\"Una sola corrida en el checkout principal prueba todo lo integrado; dos suites a la vez se cuelgan\",\"fuente\":\"skills/corrida-orquestada/SKILL.md:47-49; .valmen/features/pruebas-por-nivel/feature.md:38-44\",\"reversion\":\"Emitir un paso por sprint en journey-next-step.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T05:42:18.558Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Qué tickets cubre la suite de la ola agotada?\",\"eleccion\":\"Los entregados y no cerrados de la jornada sin x-suite que no nombró ya un paso suite de sprint, vengan o no de una feature, salvo los de una feature omitida por feature.md inválido\",\"alternativas\":[\"Solo los tickets sueltos sin feature\",\"Ninguno fuera de los sueltos\"],\"criterio\":\"Ningún nivel pierde cobertura: un sprint con tickets fuera de la jornada no se cierra en ella y su código integrado quedaría sin suite\",\"fuente\":\".valmen/features/pruebas-por-nivel/feature.md:66; .valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md:23-26; packages/engine/src/journey-next-step.ts:120-127\",\"reversion\":\"Filtrar la suite de la ola agotada a los tickets sin procedencia\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T05:42:19.469Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Cuándo deja la ola en espera a un ticket por su sprint?\",\"eleccion\":\"Solo si un sprint anterior de la misma feature está cerrado (entregado e integrado) y le falta la suite o el E2E del sprint en algún ticket abierto; un sprint anterior abierto no frena\",\"alternativas\":[\"Esperar siempre a que el sprint anterior esté cerrado y probado\"],\"criterio\":\"Conservador con el despacho de hoy: la spec pide no despachar el sprint siguiente cuando el anterior cerró sin pruebas, y el orden entre sprints ya lo dan las dependencias del grafo\",\"fuente\":\".valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md:28-36; packages/engine/src/journey-wave.ts:337-380\",\"reversion\":\"Quitar el motivo sprint de calcularOlaDeJornada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T05:45:14.550Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T05:48:20.268Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:3bd1e382142beb0830bf0f99d526283a2c4f2e6f6a06d4e6eeb285ececd92b24\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109-plan-1\",\"receiptStateHash\":\"sha256:a1df08a852a17345dc8c593bfe4c043fedebb0221e3a55666e44d1b3e76bb531\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T05:48:20.791Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:3bd1e382142beb0830bf0f99d526283a2c4f2e6f6a06d4e6eeb285ececd92b24."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T05:48:20.791Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T05:48:39.383Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T05:52:10.711Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T05:52:31.617Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T05:52:46.864Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":620,\"borradas\":9,\"total\":629,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/index.ts\",\"packages/engine/src/journey-next-step.ts\",\"packages/engine/src/journey-wave.ts\",\"packages/engine/src/sprint-cierre.ts\",\"tests/cadencia-suite-sprint.test.ts\",\"tests/e2e-visual-por-ticket.test.ts\",\"tests/jornada-siguiente-paso.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T05:53:37.060Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T05:57:02.298Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T05:57:03.141Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":17,\"borradas\":1,\"total\":18,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/journey-next-step.ts\",\"tests/cadencia-suite-sprint.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T05:59:40.544Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:02:34.222Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:38.536Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:04.116Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:04.636Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:25.502Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"EVENT-009\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:08.485Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:08.722Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:08.962Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-09",
    "at": "2026-11-09T06:39:50.126Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-09",
    "at": "2026-11-09T06:39:50.620Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-09",
    "at": "2026-11-09T06:39:51.014Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-09",
    "at": "2026-11-09T06:39:59.843Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:00.236Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:07.125Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:07.527Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:09.741Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:10.004Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:10.562Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
