---
schema_version: 2
id: FEATURE-ENGINE-RELEVO-TRAMO-20261129
title: journey relevo escribe el estado del tramo y lee el brief del siguiente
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
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-RELEVO-TRAMO-20261129

## Solicitud original

Parte del sprint: El plan de tramos se calibra con fases.jsonl y muestra la duración y el costo estimados, con salida --json. El relevo se vuelve un comando que escribe y lee el estado del tramo desde el registro.
- R-RELEVO-001: `journey relevo --escribir` DEBE generar el estado del tramo desde el registro
- R-RELEVO-002: El resumen del tramo DEBE reescribirse, no anexarse
- R-RELEVO-003: `journey relevo --leer` DEBE devolver el brief del tramo siguiente
Depende de: FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `journey relevo --escribir` DEBE generar el estado del tramo desde el registro El resumen del tramo DEBE reescribirse, no anexarse `journey relevo --leer` DEBE devolver el brief del tramo siguiente
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un subcomando nuevo `valmen journey relevo --journey <JOR> (--escribir | --leer) [--tramo <N>] [--project <id>]` en el motor y el CLI. `--escribir` junta del registro y de git el estado del tramo y lo deja en `.valmen/journeys/<JOR>/tramo-<N>.json` y `tramo-<N>.md`, reescritos en cada corrida; `--leer` devuelve el brief del tramo siguiente según el plan de tramos de la feature. Reemplaza el archivo de estado escrito a mano que describe `.valmen/skills/corrida-orquestada/referencias/relevo-y-retomar.md:7-11`. Fuera de alcance: retirar worktrees (FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129), el consumo del orquestador (FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129) y reescribir la skill (DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129).
- Usuario o rol afectado: la sesión orquestadora de una corrida por tramos y la sesión nueva que la releva; indirectamente el PO, que hoy depende de que el orquestador haya escrito bien el archivo a mano.
- Comportamiento actual: no existe `journey relevo` (`packages/cli/src/command-table.ts:350-385` no lo declara y `packages/cli/src/main.ts:2190-2232` no lo despacha). El relevo es texto que el orquestador escribe en `~/.valmen/corridas/<proyecto>-<JORNADA>.md`, fuera del repositorio, y que la sesión nueva lee entero (`relevo-y-retomar.md:9-11`); nada garantiza que refleje el registro ni que se reescriba en vez de crecer.
- Comportamiento esperado: R-RELEVO-001 `--escribir` genera el estado del tramo desde el registro (tickets cerrados, en `awaiting_user_tests`, bloqueados y pendientes; worktrees vivos con ruta y rama; decisiones del PO con su frase literal; decisiones del agente y lecciones `AP-…` del tramo), sin nada que salga de la conversación. R-RELEVO-002 una segunda escritura del mismo tramo reemplaza los dos archivos con el estado de ahora, sin apéndices por fecha. R-RELEVO-003 `--leer` devuelve el brief del tramo siguiente (cuál es, sus tickets del plan de tramos, lo heredado del anterior y los comandos con que arranca); si no hay tramo siguiente lo dice y sale con 0.

## Diagnóstico

Sin síntoma de defecto: es una capacidad nueva de la feature orquestacion-tramos (spec `.valmen/features/orquestacion-tramos/spec/t2-relevo/spec.md`). `buscar_memoria` («relevo estado del tramo journey…») no trae una causa raíz previa; el precedente es DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101 (`tickets/2026/DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101/ticket.md:58`), que dejó el relevo como texto a mano en la skill: este ticket lo vuelve comando.

- Causa comprobada (con `ruta:línea`):
  - Falta el comando: `journey` admite `plan, advance, next, brief, handoff, tests-guide, tests-result, report, notify-plans, approve-eligible, clear-stop, worktree, install-trigger` (`packages/cli/src/command-table.ts:350-385`) y el despacho es una cadena de ternarios por `rest[0]` (`packages/cli/src/main.ts:2190-2232`); no hay `relevo`.
  - El estado del relevo no tiene fuente en el registro: `relevo-y-retomar.md:9-10` lo define como «texto que escribe el orquestador, no un comando», en `~/.valmen/corridas/`, fuera del repositorio.
  - Cada dato que pide R-RELEVO-001 ya existe por separado y se puede leer sin la conversación:
    - Tickets de la jornada: `readJourneys` proyecta la última foto con `tickets[].ticketId` (`packages/engine/src/journeys.ts:213-245`); el estado de cada uno sale de su `ticket.md` con `findTicket` + `parseTicket` (como hace `packages/engine/src/journey-tramos.ts:269-273`). Los grupos: `closed`; `awaiting_user_tests` (y el resto de `ESTADOS_ENTREGADOS`, `packages/engine/src/dependencias.ts:17-20`, que se nombran con su estado); `blocked`; el resto, pendientes.
    - Worktrees vivos: `listarWorktreesDeGit` (`packages/engine/src/journey-wave.ts:248-266`) con `esWorktreeDelTicket` (`packages/engine/src/journey-wave.ts:211-229`) para atarlos a un ticket de la jornada; ya dan ruta y rama.
    - Decisiones del PO con su frase: la delegación guarda `quote` «tal como las dijo» (`packages/engine/src/delegation.ts:51-58`) y sus eventos `decision`/`stop` (`packages/engine/src/delegation.ts:61-72`) en `.valmen/delegations/<DEL>.jsonl`; las aprobaciones y ratificaciones de una persona van en el bloque `## Eventos` de cada ticket.
    - Decisiones del agente: eventos `agent-decision` del bloque `## Eventos` (`packages/engine/src/agent-decisions.ts:16-31`, `decisionesPorRatificar` en `:118`).
    - Lecciones: `listLearnings` lee `AP-…` con fecha y tickets de `.valmen/memory/aprendizajes.md` (`packages/engine/src/learnings.ts:53-100`).
  - El plan de tramos que pide R-RELEVO-003 existe pero solo se calcula al vuelo: `planDeTramosDeFeature` (`packages/engine/src/journey-tramos.ts:259-296`) devuelve la partición y no escribe nada, y **salta los tickets cerrados** (`journey-tramos.ts:272`). Por eso el número de un tramo no es estable entre llamadas: al cerrar los tickets del tramo 1, el plan recalculado renumera y el antiguo tramo 2 pasa a ser el 1.
  - La jornada no sabe de qué feature es: `JourneyRevisionInput` lleva tickets y ventanas, no feature (`packages/engine/src/journeys.ts:66-73`). La feature se deduce con `featurePorTicket` (`packages/engine/src/provenance.ts:97-119`) sobre los tickets de la jornada.
- Hipótesis pendientes (se resuelven en el plan con `valmen agent-decision`, ninguna irreversible):
  - H1 — Numeración estable del tramo: o se persiste en `tramo-<N>.json` el plan con que se escribió, o `planDeTramosDeFeature` admite incluir los cerrados para que la partición del grafo completo no renumere. La opción conservadora es la segunda más guardar el plan en el JSON, y `--leer` toma el tramo N+1 de ese plan guardado, quitando los tickets que ya cerraron.
  - H2 — Qué tramo escribe `--escribir` sin `--tramo`: el último escrito de la jornada, o 1 si no hay ninguno (no hay otro dato en el registro que lo diga).
  - H3 — Ventana «del tramo» para decisiones del agente y lecciones: desde el `escritoEn` del tramo anterior, o desde el alta de la jornada (`altaDeJornada`, `packages/engine/src/journeys.ts:247-254`) en el tramo 1.
  - H4 — Qué cuenta como «pendiente del PO»: planes en `planned` sin aprobación, paradas `stop` de la delegación abierta y decisiones del agente sin ratificar; se comprueba en el plan contra los eventos reales.
  - H5 — Jornada con tickets de dos features: `--leer` falla con el motivo en vez de elegir una.
- Consumidores afectados:
  - `packages/cli/src/command-table.ts:350-385` (declarar `relevo` con `--journey`, `--project`, `--tramo`, `--escribir`, `--leer`), `packages/cli/src/main.ts:2190-2232` (despacho) y la ayuda (`packages/cli/src/main.ts:289`), `packages/cli/src/commands.ts` (función del comando junto a `journeyPlanCommand`, `:4569`).
  - `packages/engine/src/index.ts:52` (exportar el módulo nuevo junto a `journey-tramos.js`) y `packages/engine/src/journey-tramos.ts` si H1 se resuelve con la opción de incluir cerrados (sin cambiar la salida actual de `journey plan --tramos`; prueba de regresión en `tests/journey-tramos.test.ts`).
  - Tickets que dependen de este en la feature: FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129, FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129 y DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129 (`.valmen/features/orquestacion-tramos/tickets.yaml:40-61`), que consumirán `tramo-<N>.json`; su forma se fija aquí.
- Archivos y flujo investigados: `packages/engine/src/journey-tramos.ts` (entero), `packages/engine/src/journeys.ts:30-300`, `packages/engine/src/journey-handoff.ts:1-60` (patrón de documento armado de solo lectura y guardado append-only en `.valmen/journeys/handoffs.jsonl`), `packages/engine/src/journey-wave.ts:105-266`, `packages/engine/src/delegation.ts:40-120`, `packages/engine/src/agent-decisions.ts:1-120`, `packages/engine/src/learnings.ts:40-100`, `packages/engine/src/provenance.ts:90-130`, `packages/engine/src/journey-brief.ts:35-55`, `packages/cli/src/command-table.ts:350-385`, `packages/cli/src/main.ts:2186-2232`, `packages/cli/src/commands.ts:4560-4600`, `.valmen/skills/corrida-orquestada/referencias/relevo-y-retomar.md`, `.valmen/journeys/` (hoy solo `events.jsonl`, `fases.jsonl`, `handoffs.jsonl`, `pasadas.jsonl`, `arbol-sucio.jsonl`).
- Riesgos y compatibilidad:
  - `tramo-<N>.{json,md}` es el único archivo del registro que se **reescribe** a propósito (R-RELEVO-002): no es un bloque append-only, y el historial sigue en los eventos y jsonl de siempre. Se escribe bajo `MutationLock` (como `journeys.ts:298`) y con escritura atómica (temporal + rename) para que un corte no deje un JSON a medias; un solo escritor, el orquestador.
  - La carpeta `.valmen/journeys/<JOR>/` convive con los jsonl de `.valmen/journeys/`; `readJourneyLines` solo lee `events.jsonl` (`journeys.ts:117-119`), así que no se rompe la lectura de jornadas.
  - `--escribir` no debe copiar contenido de secretos: el md cita ids, estados, rutas y frases del PO; se pasa por `scanSecrets` como hace `journey-handoff.ts:27`.
  - Git puede fallar (repositorio sin worktrees, sin git): `listarWorktreesDeGit` ya devuelve lista vacía y `aviso`; el relevo lo dice y no falla.
  - `journey plan --tramos` no cambia de salida; si se añade la opción de incluir cerrados, va con valor por defecto que conserva el comportamiento.
- Impactos de sync, migración, Docker o despliegue: ninguno — comando local del CLI que lee el registro y escribe dos archivos en `.valmen/journeys/<JOR>/`; sin sincronización, migraciones, contenedores ni despliegue.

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

- [ ] R-RELEVO-001: `journey relevo --escribir` DEBE generar el estado del tramo desde el registro
- [ ] R-RELEVO-002: El resumen del tramo DEBE reescribirse, no anexarse
- [ ] R-RELEVO-003: `journey relevo --leer` DEBE devolver el brief del tramo siguiente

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
    "at": "2026-11-29T15:48:26.195Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T16:08:50.396Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T16:10:36.728Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El artefacto da una causa concreta con referencias ruta:línea (falta el comando, sin fuente en el registro, numeración inestable por saltar cerrados) y lista los consumidores afectados con sus riesgos y compatibilidad. Ambas proposiciones están respaldadas.\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-RELEVO-TRAMO-20261129-analysis-1\",\"receiptStateHash\":\"sha256:b8691064bdbedec16b6f1a36d69647c8ac72425bbc0b84f2552f2c3fcb038273\"}"
  }
]
```
