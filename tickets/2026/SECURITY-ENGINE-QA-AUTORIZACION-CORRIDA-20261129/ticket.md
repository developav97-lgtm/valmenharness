---
schema_version: 2
id: SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129
title: delegation grant crea la autorización de QA acotada a la corrida y vence con ella
type: SECURITY
module: ENGINE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129

## Solicitud original

Parte del sprint: La delegación crea, acota y vence sola la autorización de QA por agente de la corrida, con la regla del proyecto reescrita, y el drift deja de bloquear por miembros exportados de un objeto.
- R-QAC-001: `delegation grant` DEBE crear la autorización de QA por agente de la corrida
- R-QAC-002: La autorización de la corrida NO DEBE cubrir lo que es de una persona
- R-QAC-003: La autorización de la corrida DEBE vencer con la delegación
- R-QAC-007: La regla del proyecto DEBE reflejar la nueva autoridad
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `delegation grant` DEBE crear la autorización de QA por agente de la corrida La autorización de la corrida NO DEBE cubrir lo que es de una persona La autorización de la corrida DEBE vencer con la delegación La regla del proyecto DEBE reflejar la nueva autoridad
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
El pedido nombra una «autorización de QA de la corrida» que el código no tiene. Se traduce a campos reales en el Diagnóstico; lo que es de seguridad y no se puede validar en código queda aquí, con la opción conservadora propuesta, para que lo decida la persona al aprobar el plan (el ticket es SECURITY):

1. **Canal MCP.** `delegar_corrida` (`packages/mcp/src/tools.ts:3528`) también llama a `grantDelegation`. Si la creación se pone dentro de `grantDelegation`, una herramienta MCP crearía una autorización de QA, y hoy eso está prohibido (`packages/engine/src/qa-authorization.ts:6-7`, `tests/autorizacion-qa-canales.test.ts:364`). Pregunta: ¿la autorización de la corrida la crea solo `valmen delegation grant` por el CLI, y `delegar_corrida` registra la delegación sin autorización y lo dice? Propuesta conservadora: sí, solo el CLI.
2. **Sesión desatendida.** `exigirCanalHumano` (`qa-authorization.ts:108`) rechaza crear con `VALMEN_UNATTENDED`, pero `grantDelegation` (`packages/engine/src/delegation.ts:99`) no mira esa marca. Pregunta: ¿un `delegation grant` desatendido registra la delegación sin autorización de QA, o falla entero? Propuesta conservadora: registra la delegación y no crea la autorización, avisándolo en la salida.
3. **Fuente.** La autorización necesita un `source`. Pregunta: ¿se usa una fuente propia (`delegacion`) que el motor acepta sin estar en `qa-authorization-sources`, porque no la crea `qa-authorize create`, o se exige declararla en `.valmen/config.yaml`? Propuesta conservadora: fuente `delegacion`, aceptada solo por la función de la corrida y nunca por `crearAutorizacion`, para que `qa-authorize create --source delegacion` siga fallando.
4. **Tope de vigencia.** La spec dice que vence con la delegación (R-QAC-003). Pregunta: ¿lleva además un `validUntil` de respaldo para una delegación que nunca se termina? Propuesta conservadora: sí, 30 días, el valor por defecto de `qa-authorize create` (`packages/cli/src/commands.ts:3466`).

## Descripción funcional

- Alcance: el motor de autorizaciones de QA por agente (`packages/engine/src/qa-authorization.ts`), la delegación (`packages/engine/src/delegation.ts` y `packages/cli/src/delegation.ts`), la elegibilidad (`packages/engine/src/qa-eligibility.ts`), el listado de `qa-authorize list` y la regla de «Acciones que nunca se automatizan» (`packages/adapter/src/templates.ts:111`, que `valmen sync` proyecta en `AGENTS.md:244`). Cubre R-QAC-001, R-QAC-002, R-QAC-003 y R-QAC-007. El cierre sin sombra (R-QAC-004) y la ratificación (R-QAC-005) son de FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129, que depende de este.
- Usuario o rol afectado: el PO que delega una corrida, y el orquestador que corre la QA por agente de esos tickets.
- Comportamiento actual: `valmen delegation grant` solo escribe el renglón `grant` en `.valmen/delegations/DEL-….jsonl`. Para que la QA por agente cubra un ticket de la corrida, el PO tiene que correr a mano `valmen qa-authorize create` con tipos, módulos, cupo y días. Esa autorización no queda atada a la delegación: cubre cualquier ticket de esos tipos y módulos, esté o no en la corrida, y sigue vigente hasta su `validUntil` aunque la delegación termine.
- Comportamiento esperado: `delegation grant --quote "<frase>"` crea además una autorización de QA por agente ligada a esa `DEL-…`, con la frase del PO como cita. Cubre solo los tickets de la delegación que son de un tipo autorizable (FEATURE, BUGFIX, IMPROVEMENT, CHORE), de riesgo normal o menor y sin `sync_impact`, `migration_impact` ni `docker_impact`. Vence en cuanto termina la delegación (`delegation finish`) o cuando se revoca con `qa-authorize revoke`. `qa-authorize list` la muestra con su delegación. La regla del proyecto dice que esa autorización es la excepción y cita su origen. Las autorizaciones permanentes siguen siendo de una persona.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto. Se comprobó en el código:
  - `grantDelegation` (`packages/engine/src/delegation.ts:99-150`) valida la frase (`:103`) y el alcance (`:119-128`) y solo anexa el renglón `grant` (`:144`). No hay ninguna llamada al registro de autorizaciones. Lo mismo vale para sus dos entradas: el CLI (`packages/cli/src/delegation.ts:812`) y el MCP (`packages/mcp/src/tools.ts:3528`).
  - La autorización de QA (`QaAuthorization`, `packages/engine/src/qa-authorization.ts:26-43`) no tiene campos de delegación ni de tickets: su alcance es solo `types` + `modules` + `maxRisk`. `crearAutorizacion` (`:146`) exige módulos concretos y rechaza el comodín (`:181`), y pasa por `exigirCanalHumano` (`:108`), que pide una fuente de `qa-authorization-sources` y una sesión atendida.
  - `autorizacionQueCubre` (`:313-326`) busca por tipo, módulo y riesgo, nunca por id de ticket. Además, sus dos llamadores le pasan `riskLevel: "low"` fijo (`packages/engine/src/qa-eligibility.ts:113-117`, `packages/engine/src/qa-policy-close.ts:110-114`), así que el riesgo y los impactos los decide aparte la regla 3 (`qa-eligibility.ts:146-156`). Por eso no hay forma de acotar una autorización a los tickets de una corrida.
  - El estado de una autorización (`leerAutorizaciones`, `:273-300`) solo mira hash, revocación, `validUntil` y `validFrom`. Nada lo une a `delegationFinish` (`delegation.ts:211`), así que terminar una delegación (`finishDelegation`, `delegation.ts:246`) no invalida nada.
  - El hash (`hashDeAutorizacion`, `:67-82`) cubre una lista fija de campos. Un campo nuevo (`delegation`, `tickets`) que no entre en el hash se podría editar a mano sin que el registro lo detecte. Si en cambio entra cambiando la fórmula, rompe el hash de los renglones v1 existentes (que pasarían a «revocada», `:290-292`).
  - La regla «Crear o ampliar una autorización permanente de QA por agente… (sin herramienta MCP)» está en `packages/adapter/src/templates.ts:111` y se proyecta en `AGENTS.md:244`. `.valmen/rules/` no la contiene (`estandares-proceso.md`, `proyecto.md`, `stack.md`). La spec dice «en `.valmen/rules/`», pero la fuente real es la plantilla.
  - Precedente en la memoria (`buscar_memoria`): SECURITY-MC-AUTORIZACION-QA-20261005 (`tickets/2026/SECURITY-MC-AUTORIZACION-QA-20261005/ticket.md:46`) fijó el canal humano y la prohibición MCP, y SECURITY-ENGINE-CIERRE-AUTORIZADO-20260926 creó el registro permanente. Ningún aprendizaje cubre la autorización por delegación.
- Hipótesis pendientes:
  - H1 (diseño, para el plan): conviene una función propia, `crearAutorizacionDeCorrida`, en vez de relajar `crearAutorizacion`. Escribiría un renglón `version: 2` con `delegation: "DEL-…"` y `tickets: [...]` dentro del hash (una fórmula v2 que deja intacta la de v1). Así las barreras de `crearAutorizacion` siguen iguales para `qa-authorize create` y los renglones v1 conservan su hash. Hay que comprobar con pruebas que un renglón v1 existente sigue «vigente».
  - H2: el alcance de una delegación por feature sale de `delegatedTickets` (`delegation.ts:230`). Al hacer `grant`, los tickets pueden estar sin materializar (el grafo `tickets.yaml` existe antes que los `ticket.md`). Por eso la cobertura por tipo, riesgo e impactos tiene que evaluarse contra el frontmatter del ticket en el momento de la elegibilidad, no solo como foto al crear. Si no, un ticket que después declara `migration_impact` quedaría cubierto. Falta confirmar cómo se resuelve el tipo de un ticket sin materializar (el id lleva el tipo como prefijo, pero eso no se comprobó contra `readDecomposition`).
  - H3: que el estado «vencida por delegación terminada» se calcule leyendo `delegationFinish` dentro de `leerAutorizaciones` no crea un ciclo de imports: `delegation.ts` no importa `qa-authorization.ts`, se comprobó con grep. Falta comprobarlo con el build.
  - H4: el escenario de R-QAC-002 con `migration_impact` pide que el ticket «no es elegible por la autorización de la corrida». Hoy el impacto lo rechaza la regla `riesgo-e-impactos`, no la regla `autorizacion`. Para que la autorización de la corrida no cubra lo que es de una persona, tiene que excluirlo ella también, lo que pide pasar a `autorizacionQueCubre` los impactos y el id del ticket.
  - Las decisiones de canal MCP, sesión desatendida, fuente y tope de vigencia están en «Supuestos y decisiones pendientes».
- Consumidores afectados:
  - `elegibilidadQa` (`packages/engine/src/qa-eligibility.ts:100`) y `cerrarQaPorPolitica` (`packages/engine/src/qa-policy-close.ts:34`, llamada en `:110`): llaman a `autorizacionQueCubre` y tienen que pasar el id y los impactos del ticket.
  - `motivoDeConfirmacion` (`packages/engine/src/qa-policy-verify.ts:20`): busca la autorización por id y hash, y tiene que aceptar renglones v2.
  - `qaAuthorizeCommand list` (`packages/cli/src/commands.ts:3492-3502`): tiene que mostrar la `DEL-…`. `revoke` (`:3475`) sirve sin cambios.
  - Lecturas de la autorización: `ver_autorizaciones_qa` (`packages/mcp/src/tools.ts:2783`) y Mission Control (`packages/server/src/qa-autorizaciones.ts:31`, más la pantalla de autorizaciones). Los campos nuevos son aditivos.
  - La entrada `delegation grant` (`packages/cli/src/delegation.ts:812`), con su mensaje de salida; `delegation finish` (`:718`) no necesita escribir nada si el vencimiento se calcula al leer.
  - `delegar_corrida` (`packages/mcp/src/tools.ts:3528`), según la decisión 1.
  - La plantilla `packages/adapter/src/templates.ts:111` y su prueba `tests/plantillas-compactas.test.ts:212`, que exige la frase «autorización permanente de QA por agente».
  - Pruebas existentes que fijan el comportamiento de hoy y no deben ponerse en rojo: `tests/autorizacion-qa.test.ts`, `tests/autorizacion-qa-canales.test.ts` (sobre todo `:364`, ninguna herramienta MCP crea autorizaciones), `tests/delegation.test.ts`, `tests/delegation-mcp.test.ts`, `tests/qa-por-politica.test.ts` y `tests/qa-sombra.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/delegation.ts` (grant `:99`, finish `:246`, `delegatedTickets` `:230`, `hardGateStop` `:345`); `packages/engine/src/qa-authorization.ts` (tipos `:21-24`, modelo `:26-53`, hash `:67`, canal `:108`, crear `:146`, revocar `:242`, estado `:273`, cobertura `:313`); `packages/engine/src/qa-eligibility.ts` (reglas `:113-247`); `packages/engine/src/qa-policy-close.ts:98-126`; `packages/engine/src/qa-policy-verify.ts:16-40`; `packages/cli/src/delegation.ts:712-748` y `:806-821`; `packages/cli/src/commands.ts:3433-3503`; `packages/mcp/src/tools.ts:3528-3538`; `packages/adapter/src/config.ts:1368` (fuentes); `packages/engine/src/approval-authorization.ts:380-440`, el precedente de una autorización versionada con su frase literal; `packages/adapter/src/templates.ts:103-113`; `AGENTS.md:236-246`. El flujo hoy es `delegation grant` → renglón `grant`; luego, `qa-authorize create` a mano → `authorizations.jsonl`; luego, `qa-eligibility` y el cierre por política → `autorizacionQueCubre` por tipo y módulo.
- Riesgos y compatibilidad:
  - Ampliación de autoridad (el riesgo principal del ticket): crear una autorización sin la frase literal, por un canal que el agente controla (MCP) o con un alcance mayor que la delegación habilitaría cierres sin una persona. Mitigación: la frase es obligatoria (ya lo es en `grantDelegation:103`), los tickets se fijan dentro del hash, los tipos nunca elegibles (`TIPOS_NUNCA_ELEGIBLES`, `qa-eligibility.ts:25`) quedan excluidos y la decisión 1 queda en manos de la persona.
  - Integridad del registro: el registro es append-only. Un campo fuera del hash es editable sin rastro, y cambiar la fórmula de v1 invalida las autorizaciones existentes. Por eso se propone versionar (H1).
  - Compatibilidad: los renglones v1 y `qa-authorize create|revoke|link|redeem` deben comportarse igual. Las lecturas (MCP, Mission Control) reciben campos aditivos.
  - Vencimiento: si se calcula al leer, una delegación terminada invalida la autorización en el acto, sin escribir nada en `authorizations.jsonl`. Si se borrara el archivo de la delegación, la autorización v2 tiene que tratarse como no vigente (cerrada por defecto).
  - La regla de `AGENTS.md` es una plantilla compartida con los proyectos que usan el harness: el cambio llega a todos con `valmen sync`.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica del motor y del CLI sobre archivos locales (`.valmen/qa/authorizations.jsonl`, `.valmen/delegations/`), sin sincronización entre clientes, sin migración de esquema (los renglones v1 se leen igual), sin contenedores y sin despliegue.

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

- [ ] R-QAC-001: `delegation grant` DEBE crear la autorización de QA por agente de la corrida
- [ ] R-QAC-002: La autorización de la corrida NO DEBE cubrir lo que es de una persona
- [ ] R-QAC-003: La autorización de la corrida DEBE vencer con la delegación
- [ ] R-QAC-007: La regla del proyecto DEBE reflejar la nueva autoridad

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
    "date": "2026-11-29",
    "at": "2026-11-29T18:34:37.507Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T19:30:02.281Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
