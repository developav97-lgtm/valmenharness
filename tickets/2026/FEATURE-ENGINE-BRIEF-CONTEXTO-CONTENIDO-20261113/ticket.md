---
schema_version: 2
id: FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113
title: Brief con subagente nuevo, tabla de comandos y presupuesto de contexto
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
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113

## Solicitud original

Parte del sprint: Delegación sin altos por dependencias integradas y con cierre que reporta worktrees y reservas. Brief con contexto contenido (subagente nuevo, comandos exactos, presupuesto y sección única).
- R-MOD-002: El brief de implementación DEBE exigir un subagente nuevo con el plan aprobado como único traspaso
- R-CTX-001: El brief DEBE traer la tabla de comandos exactos de su fase
- R-CTX-002: El brief DEBE declarar un presupuesto de contexto y qué hacer al alcanzarlo
- R-CTX-003: El motor DEBERÍA mostrar una sola sección de un ticket
Depende de: FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El brief de implementación DEBE exigir un subagente nuevo con el plan aprobado como único traspaso El brief DEBE traer la tabla de comandos exactos de su fase El brief DEBE declarar un presupuesto de contexto y qué hacer al alcanzarlo El motor DEBERÍA mostrar una sola sección de un ticket
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: cerrar lo que falta de los cuatro requisitos sobre el brief de fase (`valmen journey brief`) y la lectura por sección. De lo pedido, la mayor parte ya existe (FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101, cerrado): lo nuevo es (1) el presupuesto de contexto del subagente en el brief, con qué hacer al alcanzarlo (R-CTX-002), (2) el parámetro de sección en la herramienta MCP `ver_ticket` (R-CTX-003) y (3) la línea del brief que nombra `valmen show <ID> --section <Sección>` para leer una sola sección sin pedir `--help` (R-CTX-001). R-MOD-002 ya está cubierto en código y skill; solo se fija con una prueba de su escenario completo.
- Usuario o rol afectado: el orquestador de la corrida orquestada y cada subagente de fase que recibe el brief; un agente que lee un ticket por MCP.
- Comportamiento actual: el brief exige subagente nuevo en implementación, trae el plan y los criterios, el modelo y la tabla de comandos por fase, pero no declara presupuesto de contexto ni qué hacer al llegar; `valmen show <ID> --section` existe en el CLI y `ver_ticket` del MCP solo devuelve el resumen entero.
- Comportamiento esperado: el brief de un ticket lanzable declara un tope de contexto (unos 150 k) y que, al alcanzarlo, el subagente escribe en la sección de su fase qué hizo y qué falta, commitea WIP y termina para que lo releve un subagente nuevo; el brief nombra `valmen show <ID> --section`; `ver_ticket` con `seccion` devuelve solo esa sección y, con una inexistente, un error que lista las disponibles.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - R-MOD-002 (ya está): la línea «Eres un subagente nuevo de la fase implementación: no heredas la conversación del análisis ni del plan; este brief es tu único traspaso.» sale en `approved`, `in_progress` y `changes_requested` (`packages/engine/src/journey-brief.ts:32-36`, `:168-172`); el modelo y el alias de la fase se imprimen en `:198-203`; el traspaso del plan aprobado y los criterios se arma en `:124-129` y se imprime bajo «Plan aprobado:» en `:210-218`. La skill lo repite en su cuerpo: `skills/corrida-orquestada/SKILL.md:26` («la implementación va en un subagente nuevo… Nunca retomes con `SendMessage` al subagente del análisis»). Con la dependencia FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113 ya integrada (commit 90bbe978), el modelo de implementación sale del routing por tipo. Falta solo una prueba que afirme el escenario entero (modelo + subagente nuevo + plan) sobre un ticket `approved`; las pruebas de FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101 afirman la línea y el plan (`tests/journey-brief-comandos.test.ts:88-97`), no el modelo de la fase en ese mismo brief.
  - R-CTX-001 (ya está, con un hueco): `compuertasPorFase` lista por fase los comandos con el id y las banderas puestas (`packages/engine/src/journey-brief.ts:294-380`) y el render los imprime en orden bajo «Comandos por fase» (`:246-260`), con el paso compuesto de análisis y plan (`:319`, `:341`). El hueco: el brief no nombra cómo leer una sección del ticket, y el único comando que lo hace (`valmen show <ID> --section`, `packages/cli/src/command-table.ts:108`) solo se cita en la skill (`skills/corrida-orquestada/referencias/subagentes-por-fase.md:18`), que el subagente no recibe.
  - R-CTX-002 (falta): ni `BriefDeSubagente` (`packages/engine/src/journey-brief.ts:59-89`) ni `renderBriefDeSubagente` (`:165-274`) declaran un tope de contexto; `contratoDeEntrega` (`:382-394`) no dice qué hacer al llegar. El relevo del orquestador a unos 300 k con su archivo de estado ya está en la skill (`skills/corrida-orquestada/SKILL.md:57`, `skills/corrida-orquestada/referencias/relevo-y-retomar.md:7-11`), pero no qué hace el orquestador cuando un subagente vuelve por presupuesto.
  - R-CTX-003 (CLI ya está; MCP falta): `showTicket` con `section` devuelve solo el cuerpo y, con una inexistente, sale con `EXIT_SCHEMA` (2) y la lista de secciones (`packages/cli/src/commands.ts:677-703`), comprobado: `valmen show FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113 --section Nada` → exit 2 con las 15 secciones. La herramienta `ver_ticket` declara solo `id` (`packages/mcp/src/tools.ts:523-535`) y su manejador llama a `showTicket(paths, id)` sin sección (`packages/mcp/src/tools.ts:2890-2913`).
- Hipótesis pendientes:
  - El tope de 150 k no está medido: es la mitad del relevo del orquestador (300 k, `skills/corrida-orquestada/SKILL.md:57`). Se registra como decisión del agente y se ajusta cuando p5-medicion dé datos.
  - El spec escribe `valmen ticket show --id <ID> --section`; ese comando no existe (`valmen ticket` → «Comando desconocido», exit 2). Se traduce a `valmen show <ID> --section` (`packages/cli/src/command-table.ts:108`), registrado con `valmen agent-decision`.
- Consumidores afectados:
  - `journeyBriefCommand` (`packages/cli/src/commands.ts:4529-4534`) imprime el brief: el texto crece unas cuatro líneas en los estados lanzables; ningún otro módulo de `packages/` llama a `renderBriefDeSubagente` ni a `armarBriefDeSubagente`.
  - Las pruebas del brief (`tests/journey-brief.test.ts`, `tests/journey-brief-comandos.test.ts`, `tests/journey-brief-wip.test.ts`, `tests/journey-brief-worktree.test.ts`, `tests/brief-pruebas-puntuales.test.ts`, `tests/contexto-orquestador.test.ts:106-111`) afirman con `toContain`/`toEqual` sobre campos y fragmentos; ninguna compara el texto entero, así que agregar un bloque no las cambia.
  - `ver_ticket` lo consumen los agentes por MCP y la lista de herramientas de Hermes (`packages/server/src/hermes.ts:163`, solo el nombre); sin `seccion` su salida no cambia (`tests/mcp-server.test.ts:460-466`, `:571-577`).
  - La skill `corrida-orquestada`: su `SKILL.md` no se toca (6314 B, tope 6335 B); lo nuevo va a `skills/corrida-orquestada/referencias/relevo-y-retomar.md`, cuyas frases exigidas por `tests/skill-corrida-relevo-retomar.test.ts:123-199` se conservan.
- Archivos y flujo investigados: `packages/engine/src/journey-brief.ts` (armado y render del brief), `packages/cli/src/commands.ts:677-703` y `:4529` (`showTicket`, `journeyBriefCommand`), `packages/cli/src/command-table.ts:108`, `packages/mcp/src/tools.ts:523-557` y `:2890-2913` (`ver_ticket`), `skills/corrida-orquestada/SKILL.md`, `skills/corrida-orquestada/referencias/relevo-y-retomar.md`, `skills/corrida-orquestada/referencias/subagentes-por-fase.md:18`, `.valmen/features/corrida-liviana/spec/p4-contexto/spec.md` y `.valmen/features/corrida-liviana/spec/p3-modelo/spec.md:23-32`, y el ticket cerrado FEATURE-CLI-SHOW-SECCION-Y-BRIEF-CON-COMANDOS-20261101 (memoria: `buscar_memoria` lo devolvió como el antecedente directo).
- Riesgos y compatibilidad: el brief crece unas cuatro líneas; es texto, sin cambio de forma de los campos existentes de `BriefDeSubagente` (se agrega un campo). `ver_ticket` agrega un parámetro opcional; con sección, el contenido estructurado sigue siendo `{id, ruta, campos}`, que cumple su `outputSchema` (`packages/mcp/src/tools.ts:541-557`). `SKILL.md` de `corrida-orquestada` queda sin tocar por el tope de 6335 B. La copia de la skill en `.valmen/skills/` y `.claude/skills/` se regenera con `valmen sync`.
- Impactos de sync, migración, Docker o despliegue: ninguno.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código del motor y del MCP, y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente: D-001 el `valmen ticket show --id` del spec es el `valmen show <ID> --section` que ya existe (`packages/cli/src/command-table.ts:108`); D-002 el tope del subagente es una constante de unos 150 k para toda fase, la mitad del relevo del orquestador (`skills/corrida-orquestada/SKILL.md:57`).
- Alcance y exclusiones: solo lo que falta de cada requisito.
  - R-MOD-002: sin cambio de producción; ya lo hacen `packages/engine/src/journey-brief.ts:168-172` (subagente nuevo), `:198-203` (modelo y alias de la fase), `:210-218` (plan aprobado como traspaso) y `skills/corrida-orquestada/SKILL.md:26` (la skill lo repite). Se agrega una prueba del escenario entero (C1).
  - R-CTX-001: la tabla ya está en `packages/engine/src/journey-brief.ts:246-260` con los comandos de `:294-380`, probada en `tests/journey-brief-comandos.test.ts`; falta solo la línea que nombra `valmen show <ID> --section <Sección>` (C3).
  - R-CTX-002: falta el presupuesto entero en el brief (C4–C9) y, en la skill, qué hace el orquestador cuando un subagente vuelve por presupuesto (C10). El relevo del orquestador a unos 300 k ya está en `skills/corrida-orquestada/SKILL.md:57` y `skills/corrida-orquestada/referencias/relevo-y-retomar.md:7`.
  - R-CTX-003: el CLI ya lo hace (`packages/cli/src/commands.ts:692-703`, probado en `tests/show-seccion.test.ts`); falta el parámetro `seccion` de `ver_ticket` (`packages/mcp/src/tools.ts:523-535`, `:2890-2913`) (C13–C16).
  - Fuera del alcance: `skills/corrida-orquestada/SKILL.md` no se toca (6314 B, tope 6335 B que exige `tests/solapa-suite-sprint.test.ts:234-236`); no se cambia la salida de `valmen resume`, ni `next-step.ts`, ni la forma de los campos existentes de `BriefDeSubagente`; no se crea `valmen ticket show` ni una clave de configuración del tope; R-CTX-004 y R-CTX-005 son de otros tickets.
- Pruebas existentes que cambian a propósito: ninguna. Las del brief afirman con `toContain`/`toEqual` sobre fragmentos (`tests/journey-brief-comandos.test.ts:88-102`, `tests/contexto-orquestador.test.ts:106-111`), las de la skill sobre frases que se conservan (`tests/skill-corrida-relevo-retomar.test.ts:123-202`), y las de `ver_ticket` llaman sin `seccion` (`tests/mcp-server.test.ts:460-466`, `:571-577`). Si una se pone en rojo, se detiene y se reporta en el ticket.
- Consumidores cuyo comportamiento cambia: `journeyBriefCommand` (`packages/cli/src/commands.ts:4529-4534`) imprime el brief con el bloque nuevo en los estados lanzables; `ver_ticket` (`packages/mcp/src/tools.ts:2890-2913`) acepta `seccion`, y sin ella devuelve lo mismo. Ningún otro módulo llama a `renderBriefDeSubagente` ni a `armarBriefDeSubagente`.
- Pasos ordenados:
  1. Pruebas primero, en rojo. Nuevo `tests/brief-contexto-contenido.test.ts`: con `crearEntornoOla` (`tests/helpers/ola.js`) y `writeFixtureTicket` (`tests/helpers/fixtures.js`), como `tests/journey-brief-comandos.test.ts:21-30`, arma el brief en `intake`, `analyzed`, `approved` y `planned` para C1, C3–C9; lee `skills/corrida-orquestada/referencias/relevo-y-retomar.md` para C10; con `TOOLS`/`callTool` de `packages/mcp/src/tools.js` y un ticket creado con `crear_ticket`, como `tests/mcp-server.test.ts:460-466`, llama a `ver_ticket` con `seccion` para C13–C16. Correr `npx vitest run tests/brief-contexto-contenido.test.ts` y verlas en rojo; C1 ya pasa y queda como fijación de R-MOD-002. (C1, C3–C10, C13–C16)
  2. `packages/engine/src/journey-brief.ts`: constante exportada `PRESUPUESTO_DE_CONTEXTO_K = 150`; función `seccionDelRelevo(estado)` que da `Diagnóstico` en `intake`, `Plan` en `analyzed` e `Implementación` en `approved`, `in_progress` y `changes_requested`; campo nuevo `presupuesto: { readonly k: number; readonly seccion: string } | null` en `BriefDeSubagente`, lleno en `armarBriefDeSubagente` solo si el ticket es lanzable. (C4–C7, C9)
  3. Mismo archivo, `renderBriefDeSubagente`: si `presupuesto` no es `null`, bloque «Presupuesto de contexto:» tras «Skills a cargar» con tres líneas: «Tope: unos 150 k de contexto en esta fase.»; «Al alcanzarlo: deja en `## <sección>` lo hecho junto con lo que falta, haz el commit WIP en la rama del worktree, termina con el informe diciendo «relevo por presupuesto»; el orquestador sigue con un subagente nuevo.»; «Para leer una sección sin abrir el ticket entero: `valmen show <ID> --section <Sección>`.» con el id puesto. (C3–C9)
  4. `skills/corrida-orquestada/referencias/relevo-y-retomar.md`: párrafo nuevo bajo «## El relevo» que dice que un subagente que vuelve con «relevo por presupuesto» se releva con un subagente nuevo armado con `valmen journey brief --id <ID>`, sin `SendMessage` al anterior; sin tocar las frases que exigen `tests/skill-corrida-relevo-retomar.test.ts:125-179`. Después `valmen sync` copia la referencia a `.valmen/skills/` (lo exige `tests/skill-corrida-relevo-retomar.test.ts:199-202`). `SKILL.md` no se toca. (C10, C11, C12)
  5. `packages/mcp/src/tools.ts`: `ver_ticket` declara `seccion: { type: "string" }` opcional con su descripción (`:533-534`); el manejador (`:2890-2913`) pasa `{ section }` a `showTicket` cuando viene, y devuelve el cuerpo con el mismo `{ id, ruta, campos }` estructurado; una sección inexistente vuelve como `isError` con el mensaje de `showTicket`, que lista las 15. (C13–C17)
  6. Regresión y compilación, sin editar nada existente: `npx vitest run tests/brief-contexto-contenido.test.ts tests/journey-brief.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-wip.test.ts tests/journey-brief-worktree.test.ts tests/brief-pruebas-puntuales.test.ts tests/contexto-orquestador.test.ts tests/show-seccion.test.ts tests/mcp-server.test.ts tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts tests/solapa-suite-sprint.test.ts`, y `npx tsc --build tsconfig.build.json`. (C2, C11, C12, C17–C20)
  7. Entrega: contrato en `## Pruebas`, criterios marcados, `valmen secrets` y commit WIP en la rama con `git add` explícito de `packages/engine/src/journey-brief.ts`, `packages/mcp/src/tools.ts`, `skills/corrida-orquestada/referencias/relevo-y-retomar.md`, su copia en `.valmen/skills/`, la prueba nueva y el ticket.
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados ni clientes desactualizados, no hay migración que ordenar ni revertir, y no hay imagen que publicar.
- Tamaño previsto: unas 260 líneas (60 de producción, 200 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit del ticket; el brief vuelve a salir sin el bloque de presupuesto y `ver_ticket` ignora `seccion`. No hay datos persistidos que deshacer: el brief se genera al pedirlo.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: El brief de un ticket `approved` muestra en orden la línea de subagente nuevo, «Modelo de tu fase (implementation)», «Plan aprobado:» (R-MOD-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C2: El brief de un ticket `analyzed` sigue listando en orden los comandos de la fase plan con el id puesto (R-CTX-001)
      <!-- test: npx vitest run tests/journey-brief-comandos.test.ts -->
- [x] C3: El brief de un ticket lanzable nombra `valmen show <ID> --section <Sección>` con el id puesto (R-CTX-001)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C4: El brief de un ticket lanzable declara un tope de unos 150 k de contexto (R-CTX-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C5: El brief de un ticket `intake` manda dejar el relevo en `## Diagnóstico` (R-CTX-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C6: El brief de un ticket `analyzed` manda dejar el relevo en `## Plan` (R-CTX-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C7: El brief de un ticket `approved` manda dejar el relevo en `## Implementación` (R-CTX-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C8: El brief de un ticket lanzable manda terminar con el informe «relevo por presupuesto» tras el commit WIP (R-CTX-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C9: El brief de un ticket `planned` no trae el bloque «Presupuesto de contexto:» (control de R-CTX-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C10: `referencias/relevo-y-retomar.md` de `corrida-orquestada` releva al subagente que vuelve por presupuesto con un subagente nuevo de `valmen journey brief --id <ID>` (R-CTX-002)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C11: `skills/corrida-orquestada/SKILL.md` sigue sin pasar de 6335 bytes (regresión del tope)
      <!-- test: npx vitest run tests/solapa-suite-sprint.test.ts -->
- [x] C12: Las pruebas de la referencia de relevo siguen en verde sin editarlas (regresión de la skill)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -->
- [x] C13: `ver_ticket` con `seccion: "Plan"` devuelve solo el cuerpo de `## Plan` (R-CTX-003)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C14: `ver_ticket` con una sección inexistente vuelve con `isError: true` (R-CTX-003)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C15: El error de `ver_ticket` por sección inexistente nombra las 15 secciones disponibles (R-CTX-003)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C16: `ver_ticket` con `seccion` devuelve el mismo contenido estructurado que sin ella (R-CTX-003)
      <!-- test: npx vitest run tests/brief-contexto-contenido.test.ts -->
- [x] C17: `ver_ticket` sin `seccion` sigue devolviendo el resumen del ticket (regresión del MCP)
      <!-- test: npx vitest run tests/mcp-server.test.ts -->
- [x] C18: `valmen show <ID> --section` sigue imprimiendo solo la sección pedida (regresión del CLI)
      <!-- test: npx vitest run tests/show-seccion.test.ts -->
- [x] C19: Las pruebas existentes del brief siguen en verde sin editarlas (regresión de `journey brief`)
      <!-- test: npx vitest run tests/journey-brief.test.ts tests/journey-brief-wip.test.ts tests/journey-brief-worktree.test.ts tests/brief-pruebas-puntuales.test.ts tests/contexto-orquestador.test.ts -->
- [x] C20: El monorepo compila sin errores de tipos (regresión de compilación)
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/journey-brief.ts`: `PRESUPUESTO_DE_CONTEXTO_K = 150`, `seccionDelRelevo(estado)`, campo `presupuesto` en `BriefDeSubagente` (solo lanzables) y bloque «Presupuesto de contexto:» en el render, con la línea de `valmen show <ID> --section <Sección>`.
- `packages/mcp/src/tools.ts`: `ver_ticket` acepta `seccion` y la pasa a `showTicket`; sin ella, igual que antes.
- `skills/corrida-orquestada/referencias/relevo-y-retomar.md`: párrafo del relevo por presupuesto; `SKILL.md` intacto (6314 B).
- Desvío del plan: `valmen sync` no copia las skills a `.valmen/skills/` (solo proyecta a `.claude/`, `.opencode/`); la copia se hizo con `cp` y la verifica `tests/skill-corrida-relevo-retomar.test.ts` C19.
- Prueba nueva: `tests/brief-contexto-contenido.test.ts` (9 en rojo antes, 13 en verde después).

## Pruebas

Directorio: raíz del repositorio (worktree). Sin requisitos de ambiente.

- `npx vitest run tests/brief-contexto-contenido.test.ts` → 13 pruebas en verde.
- `npx vitest run tests/journey-brief-comandos.test.ts` → en verde.
- `npx vitest run tests/solapa-suite-sprint.test.ts` → en verde (SKILL.md 6314 B).
- `npx vitest run tests/skill-corrida-relevo-retomar.test.ts` → en verde.
- `npx vitest run tests/mcp-server.test.ts` → en verde.
- `npx vitest run tests/show-seccion.test.ts` → en verde.
- `npx vitest run tests/journey-brief.test.ts tests/journey-brief-wip.test.ts tests/journey-brief-worktree.test.ts tests/brief-pruebas-puntuales.test.ts tests/contexto-orquestador.test.ts` → en verde.
- `npx tsc --build tsconfig.build.json` → sin errores.
- Validación manual: `valmen journey brief --id <ID>` en un ticket `approved` muestra el bloque de presupuesto.

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/brief-contexto-contenido.test.ts 13/13 y 595 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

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
    "description": "Suite del sprint S2 de corrida-liviana en verde: `npx vitest run` — 6232 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; decisión del PO del 2026-11-09 «Verde + BUGFIX aparte»). Ningún rojo causado por el sprint.",
    "reference": "commit:4291e524fe9d03340d16aa2e44d8d6f08349b3c0",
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
    "description": "tests/brief-contexto-contenido.test.ts 13/13 y 595 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10",
    "reference": "worktree:sha256:3b1fac67142ca8565fcee690e4e9bbccf5d304f13c4a4c363cce06830f8511a8",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/journey-brief.ts",
      "packages/mcp/src/tools.ts"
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
    "technical_summary": "Bloque de presupuesto de contexto en el brief (150 k) con el relevo, y parámetro seccion en ver_ticket.",
    "functional_summary": "Cada subagente sabe su tope de contexto y puede leer una sola sección del ticket.",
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
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a002e419a258067de",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a002e419a258067de, leído de su transcripción. claude-opus-5-5: entrada 100, escritura de caché 158268, lectura de caché 5762526, salida 28216. El total incluye la caché leída.",
    "input_tokens": 158368,
    "output_tokens": 28216,
    "total_tokens": 5949110,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a002e419a258067de",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aec8350a1eefadb47",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aec8350a1eefadb47, leído de su transcripción. claude-sonnet-5-5: entrada 32, escritura de caché 114040, lectura de caché 1525625, salida 10152. El total incluye la caché leída.",
    "input_tokens": 114072,
    "output_tokens": 10152,
    "total_tokens": 1649849,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-aec8350a1eefadb47",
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
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:13.084Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T04:05:59.251Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué comando es el «valmen ticket show --id <ID> --section» del spec p4-contexto?\",\"eleccion\":\"valmen show <ID> --section <Sección>, que ya existe\",\"alternativas\":[\"crear un subcomando valmen ticket show nuevo\"],\"criterio\":\"el código manda: valmen ticket no existe y show --section ya cumple R-CTX-003 en el CLI; un alias duplicaría la ruta\",\"fuente\":\"packages/cli/src/command-table.ts:108\",\"reversion\":\"agregar el alias en un ticket aparte si una persona lo pide\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T04:05:59.743Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué tope de contexto declara el brief del subagente?\",\"eleccion\":\"unos 150 k para toda fase, constante en journey-brief.ts\",\"alternativas\":[\"una clave nueva en config.yaml; un tope distinto por fase\"],\"criterio\":\"conservador y reversible: la mitad del relevo del orquestador (300 k) y sin medición todavía para afinar por fase\",\"fuente\":\"skills/corrida-orquestada/SKILL.md:57\",\"reversion\":\"cambiar la constante; una clave de configuración se agrega cuando p5-medicion dé datos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T04:06:09.943Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T04:09:01.356Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T04:13:40.043Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:c61173fb97310fc1deb4e5fbdd249fb3ca7ac866af03cbe2a9072267b557f70e\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113-plan-1\",\"receiptStateHash\":\"sha256:95ec962f2da88620b8ea2f2ab19bd200cd124da8ef13488364d514a0643f702b\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T04:13:40.483Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:c61173fb97310fc1deb4e5fbdd249fb3ca7ac866af03cbe2a9072267b557f70e."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T04:13:40.483Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T04:13:59.903Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T04:15:34.464Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T04:15:51.429Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":191,\"borradas\":2,\"total\":193,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/journey-brief.ts\",\"packages/mcp/src/tools.ts\",\"skills/corrida-orquestada/referencias/relevo-y-retomar.md\",\"tests/brief-contexto-contenido.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T04:19:10.527Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:56.712Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:23.304Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:23.790Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:24.001Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:24.197Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:24.411Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:24.675Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:24.860Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:25.046Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:25.234Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:25.418Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
