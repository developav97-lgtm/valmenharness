---
schema_version: 2
id: FEATURE-ENGINE-RELEVO-TRAMO-20261129
title: journey relevo escribe el estado del tramo y lee el brief del siguiente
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

- Gate de plan y aprobación: pendiente — compuerta de plan con evaluador `cascade`; la aprobación es de la política por defecto o del PO, no del agente que planifica.
- Modo: harness completo (FEATURE de la feature orquestacion-tramos, comando nuevo en motor y CLI).
- Decisiones del agente que el plan aplica: D-001 (numeración estable con el plan guardado en el JSON), D-002 (tramo por defecto), D-003 (ventana del tramo), D-004 (pendientes del PO), D-005 (dos features → error), D-006 (dónde se lanza el error de D-005 y qué nombra). Las ratifica la persona antes de cerrar.
- Pasos ordenados:
  1. Prueba primero: `tests/journey-relevo.test.ts` con un proyecto de prueba (patrón de `tests/journey-tramos.test.ts:1-40` y `tests/helpers/fixtures.js`): jornada en `.valmen/journeys/events.jsonl`, feature con `tickets.yaml` de 4 tramos, tickets en `closed`, `awaiting_user_tests`, `blocked` y `planned`, una delegación con `quote`, una decisión `agent-decision`, una lección `AP-…` y un ejecutor de git falso para `worktree list --porcelain`. Para C14 el fixture suma una segunda feature (`.valmen/features/<slug-b>/tickets.yaml` con un ticket propio) y una segunda jornada en el mismo `events.jsonl` con un ticket de cada feature; la prueba corre `journeyRelevoCommand` con `--escribir` y con `--leer` sobre esa jornada y comprueba código de salida 6 (`EXIT_AMBIGUOUS`, `packages/core/src/errors.ts:21`), que el mensaje nombra los dos slugs con sus tickets y que no se escribió ningún `tramo-*.json`. Se corre y se ve en rojo (C1–C16).
  2. `packages/engine/src/journey-tramos.ts`: `OpcionesDePlanDeTramos` gana `incluirCerrados?: boolean` (por defecto `false`); `planDeTramosDeFeature` (`journey-tramos.ts:267`) deja de saltar los `closed` solo con esa opción (`journey-tramos.ts:281`). La salida de `journey plan --tramos` no cambia (C10, C16).
  3. `packages/engine/src/journey-relevo.ts` (nuevo), exportado en `packages/engine/src/index.ts:52`:
     - `featureDeLaJornada(project, journeyId)`, solo lectura: toma los `tickets[].ticketId` de la última foto de `readJourneys` (`journeys.ts:213-245`) y los cruza con `featurePorTicket(project.root)` (`provenance.ts:97-119`); con una sola feature devuelve su slug; con dos o más lanza `new TicketError("La jornada <JOR> mezcla tickets de varias features: <slug-a> (<ids>), <slug-b> (<ids>); el relevo no elige una.", EXIT_AMBIGUOUS)` (`packages/core/src/errors.ts:21,30-36`), con las features en orden alfabético y sus tickets; sin ninguna, `TicketError` que dice que la jornada no es de una feature. Es el único sitio donde vive el error de D-005 (C14).
     - `estadoDelTramo({ project, journeyId, tramo, git? })`, solo lectura: tickets de `readJourneys` agrupados por `workflow_status` (`closed`; `ESTADOS_ENTREGADOS` de `dependencias.ts:17`; `blocked`; el resto pendientes); worktrees con `listarWorktreesDeGit` + `esWorktreeDelTicket` (`journey-wave.ts:211-266`) y el `aviso` si git falla; decisiones del PO de la delegación abierta cuyo alcance es la feature (`quote` del `grant` y eventos `decision`); decisiones del agente (eventos `agent-decision`) y lecciones (`listLearnings`) con fecha dentro de la ventana de D-003; pendientes del PO según D-004; y el plan de la feature con `incluirCerrados` (D-001), con la feature que devuelve `featureDeLaJornada` antes de leer nada más, así que `--escribir` falla con el error de D-005 sin escribir archivos (C1, C3–C7, C14).
     - `renderResumenDelTramo(estado)`: el md con un apartado por grupo, sin fechas de anexado (C2, C8).
     - `escribirRelevo(...)`: bajo `MutationLock.run` (como `journeys.ts:298`), escribe `.valmen/journeys/<JOR>/tramo-<N>.json` y `.md` con temporal + `renameSync` (reemplazo, no anexado), pasa el md por `scanSecrets` y decide N con D-002 leyendo los `tramo-*.json` existentes (C1, C2, C8, C9).
     - `leerRelevo(...)` y `renderBriefDelTramo(...)`: primero llama a `featureDeLaJornada` —no confía en la feature guardada: una jornada a la que se sumó un ticket de otra feature después de escribir el tramo debe fallar igual, y el error sale antes que el de C15—; si el JSON guardado nombra otra feature, falla con `EXIT_AMBIGUOUS` nombrando las dos; luego toma el último `tramo-<N>.json` escrito y su `plan`; el tramo N+1 sin los tickets ya cerrados; lo heredado (pendientes del PO, worktrees vivos, lecciones) y los comandos de arranque: `valmen delegation status --delegation <DEL>`, `valmen resume --id <ID>` por worktree vivo, `valmen journey next --journey <JOR> --wave` y `valmen journey brief --id <ID>`; sin tramo siguiente, el mensaje y salida 0; sin tramo escrito, el error que pide `--escribir` (C10–C13, C15).
  4. CLI: `packages/cli/src/command-table.ts:350-385` declara `relevo: { conValor: ["--journey", "--project", "--tramo"], booleanas: ["--escribir", "--leer"] }`; `packages/cli/src/commands.ts` suma `journeyRelevoCommand` junto a `journeyPlanCommand` (`:4569`), que exige `--journey` y exactamente una de `--escribir`/`--leer` y valida `--tramo` como entero positivo; el `catch` con `toFailure` (patrón de `commands.ts:4646-4648`) traslada el `TicketError` de D-005 a su código 6 y su mensaje en las dos banderas; `packages/cli/src/main.ts:2190-2232` lo despacha y `main.ts:289` suma su línea de ayuda (C1, C9, C10, C13, C14).
  5. Verde y refactor: `npx vitest run tests/journey-relevo.test.ts tests/journey-tramos.test.ts`, `npx tsc -p tsconfig.build.json --noEmit` y `npm run build`; prueba funcional sobre esta jornada con `node packages/cli/dist/main.js journey relevo --journey <JOR> --escribir` en el worktree, sin commitear la carpeta generada (C1–C16).
- Impactos declarados: sincronización, migración y contenedores: ninguno (`sync_impact`, `migration_impact` y `docker_impact` en `false`); el cambio es un comando local que lee el registro y escribe dos archivos en `.valmen/journeys/<JOR>/`.
- Tamaño previsto: unas 700 líneas (320 de producción, 380 de pruebas), 16 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`, `.valmen/config.yaml:33`).
- Rollback (obligatorio): revertir el commit del ticket (el comando y la opción `incluirCerrados` desaparecen y `journey plan --tramos` sigue igual); las carpetas `.valmen/journeys/<JOR>/tramo-*` son generadas y se borran sin perder historial, que vive en los registros append-only.

### Enmienda E-001 (2026-11-29)

- Motivo: La suite completa (POINT-001) dejó en rojo tests/journey-ola-cli.test.ts C35: el subcomando relevo que agrega este plan cambia a propósito la lista de subcomandos de journey, y el plan no declaró esa prueba.

Prueba existente que cambia a propósito: tests/journey-ola-cli.test.ts, C35 («un subcomando de journey desconocido responde con la lista que incluye next y brief»), pasa a esperar la lista con relevo, en el orden que imprime el CLI. Solo cambia esa aserción.

## Criterios de aceptación

- [x] C1. R-RELEVO-001: `journey relevo --escribir` deja en `tramo-<N>.json` cada ticket de la jornada en su grupo: «cerrados, en awaiting_user_tests, bloqueados, pendientes»
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C2. R-RELEVO-001: el resumen `tramo-<N>.md` lista los mismos grupos de tickets que el JSON
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C3. R-RELEVO-001: el JSON trae cada worktree vivo de un ticket de la jornada con «ruta, rama»
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C4. R-RELEVO-001: el JSON trae las decisiones del PO con su frase literal, leída de la delegación
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C5. R-RELEVO-001: el JSON trae las decisiones del agente registradas dentro de la ventana del tramo (D-003)
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C6. R-RELEVO-001: el JSON trae las lecciones `AP-…` guardadas dentro de la ventana del tramo (D-003)
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C7. R-RELEVO-001: el JSON trae los pendientes del PO definidos en D-004
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C8. R-RELEVO-002: una segunda escritura del mismo tramo deja en el md solo el estado nuevo, sin apéndices por fecha
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C9. R-RELEVO-002: sin `--tramo`, `--escribir` reescribe el tramo que elige D-002
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C10. R-RELEVO-003: `journey relevo --leer` con el tramo 1 escrito y un plan de 4 tramos devuelve el brief del tramo 2 con sus tickets (D-001)
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C11. R-RELEVO-003: el brief trae lo heredado del tramo anterior: «pendientes del PO, worktrees vivos, lecciones»
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C12. R-RELEVO-003: el brief trae los comandos con que arranca el tramo siguiente
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C13. R-RELEVO-003: sin tramo siguiente, `--leer` sale con 0 diciendo que no hay tramo siguiente
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C14. `journey relevo --escribir` y `--leer` sobre una jornada con tickets de dos features salen con código 6 nombrando las dos features y sus tickets, sin escribir `tramo-*.json` (D-005, D-006)
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C15. `--leer` sin ningún tramo escrito falla pidiendo correr antes `--escribir`
      <!-- test: npx vitest run tests/journey-relevo.test.ts -->
- [x] C16. Regresión: `journey plan --tramos` mantiene su salida actual sin la opción de incluir cerrados
      <!-- test: npx vitest run tests/journey-tramos.test.ts -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "Suite S1 con journey-ola-cli C35 en rojo por el subcomando relevo",
    "status": "closed",
    "severity": "high",
    "actual": "tests/journey-ola-cli.test.ts C35 espera la lista 'plan, advance (solo --fase…' y recibe 'plan, relevo, …'. El plan no declaró esa prueba.",
    "expected": "Suite en verde, con la prueba declarada en el plan si cambia a propósito",
    "evidence": [
      "EVIDENCE-003"
    ],
    "affected_files": [
      "tests/journey-ola-cli.test.ts"
    ],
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

Modo: harness completo. Prueba primero: `tests/journey-relevo.test.ts` (24 casos) se vio en rojo antes de implementar.

- `packages/engine/src/journey-tramos.ts`: `OpcionesDePlanDeTramos.incluirCerrados` (por defecto `false`); la salida de `journey plan --tramos` no cambia (C16).
- `packages/engine/src/journey-relevo.ts` (nuevo, exportado en `index.ts`): `featureDeLaJornada` (único sitio del error de D-005/D-006, código 6), `estadoDelTramo`, `renderResumenDelTramo`, `escribirRelevo` (bajo `MutationLock`, `atomicWrite`, `scanSecrets`), `leerRelevo` y `renderBriefDelTramo`.
- CLI: `relevo` en `command-table.ts`, `journeyRelevoCommand` en `commands.ts`, despacho y ayuda en `main.ts`.
- Decisiones aplicadas tal como están en el plan (D-001 a D-006). Sin pruebas existentes modificadas ni en rojo.
- Prueba funcional sobre el registro real no corrida: el binding del proyecto apunta al checkout principal y `--escribir` escribiría ahí; la cubren las pruebas con un proyecto de prueba.

## Pruebas

- Directorio: raíz del repositorio (el worktree o el checkout con la rama integrada).
- Comandos: `npx vitest run tests/journey-relevo.test.ts` y `npx vitest run tests/journey-tramos.test.ts`.
- Resultado esperado: 24 y 18 pruebas en verde (C1–C15 y C16).
- Validación manual: sobre un proyecto con una jornada de una feature, `node packages/cli/dist/main.js journey relevo --journey <JOR> --escribir` crea `.valmen/journeys/<JOR>/tramo-<N>.json` y `.md`; `--leer` imprime el brief del tramo siguiente; una jornada con tickets de dos features sale con código 6.
- Ambiente: Node 24, `npm run build` hecho para usar el CLI de `dist`.

- Resultado del PO: cambios pedidos. La suite completa en 2e63a2a8 dejó en rojo pruebas existentes no declaradas en el plan (POINT-001); el PO eligió «Reabrir con QA (Recomendado)» (AskUserQuestion, 2026-11-29).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:b4db737a30f740679b68ce23c7ac69c66f494ba2877e5f41a8c28d728c340968",
    "environment": "local, checkout principal, suite completa npx vitest run",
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
      "Solo la suite completa; las pruebas del responsable quedan tras la corrección"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:95d6ab66de8888c8f6148a3e5f2a4765adf9432e1e28a7ca7cc9752ba2220460",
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
    "point_id": null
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
    "reference": "worktree:sha256:95d6ab66de8888c8f6148a3e5f2a4765adf9432e1e28a7ca7cc9752ba2220460",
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
    "technical_summary": "journey relevo escribe el estado del tramo y lee el brief del siguiente; detalle en Plan e Implementación del ticket",
    "functional_summary": "journey relevo escribe el estado del tramo y lee el brief del siguiente",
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
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aa37449ede3defcfd",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aa37449ede3defcfd, leído de su transcripción. claude-opus-5-5: entrada 84, escritura de caché 112494, lectura de caché 4808805, salida 26418. El total incluye la caché leída.",
    "input_tokens": 112578,
    "output_tokens": 26418,
    "total_tokens": 4947801,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aa37449ede3defcfd",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a9586d9bbff12aa57",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a9586d9bbff12aa57, leído de su transcripción. claude-opus-5-5: entrada 28, escritura de caché 64070, lectura de caché 1251137, salida 6714. El total incluye la caché leída.",
    "input_tokens": 64098,
    "output_tokens": 6714,
    "total_tokens": 1321949,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a9586d9bbff12aa57",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a132e9d8d131deade",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a132e9d8d131deade, leído de su transcripción. claude-sonnet-5-5: entrada 68, escritura de caché 154808, lectura de caché 4891147, salida 41998. El total incluye la caché leída.",
    "input_tokens": 154876,
    "output_tokens": 41998,
    "total_tokens": 5088021,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a132e9d8d131deade",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 4 tickets (FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129 ×108, FEATURE-ENGINE-RELEVO-TRAMO-20261129 ×93, FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129 ×63, BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129 ×22), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 108772790 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: orquestacion-tramos\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T16:11:21.680Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"H1: ¿cómo se numera de forma estable el tramo si el plan salta los cerrados?\",\"eleccion\":\"planDeTramosDeFeature admite incluirCerrados (por defecto false) y tramo-<N>.json guarda el plan con que se escribió; --leer toma el tramo N+1 de ese plan\",\"alternativas\":[\"recalcular el plan en cada --leer sin cerrados; numerar por orden de escritura\"],\"criterio\":\"con los cerrados fuera el plan renumera al cerrar el tramo 1; guardar el plan hace que --leer no dependa de lo que cerró después\",\"fuente\":\"packages/engine/src/journey-tramos.ts:272\",\"reversion\":\"quitar la opción incluirCerrados y el campo plan del JSON\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T16:11:22.209Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"H2: ¿qué tramo escribe --escribir sin --tramo?\",\"eleccion\":\"el último tramo escrito de la jornada, o el 1 si no hay ninguno\",\"alternativas\":[\"exigir --tramo siempre\"],\"criterio\":\"R-RELEVO-002 reescribe el mismo tramo; el registro no tiene otro dato que diga en qué tramo va la corrida\",\"fuente\":\".valmen/features/orquestacion-tramos/spec/t2-relevo/spec.md\",\"reversion\":\"volver obligatorio --tramo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T16:11:22.664Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"H3: ¿desde cuándo cuentan las decisiones del agente y las lecciones del tramo?\",\"eleccion\":\"desde el escritoEn del tramo anterior; en el tramo 1, desde el alta de la jornada (altaDeJornada)\",\"alternativas\":[\"todas las de los tickets de la jornada\"],\"criterio\":\"la spec dice del tramo; sin ventana el relevo repetiría las del tramo anterior\",\"fuente\":\"packages/engine/src/journeys.ts:247\",\"reversion\":\"listar todas las de los tickets de la jornada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T16:11:23.112Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"H4: ¿qué cuenta como pendiente del PO en el relevo?\",\"eleccion\":\"tickets en planned sin aprobación, paradas stop de la delegación abierta y decisiones o aprobaciones del agente sin ratificar (decisionesPorRatificar)\",\"alternativas\":[\"solo las paradas de la delegación\"],\"criterio\":\"son los tres altos que el AGENTS.md deja a una persona y que el registro ya guarda\",\"fuente\":\"packages/engine/src/agent-decisions.ts:118\",\"reversion\":\"reducir la lista a las paradas de la delegación\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T16:11:23.566Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"H5: ¿qué hace --leer si la jornada mezcla tickets de dos features?\",\"eleccion\":\"falla con el motivo y las features encontradas, sin elegir una\",\"alternativas\":[\"tomar la feature con más tickets\"],\"criterio\":\"opción conservadora: elegir a ciegas armaría el brief con el plan equivocado\",\"fuente\":\"packages/engine/src/provenance.ts:97\",\"reversion\":\"elegir la feature mayoritaria\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T16:15:30.157Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T16:19:26.146Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-RELEVO-TRAMO-20261129-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C7, la cobertura y la correspondencia con el diagnóstico quedan respaldadas. C14 no queda respaldada. El error de D-005 se coloca en `estadoDelTramo`, que usa `--escribir`. `leerRelevo` toma el plan guardado en el JSON y no vuelve a deducir la feature. Además, el fixture del paso 1 no incluye una jornada con dos features y el plan no dice que el error nombre las features. Con una proposición sin respaldo, la decisión es reject.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T16:20:45.777Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-006\",\"pregunta\":\"¿Dónde se lanza el error de D-005 y qué alcance tiene C14, si leerRelevo usa el plan guardado y no deduce la feature?\",\"eleccion\":\"una sola función featureDeLaJornada lanza TicketError con EXIT_AMBIGUOUS (6) nombrando las features y sus tickets; la llaman estadoDelTramo (--escribir) y leerRelevo (--leer) antes de leer o escribir nada; C14 cubre las dos banderas\",\"alternativas\":[\"dejar el error solo en --escribir y ajustar C14 a esa bandera; que --leer confíe en la feature guardada en tramo-<N>.json\"],\"criterio\":\"el revisor del plan-1 vio el error en estadoDelTramo mientras C14 lo pedía en --leer; deducir la feature en ambas evita un brief con el plan de otra feature si la jornada cambió después de escribir\",\"fuente\":\"packages/core/src/errors.ts:21\",\"reversion\":\"quitar la llamada en leerRelevo y reducir C14 a --escribir\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T16:24:49.242Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:2a423f56cefba9063fa5443d81010dbf0b12dafde5d89c9dbc37d09914932c1b\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-RELEVO-TRAMO-20261129-plan-2\",\"receiptStateHash\":\"sha256:2e31ca0a3c9fc81411acd9c71b49387b019377b00ebbf3ecc2a0fec21ae6da59\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T16:24:49.824Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:2a423f56cefba9063fa5443d81010dbf0b12dafde5d89c9dbc37d09914932c1b."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T16:24:49.824Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T16:25:08.439Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T16:32:32.997Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T16:33:48.497Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":986,\"borradas\":3,\"total\":989,\"tope\":900,\"pasaElTope\":true,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-relevo.ts\",\"packages/engine/src/journey-tramos.ts\",\"tests/journey-relevo.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T16:42:16.669Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:22.678Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:47.829Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:48.359Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:55.025Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T16:43:55.479Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T16:44:07.390Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"La suite completa (POINT-001) dejó en rojo tests/journey-ola-cli.test.ts C35: el subcomando relevo que agrega este plan cambia a propósito la lista de subcomandos de journey, y el plan no declaró esa prueba.\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:2a423f56cefba9063fa5443d81010dbf0b12dafde5d89c9dbc37d09914932c1b\",\"planHash\":\"sha256:4a472b072f6487cb2cffe57612f7f123a33700cc81cabfb87084c61bb8947f49\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T16:51:45.381Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:4a472b072f6487cb2cffe57612f7f123a33700cc81cabfb87084c61bb8947f49\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-RELEVO-TRAMO-20261129-plan-3\",\"receiptStateHash\":\"sha256:15ac769f8e6a8b884ff9b7164ffbb3846115422bd25e6b0da33a2c7b24f96fae\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T16:53:55.368Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T16:53:55.931Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T16:53:56.488Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T16:54:32.037Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T17:19:50.052Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:51.690Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"D-006\",\"EVENT-012\",\"EVENT-025\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:19.747Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:45.939Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:46.245Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:46.513Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:47.677Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:47.964Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:48.255Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:21.496Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:22.007Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:36.755Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:59.822Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:00.204Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:00.521Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:00.839Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:01.172Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
