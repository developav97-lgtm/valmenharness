---
schema_version: 2
id: FEATURE-ENGINE-IDS-CON-PERSONA-20261129
title: Lecciones AP-persona-NNN y jornadas JOR-AAAAMMDD-persona con identidad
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

- [ ] R-REG-001: Las lecciones nuevas DEBEN numerarse `AP-<persona>-NNN` cuando hay identidad
- [ ] R-REG-002: Las jornadas nuevas DEBEN llamarse `JOR-AAAAMMDD-<persona>` cuando hay identidad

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
  }
]
```
