---
schema_version: 2
id: FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109
title: Un criterio puede declarar verify e2e-ambiente y los tickets viejos se siguen leyendo
type: FEATURE
module: CORE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109

## Solicitud original

Parte del sprint: El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test.sh, y los esquemas del recibo, del criterio y de la configuración aceptan lo nuevo sin dejar de leer lo ya escrito.
- R-E2N-002: Un ticket DEBE correr su propio E2E solo si lo declara
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Un ticket DEBE correr su propio E2E solo si lo declara
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-E2N-002: lo cubre FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109 (El ticket corre su E2E solo si lo declara y no se repite sobre el mismo commit)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el lector de criterios (`extractCriteriaSpecs`, `@valmen/gate`) reconoce la anotación `<!-- verify: e2e-ambiente -->` como una modalidad propia y la expone en el criterio, para que el ticket FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109 pida el E2E del ticket solo cuando la declara (R-E2N-002, diseño D3 de `.valmen/features/pruebas-por-nivel/design.md:22-25`). Este ticket no cambia el siguiente paso ni la entrega: solo la lectura del criterio y su contrato.
- Usuario o rol afectado: quien planifica un ticket que necesita el ambiente real (un SYNC con el agente real o EC2) y los consumidores del lector de criterios: `qa-mechanical`, el gate de plan, la elegibilidad de QA por agente, las marcas de criterios y la delegación.
- Comportamiento actual: cualquier valor de `verify:` se lee como manual y solo `dev` se distingue; `<!-- verify: e2e-ambiente -->` ya se acepta, pero queda como un `manual` indistinguible y ningún consumidor puede saber que el criterio pide su E2E.
- Comportamiento esperado: un criterio con `verify: e2e-ambiente` se lee con una marca `e2eAmbiente: true`, sigue contando como declarado y como verificación humana (`manual: true`), y `qa-mechanical` no lo corre. Los criterios `test:`, `http:`, `verify: manual` y `verify: dev` de los tickets ya escritos se leen con exactamente la misma forma de antes, sin la clave nueva.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `packages/gate/src/dynamic.ts:162-165` trata toda anotación `verify:` que no es `test` ni `http` como `manual = true` y solo marca `dev` cuando el valor es `dev`; el valor `e2e-ambiente` se descarta. La interfaz `CriterionSpec` (`packages/gate/src/dynamic.ts:71-86`) no tiene un campo que lo represente, y la salida (`packages/gate/src/dynamic.ts:203-212`) agrega claves opcionales solo cuando se declaran, como ya hace `http`. La regex de anotaciones (`packages/gate/src/dynamic.ts:109`) acepta el valor sin cambios, así que basta con conservarlo.
- Hipótesis pendientes: ninguna sobre la lectura. Qué hace el siguiente paso con la marca (pedir el E2E antes del cierre y no repetirlo sobre el mismo commit) es de FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109 y no se planifica aquí.
- Consumidores afectados: todos leen `manual`, que no cambia, así que ninguno cambia de comportamiento: `revisarCriteriosVerificables` en `packages/engine/src/gate.ts:306-321` (declarado vía `criterioDeclarado`, `packages/gate/src/dynamic.ts:89-97`); elegibilidad de QA por agente, `packages/engine/src/qa-eligibility.ts:159-166` (un manual no es automático: el ticket sigue sin ser elegible, lo conservador para un E2E de ambiente real); `seDecideEnCodigo` del gate de plan, `packages/gate/src/criteria.ts:153-155`; voto de manual compuesto, `packages/engine/src/revision-previa.ts:553`; marcas con palabras de quien probó, `packages/engine/src/criteria-marks.ts:236`; criterios del PO en la delegación, `packages/cli/src/delegation.ts:417-421`; manuales sin marcar de la feature, `packages/engine/src/feature-verify.ts:83`; vista de compuertas, `packages/server/src/gates.ts:304`. Dos lectores no usan el lector sino regex propias y quedan igual: `packages/core/src/validate.ts:328` (solo `verify: dev`) y `packages/server/src/turno.ts:254` (solo `verify: manual` en el contrato de entrega de la vista); que la entrega liste el E2E es de FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109.
- Archivos y flujo investigados: `packages/gate/src/dynamic.ts:46-213` (lector y anotaciones), `packages/gate/src/criteria.ts:140-155`, `packages/gate/src/definitions.ts:360-398` (`QA_MECHANICAL_GATE`), `packages/engine/src/gate.ts:297-340`, `packages/engine/src/qa-eligibility.ts:150-175`, `packages/engine/src/next-step.ts:150-155`, `packages/core/src/validate.ts:320-343`, `packages/server/src/turno.ts:240-262`, `docs/03-GATES.md:745-822` (documentación de `verify: manual` y `verify: dev`), `.valmen/features/pruebas-por-nivel/spec/p3-e2e/spec.md:16-29`. Pruebas que fijan la forma del criterio: `tests/criterio-http.test.ts:217-250` (`toEqual` exacto: una clave nueva siempre presente las rompería), `tests/gate-verify-dev.test.ts:43-52`, `tests/gate-lector-criterios.test.ts`, `tests/elegibilidad-qa.test.ts`. En el registro hay 468 `verify: manual`, 10 `verify: dev` y 2 `verify: ...` (de plantilla) y ningún `e2e-ambiente`. `buscar_memoria` con «verify e2e-ambiente anotación criterio extractCriteriaSpecs» no devolvió un antecedente de este síntoma.
- Riesgos y compatibilidad: el riesgo es romper la forma exacta del criterio que comparan las pruebas y los consumidores; se evita con una clave opcional que solo aparece cuando se declara, igual que `http`. Mantener `manual: true` para `e2e-ambiente` conserva el comportamiento que esa anotación ya tiene hoy (no se corre, cuenta como declarada, la marca una persona). Los recibos y tickets ya escritos no se reescriben: la lectura es aditiva.
- Impactos de sync, migración, Docker o despliegue: ninguno; es un cambio del lector de criterios del harness, sin datos sincronizados, sin migraciones, sin imagen ni despliegue.
- Modo de trabajo: harness completo, porque es una funcionalidad de una feature descompuesta en sprints y su contrato lo consume otro ticket.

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

- [ ] R-E2N-002: Un ticket DEBE correr su propio E2E solo si lo declara (solo la parte de «Un criterio puede declarar verify e2e-ambiente y los tickets viejos se siguen leyendo»; el resto lo cubre FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109)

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
    "date": "2026-11-09",
    "at": "2026-11-09T05:06:43.951Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:14:05.929Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
