---
schema_version: 2
id: FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129
title: valmen contexto mide el contexto fijo y revisa el índice de memoria
type: FEATURE
module: CLI
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129

## Solicitud original

Parte del sprint: Contexto base y cupo. valmen sync genera el AGENTS corto, valmen contexto mide en vista previa, el brief arranca con un prefijo estable, el plan y el brief del tramo cuentan solo la dependencia integrada, y las reservas de worktree muertas se liberan solas.
- R-KCTX-003: `valmen contexto` DEBE medir el contexto fijo y revisar el índice de memoria en vista previa
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen contexto` DEBE medir el contexto fijo y revisar el índice de memoria en vista previa
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un comando nuevo `valmen contexto [--project <id>] [--json]`, solo de lectura (vista previa). Mide los tokens estimados de cada archivo que una sesión de Claude Code carga siempre —`CLAUDE.md` por nivel (usuario, ancestros del proyecto, proyecto, local), `AGENTS.md` y el índice `MEMORY.md` del proyecto— y su total, y revisa el índice: señala las entradas que pasan de una línea corta y las memorias que parecen de una corrida cerrada, diciendo qué archivaría `--aplicar`. Fuera de este ticket: `--aplicar` (R-KCTX-004, ticket `FEATURE-CLI-CONTEXTO-APLICAR-*` del sprint S2) y el AGENTS corto (otro ticket de S1).
- Usuario o rol afectado: el PO y quien orquesta una corrida; mide cuánto contexto fijo paga cada sesión antes de acortarlo.
- Comportamiento actual: no existe `valmen contexto`. `valmen sync` solo mide `AGENTS.md` y skills contra un presupuesto (`packages/adapter/src/agents-size.ts:75`); nada mide `CLAUDE.md` ni `MEMORY.md`, que se cargan enteros en cada sesión y subagente.
- Comportamiento esperado: con un `MEMORY.md` de 100 entradas largas y 30 de corridas cerradas, `valmen contexto --project <id>` imprime los tokens por archivo y el total fijo, las entradas largas y las 30 memorias que `--aplicar` archivaría, y no cambia nada en disco (ni crea, ni mueve, ni escribe recibos). Código de salida 0 aunque haya hallazgos; los hallazgos son información, no fallo.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad ausente, no un defecto. No hay comando `contexto` en la tabla (`packages/cli/src/command-table.ts:230` lista `cleanup` y `worktree` como vecinos de solo-lectura/confirmación; ningún `contexto`) ni rama en el despacho (`packages/cli/src/main.ts:1664`). La estimación de tokens existe solo para AGENTS/skills: `Math.ceil(bytes / 4)` en `packages/adapter/src/agents-size.ts:78`, documentada como estimación comparable consigo misma (`:29-34`); se reutiliza esa misma regla para que los números de `sync` y de `contexto` coincidan.
- Hipótesis pendientes: (H1) el nombre de la carpeta de memoria de Claude Code es la ruta absoluta del proyecto con cada carácter no alfanumérico cambiado por `-` (visto con `/Users/juanandrade/Desktop/ValmenHarness` → `-Users-juanandrade-Desktop-ValmenHarness`); la regla para puntos o espacios en la ruta no está comprobada: el plan debe fijarla con fixtures y, si la carpeta calculada no existe, decirlo sin fallar y aceptar `--memory-dir <ruta>` como salida de emergencia. (H2) «Corrida cerrada» (supuesto conservador de `.valmen/features/orquestacion-costos/feature.md`, «Supuestos y decisiones pendientes»): una memoria cuenta como cerrada solo si su texto nombra una feature del registro con estado `complete` o una jornada del registro con `closedAt`; sin ese vínculo comprobable se conserva. La frase «cerrada el …» del índice NO basta por sí sola (no es comprobable contra el registro). (H3) «Línea corta» del índice: umbral de 150 caracteres por entrada, declarado como constante y ajustable con `context-index-line-max` en `.valmen/config.yaml` (el plan decide si se expone la clave o queda constante; lo irreversible no aplica porque es solo vista previa).
- Consumidores afectados: ninguno existente cambia de comportamiento. Se agregan: una rama `contexto` en `dispatch` (`packages/cli/src/main.ts:1664`), su entrada en la tabla (`packages/cli/src/command-table.ts:230`) y su línea en `USAGE` (`packages/cli/src/main.ts:260`); las pruebas que cruzan tabla, `USAGE` y despacho (`tests/cli-tabla-comandos.test.ts`, `tests/cli-mensajes-coherencia.test.ts`) deben seguir en verde con el comando nuevo. R-KCTX-004 (`--aplicar`, S2) reutilizará el mismo módulo de revisión: por eso la lógica pura vive en un módulo propio y el CLI solo formatea.
- Archivos y flujo investigados: `packages/cli/src/limpieza.ts` (patrón de comando con vista previa: `cleanupCommand(paths, flags, opciones)` devuelve `CommandResult`, `home`/`ahora` inyectables, `--json`), `packages/cli/src/main.ts:1664-1668` (despacho), `packages/cli/src/commands.ts:4433` (`proyectoDeLaOla`: `--project` o el `project-id` de `.valmen/config.yaml`; resuelve con `resolveAuthorizedProject`, `packages/engine/src/project-resolution.ts:36`), `packages/engine/src/features.ts:182` (`listFeatures` da `state` por feature), `packages/engine/src/journeys.ts:213` (`readJourneys` da `closedAt`), `packages/engine/src/transcript-usage.ts:198` (única otra lectura de `<home>/.claude/projects`, con `home` inyectable), `packages/adapter/src/agents-size.ts:75`. Flujo propuesto: resolver proyecto → ubicar archivos fijos bajo `home` y la raíz → medir → parsear el índice (líneas `- [título](archivo.md) — gancho`) → para cada entrada, leer su archivo y buscar slugs de features y ids de jornada → clasificar → imprimir.
- Riesgos y compatibilidad: (1) PRIVACIDAD Y SOLO LECTURA: leer `~/.claude` de la persona solo ocurre al correr el comando real; las pruebas usan un `home` temporal con fixtures y jamás tocan `~/.claude` ni SaiOpenCloud; una prueba comprueba que el árbol del `home` queda idéntico (hash de archivos) tras correr. (2) El informe no debe volcar el contenido de las memorias: solo rutas, tamaños, tokens y la primera parte de cada entrada larga. (3) Un `MEMORY.md` ausente o ilegible no es error: se reporta «sin índice de memoria» y se mide el resto. (4) Falso positivo de «cerrada» archivaría una memoria viva en S2: por eso H2 exige vínculo comprobable y ante la duda conserva. (5) La estimación es `bytes/4`, no un tokenizador: se muestra con `~`, como en `sync`. (6) Una sola constante de umbral y un solo módulo evitan que `--aplicar` y la vista previa discrepen.
- Impactos de sync, migración, Docker o despliegue: ninguno (comando nuevo de solo lectura; sin cambio de esquema del registro, sin tocar `valmen sync` ni proyecciones, sin contenedores ni despliegue).

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261130-001 del 2026-11-30 («Sí, delego (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Alcance: comando nuevo `valmen contexto [--project <id>] [--memory-dir <ruta>] [--json]`, solo lectura, con la lógica en un módulo del motor que `--aplicar` (S2) reutilizará. Exclusiones: `--aplicar` y cualquier escritura (R-KCTX-004, S2), el AGENTS corto (R-KCTX-001), el perfil de subagente (R-KCTX-002), y leer o medir la memoria real del PO o SaiOpenCloud en pruebas (solo fixtures en un `home` temporal).
- Hechos de los que depende el plan (comprobados en el código):
  - Patrón de comando con vista previa: `cleanupCommand(paths, flags, opciones)` devuelve `CommandResult` con `home`/`ahora` inyectables y `--json` (`packages/cli/src/limpieza.ts:32-98`); despacho en `packages/cli/src/main.ts:1664`, tabla en `packages/cli/src/command-table.ts:230`, ayuda en `packages/cli/src/main.ts:260`.
  - La estimación de tokens del repositorio es `Math.ceil(bytes / 4)` (`packages/adapter/src/agents-size.ts:75-81`); `@valmen/engine` ya depende de `@valmen/adapter` (`packages/engine/package.json:29`), así que el módulo nuevo la reutiliza exportando una función de tokens en el adapter sin duplicar la regla.
  - El proyecto se resuelve con `proyectoDeLaOla(flags, { home, root })` (`packages/cli/src/commands.ts:4433`): `--project` o el `project-id` de la configuración, y falla con `EXIT_SCHEMA` si no hay ninguno (C10). Estado de features: `listFeatures(root)` (`packages/engine/src/features.ts:182`, campo `state`); jornadas cerradas: `readJourneys(project)` con `closedAt` (`packages/engine/src/journeys.ts:213`).
  - `~/.claude/projects` ya se lee con `home` inyectable en `packages/engine/src/transcript-usage.ts:198`; las pruebas existentes crean un `home` temporal.
- Pasos ordenados:
  1. Prueba primero, observada en rojo antes de implementar: `tests/contexto-vista-previa.test.ts` (nuevo), con una tabla de casos por regla (C1–C10) sobre un `home` y un proyecto temporales con fixtures creados en la prueba (un `MEMORY.md` de 100 entradas con 30 que nombran una feature `complete` y una jornada cerrada del registro de la fixture, entradas de 150 y 151 caracteres, una memoria que solo dice «cerrada»); C6 compara un hash de todos los archivos antes y después. No se lee `~/.claude` real ni SaiOpenCloud.
  2. `packages/adapter/src/agents-size.ts`: exportar `estimarTokens(bytes)` y que `measureAgentsMd` la use, sin cambiar su salida (C1, C2).
  3. `packages/engine/src/contexto.ts` (nuevo, exportado en `packages/engine/src/index.ts`): `medirContextoFijo({ root, home, memoryDir })` lista y mide los archivos fijos (`CLAUDE.md` de usuario, de ancestros y de proyecto, `AGENTS.md`, `MEMORY.md`) y suma el total (C1, C2); `carpetaDeMemoria(root, home)` deriva `<home>/.claude/projects/<ruta con no alfanuméricos → "-">/memory` (H1); `revisarIndice({ indice, memoryDir, features, jornadasCerradas })` parsea `- [título](archivo.md) — gancho`, marca entradas de más de `LINEA_CORTA_MAX = 150` caracteres (C3) y clasifica «cerrada» solo si el archivo de la memoria nombra el slug de una feature `complete` o el id de una jornada con `closedAt`; sin ese vínculo o con un archivo ilegible, conserva (C4, C5); `MEMORY.md` ausente da «sin índice de memoria» (C7). Solo `readFileSync`/`readdirSync`: ninguna escritura (C6).
  4. `packages/cli/src/contexto.ts` (nuevo): `contextoCommand(paths, flags, opciones)` resuelve el proyecto con `proyectoDeLaOla` (C10), llama al motor y formatea: una línea por archivo con `~tokens`, total, entradas largas con ruta, título y largo (sin cuerpo, C9) y las memorias que archivaría `--aplicar`, cerrando con «Vista previa: no se cambió nada.» (C1–C9); `--json` emite el mismo informe (C8); sale con 0 con hallazgos o sin ellos.
  5. `packages/cli/src/main.ts`: `case "contexto"` junto a `cleanup` (`:1664`) y línea en `USAGE` (`:260`); `packages/cli/src/command-table.ts`: `contexto: { conValor: ["--project", "--memory-dir"], booleanas: ["--json"] }` junto a `cleanup` (`:230`); `packages/cli/src/index.ts` sin cambios (C11).
  6. Regresión sin editar: `tests/cli-tabla-comandos.test.ts` y `tests/cli-mensajes-coherencia.test.ts` (tabla, `USAGE` y despacho coherentes; `cleanup`, `worktree` y `sync` conservan ayuda y banderas) y `tests/agents-md-tamano.test.ts` (`measureAgentsMd`); tipos con `npx tsc --build tsconfig.build.json`. Si una prueba existente se pone en rojo, se detiene la implementación y se reporta en el ticket.
- Compatibilidad hacia atrás: solo se agrega un comando, una exportación del adapter y una rama del despacho; ninguna prueba existente cambia de comportamiento ni se edita. `measureAgentsMd` conserva su salida. El comando no escribe, así que no hay datos persistidos que migrar.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores. Lee archivos de `~/.claude` de la persona solo al correrse el comando real, nunca en pruebas.
- Tamaño previsto: unas 480 líneas (170 de producción, 310 de pruebas y fixtures), 11 criterios.
- Si excede el tope: no excede el tope (900).
- Rollback (obligatorio): `git revert` del commit del ticket. El comando, su módulo del motor, `contexto.ts` del CLI y su prueba son nuevos; en lo existente se revierte la exportación `estimarTokens`, la rama del despacho, la entrada de la tabla y la línea de `USAGE`. No hay datos que deshacer porque no escribe.

## Criterios de aceptación

- [x] C1 R-KCTX-003: `valmen contexto` imprime por cada archivo fijo sus tokens estimados como `ceil(bytes / 4)`.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C2 R-KCTX-003: `valmen contexto` imprime un total fijo igual a la suma de los tokens de sus archivos.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C3 R-KCTX-003: `valmen contexto` señala las entradas del índice de más de 150 caracteres.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C4 R-KCTX-003: `valmen contexto` lista como archivables las 30 memorias de corridas cerradas de un índice de 100 entradas.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C5 R-KCTX-003: `valmen contexto` conserva una memoria que dice «cerrada» sin vínculo comprobable con el registro.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C6 R-KCTX-003: `valmen contexto` deja idéntico el árbol de archivos de `home` y del proyecto.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C7 R-KCTX-003: sin `MEMORY.md`, `valmen contexto` sale con 0 y dice «sin índice de memoria».
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C8 R-KCTX-003: `valmen contexto --json` emite los mismos archivos y tokens que el informe de texto.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C9 R-KCTX-003: el informe de `valmen contexto` no incluye el cuerpo de ninguna memoria.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C10 R-KCTX-003: sin `--project` ni `project-id` en la configuración, `valmen contexto` sale con 2.
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C11 Regresión: la tabla de comandos, `USAGE` y el despacho siguen coherentes tras agregar `contexto`.
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts -->

## Puntos

```json
[]
```

## Implementación

Modo: flujo completo (feature de la corrida DEL-20261130-001). Prueba primero: `tests/contexto-vista-previa.test.ts` se observó en rojo (módulo inexistente) y luego en verde.

- `packages/adapter/src/agents-size.ts`: `estimarTokens(bytes)` exportada; `measureAgentsMd` la usa sin cambiar su salida.
- `packages/engine/src/contexto.ts` (nuevo, exportado en `index.ts`): `medirContextoFijo`, `carpetaDeMemoria`, `revisarIndice`, `LINEA_CORTA_MAX = 150`. Solo lectura. Una memoria es archivable solo si su archivo nombra (palabra completa) el slug de una feature `complete` o el id de una jornada con `closedAt`; sin vínculo o con archivo ilegible se conserva. Los `CLAUDE.md` de ancestros se leen hasta `home` si la raíz está bajo él, o hasta `/`.
- `packages/cli/src/contexto.ts` (nuevo): `contextoCommand`; `--project` / `project-id` (C10), `--memory-dir`, `--json`; cierra con «Vista previa: no se cambió nada.»; sin `MEMORY.md` dice «sin índice de memoria».
- `packages/cli/src/main.ts` (despacho y `USAGE`) y `packages/cli/src/command-table.ts` (entrada `contexto`).

## Pruebas

Directorio: raíz del repositorio (el worktree). Ambiente: Node 24, sin servicios; las pruebas usan un `home` temporal y nunca leen `~/.claude`.

- `npx vitest run tests/contexto-vista-previa.test.ts` → 10 pruebas en verde (C1–C10).
- `npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts` → verde (C11); `tests/agents-md-tamano.test.ts` verde (45 pruebas, `measureAgentsMd` intacto).
- `npx tsc --build tsconfig.build.json` → sin errores.
- Validación manual (responsable): `npx valmen contexto --project <id>` en un proyecto real; confirmar que lista los archivos fijos con `~tokens`, el total y los archivables, y que no cambia nada (`git status` y `~/.claude` iguales).

- Resultado del PO: Ratifico todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "commit:b1401b8ab71cb679db010223961eae3d86e3b53a",
    "environment": "checkout principal, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan",
    "reference": "commit:e39a031de1cda4fbeadddfa81da5aa80f0d466e7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-30",
    "kind": "x-e2e",
    "description": "E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt",
    "reference": "worktree:sha256:b29a1bbbf6a8ccd87ec5d285fd67de23714b9c92e4eef6da99006561325f7838",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/contexto.ts",
      "packages/cli/src/contexto.ts",
      "tests/contexto-vista-previa.test.ts"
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
    "date": "2026-11-30",
    "technical_summary": "Comando valmen contexto: mide el contexto fijo por archivo y revisa el índice de memoria, sin escribir.",
    "functional_summary": "La persona ve cuánto contexto fijo carga cada sesión y qué memorias se podrían archivar.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: comando nuevo de solo lectura."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ab6a472f13eb69215",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ab6a472f13eb69215, leído de su transcripción. claude-sonnet-5-5: entrada 36, escritura de caché 87973, lectura de caché 1752381, salida 19847. El total incluye la caché leída.",
    "input_tokens": 88009,
    "output_tokens": 19847,
    "total_tokens": 1860237,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ab6a472f13eb69215",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ac049760440878a4b",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ac049760440878a4b, leído de su transcripción. claude-sonnet-5-5: entrada 60, escritura de caché 99329, lectura de caché 3092206, salida 18189. El total incluye la caché leída.",
    "input_tokens": 99389,
    "output_tokens": 18189,
    "total_tokens": 3209784,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-ac049760440878a4b",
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
    "at": "2026-11-29T15:54:09.323Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T06:22:06.435Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:27.311Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:36.703Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cuándo cuenta como cerrada la corrida de una memoria?\",\"eleccion\":\"Solo si nombra una feature complete o una jornada con closedAt; sin vínculo comprobable se conserva\",\"alternativas\":[\"Aceptar la frase «cerrada el …» del índice\"],\"criterio\":\"Opción conservadora del supuesto de la feature\",\"fuente\":\".valmen/features/orquestacion-costos/feature.md:51\",\"reversion\":\"Cambiar la regla en packages/engine/src/contexto.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:37.653Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué umbral define una línea corta del índice de memoria?\",\"eleccion\":\"150 caracteres, como constante\",\"alternativas\":[\"Clave context-index-line-max en config.yaml\"],\"criterio\":\"Solo vista previa, reversible; no se agrega configuración sin necesidad\",\"fuente\":\"tickets/2026/FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129/ticket.md:51\",\"reversion\":\"Cambiar la constante\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:38.612Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cómo se encuentra la carpeta de memoria del proyecto?\",\"eleccion\":\"Derivada de la ruta absoluta (no alfanuméricos a -), con --memory-dir de salida\",\"alternativas\":[\"Exigir siempre --memory-dir\"],\"criterio\":\"Coincide con la carpeta observada; la bandera cubre lo no comprobado\",\"fuente\":\"tickets/2026/FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129/ticket.md:51\",\"reversion\":\"Quitar la derivación y exigir --memory-dir\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:39.725Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Sí, delego (Recomendado)\",\"planHash\":\"sha256:00356ea339aece44e139d5a5b5034718fd9d0d365d7c5a5b03d4e12c13591cf6\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:40.202Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:00356ea339aece44e139d5a5b5034718fd9d0d365d7c5a5b03d4e12c13591cf6."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:40.202Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:40.578Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-30",
    "at": "2026-11-30T06:31:05.605Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-30",
    "at": "2026-11-30T06:31:27.077Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":445,\"borradas\":1,\"total\":446,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/agents-size.ts\",\"packages/cli/src/command-table.ts\",\"packages/cli/src/contexto.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/contexto.ts\",\"packages/engine/src/index.ts\",\"tests/contexto-vista-previa.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-30",
    "at": "2026-11-30T15:52:41.023Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T16:07:49.280Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T16:08:28.785Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T16:10:38.090Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:25.844Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:26.190Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:26.465Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:26.794Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:27.294Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:27.622Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:27.912Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:28.199Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:28.472Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
