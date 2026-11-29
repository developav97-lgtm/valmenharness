---
schema_version: 2
id: FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129
title: Plan de tramos calibrado con fases.jsonl, con duración, costo y --json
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
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129

## Solicitud original

Parte del sprint: El plan de tramos se calibra con fases.jsonl y muestra la duración y el costo estimados, con salida --json. El relevo se vuelve un comando que escribe y lee el estado del tramo desde el registro.
- R-TRAMO-003: La estimación DEBE calibrarse con `fases.jsonl` cuando hay datos
- R-TRAMO-004: El plan de tramos DEBE listar por tramo sus tickets, su duración y su costo estimados, y DEBERÍA ofrecer `--json`
Depende de: FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La estimación DEBE calibrarse con `fases.jsonl` cuando hay datos El plan de tramos DEBE listar por tramo sus tickets, su duración y su costo estimados, y DEBERÍA ofrecer `--json`
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: completar `valmen journey plan --project <id> --feature <slug> --tramos` (hecho en FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129) con R-TRAMO-003 y R-TRAMO-004: la estimación por ticket se calibra por tipo con lo medido en `.valmen/journeys/fases.jsonl` (sin datos del tipo, valor por defecto declarado y marcado «no calibrado»); cada tramo muestra sus tickets, su duración y su costo estimados; `--json` imprime el plan como JSON; y el plan se guarda en `.valmen/journeys/<JOR>/tramos.json`. Fuera: que el relevo o la vista lean `tramos.json` (el relevo hoy recalcula el plan, `packages/engine/src/journey-relevo.ts:301`), y la medición del consumo del orquestador (R-CONS-001, ticket FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129).
- Usuario o rol afectado: el PO o la sesión administradora que planea una feature grande antes de lanzar los tramos, y el relevo y la vista que leerán `tramos.json`.
- Comportamiento actual: `--tramos` estima 25 000 tokens por ticket para todos (`packages/engine/src/journey-tramos.ts:18`, usado en `:301`), no muestra duración ni costo, imprime solo texto con la última línea «Estimación sin calibrar…» (`journey-tramos.ts:306-321`), no acepta `--json` (`packages/cli/src/commands.ts:4580-4602`) y no escribe nada (prueba `tests/journey-tramos.test.ts:267-275`).
- Comportamiento esperado: con filas medidas de un tipo en `fases.jsonl`, los tickets de ese tipo se estiman con lo medido; un tipo sin filas usa el valor por defecto y la salida nombra los tramos estimados sin calibración; cada línea «Tramo N: …» conserva su prefijo y suma la duración y el costo estimados; `--json` devuelve cada tramo con tickets, olas, tokens, duración, costo y calibración; y con la jornada indicada el mismo JSON queda en `.valmen/journeys/<JOR>/tramos.json`. Sin `--tramos`, `journey plan` no cambia.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): capacidad que falta, comprobada leyendo el código del worktree. (1) La estimación es una constante única: `TOKENS_POR_TICKET_POR_DEFECTO = 25000` (`packages/engine/src/journey-tramos.ts:18`) entra como `tokensPorTicket` en `partirEnTramos` (`journey-tramos.ts:91-96`, `:206`, `:255`) y `planDeTramosDeFeature` la pasa fija (`journey-tramos.ts:301`); `Tramo` no tiene duración ni costo (`journey-tramos.ts:39-44`). (2) `fases.jsonl` **no guarda tokens ni líneas**: la fila `journey-phase` trae `ticketId`, `fase`, `duracionMs`, `costeUsd` y `medicion` (`packages/engine/src/journey-phases.ts:33-61`, leída por `leerFases` en `:131`); la fila `journey-phase-transcript` solo guarda la referencia a la transcripción del subagente (`packages/engine/src/phase-transcripts.ts:10-11,27`), cuyos números quedan en `## Consumo de IA` del ticket (`input_tokens`, `output_tokens`, `total_tokens`, `estimated_cost_usd`; lector `readTicket` en `packages/engine/src/tickets.ts:254`). (3) En el registro real hay 80 filas `journey-phase` (99 de FEATURE, 12 de IMPROVEMENT, 10 de BUGFIX contando marcas); `costeUsd` es `null` en todas y solo 24 son `medida` (comprobado con un recorrido de `.valmen/journeys/fases.jsonl`). (4) El tipo sale del frontmatter `type` del ticket; las líneas previstas, de `- Tamaño previsto:` (parser privado `lineasPrevistas`, `packages/engine/src/revision-previa.ts:160`) o de `estimated_lines`/`estimated_criteria` del grafo (`packages/core/src/feature.ts:211-215`). (5) Ya existe una mediana por tipo para costos de cierres (`packages/engine/src/budget.ts:262` privada, `learnTypicalCosts` en `:277`), sobre `estimated_cost_usd`. (6) `--tramos` solo admite los tres topes y devuelve `.texto` (`packages/cli/src/commands.ts:4580-4602`); la ayuda está en `packages/cli/src/main.ts:290`. (7) La carpeta `.valmen/journeys/<JOR>/` ya la usa el relevo (`journey-relevo.ts:150-151`) con `atomicWrite` (`:403`) y valida la jornada con `JOURNEY_ID_RE` y `readJourneys` (`:116-123`).
- Hipótesis pendientes: (H1) Qué «tokens» calibra R-TRAMO-003. Los medidos son de los subagentes: en tickets cerrados con transcripción, `input_tokens + output_tokens` ronda 120 k–190 k por fase y `total_tokens` (con caché leída) 1,6 M–15 M por ticket (p. ej. FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113, `## Consumo de IA`). Usarlos contra el tope de 350 k dejaría un ticket por tramo, y el tope protege el contexto de la sesión orquestadora (`.valmen/features/orquestacion-tramos/feature.md:14`), cuyo consumo aún no se mide (`docs/propuesta-orquestacion-tramos-20261129.md:96`). Propuesta para el plan, a registrar con `valmen agent-decision`: los tokens del tope siguen siendo los del orquestador por ticket (valor por defecto, marcado sin calibrar hasta que exista R-CONS-001), y el costo del tramo son los tokens de subagentes (entrada + salida, sin la caché leída) y los USD cuando el registro los trae, calibrados por tipo. (H2) Cómo se calibra «por línea y por criterio»: mediana por tipo del valor medido dividido por las líneas previstas del ticket medido, aplicada a `estimated_lines` del ticket a estimar; si falta la línea, la misma razón por criterio; un ticket medido sin ninguno de los dos no entra en la muestra. (H3) Qué es «hay datos»: al menos una fila `journey-phase` con `medicion: "medida"` y `duracionMs > 0` de un ticket de ese tipo cuyo archivo existe. (H4) De qué jornada es `<JOR>`: `--tramos` hoy no escribe y la prueba `tests/journey-tramos.test.ts:267-275` exige que el proyecto quede igual; se propone una bandera `--journey <JOR>` que, solo cuando está, escribe `tramos.json` en esa jornada ya existente, para no cambiar el comportamiento que describe esa prueba.
- Consumidores afectados: `journeyPlanCommand` (`packages/cli/src/commands.ts:4580-4602`) y su ayuda (`packages/cli/src/main.ts:290`); `planDeTramosDeFeature` y `renderPlanDeTramos` (`packages/engine/src/journey-tramos.ts:269,306`); el relevo, que llama a `planDeTramosDeFeature` y copia solo `tickets`, `olas`, `tokens` y `sprints` de cada tramo (`packages/engine/src/journey-relevo.ts:99-108,301-330`), así que los campos nuevos no cambian su `tramo-N.json`; las pruebas `tests/journey-tramos.test.ts` (parser de línea `:197` sobre el prefijo «Tramo N: X tickets, Y olas, Z tokens», `partirEnTramos` con `tokensPorTicket` en `:58-62`, C14 en `:267-275`) y las de relevo (`tests/journey-relevo.test.ts`, topes en `:45`); la herramienta MCP `armar_jornada` no se toca.
- Archivos y flujo investigados: `packages/cli/src/commands.ts:4565-4640` → `packages/engine/src/journey-tramos.ts:1-321` → `packages/engine/src/journey-phases.ts:33-131` y `packages/engine/src/phase-transcripts.ts:1-40`; `packages/engine/src/tickets.ts:254`; `packages/engine/src/budget.ts:236-330`; `packages/engine/src/revision-previa.ts:157-167`; `packages/core/src/feature.ts:200-216`; `packages/engine/src/journey-relevo.ts:95-151,290-330,380-405`; `tests/journey-tramos.test.ts:190-275`; `.valmen/features/orquestacion-tramos/spec/t1-plan/spec.md` (nombra `packages/engine/src/fases.ts`, que no existe: el módulo real es `journey-phases.ts`); `.valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md`. Memoria consultada (`valmen memory search`): sin precedente de calibración de tramos; AP-003, AP-009, AP-012 a AP-014 tratan otros temas.
- Riesgos y compatibilidad: (R1) La prueba C14 existente (`tests/journey-tramos.test.ts:267-275`) exige que `--tramos` no escriba nada: escribir `tramos.json` sin opt-in la rompería; con `--journey` opcional se conserva. (R2) El prefijo de la línea de tramo lo parsea `tests/journey-tramos.test.ts:197`: duración y costo se añaden después de «Z tokens estimados», sin reordenar. (R3) `partirEnTramos` lo llaman las pruebas con `tokensPorTicket` numérico: la estimación por ticket entra como parámetro opcional y el valor uniforme queda de respaldo. (R4) Con pocos datos (24 filas medidas, `costeUsd` siempre `null`) la calibración será casi toda «no calibrada»: la salida debe decirlo, no inventar números (USD `null`, no cero). (R5) Leer el ticket de cada medido cuesta un `readTicket` por ticket de la muestra: acotado al registro local, sin red. (R6) `fases.jsonl` es append-only y solo se lee.
- Impactos de sync, migración, Docker o despliegue: ninguno; es lectura de `fases.jsonl` y de tickets, una bandera del CLI y un archivo derivado en `.valmen/journeys/<JOR>/`, sin sincronización, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código del motor y del CLI y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente que el plan aplica: D-001 (el tope sigue en tokens del orquestador, sin calibrar; el costo son tokens de subagentes y USD calibrados por tipo), D-002 (mediana por tipo por línea, por criterio de respaldo), D-003 (qué fila cuenta como dato), D-004 (`--journey <JOR>` opcional escribe `tramos.json`).
- Modo: harness completo (funcionalidad nueva que toca motor y CLI, parte de la feature orquestacion-tramos).
- Alcance: R-TRAMO-003 y R-TRAMO-004. Fuera: que el relevo o la vista lean `tramos.json`, la medición del consumo del orquestador (FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129) y cualquier cambio a `armarJornada` o a `armar_jornada`.
- Pruebas existentes: ninguna cambia de comportamiento. `tests/journey-tramos.test.ts` (prefijo de línea en `:197`, `partirEnTramos` con `tokensPorTicket` en `:58-62`, C14 «sin cambios» en `:267-275`) y `tests/journey-relevo.test.ts` (archivos de la carpeta de la jornada en `:317,323`) se corren sin editar como regresión (C15, C16). No hay versiones de skills fijadas en pruebas que este cambio toque.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/journey-tramos-calibracion.test.ts` con un caso por criterio C1–C14 (la función pura `calibrarPorTipo` con muestras sintéticas, y el comando `journeyPlanCommand` sobre un proyecto de prueba con `fases.jsonl`, tickets medidos con `## Consumo de IA` y `- Tamaño previsto:`, armado como en `tests/journey-tramos.test.ts`), y verlas fallar con `npx vitest run tests/journey-tramos-calibracion.test.ts`. (C1–C14)
  2. Exportar `lineasPrevistas` de `packages/engine/src/revision-previa.ts:160` sin cambiar su cuerpo. Crear `packages/engine/src/journey-tramos-calibracion.ts` con: `ESTIMACION_POR_DEFECTO = { duracionMsPorLinea: 2000, tokensSubagentesPorLinea: 1000, lineasPorCriterio: 30, lineasPorTicket: 400 }`; `leerMuestrasDeCalibracion(paths, root)` que toma de `leerFases` (`packages/engine/src/journey-phases.ts:131`) las filas `medicion: "medida"` con `duracionMs > 0` (D-003), suma la duración por ticket, lee cada ticket con `readTicket` (`packages/engine/src/tickets.ts:254`) para su `type`, sus líneas (`lineasPrevistas` de `## Plan`), sus criterios (renglones `- [ ]`/`- [x]` de `## Criterios de aceptación`), sus tokens de subagentes (suma de `input_tokens + output_tokens` de las entradas de `## Consumo de IA` con ambos números) y sus USD (suma de `estimated_cost_usd`, solo si ninguna entrada es `null`); y la función pura `calibrarPorTipo(muestras)` que devuelve por tipo la mediana por línea y por criterio de duración, tokens de subagentes y USD, con el número de muestras (D-002); y `estimacionDeTicket(calibracion, { type, estimatedLines, estimatedCriteria })` que usa líneas, si no criterios × razón por criterio, si no `lineasPorTicket`, y marca `calibrado: false` cuando el tipo no tiene muestra (valores por defecto; USD `null`). (C1, C2, C3, C4, C6, C7)
  3. En `packages/engine/src/journey-tramos.ts`: `Tramo` (`:39-44`) suma `duracionMs`, `tokensSubagentes`, `costeUsd: number | null` y `calibrado`; `partirEnTramos` (`:91-96`) acepta `estimaciones?: ReadonlyMap<string, EstimacionDeTicket>` y suma por tramo (sin la entrada, cero y `calibrado: false`), sin cambiar el empaquetado ni `tokensPorTicket` (D-001); `planDeTramosDeFeature` (`:269-304`) toma `type` del ticket (o del prefijo del id si no hay archivo) y `estimatedLines`/`estimatedCriteria` de `readDecomposition`, calibra con el paso 2 y devuelve también `json`; `renderPlanDeTramos` (`:306-321`) añade tras «Z tokens estimados» la duración («duración ≈ H h M min») y el costo («costo ≈ N tokens de subagentes, USD X | USD sin dato»), una línea «Estimados sin calibración: tramos a, b (tipos sin mediciones: T)» cuando hay, y cambia la última línea por «Tokens del tope: 25000 por ticket, sin calibrar: el consumo del orquestador todavía no se mide.»; `planDeTramosAJson` arma `{ esquema: 1, feature, total, tramos: [{ numero, tickets, olas, tokens, duracionMs, tokensSubagentes, costeUsd, calibrado, sprints }], avisos, calibracion }`; `guardarPlanDeTramos(project, journeyId, json)` valida `JOURNEY_ID_RE` y que la jornada exista con `readJourneys` (como `packages/engine/src/journey-relevo.ts:116-123`) y escribe con `atomicWrite` en `.valmen/journeys/<JOR>/tramos.json`. Exportar el módulo nuevo en `packages/engine/src/index.ts`. (C5, C8, C9, C10, C11, C12, C13, C14)
  4. En `journeyPlanCommand` (`packages/cli/src/commands.ts:4580-4602`): con `--tramos`, `--json` devuelve el JSON en vez del texto; `--journey <JOR>` guarda `tramos.json` (si la jornada no es válida o no existe, código de esquema y nada escrito) y el texto dice «Plan guardado en .valmen/journeys/<JOR>/tramos.json.»; sin `--journey` no se escribe nada. Añadir `[--json] [--journey <JOR>]` a la línea de `packages/cli/src/main.ts:290`. (C11, C12, C13, C14)
  5. Verde y regresión: `npx vitest run tests/journey-tramos-calibracion.test.ts`, `npx vitest run tests/journey-tramos.test.ts`, `npx vitest run tests/journey-relevo.test.ts` y `npx tsc -b` sin errores; refactorizar con las pruebas en verde. (C1–C17)
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en `false`).
- Tamaño previsto: unas 560 líneas (230 de producción, 330 de pruebas), 17 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; `tramos.json` es un archivo derivado que solo existe si se pidió `--journey` y se borra sin perder historial; `fases.jsonl` y los tickets solo se leen.

### Enmienda E-001 (2026-11-29)

- Motivo: C17 se verificaba con npx tsc -b, que falla por errores de tipos preexistentes en pruebas ajenas a este ticket (tests/comando-unico-ngtest.test.ts:75, tests/gate-reuso-arbol.test.ts:152, tests/verificador-pantallas.test.ts:177), ya rojos antes de la corrida.

C17 se verifica con npx tsc --build tsconfig.build.json (la compilación de producción, que cubre todo el código que este ticket cambia) en lugar de npx tsc -b; los tipos de la prueba nueva los comprueba vitest al correrla. Los errores preexistentes de tsc -b quedan fuera del alcance y se reportan al PO.

## Criterios de aceptación

- [x] C1 R-TRAMO-003: con filas medidas de FEATURE en `fases.jsonl`, la duración estimada de un ticket FEATURE es la mediana de milisegundos por línea de la muestra por sus `estimated_lines`
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C2 R-TRAMO-003: con muestra de FEATURE, el costo en tokens de subagentes de un ticket FEATURE es la mediana de entrada más salida por línea por sus `estimated_lines`
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C3 R-TRAMO-003: un ticket sin `estimated_lines` se estima con la razón por criterio por sus `estimated_criteria`
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C4 R-TRAMO-003: con un `fases.jsonl` sin filas de BUGFIX, un ticket BUGFIX se estima con los valores por defecto declarados
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C5 R-TRAMO-003: la salida nombra los tramos que se estimaron sin calibración
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C6 R-TRAMO-003: una fila `journey-phase` declarada con `duracionMs` 0 no cuenta como dato del tipo
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C7 R-TRAMO-003: sin USD en la muestra, el costo en USD del tramo sale `null` en el JSON
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C8 R-TRAMO-003: la salida dice que los tokens del tope son la estimación del orquestador sin calibrar
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C9 R-TRAMO-004: cada línea «Tramo N:» conserva el prefijo «X tickets, Y olas, Z tokens» y muestra la duración estimada
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C10 R-TRAMO-004: cada línea «Tramo N:» muestra el costo estimado
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C11 R-TRAMO-004: `journey plan --tramos --json` imprime un JSON con cada tramo y sus tickets, olas, tokens, duración y costo estimados
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C12 R-TRAMO-004: `journey plan --tramos --journey <JOR>` deja en `.valmen/journeys/<JOR>/tramos.json` el mismo JSON
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C13 R-TRAMO-004: `--journey` con una jornada que no existe sale con el código de esquema
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C14 R-TRAMO-004: `--journey` con una jornada que no existe no escribe `tramos.json`
  <!-- test: npx vitest run tests/journey-tramos-calibracion.test.ts -->
- [x] C15 R-TRAMO-004: las pruebas existentes de `journey plan --tramos` pasan sin editarse
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C16 R-TRAMO-004: las pruebas existentes de `journey relevo` pasan sin editarse
  <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C17 R-TRAMO-004: el monorepo compila sin errores de tipos
  <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "journey plan rechaza --json y --journey porque la tabla de banderas no los declara",
    "status": "closed",
    "severity": "high",
    "actual": "valmen journey plan --project valmen-harness --feature orquestacion-tramos --tramos --json sale con 'La bandera --json no existe para journey plan'; la suite final en 20ca0a66 deja en rojo tests/cli-tabla-comandos.test.ts C6 y R-MSG-003 (USAGE documenta journey plan --json y --journey).",
    "expected": "journey plan acepta --json (booleana) y --journey (con valor) y cli-tabla-comandos pasa",
    "evidence": [
      "EVIDENCE-003"
    ],
    "affected_files": [
      "packages/cli/src/command-table.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
    "title": "La suite del sprint S2 quedó en rojo",
    "status": "closed",
    "severity": "normal",
    "actual": "npx vitest run: 4 fallos de 6412. cli-tabla-comandos C6 y R-MSG-003 los causó CALIBRACION (corregido en 9982a554). qa-agent y qa-por-politica ya fallaban en la base 2f5eeab7, antes de la corrida.",
    "expected": "La suite completa del sprint S2 en verde",
    "evidence": [
      "EVIDENCE-001"
    ],
    "affected_files": [],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Hecho según el plan aprobado: pruebas primero en rojo (`tests/journey-tramos-calibracion.test.ts`, 14 en rojo), luego verde.
- `packages/engine/src/journey-tramos-calibracion.ts` (nuevo): `ESTIMACION_POR_DEFECTO`, `leerMuestrasDeCalibracion` (filas `medida` con `duracionMs > 0`, D-003), `calibrarPorTipo` (mediana por línea y por criterio, D-002) y `estimacionDeTicket`.
- `packages/engine/src/journey-tramos.ts`: `Tramo` suma duración, tokens de subagentes, USD y `calibrado`; `planDeTramosDeFeature` calibra y devuelve `json`; render con duración, costo, tramos sin calibración y la línea del tope; `planDeTramosAJson` y `guardarPlanDeTramos` (D-004). El empaquetado y `tokensPorTicket` no cambian (D-001).
- `packages/engine/src/revision-previa.ts`: `lineasPrevistas` exportada sin cambiar su cuerpo. `packages/engine/src/index.ts` exporta el módulo nuevo.
- `packages/cli/src/commands.ts` y `main.ts`: `journey plan --tramos` acepta `--json` y `--journey <JOR>` (`main.ts` reformateado con prettier, reflujo de líneas ajeno al cambio).
- Hallazgo: `npx tsc -b` falla por errores que ya existían en otras pruebas (`tests/comando-unico-ngtest.test.ts`, `tests/gate-reuso-arbol.test.ts`, `tests/journey-relevo.test.ts`, `tests/verificador-pantallas.test.ts`); el código del cambio y su prueba compilan sin errores, así que C17 queda sin marcar.

## Pruebas

Directorio: raíz del repositorio. Sin requisitos de ambiente.
- `npx vitest run tests/journey-tramos-calibracion.test.ts` — esperado: 15 pruebas en verde.
- `npx vitest run tests/journey-tramos.test.ts` y `npx vitest run tests/journey-relevo.test.ts` — esperado: en verde sin editarlas.
- `npx vitest run tests/formato-prettier.test.ts` — esperado: en verde.
- `npx tsc -b` — esperado: sin errores; hoy falla solo por los errores previos de otras pruebas listados arriba.
- Manual: `node packages/cli/dist/main.js journey plan --project <id> --feature <slug> --tramos --json` imprime el plan; con `--journey <JOR>` deja `.valmen/journeys/<JOR>/tramos.json`.

- Resultado del PO: cambios pedidos. La suite final en 20ca0a66 y el CLI real muestran que journey plan rechaza --json y --journey (POINT-001); se aplica la misma decisión del PO para los rojos de la corrida, «Reabrir con QA (Recomendado)» (AskUserQuestion, 2026-11-29).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:abf2f7a168c3e673317e9c5b13113603feebf44c0f2b0895bcf1039abb8b3267",
    "environment": "local, checkout principal, suite completa y CLI real",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "Solo la suite completa y el CLI real; las pruebas del responsable quedan tras la corrección"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:5e106968ebf044e00415612e5d3cf499d58857f2f0b1ca7244d7d42c74ae66d3",
    "environment": "local, checkout principal: contrato de Pruebas, E2E por CLI y suite completa en 9aa86173",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-004",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de orquestacion-tramos en rojo: `npx vitest run` — npx vitest run: 4 fallos de 6412. cli-tabla-comandos C6 y R-MSG-003 los causó CALIBRACION (corregido en 9982a554). qa-agent y qa-por-politica ya fallaban en la base 2f5eeab7, antes de la corrida.",
    "reference": "commit:20ca0a669be056c64b333f7af37c0bd658c2885d",
    "point_id": "POINT-002"
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log",
    "reference": "commit:903f39afa2b9f8440203ff8f9da43f331d3fcb7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores",
    "reference": "worktree:sha256:5e106968ebf044e00415612e5d3cf499d58857f2f0b1ca7244d7d42c74ae66d3",
    "point_id": "POINT-001"
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores, tras 9982a554 y el BUGFIX.",
    "reference": "commit:9aa86173e5c29d6318efeab6cc7b3068f584a68d",
    "point_id": null
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-29",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  },
  {
    "id": "RETEST-002",
    "date": "2026-11-29",
    "point_id": "POINT-002",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-29",
    "technical_summary": "Plan de tramos calibrado con fases.jsonl, con duración, costo y --json; detalle en Plan e Implementación del ticket",
    "functional_summary": "Plan de tramos calibrado con fases.jsonl, con duración, costo y --json",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "none"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae460292270f253a7",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae460292270f253a7, leído de su transcripción. claude-opus-5-5: entrada 86, escritura de caché 160183, lectura de caché 4896854, salida 34029. El total incluye la caché leída.",
    "input_tokens": 160269,
    "output_tokens": 34029,
    "total_tokens": 5091152,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae460292270f253a7",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a83aabb497a01ccd0",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a83aabb497a01ccd0, leído de su transcripción. claude-sonnet-5-5: entrada 74, escritura de caché 159438, lectura de caché 4798592, salida 31886. El total incluye la caché leída.",
    "input_tokens": 159512,
    "output_tokens": 31886,
    "total_tokens": 4989990,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a83aabb497a01ccd0",
    "confidence": "high",
    "id": "CONSUMO-002"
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
    "date": "2026-11-29",
    "at": "2026-11-29T15:48:25.972Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T16:39:40.717Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:24.672Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué tokens calibra R-TRAMO-003 y cuáles cuentan contra el tope de 350 k?\",\"eleccion\":\"El tope sigue midiendo tokens del orquestador por ticket (25 000 por defecto, marcado sin calibrar hasta R-CONS-001); el costo del tramo son los tokens de subagentes (entrada + salida, sin caché leída) y los USD cuando el registro los trae, calibrados por tipo\",\"alternativas\":[\"calibrar el tope con los tokens de subagentes\",\"calibrar el tope con total_tokens incluida la caché\"],\"criterio\":\"El tope protege el contexto del orquestador y los tokens de subagentes (120 k-190 k por fase) dejarían un ticket por tramo; el consumo del orquestador aún no se mide\",\"fuente\":\".valmen/features/orquestacion-tramos/feature.md:14; docs/propuesta-orquestacion-tramos-20261129.md:96; packages/engine/src/journey-phases.ts:33-61\",\"reversion\":\"Cambiar en estimacionDeTicket la fuente de los tokens del tope; sin datos persistidos que migrar\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:25.221Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se calibra por línea y por criterio?\",\"eleccion\":\"Mediana por tipo del valor medido dividido por las líneas previstas del ticket medido, aplicada a estimated_lines; sin líneas, la razón por criterio aplicada a estimated_criteria; sin ninguno, 400 líneas por defecto\",\"alternativas\":[\"regresión lineal sobre líneas y criterios\",\"media aritmética\"],\"criterio\":\"La mediana ya es el estimador por tipo del motor y aguanta muestras chicas y valores extremos\",\"fuente\":\"packages/engine/src/budget.ts:262-277; packages/core/src/feature.ts:211-215\",\"reversion\":\"Reemplazar la función pura calibrarPorTipo; las pruebas fijan el contrato\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:25.717Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cuándo hay datos de un tipo en fases.jsonl?\",\"eleccion\":\"Hay datos si al menos un ticket de ese tipo, con archivo en el registro y líneas o criterios declarados, tiene una fila journey-phase con medicion medida y duracionMs mayor que cero\",\"alternativas\":[\"contar también las filas declaradas\",\"exigir un mínimo de muestras\"],\"criterio\":\"Una fila declarada trae duracionMs 0 y no mide nada; exigir mínimo dejaría todo sin calibrar con 24 filas medidas\",\"fuente\":\"packages/engine/src/journey-phases.ts:50,58; .valmen/journeys/fases.jsonl\",\"reversion\":\"Ajustar el filtro de la muestra en leerMuestrasDeCalibracion\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:26.202Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿De qué jornada es <JOR> en .valmen/journeys/<JOR>/tramos.json y cuándo se escribe?\",\"eleccion\":\"Bandera opcional --journey <JOR> de journey plan --tramos: solo con ella se escribe tramos.json en esa jornada ya existente; sin ella la vista previa no escribe nada\",\"alternativas\":[\"escribir siempre en la jornada del día\",\"crear una jornada nueva al planear\"],\"criterio\":\"La prueba C14 existente exige que --tramos deje el proyecto sin cambios y el plan se hace antes de que exista la jornada\",\"fuente\":\"tests/journey-tramos.test.ts:267-275; packages/engine/src/journey-relevo.ts:116-123,150-151\",\"reversion\":\"Quitar la bandera --journey; tramos.json es derivado y se borra sin perder historial\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:18.891Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T16:51:46.479Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:b67561dc23bc2102b2b16bf404fc7d75b70efd9686418f5ad822426c53724dba\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129-plan-1\",\"receiptStateHash\":\"sha256:a3f5dd16e5935f14e837805521cbc893fbd57329581d444aa4331c08eb25a8ab\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T16:51:47.054Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:b67561dc23bc2102b2b16bf404fc7d75b70efd9686418f5ad822426c53724dba."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T16:51:47.054Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T16:55:52.992Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T17:00:43.531Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"C17 se verificaba con npx tsc -b, que falla por errores de tipos preexistentes en pruebas ajenas a este ticket (tests/comando-unico-ngtest.test.ts:75, tests/gate-reuso-arbol.test.ts:152, tests/verificador-pantallas.test.ts:177), ya rojos antes de la corrida.\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:b67561dc23bc2102b2b16bf404fc7d75b70efd9686418f5ad822426c53724dba\",\"planHash\":\"sha256:3000aaf811725b15a6ed6bc3a1cc50c2d96674f3b0ad749d57f44f3872bb4695\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T17:03:15.199Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Cómo se verifica C17 si npx tsc -b falla por errores preexistentes ajenos al ticket?\",\"eleccion\":\"Con npx tsc --build tsconfig.build.json (enmienda E-001)\",\"alternativas\":[\"Eximir C17; abrir ticket para los errores ajenos antes de cerrar\"],\"criterio\":\"La compilación de producción cubre el código que cambia el ticket; los errores están en pruebas ajenas y ya fallaban en la base\",\"fuente\":\"DEL-20261129-001; tests/comando-unico-ngtest.test.ts:75\",\"reversion\":\"Revertir E-001 y volver la anotación a npx tsc -b\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T17:03:36.840Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:3000aaf811725b15a6ed6bc3a1cc50c2d96674f3b0ad749d57f44f3872bb4695\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129-plan-2\",\"receiptStateHash\":\"sha256:6fe1f1d32c705741184c1502ee583630736f3762283f6e07bc95b71ba7b0eef2\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T17:04:27.340Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T17:04:28.372Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":845,\"borradas\":32,\"total\":877,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-tramos-calibracion.ts\",\"packages/engine/src/journey-tramos.ts\",\"packages/engine/src/revision-previa.ts\",\"tests/journey-tramos-calibracion.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T17:18:54.708Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T17:18:55.297Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T17:18:55.795Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T17:18:56.285Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T17:18:56.765Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T17:18:57.238Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T17:19:15.470Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T17:19:16.002Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T17:19:16.514Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T17:19:26.465Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T17:19:49.566Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T17:19:49.815Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:51.205Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\",\"D-005\",\"EVENT-014\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:19.079Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:43.669Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:43.968Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:45.059Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:45.307Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:20.289Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:20.797Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:36.454Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:37.218Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:37.728Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:38.220Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:38.721Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:56.670Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:57.014Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:57.390Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:57.771Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:28.197Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:30.087Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
