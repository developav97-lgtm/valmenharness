---
schema_version: 2
id: FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113
title: Modelo de fase por tipo de ticket y aviso del modelo del orquestador
type: FEATURE
module: CORE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-MOD-001: El routing DEBE poder fijar el modelo de una fase por tipo de ticket
- R-MOD-003: La jornada DEBERÍA avisar cuando el modelo de la sesión orquestadora no es el del routing
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El routing DEBE poder fijar el modelo de una fase por tipo de ticket La jornada DEBERÍA avisar cuando el modelo de la sesión orquestadora no es el del routing
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: R-MOD-001 y R-MOD-003 de la spec `.valmen/features/corrida-liviana/spec/p3-modelo/spec.md`. (1) `.valmen/routing.yaml` admite una excepción por tipo de ticket para los cuatro roles de fase (`agent-analysis`, `agent-plan`, `agent-implementation`, `agent-verification`); `valmen journey brief`, `valmen resume`, `valmen perfiles`/`ver_perfiles` y el despacho desatendido resuelven el modelo de la fase con el tipo del ticket y dicen el origen («perfil …» o «excepción del tipo SYNC»). (2) `valmen journey next --wave` acepta el modelo que declara la sesión orquestadora y, si no es el del rol `orchestrator`, lo avisa en una línea con el modelo esperado, sin detener la ola. R-MOD-002 (subagente nuevo en implementación) queda en FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113, según `tickets.yaml` de la feature.
- Usuario o rol afectado: el PO que configura el routing (quiere Opus solo donde el tipo lo justifica, por ejemplo SYNC y SECURITY) y la sesión orquestadora que lanza subagentes con el alias del brief.
- Comportamiento actual: el modelo de una fase es el mismo para todos los tipos de ticket; la resolución no recibe el tipo (`rutasDelProyecto` solo admite `ejecutor` y `preset`). Ninguna salida de la corrida compara el modelo de la sesión orquestadora con el rol `orchestrator`.
- Comportamiento esperado: con `por-tipo:` declarado, un SYNC resuelve `agent-implementation` con la excepción y un BUGFIX con el perfil; sin `por-tipo:`, todas las salidas son idénticas a las de hoy. `journey next --wave --modelo-sesion claude-opus-5-5` con `orchestrator` en Sonnet imprime el aviso y la ola completa.

## Diagnóstico

- Memoria consultada (`buscar_memoria` «routing modelo por tipo de ticket excepción rol fase orchestrator aviso modelo sesión»): sin causa raíz previa. Precedentes citados: FEATURE-ADAPTER-CONTEXTO-FASES-SUBAGENTE-20261007 (`tickets/2026/FEATURE-ADAPTER-CONTEXTO-FASES-SUBAGENTE-20261007/ticket.md:55`, origen de `fasesDeSesion`) y FEATURE-MC-VISTA-MODELOS-EFECTIVOS-20261007 (`tickets/2026/FEATURE-MC-VISTA-MODELOS-EFECTIVOS-20261007/ticket.md:57`, el origen por fase que ya muestra la vista).
- Causa comprobada (con `ruta:línea`):
  - El formato no tiene dónde declarar el tipo: `analizarRouting` (`packages/adapter/src/routing.ts:928`) solo lee `preset` y `roles` (`packages/adapter/src/routing.ts:930`, `packages/adapter/src/routing.ts:937`) y el tipo `Routing` (`packages/adapter/src/routing.ts:842`) no tiene campo para excepciones.
  - La resolución no conoce el tipo: `resolveRouting` (`packages/adapter/src/routing.ts:993`) elige con la precedencia override → `playwright:` → perfil → preset → sistema (`packages/adapter/src/routing.ts:1029`), y `rutasDelProyecto` (`packages/adapter/src/routing.ts:1544`) solo recibe `ejecutor` y `preset`.
  - El tipo del ticket no viaja hasta la fase: `buildResumeContext` llama a `fasesDeSesion` con `cliente` y `estado` (`packages/engine/src/resume.ts:122`) aunque tiene `fields.type` a mano; `fasesDeSesion` (`packages/adapter/src/routing.ts:1286`) resuelve con `rutasDelProyecto(root, { ejecutor })` (`packages/adapter/src/routing.ts:1298`). El brief hereda esas fases (`packages/engine/src/journey-brief.ts:196`) y su «Modelo de tu fase».
  - El origen solo distingue fuente y perfil: `RouteSource` (`packages/adapter/src/routing.ts:849`) y `renderFases` (`packages/engine/src/resume.ts:216`) imprimen `perfil <id>` o la fuente; no hay forma de decir «excepción del tipo SYNC».
  - Las claves del YAML del harness son minúsculas: `parseConfig` exige `^[a-z][a-z0-9-]*$` (`packages/adapter/src/config.ts:42`), así que `SYNC:` como clave se rechaza; el tipo se declara en minúsculas (`sync:`) y se normaliza contra `TICKET_TYPES` (`packages/core/src/contract.ts:96`).
  - R-MOD-003: el rol `orchestrator` (`packages/adapter/src/routing.ts:96`) solo tiene de consumidor el chat de Mission Control; `journeyNextCommand` (`packages/cli/src/commands.ts:4407`) no recibe ningún modelo de sesión (banderas en `packages/cli/src/command-table.ts:353`) y no hay en el harness una bandera que declare el modelo de la sesión (búsqueda de `--modelo`/`modelo-sesion` en `packages/cli/src`, `packages/engine/src` y `packages/mcp/src`: sin resultados). El perfil vigente `claude-code-completo` pone `orchestrator` en `claude-sonnet-5-5` (`packages/adapter/src/routing.ts:521`).
- Hipótesis pendientes:
  - Ninguna sobre la causa. Por confirmar al implementar: que `parseYamlSubset` (`packages/core/src/yaml.ts:532`) lee un mapa de tres niveles (`por-tipo` → tipo → rol) igual que `profiles.yaml`; si no, la excepción admite la forma corta `rol: <modelo>` y se dice en el plan.
- Consumidores afectados:
  - Resuelven fases y cambian solo si hay `por-tipo:`: `fasesDeSesion` en `buildResumeContext` (`packages/engine/src/resume.ts:122`) → `valmen resume`, `reanudar_ticket` y `valmen journey brief` (`packages/engine/src/journey-brief.ts:196`); `valmen perfiles` (`packages/cli/src/setup.ts:438`) y `ver_perfiles` (`packages/mcp/src/tools.ts:2245`, `packages/mcp/src/tools.ts:3667`), que hoy no reciben ticket ni tipo; `GET /api/modelos/fases` (`packages/server/src/server.ts:1872`), que sigue sin tipo.
  - Despacho desatendido: `resolverModeloDeFase` y `resolverDespachoDeFase` (`packages/engine/src/journey-phases.ts:120`, `packages/engine/src/journey-phases.ts:138`), llamados desde `packages/engine/src/autonomous-run.ts:451` y `packages/engine/src/journey-preparation.ts:211`, `packages/engine/src/journey-preparation.ts:257`; sin el tipo, un SYNC desatendido correría con el modelo del perfil mientras su brief dice el de la excepción.
  - Escritores de `routing.yaml` que perderían la sección: `renderRouting` (`packages/adapter/src/routing.ts:1774`) solo escribe `preset` y `roles`; lo usan `routingFromForm` (`packages/server/src/routing.ts:329`), llamado por `PUT /api/routing` (`packages/server/src/server.ts:1796`), la vista previa (`packages/server/src/server.ts:2014`) y `valmen routing set/clear` (`packages/cli/src/setup.ts:292`, `packages/cli/src/setup.ts:364`), y `migrateRouting` (`packages/cli/src/commands.ts:815`). Guardar desde Mission Control borraría `por-tipo:` en silencio.
  - Pruebas que fijan lo actual y deben seguir verdes: el render y el parser inversos (`tests/routing.test.ts:405`), el consumidor no vacío de cada rol (`tests/routing.test.ts:130`), «Modelos por fase (cliente: claude)» y «perfil claude-code-completo» (`tests/mcp-server.test.ts:1888`, `tests/mcp-server.test.ts:1889`, `tests/next-step.test.ts:733`).
- Archivos y flujo investigados: `.valmen/routing.yaml` y `.valmen/profiles.yaml` (perfil `claude-code-completo` elegido para el proyecto y para `claude`) → `readProjectRouting` (`packages/adapter/src/routing.ts:1491`) → `rutasDelProyecto` → `resolveRouting` → `fasesDeSesion` → `buildResumeContext` → `renderFases` / `renderBriefDeSubagente` (`packages/engine/src/journey-brief.ts:165`); `journeyNextCommand` → `calcularOlaDeJornada` (`packages/engine/src/journey-wave.ts:193`) → `renderOlaDeJornada` (`packages/engine/src/journey-wave.ts:468`); skill `corrida-orquestada` (`.valmen/skills/corrida-orquestada/SKILL.md:18`), donde la sesión orquestadora pide la ola.
- Riesgos y compatibilidad: sin `por-tipo:` y sin `--modelo-sesion`, ninguna salida cambia (el campo nuevo de `Routing` solo aparece si se declara, y el origen nuevo es un campo opcional, no un valor nuevo de `RouteSource`, para no romper los `switch` de la vista ni el JSON de `/api/routing`). Riesgo principal: un escritor de `routing.yaml` que no conozca la sección la borra; se cubre haciendo que `renderRouting` la escriba y que `routingFromForm` reciba la declarada. Una excepción con un rol que no es de fase o un tipo inexistente se rechaza al leer, con el mismo criterio que un rol inexistente (`packages/adapter/src/routing.ts:947`). El aviso del orquestador es informativo: no cambia el código de salida.
- Impactos de sync, migración, Docker o despliegue: ninguno; es configuración del propio harness (`.valmen/routing.yaml`), sin migración de datos: un archivo sin la sección se lee igual.

## Plan

- Gate de plan y aprobación: pendiente; lo decide la política por defecto del PO (`valmen approve-by-authorization` si la compuerta da APPROVE) o el revisor (`valmen review-agent --record` si da REVIEW), no el subagente que planifica.
- Modo de trabajo: harness completo (feature corrida-liviana, sprint S1); toca adaptador, motor, CLI, MCP y servidor.
- Alcance: `packages/adapter/src/routing.ts` (formato `por-tipo:`, `resolveRouting`, `rutasDelProyecto`, `fasesDeSesion`, `modeloDeFase`, `despachoDeFase`, `renderRouting`, consumidor del rol `orchestrator`), `packages/engine/src/resume.ts` (`buildResumeContext`, `renderFases`), `packages/engine/src/journey-phases.ts` y sus llamadores, `packages/cli/src/setup.ts` (`valmen perfiles --tipo`, `routing set/clear`), `packages/cli/src/commands.ts` (`journeyNextCommand`), `packages/cli/src/command-table.ts` y la ayuda de `packages/cli/src/main.ts`, `packages/mcp/src/tools.ts` (`ver_perfiles`), `packages/server/src/routing.ts` (`routingFromForm`) y `packages/server/src/server.ts` (sus dos llamadores), la línea de la ola en `.valmen/skills/corrida-orquestada/SKILL.md:18` (y su proyección con `valmen sync`), y una prueba nueva, `tests/routing-por-tipo.test.ts`. Exclusiones: R-MOD-002 (ticket FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113), la pantalla de Mission Control (`packages/server/web/index.html`: no edita `por-tipo:`, solo lo conserva al guardar), `GET /api/modelos/fases` (sigue sin tipo), los presets y perfiles incorporados, y `.valmen/routing.yaml` del proyecto, que no se cambia.
- Decisiones del agente: D-001 (sección `por-tipo:` de primer nivel con el tipo en minúsculas y solo roles `agent-*`), D-002 (bandera opcional `--modelo-sesion` en `journey next --wave`) y D-003 (el despacho desatendido también aplica la excepción), registradas con `valmen agent-decision`; se ratifican antes de cerrar.
- Formato: `por-tipo:` → `<tipo en minúsculas>:` → `<rol agent-*>:` con la forma corta (`agent-implementation: <modelo>`) o la larga (`provider`, `model`, `effort`), igual que `roles:`. `Routing` gana el campo opcional `porTipo?: Record<TicketType, Record<rol, RoleRoute>>`, presente solo si el archivo declara la sección. La excepción gana sobre override, perfil y preset del rol, solo para ese tipo; la ruta resuelta lleva `source: "proyecto"` y el campo opcional `excepcionDeTipo: "SYNC"`. `RouteSource` no cambia.
- Compatibilidad hacia atrás: qué hace cada consumidor tras el cambio.
  - `parseRouting`/`parseRoutingTolerante` (`packages/adapter/src/routing.ts:909`, `:923`): sin `por-tipo:` devuelven el mismo objeto `{ preset, roles }` (no se agrega la clave), así que `tests/routing.test.ts:405-417` sigue igual. Un `por-tipo:` mal formado ahora falla al leer, como un rol inexistente (`packages/adapter/src/routing.ts:947`); hoy esa clave se ignoraba en silencio, y ningún archivo del repo la tiene.
  - `resolveRouting` (`packages/adapter/src/routing.ts:993`) y `rutasDelProyecto` (`packages/adapter/src/routing.ts:1544`): parámetro nuevo opcional `tipo`; sin él, o sin excepción para ese tipo, el resultado es idéntico. Lo llaman sin tipo y sin cambio `gateRoutingFor`, `architectRoutingFor`, `cascadeRoutingFor`, `packages/engine/src/reviewer.ts:294`, `packages/engine/src/code-review.ts:427`, `packages/cli/src/setup.ts:252`, `packages/server/src/routing.ts:277-296` y `packages/server/src/chat.ts:150-151`.
  - `fasesDeSesion` (`packages/adapter/src/routing.ts:1286`): opción nueva `tipo`. `buildResumeContext` (`packages/engine/src/resume.ts:122`) la pasa con `fields.type`: `valmen resume`, `reanudar_ticket` y `valmen journey brief` cambian solo con una excepción declarada para el tipo del ticket. `GET /api/modelos/fases` (`packages/server/src/server.ts:1872`) no la pasa: sin cambio.
  - `renderFases` (`packages/engine/src/resume.ts:216`): con `origen.tipo` imprime «excepción del tipo SYNC» en lugar de la fuente; sin él, la misma línea de hoy, así que `tests/mcp-server.test.ts:1888-1889` y `tests/next-step.test.ts:733` no cambian.
  - `modeloDeFase`/`despachoDeFase` (`packages/adapter/src/routing.ts:1102`, `:1158`): con una ruta de excepción, el motivo dice «excepción del tipo SYNC»; sin ella, el mismo texto. `resolverModeloDeFase`/`resolverDespachoDeFase` (`packages/engine/src/journey-phases.ts:120`, `:138`) ganan el `tipo` opcional; lo pasan `packages/engine/src/autonomous-run.ts:451` (`selected.fields.type`) y `packages/engine/src/journey-preparation.ts:211`, `:257` (`ticket.fields.type`).
  - `valmen perfiles` (`packages/cli/src/setup.ts:438`) y `ver_perfiles` (`packages/mcp/src/tools.ts:2245`, `:3667`): bandera y propiedad opcionales `--tipo`/`tipo`; sin ellas, la salida de hoy (`tests/mcp-server.test.ts:1849-1890` sigue igual). Un tipo fuera de `TICKET_TYPES` es un error de uso.
  - Escritores de `routing.yaml`: `renderRouting` (`packages/adapter/src/routing.ts:1774`) escribe `por-tipo:` después de `roles:` solo si existe, así que el texto sin la sección no cambia; `routingFromForm` (`packages/server/src/routing.ts:329`) acepta `porTipo` opcional; lo pasan `valmen routing set/clear` (`packages/cli/src/setup.ts:292`, `:364`) con lo declarado, y `PUT /api/routing` y la vista previa (`packages/server/src/server.ts:1796`, `:2014`) con el `porTipo` del archivo vigente; `migrateRouting` (`packages/cli/src/commands.ts:815`) lo conserva porque reescribe con `renderRouting`. `PUT /api/routing` con `text` crudo (`packages/server/src/server.ts:1788`) escribe lo que llega, como hoy.
  - `journeyNextCommand` (`packages/cli/src/commands.ts:4407`): bandera nueva `--modelo-sesion <id>` en `packages/cli/src/command-table.ts:353`; sin ella la salida es byte a byte la de hoy (`tests/jornada-siguiente-paso.test.ts:313` sigue igual). Con ella, compara con `mismoModelo` (`packages/adapter/src/routing.ts:1385`) contra el rol `orchestrator` de `rutasDelProyecto(root, { ejecutor: "claude" })` —el cliente de la corrida orquestada— y antepone una línea `Aviso: la sesión orquestadora corre <declarado>; el routing pide <esperado> para orchestrator.`; el código de salida no cambia.
  - Rol `orchestrator` (`packages/adapter/src/routing.ts:96`): su `consumer` pasa a «POST /api/chat/config, valmen journey next --wave»; `tests/routing.test.ts:130` solo exige que no esté vacío, y el chat de configuración (`tests/config-chat.test.ts:365-409`) no lee ese texto.
  - Skill `corrida-orquestada`: la línea 18 nombra `--modelo-sesion <tu modelo>`; `tests/skill-corrida-orquestada.test.ts` y `tests/skills-catalogo-tope.test.ts` deben seguir verdes (C19). Si el tope de la skill no admite la frase, no se toca la skill y la bandera queda en la ayuda de `main.ts`.
- Pruebas existentes que cambian a propósito: ninguna. Si alguna prueba existente se pone en rojo, se detiene y se reporta en el ticket con su salida.
- Pasos ordenados:
  1. Prueba primero: crear `tests/routing-por-tipo.test.ts` con un proyecto de fixture (`.valmen/profiles.yaml` con `claude-code-completo` elegido, `.valmen/routing.yaml` con `por-tipo: sync: agent-implementation` en `claude-code`/`claude-opus-5-5`) y tickets BUGFIX y SYNC en `approved`. Un `it` por criterio con el prefijo que filtra su anotación («C1:» … «C18:»). Correr `npx vitest run tests/routing-por-tipo.test.ts` y verlo en rojo; C10, C17 y C18 describen lo de hoy y pueden pasar desde el principio (C1–C18).
  2. Formato: en `analizarRouting` (`packages/adapter/src/routing.ts:928`) leer `readMap(config, "por-tipo")`, validar cada tipo contra `TICKET_TYPES` (en mayúsculas) y cada rol contra los cuatro `agent-*` de `FASES_DEL_AGENTE`, con la misma lectura de forma corta y larga que `roles:`; agregar `porTipo` a `Routing` solo si hay entradas (C1, C2, C3).
  3. Escritura: `renderRouting` (`packages/adapter/src/routing.ts:1774`) emite `por-tipo:` con los tipos en minúsculas y orden estable; `routingFromForm` (`packages/server/src/routing.ts:329`) acepta y pasa `porTipo`; `valmen routing set/clear` (`packages/cli/src/setup.ts:292`, `:364`) pasan `declarado.porTipo`; `packages/server/src/server.ts:1796` y `:2014` pasan el `porTipo` de `readProjectRouting(context.root)` leído con tolerancia (C4, C13, C14).
  4. Resolución: `resolveRouting` recibe `tipo?: string`; si `routing.porTipo?.[tipo]?.[rol]` existe, gana con `source: "proyecto"` y `excepcionDeTipo: tipo`. `rutasDelProyecto` y `fasesDeSesion` reenvían `tipo`; `FaseDeSesion.origen` gana `tipo?` (C5, C7, C10).
  5. Origen visible: `renderFases` (`packages/engine/src/resume.ts:216`) imprime «excepción del tipo <TIPO>» cuando `origen.tipo` existe; `modeloDeFase` y `despachoDeFase` lo dicen en su `motivo` (C6, C8).
  6. Tipo del ticket: `buildResumeContext` (`packages/engine/src/resume.ts:122`) pasa `tipo: fields.type`, con lo que el brief (`packages/engine/src/journey-brief.ts:196`) y «Modelo de tu fase» salen con la excepción (C9).
  7. Perfiles: `perfilesCommand` (`packages/cli/src/setup.ts:397`) acepta `--tipo` (validado contra `TICKET_TYPES`) y lo pasa a `fasesDeSesion`; `ver_perfiles` (`packages/mcp/src/tools.ts:2245`, `:3667`) agrega la propiedad `tipo` con `enum` de `TICKET_TYPES`; `perfiles` en `packages/cli/src/command-table.ts:271` suma `--tipo` y la ayuda de `main.ts` la nombra (C11).
  8. Despacho: `resolverModeloDeFase` y `resolverDespachoDeFase` (`packages/engine/src/journey-phases.ts:120`, `:138`) reciben `tipo?` y lo pasan a `rutasDelProyecto`; los llamadores de `packages/engine/src/autonomous-run.ts:451` y `packages/engine/src/journey-preparation.ts:211`, `:257` pasan el tipo del ticket (C12).
  9. Aviso del orquestador: `journeyNextCommand` (`packages/cli/src/commands.ts:4407`) lee `--modelo-sesion`; si `mismoModelo(declarado, orchestrator.model)` es falso, antepone la línea de aviso a `renderOlaDeJornada`; la bandera va en `packages/cli/src/command-table.ts:353` y en la ayuda de `main.ts:286`; el `consumer` del rol `orchestrator` (`packages/adapter/src/routing.ts:96-99`) la nombra; la línea 18 de `.valmen/skills/corrida-orquestada/SKILL.md` pide `--modelo-sesion <tu modelo>` y se proyecta con `valmen sync` (C15, C16, C17, C18).
  10. Regresión: `npx vitest run tests/routing-por-tipo.test.ts` en verde, y el comando de C19 en verde sin editar ninguna de esas pruebas (C19).
  11. Compilación: `npx tsc --build tsconfig.build.json` sin errores (C20).
  12. Entrega: `## Pruebas` con los comandos de los pasos 10 y 11 desde la raíz del worktree; validación manual para el responsable: agregar a `.valmen/routing.yaml` de una copia `por-tipo: { sync: { agent-implementation: { provider: claude-code, model: claude-opus-5-5, effort: high } } }` y comparar `valmen journey brief --id <un SYNC en approved> --cliente claude` contra uno de un BUGFIX; correr `valmen journey next --wave --modelo-sesion claude-opus-5-5` y ver el aviso.
- Pseudocódigo del paso 4:
  ```text
  para cada rol:
    excepcion = tipo ? routing.porTipo?.[tipo]?.[rol] : undefined
    si excepcion: ruta = excepcion, source = "proyecto", excepcionDeTipo = tipo
    si no: precedencia de hoy (override → playwright → perfil → preset → sistema)
  ```
- Impactos declarados: ninguno de sincronización, migración ni contenedores; el ticket no los declara y el cambio solo agrega una sección opcional a la configuración del harness.
- Tamaño previsto: unas 560 líneas (190 de producción, 370 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket con `git revert`; un `routing.yaml` que ya declare `por-tipo:` debe perder esa sección antes, porque el parser anterior no la conoce y la ignoraría (no hay datos que migrar).

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->

## Criterios de aceptación

- [x] C1 (R-MOD-001): `parseRouting` de un archivo con `por-tipo:` → `sync:` → `agent-implementation:` devuelve esa ruta como excepción del tipo `SYNC`.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C1:" -->
- [x] C2 (R-MOD-001): `parseRouting` rechaza una excepción por tipo sobre un rol que no es de fase (por ejemplo `gate-judge`).
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C2:" -->
- [x] C3 (R-MOD-001): `parseRouting` rechaza una excepción con un tipo que no está en `TICKET_TYPES`.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C3:" -->
- [x] C4 (R-MOD-001): `parseRouting(renderRouting(routing))` devuelve un routing igual al original cuando declara `por-tipo:`.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C4:" -->
- [x] C5 (R-MOD-001): Con `agent-implementation` en Sonnet por el perfil más la excepción SYNC en Opus, `fasesDeSesion` de un BUGFIX resuelve la implementación con `claude-sonnet-5-5`.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C5:" -->
- [x] C6 (R-MOD-001): En ese escenario, la línea de implementación de `renderFases` para el BUGFIX dice «perfil claude-code-completo».
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C6:" -->
- [x] C7 (R-MOD-001): En el mismo routing, `fasesDeSesion` de un SYNC resuelve la implementación con `claude-opus-5-5`.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C7:" -->
- [x] C8 (R-MOD-001): La línea de implementación de `renderFases` para el SYNC dice «excepción del tipo SYNC».
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C8:" -->
- [x] C9 (R-MOD-001): El brief de `valmen journey brief` de un SYNC en `approved` imprime «Modelo de tu fase (implementation): claude-opus-5-5».
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C9:" -->
- [x] C10 (R-MOD-001): Sin `por-tipo:` en el archivo, `fasesDeSesion` con tipo SYNC devuelve lo mismo que sin tipo.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C10:" -->
- [x] C11 (R-MOD-001): `ver_perfiles` con `tipo: "SYNC"` muestra «excepción del tipo SYNC» en la fase de implementación.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C11:" -->
- [x] C12 (R-MOD-001): `resolverDespachoDeFase` de la implementación con tipo SYNC despacha con `claude-opus-5-5`.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C12:" -->
- [x] C13 (R-MOD-001): `routingFromForm` con la sección `por-tipo` declarada escribe un texto que la conserva.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C13:" -->
- [x] C14 (R-MOD-001): `valmen routing set <rol>` sobre un archivo con `por-tipo:` deja la sección en el archivo.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C14:" -->
- [x] C15 (R-MOD-003): `valmen journey next --wave --modelo-sesion claude-opus-5-5` con `orchestrator` en Sonnet imprime una línea de aviso que nombra `claude-sonnet-5-5` como el modelo esperado.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C15:" -->
- [x] C16 (R-MOD-003): En ese caso `journey next --wave` sale con código 0.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C16:" -->
- [x] C17 (R-MOD-003): Con `--modelo-sesion` igual al del rol `orchestrator`, la salida de `journey next --wave` no lleva el aviso.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C17:" -->
- [x] C18 (R-MOD-003): Sin `--modelo-sesion`, la salida de `journey next --wave` no lleva el aviso.
      <!-- test: npx vitest run tests/routing-por-tipo.test.ts -t "C18:" -->
- [x] C19 (regresión): Las pruebas existentes que lista el comando de este criterio pasan sin editarlas.
      <!-- test: npx vitest run tests/routing.test.ts tests/roles-ejecucion.test.ts tests/journey-brief.test.ts tests/journey-brief-comandos.test.ts tests/next-step.test.ts tests/jornada-siguiente-paso.test.ts tests/journey-wave.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/cli-tabla-comandos.test.ts tests/vista-modelos-ajustes.test.ts tests/perfiles-pantalla.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-catalogo-tope.test.ts -->
- [x] C20 (regresión): El monorepo compila sin errores.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

`packages/adapter/src/routing.ts`: sección `por-tipo:` (parser `leerPorTipo`, campo `Routing.porTipo`, `renderRouting`), `resolveRouting`/`rutasDelProyecto`/`fasesDeSesion` con `tipo`, origen «excepción del tipo» en `modeloDeFase` y `despachoDeFase`, `consumer` del rol `orchestrator`. `packages/engine`: `resume.ts` (`tipo` del ticket, `renderFases`), `journey-phases.ts` y sus llamadores. `packages/cli`: `perfiles --tipo`, `routing set/clear` conservan la sección, `journey next --wave --modelo-sesion`. `packages/mcp`: `ver_perfiles.tipo`. `packages/server`: `routingFromForm` y `PUT /api/routing` conservan `por-tipo:`. Prueba nueva: `tests/routing-por-tipo.test.ts`. Prueba primero: 12 de 18 en rojo antes de implementar.

## Pruebas

Directorio de ejecución: la raíz del worktree (o del repositorio tras integrar). Requisitos de ambiente: Node 24 y `npm install` hecho; sin red.

1. `npx vitest run tests/routing-por-tipo.test.ts` — 18 pruebas en verde (C1–C18).
2. `npx vitest run tests/routing.test.ts tests/roles-ejecucion.test.ts tests/journey-brief.test.ts tests/journey-brief-comandos.test.ts tests/next-step.test.ts tests/jornada-siguiente-paso.test.ts tests/journey-wave.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/cli-tabla-comandos.test.ts tests/vista-modelos-ajustes.test.ts tests/perfiles-pantalla.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-catalogo-tope.test.ts` — 14 archivos, 567 pruebas en verde, sin editar ninguna (C19).
3. `npx tsc --build tsconfig.build.json` — sin errores (C20).

Validación manual para el responsable: en una copia del proyecto, agregar a `.valmen/routing.yaml` `por-tipo:` → `sync:` → `agent-implementation:` con `provider: claude-code`, `model: claude-opus-5-5`, `effort: high`; comparar `valmen journey brief --id <un SYNC en approved> --cliente claude` contra el de un BUGFIX (el SYNC dice «Modelo de tu fase (implementation): claude-opus-5-5» y «excepción del tipo SYNC»); correr `valmen journey next --wave --modelo-sesion claude-opus-5-5` con `orchestrator` en Sonnet y ver la línea `Aviso:`.

Desvío del plan: la línea 18 de `.valmen/skills/corrida-orquestada/SKILL.md` no se tocó. El catálogo (`skills/corrida-orquestada/SKILL.md`) ya excede el tope de 6 500 B por 141 B (cambio de otro ticket, previo a este), así que no admite la frase; la bandera queda en la ayuda de `main.ts`, como declara el plan.

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/routing-por-tipo.test.ts 18/18 y 567 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-13",
    "build_reference": "commit:be6d9cc430d7e4552ae4dbe0be51e5f334bfe492",
    "environment": "checkout principal, Node 24, main en be6d9cc4",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-13",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Si ya hiciste las pruebas y pasaron ratifica y cierra"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-13",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.",
    "reference": "commit:a8c2f5a4c26bdc34888b622c4af24a364a285baa",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-13",
    "kind": "x-e2e",
    "description": ".valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish",
    "reference": "commit:1c791c3a631df5a107967a93e38128c1d7aa7113",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-13",
    "kind": "automated-test",
    "description": "tests/routing-por-tipo.test.ts 18/18 y 567 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10",
    "reference": "worktree:sha256:8cd1705251be13077bd53e3e622a9ba8cc23d7d36f5cea5ef23d1398efcfd5b3",
    "point_id": null,
    "affected_files": [
      "packages/adapter/src/routing.ts",
      "packages/engine/src/resume.ts",
      "packages/cli/src/main.ts"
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
    "date": "2026-11-13",
    "technical_summary": "Sección por-tipo: en routing.yaml que los escritores conservan, resolución del modelo con el tipo del ticket y aviso con --modelo-sesion.",
    "functional_summary": "El modelo de cada fase se puede fijar por tipo de ticket y la corrida avisa si el orquestador no usa el del routing.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: cambio del harness, sin despliegue."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-sonnet",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aee7a007a2e24bda9",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aee7a007a2e24bda9, leído de su transcripción. claude-opus-5-5: entrada 118, escritura de caché 145802, lectura de caché 7642039, salida 34119. El total incluye la caché leída.",
    "input_tokens": 145920,
    "output_tokens": 34119,
    "total_tokens": 7822078,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aee7a007a2e24bda9",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aa5c3625de4ce9103",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aa5c3625de4ce9103, leído de su transcripción. claude-sonnet-5-5: entrada 110, escritura de caché 180921, lectura de caché 8035124, salida 34262. El total incluye la caché leída.",
    "input_tokens": 181031,
    "output_tokens": 34262,
    "total_tokens": 8250417,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aa5c3625de4ce9103",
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
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:12.165Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:42.350Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde y cómo se declara la excepción por tipo de ticket en routing.yaml?\",\"eleccion\":\"Sección de primer nivel por-tipo: con el tipo en minúsculas (sync:) y debajo solo roles de fase agent-*; se normaliza contra TICKET_TYPES\",\"alternativas\":[\"clave por-tipo dentro de cada rol de roles:\",\"tipo en mayúsculas como clave\"],\"criterio\":\"Una excepción dentro de roles: obligaría a fijar el rol base y anularía el perfil; las claves del YAML del harness solo admiten minúsculas\",\"fuente\":\"packages/adapter/src/config.ts:42\",\"reversion\":\"Quitar la sección por-tipo: del archivo; sin ella la resolución es la de hoy\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:42.761Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo declara la sesión orquestadora su modelo para el aviso de R-MOD-003?\",\"eleccion\":\"Bandera opcional --modelo-sesion <id> en valmen journey next --wave; sin ella no se imprime aviso\",\"alternativas\":[\"variable de entorno\",\"leer el modelo del transcript del cliente\"],\"criterio\":\"No hay en el harness una forma de declarar el modelo de la sesión; journey next --wave es el comando con que la corrida arranca y se retoma; opcional y sin aviso por defecto conserva la salida actual\",\"fuente\":\"packages/cli/src/commands.ts:4407\",\"reversion\":\"Retirar la bandera; la ola no cambia\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:43.122Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿El despacho desatendido también aplica la excepción por tipo?\",\"eleccion\":\"Sí: resolverModeloDeFase y resolverDespachoDeFase reciben el tipo opcional del ticket que ya tienen sus llamadores\",\"alternativas\":[\"dejarlo fuera del alcance y documentar la divergencia\"],\"criterio\":\"Sin el tipo, un SYNC desatendido correría con otro modelo que el que dice su brief; es la opción que mantiene una sola resolución\",\"fuente\":\"packages/engine/src/journey-phases.ts:138\",\"reversion\":\"No pasar el tipo en los llamadores; vuelve al modelo del perfil\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T03:02:48.312Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T03:08:07.807Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T03:12:12.011Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:ae1a4b18ec06646924bc4d39ca174b1b7430598a9107e1a057a8eff90c6aa3b4\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113-plan-1\",\"receiptStateHash\":\"sha256:599eafc7397d95df65455e3da08b8fae83c7218cd44a08c47f8ab6a061adda9c\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T03:12:12.463Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:ae1a4b18ec06646924bc4d39ca174b1b7430598a9107e1a057a8eff90c6aa3b4."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T03:12:12.463Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T03:12:29.724Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T03:19:11.626Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T03:19:12.378Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T03:19:34.531Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":596,\"borradas\":54,\"total\":650,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/routing.ts\",\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/cli/src/setup.ts\",\"packages/engine/src/autonomous-run.ts\",\"packages/engine/src/journey-phases.ts\",\"packages/engine/src/journey-preparation.ts\",\"packages/engine/src/resume.ts\",\"packages/mcp/src/tools.ts\",\"packages/server/src/routing.ts\",\"packages/server/src/server.ts\",\"tests/routing-por-tipo.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T04:02:07.400Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:56.349Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:13.389Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:13.883Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:14.097Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:14.291Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:14.517Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:14.808Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:14.994Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:15.176Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:15.363Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:15.546Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
