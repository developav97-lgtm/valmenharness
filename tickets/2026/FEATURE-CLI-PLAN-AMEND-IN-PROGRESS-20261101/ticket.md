---
schema_version: 2
id: FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101
title: valmen plan-amend enmienda el plan en in_progress con compuerta y aprobación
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

# FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101

## Solicitud original

Parte del sprint: Un plan se enmienda en in_progress con compuerta plan, aprobación propia y aparece en la ratificación.
- R-ENM-001: El harness DEBE permitir enmendar el plan de un ticket en `in_progress` sin salir de ese estado
- R-ENM-002: Una enmienda DEBE pasar la compuerta `plan` y aprobarse antes de seguir implementando
- R-ENM-003: La ratificación DEBE listar las enmiendas aprobadas por el agente
Depende de: IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101, BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE permitir enmendar el plan de un ticket en `in_progress` sin salir de ese estado Una enmienda DEBE pasar la compuerta `plan` y aprobarse antes de seguir implementando La ratificación DEBE listar las enmiendas aprobadas por el agente
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un comando nuevo, `valmen plan-amend --id <ID> --reason "<motivo>" --text "<enmienda>"` (o `--file <ruta>`), que anexa al final de `## Plan` de un ticket en `in_progress` una enmienda numerada (`E-001`, `E-002`…) con fecha del proyecto, motivo y texto, sin reescribir lo ya escrito del plan y sin mover el estado; la compuerta `plan` sobre el plan enmendado en `in_progress`; la entrega (`awaiting_user_tests`) rechazada mientras la enmienda no tenga una aprobación vigente; y la enmienda visible en `valmen ratify` cuando la aprobó la política o el revisor. Fuera: la herramienta MCP equivalente, el siguiente paso de `valmen resume` para una enmienda pendiente, las skills que documentan el flujo, la máquina de estados (`packages/core/src/transitions.ts`) y los umbrales de la compuerta.
- Usuario o rol afectado: el agente que implementa un ticket y descubre que el plan aprobado tiene que cambiar (por ejemplo, una prueba existente que cae y cuyo comportamiento el pedido cambia a propósito); el PO, que ratifica antes de cerrar lo que el agente aprobó.
- Comportamiento actual: en `in_progress` no hay forma registrada de enmendar el plan. La máquina de estados solo deja salir de `in_progress` hacia `awaiting_user_tests` o `blocked` (`packages/core/src/transitions.ts:60`), la compuerta `plan` solo se evalúa en `planned` (`packages/gate/src/definitions.ts:45`) y la entrega no mira la aprobación del plan (`packages/engine/src/transition.ts:528`). En BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101 la enmienda D-005 se escribió a mano dentro del paso 7 del plan aprobado, sin compuerta ni aprobación propia (`.valmen/features/hallazgos-corrida-eficiente/feature.md:27`).
- Comportamiento esperado: la enmienda queda anexada al plan y como evento del ticket, que sigue en `in_progress`; fuera de `in_progress` el comando falla y dice que el plan se corrige antes de aprobar o con `changes_requested`; el hash del plan cambia y la aprobación anterior queda `plan-cambiado`; la compuerta `plan` corre sobre el plan completo y la aprueba la política (APPROVE y ticket elegible), el revisor (REVIEW) o una persona (SECURITY o BLOCK); mientras no esté aprobada, pasar a `awaiting_user_tests` falla nombrando `plan-cambiado` y el comando para aprobarla; y `valmen ratify` lista la enmienda con su motivo y quién la aprobó (`.valmen/features/hallazgos-corrida-eficiente/spec/h3-enmienda/spec.md:8`, `:24`, `:42`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el comportamiento no existe; falta en cuatro puntos del flujo, comprobados leyendo el código.
  1. No hay comando: `COMANDOS` (`packages/cli/src/command-table.ts:100`) no declara `plan-amend` y el despacho de `packages/cli/src/main.ts:2113` no lo conoce.
  2. La compuerta `plan` se niega en `in_progress`: `PLAN_GATE.appliesTo` es `["planned"]` (`packages/gate/src/definitions.ts:45`) y `runGate` corta antes de llamar a nadie si el estado no está en la lista (`packages/engine/src/gate.ts:559`).
  3. La entrega no exige un plan aprobado vigente: el bloque de `to === "awaiting_user_tests"` (`packages/engine/src/transition.ts:528`) solo pide la verificación mecánica y la revisión del diff; la comprobación de la aprobación vigente (`aprobacionDePlanVigente`, `packages/engine/src/plan-approval.ts:117`) y la re-verificación de la fuente `autorizacion` o `revisor` solo corren al entrar a `approved` (`packages/engine/src/transition.ts:460`–`:526`).
  4. La ratificación no distingue una enmienda: `decisionesPorRatificar` (`packages/engine/src/agent-decisions.ts:117`) lista una aprobación de la política como «aprobó el plan» (`:133`–`:141`), sin motivo ni número de enmienda.
- Lo que ya existe y se reusa (comprobado):
  - `hashDelPlan` (`packages/engine/src/plan-approval.ts:40`) hashea las líneas de `## Plan` salvo la de «Gate de plan y aprobación»; anexar texto al plan cambia el hash, y `aprobacionDePlanVigente` devuelve entonces `plan-cambiado` (`packages/engine/src/plan-approval.ts:131`).
  - `aprobarPorAutorizacion` (`packages/engine/src/approval-eligibility.ts:385`) no mira `workflow_status`: exige un recibo `approve` de la etapa sobre el texto de ahora y registra un `plan-approved` nuevo con el hash del plan actual, consumiendo cupo.
  - `registrarDecisionDelRevisor` (`packages/engine/src/reviewer.ts:581`) tampoco mira el estado y escribe `plan-approved` con fuente `revisor` y el hash del plan actual.
  - `registrarAprobacionDePlan` (`packages/engine/src/plan-approval.ts:173`) registra la aprobación de una persona sin mirar el estado.
  - `finalizeMutation` (`packages/engine/src/mutate.ts:196`) escribe el texto nuevo y el evento en una sola escritura atómica, y el patrón con `MutationLock.run` está en `packages/engine/src/append.ts:90`.
  - `fechaLocal` (`packages/engine/src/discovery.ts:327`) da la fecha de día con el `time-zone` del proyecto (dependencia BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101, integrada en 727ed944).
  - `buildGateState` (`packages/engine/src/state.ts:45`) mete el `## Plan` en el estado del recibo: tras la enmienda, el recibo de `plan` anterior y el de `qa-mechanical` dejan de ser del estado actual, y la entrega ya exige repetir la verificación mecánica (`packages/engine/src/transition.ts:240`).
- Hipótesis pendientes:
  - La regla 4 de elegibilidad (`packages/engine/src/approval-eligibility.ts:144`) no deja aprobar por la política si el último recibo de `qa-mechanical` bloqueó. Si el agente corrió la verificación mecánica antes de enmendar y una prueba cayó, la enmienda iría a una persona aunque la compuerta `plan` dé APPROVE. Se deja la regla como está (es conservadora) y el caso se documenta en el plan; no se comprobó con un caso real.
  - Un `### ` dentro de `## Plan` no rompe el parser: `parseSections` (`packages/core/src/parser.ts:139`) solo parte por encabezados `## `. Se comprueba con la prueba del paso que anexa la enmienda.
- Consumidores afectados: `transition` hacia `awaiting_user_tests` (solo en tickets con enmienda); `runGate` con la compuerta `plan` (`packages/engine/src/gate.ts:559`), que también usan la herramienta MCP `evaluar_compuerta` y `delegation advance`; `valmen ratify` y el rechazo de `closed` (`mensajeDeRatificacionPendiente`, `packages/engine/src/agent-decisions.ts:148`); y las pruebas que citan el mensaje «solo aplica a un ticket en `planned`» (`tests/gate-command.test.ts:609`, `tests/code-review.test.ts:1480`, `tests/mcp-server.test.ts:621`), que deben seguir pasando sin editarse.
- Archivos y flujo investigados: `packages/core/src/transitions.ts:54`, `packages/engine/src/plan-approval.ts`, `packages/engine/src/transition.ts:397`–`:560`, `packages/gate/src/definitions.ts:25`–`:60`, `packages/engine/src/gate.ts:540`–`:570`, `packages/engine/src/approval-eligibility.ts:96`–`:470`, `packages/engine/src/reviewer.ts:581`–`:720`, `packages/engine/src/agent-decisions.ts`, `packages/engine/src/mutate.ts:150`–`:270`, `packages/engine/src/append.ts:60`–`:120`, `packages/cli/src/commands.ts:4039`–`:4160`, `packages/cli/src/command-table.ts:369`–`:390`, `packages/engine/src/next-step.ts:452`–`:520`; spec y diseño en `.valmen/features/hallazgos-corrida-eficiente/spec/h3-enmienda/spec.md` y `.valmen/features/hallazgos-corrida-eficiente/design.md:26` (alternativa B elegida: enmienda anexada, sin tocar la máquina de estados). Memoria: `buscar_memoria` no trae un caso resuelto; AP-009 (`.valmen/memory/aprendizajes.md`) recuerda que `blocked` deja volver a `planned`, el atajo que este comando reemplaza.
- Riesgos y compatibilidad:
  - Exigir la aprobación vigente en la entrega a **todos** los tickets rompería a los que se aprobaron antes de que existiera el evento `plan-approved` o editaron el plan tras aprobar; por eso la exigencia se ata a la existencia de un evento `plan-amended` y los tickets sin enmienda entregan como hoy.
  - La compuerta `plan` en `in_progress` sin una enmienda pendiente mediría otra cosa (`packages/gate/src/definitions.ts:43`); se abre solo cuando hay una enmienda sin aprobación vigente y el mensaje de rechazo conserva el texto actual.
  - Un texto de enmienda con un encabezado `## ` rompería el ticket, y uno con la línea «Gate de plan y aprobación» quedaría fuera del hash y simularía una aprobación; ambos se rechazan sin escribir.
  - Lo ya escrito del plan no se reescribe: la enmienda se inserta al final de la sección, antes del comentario HTML que la cierra, y el evento se anexa (invariante 4 de `AGENTS.md`).
- Impactos de sync, migración, Docker o despliegue: ninguno.

## Plan

- Gate de plan y aprobación: compuerta `plan` con evaluador `cascade`; la aprobación la registra la política por defecto (`valmen approve-by-authorization`) si da APPROVE, o el revisor (`valmen review-agent --record`) si da REVIEW.
- Alcance: el comando `valmen plan-amend`, la compuerta `plan` en `in_progress` con una enmienda pendiente, la exigencia de aprobación vigente al entregar un ticket enmendado y la enmienda en `valmen ratify`. Exclusiones: la herramienta MCP, el siguiente paso de `valmen resume`, las skills, la máquina de estados (`packages/core/src/transitions.ts`), la regla de `qa-mechanical` de la elegibilidad y los umbrales.
- Decisiones del agente registradas: D-001 (la entrega exige la aprobación vigente solo a los tickets con un evento `plan-amended`), D-002 (la compuerta `plan` se abre en `in_progress` con una excepción en `runGate`, sin tocar `PLAN_GATE.appliesTo`) y D-003 (la aprobación de la política o del revisor posterior a una enmienda se lista en `valmen ratify` como aprobación de esa enmienda).
- Pasos ordenados:
  1. Escribir primero `tests/plan-amend.test.ts` y verlo en rojo con `npx vitest run tests/plan-amend.test.ts`: un laboratorio en un directorio temporal sin git, con `writeFixtureTicket` (`tests/helpers/fixtures.ts:236`) en `in_progress` y la aprobación registrada, recibos construidos con `buildReceipt` como en `tests/politica-por-defecto.test.ts:93`, y un caso por criterio C1–C14 (C1–C14).
  2. Crear `packages/engine/src/plan-amendment.ts` con `PLAN_AMENDED_ACTION = "plan-amended"` y `enmendarPlan({ paths, ticketId, motivo, texto, now })`, bajo `MutationLock.run` y `assertWriteAllowed` como `conTicket` (`packages/engine/src/append.ts:77`). Falla sin escribir: si el estado no es `in_progress`, con un mensaje que dice que el plan se corrige antes de aprobar o, tras QA, con `changes_requested` (C5); sin motivo; con el texto vacío; con una línea que empieza por `# ` o `## ` (C6); o con una línea «Gate de plan y aprobación:» (C7). Numera `E-00N` por los eventos `plan-amended` previos (C4). Inserta al final de la sección `## Plan`, antes del comentario HTML que la cierra si lo hay, el bloque `### Enmienda E-00N (<fechaLocal>)` con `- Motivo: <motivo>` y el texto, sin tocar lo anterior (C1, C2), y escribe texto y evento juntos con `finalizeMutation` (`packages/engine/src/mutate.ts:196`): `details` JSON con `id`, `motivo`, `fecha`, `planHashAnterior` y `planHash` (`hashDelPlan`, `packages/engine/src/plan-approval.ts:40`) (C3). Añadir `enmiendaPendiente(documento)`: hay un `plan-amended` y `aprobacionDePlanVigente` no da `vigente`. Exportarlo desde `packages/engine/src/index.ts`.
  3. En `runGate` (`packages/engine/src/gate.ts:559`), dejar pasar la compuerta `plan` en `in_progress` cuando `enmiendaPendiente` es verdadero (C8); en cualquier otro caso el rechazo sigue igual, con el texto «solo aplica a un ticket en `planned`», y para `plan` en `in_progress` añade que ahí se evalúa solo tras `valmen plan-amend` (C9, C16).
  4. En `applyTicket` (`packages/engine/src/transition.ts:528`), antes de `exigirVerificacionMecanica`, si el ticket tiene un `plan-amended`: rechazar si `aprobacionDePlanVigente` no da `vigente`, nombrando `plan-cambiado` (C10) y los comandos `valmen gate plan --id <ID> --evaluator cascade`, `valmen approve-by-authorization --id <ID> --stage plan` y `valmen review-agent --id <ID> --stage plan --record`. Con la aprobación vigente, re-verificar su fuente igual que al entrar a `approved`: se extrae de `transition.ts:476`–`:512` la función `motivoDeFuenteDeAprobacionInvalida` y la usan los dos destinos (C11, C12, C15, C17).
  5. En `decisionesPorRatificar` (`packages/engine/src/agent-decisions.ts:117`), recordar el último `plan-amended` desde el `plan-approved` anterior; si la aprobación de la política o del revisor que sigue cubre una enmienda, el resumen dice `<evento>: la política por defecto aprobó la enmienda E-00N del plan (motivo: …; recibo …)` (C13, C14, C17).
  6. CLI: en `packages/cli/src/command-table.ts:369` declarar `"plan-amend": { conValor: ["--id", "--reason", "--text", "--file"], booleanas: [] }`; en `packages/cli/src/commands.ts` añadir `planAmendCommand` (exige `--id`, `--reason` y exactamente uno de `--text` o `--file`, que se lee con `readFileSync`) que llama a `enmendarPlan` e imprime la enmienda, que el ticket sigue en `in_progress` y los comandos de la compuerta y la aprobación; en `packages/cli/src/main.ts` la línea de ayuda y el despacho junto a `ratify` (`packages/cli/src/main.ts:2127`) (C1, C18).
  7. Correr `npx vitest run tests/plan-amend.test.ts` en verde y las regresiones: `tests/arbol-probado.test.ts` y `tests/code-review-exigida.test.ts` (C15), `tests/gate-command.test.ts`, `tests/code-review.test.ts` y `tests/mcp-server.test.ts` (C16), `tests/politica-por-defecto.test.ts`, `tests/elegibilidad-aprobacion.test.ts` y `tests/decisiones-del-agente.test.ts` (C17), `tests/cli-tabla-comandos.test.ts` y `tests/cli-mensajes-coherencia.test.ts` (C18), y `npx tsc --noEmit -p tsconfig.json` (C19). Una prueba existente en rojo no se edita: se detiene y se reporta en el ticket.
- Riesgo conocido: si el último recibo de `qa-mechanical` bloqueó, la regla 4 de la elegibilidad (`packages/engine/src/approval-eligibility.ts:144`) no deja aprobar la enmienda por la política; se vuelve a correr la verificación mecánica tras ajustar el código o la aprueba una persona. No se cambia la regla.
- Impactos declarados: ninguno; el ticket no declara sincronización, migración ni contenedores.
- Tamaño previsto: unas 620 líneas (210 de producción, 410 de pruebas), 19 criterios.
- Si excede el tope: no excede el tope (unas 620 líneas contra 900 de `delivery-budget`, 19 criterios contra 20).
- Rollback (obligatorio): revertir el commit del ticket. No hay datos que migrar: un ticket que ya tenga una enmienda conserva el bloque `### Enmienda` y su evento `plan-amended` (append-only), que sin este código no se leen, y la entrega vuelve a no exigir la aprobación.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-ENM-001): `valmen plan-amend` sobre un ticket en `in_progress` anexa al final de `## Plan` el bloque `### Enmienda E-001` con el texto dado.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C2 (R-ENM-001): El texto del plan anterior a la enmienda queda igual.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C3 (R-ENM-001): El evento `plan-amended` de la enmienda guarda el motivo dado.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C4 (R-ENM-001): Una segunda enmienda se numera `E-002`.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C5 (R-ENM-001): Sobre un ticket que no está en `in_progress`, `valmen plan-amend` falla sin escribir nada.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C6 (R-ENM-001): Un texto de enmienda con un encabezado `## ` se rechaza sin escribir.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C7 (R-ENM-001): Un texto de enmienda con la línea «Gate de plan y aprobación» se rechaza sin escribir.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C8 (R-ENM-002): La compuerta `plan` se evalúa en `in_progress` cuando hay una enmienda sin aprobación vigente.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C9 (R-ENM-002): Sin enmienda pendiente, la compuerta `plan` en `in_progress` se rechaza con «solo aplica a un ticket en `planned`».
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C10 (R-ENM-002): Con una enmienda sin aprobar, la entrega a `awaiting_user_tests` se rechaza nombrando `plan-cambiado`.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C11 (R-ENM-002): Con la compuerta `plan` en APPROVE sobre el plan enmendado, `approve-by-authorization --stage plan` registra un `plan-approved` cuyo `planHash` es el del plan enmendado.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C12 (R-ENM-002): Con la enmienda aprobada por la política, la entrega a `awaiting_user_tests` procede.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C13 (R-ENM-003): `valmen ratify` lista la enmienda `E-001` aprobada por la política con su motivo.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C14 (R-ENM-003): La línea de la enmienda en `valmen ratify` nombra a la política por defecto como quien la aprobó.
      <!-- test: npx vitest run tests/plan-amend.test.ts -->
- [x] C15: Un ticket sin enmienda entrega como antes: pasan las pruebas existentes de la entrega.
      <!-- test: npx vitest run tests/arbol-probado.test.ts tests/code-review-exigida.test.ts -->
- [x] C16: `valmen gate` conserva su comportamiento fuera de la enmienda: pasan sus pruebas existentes.
      <!-- test: npx vitest run tests/gate-command.test.ts tests/code-review.test.ts tests/mcp-server.test.ts -->
- [x] C17: Las pruebas existentes de la aprobación por autorización pasan sin cambios.
      <!-- test: npx vitest run tests/politica-por-defecto.test.ts tests/elegibilidad-aprobacion.test.ts tests/decisiones-del-agente.test.ts -->
- [x] C18: La tabla de comandos del CLI sigue coherente con `plan-amend` declarado.
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts -->
- [x] C19: El chequeo de tipos del proyecto pasa.
      <!-- test: npx tsc --noEmit -p tsconfig.json -->

## Puntos

```json
[]
```

## Implementación

Hecho en la rama `valmen/ticket-plan-amend-in-progress`, modo flujo completo, siguiendo el plan aprobado.

- Prueba primero: `tests/plan-amend.test.ts` se escribió antes y se observó en rojo (20 de 20 fallaban por `enmendarPlan is not a function`); después se implementó hasta verde.
- `packages/engine/src/plan-amendment.ts` (nuevo): `PLAN_AMENDED_ACTION`, `enmendarPlan` (bajo `MutationLock`, escribe texto y evento juntos con `finalizeMutation`; falla sin escribir fuera de `in_progress`, sin motivo, con texto vacío, con encabezados `# `/`## ` o con la línea «Gate de plan y aprobación:») y `enmiendaPendiente`. Exportado desde `packages/engine/src/index.ts`.
- `packages/engine/src/gate.ts`: `runGate` deja pasar la compuerta `plan` en `in_progress` solo con una enmienda pendiente (D-002, `appliesTo` intacto); en otro caso el rechazo sigue igual y para `plan` en `in_progress` añade que se evalúa tras `valmen plan-amend`.
- `packages/engine/src/transition.ts`: `exigirAprobacionDeLaEnmienda` antes de `exigirVerificacionMecanica` en la entrega (D-001: solo tickets con `plan-amended`), y se extrajo `motivoDeFuenteDeAprobacionInvalida`, que usan `approved` y la entrega; el comportamiento de `approved` no cambia.
- `packages/engine/src/agent-decisions.ts`: `decisionesPorRatificar` lista la aprobación de la política o del revisor posterior a una enmienda como aprobación de esa enmienda (D-003).
- CLI: `plan-amend` en `packages/cli/src/command-table.ts`, `planAmendCommand` en `packages/cli/src/commands.ts`, ayuda y despacho en `packages/cli/src/main.ts`.
- Sin cambios: herramienta MCP, `valmen resume`, skills, `packages/core/src/transitions.ts`, la regla 4 de la elegibilidad y los umbrales.

## Pruebas

Directorio de ejecución: la raíz del repositorio (`/Users/juanandrade/Desktop/ValmenHarness`, o su worktree). Requisitos de ambiente: Node 24 y `npm install` hecho; ninguna prueba usa red ni claves (las compuertas se evalúan con un evaluador inyectado y el laboratorio vive en un directorio temporal sin git).

1. `npx vitest run tests/plan-amend.test.ts` — esperado: 20 pruebas en verde (C1–C14: enmienda, rechazos sin escribir, compuerta en `in_progress`, entrega, `ratify`).
2. `npx vitest run tests/arbol-probado.test.ts tests/code-review-exigida.test.ts` — esperado: en verde (C15, entrega sin enmienda como antes).
3. `npx vitest run tests/gate-command.test.ts tests/code-review.test.ts tests/mcp-server.test.ts` — esperado: en verde (C16).
4. `npx vitest run tests/politica-por-defecto.test.ts tests/elegibilidad-aprobacion.test.ts tests/decisiones-del-agente.test.ts` — esperado: en verde (C17).
5. `npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts` — esperado: en verde (C18).
6. `npm run build && npx tsc --noEmit -p tsconfig.json` — esperado: sin errores (C19; el build antes porque `tsc` resuelve los paquetes por `dist`).

Resultado de la sesión de implementación: los seis comandos en verde (382 pruebas en los cinco `vitest`).

Validación manual sugerida: en un ticket de prueba en `in_progress`, `valmen plan-amend --id <ID> --reason "…" --text "- paso nuevo"`; comprobar el bloque `### Enmienda E-001` al final de `## Plan`, que `valmen transition --to awaiting_user_tests` se rechaza nombrando `plan-cambiado`, y que tras `valmen gate plan` y `valmen approve-by-authorization --stage plan` la entrega procede y `valmen ratify --id <ID>` lista la enmienda.

Limitación: el CLI global `valmen` apunta al `dist` del checkout principal; hasta integrar y compilar, `plan-amend` solo existe en este worktree (`node packages/cli/dist/main.js plan-amend …`).

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/plan-amend.test.ts (20 en verde, antes 20 en rojo); regresiones C15 a C18 (382 en verde); npm run build y tsc --noEmit; suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, plan-amend anexó E-001 en in_progress, rechazó un ticket closed y la entrega sin aprobar la enmienda, y el revisor rechazó la enmienda de prueba

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-01",
    "build_reference": "commit:f3009f69fa65a4185b1916b9010c2197c560acaf",
    "environment": "local, main f3009f69, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-01",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar y cerrar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-01",
    "kind": "x-e2e",
    "description": ".valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt: E2E de la feature en una copia de main f3009f69 (política DOCS elegible y SECURITY no, validación de 271 y 447 tickets, fechas locales a las 22:26 de Bogotá, plan-amend y su rechazo de entrega, typecheck en 0 y suite de 5920 en verde)",
    "reference": "commit:f3009f69fa65a4185b1916b9010c2197c560acaf",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-01",
    "kind": "automated-test",
    "description": "npx vitest run tests/plan-amend.test.ts (20 en verde, antes 20 en rojo); regresiones C15 a C18 (382 en verde); npm run build y tsc --noEmit; suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, plan-amend anexó E-001 en in_progress, rechazó un ticket closed y la entrega sin aprobar la enmienda, y el revisor rechazó la enmienda de prueba",
    "reference": "worktree:sha256:8dd0b6a470e1e9b2c2aa62253d68f47f0869d03d9d28adc08ffe66818fe0d164",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/agent-decisions.ts",
      "packages/engine/src/gate.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/plan-amendment.ts",
      "packages/engine/src/transition.ts",
      "tests/plan-amend.test.ts"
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
    "date": "2026-11-01",
    "technical_summary": "valmen plan-amend anexa una enmienda E-00N al final de ## Plan con el evento plan-amended; la compuerta plan corre en in_progress solo con una enmienda pendiente; la entrega exige la aprobación vigente del plan enmendado; ratify lista la enmienda aprobada por el agente",
    "functional_summary": "Un plan se enmienda durante la implementación con su compuerta y su aprobación, sin editar a mano el plan aprobado",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Comando nuevo; los tickets sin enmienda se comportan igual que antes"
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
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación sonnet, sin números expuestos por la sesión",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a384bb1c224125413",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a384bb1c224125413, leído de su transcripción. claude-opus-5-5: entrada 146, escritura de caché 208929, lectura de caché 9966311, salida 46289. El total incluye la caché leída.",
    "input_tokens": 209075,
    "output_tokens": 46289,
    "total_tokens": 10221675,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a384bb1c224125413",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a60f37887ab01e984",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a60f37887ab01e984, leído de su transcripción. claude-sonnet-5-5: entrada 100, escritura de caché 186255, lectura de caché 6699810, salida 38438. El total incluye la caché leída.",
    "input_tokens": 186355,
    "output_tokens": 38438,
    "total_tokens": 6924603,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a60f37887ab01e984",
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
    "at": "2026-11-02T02:34:54.486Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T03:09:59.384Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T03:11:58.352Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿La entrega exige la aprobación vigente del plan a todos los tickets o solo a los que tienen una enmienda?\",\"eleccion\":\"Solo a los tickets con un evento plan-amended\",\"alternativas\":[\"Solo con plan-amended\",\"A todos los tickets\"],\"criterio\":\"Exigirlo a todos rompería tickets aprobados antes del evento plan-approved o con el plan editado tras aprobar; atarlo a la enmienda cumple R-ENM-002 sin cambiar nada de lo existente (opción conservadora)\",\"fuente\":\"packages/engine/src/transition.ts:528; .valmen/features/hallazgos-corrida-eficiente/spec/h3-enmienda/spec.md:29\",\"reversion\":\"Quitar la condición de plan-amended en el bloque de awaiting_user_tests de transition.ts para exigirlo a todos, o borrar el bloque para no exigirlo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T03:11:58.765Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se abre la compuerta plan en in_progress?\",\"eleccion\":\"Excepción en runGate solo con una enmienda sin aprobación vigente; PLAN_GATE.appliesTo sigue en planned\",\"alternativas\":[\"Excepción en runGate con enmienda pendiente\",\"Agregar in_progress a PLAN_GATE.appliesTo\"],\"criterio\":\"Agregar in_progress a appliesTo dejaría reevaluar un plan aprobado sin enmienda, lo que mide otra cosa, y cambiaría lo que el servidor muestra como aplicable; la excepción conserva el mensaje que citan las pruebas existentes\",\"fuente\":\"packages/gate/src/definitions.ts:43; packages/engine/src/gate.ts:559\",\"reversion\":\"Quitar la excepción de gate.ts: la compuerta plan vuelve a negarse en in_progress\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T03:11:59.133Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cómo aparece la enmienda en valmen ratify?\",\"eleccion\":\"La aprobación de la política o del revisor posterior a una enmienda se lista como aprobación de la enmienda E-00N con su motivo, en vez de «aprobó el plan»\",\"alternativas\":[\"Reemplazar el resumen de la aprobación\",\"Agregar un elemento aparte por cada plan-amended\"],\"criterio\":\"Un elemento por aprobación mantiene un solo pendiente por hecho del agente; una enmienda aprobada por una persona no se lista porque ya la decidió una persona (R-ENM-003 pide las aprobadas por el agente)\",\"fuente\":\"packages/engine/src/agent-decisions.ts:133; .valmen/features/hallazgos-corrida-eficiente/spec/h3-enmienda/spec.md:44\",\"reversion\":\"Volver al resumen genérico de decisionesPorRatificar\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T03:14:13.262Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T03:17:07.027Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El artefacto respalda las cuatro proposiciones. Cada hueco del diagnóstico tiene un paso del plan. Cada criterio C1–C19 tiene prueba o regresión. Los cambios que podrían romper lo existente se limitan a tickets con un evento `plan-amended`, y las regresiones se corren sin editarlas.\",\"planHash\":\"sha256:ca97cdbf825b298c32cb86d49fab7a7740749ba1fea309eeef180f9ab11dfe5c\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101-plan-1\",\"receiptStateHash\":\"sha256:b581728e4531286bf7e8822d2b469220926b03481562e44eab442e712abbc761\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T03:17:15.216Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:ca97cdbf825b298c32cb86d49fab7a7740749ba1fea309eeef180f9ab11dfe5c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T03:17:15.216Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T03:17:36.991Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T03:24:53.620Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T03:24:56.481Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T03:25:16.905Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":755,\"borradas\":39,\"total\":794,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/agent-decisions.ts\",\"packages/engine/src/gate.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/plan-amendment.ts\",\"packages/engine/src/transition.ts\",\"tests/plan-amend.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:14.597Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:15.135Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:30.293Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:14.940Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:58.421Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:58.780Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:59.161Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:59.400Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:59.627Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:59.839Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T03:33:00.051Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
