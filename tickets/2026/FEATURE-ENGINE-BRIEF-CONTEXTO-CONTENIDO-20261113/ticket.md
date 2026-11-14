---
schema_version: 2
id: FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113
title: Brief con subagente nuevo, tabla de comandos y presupuesto de contexto
type: FEATURE
module: ENGINE
workflow_status: analyzed
qa_status: pending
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

- Gate de plan y aprobación:
- Pasos ordenados:
  <!-- Cada paso nombra archivo, símbolo o comando, y los criterios que cubre, por ejemplo
       «(C1, C2)». Un paso que no dice dónde ni con qué se toca no se puede ejecutar ni
       revisar, y la compuerta lo lee así. -->
  1.
  2.
- Impactos declarados:
  <!-- Una línea por cada impacto que el ticket declara, con las palabras de su proposición:
       sincronización (datos ya sincronizados y clientes que todavía no se actualizaron),
       migración (orden de aplicación y reversión) o contenedores (imagen y publicación). -->
- Tamaño previsto:
  <!-- «N líneas» de producción y pruebas, más el número de criterios, por ejemplo
       «unas 360 líneas (90 de producción, 270 de pruebas), 19 criterios». Se estima contra
       `delivery-budget` de `.valmen/config.yaml`. -->
- Si excede el tope:
  <!-- Con más líneas que `delivery-budget`: «se parte en <tickets dependientes>» o
       «sigue: <motivo>». Sin exceder, «no excede el tope». Lo decide quien planifica, sin
       esperar a una persona. Se parte solo en tickets que lleven cada uno su código y sus
       pruebas; si no hay un corte así, sigue. -->
- Rollback (obligatorio):

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] R-MOD-002: El brief de implementación DEBE exigir un subagente nuevo con el plan aprobado como único traspaso
- [ ] R-CTX-001: El brief DEBE traer la tabla de comandos exactos de su fase
- [ ] R-CTX-002: El brief DEBE declarar un presupuesto de contexto y qué hacer al alcanzarlo
- [ ] R-CTX-003: El motor DEBERÍA mostrar una sola sección de un ticket

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Pendiente de ejecución.

## QA

```json
[]
```

## Evidencia

```json
[]
```

## Retests

```json
[]
```

## Cierre

```json
[]
```

## Consumo de IA

```json
[]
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
  }
]
```
