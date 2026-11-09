---
schema_version: 2
id: FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109
title: Un criterio puede declarar verify e2e-ambiente y los tickets viejos se siguen leyendo
type: FEATURE
module: CORE
workflow_status: closed
qa_status: approved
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

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente registradas: D-001 `verify: e2e-ambiente` conserva `manual: true` y gana la marca opcional `e2eAmbiente: true` (fuente `packages/gate/src/dynamic.ts:162-165`, `packages/engine/src/qa-eligibility.ts:159-166`); D-002 la marca solo aparece cuando se declara, como `http` (fuente `packages/gate/src/dynamic.ts:203-212`, `tests/criterio-http.test.ts:229-248`).
- Alcance y exclusiones: `packages/gate/src/dynamic.ts` (`CriterionSpec`, `Candidato`, `anotar` y la salida de `extractCriteriaSpecs`), un archivo de prueba nuevo `tests/criterio-verify-e2e-ambiente.test.ts` y un párrafo en `docs/03-GATES.md`. No se toca el siguiente paso, la entrega, `packages/core/src/validate.ts:328` ni `packages/server/src/turno.ts:254`: pedir el E2E del ticket y listarlo en la entrega es de FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109. No se agrega un predicado nuevo: ese ticket filtra con `criterio.e2eAmbiente === true`.
- Pasos ordenados:
  1. Pruebas primero: `tests/criterio-verify-e2e-ambiente.test.ts` con `extractCriteriaSpecs` y `criterioDeclarado` de `packages/gate/src/index.js` (C1, C2, C4, C5) y un laboratorio de `qa-mechanical` como el de `tests/gate-mecanico.test.ts:40-60` (`writeFixtureTicket`, `test-commands` con `node`, `runGate`) con un criterio `<!-- test: node -e "process.exit(0)" -->` y uno `<!-- verify: e2e-ambiente -->` (C3). C5 recorre `tickets/2026/*/ticket.md` con id de fecha anterior a 20261109, lee su sección de criterios con `parseTicket` y comprueba que ningún criterio tenga claves fuera de `text`, `command`, `manual`, `dev` y `http`. Se corren y C1 se ve en rojo; C2–C5 son de regresión y pasan antes y después, porque fijan que la modalidad nueva no cambia lo que ya se leía. (C1–C5)
  2. `packages/gate/src/dynamic.ts`: `CriterionSpec` (`:71-86`) gana `readonly e2eAmbiente?: true` con su JSDoc (pide el E2E del ticket en el ambiente real; sigue siendo `manual`); el ejemplo del JSDoc (`:56-63`) suma la línea `verify: e2e-ambiente`; `Candidato` (`:119-125`) gana `e2eAmbiente: boolean`, inicializado en `false` en `:182-188`; en `anotar` (`:162-165`) la rama `verify` agrega `candidato.e2eAmbiente = valor === "e2e-ambiente"` sobre el valor en minúsculas, sin tocar `manual` ni `dev`; la salida (`:203-212`) agrega `...(e2eAmbiente ? { e2eAmbiente: true } : {})`, de modo que un criterio sin la anotación conserva su forma exacta. `criterioDeclarado` (`:89-97`) no cambia: `manual` ya lo cubre. (C1–C5)
  3. `docs/03-GATES.md` (`:809-822`, después del párrafo de `verify: dev`): un párrafo que dice que `verify: e2e-ambiente` declara que el criterio necesita el ambiente real (el agente o EC2), que el gate mecánico lo trata como una verificación humana sin correr nada y que el siguiente paso lo usa para pedir el E2E del ticket desde FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109. (C8)
  4. Verde y regresión: `npx vitest run tests/criterio-verify-e2e-ambiente.test.ts tests/criterio-http.test.ts tests/gate-verify-dev.test.ts tests/gate-lector-criterios.test.ts tests/elegibilidad-qa.test.ts tests/gate-mecanico.test.ts` y `npx tsc --build tsconfig.build.json`. Una prueba existente en rojo no se edita: se detiene y se reporta en el ticket. (C6, C7)
- Consumidores y pruebas existentes, cada uno con su paso o su regresión:
  - `packages/engine/src/gate.ts:306-321` (`revisarCriteriosVerificables` vía `criterioDeclarado`): no cambia; regresión C2 y C3.
  - `packages/gate/src/definitions.ts:360-398` (`QA_MECHANICAL_GATE`): no cambia; regresión C3.
  - `packages/engine/src/qa-eligibility.ts:159-166`, `packages/gate/src/criteria.ts:153-155`, `packages/engine/src/revision-previa.ts:553`, `packages/engine/src/criteria-marks.ts:236`, `packages/cli/src/delegation.ts:417-421`, `packages/engine/src/feature-verify.ts:83`, `packages/server/src/gates.ts:304`: leen `manual`, que no cambia; regresión con `tests/elegibilidad-qa.test.ts` en el paso 4.
  - `tests/criterio-http.test.ts:217-250` y `tests/gate-verify-dev.test.ts:43-52` (forma exacta del criterio): regresión C6.
  - `tests/gate-lector-criterios.test.ts` (lector de comentarios y anotaciones): regresión C6.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores.
- Tamaño previsto: unas 150 líneas (15 de producción, 120 de pruebas, 15 de documentación), 8 criterios.
- Si excede el tope: no excede el tope de 900 líneas de `delivery-budget`; 8 criterios con 8 afirmaciones.
- Rollback (obligatorio): revertir el commit de la rama `valmen/ticket-criterio-verify-e2e-ambiente` (o no integrarla). No hay datos ni migraciones y la clave es opcional: al revertir, un criterio `verify: e2e-ambiente` vuelve a leerse como un manual sin marca, que es lo de hoy, y FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109 deja de tener de dónde leerla.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: Un criterio anotado con `verify: e2e-ambiente` se lee como `{ command: null, manual: true, dev: false, e2eAmbiente: true }` (R-E2N-002)
      <!-- test: npx vitest run tests/criterio-verify-e2e-ambiente.test.ts -t "C1:" -->
- [x] C2: `criterioDeclarado` devuelve `true` para un criterio `verify: e2e-ambiente` (R-E2N-002)
      <!-- test: npx vitest run tests/criterio-verify-e2e-ambiente.test.ts -t "C2:" -->
- [x] C3: `qa-mechanical` sobre un ticket con un criterio `test:` más uno `verify: e2e-ambiente` corre solo el comando del criterio `test:` (R-E2N-002)
      <!-- test: npx vitest run tests/criterio-verify-e2e-ambiente.test.ts -t "C3:" -->
- [x] C4: Ningún criterio `test:`, `http:`, `verify: manual` ni `verify: dev` lleva la clave `e2eAmbiente` al leerse (D-002)
      <!-- test: npx vitest run tests/criterio-verify-e2e-ambiente.test.ts -t "C4:" -->
- [x] C5: Los criterios de los tickets registrados antes del 2026-11-09 se leen solo con las claves `text`, `command`, `manual`, `dev` más `http` (D-002)
      <!-- test: npx vitest run tests/criterio-verify-e2e-ambiente.test.ts -t "C5:" -->
- [x] C6: Las pruebas existentes del lector de criterios pasan sin editarse
      <!-- test: npx vitest run tests/criterio-http.test.ts tests/gate-verify-dev.test.ts tests/gate-lector-criterios.test.ts tests/elegibilidad-qa.test.ts tests/gate-mecanico.test.ts -->
- [x] C7: El monorepo compila
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C8: `docs/03-GATES.md` describe la anotación `verify: e2e-ambiente` a continuación de `verify: dev`
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, en modo harness completo. `packages/gate/src/dynamic.ts`: `CriterionSpec.e2eAmbiente?: true`, `Candidato.e2eAmbiente` y la salida solo lo agrega cuando se declara. `tests/criterio-verify-e2e-ambiente.test.ts` (C1 visto en rojo antes; C2-C5 de regresión). `docs/03-GATES.md`: párrafo tras `verify: dev`. Ninguna prueba existente se editó.

## Pruebas

Directorio: raíz del repositorio (o del worktree). Ambiente: Node 24, sin servicios.
- `npx vitest run tests/criterio-verify-e2e-ambiente.test.ts tests/criterio-http.test.ts tests/gate-verify-dev.test.ts tests/gate-lector-criterios.test.ts tests/elegibilidad-qa.test.ts tests/gate-mecanico.test.ts` — esperado: 6 archivos, 87 pruebas en verde (resultado del agente: verde).
- `npx tsc --build tsconfig.build.json` — esperado: sin errores (resultado del agente: limpio).
- Manual (C8): leer el párrafo de `verify: e2e-ambiente` en `docs/03-GATES.md`, después de `verify: dev`.

- Resultado del PO: Ratificar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-09",
    "build_reference": "commit:1611c2c186bae076daf2d8d457ded67909599a8f",
    "environment": "checkout principal de ValmenHarness (main) y copia del repositorio para el E2E",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-09",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-09",
    "kind": "x-e2e-sprint",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S1-20261109.md: E2E del sprint S1 en una copia de main con el CLI compilado (un comando repetido corre una vez, ng-test agrupa globs en {g1,g2}, el recibo guarda reuseKey y testedTree, verify e2e-ambiente se lee sin comando, doctor muestra la suite completa por defecto y declarada)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-09",
    "kind": "x-e2e",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-09",
    "kind": "automated-test",
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia",
    "reference": "worktree:sha256:aa523869c22cb4ff1064012f1902718032141174977e68a27bb9042983c69262",
    "point_id": null,
    "affected_files": [
      "docs/03-GATES.md",
      "packages/gate/src/dynamic.ts",
      "tests/criterio-verify-e2e-ambiente.test.ts"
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
    "date": "2026-11-09",
    "technical_summary": "packages/gate/src/dynamic.ts añade la marca opcional e2eAmbiente: true a un criterio verify: e2e-ambiente, que sigue contando como manual; docs/03-GATES.md lo describe",
    "functional_summary": "Un criterio puede declarar que necesita el ambiente real y los tickets viejos se leen igual",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: la marca solo aparece cuando se declara"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-sonnet-implementacion",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a835df8990a1f4d2f",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a835df8990a1f4d2f, leído de su transcripción. claude-opus-5-5: entrada 88, escritura de caché 107215, lectura de caché 4488204, salida 25107. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 107303,
    "output_tokens": 25107,
    "total_tokens": 4620614,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a835df8990a1f4d2f",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a3e5d8f3d76f8eeb0",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a3e5d8f3d76f8eeb0, leído de su transcripción. claude-sonnet-5-5: entrada 26, escritura de caché 55047, lectura de caché 944507, salida 7013. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 55073,
    "output_tokens": 7013,
    "total_tokens": 1006593,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a3e5d8f3d76f8eeb0",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:16:16.730Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Un criterio verify: e2e-ambiente deja de ser manual o sigue contando como verificación humana?\",\"eleccion\":\"Sigue con manual: true y gana la marca opcional e2eAmbiente: true\",\"alternativas\":[\"Una modalidad nueva con manual: false, que obliga a revisar a mano los ocho consumidores de manual (qa-mechanical, elegibilidad de QA, marcas, delegación, gate de plan)\"],\"criterio\":\"Conservadora y reversible: es el comportamiento que esa anotación ya tiene hoy, ningún consumidor cambia, y el ticket con E2E de ambiente real no se vuelve elegible para QA por agente\",\"fuente\":\"packages/gate/src/dynamic.ts:162-165; packages/engine/src/qa-eligibility.ts:159-166; .valmen/features/pruebas-por-nivel/design.md:22-25\",\"reversion\":\"Revertir el commit del lector: la anotación vuelve a leerse como un manual sin marca\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:16:17.242Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿La marca e2eAmbiente va siempre en el criterio o solo cuando se declara?\",\"eleccion\":\"Solo cuando se declara, como http\",\"alternativas\":[\"Un booleano siempre presente como dev, que cambia la forma exacta de todos los criterios ya leídos\"],\"criterio\":\"Los tickets viejos se leen con exactamente la misma forma; las pruebas que comparan con toEqual no cambian\",\"fuente\":\"packages/gate/src/dynamic.ts:203-212; tests/criterio-http.test.ts:229-248\",\"reversion\":\"Revertir el commit del lector\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T05:17:11.632Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T05:19:13.011Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:d5b6fd13c940966bed09db9b06901b693d67e728ec483df7c903aab154bb896e\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-FEATURE-CORE-CRITERIO-VERIFY-E2E-AMBIENTE-20261109-plan-1\",\"receiptStateHash\":\"sha256:fe81c98f3ef8ebc14eed452c775938bb7295b53f983c737a0a37eaa5c70896cf\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T05:19:13.449Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:d5b6fd13c940966bed09db9b06901b693d67e728ec483df7c903aab154bb896e."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T05:19:13.449Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T05:19:44.627Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T05:20:56.428Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T05:21:15.062Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T05:21:25.163Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":114,\"borradas\":1,\"total\":115,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"docs/03-GATES.md\",\"packages/gate/src/dynamic.ts\",\"tests/criterio-verify-e2e-ambiente.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T05:59:39.190Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T06:02:32.960Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:37.330Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:58.806Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:59.848Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:24.270Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:03.191Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:03.615Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:03.910Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:04.127Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:04.338Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:04.546Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:04.754Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
