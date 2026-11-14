---
schema_version: 2
id: FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113
title: Guion único de pruebas del PO por sprint con registro en lote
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

# FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-ESP-002: El motor DEBE entregar un guion único de pruebas del PO por sprint
- R-ESP-003: El resultado de las pruebas del PO DEBERÍA registrarse en lote
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El motor DEBE entregar un guion único de pruebas del PO por sprint El resultado de las pruebas del PO DEBERÍA registrarse en lote
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: dos subcomandos nuevos de `valmen journey` y una herramienta MCP de solo lectura. `journey tests-guide` (y `guion_pruebas_po` por MCP) arma, para los tickets en `awaiting_user_tests` de un sprint de una feature (`--feature <slug> --sprint <id>`) o de una delegación (`--delegacion <DEL-…>`), un solo guion ordenado por módulo, con cada paso (comando o validación manual) una sola vez y los tickets que cubre. `journey tests-result` registra en lote el resultado que el PO dio para varios tickets, con la frase de cada uno leída de un archivo de entrada.
- Usuario o rol afectado: el PO que prueba lo entregado al final de un sprint; el orquestador que hoy le arma a mano un guion por ticket.
- Comportamiento actual: el contrato de pruebas se lee ticket por ticket (`ver_ticket`, «Te toca» en Mission Control o `journey handoff` por jornada, no por sprint), con los pasos repetidos cuando varios tickets tocan el mismo módulo; el resultado del PO se anota de a un ticket (`POST /api/tickets/:id/pruebas-del-responsable` o `valmen close --po-confirmation`).
- Comportamiento esperado: un guion por sprint o delegación, sin pasos repetidos y con el ticket de cada paso; sin tickets entregados dice «nada que probar» y sale con 0. Un comando recibe el resultado de varios tickets a la vez y registra en cada uno lo mismo que el camino por ticket; el que falló queda con un punto abierto con la frase del PO; un ticket sin resultado declarado no se mueve. Ninguno de los dos cambia el estado de un ticket que no tenga resultado declarado.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta. El único armado de contratos en lote es por jornada: `armarParteDeJornada` (`packages/engine/src/journey-handoff.ts:197`) recorre los tickets de una jornada de `readJourneys` y no conoce sprints ni delegaciones; tampoco deduplica pasos entre tickets: `leerContrato` (`packages/engine/src/journey-handoff.ts:122`) devuelve `probar` y `manuales` por ticket. El registro del resultado del PO es por ticket: `anotarResultadoDelResponsable` (`packages/engine/src/append.ts:904`) anota la línea `- Resultado del PO: pasaron|falló — «frase» (actor, …)` que exige `hasRecordedUserTestOutcome` (`packages/core/src/validate.ts:325`), y solo la llama el endpoint del servidor (`packages/server/src/server.ts:1428-1480`), que después mueve con `transition` a `in_qa`, el único destino legal desde `awaiting_user_tests` (`packages/core/src/transitions.ts:62`). No hay comando CLI ni herramienta que lo haga para varios tickets.
- Hipótesis pendientes: ninguna que bloquee. Decisiones de diseño (se registran con `valmen agent-decision`): (1) el ticket que «falló» se registra como hoy el endpoint por ticket —línea `falló` y paso a `in_qa`— y además recibe un punto `open` (`addPoint`, `packages/engine/src/append.ts:162`) cuyo `actual` es la frase literal del PO, que es «el quinto queda con su punto abierto» del escenario; (2) la frase nunca la produce el motor: llega en un archivo JSON (`--from`), con `actor` por bandera, y el lote se niega en sesión desatendida con `assertSesionAtendida` (`packages/engine/src/plan-approval.ts:244`) y no se expone por MCP, igual que las demás acciones de una persona; (3) «pantalla o módulo» se toma del campo `module` del frontmatter, que todos los tickets tienen.
- Consumidores afectados: el despachador de `journey` en `packages/cli/src/main.ts:2173-2210` (gana dos ramas y su mensaje «journey admite: …» cambia de texto); la tabla de banderas `packages/cli/src/command-table.ts:353-368` (dos subcomandos nuevos); el catálogo MCP `TOOLS` (`packages/mcp/src/tools.ts`, una herramienta `SOLO_LEE` más, `tools.ts:286`); la ayuda `USAGE` de `main.ts:285-310`. No cambian `armarParteDeJornada`, `journey handoff`, `anotarResultadoDelResponsable` ni el endpoint del servidor: se reutilizan tal cual.
- Archivos y flujo investigados: `packages/engine/src/journey-handoff.ts:29-195` (forma del contrato y lector reutilizable, filtro de secretos `scanSecrets` en `:156`); `packages/engine/src/sprint-cierre.ts:50-80` (cómo se leen los tickets de un sprint desde `tickets.yaml` con `previewTicketsYaml` y `decompositionTickets`); `packages/engine/src/delegation.ts:176` y `:228` (`resolveDelegation`, `delegatedTickets`); `packages/server/src/turno.ts:224` (el otro lector de contrato, de la pantalla); `packages/cli/src/journey-handoff.ts` (forma de un subcomando `journey` con `proyectoDeLaOla`); `packages/cli/src/ceremony.ts:261` (`cerrarConQaDelPo`, que también escribe un resultado del PO por ticket); `.valmen/features/corrida-liviana/spec/p2-espera/spec.md:24-50` (R-ESP-002 y R-ESP-003 con sus escenarios).
- Riesgos y compatibilidad: (a) que un agente registre como del PO una frase que el PO no dijo: mitigado con la frase como entrada obligatoria por ticket, sin valor por defecto, la negativa en sesión desatendida y sin herramienta MCP de escritura; (b) pruebas existentes que fijan el catálogo y el mensaje de `journey` cambian a propósito (se declaran en el plan con `ruta:línea`); (c) un lote parcial: cada ticket se registra por separado y el informe dice cuáles quedaron y por qué, sin deshacer los ya registrados (append-only), igual que el endpoint deja la línea anotada si el paso a `in_qa` falla; (d) un contrato con un secreto se omite del guion como ya hace el parte de jornada. Compatibilidad hacia atrás: aditivo; clientes MCP reciben una herramienta más en `tools/list`.
- Impactos de sync, migración, Docker o despliegue: ninguno (motor y CLI del harness; sin datos sincronizados, sin migraciones, sin contenedores ni despliegue).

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

- [ ] R-ESP-002: El motor DEBE entregar un guion único de pruebas del PO por sprint
- [ ] R-ESP-003: El resultado de las pruebas del PO DEBERÍA registrarse en lote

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
    "at": "2026-11-14T02:24:12.727Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:27:57.789Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:27.219Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El diagnóstico declara que no es un defecto sino una capacidad que falta. Lo sostiene con funciones y líneas concretas, y cada archivo citado tiene un comportamiento específico y coherente con el resto del artefacto. No pude abrir el repositorio, así que solo comprobé la coherencia interna y la concreción de lo escrito.\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113-analysis-1\",\"receiptStateHash\":\"sha256:cfc2f16c35bf543cf0e885eb687e790d39be20a18bbbd2295b52a0eab6ecfc33\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:39.254Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué pasa con el ticket que el PO declara fallido en el lote?\",\"eleccion\":\"Se anota la línea falló, se abre un punto con la frase del PO como actual y pasa a in_qa como en el camino por ticket\",\"alternativas\":[\"dejarlo en awaiting_user_tests\",\"solo anotar sin punto\"],\"criterio\":\"awaiting_user_tests solo va a in_qa y el endpoint por ticket mueve también el fallido; el escenario pide su punto abierto\",\"fuente\":\"packages/core/src/transitions.ts:62\",\"reversion\":\"No registrar el punto: quitar la llamada a addPoint del lote\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:39.623Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se impide que un agente escriba la frase del PO en el lote?\",\"eleccion\":\"La frase llega por ticket en un archivo JSON de entrada, sin valor por defecto; el lote se niega en sesión desatendida y no tiene herramienta MCP\",\"alternativas\":[\"herramienta MCP con confirmacion_po\",\"frase única para todo el lote\"],\"criterio\":\"Es la misma barrera que las demás acciones de una persona (sesión atendida, sin MCP)\",\"fuente\":\"packages/engine/src/plan-approval.ts:244\",\"reversion\":\"Quitar el subcomando tests-result; el camino por ticket sigue igual\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T03:30:39.984Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué es la pantalla o módulo por la que se ordena el guion?\",\"eleccion\":\"El campo module del frontmatter del ticket\",\"alternativas\":[\"rutas tocadas de los puntos\",\"título del ticket\"],\"criterio\":\"Todo ticket lo tiene y es el que el registro ya usa para agrupar\",\"fuente\":\"tickets/2026/FEATURE-ENGINE-GUION-PRUEBAS-PO-SPRINT-20261113/ticket.md:6\",\"reversion\":\"Cambiar la clave de agrupación en el armado del guion\"}"
  }
]
```
