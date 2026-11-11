---
schema_version: 2
id: IMPROVEMENT-ENGINE-MEMORIA-BUSCA-TICKETS-20261110
title: buscar_memoria también busca precedentes en los tickets del registro
type: IMPROVEMENT
module: ENGINE
workflow_status: closed
qa_status: approved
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

# IMPROVEMENT-ENGINE-MEMORIA-BUSCA-TICKETS-20261110

## Solicitud original

Pedido del PO (2026-11-10), con sus palabras: «adicionalmente que podriamos ganar vetorizando esto para consultarlo tipo rag» → «Y por lo del rag y si armemos el piloto con saiopencloud» → ante la decisión «A) Abrir un ticket para que `buscar_memoria` también busque en los tickets → de 3 a unos 24 de 37, sin dependencias nuevas»: «Sí, abre el ticket».

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Traducción a campos reales (búsqueda en el código, 2026-11-10): «`buscar_memoria`» es la herramienta MCP de `packages/mcp/src/tools.ts:3196` y el comando `valmen memory search` de `packages/cli/src/commands.ts:1806`; las dos llaman a `searchMemory(loadMemory(paths), …)` (`packages/engine/src/memory.ts:256`, `:293`), que hoy solo carga `memory-sources` y `.valmen/memory/*.md` (`memoryFiles`, `memory.ts:237`). «Los tickets» se leen con `listTickets`/`documentsForReport` y ya se publican como colección `tickets` del corpus (`packages/engine/src/corpus.ts`, FEATURE-ENGINE-CORPUS-RAG-20260926). No hace falta campo, bandera ni migración nuevos.

Las decisiones que siguen son validables con el piloto y el código; las decide el agente en el análisis (`valmen agent-decision`), con la opción conservadora por defecto:

- ¿Qué tickets entran? Por defecto, los cerrados, como el corpus; ¿se suman los abiertos con diagnóstico escrito?
- ¿Qué secciones del ticket se indexan? El piloto usó título, «Solicitud original», «Descripción funcional», «Diagnóstico», «Plan», «Implementación» y los resúmenes del cierre, sin bloques JSON.
- ¿Con qué puntuación? El piloto midió BM25 (24 de 37 en el top 5); ¿se adopta BM25 o se extiende la puntuación actual de `searchMemory` (identificador y título pesan más que el cuerpo)?
- ¿Cómo se devuelven memoria y tickets juntos: una lista mezclada o dos bloques? ¿Cada resultado de ticket cita `ruta:línea` de la sección donde coincidió?
- ¿El ticket que se está diagnosticando se excluye de sus propios resultados?

Resueltas en el análisis (2026-11-10) con los datos del piloto y el código: D-002 (solo cerrados), D-003 (secciones), D-004 (puntuación de `searchMemory`), D-005 (dos bloques, `ruta:línea` del `## Diagnóstico`) y D-006 (exclusión opcional). No queda ninguna abierta.

## Descripción funcional

- Modo de trabajo: harness completo. Toca motor, MCP y CLI, y cambia lo que devuelve una herramienta que usan todos los agentes antes de diagnosticar.
- Alcance: que `buscar_memoria` (MCP) y `valmen memory search` (CLI) devuelvan también los tickets del registro que se parecen a la consulta, con su ruta, para encontrar un precedente ya resuelto. Fuera de alcance: embeddings, base vectorial o cualquier dependencia nueva, y mover o cambiar el formato del registro (lo decidió el PO el 2026-11-10: «no movamos nada del registro dejémoslo como esta»).
- Usuario o rol afectado: el agente que diagnostica un ticket (la regla «Antes de diagnosticar, buscar en la memoria» de `AGENTS.md`) y el PO que consulta la memoria desde el CLI.
- Comportamiento actual: la búsqueda solo mira la memoria (322 entradas en SaiOpenCloud). En el piloto del 2026-11-10 encontró el precedente citado por el diagnóstico en el top 5 en 3 de 37 casos.
- Comportamiento esperado: la misma consulta devuelve, además, los tickets anteriores más parecidos. En el piloto, una búsqueda léxica (BM25) sobre los tickets encontró el precedente en el top 5 en 24 de 37 casos, respondiendo en milisegundos. La búsqueda semántica local encontró 15 y no aportó ninguno que el léxico no encontrara.
- Evidencia: `docs/piloto-rag-saiopencloud-20261110.md` (método, conjunto curado de 41 precedentes en 37 consultas, resultados y sesgos).

## Diagnóstico

- Síntoma: `buscar_memoria` no devuelve tickets. En el piloto sobre SaiOpenCloud (37 consultas con un precedente citado en el diagnóstico) encontró el precedente en el top 5 en 3 casos, y en esos 3 fue porque una entrada de la memoria nombraba el ticket, no porque lo leyera.
- Causa comprobada (con `ruta:línea`): no es un defecto sino un límite de alcance. La herramienta MCP (`packages/mcp/src/tools.ts:3192-3203`) y el comando `valmen memory search` (`packages/cli/src/commands.ts:1806`) llaman a `searchMemory(loadMemory(paths), …)`. `loadMemory` (`packages/engine/src/memory.ts:256-270`) solo lee lo que devuelve `memoryFiles` (`memory.ts:237-253`): las fuentes de `memory-sources` y `.valmen/memory/*.md`. Ningún `ticket.md` entra en la lista, así que la búsqueda no puede encontrarlos aunque el diagnóstico del precedente esté escrito.
- Lo que ya existe y se reutiliza:
  - La puntuación de `searchMemory` (`memory.ts:293-336`): IDF por término, peso triple para el identificador y el título, normalización por largo, sin exigir todas las palabras. Medida sobre los tickets del piloto con el identificador como término fuerte, da 18 en top 1, 24 en top 5 y 26 en top 10 de 37, contra 14, 24 y 25 de BM25 y 7, 15 y 19 de la semántica local (`puntuacion-actual.mjs` en la carpeta del piloto; D-004).
  - `tokenize` (`memory.ts:144-151`) y la forma `MemoryEntry` (`memory.ts:35-51`), con `source: {path, line}` para citar `ruta:línea`.
  - La lectura de tickets cerrados del corpus (`packages/engine/src/corpus.ts:161-162`: `listTickets` filtrado por `workflowStatus === "closed"`), y `documentsForReport` (`packages/engine/src/mutate.ts:99`), que da el documento ya parseado con sus secciones.
- Consumidores afectados:
  - `buscar_memoria` (MCP, `tools.ts:1539-1560` su descripción, `:3192` su ejecución): gana el bloque de tickets; su descripción dice hoy «decisiones y errores» y hay que decir que también busca tickets cerrados.
  - `valmen memory search` (CLI, `commands.ts:1806`) y su línea de ayuda (`packages/cli/src/main.ts:226`).
  - No se tocan: `buildAskContext` (`packages/engine/src/ask.ts:94-98`) y `construirCorpus` (`corpus.ts:150`) también llaman a `loadMemory`; si los tickets entraran en `loadMemory`, el corpus los publicaría dos veces (colección `memoria` y `tickets`) y `ask` cambiaría sin pedirlo. Por eso los tickets van en una lectura aparte y `loadMemory` queda igual.
  - El texto de la regla «Antes de diagnosticar, buscar en la memoria» (`AGENTS.md`, `packages/adapter/src/templates.ts`) y el siguiente paso de análisis (`packages/engine/src/next-step.ts`, probado en `tests/next-step.test.ts:151`) nombran la herramienta, no su alcance: no cambian.
  - Piezas que el cambio también toca, revisadas en la planificación (2026-11-10): `MemoryKind` (`packages/engine/src/memory.ts:32`), que hoy no tiene una clase para un ticket; las banderas de `memory search` (`packages/cli/src/command-table.ts:123-131`, hoy solo `--limite`), donde tendría que declararse `--excluir`; y el barril del motor (`packages/engine/src/index.ts:76`, `export * from "./memory.js"`), por donde el MCP y el CLI importan lo que exporta un módulo nuevo.
  - Cómo se protege el corpus: `tests/corpus-rag.test.ts:74-77` exige exactamente tres documentos, uno por colección, con el ticket cerrado en `tickets`; un ticket que entrara en `memoria` haría cuatro y la prueba fallaría.
- Archivos y flujo investigados: `packages/engine/src/memory.ts` (completo), `packages/engine/src/corpus.ts:130-170`, `packages/engine/src/ask.ts:80-110`, `packages/engine/src/mutate.ts:99-125`, `packages/engine/src/tickets.ts:204`, `packages/mcp/src/tools.ts:1535-1560` y `:3192-3203`, `packages/cli/src/commands.ts:1785-1845`, `packages/cli/src/main.ts:226`, y las pruebas `tests/memory.test.ts` (salida de `renderHits` en `:245-267`), `tests/corpus-rag.test.ts`, `tests/mcp-server.test.ts:280` y `tests/mcp-anotaciones.test.ts:70`. Memoria consultada (`buscar_memoria` con «buscar_memoria tickets corpus búsqueda léxica precedentes memoria»): ninguna entrada trata la búsqueda en tickets; el antecedente es FEATURE-ENGINE-CORPUS-RAG-20260926, que dejó fuera de alcance «consultar el corpus».
- Decisiones del agente: D-001 a D-006 (bloque de decisiones de este ticket): análisis en esta sesión, solo tickets cerrados, qué secciones se indexan, la puntuación de `searchMemory`, dos bloques con `ruta:línea` del `## Diagnóstico`, y exclusión opcional de un identificador.
- Hipótesis pendientes:
  - H1, costo por llamada: armar las entradas de los 530 tickets de SaiOpenCloud cuesta unos 300 ms y cada consulta 6 ms (`costo.mjs`), más leer y parsear los tickets. En el servidor MCP, que vive toda la sesión, el parseo lo absorbe la memoria de lectura de `documentsForReport` (todavía sin commit en `main`); en el CLI, que arranca cada vez, se paga entero (alrededor de 1 s). Se mide en la implementación y, si pasa de 2 s en SaiOpenCloud, el plan agrega una memoria de las entradas por texto.
  - H2, sesgo del piloto: los precedentes citados los encontraron agentes que buscaban por palabras, así que la muestra favorece lo léxico. No cambia la decisión, porque no se agrega semántica, pero el 24 de 37 no se puede prometer fuera de esa muestra.
- Riesgos y compatibilidad: (1) la salida del bloque de memoria no cambia: mismo orden, mismo formato y mismo mensaje sin resultados; el bloque de tickets va después. (2) Un proyecto sin tickets cerrados no muestra el bloque, o lo declara vacío, sin fallar. (3) Un ticket que no parsea se salta, como hacen los informes con `documentsForReport` (`mutate.ts:99`), y no tumba la búsqueda de la memoria. (4) La respuesta crece: el bloque respeta el mismo `limite` que la memoria. (5) Sin dependencias nuevas ni red: la decisión de no vectorizar está medida en el piloto.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lectura del registro local; no toca datos de un proyecto en uso, esquema, imagen ni despliegue.

## Plan

- Gate de plan y aprobación: compuerta `plan`; la aprueba la política por defecto del PO (POLITICA-POR-DEFECTO) si da APPROVE, y un REVIEW lo decide el revisor. No es SECURITY, migración, despliegue ni riesgo alto. El PO ratifica D-001 a D-006 y esta aprobación con `valmen ratify` antes de cerrar.
- Alcance: una lectura de los tickets cerrados como entradas buscables, y su bloque en la salida de `buscar_memoria` y de `valmen memory search`. Exclusiones: `loadMemory`, `searchMemory` y `renderHits` no cambian de comportamiento; `valmen ask` (`packages/engine/src/ask.ts:94`) y el corpus (`packages/engine/src/corpus.ts:150`) quedan igual; no se agregan dependencias, red, embeddings ni cambios al formato del registro.
- Responsables: implementación, el agente con el modelo de la fase (perfil `claude-code-completo`, claude-sonnet-5-5); pruebas del responsable y ratificación, el PO.
- Dependencias: ninguna de código. La memoria de lectura de `documentsForReport` (`packages/engine/src/lectura-memo.ts`, sin commit en `main` al escribir este plan) solo acelera; el cambio funciona sin ella.
- Pasos ordenados:
  1. Pruebas primero, en rojo: `tests/memoria-tickets.test.ts`, con un registro temporal armado con `writeFixtureTicket` (`tests/helpers/fixtures.ts:236`): un ticket cerrado con un término propio en el diagnóstico, uno abierto con el mismo término, uno cerrado con un término que solo vive en `## Eventos`, dos cerrados de cuerpo igual con la palabra en el título de uno, y un `ticket.md` roto. Una prueba por criterio C1–C10; la de C9 llama a `callTool` (`packages/mcp/src/tools.ts`, como `tests/mcp-server.test.ts:43`) y la de C10 a `memoryCommand` (`packages/cli/src/commands.ts`). Se observan en rojo antes del paso 2. (C1–C10)
  2. `packages/engine/src/memory.ts:32`: agregar `"ticket"` a `MemoryKind`. Nuevo `packages/engine/src/memoria-tickets.ts` con `loadTicketMemory(paths, { excluir? })`: recorre `documentsForReport(paths)` (`packages/engine/src/mutate.ts:99`); salta los de `document === null` (C8), los que no tienen `workflow_status === "closed"` (C2) y el `excluir` (C6); arma una `MemoryEntry` por ticket con `id`, `title`, `date` (fecha del último cierre), `status: "closed"`, `strong = tokenize(id + title)` (C5) y `terms`/`body` con las secciones de D-003 sin bloques ```` ```json ```` ni comentarios HTML (C4), y `source = { path: ruta relativa, line: línea del encabezado ## Diagnóstico }` (C3). (C1–C6, C8)
  3. `packages/engine/src/memoria-tickets.ts`: `renderTicketHits(hits)`, que escribe el bloque «Tickets parecidos — N resultado(s)» con `[ticket] ID · estado · fecha`, el título, un extracto del diagnóstico y `→ ruta:línea`; sin resultados, una línea que lo dice. La búsqueda usa `searchMemory(loadTicketMemory(…), consulta, limite)` (`memory.ts:293`), así que el tope de `limite` es el mismo (C7). Exportar los dos desde `packages/engine/src/index.ts`. (C3, C7)
  4. `packages/mcp/src/tools.ts:1539-1560`: la descripción de `buscar_memoria` dice que también busca tickets cerrados; se agrega la propiedad opcional `excluir` (identificador). `:3192-3203`: la respuesta es `renderHits(...)` de la memoria, sin cambios, seguida de `renderTicketHits(...)`. (C9)
  5. `packages/cli/src/commands.ts:1806`: `memory search` agrega el bloque de tickets después del de la memoria; `packages/cli/src/command-table.ts:127`: `--excluir` como bandera con valor de `search`; `packages/cli/src/main.ts:226-227`: la ayuda nombra los tickets cerrados y `--excluir`. (C10)
  6. Regresión de lo que se toca: `npx vitest run tests/memory.test.ts` (C11); `npx vitest run tests/corpus-rag.test.ts` (C12), cuya prueba de `:74-77` exige exactamente un documento por colección, así que un ticket en `memoria` la pone en rojo; `npx vitest run tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/next-step.test.ts`, sin editar ninguna prueba existente; si una se pone en rojo, se detiene y se reporta en el ticket.
  7. Medición sobre SaiOpenCloud (C13, manual): adaptar `puntuacion-cerrados.mjs` de la carpeta del piloto para que use `loadTicketMemory` de `packages/engine/dist` con el mismo conjunto curado (`evaluacion.json`) y el corte temporal; esperado: al menos 24 de 37 en el top 5. Medir también el tiempo de `valmen memory search` en SaiOpenCloud: si pasa de 2 s, se anota en el ticket (hipótesis H1) y se agrega una memoria de las entradas por texto, con su prueba. (C13)
  8. `npx tsc -p tsconfig.json --noEmit` sin errores nuevos en los archivos tocados, `npx eslint` y `npx prettier --check` sobre ellos, y `valmen secrets` antes del commit.
- Impactos declarados: ninguno de sincronización, migración ni contenedores; es lectura del registro local en el CLI y en el servidor MCP.
- Tamaño previsto: unas 330 líneas (110 de producción, 220 de pruebas), 13 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Entrega prevista: desde la raíz del repositorio, `npx vitest run tests/memoria-tickets.test.ts tests/memory.test.ts tests/corpus-rag.test.ts` en verde; validación manual del PO: `node packages/cli/dist/main.js --root /Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud memory search "<un síntoma ya resuelto>"` muestra el bloque «Tickets parecidos» con el precedente y su `ruta:línea`. Requiere `npm run build`.
- Rollback (obligatorio): revertir el commit del ticket. No hay datos, esquema ni archivos del registro que restaurar: la función solo lee, y sin ella `buscar_memoria` vuelve a devolver solo la memoria.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1. Una consulta con palabras del diagnóstico de un ticket cerrado devuelve ese ticket en el bloque de tickets.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C2. Un ticket que no está en `closed` no aparece en el bloque de tickets.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C3. Cada ticket devuelto cita la ruta de su `ticket.md` y la línea de su encabezado `## Diagnóstico`.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C4. Un término que solo aparece en un bloque JSON del ticket (eventos, QA, consumo) no lo hace aparecer.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C5. Entre dos tickets con el mismo cuerpo, sale primero el que tiene la palabra de la consulta en su identificador o su título.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C6. Un identificador pasado para excluir no aparece en el bloque de tickets.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C7. El bloque de tickets devuelve como máximo `limite` resultados.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C8. Un `ticket.md` que no parsea no hace fallar la búsqueda.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C9. La herramienta MCP `buscar_memoria` devuelve el bloque de tickets.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C10. `valmen memory search` devuelve el bloque de tickets.
      <!-- test: npx vitest run tests/memoria-tickets.test.ts -->
- [x] C11. La búsqueda en la memoria y su salida siguen iguales.
      <!-- test: npx vitest run tests/memory.test.ts -->
- [x] C12. El corpus no publica los tickets dentro de la colección `memoria`.
      <!-- test: npx vitest run tests/corpus-rag.test.ts -->
- [x] C13. Con el conjunto curado del piloto sobre SaiOpenCloud, el bloque de tickets pone el precedente en el top 5 en al menos 24 de 37 consultas.
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Archivos:
- `packages/engine/src/memoria-tickets.ts` (nuevo): `loadTicketMemory(paths, { excluir? })` y `renderTicketHits(hits)`. Recorre `documentsForReport`, salta los ilegibles (C8), los que no están en `closed` (C2) y el excluido (C6); `strong = tokenize(id + título)` (C5); términos de Título, Solicitud original, Descripción funcional, Diagnóstico, Plan e Implementación sin bloques ```json ni comentarios HTML (C4); los demás bloques de código se conservan (D-003); fuente = ruta relativa + línea de `## Diagnóstico` (C3); fecha = último cierre o `updated`.
- `packages/engine/src/memory.ts`: `MemoryKind` suma `"ticket"`. `packages/engine/src/index.ts`: exporta el módulo nuevo.
- `packages/mcp/src/tools.ts`: `buscar_memoria` agrega el bloque «Tickets parecidos» tras el de la memoria y la propiedad `excluir`.
- `packages/cli/src/commands.ts`, `command-table.ts`, `main.ts`: `memory search` con el bloque y `--excluir`; ayuda actualizada.
- `tests/memoria-tickets.test.ts` (nuevo): una prueba por C1–C10.

Decisiones: el tope `limite` es el mismo de la memoria (`searchMemory`); `loadMemory`, `searchMemory`, `renderHits`, `valmen ask` y el corpus no cambian. No hizo falta la memoria de lectura (H1): `memory search` sobre SaiOpenCloud tarda 0,75 s (< 2 s), con 445 entradas cargadas en 0,68 s.

Revisión del orquestador (2026-11-10): la primera versión quitaba **todos** los bloques de código, no solo los ```json que dice el plan (paso 2, D-003); se corrigió en `soloProsa` para conservar los fragmentos de código del diagnóstico, que traen identificadores del dominio. Tras la corrección: las seis suites del ticket, 202 pruebas en verde, y C13 sin cambio.

C13 (medición manual): `puntuacion-loader.mjs` en la carpeta del piloto (adaptación de `puntuacion-cerrados.mjs` que usa `loadTicketMemory` del `dist` del worktree, mismo conjunto curado y corte temporal): @1 18, @5 24, @10 26 de 37. Cumple el umbral (24) sin margen.

## Pruebas

Directorio de ejecución: la raíz del repositorio (el worktree del ticket). Requisito: `npm run build` hecho, solo para C13 y para `valmen` desde `dist`.

- `npx vitest run tests/memoria-tickets.test.ts` — esperado: 10 pruebas en verde (C1–C10).
- `npx vitest run tests/memory.test.ts` — esperado: verde (C11).
- `npx vitest run tests/corpus-rag.test.ts` — esperado: verde (C12).
- Regresión: `npx vitest run tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/next-step.test.ts` — esperado: verde, sin pruebas editadas.
- Resultado observado: las cinco suites juntas, 192 pruebas en verde; las 10 nuevas estaban en rojo antes de implementar. Tras la corrección del orquestador en `soloProsa`, las seis suites juntas (`tests/memoria-tickets.test.ts` y las cinco anteriores): 202 pruebas en verde; C13 medido otra vez: @1 18, @5 24, @10 26 de 37; `memory search` sobre SaiOpenCloud: 0,71–0,76 s.
- `npx tsc -p tsconfig.json --noEmit`: solo los 2 errores previos ajenos (`tests/comando-unico-ngtest.test.ts`, `tests/gate-reuso-arbol.test.ts`).
- Validación manual (C13): `node "<piloto>/puntuacion-loader.mjs" <carpeta con tickets.json y evaluacion.json>` — esperado: @5 >= 24 de 37; medido 24.
- Manual: `node packages/cli/dist/main.js --root <SaiOpenCloud> memory search "<consulta>"` muestra «Tickets parecidos» tras el bloque de la memoria; medido 0,75 s.
- Resultado comunicado por el PO: «Pasaron, integra» (2026-11-10, con sus palabras).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-10",
    "build_reference": "commit:e897e2785627418197893811ff5725b139c8bd92",
    "environment": "macOS (Darwin 27), Node 24; checkout principal de ValmenHarness en main integrado; registro real de SaiOpenCloud (530 tickets) en solo lectura para memory search",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-10",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "«Pasaron, integra» y, ante la pregunta de registrar el QA aprobado con esas palabras, «Sí, registra el QA» (PO, 2026-11-10).",
    "not_covered": []
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-10",
    "kind": "automated-test",
    "description": "Sobre main integrado (e897e278): npx vitest run tests/memoria-tickets.test.ts tests/memory.test.ts tests/corpus-rag.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/next-step.test.ts tests/claude-transcripciones-cache.test.ts tests/tickets-parseo-memo.test.ts tests/registro-lectura-unica.test.ts → 217/217 en verde. memory search sobre SaiOpenCloud devuelve primero BUGFIX-POS-REPORTE-Z-SUCURSAL-20260907 con ruta:línea, en 1,1 s. C13: @5 24 de 37 (puntuacion-loader.mjs del piloto).",
    "reference": "worktree:sha256:bd8743f401ee24ac557870e760a9989d2b668e15144170d5e3a5b5d85cc2ed6a",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/memoria-tickets.ts",
      "packages/engine/src/memory.ts",
      "packages/engine/src/index.ts",
      "packages/mcp/src/tools.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/command-table.ts",
      "packages/cli/src/main.ts",
      "tests/memoria-tickets.test.ts"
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
    "date": "2026-11-10",
    "technical_summary": "Nuevo packages/engine/src/memoria-tickets.ts: loadTicketMemory convierte cada ticket cerrado (vía documentsForReport) en una MemoryEntry con el identificador y el título como términos fuertes, el texto de las secciones de prosa sin bloques JSON ni comentarios, y la fuente en la línea de su ## Diagnóstico; renderTicketHits escribe el bloque «Tickets parecidos». La herramienta MCP buscar_memoria y valmen memory search lo agregan después del bloque de la memoria, con el mismo límite y la opción excluir. loadMemory, searchMemory, renderHits, valmen ask y el corpus no cambian.",
    "functional_summary": "Antes de diagnosticar, buscar en la memoria ahora devuelve también los tickets ya resueltos que se parecen al problema, con la ruta y la línea de su diagnóstico. En SaiOpenCloud el precedente aparece entre los cinco primeros en 24 de 37 casos reales, contra 3 antes, sin dependencias nuevas.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Queda unreleased: entra en la próxima release del harness; no afecta datos ni proyectos en uso."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-10",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Fase implementación por subagente claude-sonnet-5-5; sin números de sesión, no se estiman.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente implementación sin agregado de sesión disponible",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-10",
    "session_reference": "ab747a69-806f-44c7-9419-f622cc64c3fd/agent-ab14f3c0d3c463116",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ab747a69-806f-44c7-9419-f622cc64c3fd/agent-ab14f3c0d3c463116, leído de su transcripción. claude-sonnet-5-5: entrada 90, escritura de caché 130081, lectura de caché 4750865, salida 23490. El total incluye la caché leída.",
    "input_tokens": 130171,
    "output_tokens": 23490,
    "total_tokens": 4904526,
    "estimated_cost_usd": null,
    "source": "claude:ab747a69-806f-44c7-9419-f622cc64c3fd/agent-ab14f3c0d3c463116",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-10",
    "session_reference": null,
    "model": "claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "La sesión orquestadora (análisis, plan, revisión, integración y QA de este ticket) sirvió además la caché de timeline, el piloto RAG y la evaluación de base de datos: se declara sin números, porque repartir su gasto sería inventarlo.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:sesión orquestadora compartida",
    "confidence": "low",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-10",
    "session_reference": "ab747a69-806f-44c7-9419-f622cc64c3fd",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 60 intervención(es) sobre el registro, 5 con fallo. 59 de 229 mensajes tocaron el registro. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 63721433 tokens. Sesión \"Web: caché de tickets parseados y /api/timeline lento\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 399597,
    "output_tokens": 147544,
    "total_tokens": 64268574,
    "estimated_cost_usd": null,
    "source": "claude:ab747a69-806f-44c7-9419-f622cc64c3fd",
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
    "date": "2026-11-10",
    "at": "2026-11-11T03:54:05.005Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-10",
    "at": "2026-11-11T03:57:29.030Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿El análisis se delega a un subagente opus en un worktree, como pide reanudar_ticket?\",\"eleccion\":\"Se hace en esta sesión\",\"alternativas\":[\"subagente opus en worktree\",\"esta sesión\"],\"criterio\":\"La sesión ya corre el modelo de la fase (claude-opus-5-5) y el ticket no está commiteado: un worktree desde HEAD no lo tendría. Delegar cambiaría solo el costo, no el modelo.\",\"fuente\":\"reanudar_ticket: fases.analysis.model=claude-opus-5-5; git status: tickets/2026/IMPROVEMENT-ENGINE-MEMORIA-BUSCA-TICKETS-20261110 sin seguimiento\",\"reversion\":\"Repetir la fase con valmen journey worktree create y el brief, tras commitear el ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-10",
    "at": "2026-11-11T03:57:29.536Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué tickets entran en la búsqueda?\",\"eleccion\":\"Solo los cerrados (closed)\",\"alternativas\":[\"solo closed\",\"todos con diagnóstico escrito\",\"todos\"],\"criterio\":\"Un precedente es un problema ya resuelto: 40 de los 41 precedentes del piloto estaban cerrados, y restringir a cerrados da el mismo acierto (24 de 37 en top 5). Es el mismo criterio de la colección tickets del corpus.\",\"fuente\":\"packages/engine/src/corpus.ts:161-162; docs/piloto-rag-saiopencloud-20261110.md; puntuacion-cerrados.mjs\",\"reversion\":\"Quitar el filtro de workflow_status en la lectura de tickets\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-10",
    "at": "2026-11-11T03:57:29.944Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué secciones del ticket se indexan?\",\"eleccion\":\"Título, Solicitud original, Descripción funcional, Diagnóstico, Plan e Implementación, sin bloques JSON ni comentarios\",\"alternativas\":[\"esas secciones\",\"el ticket entero\",\"solo título y diagnóstico\"],\"criterio\":\"Son las secciones medidas en el piloto (24 de 37); el ticket entero mete eventos, QA y consumo, que repiten vocabulario de proceso en todos los tickets y no distinguen nada.\",\"fuente\":\"docs/piloto-rag-saiopencloud-20261110.md (Conjunto de evaluación); puntuacion-actual.mjs\",\"reversion\":\"Cambiar la lista de secciones en la función que arma las entradas\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-10",
    "at": "2026-11-11T03:57:30.385Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Con qué puntuación se ordenan los tickets: BM25 nuevo o la de searchMemory?\",\"eleccion\":\"La de searchMemory, con el identificador del ticket entre los términos fuertes\",\"alternativas\":[\"searchMemory actual\",\"BM25\",\"mixta con embeddings\"],\"criterio\":\"Sobre el mismo conjunto, searchMemory con id fuerte da 18 en top 1, 24 en top 5 y 26 en top 10, contra 14, 24 y 25 de BM25: no hace falta un algoritmo nuevo y memoria y tickets puntúan igual.\",\"fuente\":\"packages/engine/src/memory.ts:293-336; puntuacion-actual.mjs; docs/piloto-rag-saiopencloud-20261110.md (Resultados)\",\"reversion\":\"Reemplazar la puntuación de los tickets sin tocar la de la memoria\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-10",
    "at": "2026-11-11T03:57:30.822Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Cómo se devuelven memoria y tickets, y qué cita cada ticket?\",\"eleccion\":\"Dos bloques: primero la memoria como hoy, después «Tickets parecidos» con id, estado, fecha de cierre y ruta:línea del encabezado ## Diagnóstico\",\"alternativas\":[\"dos bloques\",\"una lista mezclada\"],\"criterio\":\"Mezclar exige comparar puntajes de corpus distintos (322 entradas contra 530 tickets, cuerpos de largo muy distinto); dos bloques conservan intacta la salida actual y su prueba de línea base, y el diagnóstico es lo que el agente quiere leer de un precedente.\",\"fuente\":\"packages/engine/src/memory.ts:342-378 (renderHits); tests/memory.test.ts:186\",\"reversion\":\"Unir los bloques en renderHits\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-10",
    "at": "2026-11-11T03:57:31.258Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-006\",\"pregunta\":\"¿El ticket que se está diagnosticando se excluye de sus propios resultados?\",\"eleccion\":\"Sí, por construcción: solo entran los cerrados, y además se acepta un id opcional a excluir\",\"alternativas\":[\"excluir\",\"no excluir\"],\"criterio\":\"Un ticket en análisis nunca está cerrado; el parámetro opcional cubre el caso de reabrir uno (closed → changes_requested deja de ser closed igual). Sin parámetro el comportamiento no cambia.\",\"fuente\":\"AGENTS.md (Estados del ticket); packages/engine/src/corpus.ts:162\",\"reversion\":\"Quitar el parámetro de exclusión\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-10",
    "at": "2026-11-11T03:58:39.447Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-10",
    "at": "2026-11-11T03:59:30.205Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261110-IMPROVEMENT-ENGINE-MEMORIA-BUSCA-TICKETS-20261110-analysis-1\",\"receiptStateHash\":\"sha256:b7d56f903dd20d408502aaf33c7fd9260444967c8925652620c173b5af2b033d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-10",
    "at": "2026-11-11T04:03:12.876Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-10",
    "at": "2026-11-11T04:07:48.550Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:15af8f729be2098bac6bf433c771ed2fc481c6c1663a3e01f7ba522a6acdcb87\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261110-IMPROVEMENT-ENGINE-MEMORIA-BUSCA-TICKETS-20261110-plan-2\",\"receiptStateHash\":\"sha256:353a27534d7bb671daf7d97eaeb42adb4de2b1da5df260ccc9c548accebffa75\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-10",
    "at": "2026-11-11T04:07:58.012Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:15af8f729be2098bac6bf433c771ed2fc481c6c1663a3e01f7ba522a6acdcb87."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-10",
    "at": "2026-11-11T04:07:58.012Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-10",
    "at": "2026-11-11T04:13:51.581Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-10",
    "at": "2026-11-11T04:20:22.108Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-10",
    "at": "2026-11-11T04:20:22.824Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-10",
    "at": "2026-11-11T04:41:04.167Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":367,\"borradas\":13,\"total\":380,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/memoria-tickets.ts\",\"packages/engine/src/memory.ts\",\"packages/mcp/src/tools.ts\",\"tests/memoria-tickets.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-10",
    "at": "2026-11-11T04:45:14.827Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-10",
    "at": "2026-11-11T04:45:49.963Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-10",
    "at": "2026-11-11T04:45:56.007Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-10",
    "at": "2026-11-11T04:46:03.507Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-10",
    "at": "2026-11-11T04:46:08.572Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-10",
    "at": "2026-11-11T04:47:05.239Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"quote\":\"Ratifico, cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"D-006\",\"EVENT-009\",\"EVENT-011\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-10",
    "at": "2026-11-11T04:47:23.194Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-10",
    "at": "2026-11-11T04:47:23.584Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-10",
    "at": "2026-11-11T04:47:40.035Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-10",
    "at": "2026-11-11T04:47:40.256Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-10",
    "at": "2026-11-11T04:47:56.440Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
