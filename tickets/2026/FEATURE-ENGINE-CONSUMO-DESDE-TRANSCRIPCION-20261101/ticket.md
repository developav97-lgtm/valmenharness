---
schema_version: 2
id: FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101
title: Consumo de subagentes leído de su transcripción con total_tokens uniforme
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
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101

## Solicitud original

Parte del sprint: Las bases que no dependen de nada: un solo tope de tamaño leído de la configuración, una sola regla de dependencia, CLAUDE.md sin la importación duplicada, show por sección y brief con sus comandos, gate-decide con motivo por proposición, cleanup --confirm negado a un agente y consumo medido desde las transcripciones.
- R-CON-001: El consumo de un subagente DEBE leerse de su transcripción
- R-CON-002: total_tokens DEBE contar igual en todas las entradas
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El consumo de un subagente DEBE leerse de su transcripción total_tokens DEBE contar igual en todas las entradas
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 26-oct al 1-nov-2026 que origina la feature (sha256 15f0d9b43670…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el registro de consumo de IA del ticket (`valmen add-ai-usage`, la herramienta MCP `registrar_consumo_ia`) y la foto de consumo que se guarda al cerrar (`guardarFotoEnTicket`, llamada desde el cierre del CLI, del MCP y de Mission Control). Dos reglas: R-CON-001, registrar un subagente de Claude Code leyendo su transcripción `<sesion>/subagents/agent-<id>.jsonl` (o encontrándola por su id), con los tokens sumados por `message.id` sin repetir; R-CON-002, que `total_tokens` sea la suma de entrada, escritura de caché, lectura de caché y salida en todas las rutas que lo calculan.
- Usuario o rol afectado: el orquestador y los subagentes de una corrida (quienes registran el consumo antes de `awaiting_user_tests`) y el PO, que lee `## Consumo de IA` y los informes para saber cuánto costó una corrida.
- Comportamiento actual: `add-ai-usage` solo acepta números escritos a mano (`--input-tokens`, `--output-tokens`, `--total-tokens`); un subagente no tiene cómo leer su propio gasto, así que se declara `manual:` sin números. La revisión de la feature contó 57 entradas `manual:` y un registro que suma el 9 % de lo medido (`.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md:83-84`). La foto del cierre sí lee transcripciones, pero su `total_tokens` deja fuera la caché leída, y cada corrida contó la caché con un criterio distinto.
- Comportamiento esperado: `valmen add-ai-usage --id <ID> --transcript <ruta>` o `--subagent-id <id>` (y `transcripcion`, la ruta, en `registrar_consumo_ia`; D-004) escribe una entrada `claude:<madre>/agent-<id>` con modelo, entrada, salida y total medidos, y los cuatro números (entrada sin caché, escritura de caché, lectura de caché, salida) por modelo en `notes`, contando cada `message.id` una sola vez. La misma transcripción registrada por `add-ai-usage` y por la foto del cierre deja el mismo `total_tokens`, que incluye la caché leída.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  1. R-CON-001 — `add-ai-usage` no sabe leer una transcripción. `AddAiUsageRequest` (`packages/engine/src/append.ts:311-324`) solo trae números como texto, y `addAiUsage` (`packages/engine/src/append.ts:397-482`) los copia tal cual (`append.ts:413-416`, `append.ts:452-468`); la CLI pasa solo banderas (`packages/cli/src/main.ts:1169-1183`, tabla `packages/cli/src/command-table.ts:492-507`) y el MCP igual (`packages/mcp/src/tools.ts:3616-3640`, esquema `tools.ts:806-866` con `required: ["id", "source", "confidence"]` en `tools.ts:865`). El único lector de transcripciones vive en el servidor (`packages/server/src/claude.ts:465-566`, `leerTranscripcion`), y solo lo usa la foto del cierre, que separa un subagente únicamente si escribió en el registro de un solo ticket (`claude.ts:688-700`, id `<madre>/agent-<id>` en `claude.ts:776`). Un subagente que quiere registrar su gasto antes de `awaiting_user_tests` no tiene ruta: termina en `manual:`.
  2. Reproducción con datos reales (script de medición fuera del repositorio, en el scratchpad de la sesión orquestadora): la transcripción del subagente agent-a26e2fda5bba922e2 de la sesión ceb6be60-844a-412c-8f6a-379f2027bfef de SaiOpenCloud tiene 234 líneas `assistant` y solo 109 `message.id` distintos —cada mensaje se repite en varias líneas con su `usage` copiado—. Sin dedup suma 69.284.339 tokens; con dedup por `message.id` (máximo por campo, como `claude.ts:509-524`), 30.727.767 (entrada 226, escritura de caché 1.132.542, lectura de caché 29.387.364, salida 207.635; modelo `claude-opus-5-5`). El subagente agent-a6e3ea899a9a6bf5e de la misma sesión: 129 líneas, 62 mensajes, 31.269.409 sin dedup frente a 14.269.146 con dedup. Sumar líneas, como haría un lector ingenuo, duplica el gasto (2,25×).
  3. R-CON-002 — `total_tokens` no cuenta igual. La foto del cierre escribe `total = inputTokens + outputTokens + reasoningTokens` (`packages/server/src/timeline.ts:1424-1426`, y el mismo cálculo en la nota de la sesión compartida, `timeline.ts:1468`), donde `inputTokens` de Claude ya incluye la escritura de caché (`claude.ts:631-633`) pero la lectura de caché queda fuera, solo en `notes` (`timeline.ts:1305-1325`, «la caché leída queda fuera del total»). Para el subagente real de arriba eso da 1.340.403, el 4,4 % de los 30.727.767 que procesó. En cambio el adaptador del CLI de Claude que mide las compuertas sí suma las tres entradas (`packages/credentials/src/claude-cli.ts:496-500`), y `add-ai-usage` acepta cualquier total escrito a mano (`append.ts:415`). La misma transcripción, registrada por dos rutas, da totales distintos.
- Hipótesis pendientes:
  1. Resuelta en el análisis, con consultas de solo lectura: la entrada de OpenCode y la de Hermes **no** incluyen la caché leída, igual que Codex (`packages/server/src/codex.ts:210-211`). En la base real de OpenCode un mensaje trae `input` 1490, `output` 419, `reasoning` 241, `cache.read` 401536 y `total` 403686, que es exactamente la suma de los cinco; en Hermes (`state.db` del perfil saiopencloud) `cache_read_tokens` supera a `input_tokens` en las cinco filas consultadas (45120 frente a 17276 en la primera). Sumar la lectura al total no la cuenta dos veces en ningún origen, y la fórmula uniforme coincide con el total que el propio OpenCode calcula.
  2. Abierta y fuera de este ticket: la línea de tiempo no lee la escritura de caché de OpenCode ni la de Hermes (`cache.write`, `cache_write_tokens`; `timeline.ts:838-850`, `packages/server/src/hermes.ts:458-462`). En las filas consultadas vale 0, así que no cambia el resultado medido; se anota como deuda.
- Consumidores afectados:
  - `packages/engine/src/append.ts:311-324` y `:397-482` — `AddAiUsageRequest` y `addAiUsage`: ganan la lectura de transcripción.
  - `packages/cli/src/main.ts:1169-1183` (despacho de `add-ai-usage`), `main.ts:429-435` (USAGE) y `packages/cli/src/command-table.ts:492-507` (banderas declaradas): dos banderas nuevas.
  - `packages/mcp/src/tools.ts:806-866` (esquema y descripción de `registrar_consumo_ia`, incluida la de `total_tokens` en `tools.ts:848-851`) y `tools.ts:3616-3640` (despacho).
  - `packages/server/src/timeline.ts:1424-1426`, `:1468` y `:1305-1325` — la fórmula del total en la foto del cierre y la nota que la explica. Llamadores de la foto, que no cambian: `packages/cli/src/commands.ts:2188-2195` (`guardarConsumoDeSesiones`), usada en `cli/src/main.ts:1152`, `main.ts:1256`, `cli/src/ceremony.ts:540`, `mcp/src/tools.ts:3588`, `tools.ts:3692`; `packages/server/src/server.ts:1491` y `server.ts:1563`.
  - No cambian: `packages/engine/src/process.ts:799-807` (reparto `process:` con el total que reporta el runtime, sin desglose de caché que sumar), `packages/cli/src/ceremony.ts:347` (atajo de cierre, sin números), `packages/core/src/blocks.ts:425-485` (esquema del bloque: no se agregan claves), `packages/engine/src/value.ts:195-205` (solo mira si hay números).
  - Pruebas existentes que fijan el total viejo: `tests/timeline.test.ts:998` (4030, con comentario «sin la caché leída»), `tests/timeline.test.ts:1237` y `:1251-1252` (75). Describen el comportamiento que R-CON-002 cambia a propósito.
  - Pruebas existentes que fijan el comportamiento que se conserva: `tests/equivalence-ticketpy.test.ts:1146-1180` (rechazos de `add-ai-usage`), `tests/cierre-consumo.test.ts:108-240`, `tests/consumo-fiable.test.ts:50-110` (R-CTRL-005), `tests/mcp-server.test.ts:972-1030` (`registrar_consumo_ia` con números a mano), `tests/cli-tabla-comandos.test.ts:165-248` (C6, C7: banderas declaradas).
- Archivos y flujo investigados: `buscar_memoria` sin resultados para el módulo y el síntoma. Flujo de registro manual: CLI `main.ts:1169` o MCP `tools.ts:3616` → `addAiUsage` (`append.ts:397`) → validación de fuente `problemaDeFuente` (`append.ts:1047-1069`, `FUENTES_DE_CONSUMO` en `append.ts:1033-1044`) → dueño único de la sesión `sessionNumbersOwner` (`append.ts:353-395`) → `conTicket` y `replaceBlock` del bloque append-only. Flujo del cierre: transición a `closed` → `guardarConsumoDeSesiones` (`commands.ts:2188`) → `guardarFotoEnTicket` (`timeline.ts:1362`) → `leerLineaDeTiempo` → `leerSesionesDeClaude` (`claude.ts:465-566`, `sesionDesdeAcumulado` en `claude.ts:620-680`) → `addAiUsage` con el total de `timeline.ts:1424`. Transcripciones reales de SaiOpenCloud en `~/.claude/projects/-Users-juanandrade-Desktop-ValMenTech-10-Proyectos-SaiOpenCloud/<sesion>/subagents/agent-*.jsonl` (373 archivos).
- Riesgos y compatibilidad:
  - El bloque `## Consumo de IA` es append-only: las entradas ya escritas conservan su total viejo y no se reescriben. Los informes mezclarán los dos criterios hasta que las entradas viejas salgan de la ventana; la nota de cada entrada nueva dice que el total incluye la caché leída, para que se distinga.
  - El total de Claude crece unas 20 veces (lectura de caché ≈ 95 % del volumen en las dos transcripciones medidas). Es la corrección pedida, no un error, pero cualquier comparación con totales anteriores lo tiene que saber.
  - El esquema del bloque no cambia (`blocks.ts:433-449`): los cuatro números van en `notes` y `input_tokens` conserva la convención de la foto (entrada más escritura de caché), así ninguna versión anterior del harness ni la implementación de referencia rechaza un ticket nuevo.
  - `add-ai-usage` sin las banderas nuevas se comporta igual: los rechazos que comparan con la referencia (`tests/equivalence-ticketpy.test.ts:1146-1180`) siguen dando el mismo mensaje; en particular, sin `--transcript` ni `--subagent-id`, faltar `--source` sigue siendo «add-ai-usage requiere --source.».
  - `registrar_consumo_ia` deja de exigir `source` y `confidence` en el esquema cuando llega `transcripcion` o `subagente`; volver opcional un campo no rompe a un cliente actual (la regla de `tests/mcp-server.test.ts:343-350` es no volver obligatorio uno nuevo).
  - Una transcripción ya registrada con números en otro ticket se rechaza por la regla de sesión única (`append.ts:438-450`), con el mismo `session_reference` que usa la foto, y la foto no la repite en el mismo ticket (`timeline.ts:1380-1386`, `sesionesRegistradas`).
- Impactos de sync, migración, Docker o despliegue: ninguno. Es el propio harness: no toca sincronización, migraciones, contenedores ni despliegue, y el esquema del bloque no cambia.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; aprueba la política por defecto del PO (`valmen approve-by-authorization` en APPROVE, `valmen review-agent --record` en REVIEW), dentro de la delegación DEL-20261101-001. Las decisiones D-001 a D-004 las ratifica la persona con `valmen ratify` antes de cerrar.
- Alcance: lectura de la transcripción de un subagente en `add-ai-usage` y `registrar_consumo_ia` (R-CON-001), y una sola fórmula de `total_tokens` para esa ruta y para la foto del cierre de todos sus orígenes (R-CON-002). Fuera: el total escrito a mano y el reparto `process:` (D-002), la transcripción de una sesión madre (D-003), el esquema del bloque (D-001) y la escritura de caché de OpenCode y Hermes (hipótesis 2 del diagnóstico).
- Modo: harness completo, por tocar cuatro paquetes (engine, cli, mcp, server).
- Pasos ordenados:
  1. Escribir primero `tests/consumo-transcripcion.test.ts` (nuevo) y verlo en rojo. Cada caso lleva en su nombre «Cn:». Fixtures en un HOME temporal con `escribirSesionDeClaude` y su opción `subagentes` (`tests/helpers/claude.ts:180-223`) y `writeFixtureTicket`: un subagente con dos `message.id`, el primero repetido en tres líneas, dos modelos y un mensaje `<synthetic>`; la CLI se invoca con `run` de `packages/cli/src/main.ts` y `HOME` apuntado al temporal (`vi.stubEnv`); el MCP con `callTool` de `packages/mcp/src/tools.ts`; la foto con `guardarFotoEnTicket` de `packages/server/src/timeline.ts`, y Codex con un fixture de la misma forma que `escribirSesionDeCodex` (`tests/timeline.test.ts:446-490`), copiado al archivo nuevo porque no se exporta. (C1–C17)
  2. Crear `packages/engine/src/transcript-usage.ts` (nuevo), puro salvo la búsqueda en disco: `TokenCounts` (`input`, `cacheWrite`, `cacheRead`, `output`, `reasoning`); `totalTokens(c)` = `input + cacheWrite + cacheRead + output + reasoning`, la única fórmula; `usageFromTranscript(contenido)`, que recorre las líneas `assistant`, descarta las cortadas y el modelo `<synthetic>`, y guarda por `message.id` el máximo de cada campo (la regla de `packages/server/src/claude.ts:509-524`), devolviendo los totales por modelo, el total y el modelo con más salida; `resolveSubagentTranscript({ transcript, subagentId, home })`, que acepta solo `<…>/<madre>/subagents/agent-<id>.jsonl` y, con un id (con o sin el prefijo `agent-`), lo busca en `<home>/.claude/projects/*/*/subagents/` y falla si no hay exactamente uno. Se exporta desde `packages/engine/src/index.ts`. (C3, C8, C9, C13)
  3. `packages/engine/src/append.ts:311-324` (`AddAiUsageRequest`): `source` pasa a opcional (`confidence` sigue obligatoria) y se suman `transcript`, `subagentId` y `home`. En `addAiUsage` (`append.ts:397`), antes de las validaciones actuales: sin `transcript` ni `subagentId`, `source` sigue siendo obligatoria con el mismo mensaje; con alguno de los dos, se rechaza con `EXIT_SCHEMA` si llega `source`, `sessionReference`, `inputTokens`, `outputTokens`, `totalTokens` o `estimatedCostUsd` (C10), y se derivan `source` = `claude:<madre>/agent-<id>`, `sessionReference` = `<madre>/agent-<id>`, `model` = `anthropic/<modelo con más salida>`, `inputTokens` = entrada + escritura de caché, `outputTokens`, `totalTokens` = `totalTokens(c)` y `notes` = el desglose de los cuatro números por modelo, «El total incluye la caché leída.» y las notas del llamador. Lo demás (`problemaDeFuente`, `sessionNumbersOwner` en `append.ts:436-450`, `conTicket`) sigue igual. (C1, C2, C4, C5, C6, C7, C10, C11, C13, C17)
  4. CLI: `packages/cli/src/main.ts:1169-1183` pasa `--transcript` y `--subagent-id` y deja de llamar `obligatoria("source")` solo cuando llega alguna de las dos (`--confidence` sigue obligatoria); `packages/cli/src/command-table.ts:492-507` declara las dos banderas; USAGE (`main.ts:429-435`) documenta la forma `add-ai-usage --id <ID> --confidence <c> --transcript <ruta> | --subagent-id <id>`. (C1, C8, C17)
  5. MCP: `packages/mcp/src/tools.ts:806-866` suma `transcripcion` (la ruta) a `registrar_consumo_ia`, `required` queda en `["id", "confidence"]` y la descripción de `total_tokens` (`tools.ts:848-851`) pasa a «Entrada + escritura de caché + lectura de caché + salida (+ razonamiento cuando el origen lo separa)»; el despacho (`tools.ts:3616-3640`) lo pasa como `transcript`. La búsqueda por id queda en la CLI (D-004). (C12)
  6. Foto del cierre: `packages/server/src/timeline.ts:1424-1426` y `:1468` calculan el total con `totalTokens` de `@valmen/engine`, con `input: sesion.inputTokens`, `cacheWrite: 0` (ya va dentro de la entrada de Claude), `cacheRead: sesion.cacheReadTokens`, `output` y `reasoning`; la nota de Claude (`timeline.ts:1305-1325`) cambia «la caché leída queda fuera del total» por «el total incluye la caché leída» y conserva «Caché leída N tokens». (C14, C15, C16)
  7. Cambio declarado a propósito de cuatro aserciones existentes de `tests/timeline.test.ts`, porque fijan el total sin la caché leída que R-CON-002 reemplaza: `:998` pasa de 4030 a 114030 (3030 de entrada, 110000 de caché leída, 1000 de salida) y su comentario «sin la caché leída» se corrige; `:1237` y `:1251-1252` pasan de 75 a 575 (500 de caché leída); `:1266` pasa de «1410 tokens» a «51410 tokens» (50000 de caché leída de la madre). Ninguna otra prueba existente se edita: si otra cae, se detiene la implementación y se reporta en el ticket con su salida. (C19)
  8. Correr, sin editarlas, la regresión de lo que el cambio toca: `add-ai-usage` y sus rechazos (`tests/cierre-consumo.test.ts:108-240`, `tests/consumo-fiable.test.ts:50-110`, y `tests/equivalence-ticketpy.test.ts:1146-1180`, desactivada salvo con `VALMEN_REFERENCE_TICKET_PY`); `registrar_consumo_ia` con números a mano (`tests/mcp-server.test.ts:972-1030`) y el catálogo MCP (`tests/mcp-anotaciones.test.ts`); las banderas declaradas (`tests/cli-tabla-comandos.test.ts:165-248`, C6 y C7 de esa prueba); el lector de transcripciones del servidor, que no cambia (`tests/claude.test.ts`); el informe de valor y el reparto `process:` (`tests/value.test.ts`, `tests/process-engine.test.ts`); y la ruta del servidor que guarda la foto (`tests/api-rutas.test.ts`). Luego `tests/timeline.test.ts` (C19) y compilar (C20). (C18, C19, C20)
- Impactos declarados: ninguno. No hay sincronización, migración ni contenedores: es el propio harness, y el esquema de `## Consumo de IA` no cambia.
- Tamaño previsto: unas 520 líneas (210 de producción, 310 de pruebas), 20 criterios, contra `delivery-budget` 900.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <commit>`). Las entradas que se hayan escrito con el total nuevo siguen siendo válidas con el esquema actual y no se reescriben (bloque append-only); el bloque no se migra.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-CON-001). `add-ai-usage --transcript <ruta de un subagente>` escribe una entrada cuyo `input_tokens` es la entrada sin caché más la escritura de caché de sus mensajes únicos.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C1:" -->
- [x] C2 (R-CON-001). La entrada leída de la transcripción tiene como `output_tokens` la salida de sus mensajes únicos.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C2:" -->
- [x] C3 (R-CON-001). Un `message.id` repetido en varias líneas de la transcripción suma sus tokens una sola vez.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C3:" -->
- [x] C4 (R-CON-001). Las `notes` de la entrada traen los cuatro números de cada modelo de la transcripción.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C4:" -->
- [x] C5 (R-CON-001). El `model` de la entrada es `anthropic/<modelo>` del modelo que más salida produjo.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C5:" -->
- [x] C6 (R-CON-001). El `source` de la entrada es `claude:<madre>/agent-<id>`.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C6:" -->
- [x] C7 (R-CON-001). El `session_reference` de la entrada es `<madre>/agent-<id>`.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C7:" -->
- [x] C8 (R-CON-001). `add-ai-usage --subagent-id <id>` escribe la misma entrada que `--transcript` con la ruta de ese subagente bajo `<HOME>/.claude/projects`.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C8:" -->
- [x] C9 (R-CON-001). `add-ai-usage --transcript` con una ruta que no es la de un subagente falla sin agregar entradas a `## Consumo de IA`.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C9:" -->
- [x] C10 (R-CON-001). `add-ai-usage --transcript` con una bandera de números falla sin agregar entradas.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C10:" -->
- [x] C11 (R-CON-001). Una transcripción cuyo `<madre>/agent-<id>` ya tiene números en otro ticket se rechaza con la regla de sesión única (R-CTRL-005).
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C11:" -->
- [x] C12 (R-CON-001). `registrar_consumo_ia` con `transcripcion` escribe la misma entrada que `add-ai-usage --transcript`.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C12:" -->
- [x] C13 (R-CON-002). El `total_tokens` de la entrada leída de la transcripción es la suma de sus cuatro números.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C13:" -->
- [x] C14 (R-CON-002). La foto del cierre escribe para un subagente de Claude un `total_tokens` que incluye su lectura de caché.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C14:" -->
- [x] C15 (R-CON-002). La foto del cierre de una transcripción deja el mismo `total_tokens` que `add-ai-usage --transcript` sobre ella.
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C15:" -->
- [ ] C16 (R-CON-002). La foto del cierre de una sesión de Codex escribe un `total_tokens` que incluye la caché leída. — no aplica: la foto no escribe ninguna entrada de Codex porque esas sesiones llegan sin modelo (`guardarFotoEnTicket` las descarta); la misma fórmula se verificó con la base de opencode (prueba «C16:», 8150) (D-005)
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C16:" -->
- [x] C17 (regresión de `add-ai-usage`). Sin `--transcript` ni `--subagent-id`, `add-ai-usage` sin `--source` sigue fallando con «add-ai-usage requiere --source.».
      <!-- test: npx vitest run tests/consumo-transcripcion.test.ts -t "C17:" -->
- [x] C18 (regresión). Las pruebas existentes que lista el paso 8 pasan sin editarse.
      <!-- test: npx vitest run tests/cierre-consumo.test.ts tests/consumo-fiable.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/cli-tabla-comandos.test.ts tests/claude.test.ts tests/value.test.ts tests/process-engine.test.ts tests/api-rutas.test.ts -->
- [x] C19 (R-CON-002). `tests/timeline.test.ts` pasa con sus cuatro aserciones de total cambiadas a propósito en el paso 7.
      <!-- test: npx vitest run tests/timeline.test.ts -->
- [x] C20. El monorepo compila sin errores de tipos.
      <!-- test: npx tsc -b tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecha según el plan aprobado, en el orden de sus pasos.

- Pruebas primero: `tests/consumo-transcripcion.test.ts` (nuevo, C1–C17), visto en rojo (15 de 17 caían; C10 y C17 pasaban por motivos ajenos antes del cambio) y en verde después.
- `packages/engine/src/transcript-usage.ts` (nuevo): `TokenCounts`, `totalTokens` (la única fórmula), `usageFromTranscript` (máximo por `message.id`, sin `<synthetic>` ni líneas cortadas) y `resolveSubagentTranscript` (ruta `<…>/<madre>/subagents/agent-<id>.jsonl` o id bajo `<home>/.claude/projects`, exactamente una). Exportado desde `packages/engine/src/index.ts`; el tipo se llama `TranscriptModelUsage` porque `ModelUsage` ya existe en `usage.ts`.
- `packages/engine/src/append.ts`: `AddAiUsageRequest` suma `transcript`, `subagentId`, `home` y `source` pasa a opcional; `addAiUsage` deriva fuente, referencia, modelo, números y notas de la transcripción y rechaza (`EXIT_SCHEMA`) `source`, `session-reference`, los números y el costo a mano. Sin transcripción, `source` sigue obligatoria con «add-ai-usage requiere --source.».
- CLI (`main.ts`, `command-table.ts`): banderas `--transcript` y `--subagent-id`, USAGE documentado. MCP (`tools.ts`): `transcripcion` en `registrar_consumo_ia`, `required` en `["id", "confidence"]`.
- Foto del cierre (`packages/server/src/timeline.ts`): el total sale de `totalTokens` para todos los orígenes y la nota de Claude dice que el total incluye la caché leída.
- Cambio declarado a propósito en el plan (paso 7), cuatro aserciones de `tests/timeline.test.ts`: `:998` de 4030 a 114030 (y su comentario), `:1237` y `:1251-1252` de 75 a 575, `:1266` de «1410 tokens» a «51410 tokens». Ninguna otra prueba existente se editó.

### Hallazgo: C16 no se puede verificar con Codex

`leerLineaDeTiempo` entrega las sesiones de Codex con `model: ""` (`timeline.ts`, bloque «Las sesiones de codex») y `guardarFotoEnTicket` descarta toda sesión sin modelo, así que la foto nunca escribe una entrada de Codex. La fórmula única sí rige para cualquier origen que la foto escribe; `C16:` la prueba con la base de opencode (3000 de entrada + 5000 de caché leída + 100 de salida + 50 de razonamiento = 8150), que también separa la caché leída. El criterio, tal como está escrito (Codex), queda sin marcar: o se acepta la verificación con opencode, o se decide que Codex llegue a la foto con modelo (fuera de este alcance).

Tamaño de la entrega: unas 900 líneas contra `delivery-budget` 900 (más de las 520 previstas por el tamaño de las pruebas).

## Pruebas

Directorio: la raíz del worktree (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-consumo-desde-transcripcion`). Entorno: Node 24 y `npm install` hecho; las pruebas usan un HOME y una raíz temporales y no leen el HOME real. `node:sqlite` es necesario para C16.

- `npx vitest run tests/consumo-transcripcion.test.ts` — esperado: 17 pruebas en verde (C1–C17).
- `npx vitest run tests/cierre-consumo.test.ts tests/consumo-fiable.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/cli-tabla-comandos.test.ts tests/claude.test.ts tests/value.test.ts tests/process-engine.test.ts tests/api-rutas.test.ts` — esperado: verde sin editar nada (C18).
- `npx vitest run tests/timeline.test.ts` — esperado: verde con las cuatro aserciones cambiadas a propósito (C19).
- `npx tsc -b tsconfig.build.json` — esperado: sin salida (C20).
- `npx prettier --check` sobre los archivos tocados — esperado: «All matched files use Prettier code style!».

Resultado observado en la sesión: 333 pruebas en 11 archivos, todas verdes; compilación sin errores.

Validación manual (opcional): `node packages/cli/dist/main.js add-ai-usage --id <ID> --confidence high --subagent-id <id del agent-*.jsonl>` en un ticket de prueba escribe una entrada con `source: claude:<madre>/agent-<id>` y un `total_tokens` que incluye la caché leída. No se corre `tests/equivalence-ticketpy.test.ts` (requiere `VALMEN_REFERENCE_TICKET_PY`).

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/api-rutas.test.ts tests/cierre-consumo.test.ts tests/claude.test.ts tests/cli-tabla-comandos.test.ts tests/consumo-fiable.test.ts tests/consumo-transcripcion.test.ts tests/mcp-anotaciones.test.ts tests/mcp-server.test.ts tests/process-engine.test.ts tests/timeline.test.ts tests/value.test.ts -> 11 archivos -> Test Files 11 passed (11)  Tests 333 passed (333) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-02",
    "build_reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "environment": "local, main a075685f, Node 24",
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
    "kind": "automated-test",
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/api-rutas.test.ts tests/cierre-consumo.test.ts tests/claude.test.ts tests/cli-tabla-comandos.test.ts tests/consumo-fiable.test.ts tests/consumo-transcripcion.test.ts tests/mcp-anotaciones.test.ts tests/mcp-server.test.ts tests/process-engine.test.ts tests/timeline.test.ts tests/value.test.ts -> 11 archivos -> Test Files 11 passed (11)  Tests 333 passed (333) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:67c94329199a73ddbbbf6d16f894064a287555f9f53e43b89c7cea5d6ffd014c",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/append.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/transcript-usage.ts",
      "packages/mcp/src/tools.ts",
      "packages/server/src/timeline.ts",
      "tests/consumo-transcripcion.test.ts",
      "tests/timeline.test.ts"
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
    "technical_summary": "add-ai-usage --transcript lee la transcripción de un subagente, sin repetir message.id, y total_tokens suma entrada, caché y salida en todas las rutas.",
    "functional_summary": "El consumo de cada ticket queda con números medidos en vez de manual:.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión del subagente sonnet de implementación de este ticket; no expone agregado de tokens.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación sin acceso a los números de su sesión",
    "confidence": "medium",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ada008d6a68cc82e9",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ada008d6a68cc82e9, leído de su transcripción. claude-opus-5-5: entrada 152, escritura de caché 166220, lectura de caché 10240925, salida 59265. El total incluye la caché leída.",
    "input_tokens": 166372,
    "output_tokens": 59265,
    "total_tokens": 10466562,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ada008d6a68cc82e9",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a6ded635ebba884a3",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a6ded635ebba884a3, leído de su transcripción. claude-sonnet-5-5: entrada 112, escritura de caché 145321, lectura de caché 7785140, salida 45900. El total incluye la caché leída.",
    "input_tokens": 145433,
    "output_tokens": 45900,
    "total_tokens": 7976473,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a6ded635ebba884a3",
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
    "at": "2026-11-01T22:53:55.923Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-01T23:32:39.897Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde van los cuatro números (entrada, escritura de caché, lectura de caché, salida) de R-CON-001?\",\"eleccion\":\"En notes, por modelo; input_tokens = entrada + escritura de caché como la foto; total = los cuatro; sin claves nuevas en el esquema\",\"alternativas\":[\"claves nuevas opcionales en el bloque (cache_creation_input_tokens, cache_read_input_tokens)\",\"solo el total\"],\"criterio\":\"Conservadora y reversible: el esquema exacto del bloque (packages/core/src/blocks.ts:433-449) lo validan la implementación de referencia y las copias del harness en otros proyectos; una clave nueva haría inválido un ticket nuevo para ellas. Delegación DEL-20261101-001.\",\"fuente\":\"packages/core/src/blocks.ts:433; packages/server/src/claude.ts:631-633\",\"reversion\":\"Revertir el commit del ticket; las entradas escritas siguen válidas con el esquema actual\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-01T23:32:40.316Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué rutas cubre R-CON-002 (total uniforme)?\",\"eleccion\":\"add-ai-usage y registrar_consumo_ia desde transcripción, y la foto del cierre (guardarFotoEnTicket) para todos sus orígenes: total = entrada + escritura de caché + lectura de caché + salida + razonamiento separado; quedan fuera el total escrito a mano y el reparto process:\",\"alternativas\":[\"también validar el total escrito a mano\",\"solo la ruta de Claude\"],\"criterio\":\"Solo se puede calcular igual donde se tienen los cuatro números; el total manual y el de process: (packages/engine/src/process.ts:799-807) llegan sin desglose, y rechazarlos rompería la equivalencia con la referencia (tests/equivalence-ticketpy.test.ts:1146-1180). Delegación DEL-20261101-001.\",\"fuente\":\"packages/server/src/timeline.ts:1424-1426; packages/engine/src/append.ts:415\",\"reversion\":\"Revertir el commit; las entradas escritas no se reescriben (append-only)\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-01T23:32:40.673Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué transcripciones acepta add-ai-usage --transcript?\",\"eleccion\":\"Solo la de un subagente (<madre>/subagents/agent-<id>.jsonl), con source y session_reference claude:<madre>/agent-<id>, el mismo id que la foto\",\"alternativas\":[\"cualquier transcripción, también la de la sesión madre\"],\"criterio\":\"La foto suma a la madre el gasto de sus subagentes no separados (packages/server/src/claude.ts:688-700); registrar la madre leyendo solo su archivo daría otro total para la misma sesión y rompería R-CON-002. El id compartido hace que la regla de sesión única (append.ts:436-450) y sesionesRegistradas (timeline.ts:1380) eviten contarla dos veces. Delegación DEL-20261101-001.\",\"fuente\":\"packages/server/src/claude.ts:776; packages/engine/src/append.ts:436\",\"reversion\":\"Ampliar el patrón aceptado en un ticket posterior; revertir el commit\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-01T23:32:45.379Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-01T23:36:58.540Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-01T23:38:25.903Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo se queda el plan dentro del tope de 20 afirmaciones del precheck?\",\"eleccion\":\"La búsqueda por id del subagente solo en la CLI (el MCP recibe la ruta), --confidence sigue obligatoria, la foto se prueba con Claude y Codex, y los rechazos por id inexistente quedan implementados sin criterio propio\",\"alternativas\":[\"partir en dos tickets R-CON-001 y R-CON-002\",\"subagente también en el MCP con confidence por defecto\"],\"criterio\":\"Partir dejaría sin dueño al criterio que compara las dos rutas (R-CON-002, escenario «Dos rutas de registro», .valmen/features/corrida-eficiente/spec/s8-consumo/spec.md); lo recortado no lo pide la spec. Delegación DEL-20261101-001.\",\"fuente\":\"precheck plan: 31 afirmaciones en 24 criterios, tope 20\",\"reversion\":\"Agregar el parámetro subagente al MCP en un ticket posterior\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-01T23:42:27.065Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan respalda las cinco proposiciones. La fórmula única de total, los pasos 2, 3 y 6 y los criterios C1–C20 son coherentes con el diagnóstico. Los cambios a las pruebas existentes están declarados y el comportamiento sin las banderas nuevas se conserva.\",\"planHash\":\"sha256:8e90fa1878109ce1077584da73b74901f1c82432ad3d7d47ca67ecf69c80af32\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-FEATURE-ENGINE-CONSUMO-DESDE-TRANSCRIPCION-20261101-plan-1\",\"receiptStateHash\":\"sha256:83187a847cfb358d6fdc1ca214284d7806baf33a6f9572c7b521a67c66e4b762\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-01T23:42:35.094Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:8e90fa1878109ce1077584da73b74901f1c82432ad3d7d47ca67ecf69c80af32."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-01T23:42:35.094Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-01T23:42:47.110Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-01T23:49:13.686Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-01T23:50:08.806Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T00:10:48.939Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Cómo queda C16 si la foto del cierre nunca escribe una entrada de Codex porque esas sesiones llegan sin modelo?\",\"eleccion\":\"No aplica: se verificó la misma fórmula con opencode; dar modelo a Codex queda fuera del alcance del ticket\",\"alternativas\":[\"Dar modelo a las sesiones de Codex en este ticket\",\"Dejar C16 abierto\"],\"criterio\":\"R-CON-002 pide que total_tokens cuente igual en todas las rutas que registran; la de Codex no registra nada, así que no hay total que comparar\",\"fuente\":\"DEL-20261101-001; packages/server/src/timeline.ts (guardarFotoEnTicket); tests/consumo-transcripcion.test.ts -t C16:\",\"reversion\":\"Volver C16 a sin marcar y dar modelo a Codex en un ticket propio\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T00:10:50.075Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":873,\"borradas\":25,\"total\":898,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:15.554Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:03.854Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:04.409Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:49.064Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\",\"D-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:36.282Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:36.756Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:37.242Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:37.512Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:37.791Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:38.091Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:38.354Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
