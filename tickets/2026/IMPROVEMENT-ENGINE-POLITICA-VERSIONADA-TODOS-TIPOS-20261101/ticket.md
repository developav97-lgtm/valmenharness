---
schema_version: 2
id: IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101
title: Política por defecto versionada que cubre todos los tipos salvo SECURITY
type: IMPROVEMENT
module: ENGINE
workflow_status: analyzed
qa_status: pending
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

# IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101

## Solicitud original

Parte del sprint: La política por defecto versionada cubre todo salvo SECURITY, las fechas de día salen con la zona del proyecto y npm run typecheck pasa en verde.
- R-POL-001: La política por defecto DEBE cubrir todo tipo de ticket salvo SECURITY
- R-POL-002: Ampliar la política NO DEBE anular las aprobaciones registradas con su versión anterior
- R-POL-003: Revocar la política DEBE revocar todas sus versiones
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La política por defecto DEBE cubrir todo tipo de ticket salvo SECURITY Ampliar la política NO DEBE anular las aprobaciones registradas con su versión anterior Revocar la política DEBE revocar todas sus versiones
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la política por defecto de aprobación (`POLITICA-POR-DEFECTO`) y la lista de tipos que una autorización de aprobación puede cubrir, en `@valmen/engine`, más los dos lectores que fijan el hash de la política (`approval-eligibility.ts` y `packages/server/src/approval-autorizaciones.ts`). Fuera: umbrales y banda de las compuertas, el registro `.valmen/approval/authorizations.jsonl`, las autorizaciones de QA y SECURITY, que sigue siendo de una persona.
- Usuario o rol afectado: el PO, que hoy tiene que aprobar a mano el análisis y el plan de un ticket DOCS o CLAUDIO aunque la compuerta dé APPROVE; y el agente que corre la jornada, que se detiene en esos tickets.
- Comportamiento actual: la política cubre siete tipos (BUGFIX, IMPROVEMENT, CHORE, FEATURE, SYNC, INTEGRATION, AGENT). Un ticket DOCS o CLAUDIO con la compuerta en APPROVE sale no elegible con el motivo «no lista el tipo DOCS». Visto en DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101: plan en APPROVE y hubo que preguntarle al PO.
- Comportamiento esperado: la política cubre todos los tipos de `TICKET_TYPES` salvo SECURITY (R-POL-001); las aprobaciones ya registradas con el hash de la versión del 2026-10-13 siguen valiendo después de ampliarla (R-POL-002), y revocar `POLITICA-POR-DEFECTO` revoca todas sus versiones (R-POL-003). La versión nueva cita la frase literal del PO del 2026-11-01: «la politica por defecto debería cubrir todos» (`.valmen/features/hallazgos-corrida-eficiente/feature.md:16`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - `TIPOS_APROBABLES` lista siete tipos (`packages/engine/src/approval-authorization.ts:25`) y deja fuera `DOCS` y `CLAUDIO`, que sí existen en `TICKET_TYPES` (`packages/core/src/contract.ts:96`). La política toma esa lista (`packages/engine/src/approval-authorization.ts:381`, `types: [...TIPOS_APROBABLES]`), y la cobertura filtra por tipo (`packages/engine/src/approval-authorization.ts:491`, `a.types.includes(ticket.type.toUpperCase())`): un DOCS no lo cubre ninguna autorización, y `primeraDimensionQueFalla` lo dice (`packages/engine/src/approval-eligibility.ts:306`). Crear una autorización con DOCS desde el CLI también falla (`packages/engine/src/approval-authorization.ts:217`).
  - Ampliar la lista cambia el hash de la política, porque `types` entra en el hash (`packages/engine/src/approval-authorization.ts:103`). Hoy solo existe una versión: `autorizacionesQueRespaldan` agrega `POLITICA_POR_DEFECTO` al registro (`packages/engine/src/approval-authorization.ts:414`), y `autorizacionQueRespalda` busca por id **y** hash (`packages/engine/src/approval-authorization.ts:432`). Una aprobación que cita el hash anterior caería en «no existe en el registro con ese hash» (`packages/engine/src/approval-eligibility.ts:512`), que es lo que valida la transición a `approved` e `in_progress`. Medido: el hash vigente (`sha256:c1bb46dd45f4…`) lo citan 34 tickets de este registro y 130 de SaiOpenCloud (`grep -rl c1bb46dd45f4`).
  - La revocación ya es por id: `conEstado` busca una revocación con `e.id === a.id` (`packages/engine/src/approval-authorization.ts:448`), y `revocarAutorizacionDeAprobacion` acepta `POLITICA-POR-DEFECTO` sin estar en el registro (`packages/engine/src/approval-authorization.ts:339`). Con varias versiones del mismo id, una revocación las alcanza a todas sin cambiar esa función (R-POL-003); falta la prueba que lo fije.
- Hipótesis pendientes:
  - Si las dos versiones entran a la vez en la lista de las que cubren, `autorizacionDeAprobacionQueCubre` devuelve la primera que cubra (`packages/engine/src/approval-authorization.ts:497`): una aprobación nueva de un BUGFIX podría citar la versión anterior. Hay que excluir de la cobertura las versiones reemplazadas. No se ha probado; se fija con una prueba en el plan.
  - Desde cuándo vale la versión nueva. Si su `validFrom` es el 2026-11-01, las pruebas con `AHORA` fijo antes de esa fecha (`tests/politica-por-defecto.test.ts:44`, 2026-10-13) dejarían de encontrar una política vigente, salvo que la versión que aprueba se elija por fecha (la más reciente con `validFrom <= ahora`). Se decide en el plan.
  - `listarAprobacionesAutomaticas` solo conoce la versión vigente (`packages/engine/src/approval-eligibility.ts:560`) y empareja por id y hash, con el id solo como respaldo (`packages/engine/src/approval-eligibility.ts:588`): una aprobación de la versión anterior se listaría como `hash-no-coincide`. Por leer el código, no ejecutado.
  - `CLAUDIO` entra en «todos». El supuesto ya está decidido en la feature (`.valmen/features/hallazgos-corrida-eficiente/feature.md:70`) y en la spec de R-POL-001 (`.valmen/features/hallazgos-corrida-eficiente/spec/h1-politica/spec.md`): la única exclusión por regla es SECURITY (AGENTS.md, «Gates»).
- Consumidores afectados:
  - `packages/engine/src/approval-eligibility.ts:211` y `:230` (elegibilidad y los motivos de lo que no cubre), `:424` (`aprobarPorAutorizacion`), `:510` (`motivoDeAprobacionPorAutorizacionInvalida`, que usan la transición y la validación) y `:560` (lista de aprobaciones automáticas, que consumen `packages/cli/src/commands.ts` y `packages/cli/src/hermes.ts`).
  - `packages/engine/src/reviewer.ts:608` y `:753` (el revisor de un REVIEW).
  - `packages/server/src/approval-autorizaciones.ts:44` (estado de la aprobación por defecto en Mission Control, que fija `POLITICA_POR_DEFECTO.hash`).
  - `packages/engine/src/authorization-options.ts:69` (los tipos que ofrece la pantalla de autorizaciones).
  - Por id, sin hash, no cambian: `packages/engine/src/agent-decisions.ts:113` (ratificación) y `packages/engine/src/next-step.ts:216`.
- Archivos y flujo investigados: `packages/engine/src/approval-authorization.ts` (constantes, hash, registro, política, cobertura, cupo), `packages/engine/src/approval-eligibility.ts` (elegibilidad → `aprobarPorAutorizacion` → validación de la aprobación), `packages/engine/src/reviewer.ts`, `packages/engine/src/authorization-options.ts`, `packages/server/src/approval-autorizaciones.ts`, `packages/core/src/contract.ts:96`, y las pruebas `tests/politica-por-defecto.test.ts`, `tests/autorizacion-aprobacion.test.ts`, `tests/autorizacion-aprobacion-canales.test.ts`, `tests/elegibilidad-aprobacion.test.ts`, `tests/pantalla-autorizaciones.test.ts`, `tests/proyecto-ajustes-servidor.test.ts` y `tests/decisiones-del-agente.test.ts`. Memoria: `buscar_memoria` con «política por defecto TIPOS_APROBABLES DOCS hash» no trae una causa resuelta; AP-014 (`.valmen/memory/aprendizajes.md:115`) es el antecedente de la política, no de su versión.
- Riesgos y compatibilidad:
  - Anular en silencio las aprobaciones en curso: es el riesgo principal (R-POL-002). La versión del 2026-10-13 se conserva con sus campos exactos, y una prueba fija su hash literal `sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a`.
  - Una prueba existente cambia a propósito: `tests/pantalla-autorizaciones.test.ts:130` afirma la lista exacta de siete tipos de `approval.types`. Ampliar `TIPOS_APROBABLES` la pone en rojo; el plan tiene que declararlo y citarla, o dejar `TIPOS_APROBABLES` igual y ampliar solo la política.
  - Autoridad: el ticket amplía la autorización que aprobaría su propio plan. AGENTS.md («Acciones que nunca se automatizan») deja a una persona crear o ampliar una autorización de aprobación, y un gate no amplía su propia autoridad. El plan lo aprueba el PO, no `approve-by-authorization`, y la frase del PO queda para ratificar.
  - Compatibilidad del registro: no cambia el formato de `authorizations.jsonl` ni el de los eventos `plan-approved`/`analysis-approved`; el campo `version: 1` del renglón sigue siendo la versión del esquema, no la de la política.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es código del motor sin datos persistidos nuevos; el registro de autorizaciones y los tickets ya escritos no se reescriben.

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

- [ ] R-POL-001: La política por defecto DEBE cubrir todo tipo de ticket salvo SECURITY
- [ ] R-POL-002: Ampliar la política NO DEBE anular las aprobaciones registradas con su versión anterior
- [ ] R-POL-003: Revocar la política DEBE revocar todas sus versiones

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
    "date": "2026-11-01",
    "at": "2026-11-02T02:34:53.829Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T02:40:45.364Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
