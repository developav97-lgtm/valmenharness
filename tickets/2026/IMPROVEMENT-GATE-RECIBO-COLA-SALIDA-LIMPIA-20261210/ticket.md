---
schema_version: 2
id: IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210
title: El recibo guarda la cola de salida sin secuencias de terminal ni progreso
type: IMPROVEMENT
module: GATE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-10
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210

## Solicitud original

Parte del sprint: Escrituras del motor con una sola lectura del registro, recibos con cola de salida limpia y Mission Control que sigue respondiendo mientras un agente escribe.
- R-REC-001: La cola de salida de un recibo DEBE guardarse sin secuencias de terminal ni líneas de progreso sobrescritas
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La cola de salida de un recibo DEBE guardarse sin secuencias de terminal ni líneas de progreso sobrescritas
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la cola de salida (`stdout` y `stderr`) que el gate por comando guarda en el recibo de cada check, y la que `test-setup` devuelve como `tail`. No cambia qué comandos corren, ni cómo se decide el gate, ni los hashes y bytes de la salida completa.
- Usuario o rol afectado: quien lee un recibo (`.valmen/receipts/`) o la pantalla de gates para entender por qué falló un comando, y el modelo de la cascada que lee esa evidencia.
- Comportamiento actual: la cola son los últimos 2000 caracteres de la salida cruda. Si el runner imprime colores (`\x1b[32m…\x1b[0m`), cursor o borrado de línea (`\x1b[2K`, `\x1b[1A`) o una barra de progreso que se reescribe con `\r`, el recibo guarda esas secuencias y todos los cuadros intermedios del progreso, que gastan el tope y ensucian la evidencia.
- Comportamiento esperado (R-REC-001): la cola se guarda sin secuencias de terminal y con cada línea sobrescrita reducida a su último estado, conservando el resumen del runner al final. `stdoutSha256` y `stdoutBytes` siguen describiendo la salida completa original.

## Diagnóstico

Memoria consultada (`buscar_memoria` «recibo gate cola de salida secuencias de terminal ANSI progreso qa-mechanical»): sin caso resuelto; solo precedentes que introdujeron la cola (BUGFIX-GATECOMMAND-FALLOS-ENTORNO-20261005, `tickets/2026/BUGFIX-GATECOMMAND-FALLOS-ENTORNO-20261005/ticket.md:59`) y leyeron stderr con exit 0 (BUGFIX-GATE-COMMAND-STDERR-EXITO-20261008). Ninguno limpia la salida. Es una mejora, no un defecto con síntoma previo.

- Causa comprobada (con `ruta:línea`): `tailOf` (`packages/gate-command/src/command.ts:164-166`) solo recorta con `texto.slice(texto.length - max)`; no filtra nada. `ejecutarCheck` le pasa la salida cruda de `spawnSync` (`command.ts:405-406`), y el recibo la guarda tal cual. Ningún otro código del repo quita secuencias de terminal (búsqueda de `\x1b`, `\u001b` y `stripAnsi` en `packages/*/src`: sin resultados). Además recortar antes de limpiar cuenta como cola caracteres de control y cuadros de progreso que luego desaparecerían, así que el orden correcto es limpiar y después recortar.
- Hipótesis pendientes: (1) si hay runners que usan `\r\n` como fin de línea normal: `\r` seguido de `\n` no es progreso y se debe normalizar a `\n`, no borrar la línea; se cubre con una prueba. (2) Si conviene también quitar el retroceso `\b`: se decide como conservador, se incluye solo si la prueba lo pide; no es parte de R-REC-001.
- Consumidores afectados: `ejecutarCheck` (`command.ts:405-406`) y el mensaje de `CommandError` (`command.ts:657`), por los que pasan todos los recibos de gates por comando (`qa-mechanical`, criterios); `packages/engine/src/test-setup.ts:86` (`tail` de la preparación del ambiente). Lectores del recibo no cambian de forma: los campos `stdout`/`stderr` siguen siendo texto. Pruebas existentes que tocan la cola: `tests/comando-fallo-entorno.test.ts:249-254` (longitud <= `MAX_CAPTURED_OUTPUT`, termina en el resumen, sha y bytes de la salida completa), que deben seguir verdes sin editarse.
- Archivos y flujo investigados: `packages/gate-command/src/command.ts` completo (flujo `evaluateWithCommands` -> `correrConReintento`/`correrGrupo` -> `runCommandCheck` -> `ejecutarCheck` -> `tailOf`); la clasificación de entorno (`classifyEnvironmentFailure`, `command.ts:~205`) lee la salida completa y cruda, antes del recorte, y debe seguir así. `packages/engine/src/test-setup.ts:19,86`. No hay migración de recibos viejos: conservan su cola cruda.
- Riesgos y compatibilidad: bajo. Función pura, sin red ni disco. Riesgo principal: sobrelimpiar y perder el resumen del runner (se prueba que el resumen de vitest con colores queda legible al final) o romper `\r\n`. Los recibos ya escritos no se reescriben (append-only). El hash y los bytes no cambian de significado: siguen siendo de la salida original, por lo que "la cola contra el hash" ya no coincide byte a byte con un sufijo de la salida completa; el comentario de `stdoutSha256` (`command.ts:~96`) debe aclararlo en el plan.
- Impactos de sync, migración, Docker o despliegue: ninguno (sync_impact, migration_impact y docker_impact en false; cambio de código puro en `@valmen/gate-command`, sin despliegue).

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261210-002 del 2026-12-10 («necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Pruebas primero en rojo, en `tests/recibo-cola-limpia.test.ts` (nuevo): ejecutar `runCommandCheck` (`packages/gate-command/src/command.ts`) con un `node -e` que imprime colores y cursor ANSI (C1), y otro que imprime una barra de progreso con `\r` seguida del resumen de vitest (C2); y un caso de `\r\n` que no borra líneas (C3). Verificar en rojo con `npx vitest run tests/recibo-cola-limpia.test.ts` (C1, C2, C3).
  2. Añadir en `packages/gate-command/src/command.ts` la función pura exportada `limpiarSalida(texto)`: quita secuencias CSI (`\x1b[...letra`), OSC (`\x1b]...BEL|ST`) y escapes de dos caracteres; normaliza `\r\n` a `\n`; en cada línea conserva solo el texto tras el último `\r` (C1, C2, C3).
  3. Cambiar `tailOf` para que limpie primero y recorte después (`limpiarSalida(texto)` y luego el `slice` de los últimos `max` caracteres), de modo que `ejecutarCheck` (`command.ts:405-406`), `CommandError` (`command.ts:657`) y `test-setup.ts:86` queden cubiertos sin tocarlos. `classifyEnvironmentFailure`, `stdoutSha256` y `stdoutBytes` siguen usando la salida cruda (C1, C2, C4).
  4. Ajustar el comentario de `stdoutSha256`/`stdoutBytes` y de `stdout`/`stderr` en `CommandCheckResult` para decir que la cola va limpia y el hash es de la salida completa original.
  5. Regresión: correr `tests/comando-fallo-entorno.test.ts` y `tests/gate-command.test.ts` sin editarlos; deben seguir verdes (C4). Después `valmen secrets` y la entrega.
- Impactos declarados: sincronización: ninguno, los recibos ya escritos conservan su cola cruda y no se reescriben (append-only); migración: ninguna; contenedores: ninguno, sin imagen ni publicación.
- Tamaño previsto: unas 120 líneas (30 de producción, 90 de pruebas), 4 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit de la rama; `tailOf` vuelve a recortar la salida cruda. No hay datos migrados ni recibos reescritos que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-REC-001): la cola de salida del recibo no contiene secuencias de escape de terminal
  <!-- test: npx vitest run tests/recibo-cola-limpia.test.ts -->
- [x] C2 (R-REC-001): una línea de progreso sobrescrita con retorno de carro queda reducida a su último estado y el resumen del runner sigue al final
  <!-- test: npx vitest run tests/recibo-cola-limpia.test.ts -->
- [x] C3 (R-REC-001): un fin de línea `\r\n` se guarda como salto de línea sin borrar texto
  <!-- test: npx vitest run tests/recibo-cola-limpia.test.ts -->
- [x] C4: la cola sigue acotada a `MAX_CAPTURED_OUTPUT` y el hash y los bytes siguen siendo los de la salida completa
  <!-- test: npx vitest run tests/comando-fallo-entorno.test.ts -->

## Puntos

```json
[]
```

## Implementación

- `packages/gate-command/src/command.ts`: nueva función pura `limpiarSalida` (quita CSI, OSC y escapes de dos caracteres; `\r\n` a `\n`; por línea conserva el texto tras el último `\r`). `tailOf` limpia y luego recorta a `MAX_CAPTURED_OUTPUT`, con lo que `ejecutarCheck`, `CommandError` y `test-setup.ts` quedan cubiertos sin tocarlos. `stdoutSha256`, `stdoutBytes` y `classifyEnvironmentFailure` siguen usando la salida cruda. Comentarios de `CommandCheckResult` ajustados.
- `tests/recibo-cola-limpia.test.ts` (nuevo): C1, C2 y C3, vistas en rojo antes de implementar.

## Pruebas

Directorio: raíz del repositorio. Sin requisitos de ambiente.

- `npx vitest run tests/recibo-cola-limpia.test.ts` → 3 pruebas verdes (C1, C2, C3).
- `npx vitest run tests/comando-fallo-entorno.test.ts` → 14 verdes (C4); `tests/gate-command.test.ts` → 30 verdes, sin editarlos.
- Validación manual: ninguna.

- Resultado del PO: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/recibo-cola-limpia.test.ts tests/comando-fallo-entorno.test.ts

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:3533d2773b33ca85d1bea18feb026a3da357583d",
    "environment": "local macOS, Node 24, checkout principal",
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
    "po_confirmation": "necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run tests/recibo-cola-limpia.test.ts tests/comando-fallo-entorno.test.ts",
    "reference": "worktree:sha256:6644c02d31f87eebb5bf66f1c306f4557ceda3a1d6371c001149334203169702",
    "point_id": null,
    "affected_files": [
      "packages/gate-command/src/command.ts",
      "tests/recibo-cola-limpia.test.ts"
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
    "date": "2026-12-10",
    "technical_summary": "limpiarSalida quita CSI/OSC, normaliza CRLF y reduce cada línea a su último CR; tailOf limpia y luego recorta; hash y bytes siguen sobre la salida original",
    "functional_summary": "La cola de salida del recibo se lee sin secuencias de terminal ni barras de progreso",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Sin migración ni despliegue; afecta solo el texto guardado en recibos nuevos"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac8c84884eac3dbb3",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac8c84884eac3dbb3, leído de su transcripción. claude-sonnet-5-5: entrada 26, escritura de caché 77043, lectura de caché 652916, salida 7456. El total incluye la caché leída.",
    "input_tokens": 77069,
    "output_tokens": 7456,
    "total_tokens": 737441,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-ac8c84884eac3dbb3",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a41043405e8b50a9c",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a41043405e8b50a9c, leído de su transcripción. claude-sonnet-5-5: entrada 22, escritura de caché 45940, lectura de caché 468498, salida 5112. El total incluye la caché leída.",
    "input_tokens": 45962,
    "output_tokens": 5112,
    "total_tokens": 519572,
    "estimated_cost_usd": null,
    "source": "claude:9574ffaa-ddf7-48fd-acf3-ff60891ed5ac/agent-a41043405e8b50a9c",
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
    "date": "2026-12-10",
    "at": "2026-12-10T06:05:58.629Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-10T07:16:34.090Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-10T07:17:20.022Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-10T07:19:32.636Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud\",\"planHash\":\"sha256:bdfc7e35b89869101b2b2d75cccfa01598b9a82737bdde2b7313d34aeec94af7\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-10T07:19:33.041Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:bdfc7e35b89869101b2b2d75cccfa01598b9a82737bdde2b7313d34aeec94af7."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-10T07:19:33.041Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-10T07:19:33.338Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-10T07:20:27.939Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-10T07:21:19.026Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":84,\"borradas\":5,\"total\":89,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/gate-command/src/command.ts\",\"tests/recibo-cola-limpia.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:23.434Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:23.644Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:23.786Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:23.943Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:24.159Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:24.281Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:24.395Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-10T07:23:24.518Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:37.157Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"quote\":\"Ratifico los cinco (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-10T07:54:43.667Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
