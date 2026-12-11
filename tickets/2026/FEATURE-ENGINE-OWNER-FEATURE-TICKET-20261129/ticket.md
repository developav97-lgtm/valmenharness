---
schema_version: 2
id: FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129
title: Campo owner en features y tickets tomado del mapa modules o de whoami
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
created: 2026-11-29
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129

## Solicitud original

Parte del sprint: Dueño e ids sin choques. Features y tickets aceptan owner, tomado del mapa modules o de whoami, y las lecciones y jornadas nuevas llevan la persona en el id. Los ids ya escritos se siguen leyendo igual.
- R-OWN-002: Features y tickets DEBEN aceptar un campo `owner`, y al crearlos DEBERÍA tomarse del mapa de módulos o de `whoami`
Depende de: FEATURE-CLI-WHOAMI-ATRIBUCION-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Features y tickets DEBEN aceptar un campo `owner`, y al crearlos DEBERÍA tomarse del mapa de módulos o de `whoami`
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el frontmatter de tickets (`ticket.md`) y de features (`feature.md`) acepta un campo opcional `owner` (slug de persona); al crear un ticket o una feature, el motor lo calcula del mapa `modules:` de `.valmen/config.yaml` (dueño del módulo) y, si el módulo no tiene dueño, de `valmen whoami`. Los ids de lecciones y jornadas con persona son otro ticket del sprint y no entran aquí.
- Usuario o rol afectado: cada desarrollador de un monorepo compartido (varias personas) y el PO que quiere saber quién responde de un ticket o feature.
- Comportamiento actual: el parser exige exactamente 18 claves del ticket en orden (`packages/core/src/parser.ts:99-104`) y 6 claves de feature (`packages/core/src/feature.ts:75-82,114-124`); un `owner` colado hace fallar la lectura. `config.yaml` no tiene `modules:` (solo `people:`, `packages/adapter/src/config.ts:109`).
- Comportamiento esperado: un ticket o feature con `owner: <slug>` se lee y valida; sin `owner` se lee como hoy (dueño vacío). Al crear, `owner` = dueño de `modules[<módulo>]` si existe, si no `whoami`, si tampoco hay identidad no se escribe la línea. R-OWN-002 (`.valmen/features/multi-desarrollador/spec/m1-identidad/spec.md:18-31`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el campo no existe en el contrato. (1) `FRONTMATTER_FIELDS` fija 18 claves (`packages/core/src/contract.ts:16-35`) y `parseFrontmatter` compara la tupla completa, longitud y orden (`packages/core/src/parser.ts:99-104`): un ticket con `owner` se rechaza. (2) `FEATURE_FRONTMATTER_FIELDS` son 6 y `parseFeatureFrontmatter` rechaza cualquier clave ajena y exige todas (`packages/core/src/feature.ts:75-82,114-130`). (3) Los creadores escriben una lista fija de campos: `createTicket` (`packages/engine/src/create.ts:151-171`, usa `replaceFrontmatterField`, que solo reemplaza claves existentes, `packages/core/src/edit.ts:30-57`) y `createFeature` (`packages/engine/src/features.ts:209-243`). (4) El mapa de dueños no existe: `readPeople` es lo único parecido (`packages/adapter/src/config.ts:109-120`) y la identidad la resuelve `resolverIdentidad` en el CLI (`packages/cli/src/identidad.ts:66-80`), paquete del que el motor no puede depender.
- Hipótesis pendientes: (a) lugar de `owner`: se propone después de `released_in` como 19.ª clave opcional, para que el orden del esquema 1/2 de los 18 no cambie; la alternativa (insertarlo en medio) rompería los tickets existentes. (b) Una clave `modules:` con valor persona: `modules: {ventas: luis}`; la coincidencia con el módulo del ticket (`[A-Z0-9]+`) se hace sin distinguir mayúsculas. Ambas se registran como decisión del agente en el plan.
- Consumidores afectados: `parseFrontmatter` y su tipo `Record<FrontmatterField,string>` (usado por `packages/cli/src/commands.ts:527-531`, `delegation.ts`, `ceremony.ts`, `packages/engine/src/manifest.ts:154`, `index-file.ts`); `validateDocument` (`packages/core/src/validate.ts`); `migrate.ts` (reescribe frontmatter con `replaceFrontmatterFields`); `parseFeatureFrontmatter` y `readFeature/listFeatures` (`packages/engine/src/features.ts:132-205`); creadores: `valmen create` (`packages/cli/src/main.ts:1164`), `crear_ticket` (`packages/mcp/src/tools.ts:2875`), `materialize` (`packages/engine/src/materialize.ts:663`), `feature new` (`packages/cli/src/features.ts:339`); test de equivalencia con la referencia (`tests/equivalence-parser.test.ts:72`, desactivado por defecto) y `tests/feature-contract.test.ts`.
- Archivos y flujo investigados: contract.ts, parser.ts, validate.ts:560-640, edit.ts, template.ts, feature.ts, create.ts, features.ts, materialize.ts:645-690, cli/identidad.ts, adapter/config.ts:95-120, spec m1-identidad. Memoria (`buscar_memoria`): sin precedente del campo; lo más cercano, AP-013 (cada « y » de un criterio cuenta como afirmación aparte), que se respeta al redactar los criterios.
- Riesgos y compatibilidad: leer tickets sin `owner` no cambia (las 18 claves siguen siendo válidas); un ticket CON `owner` no lo leería una versión vieja del harness, de modo que solo se escribe cuando hay dueño y no se sube `schema_version`. El orden de claves del esquema se conserva y `owner` solo puede ir al final. Un valor de `owner` debe ser un slug seguro (`[a-z0-9][a-z0-9._-]*`) para no romper el escalar plain. `modules:` inválido (valor no texto o vacío) falla, igual que `people:`, para no atribuir a otra persona. Los tickets existentes no se migran ni se reescriben.
- Impactos de sync, migración, Docker o despliegue: ninguno — cambio de contrato local del registro, sin sincronización de datos, migración de tickets existentes, contenedores ni despliegue

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261210-006 del 2026-12-10 («necesito que corramos el feature multi-desarrollador»); compuerta `plan` decidida y registrada en su recibo.
- Alcance y exclusiones: entra el campo `owner` en ticket y feature, su lectura/validación, el mapa `modules:` de config y el cálculo al crear (módulo → `whoami`). Quedan fuera: ids de lecciones y jornadas con persona (otro ticket del sprint), atribución de autorizaciones (R-OWN-003), rama por feature, y cualquier migración de tickets existentes.
- Decisiones del agente (se registran con `valmen agent-decision` al implementar): `owner` es la 19.ª clave opcional, solo al final (reversible: quitar la clave); `modules:` es `{módulo: persona}` con coincidencia sin distinguir mayúsculas; sin dueño de módulo ni `whoami` no se escribe la línea.
- Pasos ordenados:
  1. Pruebas primero, en `tests/owner-ticket-feature.test.ts`, en rojo: una por regla (C1-C8) y una de regresión por comando tocado (`create`, `feature new`, `materialize`) (C9, C10).
  2. `packages/core/src/contract.ts`: constante `OPTIONAL_FRONTMATTER_FIELDS = ["owner"]`; `packages/core/src/parser.ts` `parseFrontmatter`: acepta las 18 claves o las 18 más `owner` al final, y el tipo devuelve `owner?` (C1, C2, C3).
  3. `packages/core/src/validate.ts`: si hay `owner`, debe ser un slug seguro `[a-z0-9][a-z0-9._-]*` (C4).
  4. `packages/core/src/edit.ts`: `appendFrontmatterField(text, key, value)` que añade la clave al final del bloque (solo para `owner`) (C5).
  5. `packages/core/src/feature.ts`: `FEATURE_FRONTMATTER_FIELDS` sigue con 6 obligatorias y se añade `FEATURE_OPTIONAL_FIELDS = ["owner"]`; `parseFeatureFrontmatter` la acepta y valida igual que en el ticket; `packages/engine/src/features.ts`: `readFeature`/`FeatureRow` exponen `owner` y `createFeature` lo escribe (C6, C7).
  6. `packages/adapter/src/config.ts`: `readModules(config)` → `{módulo en mayúsculas: persona}`; valor no texto o vacío falla (C8).
  7. `packages/engine/src/create.ts`: `CreateRequest.owner?` y `createTicket` lo añade con `appendFrontmatterField` cuando viene; `packages/engine/src/owner.ts`: `ownerDeCreacion({root, module, whoami})` = dueño de `modules` o `whoami` o `undefined` (C5, C8).
  8. Llamadores: `packages/cli/src/main.ts` (`create`), `packages/cli/src/features.ts` (`featureNew`), `packages/mcp/src/tools.ts` (`crear_ticket`) y `packages/engine/src/materialize.ts` (opción `owner`, resuelta por el CLI) resuelven `whoami` con `resolverIdentidad` y llaman a `ownerDeCreacion` (C5, C7).
  9. Regresión: `npx vitest run tests/owner-ticket-feature.test.ts tests/feature-contract.test.ts tests/equivalence-parser.test.ts tests/whoami-atribucion.test.ts` y `npx tsc` (C9, C10).
- Impactos declarados: sincronización — no hay datos sincronizados ni clientes remotos; migración — no hay migración ni reordenamiento de tickets existentes, `schema_version` no cambia; contenedores — no hay imagen ni publicación. Compatibilidad: una versión vieja del harness no lee un ticket con `owner`; por eso solo se escribe cuando hay dueño.
- Tamaño previsto: unas 330 líneas (110 de producción, 220 de pruebas), 10 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit de la rama; los tickets con `owner` ya creados se arreglan quitando la línea `owner:` de su frontmatter; sin migraciones ni datos externos que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: un ticket sin `owner` (18 claves) se lee y valida igual que antes y su dueño figura vacío
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "ticket sin owner" -->
- [x] C2: un ticket con `owner: luis` como 19.ª clave se lee y expone `owner` igual a `luis`
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "ticket con owner" -->
- [x] C3: un ticket con `owner` fuera del final del frontmatter se rechaza
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "owner fuera de orden" -->
- [x] C4: un `owner` que no es un slug seguro se rechaza al validar
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "owner inválido" -->
- [x] C5: crear un ticket de un módulo con dueño en `modules:` escribe ese `owner`, aunque `whoami` sea otra persona
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "dueño del módulo" -->
- [x] C6: crear un ticket de un módulo sin dueño escribe como `owner` la persona de `whoami`, y sin identidad no escribe la línea
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "dueño por whoami" -->
- [x] C7: una feature acepta `owner`, lo expone al leerla y lo escribe al crearla con `feature new`
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "feature con owner" -->
- [x] C8: un `modules:` cuyo valor no es texto o está vacío falla con un mensaje que nombra el módulo
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts -t "modules inválido" -->
- [x] C9: los tickets y features ya registrados siguen validando y los comandos `create`, `feature new` y `materialize` sin dueño producen el mismo texto que antes
      <!-- test: npx vitest run tests/owner-ticket-feature.test.ts tests/feature-contract.test.ts tests/equivalence-parser.test.ts tests/whoami-atribucion.test.ts -->
- [x] C10: la compilación de tipos del monorepo pasa sin errores
      <!-- test: npx tsc -->

## Puntos

```json
[]
```

## Implementación

- `owner` es la 19.ª clave opcional, solo al final (`OPTIONAL_FRONTMATTER_FIELDS`, `OWNER_RE` en `packages/core/src/contract.ts`); `parseFrontmatter` acepta 18 o 18+`owner`; `validateDocument` exige slug seguro; `appendFrontmatterField` en `edit.ts`.
- Feature: `FEATURE_OPTIONAL_FIELDS`, `validateOwner`; `readFeature`/`FeatureRow` exponen `owner`; `createFeature` lo escribe.
- `readModules` en `packages/adapter/src/config.ts`; `ownerDeCreacion` en `packages/engine/src/owner.ts`; `ownerParaCrear` en `packages/cli/src/identidad.ts` (resuelve `whoami`).
- Llamadores: `create`, `feature new`, `crear_ticket` y `materialize` (opción `whoami`, dueño por módulo de cada ticket).
- Decisión registrada con `valmen agent-decision`. Nota: `npx tsc` usa los `dist` de engine y cli, ignorados por git; tras cambiar sus fuentes hay que correr `npx tsc --build tsconfig.build.json`.

## Pruebas

Directorio: raíz del repositorio. Requisitos: Node 24, `npm install`; antes de `npx tsc`, `npx tsc --build tsconfig.build.json`.

- `npx vitest run tests/owner-ticket-feature.test.ts tests/feature-contract.test.ts tests/equivalence-parser.test.ts tests/whoami-atribucion.test.ts` — esperado: 4 archivos, 46 pruebas en verde.
- `npx tsc` — esperado: sin errores.
- `npx prettier --check` sobre los archivos tocados — esperado: formato correcto.
- Manual: ninguna.

- Resultado del PO: Ratifico todo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/owner-ticket-feature.test.ts y suite completa 6832 en verde; E2E de la feature por CLI

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:a1b48a1352aac21e8485424df0a3e68206005ad6",
    "environment": "local, checkout principal de ValmenHarness (main)",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-10",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-10",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de multi-desarrollador en verde: `npx vitest run`",
    "reference": "commit:1138aa56da576300b8943c6bd7753f71e1ad05c7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-10",
    "kind": "x-e2e-sprint",
    "description": "E2E S2 por CLI en repo git de prueba: con modules {pos: carlos} un ticket POS nace con owner carlos y uno CAJA con owner ana.perez (whoami); memory save crea AP-ana-perez-001. El id JOR con persona no se probó aquí (exige binding del proyecto en ~/.valmen/bindings.local.yaml); lo cubre tests/ids-con-persona.test.ts",
    "reference": "commit:1138aa56da576300b8943c6bd7753f71e1ad05c7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-10",
    "kind": "x-e2e",
    "description": "E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001",
    "reference": "commit:5e470a48ec5142a4fc712f5d7d8d35e235323338",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run tests/owner-ticket-feature.test.ts y suite completa 6832 en verde; E2E de la feature por CLI",
    "reference": "worktree:sha256:4b806221119a9a98ef755d311dda623c1355834f6b0d960b2ecc1f44da16bc48",
    "point_id": null,
    "affected_files": [
      "packages/adapter/src/config.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/features.ts",
      "packages/cli/src/identidad.ts",
      "packages/cli/src/index.ts",
      "packages/cli/src/main.ts",
      "packages/core/src/contract.ts",
      "packages/core/src/edit.ts",
      "packages/core/src/feature.ts",
      "packages/core/src/parser.ts",
      "packages/core/src/validate.ts",
      "packages/engine/src/create.ts",
      "packages/engine/src/features.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/materialize.ts",
      "packages/engine/src/owner.ts",
      "packages/mcp/src/tools.ts",
      "tests/owner-ticket-feature.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-10 · compuerta plan · etapa plan · recibo GR-20261210-FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129-plan-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_03 (0,86), criterio_05 (0,86), criterio_06 (0,65), criterio_08 (0,83), criterio_09 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,83); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_03 (0,86), criterio_05 (0,86), criterio_06 (0,65), criterio_08 (0,83), criterio_09 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,83)
  - autorización: POLITICA-POR-DEFECTO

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
    "date": "2026-12-10",
    "technical_summary": "Campo owner opcional en ticket y feature; modules: {módulo: persona} en config.yaml; al crear, owner sale de modules o de whoami",
    "functional_summary": "Cada ticket y feature nuevo nace con su dueño",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: sin migración; proyectos sin owner ni modules siguen igual"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-a3ae0618fbaa156b3",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-a3ae0618fbaa156b3, leído de su transcripción. claude-sonnet-5-5: entrada 46, escritura de caché 87592, lectura de caché 1388087, salida 11862. El total incluye la caché leída.",
    "input_tokens": 87638,
    "output_tokens": 11862,
    "total_tokens": 1487587,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-a3ae0618fbaa156b3",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-a96098b436c73e221",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-a96098b436c73e221, leído de su transcripción. claude-sonnet-5-5: entrada 72, escritura de caché 112875, lectura de caché 3267464, salida 24281. El total incluye la caché leída.",
    "input_tokens": 112947,
    "output_tokens": 24281,
    "total_tokens": 3404692,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-a96098b436c73e221",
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
    "date": "2026-11-29",
    "at": "2026-11-29T15:55:38.934Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:37:24.488Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-11T02:38:31.015Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-11T02:41:10.667Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Claude Code por delegación del PO (recibo GR-20261210-FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129-plan-1, canal delegation, decidida 2026-12-11T02:41:10.661Z): por delegación DEL-20261210-006 del PO PO: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_03 (0,86), criterio_05 (0,86), criterio_06 (0,65), criterio_08 (0,83), criterio_09 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,83); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición) — palabras del PO: «necesito que corramos el feature multi-desarrollador»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-11T02:41:10.858Z",
    "action": "review-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"politica\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"stage\":\"plan\",\"receiptId\":\"GR-20261210-FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129-plan-1\",\"receiptStateHash\":\"sha256:11f4f06f9da43e290a890c199075f02dc4449ed3288db3a758fc845f0fc9d9c4\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-11T02:41:11.027Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"necesito que corramos el feature multi-desarrollador\",\"planHash\":\"sha256:77cc8ee6a637f1c198686a8f0df8821371d279c311cb952a9a8aa55be954f635\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-11T02:41:11.237Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:77cc8ee6a637f1c198686a8f0df8821371d279c311cb952a9a8aa55be954f635."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-11T02:41:11.237Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-11T02:41:11.363Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-11T02:48:28.117Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde va la clave owner y qué forma tiene modules?\",\"eleccion\":\"owner es la 19.ª clave opcional solo al final; modules es {módulo: persona} sin distinguir mayúsculas; sin dueño de módulo ni whoami no se escribe la línea\",\"alternativas\":[\"owner obligatorio en las 18+1;owner entre las claves existentes\"],\"criterio\":\"el plan aprobado y la compatibilidad: un ticket sin owner debe leerse igual\",\"fuente\":\"tickets/2026/FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129/ticket.md:58\",\"reversion\":\"quitar la clave owner del frontmatter y el parser opcional\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-11T02:48:58.171Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-11T02:49:25.877Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":463,\"borradas\":24,\"total\":487,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/config.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/features.ts\",\"packages/cli/src/identidad.ts\",\"packages/cli/src/index.ts\",\"packages/cli/src/main.ts\",\"packages/core/src/contract.ts\",\"packages/core/src/edit.ts\",\"packages/core/src/feature.ts\",\"packages/core/src/parser.ts\",\"packages/core/src/validate.ts\",\"packages/engine/src/create.ts\",\"packages/engine/src/features.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/materialize.ts\",\"packages/engine/src/owner.ts\",\"packages/mcp/src/tools.ts\",\"tests/owner-ticket-feature.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-11T02:53:56.858Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-11T02:53:57.285Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-11T03:14:28.197Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:11.556Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Ratifico todo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\",\"EVENT-005\",\"EVENT-006\",\"D-001\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:26.138Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:26.277Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:26.402Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:26.806Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:27.546Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:27.664Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:27.775Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:27.884Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-10",
    "at": "2026-12-11T03:16:29.736Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
