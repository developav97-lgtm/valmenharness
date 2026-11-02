---
schema_version: 2
id: FEATURE-WEB-PROGRESO-FEATURE-ENTREGADO-20261101
title: El progreso de la feature separa lo entregado en pruebas de lo cerrado
type: FEATURE
module: WEB
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-WEB-PROGRESO-FEATURE-ENTREGADO-20261101

## Solicitud original

Pedido del PO el 2026-11-01: «en los features, lo que ya quedó en pruebas sí sume un progreso o algo así para saber que ya está listo y qué porcentaje falta realmente, porque solo suma lo cerrado; no sé si lo separamos o como lo veas mejor». Hoy el progreso de la feature y de cada sprint cuenta solo los tickets cerrados (packages/server/web/index.html, featuresTicketCerrado y la cuenta de vistaFeature y vistaFeatures). Debe mostrar por separado lo cerrado y lo entregado en pruebas (awaiting_user_tests, in_qa, qa_approved), y el porcentaje que falta de verdad.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: Trabajo › Features (`#/features` y `#/feature/<slug>`, que pintan los dos `featuresPagina` en `packages/server/web/index.html`): la tarjeta de cada feature de la lista, la cabecera del tablero de la feature elegida, la cuenta de cada sprint, el rótulo de cada ticket y el pie; más la fila de la lista que arma el servidor (`packages/server/src/features.ts`), que gana un campo aditivo. El recorrido de seis pasos, la franja del siguiente paso y la pestaña «Por estado» quedan como están.
- Usuario o rol afectado: el PO y quien sigue una feature desde Mission Control.
- Comportamiento actual: la lista de features no dice nada del avance, solo la marca y la fecha de cada tarjeta; el tablero dice «N/M tickets cerrados» y cuenta solo los `closed`. Un ticket entregado que espera las pruebas del responsable (`awaiting_user_tests`, `in_qa`) se ve igual que uno recién empezado («en curso ◐») y no suma al avance: no se sabe cuánto falta de verdad. Además, la cuenta del sprint y el rótulo del ticket tratan `qa_approved` como cerrado mientras la cabecera no: la misma feature puede decir 1/2 arriba y 2/2 en su único sprint.
- Comportamiento esperado: la tarjeta de la lista y la cabecera del tablero muestran, con el mismo cálculo, los cerrados (`closed`), los entregados en pruebas (`awaiting_user_tests`, `in_qa`, `qa_approved`) y el porcentaje que falta de verdad (lo que no está ni cerrado ni en pruebas), con una barra de dos tramos hecha con tokens del tema; cada sprint dice sus cerrados y, si los hay, sus entregados en pruebas; cada ticket entregado se rotula «en pruebas»; y cerrado significa en todas partes `closed`.

## Diagnóstico

Memoria consultada (`buscar_memoria` «progreso de la feature cuenta solo tickets cerrados featuresTicketCerrado vistaFeature»): no hay un caso resuelto de este módulo. Aplican AP-005 (`.valmen/memory/aprendizajes.md:41`: es funcionalidad nueva pedida por el PO, el «síntoma» es la falta de la cuenta) y AP-013 (`.valmen/memory/aprendizajes.md:107`: criterios sin « y »).

- Causa comprobada (con `ruta:línea`): el avance solo conoce un estado y la lista no lo muestra. (1) La fila de la lista (`FeatureListRow`, `packages/server/src/features.ts:42-74`) solo trae `closedTickets` (`:69`), que `toRow` cuenta con `estadoDeTickets.get(ticket.id) === "closed"` (`:262`) y devuelve en `:286`: la fila no lleva el estado de cada ticket, así que la tarjeta no puede contar los entregados sin un campo nuevo. `estadoDeTickets` (`:299-306`) ya tiene el `workflowStatus` de cada ticket del registro, de modo que el conteo se añade en el mismo filtro. (2) La tarjeta (`packages/server/web/index.html:6699-6716`) pinta marca, fecha, título y slug: ningún avance. (3) La cabecera del tablero pinta `f.closedTickets` (`:6910-6919`). (4) `featuresEstadoTicket` (`:6497-6505`) mete `awaiting_user_tests` e `in_qa` en «en curso ◐». (5) La cuenta del sprint usa `featuresTicketCerrado` (`:6492-6494`, `closed` o `qa_approved`) en `:7022-7031`, igual que el rótulo (`:6499`), mientras la cabecera usa solo `closed`. Comprobado sobre main 93a4cabb, que ya trae FEATURE-WEB-FASE-EN-VIVO-FEATURE-Y-TICKET-20261101 (`filasVivas`, `featuresPintarFases` en `:6731-6751`).
- Hipótesis pendientes: ninguna sobre la causa. Lo que el pedido deja abierto se decidió con `valmen agent-decision` (DEL-20261101-001): D-005 (reemplaza D-001 y D-003) incluye las tarjetas y añade `deliveredTickets` al servidor; D-002 cuenta `qa_approved` como en pruebas y deja a `featuresTicketCerrado` las dependencias (`:6503`); D-004 calcula el porcentaje sobre los tickets del grafo, incluidos los sin crear.
- Consumidores afectados: `GET /api/features` (`packages/server/src/server.ts:787`, `listFeatureRows`) y `GET /api/features/:slug` (`packages/server/src/server.ts:992`, `readFeatureDetail`, que arma su base con `toRow` en `packages/server/src/features.ts:337`): ganan `deliveredTickets`, campo aditivo; no hay otro lector de `FeatureListRow` fuera del servidor (el CLI y el MCP usan `listFeatures` del motor). En la interfaz: la tarjeta (`index.html:6699-6716`) de `vistaFeatures` (`:6625`) y `vistaFeature` (`:6890`) vía `featuresPagina` (`:6630`); `featuresTablero` (`:6898`); `featuresEstadoTicket` (`:6497`), que también usan `featuresSiguientePaso` (`:6566`, solo la clave «listo») y `featuresPintarFases` (`:6731`, que restaura `base`); el pie (`:7063`). No cambian `featuresRecorrido` (`:6440-6464`), `featuresMarca` (`:6481`) ni `featuresPestanas` (`:7081`).
- Pruebas existentes que tocan lo mismo: `tests/features-view.test.ts:154-209` (`listFeatureRows`, ninguna fija la forma entera de la fila), `:350-368` (endpoints); `tests/trabajo-features.test.ts:201` (C1 de la lista, con `toContain`), `:220` (C2 marca), `:273` (C6 «3/3»), `:280` (C7), `:320` (C9), `:356` (C12 cabecera exacta «S1 · Servidor 2/2»), `:364` (C13 rótulos), `:468` (C17 rejillas); `tests/fase-en-vivo-feature-ticket.test.ts:339-404` (C10–C14); `tests/tablero-feature.test.ts:113-168` («Por estado»). Ninguna cambia de resultado: sus datos no traen `deliveredTickets` (la interfaz lo toma como 0) ni tickets en `awaiting_user_tests`, `in_qa` o `qa_approved`.
- Archivos y flujo investigados: `packages/server/src/features.ts` (`FeatureListRow` `:42-74`, `SprintDto` `:95-107`, `toRow` `:236-287`, `estadoDeTickets` `:299-306`, `listFeatureRows` `:308-311`, `readFeatureDetail` `:332`); `packages/server/src/server.ts:787`, `:992`; `packages/server/web/index.html` (`featuresRecorrido` `:6440`, `featuresMarca` `:6481`, `featuresTicketCerrado` `:6492`, `featuresEstadoTicket` `:6497`, `featuresSiguientePaso` `:6509`, `featuresPagina` `:6630`, tarjetas `:6699-6716`, `featuresPintarFases` `:6731`, `featuresTablero` `:6898`; CSS `.feat-tarjeta*` `:2039-2058`, `.feat-cuenta` `:2074-2078`, `.feat-sprint-cuenta` `:2129-2130`, `.feat-tk-*` `:2131-2156`, tokens `--ok`, `--hecho`, `--borde`, `--tenue` en claro y oscuro `:77-147`); `scripts/verificar-interfaz.mjs:39` (el DOM falso guarda `style`).
- Riesgos y compatibilidad: el campo `deliveredTickets` es aditivo; un cliente viejo lo ignora y la interfaz nueva tolera su ausencia (`?? 0`). Riesgo funcional: que `qa_approved` deje de verse como cerrado en el sprint y en el rótulo; es lo que pide el PO y alinea sprint con cabecera. Riesgo de color: solo tokens del tema, verificado en claro, oscuro y 390 px. Reversión: revertir el commit.
- Impactos de sync, migración, Docker o despliegue: ninguno (servidor e interfaz del propio harness; sin datos, sin migraciones, sin contenedores).

## Plan

- Modo y motivo: harness completo; funcionalidad nueva pedida por el PO dentro de la feature corrida-eficiente, que toca servidor e interfaz.
- Gate de plan y aprobación: compuerta `plan` con evaluador `cascade` (el plan toca código y cierra la transición a `approved`). Con APPROVE, la política por defecto del PO (`valmen approve-by-authorization`, delegación DEL-20261101-001); con REVIEW, el revisor (`valmen review-agent --record`). La persona ratifica D-001 a D-005 con `valmen ratify` antes de cerrar (D-005 reemplaza a D-001 y D-003).
- Alcance: `packages/server/src/features.ts` (campo `deliveredTickets`), `packages/server/web/index.html` (tarjeta, tablero, CSS), una prueba nueva de interfaz `tests/progreso-feature-entregado.test.ts`, dos pruebas nuevas de servidor añadidas a `tests/features-view.test.ts` dentro de `describe("listFeatureRows")` (sin tocar las que ya están). Fuera de alcance: el paso Tickets del recorrido, la franja del siguiente paso, la pestaña «Por estado», el CLI, el MCP.
- Datos de prueba. Servidor: un laboratorio con una feature de 4 tickets en el grafo, en el registro `closed`, `awaiting_user_tests`, `in_qa`, `qa_approved` (helpers `escribirFeature`, `escribirSpec`, `escribirGrafo`, `escribirTicket` de `tests/features-view.test.ts:45-140`). Interfaz: una feature «entrega» con `tickets: 6`, `closedTickets: 1`, `deliveredTickets: 3`; S1 «Base»: E-1 `closed`, E-2 `awaiting_user_tests`, E-3 `in_qa`; S2 «Cierre»: E-4 `qa_approved`, E-5 `planned` que depende de E-4, E-6 sin crear; se esperan «1/6», «3 en pruebas», «falta 33 %». Más una feature «sin-grafo» sin descomposición.
- Pasos ordenados:
  1. Prueba primero: añadir a `tests/features-view.test.ts` los `it` «C1: …» y «C2: …»; crear `tests/progreso-feature-entregado.test.ts` con el arnés `ejecutarInterfaz` de `scripts/verificar-interfaz.mjs`, como `tests/trabajo-features.test.ts:140-198`, con un `it` «Cn: …» para C3–C14. Correr los dos archivos y ver en rojo C1, C3, C4, C6, C7, C9–C11, C13, C14; C2, C5 (parte del tablero), C8, C12 describen lo que ya se cumple y debe conservarse, y se anotan en el ticket como verdes de partida. (C1–C14)
  2. `packages/server/src/features.ts`: en `FeatureListRow` (`:69`) añadir `readonly deliveredTickets: number` con su comentario; en `toRow` (`:244`) `let entregados = 0`, junto al filtro de `:262` contar los del grafo cuyo estado está en `["awaiting_user_tests", "in_qa", "qa_approved"]`, devolver `deliveredTickets: entregados` junto a `:286`. `closedTickets` no cambia. (C1, C2)
  3. `packages/server/web/index.html`, junto a `featuresTicketCerrado` (`:6492`): constante `FEATURES_EN_PRUEBAS` con esos tres estados; `featuresAvance(f)` que devuelve `{ total: f.tickets, cerrados: f.closedTickets, enPruebas: f.deliveredTickets ?? 0, falta, faltaPct }` con `falta = max(0, total - cerrados - enPruebas)` más `faltaPct = Math.round(falta * 100 / total)` (D-004); `featuresBarraAvance(avance)` que arma `div.feat-avance` con `role="img"`, `aria-label` «Cerrados: N. En pruebas: M. Falta: P %.» más los tramos `span.feat-avance-cerrado` con `style.width` = `Math.round(cerrados * 100 / total)%` más `span.feat-avance-pruebas` con `Math.round(enPruebas * 100 / total)%`. `featuresTicketCerrado` no cambia (D-002). (C3, C4, C5, C6, C7, C8)
  4. Tarjeta de la lista (`:6699-6716`): con `f.hasDecomposition` más `f.tickets > 0`, añadir `span.feat-tarjeta-avance` con «N/M cerrados · K en pruebas · falta P %» más la barra de `featuresBarraAvance` (D-005). (C3, C4, C5, C6, C7, C8)
  5. Cabecera del tablero (`:6910-6919`): conservar el valor `cerrados/total` con «tickets cerrados»; con la misma condición añadir `div.feat-cuenta-avance` «K en pruebas · falta P %» más la barra de `featuresBarraAvance`. (C3, C4, C5, C6, C7, C8)
  6. `featuresEstadoTicket` (`:6497-6505`): antes del caso cerrado, un estado de `FEATURES_EN_PRUEBAS` devuelve `["en-pruebas", "en pruebas", "◑"]`; quitar `awaiting_user_tests` e `in_qa` de la lista de «en curso». `featuresPintarFases` (`:6731`) restaura esa `base` sin cambios. (C11, C12)
  7. Cuenta del sprint (`:7022-7031`): contar los cerrados con `state === "closed"`; si el sprint tiene entregados en pruebas, añadir `span.feat-sprint-pruebas` «· M en pruebas»; sin ellos la cabecera queda como hoy (`tests/trabajo-features.test.ts:356`). (C9, C10, C15)
  8. Pie (`:7063`): «Cada ticket muestra con color si está listo para empezar, en curso, esperando a otro, en pruebas o cerrado.» (C13)
  9. CSS junto a `.feat-tarjeta-titulo` (`:2058`), `.feat-cuenta-rotulo` (`:2078`), `.feat-tk-*` (`:2150-2156`): `.feat-tarjeta-avance`, `.feat-cuenta-avance` (13px, `var(--tenue)`), `.feat-avance` (flex, 6px de alto, fondo `var(--borde)`, radio 999px, `overflow: hidden`; 140px en la cabecera con `margin-left: auto`, ancho completo en la tarjeta), `.feat-avance-cerrado` (`var(--hecho)`), `.feat-avance-pruebas` (`color-mix(in srgb, var(--ok) 45%, var(--borde))`), `.feat-sprint-pruebas` más `.feat-tk-en-pruebas .feat-tk-icono` (`var(--ok)`). Solo tokens del tema; se corre `revisar_presentacion`. (C14)
  10. Verde: los dos archivos del paso 1 más las regresiones `npx vitest run tests/trabajo-features.test.ts`, `npx vitest run tests/fase-en-vivo-feature-ticket.test.ts`, `npx vitest run tests/features-view.test.ts`; `npm run build` para copiar la interfaz. `tests/tablero-feature.test.ts` se corre también, sin criterio propio: prueba «Por estado» (`featuresPestanas`, `:7081`), que el cambio no toca. (C15, C16, C17)
  11. Verificación en el navegador, la hace el orquestador sobre `#/features` con la feature corrida-eficiente elegida, servida desde el worktree: tema claro (C18), tema oscuro (C19), 390 px de ancho (C20), con una captura de cada uno como evidencia del ticket.
- Consumidores con `ruta:línea`: `packages/server/src/server.ts:787` (`GET /api/features`), `packages/server/src/server.ts:992` (`GET /api/features/:slug`); en la interfaz, la tarjeta (`packages/server/web/index.html:6699-6716`) más `featuresTablero` (`:6898`), a los que llegan `vistaFeatures` (`:6625`) más `vistaFeature` (`:6890`) por `featuresPagina` (`:6630`); `featuresSiguientePaso` (`:6566`); `featuresPintarFases` (`:6731`).
- Pruebas existentes afectadas con `ruta:línea`: `tests/features-view.test.ts:154-209`, `:350-368`; `tests/trabajo-features.test.ts:201`, `:220`, `:273`, `:280`, `:320`, `:356`, `:364`, `:468`; `tests/fase-en-vivo-feature-ticket.test.ts:339-404`; `tests/tablero-feature.test.ts:113-168`. Ninguna se pone en rojo a propósito; si alguna se pone en rojo, se detiene y se reporta en el ticket sin editarla.
- Impactos declarados: ninguno (sin sincronización, sin migración, sin contenedores).
- Tamaño previsto: unas 330 líneas (80 de producción entre servidor, JavaScript más CSS; 250 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (900 líneas de `delivery-budget`; 20 criterios, en el tope del precheck).
- Rollback (obligatorio): revertir el commit del ticket; el campo `deliveredTickets` es aditivo, sin datos, migraciones ni contratos rotos que deshacer.

## Criterios de aceptación

- [x] C1: `listFeatureRows` devuelve `deliveredTickets: 3` para un grafo con tickets awaiting_user_tests, in_qa, qa_approved.
      <!-- test: npx vitest run tests/features-view.test.ts -t "C1:" -->
- [x] C2: `listFeatureRows` devuelve `closedTickets: 1` para ese grafo, sin contar el qa_approved como cerrado.
      <!-- test: npx vitest run tests/features-view.test.ts -t "C2:" -->
- [x] C3: La tarjeta de la lista más la cabecera del tablero dicen «3 en pruebas».
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C3:" -->
- [x] C4: La tarjeta de la lista más la cabecera del tablero dicen «falta 33 %».
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C4:" -->
- [x] C5: La tarjeta de la lista más la cabecera del tablero muestran «1/6» de tickets cerrados.
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C5:" -->
- [x] C6: Las barras de avance de la tarjeta más del tablero miden «17%» en el tramo de cerrados, «50%» en el tramo en pruebas.
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C6:" -->
- [x] C7: Las barras de avance de la tarjeta más del tablero llevan el rótulo accesible «Cerrados: 1. En pruebas: 3. Falta: 33 %.».
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C7:" -->
- [x] C8: Una feature sin descomposición no pinta barra de avance en ningún lugar.
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C8:" -->
- [x] C9: La cabecera del sprint S1 dice «1/3 · 2 en pruebas».
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C9:" -->
- [x] C10: La cabecera del sprint S2 dice «0/3 · 1 en pruebas», sin contar el qa_approved como cerrado.
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C10:" -->
- [x] C11: Un ticket en cualquiera de los tres estados de prueba se rotula «en pruebas».
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C11:" -->
- [x] C12: Un ticket que depende de uno qa_approved se rotula «listo para empezar».
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C12:" -->
- [x] C13: El pie del tablero nombra el estado «en pruebas».
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C13:" -->
- [x] C14: Las reglas CSS del avance usan solo variables del tema, sin colores hexadecimales.
      <!-- test: npx vitest run tests/progreso-feature-entregado.test.ts -t "C14:" -->
- [x] C15: Las pruebas existentes de Trabajo › Features siguen en verde.
      <!-- test: npx vitest run tests/trabajo-features.test.ts -->
- [x] C16: Las pruebas existentes de la fase en vivo del tablero siguen en verde.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -->
- [x] C17: Las pruebas existentes de la proyección de features siguen en verde.
      <!-- test: npx vitest run tests/features-view.test.ts -->
- [x] C18: En tema claro las barras de avance muestran el tramo de cerrados distinto del tramo en pruebas.
      <!-- verify: manual -->
- [x] C19: En tema oscuro las barras de avance muestran el tramo de cerrados distinto del tramo en pruebas.
      <!-- verify: manual -->
- [x] C20: A 390 px de ancho la tarjeta de la lista más la cabecera del tablero se ven completas sin desplazamiento horizontal.
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, paso por paso.

- Prueba primero. En rojo de partida: C1 (servidor) y C3, C4, C6, C7, C9, C10, C11, C13, C14 más C5 (la parte de la tarjeta; la del tablero ya se cumplía). Verdes de partida, que describen lo que ya se cumplía y se conserva: C2, C8, C12.
- `packages/server/src/features.ts`: `FeatureListRow.deliveredTickets` y su cuenta en `toRow` (constante `ESTADOS_ENTREGADOS`: `awaiting_user_tests`, `in_qa`, `qa_approved`); `closedTickets` no cambia.
- `packages/server/web/index.html`: `FEATURES_EN_PRUEBAS`, `featuresAvance`, `featuresBarraAvance`; tarjeta de la lista y cabecera del tablero con «N/M cerrados · K en pruebas · falta P %» y la barra; `featuresEstadoTicket` rotula «en pruebas» (glifo ◑) antes del caso cerrado y `awaiting_user_tests` e `in_qa` salen de «en curso»; la cuenta del sprint cuenta solo `closed` y añade «· M en pruebas»; el pie nombra «en pruebas»; CSS solo con variables del tema. `featuresTicketCerrado` no cambia (D-002), así que un ticket que depende de uno `qa_approved` sigue «listo para empezar».
- Ajuste de pruebas de servidor: `listFeatureRows` cruza el grafo con `listTickets`, que lee tickets completos; el helper `escribirTicket` (solo `workflow_status`) no sirve ahí. Las pruebas C1 y C2 crean tickets reales con `createTicket` y después les cambian el estado (crear uno nuevo con un hermano ya cerrado sin recibo falla). Es un helper nuevo dentro de `describe("listFeatureRows")`; no se tocó ninguna prueba existente.
- `revisar_presentacion` (`valmen estandar revisar`): sin colores fijos. `npx prettier --check` limpio sobre lo tocado. Ninguna prueba existente se puso en rojo.

Qué mirar en el navegador (lo verifica el orquestador, C18 a C20): en `#/features` con corrida-eficiente elegida, servida desde este worktree, la tarjeta y la cabecera del tablero muestran la barra con el tramo de cerrados (`--hecho`) distinto del tramo en pruebas (verde atenuado) sobre el fondo `--borde`, en tema claro y en oscuro; a 390 px la tarjeta y la cabecera (barra de 140 px alineada a la derecha) no desbordan ni desplazan en horizontal, y la cabecera del sprint con «· M en pruebas» no se parte fea.

## Pruebas

Directorio de ejecución: la raíz del worktree (o del repositorio tras integrar). Requisitos de ambiente: Node 24 y `npm install` hecho; para ver la interfaz, `npm run build` y servir con el servidor del proyecto.

- `npx vitest run tests/features-view.test.ts` — esperado: 27 pruebas en verde (C1, C2 y C17).
- `npx vitest run tests/progreso-feature-entregado.test.ts` — esperado: 12 pruebas en verde (C3 a C14).
- `npx vitest run tests/trabajo-features.test.ts` — esperado: en verde (C15).
- `npx vitest run tests/fase-en-vivo-feature-ticket.test.ts` — esperado: en verde (C16).
- `npx vitest run tests/tablero-feature.test.ts` — sin criterio propio; esperado: en verde («Por estado» no se toca).

Resultado de la corrida de los cinco archivos: 75 pruebas en verde.

Validaciones manuales (C18, C19, C20): abrir `#/features` con corrida-eficiente elegida en tema claro (C18), en oscuro (C19) y a 390 px de ancho (C20); comprobar el tramo de cerrados distinto del tramo en pruebas y que no haya desplazamiento horizontal.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts tests/features-view.test.ts tests/progreso-feature-entregado.test.ts tests/trabajo-features.test.ts ->4 archivos -> Test Files 4 passed (4)  Tests 70 passed (70) . Suite completa 5866 en verde. Verificación visual en claro, oscuro y 375 px en el navegador.

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-02",
    "build_reference": "commit:978a0174e038d977f3aa648bb710ca5f6329fd86",
    "environment": "local, main 978a0174, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-02",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-02",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-02",
    "kind": "x-e2e-visual",
    "description": "Navegador (Claude Browser) sobre valmen serve en :4180, main a075685f, 2026-11-01: #/feature/corrida-eficiente muestra «0/14 cerrados · 12 en pruebas · falta 14 %» en tarjeta y cabecera, filas en curso repintadas a «ejecutando» en ~5 s; #/ticket/IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101 con la franja «Agente en vivo · ejecutando · worktree: in_progress»; verificado en tema claro y oscuro a 375 px sin desborde horizontal (scrollWidth 375) y en escritorio",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-02",
    "kind": "x-e2e-visual",
    "description": "Navegador sobre valmen serve :4180 con 13 de 14 cerrados: tarjeta y cabecera de #/feature/corrida-eficiente muestran «13/14 cerrados · 1 en pruebas · falta 0 %» con el tramo cerrado y el tramo en pruebas distinguibles en tema claro y oscuro a 375 px, sin desborde (scrollWidth 375)",
    "reference": "commit:978a0174e038d977f3aa648bb710ca5f6329fd86",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-02",
    "kind": "automated-test",
    "description": "Pruebas del ticket sobre main: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts tests/features-view.test.ts tests/progreso-feature-entregado.test.ts tests/trabajo-features.test.ts ->4 archivos -> Test Files 4 passed (4)  Tests 70 passed (70) . Suite completa 5866 en verde. Verificación visual en claro, oscuro y 375 px en el navegador.",
    "reference": "worktree:sha256:f9fd2c832378cc171a657502f0d4862d5bd54cb3f0e86d7a5008ad1065862d5e",
    "point_id": null,
    "affected_files": [
      "packages/server/src/features.ts",
      "packages/server/web/index.html",
      "tests/progreso-feature-entregado.test.ts",
      "tests/features-view.test.ts"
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
    "date": "2026-11-02",
    "technical_summary": "La lista y el tablero de la feature muestran cerrados, entregados en pruebas y el porcentaje que falta; el servidor agrega deliveredTickets.",
    "functional_summary": "El PO ve cuánto está listo para probar y cuánto falta de verdad.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Recompilar y reiniciar valmen serve."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación sonnet, sin números de la sesión",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aff310a6fb92d07d9",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aff310a6fb92d07d9, leído de su transcripción. claude-opus-5-5: entrada 126, escritura de caché 140051, lectura de caché 7356216, salida 47949. El total incluye la caché leída.",
    "input_tokens": 140177,
    "output_tokens": 47949,
    "total_tokens": 7544342,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aff310a6fb92d07d9",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a92e5c41fe502d1e2",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a92e5c41fe502d1e2, leído de su transcripción. claude-sonnet-5-5: entrada 90, escritura de caché 141880, lectura de caché 5025873, salida 25574. El total incluye la caché leída.",
    "input_tokens": 141970,
    "output_tokens": 25574,
    "total_tokens": 5193417,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a92e5c41fe502d1e2",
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
    "date": "2026-11-01",
    "at": "2026-11-01T23:44:14.226Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T00:31:53.609Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde sale la cuenta de lo entregado en pruebas?\",\"eleccion\":\"Del detalle de la feature en la interfaz (decomposition.sprints[].tickets[].state), sin campo nuevo en el servidor\",\"alternativas\":[\"Campo deliveredTickets en FeatureListRow del servidor\",\"Cálculo en la interfaz con el detalle\"],\"criterio\":\"El tablero ya recibe el estado de cada ticket del grafo; el pedido es de interfaz y un campo nuevo tocaría el contrato de /api/features sin necesidad (DEL-20261101-001)\",\"fuente\":\"packages/server/src/features.ts:96-106\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T00:31:54.363Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿qa_approved cuenta como cerrado o como entregado en pruebas?\",\"eleccion\":\"Entregado en pruebas en el avance y en el rótulo; featuresTicketCerrado conserva closed o qa_approved solo para las dependencias\",\"alternativas\":[\"qa_approved como cerrado, como hoy en el sprint\",\"qa_approved en pruebas\"],\"criterio\":\"El pedido del PO nombra awaiting_user_tests, in_qa y qa_approved como entregado en pruebas, y la cabecera ya cuenta solo closed; así sprint y cabecera coinciden sin cambiar quién espera a quién (DEL-20261101-001)\",\"fuente\":\"packages/server/src/features.ts:262\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T00:31:55.084Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Las tarjetas de la lista muestran también el avance?\",\"eleccion\":\"No: el avance va en el tablero de la feature elegida, que se pinta debajo de las tarjetas\",\"alternativas\":[\"Avance en cada tarjeta, con campo nuevo del servidor\",\"Avance solo en el tablero\"],\"criterio\":\"La fila de la lista no trae el estado por ticket; mostrarlo pediría cambiar el servidor, y el tablero ya se abre en la misma página. Conservador y reversible (DEL-20261101-001)\",\"fuente\":\"packages/server/web/index.html:6699\",\"reversion\":\"Un ticket aparte añade el campo y la marca en la tarjeta\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T00:31:55.979Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Sobre qué base se calcula el porcentaje que falta?\",\"eleccion\":\"Sobre los tickets del grafo (f.tickets), incluidos los sin crear: falta = total - cerrados - en pruebas, redondeado a entero\",\"alternativas\":[\"Solo sobre los tickets que existen en el registro\",\"Sobre todos los del grafo\"],\"criterio\":\"La cabecera ya cuenta contra f.tickets; un ticket sin crear también falta (DEL-20261101-001)\",\"fuente\":\"packages/server/web/index.html:6910-6919\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T00:32:00.896Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T00:35:10.176Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T00:42:03.212Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Las tarjetas de la lista muestran el avance, con qué fuente? (reemplaza D-003; también D-001, que dejaba el servidor fuera)\",\"eleccion\":\"Sí: cada tarjeta de la lista muestra cerrados, entregados en pruebas con el porcentaje que falta, con el mismo cálculo que la cabecera del tablero; el servidor añade deliveredTickets a FeatureListRow porque la fila de la lista no trae los estados por ticket\",\"alternativas\":[\"Avance solo en el tablero (D-003)\",\"Avance en tarjeta más tablero con campo deliveredTickets del servidor\"],\"criterio\":\"El pedido del PO habla de «los features» y la solicitud nombra vistaFeatures: el PO quiere ver desde la lista cuánto está entregado en pruebas, cuánto falta. FeatureListRow solo trae closedTickets; el campo nuevo es aditivo, sin romper consumidores (DEL-20261101-001)\",\"fuente\":\"packages/server/src/features.ts:69; packages/server/src/features.ts:262; tickets/2026/FEATURE-WEB-PROGRESO-FEATURE-ENTREGADO-20261101/ticket.md (Solicitud original)\",\"reversion\":\"Revertir el commit del ticket; el campo es aditivo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T00:53:34.678Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan respalda las tres proposiciones. Mantiene `featuresTicketCerrado` para las dependencias, así que C12 se cumple. Cada paso responde a una causa del diagnóstico, y las cifras de los datos de prueba cuadran. El cambio es aditivo (`deliveredTickets` con `?? 0`) y el plan explica por qué no cambia el resultado de las pruebas existentes.\",\"planHash\":\"sha256:35d9bef9f516dd7e4ef87c8f9e22be8095f4838438d7983ce607fdab69b24987\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261102-FEATURE-WEB-PROGRESO-FEATURE-ENTREGADO-20261101-plan-2\",\"receiptStateHash\":\"sha256:2c284c4f46bf55e5574f73757df246bb28fee98a0aa70bb10415241499443ab4\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T00:53:50.919Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:35d9bef9f516dd7e4ef87c8f9e22be8095f4838438d7983ce607fdab69b24987."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T00:53:50.919Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T00:54:03.380Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T00:57:50.141Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T00:57:53.451Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T00:58:10.512Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":435,\"borradas\":5,\"total\":440,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/src/features.ts\",\"packages/server/web/index.html\",\"tests/features-view.test.ts\",\"tests/progreso-feature-entregado.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:17.506Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:19.934Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:11.464Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:12.070Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:51.023Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"EVENT-009\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:39.382Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:39.820Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:40.088Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:40.383Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:40.596Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:40.796Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:41.002Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-01",
    "at": "2026-11-02T01:21:41.214Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
