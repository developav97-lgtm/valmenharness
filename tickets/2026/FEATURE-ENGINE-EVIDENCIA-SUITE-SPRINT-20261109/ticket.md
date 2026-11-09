---
schema_version: 2
id: FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109
title: La suite del sprint queda como evidencia en cada ticket del sprint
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

# FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109

## Solicitud original

Parte del sprint: La suite del sprint queda como evidencia en sus tickets y el brief y la skill piden solo las pruebas puntuales, sin repetir sin editar.
- R-SPR-003: La suite del sprint DEBE quedar como evidencia en sus tickets
Depende de: FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La suite del sprint DEBE quedar como evidencia en sus tickets
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: R-SPR-003 (`.valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md:34-44`), la parte de motor y CLI: `valmen add-evidence --kind x-suite` registra en una sola llamada el commit, los comandos y el resultado de la suite del sprint y lo anexa a cada ticket abierto del sprint; un rojo vuelve como punto al ticket que lo causó; una suite en rojo no cuenta como anexada para despachar el sprint siguiente, y el paso `suite` del «Siguiente paso de la jornada» nombra ese comando. Quedan fuera, porque el grafo los asigna a otro ticket: el texto de la skill `corrida-orquestada` y del brief (IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109). También queda fuera la herramienta MCP `anotar_evidencia`, que solo admite los tipos canónicos y deja las extensiones `x-…` al CLI (`packages/mcp/src/tools.ts:768-780`).
- Usuario o rol afectado: el orquestador de una corrida (sesión de `corrida-orquestada` o `corrida-delegada`) que corre la suite completa en el checkout principal al cerrar un sprint, y el PO que lee en cada ticket qué suite lo cubrió.
- Comportamiento actual: la suite del sprint se anexa ticket por ticket con `valmen add-evidence --id <ID> --kind x-suite --description "<comandos>: <resultado>"`, con la descripción en texto libre (así se hizo en 960f8f00: siete llamadas con la misma descripción). Nada distingue una suite en verde de una en rojo: cualquier entrada `x-suite` cuenta como anexada y destraba el sprint siguiente, y un rojo no deja rastro en el ticket que lo causó.
- Comportamiento esperado: una llamada `valmen add-evidence --feature <slug> --sprint <S> --kind x-suite --result <verde|rojo> --reference commit:<sha>` anexa a cada ticket abierto del sprint una evidencia cuya descripción nombra el sprint, los comandos y el resultado. Con `--result rojo`, `--caused-by <ID>` agrega un punto abierto a ese ticket enlazado con su evidencia, y el sprint siguiente no se despacha hasta que una suite en verde posterior se anexe (escenario «Suite en verde»: cada ticket de S2 la cita y el siguiente paso deja despachar S3).

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - El modo de un ticket es el único que existe: `add-evidence` exige `--id` (`packages/cli/src/main.ts:1057-1063`, `:1144-1160`; banderas en `packages/cli/src/command-table.ts:480-483`) y `addEvidence` escribe una sola entrada en un solo ticket (`packages/engine/src/append.ts:236-310`). No hay forma de nombrar un sprint, así que el reparto a cada ticket lo hace a mano quien opera.
  - El resultado no se registra: la entrada de evidencia tiene claves exactas `id, date, kind, description, reference, point_id` (más `affected_files` opcional) (`packages/core/src/blocks.ts:292-297`), y el paso `suite` pide meter comandos y resultado en la descripción libre (`packages/engine/src/journey-next-step.ts:220-223`).
  - La cadencia no mira el resultado: `sinSuite` filtra por la sola presencia del tipo `x-suite` (`packages/engine/src/sprint-cierre.ts:83`, con `tipos` leídos en `:109-121`), igual que la suite de la ola agotada (`packages/engine/src/journey-next-step.ts:321`). La ola deja en espera al sprint siguiente solo con `sinSuite` o `sinE2ESprint` no vacíos (`packages/engine/src/journey-wave.ts:283-290`, `:396-407`): una `x-suite` en rojo lo destraba.
  - Un rojo no vuelve como punto: ningún código llama a `addPoint` (`packages/engine/src/append.ts:161-219`) desde la evidencia; la evidencia solo puede apuntar a un punto ya existente con `--point-id` (`packages/engine/src/append.ts:250-257`, `:294-299`).
- Hipótesis pendientes:
  - El ticket que causó un rojo no se puede inferir del código con certeza (un rojo puede venir de la combinación de dos ramas); se planifica que lo declare quien corre la suite con `--caused-by`, validado contra los tickets del sprint. Decisión registrada como D-002.
  - Escribir en varios tickets toma el candado una vez por ticket (`packages/engine/src/append.ts:88-117`); un fallo de disco a mitad dejaría un reparto parcial. Se mitiga validando todos los destinos antes de escribir el primero y con una repetición idempotente (D-003); el fallo de disco a mitad no se prueba.
- Consumidores afectados: `siguientePasoDeJornada` (paso `suite` de sprint y de ola agotada), `calcularOlaDeJornada` (motivo de espera `sprint`), `valmen journey next --wave`, el comando `valmen add-evidence` y su ayuda. El modo `--id` de `add-evidence` no cambia. `x-suite` sigue siendo una extensión `x-` aceptada por `CUSTOM_EVIDENCE_KIND_RE` (`packages/core/src/contract.ts:253`), sin tocar el esquema.
- Archivos y flujo investigados: `packages/engine/src/sprint-cierre.ts:19-124` (sprints del grafo, cierre, `sinSuite`), `packages/engine/src/journey-next-step.ts:144-227`, `:313-339` (pasos `suite`), `packages/engine/src/journey-wave.ts:269-291`, `:396-407` (espera por sprint), `packages/engine/src/append.ts:77-117`, `:161-310` (candado, `addPoint`, `addEvidence`), `packages/engine/src/references.ts:230-251` (referencia `commit:<sha40>`), `packages/engine/src/suite-completa.ts:38-56` (comandos de `full-suite-commands`), `packages/core/src/blocks.ts:281-330` (esquema de la evidencia), `packages/cli/src/main.ts:429-430`, `:1057-1063`, `:1144-1160`, `packages/cli/src/command-table.ts:480-483`, `tests/cadencia-suite-sprint.test.ts` (C6, C8, C14 usan una `x-suite` con descripción libre «Corrida de prueba»), `tests/jornada-siguiente-paso.test.ts:241-265`, `tests/add-evidence-archivos.test.ts`. Memoria consultada (`buscar_memoria` «evidencia x-suite suite del sprint»): sin antecedentes del síntoma.
- Riesgos y compatibilidad:
  - Las `x-suite` ya escritas (siete en 960f8f00 y las de las pruebas) tienen descripción libre: deben seguir contando como anexadas, o la ola volvería a frenar sprints ya probados. Solo una descripción con la marca canónica de rojo deja de contar, y la última `x-suite` del ticket es la que manda (D-001, D-004).
  - Cambia el texto del paso `suite` de sprint: `tests/cadencia-suite-sprint.test.ts:167` exige `--kind x-suite`, que se conserva; el paso de ola agotada sigue con `--id <ID>` porque no tiene sprint.
  - Un punto agregado a un ticket en `awaiting_user_tests` o `in_qa` no mueve su estado: lo deja con un hallazgo abierto que el cierre exige resolver; mover el estado sigue siendo de quien opera.
- Impactos de sync, migración, Docker o despliegue: ninguno; el cambio es del motor y el CLI del harness, sin datos de proyecto, sin esquema nuevo y sin contenedores.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade`, porque el plan toca código y su veredicto cierra la transición `planned → approved`. La aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar, junto con las decisiones del agente D-001 (resultado en la descripción canónica), D-002 (`--caused-by` declarado), D-003 (solo abiertos de un sprint cerrado, validación previa, repetición idempotente) y D-004 (las `x-suite` de texto libre cuentan).
- Alcance y exclusiones: se crea `packages/engine/src/suite-sprint.ts` con su `export *` en `packages/engine/src/index.ts`. Se tocan `packages/engine/src/sprint-cierre.ts`, `packages/engine/src/journey-next-step.ts`, `packages/cli/src/main.ts` y `packages/cli/src/command-table.ts`. Se crea `tests/evidencia-suite-sprint.test.ts`. No se tocan el esquema de la evidencia (`packages/core/src/blocks.ts`), el modo `--id` de `addEvidence`, la herramienta MCP `anotar_evidencia`, la skill `corrida-orquestada` ni el brief (IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109). Ninguna prueba existente se edita.
- Pasos ordenados:
  1. Pruebas primero, en rojo. Se crea `tests/evidencia-suite-sprint.test.ts` sobre `crearEntornoOla`, `ticketEn`, `enJornada` y `crearJornada` de `tests/helpers/ola.ts`, con la feature `kardex` de dos sprints (S1: A, B; S2: C, que depende de B) escrita como en `tests/cadencia-suite-sprint.test.ts:71-113`, y el comando corrido como el CLI con `parseArgs` y `runAppend` de `packages/cli/src/main.ts` (como `tests/add-evidence-archivos.test.ts:49-53`). Un `describe` por bloque: «anexo al sprint» (C1–C4, C13), «rechazos sin escribir» (C5–C8, C11, C12: cada uno compara el texto de los tickets antes y después), «el rojo vuelve como punto» (C9, C10), «cadencia con el resultado» (C14–C16, sobre `calcularOlaDeJornada`) y «paso de la jornada» (C17, sobre `siguientePasoDeJornada`). Se corre `npx vitest run tests/evidencia-suite-sprint.test.ts` y se ve en rojo. (C1–C17)
  2. Se crea `packages/engine/src/suite-sprint.ts` con:
     - `export const RESULTADOS_DE_SUITE = ["verde", "rojo"] as const` y su tipo `ResultadoDeSuite`.
     - `export function descripcionDeSuite({ sprint, slug, comandos, resultado, detalle })`: «Suite del sprint <S> de <slug> en <resultado>: `<c1>` · `<c2>`», más « — <detalle>» si hay detalle (D-001).
     - `export function resultadoDeSuite(descripcion): ResultadoDeSuite`: `rojo` solo si la descripción empieza con la forma canónica «Suite del sprint <S> de <slug> en rojo:»; cualquier otra, incluida la de texto libre, es `verde` (D-004).
     - `export interface AnexarSuiteDelSprintRequest { paths; slug; sprint; resultado; reference; comandos?; detalle?; causadoPor?; now? }` y `export function anexarSuiteDelSprint(request): string`:
       - El sprint sale de `sprintsDeFeature(paths.root, slug, lecturaDelRegistro(paths, estados, () => ramaBaseDelProyecto(paths.root)))` (`packages/engine/src/sprint-cierre.ts:47`, `:100`; `packages/engine/src/rama-base.ts:16`), con los estados de `allDocuments(paths)` (`packages/engine/src/mutate.ts:64`). Falla con `EXIT_REFERENCE` si el sprint no está en el grafo (C6) y con `EXIT_INVARIANT` si `cerrado` es falso (C7).
       - La referencia debe cumplir `^commit:[0-9a-f]{40}$`; si no, `EXIT_REFERENCE` (C5).
       - `resultado` debe estar en `RESULTADOS_DE_SUITE`. Con `rojo`, `causadoPor` es obligatorio (C11) y debe estar en `abiertos` del sprint (C12); con `verde`, `causadoPor` se rechaza.
       - Los comandos son `comandos` o, sin ellos, `suiteCompletaDelProyecto(paths.root).comandos` (`packages/engine/src/suite-completa.ts:38`) (C3).
       - Antes de escribir, cada ticket de `abiertos` se localiza con `findTicket` (`packages/engine/src/discovery.ts:470`) y se valida con `readAndValidate` (`packages/engine/src/mutate.ts:120`); un fallo detiene todo sin escribir (D-003).
       - Para cada abierto, en el orden del grafo: si su última `x-suite` tiene la misma descripción y la misma referencia, se salta (C13); si es el causante de un rojo, primero `addPoint` (`packages/engine/src/append.ts:161`) con título «La suite del sprint <S> quedó en rojo», severidad `normal`, `actual` = detalle o «La suite completa del sprint <S> falló sobre <referencia>» y `expected` = «La suite completa del sprint <S> en verde», y después `addEvidence` con `pointId` de ese punto (C9, C10); el resto, `addEvidence` con `kind: "x-suite"`, la descripción y la referencia (C1, C2). Los tickets `closed` del sprint no se tocan (C4).
       - Devuelve una línea por ticket con su `EVIDENCE-…` (y su `POINT-…` si lo hubo), más los saltados y los cerrados que no recibieron la evidencia.
     Se agrega `export * from "./suite-sprint.js";` en `packages/engine/src/index.ts`, junto a `./sprint-cierre.js` (`:56`). (C1–C13)
  3. En `packages/engine/src/sprint-cierre.ts`: `LecturaDeSprints` (`:38-44`) suma `suiteEnVerde(id): boolean`, que en `lecturaDelRegistro` (`:100-123`) se calcula con la misma lectura en caché del `## Evidencia`: la última entrada `x-suite` existe y `resultadoDeSuite` de su descripción da `verde`. `sinSuite` (`:83`) pasa a filtrar con `!lectura.suiteEnVerde(id)`. `tipos` queda igual para el E2E. Así la espera por sprint de `packages/engine/src/journey-wave.ts:283-290`, `:396-407` mira el resultado sin tocar ese archivo. (C14, C15, C16)
  4. En `packages/engine/src/journey-next-step.ts`:
     - El texto del paso `suite` de sprint (`:212-224`) pasa a pedir, por cada sprint, `valmen add-evidence --feature <slug> --sprint <S> --kind x-suite --result <verde|rojo> --reference commit:<sha>`, y con un rojo `--caused-by <ID>`; conserva «corre la suite completa (…) una sola vez en el checkout principal» y «No se despacha el sprint siguiente hasta anexarla». (C17)
     - La suite de la ola agotada (`:321`) usa `lectura.suiteEnVerde` en lugar de `tipos(...).includes(KIND_SUITE)`, y su texto sigue con `--id <ID>` porque no tiene sprint. (C16)
  5. En `packages/cli/src/main.ts`:
     - En `runAppend` (`:1035-1049`), antes de exigir `--id`, `add-evidence` con `--sprint` entra en el modo sprint: con `--id` falla con `EXIT_SCHEMA` (C8); exige `--feature`, `--kind x-suite`, `--result` y `--reference`; `--commands` se parte por « · » o por `;`; `--description` pasa como `detalle`; `--caused-by` como `causadoPor`. Llama a `anexarSuiteDelSprint`.
     - La ayuda (`:429-430`) suma la línea del modo sprint.
     En `packages/cli/src/command-table.ts:480-483`, `add-evidence` suma `--feature`, `--sprint`, `--result`, `--commands` y `--caused-by` a `conValor`. (C1, C5, C8, C11)
  6. Verde: `npx vitest run tests/evidencia-suite-sprint.test.ts`. (C1–C17)
  7. Regresión sin editar pruebas: `npx vitest run tests/add-evidence-archivos.test.ts tests/cadencia-suite-sprint.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts tests/journey-ola-cli.test.ts`. Si una prueba existente se pone en rojo, se detiene la implementación y se reporta en el ticket con su salida y la hipótesis. (C18)
  8. `npx tsc --build tsconfig.build.json`. (C19)
  9. Entrega: el contrato va en `## Pruebas` (comandos, directorio: raíz del worktree, resultado esperado, sin requisitos de ambiente más que Node 24), se marcan los criterios verificados, se registra el consumo de IA, se corre `valmen secrets` y se hace el commit WIP en la rama del worktree con `git add` explícito de los seis archivos de código, la prueba nueva, el ticket y sus recibos, sin `tickets/index.md`.
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados ni clientes por actualizar, no hay migración con orden de aplicación ni reversión, y no hay imagen que publicar. Las evidencias ya escritas no se reescriben y se siguen leyendo igual (D-004).
- Tamaño previsto: unas 640 líneas (240 de producción y 400 de pruebas), 19 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): se revierte el commit del ticket. No hay datos que deshacer: las `x-suite` anexadas en modo sprint son entradas válidas de un tipo propio, el motor anterior las cuenta como hoy (por tipo), y los puntos agregados por un rojo quedan como hallazgos del ticket que se cierran por su ciclo normal (`not_reproducible` con motivo si el rojo era del ambiente).

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: `valmen add-evidence --feature <slug> --sprint <S> --kind x-suite --result verde --reference commit:<sha40>` anexa una evidencia `x-suite` a cada ticket abierto del sprint (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C2: La descripción de cada evidencia anexada tiene la forma «Suite del sprint <S> de <slug> en <verde|rojo>: <comandos> — <detalle>» (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C3: Sin `--commands`, la descripción nombra los comandos de `full-suite-commands` del proyecto (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C4: Un ticket `closed` del sprint no recibe la evidencia (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C5: En modo sprint, una referencia que no es `commit:<sha40>` falla con código de referencia sin escribir en ningún ticket (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C6: Un sprint que no existe en el `tickets.yaml` de la feature falla sin escribir en ningún ticket (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C7: Un sprint que `sprintsDeFeature` no da por cerrado falla sin escribir en ningún ticket (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C8: `--sprint` junto con `--id` falla con código de esquema (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C9: Con `--result rojo --caused-by <ID>`, el ticket causante recibe un punto nuevo en estado `open` (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C10: La evidencia `x-suite` del ticket causante queda enlazada a ese punto por `point_id` (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C11: `--result rojo` sin `--caused-by` falla sin escribir en ningún ticket (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C12: Un `--caused-by` que no es un ticket abierto del sprint falla sin escribir en ningún ticket (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C13: Repetir la misma llamada no agrega una segunda evidencia a un ticket que ya la tiene (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C14: Con la última `x-suite` de un ticket en rojo, la ola deja en espera con motivo `sprint` al ticket del sprint siguiente (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C15: Escenario «Suite en verde»: con una `x-suite` en verde posterior a la roja anexada a cada ticket de S1, la ola ofrece como listo al ticket de S2 (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C16: Una `x-suite` ya escrita con descripción libre sigue contando como anexada (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C17: El paso `suite` de un sprint cerrado en el siguiente paso de la jornada nombra `--feature <slug> --sprint <S>` (R-SPR-003)
      <!-- test: npx vitest run tests/evidencia-suite-sprint.test.ts -->
- [x] C18: Las pruebas existentes de los comandos que el cambio toca siguen en verde sin editarlas
      <!-- test: npx vitest run tests/add-evidence-archivos.test.ts tests/cadencia-suite-sprint.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts tests/journey-ola-cli.test.ts -->
- [x] C19: El monorepo compila sin errores de tipos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, sin salirse del alcance:

- Pruebas primero: `tests/evidencia-suite-sprint.test.ts` (17 pruebas, C1–C17) se vio en rojo (17 fallos) antes de implementar.
- `packages/engine/src/suite-sprint.ts` (nuevo): `RESULTADOS_DE_SUITE`, `descripcionDeSuite`, `resultadoDeSuite` y `anexarSuiteDelSprint` (valida referencia, resultado, sprint cerrado y causante; localiza y valida todos los abiertos antes de escribir; salta lo ya anexado; el rojo abre el punto en el causante y enlaza su evidencia). Exportado en `packages/engine/src/index.ts`.
- `packages/engine/src/sprint-cierre.ts`: `LecturaDeSprints.suiteEnVerde` y `sinSuite` filtra con él (la última `x-suite` en rojo deja al ticket sin suite; la libre cuenta como verde).
- `packages/engine/src/journey-next-step.ts`: el paso `suite` del sprint nombra `--feature <slug> --sprint <S> --result … --reference commit:<sha>` y `--caused-by`; la suite de la ola agotada usa `suiteEnVerde`.
- `packages/cli/src/main.ts` y `command-table.ts`: `add-evidence --sprint` entra al modo sprint (con `--id` falla con código de esquema); ayuda y banderas nuevas.
- Decisión de implementación: `--result rojo` sin `--caused-by` y `--caused-by` con verde fallan con `EXIT_SCHEMA`; un causante que no es abierto del sprint, con `EXIT_INVARIANT`.

## Pruebas

Directorio: raíz del worktree. Ambiente: solo Node 24; sin red ni servicios.

- `npx vitest run tests/evidencia-suite-sprint.test.ts` — esperado: 17 pruebas en verde (C1–C17). Resultado obtenido: 17 de 17.
- `npx vitest run tests/add-evidence-archivos.test.ts tests/cadencia-suite-sprint.test.ts tests/jornada-siguiente-paso.test.ts tests/e2e-visual-por-ticket.test.ts tests/journey-wave.test.ts tests/journey-ola-cli.test.ts` — esperado: 6 archivos en verde sin editarlos. Resultado obtenido: 102 de 102.
- `npx tsc --build tsconfig.build.json` — esperado: sin salida y código 0. Resultado obtenido: limpio.

Validaciones manuales: ninguna.

- Resultado del PO: Ratificar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S3 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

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
    "po_confirmation": "Ratificar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de pruebas-por-nivel en rojo: `npx vitest run`",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-09",
    "kind": "x-e2e",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de pruebas-por-nivel en verde: `npx vitest run` — 6029 en verde, 49 omitidas; 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003), registrados por decisión del PO en un BUGFIX aparte",
    "reference": "commit:0d9efd1a8d6877dd3f0231c48991d409aed4f808",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-09",
    "kind": "automated-test",
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S3 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia",
    "reference": "worktree:sha256:897800c912b2804d9a879cc0d17d48225a7cbc5951a827129d91cd00146aa13a",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-next-step.ts",
      "packages/engine/src/sprint-cierre.ts",
      "packages/engine/src/suite-sprint.ts",
      "tests/evidencia-suite-sprint.test.ts"
    ]
  }
]
```

## Retests

```json
[]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-09",
    "technical_summary": "add-evidence --feature --sprint --kind x-suite --result verde|rojo [--caused-by] anexa la suite a todos los abiertos del sprint (packages/engine/src/suite-sprint.ts); un rojo abre punto al causante y solo un verde destraba",
    "functional_summary": "La suite del sprint queda como evidencia en cada ticket del sprint, con su resultado",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: las x-suite con descripción libre se siguen leyendo como verdes"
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
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa6c4d663b87de9e2",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa6c4d663b87de9e2, leído de su transcripción. claude-opus-5-5: entrada 104, escritura de caché 154516, lectura de caché 5544569, salida 28685. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 154620,
    "output_tokens": 28685,
    "total_tokens": 5727874,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa6c4d663b87de9e2",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a446b02155320de7f",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a446b02155320de7f, leído de su transcripción. claude-sonnet-5-5: entrada 40, escritura de caché 128452, lectura de caché 2074097, salida 20534. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 128492,
    "output_tokens": 20534,
    "total_tokens": 2223123,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a446b02155320de7f",
    "confidence": "high",
    "id": "CONSUMO-003"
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
    "at": "2026-11-09T05:06:45.722Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:36.998Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde se registra el resultado (verde o rojo) de la suite del sprint?\",\"eleccion\":\"En la descripción con una forma canónica: «Suite del sprint <S> de <slug> en <verde|rojo>: <comandos> — <detalle>», leída por una expresión regular del motor\",\"alternativas\":[\"Un campo nuevo result en la entrada de evidencia\",\"Dos tipos distintos x-suite y x-suite-rojo\"],\"criterio\":\"Conservador: no cambia el esquema de claves exactas ni las evidencias ya escritas, y x-suite conserva su significado para la cadencia\",\"fuente\":\"packages/core/src/blocks.ts:292-297; packages/engine/src/sprint-cierre.ts:83\",\"reversion\":\"Revertir el commit del ticket: las evidencias escritas quedan como texto válido\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:37.426Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se sabe qué ticket causó un rojo de la suite del sprint?\",\"eleccion\":\"Lo declara quien corre la suite con --caused-by <ID>, que debe ser un ticket abierto del sprint; sin él un rojo falla sin escribir\",\"alternativas\":[\"Inferirlo de los archivos de los puntos y la salida de la suite\",\"Agregar el punto a todos los tickets del sprint\"],\"criterio\":\"No hay forma de validar una inferencia: un rojo puede venir de la combinación de dos ramas; nombrarlo es comprobable y reversible\",\"fuente\":\".valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md:36-37; packages/engine/src/append.ts:161-219\",\"reversion\":\"Quitar --caused-by y el alta del punto en el modo sprint\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:37.800Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué tickets del sprint reciben la evidencia y qué pasa si se repite la llamada?\",\"eleccion\":\"Solo los abiertos (no closed) de un sprint cerrado; se validan todos antes de escribir el primero, y un ticket que ya tiene la misma x-suite (misma referencia y resultado) se salta\",\"alternativas\":[\"Todos los tickets del sprint, también los cerrados\",\"Anexar sin comprobar el cierre del sprint\"],\"criterio\":\"Es el mismo conjunto que la cadencia mira (abiertos sin x-suite) y la repetición idempotente completa un reparto parcial sin duplicar\",\"fuente\":\"packages/engine/src/sprint-cierre.ts:64-86; packages/engine/src/append.ts:88-117\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:38.183Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cuenta como anexada una x-suite ya escrita con descripción libre?\",\"eleccion\":\"Sí: solo una x-suite cuya descripción canónica dice «en rojo» deja de contar, y en cada ticket manda la última x-suite\",\"alternativas\":[\"Exigir la forma canónica a todas\",\"Contar cualquier x-suite aunque diga rojo\"],\"criterio\":\"Compatibilidad con las siete evidencias de 960f8f00 y con las pruebas que usan descripción libre; sin esto la ola volvería a frenar sprints ya probados\",\"fuente\":\"tests/cadencia-suite-sprint.test.ts:196-243; packages/engine/src/journey-wave.ts:283-290\",\"reversion\":\"Cambiar el predicado de suite en verde en sprint-cierre.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T06:06:42.837Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T06:09:21.775Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T06:12:21.594Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:3a3f02681c888d69e85789d513f560c1db1e6a4ce8c38855dd12abf291dd4bdb\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109-plan-1\",\"receiptStateHash\":\"sha256:11a9057f6452d2f9c022709c5124385cb8b179858e8d5b2dc74a175a8aad9ada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T06:12:22.060Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:3a3f02681c888d69e85789d513f560c1db1e6a4ce8c38855dd12abf291dd4bdb."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T06:12:22.060Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T06:13:24.000Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T06:16:23.979Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T06:16:42.646Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T06:17:29.642Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":588,\"borradas\":22,\"total\":610,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-next-step.ts\",\"packages/engine/src/sprint-cierre.ts\",\"packages/engine/src/suite-sprint.ts\",\"tests/evidencia-suite-sprint.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T06:20:21.619Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:39.413Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:05.152Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:06.692Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:03.815Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:26.329Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:11.160Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:11.466Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:11.786Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:12.012Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:12.223Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:12.430Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:42.131Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
