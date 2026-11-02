---
schema_version: 2
id: FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101
title: valmen show por sección y brief de fase con comandos exactos y traspaso único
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

# FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101

## Solicitud original

Parte del sprint: Las bases que no dependen de nada: un solo tope de tamaño leído de la configuración, una sola regla de dependencia, CLAUDE.md sin la importación duplicada, show por sección y brief con sus comandos, gate-decide con motivo por proposición, cleanup --confirm negado a un agente y consumo medido desde las transcripciones.
- R-SUB-002: El brief de implementación DEBE ser el único traspaso y decirlo
- R-CLI-001: valmen show DEBE poder imprimir una sola sección del ticket
- R-CLI-002: El brief DEBE traer los comandos exactos de su fase
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El brief de implementación DEBE ser el único traspaso y decirlo valmen show DEBE poder imprimir una sola sección del ticket El brief DEBE traer los comandos exactos de su fase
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

- Modo de trabajo: harness completo —es una FEATURE de la corrida-eficiente que toca dos módulos (`cli` y `engine`)—.
- Alcance: tres cambios al CLI y al brief de la corrida orquestada. (1) `valmen show <ID> --section <Sección>` imprime solo el cuerpo de esa sección y sale con error, nombrando las disponibles, si no existe (R-CLI-001). (2) El brief de cada fase lista en orden los comandos que el subagente corre, con el id y las banderas ya puestas: en análisis `validate`, `transition … --to analyzed`, `precheck analysis` y `gate analysis --evaluator cascade` (R-CLI-002). (3) El brief de la fase implementación trae el plan aprobado y los criterios, y declara en su encabezado que el subagente es nuevo y no hereda la conversación del análisis (R-SUB-002). Fuera del alcance: el paso compuesto que cierra la fase (R-CLI-003, ticket FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101, que depende de este) y cambiar el texto de `valmen resume`.
- Usuario o rol afectado: el orquestador de una corrida orquestada, que arma el brief con `valmen journey brief --id <ID>`, y el subagente que lo recibe como único contexto; de rebote, cualquiera que lea un ticket con `valmen show`.
- Comportamiento actual: `valmen show <ID>` solo imprime el resumen de diez líneas del frontmatter y no acepta banderas; para leer el plan el subagente abre el `ticket.md` entero. El brief lista solo `precheck` y `gate` por fase: `validate`, `transition`, `add-ai-usage` y `secrets` aparecen como prosa en el siguiente paso o en el contrato, sin el orden ni todas las banderas, y el subagente termina corriendo `--help`. El brief de un ticket `approved` no trae ni el plan ni los criterios ni dice que el subagente arranca sin la conversación anterior.
- Comportamiento esperado: el de los tres requisitos del alcance, sin cambiar la salida de `valmen show <ID>` sin bandera ni la de `ver_ticket`, y sin quitar nada de lo que el brief ya trae.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - R-CLI-001: `show` está declarado sin banderas en `packages/cli/src/command-table.ts:108` (`show: { conValor: [], booleanas: [] }`), así que `--section` hoy se rechaza como bandera desconocida; la rama de `packages/cli/src/main.ts:1387-1397` solo pasa el id a `showTicket`, y `showTicket` (`packages/cli/src/commands.ts:665-696`) arma el resumen del frontmatter y nunca toca las secciones, aunque `parseTicket` ya las devuelve separadas en `ParsedTicket.sections` (`packages/core/src/parser.ts:33`, cortadas por `parseSections` en `packages/core/src/parser.ts:139-198`) con los nombres canónicos de `SECTIONS` (`packages/core/src/contract.ts:59`). El texto de ayuda (`packages/cli/src/main.ts:201`) y `docs/02-MOTOR.md:486` documentan solo `show <ID>`.
  - R-CLI-002: `compuertasPorFase` (`packages/engine/src/journey-brief.ts:218-269`) devuelve por fase solo `precheck` y `gate` (más `code-review` si la configuración la exige, `:256-258`); `validate` y `transition` se mencionan únicamente como prosa del siguiente paso (`packages/engine/src/next-step.ts:273-274` y el ayudante `mover` de `:191-192`), y `add-ai-usage` aparece en el contrato de entrega sin `--source` ni `--confidence` (`packages/engine/src/journey-brief.ts:276`), que `add-ai-usage` exige (`packages/cli/src/main.ts:426`). El bloque se titula «Compuertas por fase» (`packages/engine/src/journey-brief.ts:172`).
  - R-SUB-002: `renderBriefDeSubagente` (`packages/engine/src/journey-brief.ts:126-198`) pinta el siguiente paso y las fases (`:150-152`) pero no el plan, aunque `buildResumeContext` ya lo carga en `ResumeContext.plan` (`packages/engine/src/resume.ts:135`) y `renderResumeContext` sí lo imprime (`packages/engine/src/resume.ts:283`); los criterios no están en el contexto en ningún lado. El encabezado (`:127-140`) no tiene una línea que diga que el subagente es nuevo, y el siguiente paso de `approved` (`packages/engine/src/next-step.ts:432-446`) dice «trabaja solo el plan aprobado» sin entregarlo.
  - Reproducido con datos reales: el brief de este mismo ticket en `intake` (generado por el orquestador el 2026-11-01) lista bajo «Compuertas por fase» solo `precheck analysis` y `gate analysis`, y `node packages/cli/dist/main.js show FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101` imprime el resumen sin forma de pedir una sección.
- Hipótesis pendientes:
  - En `analyzed` sin recibo de `analysis`, el siguiente paso pide evaluar la compuerta de análisis pero el brief marca con «→» la fase plan (`packages/engine/src/journey-brief.ts:175` contra `packages/engine/src/next-step.ts:294-302`). No se corrige aquí: la lista de comandos de la fase análisis ya incluye `precheck analysis` y `gate analysis`, así que el subagente los tiene; queda anotado.
  - Si `show --section` debe tolerar mayúsculas: se decide en el plan (registrado con `valmen agent-decision`).
- Consumidores afectados:
  - `showTicket` lo usa además `ver_ticket` del MCP (`packages/mcp/src/tools.ts:2841`) sin sección; la firma nueva lleva la sección como parámetro opcional, así que ese llamador no cambia.
  - `armarBriefDeSubagente`/`renderBriefDeSubagente` los consume `journeyBriefCommand` (`packages/cli/src/commands.ts:4380-4410`) y los leen las pruebas `tests/journey-brief.test.ts:119-149` (C24, compara con `arrayContaining`), `tests/code-review-exigida.test.ts:489-498` (comandos de la fase implementación), `tests/contexto-orquestador.test.ts:55-80` (contrato de entrega) y `tests/journey-brief-worktree.test.ts`.
  - La skill `corrida-orquestada` pasa el brief al subagente tal cual; no cita el bloque «Compuertas por fase» por su nombre (búsqueda sin coincidencias fuera de `journey-brief.ts`).
- Archivos y flujo investigados: `packages/cli/src/command-table.ts:108`, `packages/cli/src/main.ts:201,1387-1397`, `packages/cli/src/commands.ts:665-696,4380-4410`, `packages/core/src/parser.ts:27-36,139-198`, `packages/core/src/contract.ts:59`, `packages/engine/src/journey-brief.ts` (entero), `packages/engine/src/resume.ts:102-160,253-319`, `packages/engine/src/next-step.ts:161-520`, `packages/mcp/src/tools.ts:517-545,2839-2860`, `tests/cli.test.ts:75-89`, `tests/cli-tabla-comandos.test.ts:165-248` (C6 y C7 exigen que toda bandera documentada o leída esté en la tabla). `buscar_memoria` («show sección brief comandos subagente traspaso», «journey brief») no devolvió nada aplicable.
- Riesgos y compatibilidad: `valmen show <ID>` sin bandera y `ver_ticket` deben devolver los mismos bytes que hoy (prueba de regresión). El brief crece: el plan y los criterios de un ticket grande pueden sumar cien líneas, solo en las fases de implementación; es el traspaso que pide R-SUB-002 y reemplaza la lectura del `ticket.md` entero. Las pruebas existentes del brief comparan con `arrayContaining` y `toContain`, así que agregar comandos y renombrar el bloque no las rompe; si alguna se pone en rojo, se detiene y se reporta. El campo `compuertas` de `BriefDeSubagente` conserva su nombre y su forma para no romper a sus lectores.
- Impactos de sync, migración, Docker o despliegue: ninguno — es texto del CLI y del brief, sin datos sincronizados, sin migraciones, sin contenedores y sin despliegue.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra la transición `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente (`valmen agent-decision`, fuente DEL-20261101-001): D-001 `--section` compara el nombre canónico sin distinguir mayúsculas y una sección inexistente sale con código 2 y la lista de las 15; D-002 la lista de la fase plan llega hasta `gate plan` y no incluye la aprobación, que calcula `valmen resume` según el recibo; D-003 el traspaso va en `approved`, `in_progress` y `changes_requested`.
- Alcance y exclusiones: `showTicket` y la rama `show` del CLI (más su ayuda y `docs/02-MOTOR.md`), y `compuertasPorFase`, `armarBriefDeSubagente` y `renderBriefDeSubagente` en `packages/engine/src/journey-brief.ts`, con dos archivos de prueba nuevos. No se toca `next-step.ts` ni la salida de `valmen resume`, ni `ver_ticket` del MCP (sigue llamando a `showTicket` sin sección), ni el paso compuesto de R-CLI-003, ni la marca «→» de la fase en `analyzed` sin recibo (hipótesis anotada en el diagnóstico). No se cambia el nombre ni la forma del campo `compuertas` de `BriefDeSubagente`.
- Pasos ordenados:
  1. Pruebas primero, en rojo. Nuevo `tests/show-seccion.test.ts` sobre el fixture `tests/fixtures/saicloud` (`BUGFIX-POS-REPORTE-Z-SUCURSAL-20260907`, el de `tests/cli.test.ts`), llamando a `showTicket(PATHS, id, { section })` y a `dispatch` de `packages/cli/src/main.ts` con las opciones que arma su analizador para `show <ID> --section <S>`: casos de C1 a C6. Nuevo `tests/journey-brief-comandos.test.ts` con `crearEntornoOla` y `writeFixtureTicket` (opciones `plan` y `criterios` con un texto marcador): casos de C7 a C13. Correr `npx vitest run tests/show-seccion.test.ts tests/journey-brief-comandos.test.ts` y verlas en rojo (C6 y C13 ya pasan y quedan como contraste). (C1–C13)
  2. `packages/cli/src/command-table.ts:108`: `show: { conValor: ["--section"], booleanas: [] }`. (C1, C15)
  3. `packages/cli/src/commands.ts`, `showTicket(paths, id, opciones: { section?: string } = {})`: tras validar, si viene `section`, buscar en `SECTIONS` (de `@valmen/core`) el nombre que coincide con `toLocaleLowerCase("es")`; si lo hay, devolver `ok(parsed.sections[nombre].trim() + "\n")`; si no, `error("La sección «<S>» no existe en <ID>. Secciones disponibles: <las 15 separadas por coma>.", EXIT_SCHEMA)`. Sin `section` el cuerpo actual no cambia. (C1, C2, C3, C4, C5, C6)
  4. `packages/cli/src/main.ts:1387-1397`: leer `options.flags["section"]` y pasarlo a `showTicket` solo si es texto; la línea de ayuda `:201` pasa a `show <ID> [--section <Sección>]` con su explicación, y `docs/02-MOTOR.md:486` suma el ejemplo `valmen show <ID> --section Plan`. (C1, C15)
  5. `packages/engine/src/journey-brief.ts`, `compuertasPorFase`: la fase análisis lista en orden `valmen validate --id <ID>`, `valmen transition --id <ID> --entity ticket --to analyzed`, `valmen precheck analysis --id <ID>` y `valmen gate analysis --id <ID> --evaluator cascade`; la fase plan, `validate`, `transition … --to planned`, `precheck plan` y `gate plan --evaluator cascade`; la fase implementación, `transition … --to in_progress`, `gate qa-mechanical --evaluator command`, `gate code-review` si la configuración la exige (sin cambio), `valmen add-ai-usage --id <ID> --source <origen>:<referencia> --confidence <high|medium|low>`, `valmen secrets` y `transition … --to awaiting_user_tests`. Los comandos nuevos van con `evaluador: null`. En `renderBriefDeSubagente` el título del bloque pasa de «Compuertas por fase:» a «Comandos por fase, en orden (con el id y las banderas puestas):». (C7, C8, C9)
  6. Mismo archivo: `BriefDeSubagente` suma `traspaso: { plan: string; criterios: string } | null`; `armarBriefDeSubagente` lo llena con `ticket.sections["Plan"].trim()` y `ticket.sections["Criterios de aceptación"].trim()` cuando el estado es `approved`, `in_progress` o `changes_requested`, y `null` en los demás. `renderBriefDeSubagente`, con traspaso, agrega bajo el título la línea «Eres un subagente nuevo de la fase implementación: no heredas la conversación del análisis ni del plan; este brief es tu único traspaso.» y, después del bloque de modelo, «Plan aprobado:» con el plan y «Criterios de aceptación:» con los criterios. (C10, C11, C12, C13)
  7. Correr las nuevas en verde y la regresión sin editar nada existente: `npx vitest run tests/show-seccion.test.ts tests/journey-brief-comandos.test.ts tests/cli.test.ts tests/cli-tabla-comandos.test.ts tests/mcp-server.test.ts tests/journey-brief.test.ts tests/journey-brief-worktree.test.ts tests/contexto-orquestador.test.ts tests/code-review-exigida.test.ts`, y `npx tsc --build tsconfig.build.json`. Si una prueba existente se pone en rojo, se detiene y se reporta en el ticket. (C14, C15, C16)
  8. Entrega: contrato en `## Pruebas`, criterios marcados, consumo de IA registrado, `valmen secrets`, commit con `git add` explícito de `packages/cli/src/command-table.ts`, `packages/cli/src/commands.ts`, `packages/cli/src/main.ts`, `packages/engine/src/journey-brief.ts`, `docs/02-MOTOR.md`, los dos archivos de prueba nuevos y el ticket.
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados ni clientes desactualizados, no hay migración que ordenar ni revertir, y no hay imagen que publicar; el efecto es una bandera nueva del CLI y un brief más largo en las fases de implementación.
- Tamaño previsto: unas 380 líneas (110 de producción, 270 de pruebas), 16 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 600`).
- Rollback (obligatorio): revertir el commit del ticket; `valmen show` vuelve a rechazar `--section` y el brief vuelve a listar solo `precheck` y `gate` sin traspaso. No hay datos persistidos ni registros que deshacer: el brief se genera al pedirlo.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: `valmen show <ID> --section Plan` imprime solo el cuerpo de `## Plan`, sin el encabezado (R-CLI-001)
      <!-- test: npx vitest run tests/show-seccion.test.ts -->
- [x] C2: `valmen show <ID> --section "Criterios de aceptación"` imprime solo el cuerpo de esa sección (R-CLI-001)
      <!-- test: npx vitest run tests/show-seccion.test.ts -->
- [x] C3: `valmen show <ID> --section Inventada` sale con código 2 (R-CLI-001)
      <!-- test: npx vitest run tests/show-seccion.test.ts -->
- [x] C4: El error de una sección inexistente nombra las 15 secciones disponibles (R-CLI-001)
      <!-- test: npx vitest run tests/show-seccion.test.ts -->
- [x] C5: `--section plan` en minúsculas imprime el mismo cuerpo que `--section Plan` (D-001)
      <!-- test: npx vitest run tests/show-seccion.test.ts -->
- [x] C6: `valmen show <ID>` sin `--section` imprime exactamente el resumen de diez líneas de antes (regresión de `show`)
      <!-- test: npx vitest run tests/show-seccion.test.ts -->
- [x] C7: El brief de un ticket en `intake` lista en orden, cada uno con `--id <ID>`, la secuencia `validate → transition --entity ticket --to analyzed → precheck analysis → gate analysis --evaluator cascade` (R-CLI-002)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C8: El brief de un ticket en `analyzed` lista en orden, cada uno con `--id <ID>`, la secuencia `validate → transition --entity ticket --to planned → precheck plan → gate plan --evaluator cascade` (R-CLI-002)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C9: El brief de un ticket en `approved` lista en orden la secuencia `transition --to in_progress → gate qa-mechanical --evaluator command → add-ai-usage --source <origen>:<referencia> --confidence <high|medium|low> → secrets → transition --to awaiting_user_tests` (R-CLI-002)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C10: El brief de un ticket en `approved` trae el cuerpo de su `## Plan` (R-SUB-002)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C11: El brief de un ticket en `approved` trae el cuerpo de sus `## Criterios de aceptación` (R-SUB-002)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C12: El encabezado del brief de un ticket en `approved`, antes de «Dónde trabajas:», dice que es un subagente nuevo de la fase implementación que no hereda la conversación del análisis (R-SUB-002)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C13: El brief de un ticket en `intake` no trae la línea de subagente nuevo ni el bloque «Plan aprobado:» (control de D-003)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C14: Las pruebas existentes del brief siguen en verde sin editarlas (regresión de `journey brief`)
      <!-- test: npx vitest run tests/journey-brief.test.ts tests/journey-brief-worktree.test.ts tests/contexto-orquestador.test.ts tests/code-review-exigida.test.ts -->
- [x] C15: Las comprobaciones de la tabla de comandos, que exigen declarar cada bandera documentada en la ayuda, siguen en verde sin editarlas con `--section` agregada (regresión de la tabla)
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts tests/cli.test.ts -->
- [x] C16: `ver_ticket` del MCP sigue devolviendo el resumen sin sección (regresión del consumidor de `showTicket`)
      <!-- test: npx vitest run tests/mcp-server.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho el plan aprobado, en el orden de sus pasos:

1. Pruebas primero, en rojo: `tests/show-seccion.test.ts` (6 casos: C1, C2, C5 y C6 por tabla, C3 y C4 juntos) y `tests/journey-brief-comandos.test.ts` (5 casos: C7–C9 por tabla, C10–C12 y el control C13). Con el código anterior fallaron 9 de 11 (la bandera `--section` no existía y el brief no traía los comandos ni el traspaso); C6 y C13 pasaban como contraste.
2. `packages/cli/src/command-table.ts`: `show` declara `--section`.
3. `packages/cli/src/commands.ts`: `showTicket(paths, id, { section })` busca el nombre canónico en `SECTIONS` sin distinguir mayúsculas (D-001) y devuelve el cuerpo recortado; una sección inexistente sale con código 2 y nombra las 15.
4. `packages/cli/src/main.ts`: la rama `show` pasa `--section` solo si es texto; la ayuda documenta la bandera. `docs/02-MOTOR.md` suma el ejemplo.
5. `packages/engine/src/journey-brief.ts`: `compuertasPorFase` lista la secuencia completa de cada fase (comandos nuevos con `evaluador: null`); el título del bloque pasa a «Comandos por fase, en orden (con el id y las banderas puestas):».
6. Mismo archivo: `BriefDeSubagente.traspaso` (plan y criterios) en `approved`, `in_progress` y `changes_requested` (D-003), con la línea de subagente nuevo bajo el título y los bloques «Plan aprobado:» y «Criterios de aceptación:». No se tocó `next-step.ts`, `valmen resume`, `ver_ticket` ni el nombre del campo `compuertas`.

Ninguna prueba existente cambió ni se puso en rojo.

## Pruebas

Directorio de ejecución: la raíz del repositorio (el worktree del ticket, o el checkout principal tras integrar). Sin servicios ni datos externos: las pruebas usan el fixture `tests/fixtures/saicloud` y un registro temporal.

- `npx vitest run tests/show-seccion.test.ts` → 6 pruebas en verde (C1–C6). Confirma que `show --section Plan` / `"Criterios de aceptación"` / `plan` imprimen solo el cuerpo, que `Inventada` sale con código 2 nombrando las 15 secciones y que sin bandera el resumen sigue en diez líneas.
- `npx vitest run tests/journey-brief-comandos.test.ts` → 5 pruebas en verde (C7–C13). Confirma la secuencia de comandos de `intake`, `analyzed` y `approved`, el traspaso de plan y criterios en `approved` y que `intake` no lo trae.
- Regresión, sin editar nada existente: `npx vitest run tests/journey-brief.test.ts tests/journey-brief-worktree.test.ts tests/contexto-orquestador.test.ts tests/code-review-exigida.test.ts tests/cli-tabla-comandos.test.ts tests/cli.test.ts tests/mcp-server.test.ts` → en verde (C14–C16).
- Compilación: `npx tsc --build tsconfig.build.json` → sin errores.
- Resultado de la corrida de las nueve suites juntas: 9 archivos, 200 pruebas en verde.

Validación manual (opcional): tras compilar, `node packages/cli/dist/main.js show <ID> --section Plan` imprime el plan sin el encabezado; `node packages/cli/dist/main.js journey brief --id <ID> --project <proyecto>` de un ticket `approved` muestra el encabezado de subagente nuevo, «Plan aprobado:» y «Criterios de aceptación:».

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/cli-tabla-comandos.test.ts tests/cli.test.ts tests/code-review-exigida.test.ts tests/contexto-orquestador.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-worktree.test.ts tests/journey-brief.test.ts tests/mcp-server.test.ts tests/show-seccion.test.ts -> 9 archivos -> Test Files 9 passed (9)  Tests 200 passed (200) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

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
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/cli-tabla-comandos.test.ts tests/cli.test.ts tests/code-review-exigida.test.ts tests/contexto-orquestador.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-worktree.test.ts tests/journey-brief.test.ts tests/mcp-server.test.ts tests/show-seccion.test.ts -> 9 archivos -> Test Files 9 passed (9)  Tests 200 passed (200) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:b3a79ca5a0f43c6e498ae6a9e7b1307a75f0299ece4b814dd9d41900c079d691",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/journey-brief.ts",
      "tests/journey-brief-comandos.test.ts",
      "tests/show-seccion.test.ts"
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
    "technical_summary": "valmen show --section imprime una sección del ticket; el brief trae los comandos exactos de su fase y declara el traspaso único a la implementación.",
    "functional_summary": "Los subagentes leen solo lo que necesitan y no piden --help.",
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
    "notes": "Subagente de la fase implementación (claude-sonnet-5-5, high); la sesión no expone tokens ni coste, sin números.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-sonnet-5-5",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aaee5a43f2e06ae19",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aaee5a43f2e06ae19, leído de su transcripción. claude-opus-5-5: entrada 116, escritura de caché 125262, lectura de caché 6580147, salida 32873. El total incluye la caché leída.",
    "input_tokens": 125378,
    "output_tokens": 32873,
    "total_tokens": 6738398,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aaee5a43f2e06ae19",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a552a098bf3f9f529",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a552a098bf3f9f529, leído de su transcripción. claude-sonnet-5-5: entrada 44, escritura de caché 76813, lectura de caché 1914142, salida 14979. El total incluye la caché leída.",
    "input_tokens": 76857,
    "output_tokens": 14979,
    "total_tokens": 2005978,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a552a098bf3f9f529",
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
    "at": "2026-11-01T22:53:55.342Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-01T23:08:34.550Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-01T23:10:21.176Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo compara show --section el nombre pedido con las secciones y con qué código sale si no existe?\",\"eleccion\":\"Nombre canónico de SECTIONS sin distinguir mayúsculas; si no existe, código 2 (EXIT_SCHEMA) y la lista de las 15 secciones\",\"alternativas\":[\"coincidencia exacta con mayúsculas\",\"coincidencia por prefijo\",\"código 5 (EXIT_REFERENCE)\"],\"criterio\":\"Tolerar mayúsculas no puede elegir la sección equivocada (los 15 nombres difieren en letras); un prefijo sí podría ser ambiguo. EXIT_SCHEMA es el código que show ya usa para un argumento inválido\",\"fuente\":\"DEL-20261101-001; packages/core/src/contract.ts:59; packages/cli/src/main.ts:1389-1394\",\"reversion\":\"Revertir el commit del ticket: show vuelve a no aceptar --section\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-01T23:10:21.591Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Hasta qué comando llega la lista de la fase plan en el brief?\",\"eleccion\":\"validate, transition a planned, precheck plan y gate plan --evaluator cascade; la aprobación no se lista porque la calcula valmen resume según el recibo\",\"alternativas\":[\"incluir approve-by-authorization y transition a approved\",\"incluir también review-agent --record\"],\"criterio\":\"La aprobación depende del resultado de la compuerta y de la autorización vigente (next-step.ts:199-249): listarla como paso fijo empuja a aprobar sin mirar el recibo. Es la opción conservadora\",\"fuente\":\"DEL-20261101-001; packages/engine/src/next-step.ts:199-249\",\"reversion\":\"Agregar el comando a compuertasPorFase en packages/engine/src/journey-brief.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-01T23:10:21.952Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿En qué estados lleva el brief el traspaso (plan, criterios y la línea de subagente nuevo)?\",\"eleccion\":\"approved, in_progress y changes_requested: los tres estados de la fase implementación en compuertasPorFase\",\"alternativas\":[\"solo approved\",\"todos los estados lanzables\"],\"criterio\":\"Los tres estados lanzan un subagente de implementación que no vio el análisis; en intake y analyzed no hay plan aprobado que traspasar\",\"fuente\":\"DEL-20261101-001; packages/engine/src/journey-brief.ts:249; .valmen/features/corrida-eficiente/spec/s1-subagentes/spec.md:18-26\",\"reversion\":\"Restringir la condición del traspaso a approved en renderBriefDeSubagente\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-01T23:11:55.994Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-01T23:15:34.156Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan define el cambio y la prueba que cubren C8, y no hay nada que lo contradiga.\",\"planHash\":\"sha256:53efe9269891f98d0504b44b9716aeba395e45979129cf095a4001b7d3476d45\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101-plan-1\",\"receiptStateHash\":\"sha256:acbe4ffdb84a049b8ac205a6cd3f907552b5e9f4ab5c712a31b5ea39e149fa49\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-01T23:15:41.697Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:53efe9269891f98d0504b44b9716aeba395e45979129cf095a4001b7d3476d45."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-01T23:15:41.697Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-01T23:15:53.534Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-01T23:18:34.931Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-01T23:18:41.166Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-01T23:18:59.111Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":257,\"borradas\":6,\"total\":263,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:14.642Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:00.142Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:00.699Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:48.092Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:31.224Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:31.529Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:31.890Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:32.113Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:32.386Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:32.612Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:32.852Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
