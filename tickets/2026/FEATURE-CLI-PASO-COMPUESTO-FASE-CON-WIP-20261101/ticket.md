---
schema_version: 2
id: FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101
title: Paso compuesto que cierra la fase del subagente con commit WIP y salida corta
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
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101

## Solicitud original

Parte del sprint: Lo que se apoya en las bases: el paso compuesto que cierra la fase con WIP, el cierre de la delegación al terminar, el E2E visual por ticket de pantalla y la calibración de plan contra los recibos reales.
- R-CLI-003: DEBE existir un paso compuesto que cierre la fase del subagente con salida corta
- R-CRT-001: El subagente DEBE dejar un commit WIP en su rama al terminar cada fase
Depende de: FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: DEBE existir un paso compuesto que cierre la fase del subagente con salida corta El subagente DEBE dejar un commit WIP en su rama al terminar cada fase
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

- Alcance: el cierre de las fases de análisis y de plan de un subagente de la corrida orquestada en un solo comando de salida corta (R-CLI-003), y el commit WIP del ticket en la rama del worktree al terminar análisis, plan e implementación (R-CRT-001). Se amplía `valmen delegation advance` con `--phase analysis|plan` en vez de crear un comando nuevo (D2 del diseño, decisión D-001). La fase de implementación no gana paso compuesto: su cadena (qa-mechanical, consumo, secrets, `awaiting_user_tests`) ya está en el brief y su WIP es una línea del contrato.
- Usuario o rol afectado: el subagente de cada fase (análisis y plan en Opus, implementación en Sonnet) y el orquestador que integra su rama; indirectamente el PO, que hoy paga la ceremonia y recupera los cortes.
- Comportamiento actual: el subagente corre cuatro comandos por fase —`validate`, `transition`, `precheck` y `gate`— (`packages/engine/src/journey-brief.ts:254-287`) y lee la salida completa del gate, de varias decenas de líneas (`packages/engine/src/gate.ts:1150-1338`). Al terminar el análisis o el plan no commitea nada: el siguiente paso se lo prohíbe («hacer commit o push», `packages/engine/src/next-step.ts:102-105`, que el brief reproduce en «No hagas», `packages/engine/src/journey-brief.ts:170`), y un corte deja el ticket del worktree sin commitear y distinto del de su rama (JOR-20261028, revisión adjunta, líneas 20-22 y 100-105).
- Comportamiento esperado: `valmen delegation advance --id <ID> --phase analysis|plan [--evaluator cascade]` corre la revisión previa de la fase, valida, mueve el ticket al estado donde la compuerta aplica (`analyzed` o `planned`) y corre la compuerta; imprime a lo sumo diez líneas —resultado, recibo, siguiente paso con quién decide y su comando, y el comando del commit WIP con los archivos del ticket que cambiaron—, no aprueba nada y no avanza más allá de su fase. Un REVIEW o un BLOCK deja el ticket en el estado de su compuerta y la salida dice quién decide y con qué comando. El brief nombra ese paso en cada fase y manda el commit WIP al terminar análisis, plan e implementación.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  1. No hay un paso compuesto por fase. `delegation advance` (`packages/cli/src/delegation.ts:149-232`) es el único que encadena validate, transición y compuerta con salida corta —descarta la salida del gate y lee solo el recibo (`packages/cli/src/ceremony.ts:119-127`), y responde en una línea (`packages/cli/src/delegation.ts:228-231`) o en la de parada (`packages/cli/src/delegation.ts:103`)—, pero recorre todas las fases de una vez: desde `analyzed`, con la compuerta `analysis` aprobada, mueve a `planned` y corre la compuerta `plan` (`packages/cli/src/delegation.ts:175-197`) aunque `## Plan` esté vacío; aprueba el plan citando la delegación (`packages/cli/src/delegation.ts:201-210`) y deja el ticket en `in_progress` (`packages/cli/src/delegation.ts:214-217`). En la corrida orquestada el subagente de análisis no escribió el plan y «los subagentes no aprueban» (`.valmen/skills/corrida-orquestada/SKILL.md:10`, `:28`), así que reutilizarlo tal cual no sirve: hace falta limitarlo a una fase.
  2. `delegation advance` no corre la revisión previa antes de mover el ticket: la corre la compuerta por dentro (`packages/engine/src/gate.ts:775-790`) cuando el ticket ya está en `analyzed` o `planned` (las compuertas solo aplican ahí: `packages/gate/src/definitions.ts:45`, `:209`; `packages/engine/src/gate.ts:525-535`). Un análisis incompleto queda movido y sin recibo.
  3. Su REVIEW se resuelve por la delegación con `--reason` (`packages/cli/src/ceremony.ts:143-148`), mientras que el siguiente paso del motor manda el REVIEW al revisor (`valmen review-agent --record`) o a la política por defecto (`valmen approve-by-authorization`) (`packages/engine/src/next-step.ts:204-240`). La salida de un paso por fase tiene que decir lo que dice el motor, no lo de la delegación.
  4. El commit WIP no existe en ninguna parte: el contrato del brief solo pide «Commit solo en la rama del worktree» sin fase (`packages/engine/src/journey-brief.ts:332`), y el «No hagas» de análisis y plan prohíbe cualquier commit (`packages/engine/src/next-step.ts:102-105`, usado en `:279`, `:289`, `:300`, `:314`, `:327`).
  5. La delegación vive en un archivo append-only versionado (`.valmen/delegations/DEL-….jsonl`, `git ls-files`), y `advance` le anexa eventos en cada parada y avance (`packages/cli/src/delegation.ts:98-102`, `:223-227`). Desde tres worktrees en paralelo, esas líneas terminan en el mismo final de archivo y chocan al integrar; además `resolveDelegation` toma la última del registro del worktree (`packages/engine/src/delegation.ts:173-198`), que puede no tener la delegación si se otorgó después de crear el worktree.
- Hipótesis pendientes: qué archivos deja sucios exactamente una compuerta con cascada además del ticket y `.valmen/receipts/<ID>.jsonl`; se comprueba en este mismo ticket con `git status --porcelain` tras su compuerta `analysis`, y el plan fija la lista con ese dato. Si `transition` toca `tickets/index.md`, entra en la lista del WIP.
- Consumidores afectados:
  - `packages/cli/src/delegation.ts:495-506` (despacho de `advance`) y `:490` (resuelve la delegación antes del subcomando): la fase nueva no debe exigir delegación.
  - `packages/cli/src/command-table.ts:314-317`: la entrada de `delegation advance` declara sus banderas; sin `--phase` el parser la rechaza.
  - `packages/cli/src/main.ts:487-490`: la ayuda de `delegation advance`.
  - `packages/cli/src/main.ts:2033-2050`: el `runGate` inyectado, que ya pasa `--evaluator` a `analysis` y `plan`; no cambia.
  - `packages/mcp/src/tools.ts:2143-2160` y `:3496-3522` (`avanzar_ticket_delegado`): llama a `advanceDelegated` con la forma actual; debe seguir igual (regresión), sin exponer la fase en esta entrega.
  - `packages/engine/src/journey-brief.ts:249-336`: compuertas por fase y contrato de entrega, donde se nombra el paso y el WIP.
  - `packages/engine/src/next-step.ts:102-105`: el «No hagas» que hoy contradice el WIP.
  - `.valmen/skills/corrida-delegada/SKILL.md:23`: describe `delegation advance` sin fase; sigue valiendo.
  - Pruebas existentes que el cambio puede romper: `tests/delegation.test.ts:282-376` (compuertas por delegación: el avance completo debe seguir igual), `tests/journey-brief-comandos.test.ts:49-85` (la secuencia de cuatro comandos por fase, en orden), `tests/journey-brief.test.ts:119-167` (compuertas con evaluador y contrato de entrega), `tests/contexto-orquestador.test.ts:55-80` (forma del contrato), `tests/mcp-server.test.ts:298` y `tests/mcp-anotaciones.test.ts:37` (el tool MCP sigue registrado).
- Archivos y flujo investigados: `packages/cli/src/delegation.ts`, `packages/cli/src/ceremony.ts`, `packages/cli/src/command-table.ts`, `packages/cli/src/main.ts`, `packages/cli/src/commands.ts:362-387` (`precheckCommand`, que llama a `reviewBeforeGate` sin mirar el estado), `packages/engine/src/gate.ts`, `packages/engine/src/next-step.ts`, `packages/engine/src/receipts.ts:125-145` (`veredictoDeCompuerta`), `packages/engine/src/journey-brief.ts`, `packages/engine/src/delegation.ts`, `packages/gate/src/definitions.ts`, `packages/gate/src/receipt.ts:613-626` (`summarizeReceipt`, la línea corta del recibo), `packages/mcp/src/tools.ts`, las skills `corrida-orquestada` y `corrida-delegada`, la spec `s2-cli` (R-CLI-003) y `s7-corte` (R-CRT-001) y el diseño D2. `buscar_memoria` no devolvió nada sobre este síntoma (AP-001, AP-010, AP-013 y AP-014 tratan de la compuerta de plan, no del paso).
- Riesgos y compatibilidad: `delegation advance` sin `--phase` no cambia (lo protege `tests/delegation.test.ts:282-376`). El WIP lo corre el subagente con el comando que imprime el paso: el CLI no commitea (`packages/cli/src/delegation.ts:9-10`, «ni autocommits» de AGENTS.md); un commit WIP con algo ajeno al ticket se evita listando solo los archivos del ticket que `git status` da sucios. Cambiar el «No hagas» de `next-step` toca la salida de `resume` para todos los tickets: se limita a añadir la excepción del WIP en la rama del worktree, sin quitar la prohibición del código ni del push. La fase en modo `--phase` no lee ni escribe la delegación, así que no hay un segundo escritor del `DEL-….jsonl` (invariante 3).
- Impactos de sync, migración, Docker o despliegue: ninguno; cambia el CLI y el brief del propio harness, sin datos sincronizados, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente con fuente DEL-20261101-001: D-001 ampliar `delegation advance` con `--phase analysis|plan` en vez de un comando nuevo (D2 del diseño); D-002 el WIP lo commitea el subagente con el comando que imprime el paso, el CLI no commitea.
- Alcance y exclusiones: `packages/cli/src/delegation.ts` (fase nueva y despacho), `packages/cli/src/command-table.ts`, la ayuda en `packages/cli/src/main.ts`, `packages/engine/src/journey-brief.ts` (paso compuesto por fase y línea WIP del contrato) y el texto `NO_CODIGO_SIN_APROBAR` de `packages/engine/src/next-step.ts`, con tres archivos de prueba nuevos. No se toca `advanceDelegated` sin `--phase`, ni `avanzar_ticket_delegado` del MCP (`packages/mcp/src/tools.ts:3496-3522`, que no expone la fase en esta entrega), ni la skill `corrida-orquestada` (la reescribe DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101), ni la fase de implementación, que no gana paso compuesto: su WIP es la línea del contrato del brief.
- Dato que cierra la hipótesis del diagnóstico: tras `transition` a `analyzed` y la compuerta `analysis` con cascada de este ticket, `git status --porcelain` dio sucios solo `tickets/2026/<ID>/ticket.md`, `tickets/index.md` y `.valmen/receipts/<ID>.jsonl` (recibo de `analysis` en `.valmen/receipts/FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101.jsonl`). El WIP lleva el ticket y su recibo; `tickets/index.md` queda fuera porque es compartido por todas las ramas y lo regenera el orquestador al integrar (commit 5fca9240).
- Pasos ordenados:
  1. Pruebas primero, en rojo: `tests/delegation-fase.test.ts` (C1–C13), con el laboratorio de `tests/delegation.test.ts:142-177` (feature materializada, `git init` para C12–C13) y un `runGate` falso que anexa el recibo con el valor pedido como en `tests/delegation.test.ts:124-139`; `tests/journey-brief-wip.test.ts` (C14–C16) con el montaje de `tests/journey-brief-comandos.test.ts`; `tests/next-step-wip.test.ts` (C17) sobre `computeNextStep` de un ticket en `intake`. Se corren y se ven en rojo. (C1–C17)
  2. `packages/cli/src/delegation.ts`: `DelegationDeps` gana `precheck?` opcional (por defecto `reviewBeforeGate` de `@valmen/engine`, para que el MCP y `tests/delegation.test.ts:124-139` sigan compilando sin cambios) y se agrega `cerrarFase(paths, ticketId, fase, deps)`. Orden: acepta solo `intake`/`analyzed` para `analysis` y `analyzed`/`planned` para `plan` (otro estado sale con 3 y lo nombra); corre la revisión previa **antes** de mover, y con hallazgos sale con 3 sin transición, en a lo sumo diez líneas que terminan en `valmen precheck <fase> --id <ID>` (C7); `validateOne` y `transition` al estado donde aplica la compuerta (`packages/gate/src/definitions.ts:45`, `:209`); corre `deps.runGate` salvo que el veredicto ya sea `aprobada` (misma regla que `packages/cli/src/ceremony.ts:119-127`) y lee el veredicto con `veredictoDeCompuerta`. Imprime cuatro líneas: `<ID>: <fase> <RESULTADO> · estado <estado>`, `Recibo: <id> — <motivo hasta 160 caracteres>`, `Siguiente: <fase> — <alto o primer paso>` tomado de `computeNextStep` (`packages/engine/src/next-step.ts:161`, el mismo de `valmen resume`, así que un REVIEW dice revisor, política o persona con su comando) y la línea WIP. Sale con 0 si aprobó y con 3 en REVIEW o BLOCK. No llama a `decide`, no a `aprobarPlanConFrase`, no lee ni escribe la delegación. (C1–C11)
  3. Línea WIP en `cerrarFase`: candidatos `tickets/<año>/<ID>/ticket.md` (ruta de `ticketPathFor`) y `.valmen/receipts/<ID>.jsonl`, filtrados por `deps.dirty` (`packages/cli/src/delegation.ts:76-83`); la línea es `WIP: valmen secrets && git add <archivos> && git commit -m "wip(<ID>): <fase> <resultado>"`; sin cambios dice «WIP: nada que commitear»; fuera de un repositorio git dice que no hay rama donde commitear. Nunca nombra `tickets/index.md` ni usa `-A`. (C12)
  4. `runDelegation` (`packages/cli/src/delegation.ts:471-541`): si `sub === "advance"` trae `--phase`, valida que sea `analysis` o `plan` (otro valor sale con 2 y nombra los dos) y llama a `cerrarFase` **antes** de `resolveDelegation` (`:490`), así la fase no exige delegación. Sin `--phase`, `advanceDelegated` sigue igual. `packages/cli/src/command-table.ts:314-317`: `--phase` en `conValor` de `advance`. `packages/cli/src/main.ts:487-490`: la ayuda nombra `--phase analysis|plan`, que cierra una sola fase sin aprobar. (C10, C13, C18)
  5. `packages/engine/src/journey-brief.ts`: `CompuertaDelBrief` gana `pasoCompuesto: string | null`; `compuertasPorFase` (`:249-323`) lo llena en análisis (`valmen delegation advance --id <ID> --phase analysis --evaluator cascade`) y plan (`--phase plan`), `null` en implementación y verificación; `renderBriefDeSubagente` (`:205-215`) lo imprime como `    en un paso: <comando>` debajo del encabezado de la fase, antes de los cuatro comandos, que no cambian. `contratoDeEntrega` (`:325-336`) gana la línea: al terminar análisis, plan e implementación, commit WIP en la rama del worktree con el ticket y sus recibos, con el comando que imprime el paso compuesto, sin `tickets/index.md`. (C14–C16, C19)
  6. `packages/engine/src/next-step.ts:102-105`: `NO_CODIGO_SIN_APROBAR` pasa a «editar el código de la aplicación, crear migraciones, hacer commit —salvo el WIP del ticket y sus recibos en la rama del worktree— o push: el ticket todavía no está aprobado…»; conserva las dos frases que fija `tests/next-step.test.ts:171-172` y `:434`. (C17, C20)
  7. Verde y regresión: `npx vitest run tests/delegation-fase.test.ts tests/journey-brief-wip.test.ts tests/next-step-wip.test.ts tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief.test.ts tests/contexto-orquestador.test.ts tests/next-step.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/code-review-exigida.test.ts`, `npm run build` y `npx tsc --noEmit -p tsconfig.json`. Una prueba existente en rojo no se edita: se detiene y se reporta. (C18–C20)
- Consumidores y pruebas existentes, cada uno con su paso o su regresión:
  - `packages/cli/src/delegation.ts:495-506` y `:490` (despacho y delegación): paso 4; regresión C18.
  - `packages/cli/src/command-table.ts:314-317`: paso 4; lo prueba C13 (sin `--phase` en la tabla, el parser rechazaría la bandera antes del mensaje que C13 espera).
  - `packages/cli/src/main.ts:487-490` (ayuda): paso 4; sin prueba propia, es texto.
  - `packages/cli/src/main.ts:2033-2050` (`runGate` inyectado con `--evaluator`): no cambia; lo cubre C18.
  - `packages/mcp/src/tools.ts:2143-2160`, `:3496-3522` (`avanzar_ticket_delegado`): no cambia; regresión con `tests/mcp-server.test.ts:298` y `tests/mcp-anotaciones.test.ts:37` en el paso 7.
  - `packages/engine/src/journey-brief.ts:249-336`: paso 5; regresión C19.
  - `packages/engine/src/next-step.ts:102-105`: paso 6; regresión C20.
  - `.valmen/skills/corrida-delegada/SKILL.md:23`: sigue valiendo sin cambios (describe `advance` sin fase).
  - `tests/delegation.test.ts:282-376`: regresión C18. `tests/journey-brief-comandos.test.ts:49-85`, `tests/journey-brief.test.ts:119-167`, `tests/contexto-orquestador.test.ts:55-80`: regresión C19. `tests/next-step.test.ts:171-172`, `:434`: regresión C20. `tests/code-review-exigida.test.ts` (usa `compuertasPorFase` con revisión exigida): paso 7.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores.
- Tamaño previsto: unas 520 líneas (150 de producción, 370 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope de 900 líneas de `delivery-budget`. Son 20 criterios con 20 afirmaciones, dentro del tope de la revisión previa.
- Rollback (obligatorio): revertir los commits de la rama `valmen/ticket-paso-compuesto-fase-con-wip` (o no integrarla). No hay datos ni migraciones: `delegation advance` sin `--phase`, el MCP y el resto del brief no cambian, así que volver atrás solo quita la bandera, la línea del brief y la excepción del WIP.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: `delegation advance --phase analysis` sobre un ticket en `intake` cuya compuerta `analysis` aprueba lo deja en `analyzed` (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C1:" -->
- [x] C2: La salida de ese paso tiene a lo sumo diez líneas (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C2:" -->
- [x] C3: La salida de ese paso nombra el id del recibo de la compuerta `analysis` (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C3:" -->
- [x] C4: Con la compuerta `analysis` en REVIEW, el ticket sigue en `analyzed` (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C4:" -->
- [x] C5: Con la compuerta `analysis` en REVIEW, la salida contiene la línea de decisión que calcula `computeNextStep` para el mismo ticket (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C5:" -->
- [x] C6: Con la compuerta `analysis` en REVIEW, el paso sale con código 3 (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C6:" -->
- [x] C7: Un análisis con hallazgos de la revisión previa deja el ticket en `intake` (D-001)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C7:" -->
- [x] C8: `delegation advance --phase plan` sobre un ticket en `analyzed` cuya compuerta `plan` aprueba lo deja en `planned` (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C8:" -->
- [x] C9: `--phase plan` no escribe el evento `plan-approved` en el ticket (D-001)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C9:" -->
- [x] C10: `--phase analysis` funciona en un registro sin ninguna delegación (D-001)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C10:" -->
- [x] C11: `--phase analysis` no anexa líneas al archivo de la delegación vigente (D-001)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C11:" -->
- [x] C12: La línea WIP de la salida nombra solo el `ticket.md` del ticket junto a su `.valmen/receipts/<ID>.jsonl`, sin `tickets/index.md` (R-CRT-001)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C12:" -->
- [x] C13: `valmen delegation advance --id <ID> --phase otra` sale con código 2 con un mensaje que nombra `analysis|plan` (R-CLI-003)
      <!-- test: npx vitest run tests/delegation-fase.test.ts -t "C13:" -->
- [x] C14: El brief de un ticket en `intake` nombra `valmen delegation advance --id <ID> --phase analysis --evaluator cascade` (R-CLI-003)
      <!-- test: npx vitest run tests/journey-brief-wip.test.ts -t "C14:" -->
- [x] C15: El brief de un ticket en `analyzed` nombra `valmen delegation advance --id <ID> --phase plan --evaluator cascade` (R-CLI-003)
      <!-- test: npx vitest run tests/journey-brief-wip.test.ts -t "C15:" -->
- [x] C16: El contrato de entrega del brief manda el commit WIP al cierre de cada fase del subagente: análisis, plan, implementación (R-CRT-001)
      <!-- test: npx vitest run tests/journey-brief-wip.test.ts -t "C16:" -->
- [x] C17: El «No hagas» del siguiente paso de un ticket en `intake` exceptúa el commit WIP en la rama del worktree (R-CRT-001)
      <!-- test: npx vitest run tests/next-step-wip.test.ts -t "C17:" -->
- [x] C18: `delegation advance` sin `--phase` sigue llevando un ticket de `intake` a `in_progress` (regresión de `delegation advance`)
      <!-- test: npx vitest run tests/delegation.test.ts -->
- [x] C19: El brief sigue listando las cuatro secuencias de comandos por fase en orden (regresión de `journey brief`)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts tests/journey-brief.test.ts tests/contexto-orquestador.test.ts -->
- [x] C20: El siguiente paso de `valmen resume` conserva su «No hagas» de código sin aprobar (regresión de `resume`)
      <!-- test: npx vitest run tests/next-step.test.ts -->

## Puntos

```json
[]
```

## Implementación

- `packages/cli/src/delegation.ts`: `DelegationDeps.precheck?` opcional (por defecto `reviewBeforeGate`), `cerrarFase` (revisión previa antes de mover, `validateOne`, `transition`, compuerta, salida de cuatro líneas con `computeNextStep` y línea WIP) y el despacho de `advance --phase analysis|plan` antes de `resolveDelegation`. `REAL_GIT.dirty` ya no deja pasar el `fatal:` de git a la terminal fuera de un repositorio.
- `packages/cli/src/command-table.ts` (`--phase` en `advance`) y `packages/cli/src/main.ts` (ayuda).
- `packages/engine/src/journey-brief.ts`: `pasoCompuesto` por fase, impreso como `en un paso:`, y la línea WIP del contrato de entrega.
- `packages/engine/src/next-step.ts`: `NO_CODIGO_SIN_APROBAR` exceptúa el WIP del ticket y sus recibos en la rama del worktree.
- Pruebas nuevas: `tests/delegation-fase.test.ts` (C1–C13), `tests/journey-brief-wip.test.ts` (C14–C16), `tests/next-step-wip.test.ts` (C17). Vistas en rojo antes de implementar y en verde después.
- Hallazgo ajeno al ticket: `npx tsc --noEmit -p tsconfig.json` falla en `tests/vista-tickets-turno.test.ts`, `tests/portafolio-vista.test.ts`, `tests/procesos-vista.test.ts` y `tests/ajustes-proveedores.test.ts` (tipos `NodoFalso` con `exactOptionalPropertyTypes`); ningún archivo del ticket aparece en los errores y no se tocaron.

## Pruebas

Directorio: la raíz del worktree (o del repositorio tras integrar). Ambiente: Node 24, `npm install` hecho; sin red ni servicios.

- Criterios C1–C13: `npx vitest run tests/delegation-fase.test.ts` — esperado: 14 pruebas en verde.
- Criterios C14–C16: `npx vitest run tests/journey-brief-wip.test.ts` — esperado: 3 pruebas en verde.
- Criterio C17: `npx vitest run tests/next-step-wip.test.ts` — esperado: 1 prueba en verde.
- Regresión C18–C20: `npx vitest run tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief.test.ts tests/contexto-orquestador.test.ts tests/next-step.test.ts tests/mcp-server.test.ts tests/mcp-anotaciones.test.ts tests/code-review-exigida.test.ts tests/cli-mensajes-coherencia.test.ts tests/cli-tabla-comandos.test.ts` — esperado: todo en verde (la última pareja comprueba que los comandos que el brief cita existen en la tabla).
- Compilación: `npm run build` sin errores.
- Validación manual: ninguna; el paso compuesto se ejercita con las pruebas sobre un registro temporal con git.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/contexto-orquestador.test.ts tests/delegation-fase.test.ts tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-wip.test.ts tests/journey-brief.test.ts tests/next-step-wip.test.ts tests/next-step.test.ts -> 8 archivos -> Test Files 8 passed (8)  Tests 141 passed (141) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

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
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/contexto-orquestador.test.ts tests/delegation-fase.test.ts tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-wip.test.ts tests/journey-brief.test.ts tests/next-step-wip.test.ts tests/next-step.test.ts -> 8 archivos -> Test Files 8 passed (8)  Tests 141 passed (141) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:52a78c7f702fb85bcf38210b18a969d016453a3aac3e7ce9175cd3e4f5d821c9",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/delegation.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/journey-brief.ts",
      "packages/engine/src/next-step.ts",
      "tests/delegation-fase.test.ts",
      "tests/journey-brief-wip.test.ts",
      "tests/next-step-wip.test.ts"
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
    "technical_summary": "delegation advance --phase cierra una fase (validate, precheck, gate y transición) con salida corta, y el siguiente paso manda el commit WIP de la fase.",
    "functional_summary": "Un corte de sesión ya no deja trabajo de análisis o plan sin commitear.",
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
    "date": "2026-11-02",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente sonnet de implementación, sin números de la sesión",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a0d23227e1ead79fc",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a0d23227e1ead79fc, leído de su transcripción. claude-opus-5-5: entrada 154, escritura de caché 219278, lectura de caché 11205778, salida 52750. El total incluye la caché leída.",
    "input_tokens": 219432,
    "output_tokens": 52750,
    "total_tokens": 11477960,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a0d23227e1ead79fc",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a809cfda52dbb4979",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a809cfda52dbb4979, leído de su transcripción. claude-sonnet-5-5: entrada 86, escritura de caché 131849, lectura de caché 5543392, salida 29808. El total incluye la caché leída.",
    "input_tokens": 131935,
    "output_tokens": 29808,
    "total_tokens": 5705135,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a809cfda52dbb4979",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a024fa3a4a5c28cf4",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a024fa3a4a5c28cf4, leído de su transcripción. claude-opus-5-5: entrada 4, escritura de caché 33563, lectura de caché 96896, salida 374. El total incluye la caché leída.",
    "input_tokens": 33567,
    "output_tokens": 374,
    "total_tokens": 130837,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a024fa3a4a5c28cf4",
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
    "date": "2026-11-01",
    "at": "2026-11-01T22:53:56.120Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T00:18:14.824Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿El paso compuesto por fase es un comando nuevo o una ampliación de delegation advance (D2)?\",\"eleccion\":\"Ampliar valmen delegation advance con --phase analysis|plan: una sola fase, sin aprobar nada y sin leer ni escribir la delegación\",\"alternativas\":[\"Comando nuevo por fase\",\"delegation advance sin cambios, nombrado en el brief\"],\"criterio\":\"La spec R-CLI-003 pide reutilizar el equivalente y no tener dos comandos para lo mismo; advance ya encadena validate, transición y compuerta con salida corta, pero recorre todas las fases y aprueba el plan, así que se limita con --phase en vez de duplicarlo\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/design.md D2; packages/cli/src/delegation.ts:149-232; .valmen/skills/corrida-orquestada/SKILL.md:10\",\"reversion\":\"Quitar --phase de delegation advance y la línea del brief; advance sin la bandera no cambia\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T00:18:15.261Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Quién hace el commit WIP de fin de fase?\",\"eleccion\":\"El subagente, con el comando exacto que imprime el paso compuesto (archivos del ticket que git da sucios); el CLI no commitea\",\"alternativas\":[\"El CLI commitea solo con una bandera\",\"Solo una línea del brief sin comando\"],\"criterio\":\"AGENTS.md prohíbe autocommits y delegation.ts declara que no commitea; R-CRT-001 pide que el brief lo mande. Imprimir el comando con los archivos evita un git add -A\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/spec/s7-corte/spec.md R-CRT-001; packages/cli/src/delegation.ts:9-10\",\"reversion\":\"Quitar la línea WIP de la salida y del contrato del brief\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T00:18:22.004Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T00:22:07.807Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T00:27:19.284Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:d6520dfdd62bfe63e8d1f59868a80749298d0120876268669ff1206f2ec32024\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261102-FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101-plan-1\",\"receiptStateHash\":\"sha256:5ae74deaa932ac3f7b7f14b764ede54e8f0ff4b48d4f0e4dd9dcd84eb5741169\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T00:27:19.816Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:d6520dfdd62bfe63e8d1f59868a80749298d0120876268669ff1206f2ec32024."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T00:27:19.816Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T00:27:35.169Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T00:32:48.436Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T00:32:49.169Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T00:33:10.352Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":625,\"borradas\":4,\"total\":629,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/delegation.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/journey-brief.ts\",\"packages/engine/src/next-step.ts\",\"tests/delegation-fase.test.ts\",\"tests/journey-brief-wip.test.ts\",\"tests/next-step-wip.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:14.118Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:04.985Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:05.563Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:06.161Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:47.562Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:39.030Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:39.558Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:40.189Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:40.498Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:40.787Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:41.099Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:41.378Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
