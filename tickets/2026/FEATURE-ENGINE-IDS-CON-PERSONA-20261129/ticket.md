---
schema_version: 2
id: FEATURE-ENGINE-IDS-CON-PERSONA-20261129
title: Lecciones AP-persona-NNN y jornadas JOR-AAAAMMDD-persona con identidad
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
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-IDS-CON-PERSONA-20261129

## Solicitud original

Parte del sprint: Dueño e ids sin choques. Features y tickets aceptan owner, tomado del mapa modules o de whoami, y las lecciones y jornadas nuevas llevan la persona en el id. Los ids ya escritos se siguen leyendo igual.
- R-REG-001: Las lecciones nuevas DEBEN numerarse `AP-<persona>-NNN` cuando hay identidad
- R-REG-002: Las jornadas nuevas DEBEN llamarse `JOR-AAAAMMDD-<persona>` cuando hay identidad
Depende de: FEATURE-CLI-WHOAMI-ATRIBUCION-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Las lecciones nuevas DEBEN numerarse `AP-<persona>-NNN` cuando hay identidad Las jornadas nuevas DEBEN llamarse `JOR-AAAAMMDD-<persona>` cuando hay identidad
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la numeración de las lecciones de memoria (`AP-NNN`) y el nombre de las jornadas (`JOR-AAAAMMDD`) cuando hay identidad (`valmen whoami`, entregado en FEATURE-CLI-WHOAMI-ATRIBUCION-20261129). Cubre R-REG-001 y R-REG-002 de `.valmen/features/multi-desarrollador/spec/m3-registro/spec.md`. Fuera: `owner` de tickets (otro ticket del sprint), índice y `.gitattributes` (R-REG-003/004, ya integrados).
- Usuario o rol afectado: cada desarrollador de un monorepo compartido; hoy dos máquinas que guardan su primera lección el mismo día producen ambas `AP-001`, y dos que arman la jornada del día producen ambas `JOR-AAAAMMDD`: al unir ramas los ids chocan.
- Comportamiento actual: `saveLearning` numera `AP-<n+1>` contando todas las entradas del archivo; `jornadaDelDia` devuelve `JOR-<fecha>` sin persona y la segunda del día sigue con `-2`, `-3`.
- Comportamiento esperado: con identidad, la lección nueva es `AP-<persona>-NNN` (contador solo sobre las `AP-<persona>-` previas) y la jornada nueva es `JOR-AAAAMMDD-<persona>` (segunda del día y persona: `-2`, `-3`). Sin identidad, todo queda como hoy. Los ids ya escritos (`AP-NNN`, `JOR-AAAAMMDD`) se siguen leyendo y citando igual.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el id no lleva persona porque las dos fórmulas son globales. `packages/engine/src/memory.ts:417` arma `AP-${previos+1}` con `previos = parseMemory(...).length` (memory.ts:405-407), es decir, el contador es del archivo entero; `packages/engine/src/journey-advance.ts:89-91` (`jornadaDelDia`) es «la única fórmula del nombre» y no recibe persona. Además hay un obstáculo de lectura comprobado: `ENTRADA_RE` (memory.ts:67-68) solo acepta ids `[A-Za-z]{1,5}-?\d{1,4}`; un `### [AP-ana-001]` NO casa, así que `parseMemory`, `listLearnings` (learnings.ts:92) y el índice de memoria ignorarían la lección nueva. El motor no puede resolver la identidad: `resolverIdentidad` vive en `packages/cli/src/identidad.ts:61-77` y `@valmen/engine` no depende del CLI.
- Hipótesis pendientes: (1) el slug de `whoami` puede traer `.` (parte local de `ana.perez@…`, identidad.ts:70-71), que `ENTRADA_RE` y el id de jornada no admiten igual: se normaliza para el id (`.` a `-`) con una función única; se verifica en las pruebas. (2) Si `@valmen/cli` exporta `resolverIdentidad` para que lo use el MCP (`packages/mcp/package.json:27` ya depende del CLI): se comprueba al implementar; si no, se exporta. (3) Con identidad y una jornada legada `JOR-AAAAMMDD` abierta el mismo día, el plan decide: se sigue esa (no se parte un día en dos jornadas).
- Consumidores afectados: `saveLearning` (memory.ts:394) desde `packages/cli/src/commands.ts:1887` (`memory save`) y `packages/mcp/src/tools.ts:3260` (`guardar_aprendizaje`); lectores `parseMemory` (memory.ts:195-230), `listLearnings` (learnings.ts:92) y los cortes por `###\s+\[AP-` (learnings.ts:184, 207: casan `AP-ana-001`, sin cambio); `memory clasificar <AP-001>` (commands.ts:2126, main.ts:243) y el texto de la herramienta (tools.ts:1637). Jornadas: `jornadaDelDia`/`jornadasDelDia`/`jornadaParaPlanDelDia`/`jornadaVigente` en journey-advance.ts:89-165, usados por `journey-plan.ts:168-174`, `journey-wave.ts:288`, `commands.ts:3250-3254` y, vía `jornadaVigente`, por el servidor (`packages/server/src/agentes.ts:549-553`). Los validadores de `journey report/handoff` (`^JOR-[A-Za-z0-9][A-Za-z0-9._:-]{0,123}$`, journey-report.ts:16, journey-handoff.ts:35) ya aceptan `JOR-20261201-ana`. Pruebas existentes: `tests/memory.test.ts`, `tests/journeys.test.ts` y las `journey-*.test.ts` que fijan `JOR-AAAAMMDD`.
- Archivos y flujo investigados: memory.ts:60-75, 195-230, 380-440; learnings.ts:80-100, 184, 207, 260; journey-advance.ts:80-200; journey-plan.ts:160-200; commands.ts:1870-1890, 3235-3260; tools.ts:3245-3275; identidad.ts completo; spec m3-registro y m1-identidad. Flujo: CLI/MCP resuelven la persona con `resolverIdentidad` y se la pasan al motor (el motor no lee git); `saveLearning` y `jornadaDelDia` aceptan `persona` opcional; sin ella, comportamiento idéntico al actual.
- Riesgos y compatibilidad: (a) `jornadasDelDia` y `jornadaVigente` deben reconocer las jornadas `JOR-<día>-<persona>[-N]` y las legadas; si no, la vigente no se encuentra y se crearía una jornada duplicada (riesgo mayor: probar). (b) Ambigüedad de `-2`: con persona el sufijo numérico sigue a la persona; una persona llamada solo con dígitos podría confundirse y se acepta como caso límite. (c) El contador por persona cuenta solo `AP-<persona>-`, comparando la persona exacta (`ana` no cuenta `ana-b`). (d) Los ids antiguos no se reescriben (append-only). (e) Cambio solo de código de motor y CLI/MCP; sin datos ni formato de archivo nuevos.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin sync de datos, migración, contenedores ni despliegue; las entradas y jornadas ya escritas no se tocan).

## Plan

- Gate de plan y aprobación:
- Pasos ordenados:
  1. Prueba primero: crear `tests/ids-con-persona.test.ts` con una prueba en rojo por cada criterio C1–C14 (regla pedida) y, para los comandos tocados, las regresiones de C15 y C16 que ya existen (`tests/memory.test.ts`, `tests/aprendizajes.test.ts`, `tests/jornada-diaria.test.ts`, `tests/avance-jornada.test.ts`, `tests/jornada-preparacion.test.ts`); se observan en rojo antes de implementar (C1–C16).
  2. Módulo nuevo `packages/engine/src/persona-id.ts`: `slugDePersona(persona)` devuelve el slug apto para un id (minúsculas, todo lo que no sea `[a-z0-9]` pasa a `-`, sin guiones en los extremos; vacío si no queda nada) y se reexporta desde `packages/engine/src/index.ts`; es la única fórmula, la usan lecciones y jornadas (C6).
  3. `packages/engine/src/memory.ts`: ampliar `ENTRADA_RE` (línea 67-68) con una alternativa para `AP-<persona>-NNN` (`AP-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*-\d{3,4}`) conservando el grupo del id y el resto de ids; `NewLearning` gana `persona?: string`; `saveLearning` (línea 394), si el slug no es vacío, cuenta solo las entradas cuyo id casa `^AP-<slug>-\d+$` y arma `AP-<slug>-NNN`; sin persona deja la fórmula de la línea 417 intacta (C1–C6).
  4. `packages/engine/src/journey-advance.ts`: `jornadaDelDia(fecha, zona, persona?)` devuelve `JOR-AAAAMMDD-<slug>` con persona y `JOR-AAAAMMDD` sin ella (línea 89); nuevo `jornadaDelDiaDe(jornadas, fecha, zona, persona?)` elige el id del día: el de la persona si ya tiene jornada ese día, si no la legada `JOR-AAAAMMDD` si existe, si no la nueva de la persona; `jornadaVigente(project, ahora, persona?)` lo usa, y sin persona toma como «del día» cualquier `JOR-AAAAMMDD` o `JOR-AAAAMMDD-<algo>` (para el servidor, que no tiene identidad); `jornadasDelDia` y `jornadaParaPlanDelDia` quedan igual, porque el sufijo `-2`, `-3` ya sigue al id del día (C7–C12).
  5. Pasar `persona` por los consumidores del motor: `ArmarJornadaRequest` en `packages/engine/src/journey-plan.ts` (línea 168-174, usa `jornadaDelDiaDe`), `AvanzarJornadaRequest` en journey-advance.ts (línea 172-178) y la ola en `packages/engine/src/journey-wave.ts:288`; opcional en los tres, sin persona el comportamiento es el actual (C7–C14).
  6. `packages/cli/src/commands.ts`: `memory save` (línea 1887) y los comandos de jornada (`journey plan`, `journey advance`, línea 3250) resuelven la persona con `resolverIdentidad({ root })` (`packages/cli/src/identidad.ts`) y la pasan al motor; sin identidad no pasan nada. `packages/cli/src/index.ts` exporta `resolverIdentidad`; `packages/mcp/src/tools.ts:3260` (`guardar_aprendizaje`) la usa igual (C13, C14).
  7. Textos de ayuda: `packages/cli/src/main.ts:243` y `packages/mcp/src/tools.ts:420, 1637` mencionan `AP-<persona>-NNN` y `JOR-<AAAAMMDD>[-<persona>]` junto a los ids antiguos (C15).
  8. Correr los comandos de C1–C17, `npx tsc`, y documentar el contrato en `## Pruebas`.
- Impactos declarados:
  - sincronización: ninguno; no hay datos ya sincronizados ni clientes sin actualizar, y los ids antiguos se leen igual.
  - migración: ninguna; `AP-NNN` y `JOR-AAAAMMDD` ya escritos no se reescriben (append-only) y no hay orden de aplicación ni reversión de datos.
  - contenedores: ninguno; no hay imagen ni publicación, solo código del motor, CLI y MCP.
- Tamaño previsto: unas 330 líneas (100 de producción, 230 de pruebas), 17 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket con `git revert`; no hay migración ni datos que deshacer. Las lecciones y jornadas ya creadas con persona quedan como historial: con el código anterior, `AP-ana-001` no se indexaría, por lo que un rollback con entradas nuevas exige conservar la ampliación de `ENTRADA_RE`.

## Criterios de aceptación

- [x] C1: R-REG-001: `saveLearning` con la persona `ana` sobre un archivo vacío guarda `AP-ana-001`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C1" -->
- [x] C2: R-REG-001: la primera lección de `luis` es `AP-luis-001` aunque ya exista `AP-ana-001`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C2" -->
- [x] C3: R-REG-001: la segunda lección de `ana` es `AP-ana-002`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C3" -->
- [x] C4: R-REG-001: sin persona la lección se numera `AP-NNN` como antes
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C4" -->
- [x] C5: Una `AP-001` ya escrita se lista junto a una `AP-ana-001`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C5" -->
- [x] C6: La persona `ana.perez` guarda una lección legible con id `AP-ana-perez-001`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C6" -->
- [x] C7: R-REG-002: `jornadaDelDia` con la persona `ana` el 2026-12-01 devuelve `JOR-20261201-ana`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C7" -->
- [x] C8: R-REG-002: `jornadaDelDia` sin persona devuelve `JOR-20261201`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C8" -->
- [x] C9: R-REG-002: armar la jornada de `ana` el mismo día con la anterior cerrada crea `JOR-20261201-ana-2`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C9" -->
- [x] C10: `jornadaVigente` con persona devuelve la jornada de esa persona del día
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C10" -->
- [x] C11: `jornadaVigente` con persona sigue una `JOR-20261201` abierta cuando la persona no tiene jornada ese día
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C11" -->
- [x] C12: `jornadaVigente` sin persona encuentra una `JOR-20261201-ana` del día
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C12" -->
- [x] C13: `valmen memory save` con identidad de git `ana` guarda `AP-ana-001`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C13" -->
- [x] C14: `valmen journey plan` con identidad de git `ana` arma `JOR-AAAAMMDD-ana`
      <!-- test: npx vitest run tests/ids-con-persona.test.ts -t "C14" -->
- [x] C15: Las pruebas existentes de memoria siguen en verde sin editarlas
      <!-- test: npx vitest run tests/memory.test.ts tests/aprendizajes.test.ts -->
- [x] C16: Las pruebas existentes de jornadas siguen en verde sin editarlas
      <!-- test: npx vitest run tests/jornada-diaria.test.ts tests/avance-jornada.test.ts tests/jornada-preparacion.test.ts -->
- [x] C17: El monorepo compila sin errores de tipos
      <!-- test: npx tsc -->

## Puntos

```json
[]
```

## Implementación

Prueba primero: `tests/ids-con-persona.test.ts` (C1–C14) se observó en rojo (11 de 14 fallaban; C4, C8 y C11 ya describían el comportamiento actual) y quedó en verde.

- `packages/engine/src/persona-id.ts`: `slugDePersona`, única fórmula del slug; reexportada desde el índice del motor.
- `packages/engine/src/memory.ts`: `ENTRADA_RE` reconoce `[AP-<persona>-NNN]`; `NewLearning.persona`; `saveLearning` numera por persona. El parser conserva en minúsculas el slug de estos ids (`idDeEntrada`) para que `memory clasificar AP-ana-001` encuentre la entrada; el resto de ids sigue en mayúsculas.
- `packages/engine/src/journey-advance.ts`: `jornadaDelDia(fecha, zona, persona?)`, `jornadaDelDiaDe`, `jornadaVigente(project, ahora, persona?)`, `AvanzarJornadaRequest.persona`. Sin persona, «del día» es cualquier `JOR-AAAAMMDD[-algo]`.
- `journey-plan.ts` y `journey-wave.ts`: `persona` opcional.
- CLI: `memory save`, `journey plan`, `journey advance` y `journey ola` resuelven la persona con `resolverIdentidad`; MCP `guardar_aprendizaje` igual. Textos de ayuda actualizados.
- Decisión dentro del plan: el MCP `armar_jornada` no recibe la persona (el plan solo nombra `guardar_aprendizaje` para el MCP, y la prueba existente `jornada-diaria` espera `JOR-AAAAMMDD` sin editar); la persona entra por `valmen journey plan`.
- `tools.ts` quedó reformateado por prettier en dos descripciones ajenas (formato previo roto).

## Pruebas

Directorio: raíz del repositorio (worktree). Requisitos: Node 24, `npm ci`; antes de `npx tsc`, `npx tsc --build tsconfig.build.json` si `dist/` está viejo. Sin validaciones manuales.

- `npx vitest run tests/ids-con-persona.test.ts -t "C1"` … `-t "C14"` → 14 pruebas en verde (corridas juntas: 14/14).
- `npx vitest run tests/memory.test.ts tests/aprendizajes.test.ts` → 39/39 en verde.
- `npx vitest run tests/jornada-diaria.test.ts tests/avance-jornada.test.ts tests/jornada-preparacion.test.ts` → 40/40 en verde.
- `npx tsc` → sin errores.
- `npx prettier --check` sobre los archivos tocados → sin diferencias.

- Resultado del PO: Ratifico todo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/ids-con-persona.test.ts; suite completa 6832 en verde; E2E de la feature por CLI

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:a1b48a1352aac21e8485424df0a3e68206005ad6",
    "environment": "local, checkout principal de ValmenHarness (main)",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-10",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-10",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de multi-desarrollador en verde: `npx vitest run`",
    "reference": "commit:1138aa56da576300b8943c6bd7753f71e1ad05c7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-10",
    "kind": "x-e2e-sprint",
    "description": "E2E S2 por CLI en repo git de prueba: con modules {pos: carlos} un ticket POS nace con owner carlos y uno CAJA con owner ana.perez (whoami); memory save crea AP-ana-perez-001. El id JOR con persona no se probó aquí (exige binding del proyecto en ~/.valmen/bindings.local.yaml); lo cubre tests/ids-con-persona.test.ts",
    "reference": "commit:1138aa56da576300b8943c6bd7753f71e1ad05c7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-10",
    "kind": "x-e2e",
    "description": "E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001",
    "reference": "commit:5e470a48ec5142a4fc712f5d7d8d35e235323338",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run tests/ids-con-persona.test.ts; suite completa 6832 en verde; E2E de la feature por CLI",
    "reference": "worktree:sha256:bd53535ac8828516da164304d320285f740ad60acc760abf73ea11a4176986e8",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/commands.ts",
      "packages/cli/src/index.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-advance.ts",
      "packages/engine/src/journey-plan.ts",
      "packages/engine/src/journey-wave.ts",
      "packages/engine/src/memory.ts",
      "packages/engine/src/persona-id.ts",
      "packages/mcp/src/tools.ts",
      "tests/ids-con-persona.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-10 · compuerta plan · etapa plan · recibo GR-20261210-FEATURE-ENGINE-IDS-CON-PERSONA-20261129-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_09 (0,86), criterio_15 (0,86), criterio_16 (0,86), corresponde_a_la_investigacion (0,87), compatibilidad_hacia_atras (0,9)
  - autorización: POLITICA-POR-DEFECTO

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
    "date": "2026-12-10",
    "technical_summary": "Lecciones AP-persona-NNN y jornadas JOR-AAAAMMDD-persona; los ids viejos se leen igual",
    "functional_summary": "Dos personas ya no generan el mismo id",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: sin migración ni despliegue"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-ab7ed3f33594ab75e",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-ab7ed3f33594ab75e, leído de su transcripción. claude-sonnet-5-5: entrada 56, escritura de caché 97639, lectura de caché 2151582, salida 19252. El total incluye la caché leída.",
    "input_tokens": 97695,
    "output_tokens": 19252,
    "total_tokens": 2268529,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-ab7ed3f33594ab75e",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-aea618118025129cf",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-aea618118025129cf, leído de su transcripción. claude-sonnet-5-5: entrada 70, escritura de caché 107966, lectura de caché 3097819, salida 24815. El total incluye la caché leída.",
    "input_tokens": 108036,
    "output_tokens": 24815,
    "total_tokens": 3230670,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-aea618118025129cf",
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
    "at": "2026-11-29T15:55:39.166Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:39:43.149Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-11T02:41:31.139Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-11T02:44:45.969Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:68a5c0820d5ce88cb8b711f62d49aa3455af8793a9add7708a2553a727026912\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261210-FEATURE-ENGINE-IDS-CON-PERSONA-20261129-plan-1\",\"receiptStateHash\":\"sha256:9c355e4fb50610997e0130f2247d25f6d7c6ebc3c65f1f9992b02ccc4c38b5c4\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-11T02:44:46.390Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:68a5c0820d5ce88cb8b711f62d49aa3455af8793a9add7708a2553a727026912."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-11T02:44:46.390Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-11T02:45:06.095Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-11T02:49:28.034Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-11T02:49:56.150Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":404,\"borradas\":29,\"total\":433,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/cli/src/index.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-advance.ts\",\"packages/engine/src/journey-plan.ts\",\"packages/engine/src/journey-wave.ts\",\"packages/engine/src/memory.ts\",\"packages/engine/src/persona-id.ts\",\"packages/mcp/src/tools.ts\",\"tests/ids-con-persona.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-11T02:53:56.989Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-11T02:53:57.594Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-11T03:14:28.521Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:11.668Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Ratifico todo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:45.231Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:45.365Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:45.490Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:45.780Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:46.283Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:46.393Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:46.498Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:46.605Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:46.718Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
