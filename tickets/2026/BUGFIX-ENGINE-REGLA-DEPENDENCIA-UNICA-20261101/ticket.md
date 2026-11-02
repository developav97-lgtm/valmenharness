---
schema_version: 2
id: BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101
title: Una sola regla de dependencia cumplida en ola, selección, delegación y cierre
type: BUGFIX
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

# BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101

## Solicitud original

Parte del sprint: Las bases que no dependen de nada: un solo tope de tamaño leído de la configuración, una sola regla de dependencia, CLAUDE.md sin la importación duplicada, show por sección y brief con sus comandos, gate-decide con motivo por proposición, cleanup --confirm negado a un agente y consumo medido desde las transcripciones.
- R-DEP-001: Una dependencia DEBE contarse cumplida igual en la ola, la selección y la delegación
- R-DEP-002: Un dependiente NO DEBE cerrarse antes que su dependencia
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Una dependencia DEBE contarse cumplida igual en la ola, la selección y la delegación Un dependiente NO DEBE cerrarse antes que su dependencia
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 26-oct al 1-nov-2026 que origina la feature (sha256 15f0d9b43670…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
- ¿Basta «entregado e integrado en la rama base» para que un dependiente empiece, aunque la persona no haya probado la dependencia? Decidido por el PO el 2026-11-01 con AskUserQuestion: «Entregada e integrada (Recomendado)». Empieza con la dependencia entregada e integrada, y no se cierra antes que ella (R-DEP-002).

## Descripción funcional

- Alcance: la regla que decide si una dependencia de ticket está cumplida, en sus tres lectores —la ola de la corrida orquestada (`valmen journey next --wave`), la selección de la jornada (`selectJourneyTickets`) y la delegación (`valmen delegation next` / `status`)— y la transición a `closed` de un ticket con dependencias.
- Usuario o rol afectado: el orquestador de una corrida orquestada o delegada, que decide qué ticket despachar, y el PO, que ve dependientes frenados por dependencias que solo esperan su prueba.
- Comportamiento actual: cada lector cuenta la dependencia a su manera. La ola la da por cumplida en `awaiting_user_tests`, `in_qa`, `qa_approved` o `closed` sin mirar si su rama está integrada; la selección exige `closed`; la delegación acepta `closed` o `awaiting_user_tests` pero frena con `in_qa` o `qa_approved`, da por cumplida una dependencia fuera del alcance y no mira el grafo cuando la delegación es por lista de tickets. Ningún lector exige integración en la rama base. Y un dependiente se puede cerrar aunque su dependencia siga abierta.
- Comportamiento esperado: una sola función decide, para los tres lectores, que una dependencia está cumplida cuando está entregada (`awaiting_user_tests`, `in_qa`, `qa_approved` o `closed`) e integrada en la rama base del proyecto (`execution.base-branch`, `main` por defecto); si no lo está, el dependiente espera y el motivo dice si falta entregar (con el estado) o falta integrar. La transición a `closed` se rechaza mientras alguna dependencia no esté `closed`, y el mensaje la nombra (decisión del PO del 2026-11-01 en «Supuestos y decisiones pendientes»).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no hay una regla, hay tres, escritas por separado en cada módulo, y ninguna cubre el cierre.
  - Ola: `ESTADOS_ENTREGADOS` (`packages/engine/src/journey-wave.ts:30-35`) y el filtro de dependencias (`journey-wave.ts:329-349`) cuentan cumplida una dependencia en cualquiera de los cuatro estados entregados, leídos del registro del checkout principal (`journey-wave.ts:226-232`). No comprueba que la rama `valmen/ticket-<slug>` de la dependencia esté integrada en la rama base; y una dependencia entregada en su worktree pero sin integrar figura con el estado viejo del principal (p. ej. `intake`), sin decir que lo que falta es integrar. El estado del worktree solo se lee para `planned` del propio ticket (`journey-wave.ts:290-310`).
  - Selección: `baseReasons` (`packages/engine/src/journey-selection.ts:178-190`) bloquea con `dependency` toda dependencia que no esté en `closed` (`:186`). Es la causa citada por la revisión del 26-oct al 1-nov (`.valmen/features/corrida-eficiente/feature.md:30-33`): «19 tickets que esperan al PO frenan a 18».
  - Delegación: `delegationProgress` (`packages/engine/src/delegation.ts:359-368`) acepta `closed` o `awaiting_user_tests` y nada más, de modo que una dependencia en `in_qa` o `qa_approved` —posteriores a la entrega— frena al dependiente con el texto «que no está cerrado»; una dependencia que no está en el alcance (`estado.get(d) === undefined`, `:361`) cuenta como cumplida sin leerse; y con una delegación por lista de tickets las dependencias son `[]` (`delegatedTickets`, `delegation.ts:220-223`), así que el grafo de la feature no se consulta nunca. Tampoco mira integración.
  - Cierre: la rama `to === "closed"` de `transition` (`packages/engine/src/transition.ts:587-631`) comprueba QA, puntos, criterios, intento de cierre y ratificación, pero no las dependencias: un dependiente en `qa_approved` se cierra con su dependencia en `awaiting_user_tests`.
  - Las dependencias de una jornada salen solo del grafo de la feature (`packages/engine/src/journey-plan.ts:142`, `:188`, `:233`, `:251`); `dependenciasEnGrafos` (`packages/engine/src/materialize.ts:293-320`) las lee de todos los `tickets.yaml` y tolera un grafo ilegible. Es la fuente común disponible para los cuatro lectores, incluida la transición, que solo recibe `RegistryPaths`.
  - La comprobación de integración ya existe en el motor con la misma forma: `git merge-base --is-ancestor <rama> <base>` en `packages/engine/src/worktree-integrar.ts:114` y `packages/engine/src/limpieza.ts:213-219`, con la rama base de `ramaBaseDelProyecto` (`packages/engine/src/rama-base.ts:16-24`) y el nombre de rama de `worktreeDelTicket` (`journey-wave.ts:126-133`).
- Hipótesis pendientes (se resuelven en el plan, no cambian la causa):
  - Cómo se prueba «integrada»: propuesta conservadora, la rama `valmen/ticket-<slug>` de la dependencia no existe (ya se quitó, o el ticket se trabajó en el principal) o es ancestro de la rama base; y si el principal no la ve entregada pero su worktree sí, el motivo es «falta integrar». Si git no responde (directorio sin repositorio), no hay rama que integrar y cuenta como integrada, igual que hoy.
  - Una dependencia ausente del registro: se mantiene como no cumplida en los tres lectores y en el cierre (hoy la ola y la selección ya la tratan así, `journey-selection.ts:179`), y la delegación deja de tratar como cumplida la que está fuera del alcance.
  - La delegación por lista de tickets pasa a sumar las dependencias del grafo (`dependenciasEnGrafos`), como la ola y la selección.
  - `journey-preparation.ts:419-427` usa otra noción («dependencia preparada», para la fase de preparación de la jornada por launchd) y queda fuera: no decide si un dependiente empieza a implementar.
- Consumidores afectados: `valmen journey next --wave` (`packages/cli/src/commands.ts:4348`) y `journey-next-step.ts:61` sobre la ola; `valmen delegation next` y `status` (`packages/cli/src/delegation.ts:442`) y las herramientas MCP de delegación sobre `delegationProgress`; la transición a `closed` desde `valmen transition` (`packages/cli/src/main.ts:1240-1262`), el cierre por delegación (`packages/cli/src/ceremony.ts:330`, `:368`) y `mover_ticket`. `selectJourneyTickets` no tiene consumidor de producción hoy (solo `tests/journey-selection.test.ts`), pero se exporta (`packages/engine/src/index.ts:28`) y la spec la nombra.
- Archivos y flujo investigados: `packages/engine/src/journey-wave.ts`, `journey-selection.ts`, `delegation.ts`, `transition.ts`, `materialize.ts`, `journey-plan.ts`, `rama-base.ts`, `worktree-integrar.ts`, `limpieza.ts`, `journey-preparation.ts`, `packages/cli/src/delegation.ts`, `commands.ts`, `main.ts`, `ceremony.ts`; spec `.valmen/features/corrida-eficiente/spec/s5-dependencias/spec.md`; antecedentes `tickets/2026/BUGFIX-JORNADA-SELECCION-DEPENDENCIAS-20261007` (fijó `closed` en la selección) y `tickets/2026/FEATURE-ENGINE-JORNADA-OLA-20261008` (fijó los cuatro estados en la ola). `buscar_memoria` («dependencia cumplida closed ola journey-wave selección delegación») no devolvió una causa raíz previa: solo AP-014 (`.valmen/memory/aprendizajes.md:115`), que no trata dependencias.
- Riesgos y compatibilidad:
  - El cambio invierte a propósito pruebas que fijan la regla vieja: `tests/journey-selection.test.ts:175` (dependencia en `awaiting_user_tests` bloquea), `:194` («solo libera una dependencia cuando su ticket está cerrado») y `:211` (dependencia del grafo «bloquea hasta que esté cerrada»). Según la regla del proyecto, el plan aprobado debe declararlo, citando cada prueba y el motivo; si no, se detiene.
  - Exigir integración puede frenar en la ola a un dependiente que hoy pasa (dependencia entregada con commits de su rama sin integrar). Es lo que pide R-DEP-001; el motivo lo dice.
  - La guarda de cierre puede poner en rojo pruebas que cierran un ticket con dependencias del grafo abiertas (candidatas: `tests/cierre-honesto.test.ts`, `tests/delegation.test.ts`, `tests/feature-verify.test.ts`, `tests/jornada-reporte.test.ts`); el plan las corre y, si alguna cae, se reporta en el ticket antes de tocarla.
  - Leer git en la ola y la delegación añade un proceso por dependencia entregada; se acota a las dependencias de los tickets por despachar.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica del motor del harness; no cambia el formato del registro, de las jornadas ni de las delegaciones, ni hay migración.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; aprueba la política por defecto del PO (`valmen approve-by-authorization` en APPROVE, `valmen review-agent --record` en REVIEW), dentro de la delegación DEL-20261101-001. Las decisiones D-001 a D-004 de este plan las ratifica la persona con `valmen ratify` antes de cerrar.
- Alcance: la regla de dependencia cumplida en la ola (`journey-wave.ts`), la selección (`journey-selection.ts`) y la delegación (`delegation.ts`), y la guarda de dependencias del cierre en `transition.ts`. Fuera: el tablero web de la feature y la preparación de jornada por launchd (D-004).
- Modo: harness completo, por tocar cuatro módulos del motor (regla del proyecto «modo de trabajo por tamaño»).
- Pasos ordenados:
  1. Escribir primero `tests/regla-dependencia.test.ts` (nuevo) y verlo en rojo: un registro temporal con `writeFixtureTicket`, una jornada con `createJourney` y un grafo `tickets.yaml`; los casos de ola, selección y delegación con una dependencia en cada estado entregado; un repositorio git temporal con la rama `valmen/ticket-<slug>` de la dependencia con un commit fuera de `main`; un worktree inyectado cuyo registro tiene la dependencia entregada mientras el principal la tiene en `intake`; una delegación por lista de tickets con la dependencia solo en el grafo; una dependencia fuera del alcance de la delegación; y los cierres con dependencia en `awaiting_user_tests`, ausente y `closed`. Cada caso lleva en su nombre el criterio que cubre. (C1–C14)
  2. Crear `packages/engine/src/dependencias.ts` (nuevo) con la única regla: `ESTADOS_ENTREGADOS` (se mueve desde `journey-wave.ts:30`, que lo reexporta para no romper a quien lo importe), `dependenciasDelTicket(paths, ticketId, declaradas)` (las declaradas más `dependenciasEnGrafos`), `ramaIntegrada(raiz, rama, ramaBase)` (`git rev-parse --verify --quiet refs/heads/<rama>` y `git merge-base --is-ancestor <rama> <base>`; rama ausente o git sin repositorio cuenta integrada, D-001) y `evaluarDependencia({ ticketId, estadoPrincipal, estadoEnWorktree, integrada })`, que devuelve `{ ticketId, estado, cumplida, falta: "entregar" | "integrar" | null }`. Pura salvo `ramaIntegrada`, que se inyecta en las pruebas. Se exporta desde `packages/engine/src/index.ts`. (C1–C8)
  3. `packages/engine/src/journey-wave.ts:329-349`: reemplazar el filtro por `evaluarDependencia`, leyendo el estado del worktree de la dependencia con `estadoDelTicketEnWorktree` y la rama base con `ramaBaseDelProyecto`; `OlaDependencia` suma el campo `falta`, y el detalle conserva «<id> (<estado>)» y agrega «falta integrar en <base>» cuando corresponde. (C1, C4, C5, C6, C7)
  4. `packages/engine/src/journey-selection.ts:178-190` (`baseReasons`): bloquear con `dependency` solo cuando `evaluarDependencia` dice no cumplida; `baseReasons` recibe la raíz del proyecto. (C2, C4, C8)
  5. `packages/engine/src/delegation.ts`: `delegationProgress` (`:338-368`) suma `dependenciasEnGrafos` a cada ticket (también en la delegación por lista, D-003), lee el estado de una dependencia fuera del alcance con `ticketPathFor` y decide con `evaluarDependencia` (ausente no cumple, D-002); el motivo pasa a «depende de <id> (<estado>), que no está entregado» o «…, entregado sin integrar en <base>». Se actualiza el comentario de `:309-314`. (C3, C4, C8, C9, C10)
  6. `packages/engine/src/transition.ts:587` (rama `to === "closed"`): antes de los demás controles, rechazar con `EXIT_INVARIANT` si alguna dependencia de `dependenciasEnGrafos(request.paths, ticketId)` no está `closed` o no existe, con el mensaje «closed requiere que sus dependencias estén cerradas: <id> (<estado>), …». (C11, C12, C13, C14)
  7. Cambio declarado a propósito de tres pruebas existentes de `tests/journey-selection.test.ts`, porque describen la regla vieja de «solo `closed`» que este ticket reemplaza por «entregada e integrada» (decisión del PO en «Supuestos y decisiones pendientes»): `:175` («ofrece el ticket independiente y mantiene explícita la dependencia bloqueada») deja de esperar `dependency` para el dependiente cuya dependencia está en `awaiting_user_tests` y pasa a esperar que no lo bloquee; `:194` («solo libera una dependencia cuando su ticket está cerrado») se renombra a «libera una dependencia entregada», con la misma aserción sobre `closed`; `:211` («… bloquea hasta que esté cerrada») se renombra a «… bloquea hasta que esté entregada» y su bucle de estados no entregados se conserva. Enmienda del 2026-11-01 (D-005), tras detenerse la implementación: tres pruebas más del mismo archivo usan `awaiting_user_tests` como «dependencia sin cumplir» en su fixture para probar otra condición: `:321` («con capacidad agotada…»), `:347` («no habilita despacho a un ejecutor no autorizado…») y `:380` («no salta una condición de ventana incompleta»). Con la regla nueva su dependiente queda libre y se ofrece primero. Se cambia solo su fixture: la dependencia `FEATURE-JOURNEY-WAITING-20261005` pasa de `awaiting_user_tests` a `in_progress`, que sigue sin estar entregada, y las aserciones sobre capacidad, ejecutor y ventana se conservan tal cual. Ninguna otra prueba existente se edita: si otra cae, se detiene y se reporta en el ticket. (C16)
  8. Correr, sin editarlas, las pruebas del ticket y la regresión de los comandos tocados (C15): la ola `tests/journey-wave.test.ts` (`journey next --wave`); la delegación `tests/delegation.test.ts` (`delegation next` y `delegation close`); y todas las que llevan un ticket a `closed`, halladas con `git grep -l -E 'to: "closed"|"--to", "closed"|--to closed|closeCommand|closeDelegated|delegation close|approve-close' -- 'tests/*.ts'`: `tests/transitions.test.ts`, `tests/cierre-honesto.test.ts`, `tests/cierre-criterios.test.ts`, `tests/approve-close-shortcut.test.ts`, `tests/code-review-exigida-entregas.test.ts`, `tests/decisiones-del-agente.test.ts`, `tests/mcp-server.test.ts` y `tests/equivalence-ticketpy.test.ts` (desactivada salvo con `VALMEN_REFERENCE_TICKET_PY`); más las cuatro candidatas del diagnóstico, de las que `tests/feature-verify.test.ts` y `tests/jornada-reporte.test.ts` no cierran con `transition` (escriben sus tickets cerrados como fixture, `tests/feature-verify.test.ts:40-43`, `tests/jornada-reporte.test.ts:111`). Ninguna necesita a propósito una dependencia cerrada en su fixture: el único grafo con una dependencia real es el de `tests/delegation.test.ts:60-79` (B depende de A), y todas sus llamadas a `closeDelegated` (`:435-560`) cierran A, que tiene `depends_on: []`; los grafos de `tests/cierre-honesto.test.ts:249` y `tests/code-review-exigida-entregas.test.ts:276` declaran `depends_on: []`; `tests/mcp-server.test.ts:1035` copia solo `tickets/`, sin grafo. Coincidencias del grep que no cierran tickets y quedan fuera: `tests/cascada-guionada.test.ts` (`servidor.close`), `tests/qa-sombra.test.ts` (modo `close` de `qa-agent`), `tests/next-step.test.ts` (texto del siguiente paso) y `tests/mcp-anotaciones.test.ts`. Si alguna de la regresión cae, se detiene y se reporta en el ticket sin tocarla. Luego `tests/journey-selection.test.ts` (C16) y compilar con `npx tsc -b tsconfig.build.json` (C17). (C15, C16, C17)
- Impactos declarados: ninguno. No hay sincronización, migración ni contenedores: es lógica del motor del harness y no cambia el formato del registro, de las jornadas ni de las delegaciones.
- Tamaño previsto: unas 380 líneas (110 de producción, 270 de pruebas), 17 criterios, contra `delivery-budget` 600.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <commit>`); no hay datos que restaurar, porque ningún paso escribe en el registro ni en las jornadas, y las reglas viejas vuelven tal cual.

## Criterios de aceptación

- [x] C1 (R-DEP-001). La ola ofrece como listo a un dependiente cuya dependencia está en `awaiting_user_tests` con su rama integrada.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C1 -->
- [x] C2 (R-DEP-001). La selección no bloquea con `dependency` a un dependiente cuya dependencia está en `awaiting_user_tests` con su rama integrada.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C2 -->
- [x] C3 (R-DEP-001). `delegation next` devuelve como siguiente a un dependiente cuya dependencia está en `awaiting_user_tests` con su rama integrada.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C3 -->
- [x] C4 (R-DEP-001). Los tres lectores dan por cumplida una dependencia integrada en cualquiera de los cuatro estados de `ESTADOS_ENTREGADOS`.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C4 -->
- [x] C5 (R-DEP-001). La ola deja en espera con motivo `dependencia` a un dependiente cuya dependencia está en `awaiting_user_tests` con commits de su rama fuera de la rama base.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C5 -->
- [x] C6 (R-DEP-001). El detalle de la espera por una dependencia entregada sin integrar dice que falta integrarla en la rama base.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C6 -->
- [x] C7 (R-DEP-001). La ola dice que falta integrar una dependencia entregada solo en el registro de su worktree.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C7 -->
- [x] C8 (R-DEP-001). Los tres lectores tratan como no cumplida una dependencia entregada con commits de su rama fuera de la rama base.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C8 -->
- [x] C9 (R-DEP-001). `delegation next` detiene, en una delegación por lista de tickets, a un dependiente cuya dependencia del grafo de la feature está en `intake`.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C9 -->
- [x] C10 (R-DEP-001). `delegation next` detiene a un dependiente cuya dependencia está fuera del alcance de la delegación sin entregar.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C10 -->
- [x] C11 (R-DEP-002). La transición a `closed` de un ticket en `qa_approved` se rechaza si una dependencia del grafo está en `awaiting_user_tests`.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C11 -->
- [x] C12 (R-DEP-002). El mensaje del rechazo del cierre nombra la dependencia con su estado.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C12 -->
- [x] C13 (R-DEP-002). La transición a `closed` se rechaza si una dependencia del grafo no existe en el registro.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C13 -->
- [x] C14 (R-DEP-002). La transición a `closed` se acepta cuando todas las dependencias del grafo están `closed`.
      <!-- test: npx vitest run tests/regla-dependencia.test.ts -t C14 -->
- [x] C15. Las pruebas existentes de los comandos tocados siguen en verde.
      <!-- test: npx vitest run tests/journey-wave.test.ts tests/delegation.test.ts tests/transitions.test.ts tests/cierre-honesto.test.ts tests/cierre-criterios.test.ts tests/approve-close-shortcut.test.ts tests/code-review-exigida-entregas.test.ts tests/decisiones-del-agente.test.ts tests/mcp-server.test.ts tests/equivalence-ticketpy.test.ts tests/feature-verify.test.ts tests/jornada-reporte.test.ts -->
- [x] C16. Las pruebas de la selección pasan con las tres pruebas declaradas en el paso 7.
      <!-- test: npx vitest run tests/journey-selection.test.ts -->
- [x] C17. El monorepo compila sin errores de tipos.
      <!-- test: npx tsc -b tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado y su enmienda D-005:
- `tests/regla-dependencia.test.ts` (nuevo, 28 casos, C1–C14): visto en rojo (15 fallos) antes de implementar y en verde después.
- `packages/engine/src/dependencias.ts` (nuevo): `ESTADOS_ENTREGADOS`, `slugDeTicket` (movidos desde `journey-wave.ts`, que los reexporta), `dependenciasDelTicket`, `ramaIntegrada`, `evaluarDependencia` y `evaluarDependenciaDelRegistro` (lee git solo si la dependencia figura entregada; rama ausente o git sin repositorio cuenta integrada, D-001). Exportadas desde `index.ts`.
- `journey-wave.ts` (`OlaDependencia.falta`, detalle «falta integrar en <base>»), `journey-selection.ts` y `delegation.ts` (suma el grafo también en la delegación por lista, lee la dependencia fuera del alcance) usan esa regla; `transition.ts` rechaza `closed` si una dependencia del grafo no está `closed` o no existe.
- `tests/journey-selection.test.ts`, solo lo declarado en el paso 7: `:175` pasa a esperar al dependiente como candidato; `:194` y `:211` renombradas; y, por la enmienda D-005, el fixture de `:321`, `:347` y `:380` cambia la dependencia `waiting` de `awaiting_user_tests` a `in_progress`, con sus aserciones intactas. No se editó ninguna otra prueba existente.
- La detención previa (esas tres pruebas en rojo, sin declarar) quedó resuelta por D-005.

## Pruebas

Directorio de ejecución: la raíz del repositorio (el worktree de la rama `valmen/ticket-regla-dependencia-unica`). Ambiente: Node 24 con `npm install` hecho y `git` en el PATH; las pruebas crean sus registros y repositorios temporales y no tocan el checkout.

- C1–C14: `npx vitest run tests/regla-dependencia.test.ts` — esperado: 28 pruebas en verde (cada criterio con `-t C<n>`).
- C15: `npx vitest run tests/journey-wave.test.ts tests/delegation.test.ts tests/transitions.test.ts tests/cierre-honesto.test.ts tests/cierre-criterios.test.ts tests/approve-close-shortcut.test.ts tests/code-review-exigida-entregas.test.ts tests/decisiones-del-agente.test.ts tests/mcp-server.test.ts tests/equivalence-ticketpy.test.ts tests/feature-verify.test.ts tests/jornada-reporte.test.ts` — esperado: sin fallos (la de equivalencia se omite sin `VALMEN_REFERENCE_TICKET_PY`).
- C16: `npx vitest run tests/journey-selection.test.ts` — esperado: 10 en verde.
- C17: `npx tsc -b tsconfig.build.json` — esperado: sin salida.

Resultado de esta sesión: C1–C14 28/28; C15 234 pasan y 48 omitidas; C16 10/10; C17 sin errores. Validación manual: ninguna (lógica del motor, sin interfaz). Limitación: la suite completa la corre el orquestador al integrar.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/approve-close-shortcut.test.ts tests/cierre-criterios.test.ts tests/cierre-honesto.test.ts tests/code-review-exigida-entregas.test.ts tests/decisiones-del-agente.test.ts tests/delegation.test.ts tests/equivalence-ticketpy.test.ts tests/feature-verify.test.ts tests/jornada-reporte.test.ts tests/journey-selection.test.ts tests/journey-wave.test.ts tests/mcp-server.test.ts tests/regla-dependencia.test.ts tests/transitions.test.ts -> 14 archivos -> Test Files 13 passed | 1 skipped (14)  Tests 272 passed | 48 skipped (320) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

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
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/approve-close-shortcut.test.ts tests/cierre-criterios.test.ts tests/cierre-honesto.test.ts tests/code-review-exigida-entregas.test.ts tests/decisiones-del-agente.test.ts tests/delegation.test.ts tests/equivalence-ticketpy.test.ts tests/feature-verify.test.ts tests/jornada-reporte.test.ts tests/journey-selection.test.ts tests/journey-wave.test.ts tests/mcp-server.test.ts tests/regla-dependencia.test.ts tests/transitions.test.ts -> 14 archivos -> Test Files 13 passed | 1 skipped (14)  Tests 272 passed | 48 skipped (320) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:7e61c83a3f5f2164f26d49f4a1bc32221032f7389120af86884a8d024c55c14b",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/delegation.ts",
      "packages/engine/src/dependencias.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-selection.ts",
      "packages/engine/src/journey-wave.ts",
      "packages/engine/src/transition.ts",
      "tests/journey-selection.test.ts",
      "tests/regla-dependencia.test.ts"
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
    "technical_summary": "Una sola función (dependencias.ts) decide si una dependencia está cumplida, entregada e integrada, en ola, selección y delegación; el cierre exige la dependencia cerrada.",
    "functional_summary": "Un ticket empieza cuando su dependencia está entregada e integrada y no se cierra antes que ella.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Cambia la selección de la ola; las pruebas declaradas del plan (D-005) lo reflejan."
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
    "model": "claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Sesión de subagente que no expone tokens ni costo; sin números inventados.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación (Claude Code, sonnet) lanzado por el orquestador",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a5e156a25d16d5224",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a5e156a25d16d5224, leído de su transcripción. claude-opus-5-5: entrada 142, escritura de caché 173033, lectura de caché 8392124, salida 41907. El total incluye la caché leída.",
    "input_tokens": 173175,
    "output_tokens": 41907,
    "total_tokens": 8607206,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a5e156a25d16d5224",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a819b67c84c8e319c",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a819b67c84c8e319c, leído de su transcripción. claude-sonnet-5-5: entrada 98, escritura de caché 141230, lectura de caché 6692400, salida 40543. El total incluye la caché leída.",
    "input_tokens": 141328,
    "output_tokens": 40543,
    "total_tokens": 6874271,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a819b67c84c8e319c",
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
    "at": "2026-11-01T22:53:54.922Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-01T23:00:59.242Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-01T23:02:30.151Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El diagnóstico identifica la causa de cada síntoma con referencias concretas de ruta y línea: tres reglas separadas, ninguna con integración, y el cierre sin guarda de dependencias. También separa las hipótesis pendientes de la causa comprobada.\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261101-BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101-analysis-1\",\"receiptStateHash\":\"sha256:4714862c3e3692d0396d1ac6844662aff7a2de0fba5e78a161efc634a3b47ffa\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-01T23:04:03.361Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se comprueba que una dependencia entregada está integrada en la rama base?\",\"eleccion\":\"Integrada si la rama valmen/ticket-<slug> no existe o es ancestro de la rama base (git merge-base --is-ancestor); sin repositorio git no hay rama que integrar y cuenta integrada; si el principal no la ve entregada y su worktree sí, el motivo es falta integrar\",\"alternativas\":[\"exigir además el merge del ticket.md\",\"no comprobar integración y dejar solo el estado\"],\"criterio\":\"Reutiliza la comprobación que ya usan la integración y la limpieza y cumple R-DEP-001 sin romper registros sin git\",\"fuente\":\"DEL-20261101-001; packages/engine/src/worktree-integrar.ts:114; packages/engine/src/limpieza.ts:213; spec s5-dependencias R-DEP-001\",\"reversion\":\"Revertir el commit del ticket: la ola vuelve a mirar solo el estado\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-01T23:04:03.763Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Una dependencia ausente del registro o fuera del alcance de la delegación cuenta como cumplida?\",\"eleccion\":\"No: ausente o fuera del alcance se lee del registro y, si no está entregada e integrada, no cumple; al cerrar, una ausente rechaza el cierre\",\"alternativas\":[\"tratar la ausente como cumplida, como hoy la delegación\"],\"criterio\":\"Opción conservadora y reversible; la ola y la selección ya la tratan como no cumplida\",\"fuente\":\"DEL-20261101-001; packages/engine/src/journey-selection.ts:179; packages/engine/src/delegation.ts:361\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-01T23:04:04.109Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿La delegación por lista de tickets consulta el grafo de la feature?\",\"eleccion\":\"Sí: suma dependenciasEnGrafos como la ola y la selección\",\"alternativas\":[\"mantener dependsOn vacío para delegaciones por lista\"],\"criterio\":\"Una sola regla en los tres lectores (R-DEP-001); hoy delegatedTickets devuelve dependsOn vacío\",\"fuente\":\"DEL-20261101-001; packages/engine/src/delegation.ts:220-223; packages/engine/src/materialize.ts:293\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-01T23:04:04.458Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Entran el tablero web de la feature y la preparación de jornada por launchd?\",\"eleccion\":\"No: quedan fuera; la preparación usa otra noción (dependencia preparada) y el tablero es una vista que no decide qué se despacha\",\"alternativas\":[\"unificar también el tablero web\",\"unificar la preparación\"],\"criterio\":\"La spec s5 nombra ola, selección, delegación y cierre; ampliar el alcance excede el ticket\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/spec/s5-dependencias/spec.md:3; packages/engine/src/journey-preparation.ts:419-427\",\"reversion\":\"Abrir un ticket aparte si se pide\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-01T23:05:00.022Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-01T23:08:59.176Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C7, C8, C10 y la correspondencia con el diagnóstico están respaldados por el plan. La compatibilidad hacia atrás no lo está: el propio plan nombra `tests/feature-verify.test.ts` y `tests/jornada-reporte.test.ts` como posibles roturas por la guarda de cierre, pero el paso 8 y C15 no los ejecutan.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-01T23:11:45.487Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101-plan-2\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C14 y la correspondencia con el diagnóstico están respaldados. La compatibilidad hacia atrás no lo está. El plan añade una guarda de cierre que puede romper pruebas existentes, y solo dice que se detendrá y lo reportará si alguna cae. No comprueba que `delegation.test.ts` y `cierre-honesto.test.ts` sigan en verde, y esas son dos de las cuatro candidatas a romperse que nombra el diagnóstico.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-01T23:16:15.016Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan respalda las cuatro proposiciones. Cada criterio tiene un paso que lo implementa y un caso de prueba. El plan cubre las cuatro causas del diagnóstico. Declara las pruebas que invierte, enumera la regresión y da un rollback.\",\"planHash\":\"sha256:c378db97df062283cb4200892c26daa240c2a79c13d4028e4e8d9bbbf924e64a\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101-plan-3\",\"receiptStateHash\":\"sha256:12bae5d6ce0f26cbecd06e883a87cc7fc4d758cc1470d9ecdd8ee9d2af92a62e\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-01T23:16:22.267Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:c378db97df062283cb4200892c26daa240c2a79c13d4028e4e8d9bbbf924e64a."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-01T23:16:22.267Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-01T23:16:33.517Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-01T23:21:31.987Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Qué se hace con tres pruebas existentes de journey-selection (:321, :347, :380) que quedaron en rojo y el plan no declaraba?\",\"eleccion\":\"Enmendar el paso 7: cambiar solo su fixture (dependencia de awaiting_user_tests a in_progress) y conservar sus aserciones\",\"alternativas\":[\"Cambiar la regla\",\"Esperar al dependiente como candidato en esas pruebas\"],\"criterio\":\"Esas pruebas no prueban dependencias sino capacidad, ejecutor y ventana; usaban awaiting_user_tests como dependencia sin cumplir, que la regla decidida por el PO ya da por cumplida\",\"fuente\":\"DEL-20261101-001; tests/journey-selection.test.ts:321,347,380; decisión del PO «Entregada e integrada (Recomendado)»\",\"reversion\":\"Revertir el cambio de fixture y del paso 7\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-01T23:22:17.954Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-01T23:23:15.824Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-01T23:23:34.446Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":596,\"borradas\":66,\"total\":662,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:13.007Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:09:57.445Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:09:58.230Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:46.449Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-011\",\"D-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:26.851Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:27.267Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:27.763Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:28.084Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:28.325Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:28.561Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:28.803Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
