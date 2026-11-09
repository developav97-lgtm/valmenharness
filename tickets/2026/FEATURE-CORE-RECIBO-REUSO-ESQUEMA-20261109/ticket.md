---
schema_version: 2
id: FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109
title: El recibo guarda el árbol de código y el recibo del que se reutiliza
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

# FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109

## Solicitud original

Parte del sprint: El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test.sh, y los esquemas del recibo, del criterio y de la configuración aceptan lo nuevo sin dejar de leer lo ya escrito.
- R-QAG-003: El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-QAG-003: lo cubre FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 (El gate reutiliza un qa-mechanical aprobado sobre el mismo árbol y comandos)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: solo el **esquema** del recibo de compuerta y sus funciones puras en `@valmen/gate`
  (`packages/gate/src/receipt.ts`): la huella de reutilización (árbol de código + conjunto de
  comandos), la cita del recibo de origen, la regla de qué recibo es reutilizable y la frase que
  lo describe. Buscar el recibo, saltarse los comandos y emitir el recibo reutilizado lo hace
  FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109, que depende de este.
- Usuario o rol afectado: el agente que corre `valmen gate qa-mechanical` y la persona que audita
  un recibo; ninguna pantalla cambia.
- Comportamiento actual: el recibo de `qa-mechanical` guarda el árbol probado (`testedTree`), pero
  no la huella de los comandos con los que se probó ni un campo para decir «este resultado viene de
  otro recibo». Sin esos dos datos el gate no puede reconocer una corrida ya aprobada sobre el mismo
  código, y un recibo reutilizado no tendría dónde citar su origen.
- Comportamiento esperado: el recibo puede guardar `reuseKey` (huella del árbol de código y de los
  comandos) y `reusedFrom` (recibo, ticket y huella de origen); una función pura calcula la huella
  igual sin importar el orden ni la repetición de los comandos; otra dice si un recibo se puede
  reutilizar (solo `qa-mechanical` en `approve`, con huella); y los recibos ya escritos, sin estos
  campos, se siguen leyendo igual y nunca se reutilizan.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - `GateReceipt` (`packages/gate/src/receipt.ts:159-264`) no tiene campo para la huella de los
    comandos ni para el origen de un resultado reutilizado. Tiene `testedTree`
    (`packages/gate/src/receipt.ts:231`, tipo en `:274-286`), que ya es «el árbol de código sin
    `tickets/` ni `.valmen/`»: lo calcula `calcularArbolProbado`
    (`packages/engine/src/arbol-probado.ts:133-203`) con el sha256 del contenido de los archivos
    que git ve, excluidos los del registro (`packages/engine/src/arbol-probado.ts:82-88`).
  - El árbol solo no basta para reutilizar: dos tickets con el mismo código y comandos distintos
    tienen el mismo `testedTree.hash`. Los comandos que corre el gate son `CommandCheckSpec`
    (`packages/gate/src/decide.ts:363-379`: `command`, `args`, `cwd`, `expectExitCode`,
    `timeoutMs`, `description`, `propositionId`, `artifactDirs`); el recibo solo guarda su
    resultado (`commandResults`, `packages/gate/src/receipt.ts:219`), atado a `propositionId`, que
    cambia con la numeración de los criterios.
  - `evaluatorKey` (`packages/gate/src/receipt.ts:248`) es la huella de la **configuración** del
    evaluador y se compara con `stateHash` (`packages/engine/src/gate.ts:632-650`), que cambia con
    cada línea del ticket; y la repetición excluye a propósito el evaluador `command`
    (`packages/engine/src/gate.ts:650`). No sirve como huella de reutilización (D1, opción A
    descartada en `.valmen/features/pruebas-por-nivel/design.md`).
  - `buildReceipt` (`packages/gate/src/receipt.ts:475-537`) copia cada campo opcional solo si viene
    en `ReceiptInput` (`:437-472`): los campos nuevos tienen que entrar por ahí con el mismo patrón
    aditivo, sin subir `RECEIPT_VERSION` (`:31`), como `testedTree` y `commandResults`.
- Hipótesis pendientes:
  - El diseño D1 (`.valmen/features/pruebas-por-nivel/design.md:7`) pide `git write-tree` del
    índice. El código ya descartó eso a propósito (`packages/engine/src/arbol-probado.ts:17-21`:
    escribe objetos en `.git` y exige `git add -A`). Manda el código: la huella usa
    `testedTree.hash`, que ve lo mismo (contenido funcional sin el registro) y además lo no
    commiteado. Se registra con `valmen agent-decision`.
  - Qué entra en la huella de cada comando: `command`, `args`, `cwd` (por defecto `.`) y
    `expectExitCode` (por defecto 0) cambian lo que se prueba; `propositionId`, `description`,
    `timeoutMs` y `artifactDirs` no cambian el resultado de un `approve` y quedan fuera. Los
    comandos de la preparación del ambiente (`setup`, `packages/engine/src/test-setup.ts:34`)
    entran, por la opción conservadora: otra preparación es otro ambiente. Se registra con
    `valmen agent-decision`.
- Consumidores afectados:
  - `packages/engine/src/gate.ts:1110-1158` (arma el recibo de toda compuerta) y
    `packages/engine/src/code-review.ts:761` (recibo de `code-review`): no cambian en este ticket;
    pasarán los campos en FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109.
  - Lectores que tipan el JSON como `GateReceipt` sin validar: `readReceipts` y `currentReceipts`
    (`packages/engine/src/receipts.ts:44-76`), `packages/engine/src/usage.ts:53`,
    `veredictoDeCompuerta` (`packages/engine/src/receipts.ts:125-143`) y
    `motivoDeArbolNoVigente` (`packages/engine/src/arbol-probado.ts:226-269`). Campos opcionales
    nuevos no les cambian nada.
  - `summarizeReceipt` (`packages/gate/src/receipt.ts:627-640`), que usan `gate.ts:1380` y
    `code-review.ts:821`: suma una parte solo si el recibo trae `reusedFrom`; la línea de un recibo
    sin él queda igual (`tests/gate-decide.test.ts:638-644`).
- Archivos y flujo investigados: `packages/gate/src/receipt.ts`, `packages/gate/src/decide.ts`,
  `packages/gate/src/dynamic.ts:71-86`, `packages/engine/src/gate.ts:600-660` y `:840-870` y
  `:1040-1160`, `packages/engine/src/arbol-probado.ts`, `packages/engine/src/receipts.ts`,
  `packages/engine/src/usage.ts:40-60`, `packages/engine/src/test-setup.ts:34-50`,
  `tests/receipts-compat.test.ts`, `tests/gate-decide.test.ts:620-659`,
  `.valmen/features/pruebas-por-nivel/{feature.md,design.md,spec/p1-gate/spec.md,tickets.yaml}`.
  `buscar_memoria` («recibo qa-mechanical reutilizar árbol de código testedTree huella») no
  devolvió nada sobre reutilización de recibos.
- Riesgos y compatibilidad:
  - El registro es append-only: los recibos viejos no se reescriben. Los campos nuevos son
    opcionales y `RECEIPT_VERSION` no sube; un recibo sin `reuseKey` no es reutilizable, así que la
    historia nunca se usa para saltarse comandos.
  - Un recibo `review` (fallo de ambiente) o `block` nunca es reutilizable (R-QAG-003); tampoco un
    `noAplica` ni uno con decisión humana, porque su `approve` no salió de los comandos.
  - Una huella que dependa del orden o de la repetición de los comandos dejaría de reconocer el
    mismo conjunto tras R-QAG-001 (comandos únicos): la huella ordena y quita duplicados.
  - El tipo vive en `@valmen/gate`, no en `@valmen/core`: el módulo CORE del ticket nombra la capa
    de esquemas; `core` no se toca.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambio aditivo de tipos y funciones
  puras en `@valmen/gate`, sin datos de proyecto, sin migración, sin contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra la transición `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente: D-001 (la huella usa `testedTree.hash`, no `git write-tree`) y D-002 (campos de cada comando que entran en la huella), registradas con `valmen agent-decision`.
- Alcance y exclusiones: solo `packages/gate/src/receipt.ts` (tipos y funciones puras, exportados por `packages/gate/src/index.ts:14` con `export *`) y un archivo de pruebas nuevo, `tests/recibo-reuso-esquema.test.ts`. No se toca `packages/engine/src/gate.ts` ni `code-review.ts` (calcular la huella al correr, buscar el recibo en otros tickets, saltarse los comandos y escribir `reusedFrom` es de FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109), ni `@valmen/core`, ni `RECEIPT_VERSION`, ni los lectores de `packages/engine/src/receipts.ts`, ni ninguna prueba existente.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/recibo-reuso-esquema.test.ts` con un `describe` por regla —«R-QAG-003: la huella de reutilización», «R-QAG-003: el recibo guarda la huella y su origen», «R-QAG-003: qué recibo se puede reutilizar», «R-QAG-003: la frase del recibo reutilizado»— con los casos de C1 a C11; los recibos se arman con `buildReceipt` y `decide` como en `tests/gate-decide.test.ts`, y el recibo viejo de C9 se escribe como línea JSONL en un directorio temporal y se lee con `readReceipts` (patrón de `tests/receipts-compat.test.ts:33-68`). Correr `npx vitest run tests/recibo-reuso-esquema.test.ts` y observar el rojo (las funciones no existen). (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11)
  2. En `packages/gate/src/receipt.ts`, tipos nuevos: `ReuseCommand` (`Pick<CommandCheckSpec, "command" | "args" | "cwd" | "expectExitCode">`, importando `CommandCheckSpec` de `./decide.js`), `ReuseKeyInput` (`tree: string`, `commands: readonly ReuseCommand[]`, `setup: readonly string[]`) y `ReusedFromRecord` (`receiptId`, `ticketId`, `reuseKey`, `treeHash`, todos `string`). En `GateReceipt` (`:159-264`) y en `ReceiptInput` (`:437-472`) dos campos opcionales: `reuseKey?: string` y `reusedFrom?: ReusedFromRecord`, con comentario de que son aditivos y no suben `RECEIPT_VERSION`, como `testedTree`. (C5, C6)
  3. En el mismo archivo, `hashReuseKey(input: ReuseKeyInput): string`: normaliza cada comando a `{ command, args: args ?? [], cwd: cwd ?? ".", expectExitCode: expectExitCode ?? 0 }`, los pasa por `stableStringify`, quita duplicados con un `Set`, ordena el resultado y devuelve `sha256:<hex>` de `stableStringify({ tree, commands, setup })`; `setup` conserva su orden porque la preparación corre en secuencia. `propositionId`, `description`, `timeoutMs` y `artifactDirs` no entran (D-002). (C1, C2, C3, C4)
  4. En `buildReceipt` (`:475-537`), copiar `reuseKey` y `reusedFrom` solo si vienen definidos, con el mismo patrón condicional que `testedTree` (`:515`). (C5, C6)
  5. En el mismo archivo, `esReutilizable(receipt: GateReceipt): boolean`: `true` solo si `gate === "qa-mechanical"`, `outcome === "approve"`, `humanDecision === null`, `noAplica === undefined` y `reuseKey` es una cadena no vacía; un recibo viejo sin `reuseKey` da `false`. (C7, C8, C9)
  6. En el mismo archivo, `describirReuso(origen: ReusedFromRecord): string` que devuelve `reutilizado de <receiptId>, árbol <treeHash.slice(0, 23)>…`, y en `summarizeReceipt` (`:627-640`) agregar esa frase como parte de la línea solo si `receipt.reusedFrom` está definido, antes de `→ humano`; sin el campo la línea queda igual. (C10, C11)
  7. Verde y regresión: `npx vitest run tests/recibo-reuso-esquema.test.ts tests/receipts-compat.test.ts tests/gate-decide.test.ts tests/receipt-identity.test.ts tests/arbol-probado.test.ts` sin editar ninguna prueba existente, y `npx tsc --build tsconfig.build.json`. Si una prueba existente se pone en rojo, se detiene y se reporta en el ticket. (C11, C12, C13)
  8. Entrega: contrato en `## Pruebas`, criterios marcados, consumo de IA registrado, `valmen secrets` y commit WIP en la rama del worktree con `git add` explícito de `packages/gate/src/receipt.ts`, `tests/recibo-reuso-esquema.test.ts`, el ticket y sus recibos (sin `tickets/index.md`).
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados, orden de migración ni imagen que publicar; los recibos ya escritos en `.valmen/receipts/` no se reescriben y se siguen leyendo igual.
- Tamaño previsto: unas 300 líneas (90 de producción, 210 de pruebas), 13 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit del ticket (`packages/gate/src/receipt.ts` y la prueba nueva). Ningún consumidor usa todavía los campos ni las funciones nuevas, y ningún recibo escrito los trae, así que no hay datos que deshacer; si FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 ya se integró, se revierte primero ese.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: `hashReuseKey` devuelve la misma huella para el mismo conjunto de comandos dado en otro orden, con duplicados o con otro `propositionId` (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C2: `hashReuseKey` devuelve otra huella cuando cambia el árbol de código (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C3: `hashReuseKey` devuelve otra huella cuando cambia el argumento, el directorio o el código de salida esperado de un comando (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C4: `hashReuseKey` devuelve otra huella cuando cambian los comandos de la preparación del ambiente (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C5: `buildReceipt` con `reuseKey` más `reusedFrom` devuelve un recibo que guarda los dos campos tal como entraron (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C6: `buildReceipt` sin `reuseKey` ni `reusedFrom` devuelve un recibo cuyo JSON no tiene esas claves
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C7: `esReutilizable` devuelve `true` para un recibo `qa-mechanical` en `approve` que trae `reuseKey` (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C8: `esReutilizable` devuelve `false` para un recibo `qa-mechanical` en `review`, en `block`, con `noAplica`, con decisión humana o de otra compuerta (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C9: Un recibo `qa-mechanical` en `approve` escrito sin `reuseKey`, leído con `readReceipts`, da `false` en `esReutilizable` (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C10: `summarizeReceipt` de un recibo con `reusedFrom` contiene «reutilizado de <recibo>, árbol <huella>» (R-QAG-003)
      <!-- test: npx vitest run tests/recibo-reuso-esquema.test.ts -->
- [x] C11: `summarizeReceipt` de un recibo sin `reusedFrom` conserva su línea (prueba existente de `tests/gate-decide.test.ts`, sin editar)
      <!-- test: npx vitest run tests/gate-decide.test.ts -->
- [x] C12: Los recibos de formato viejo se siguen leyendo con `readReceipts` y `currentReceipts` (prueba existente de `tests/receipts-compat.test.ts`, sin editar)
      <!-- test: npx vitest run tests/receipts-compat.test.ts -->
- [x] C13: El monorepo compila con los tipos nuevos del recibo
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Según el plan: tipos `ReuseCommand`, `ReuseKeyInput`, `ReusedFromRecord`; campos opcionales `reuseKey` y `reusedFrom` en `GateReceipt`/`ReceiptInput`/`buildReceipt`; funciones `hashReuseKey`, `esReutilizable`, `describirReuso`; frase en `summarizeReceipt`. Solo `packages/gate/src/receipt.ts` y `tests/recibo-reuso-esquema.test.ts`. Pruebas en rojo observadas antes (9 de 11 fallaron).

## Pruebas

Directorio: raíz del repositorio (worktree o checkout). Ambiente: Node 24, `npm ci` hecho; sin servicios.

- `npx vitest run tests/recibo-reuso-esquema.test.ts` → 11 pruebas verdes (C1 a C10 y ausencia de frase en C11).
- `npx vitest run tests/recibo-reuso-esquema.test.ts tests/receipts-compat.test.ts tests/gate-decide.test.ts tests/receipt-identity.test.ts tests/arbol-probado.test.ts` → 5 archivos, 84 pruebas verdes, sin editar ninguna existente.
- `npx tsc --build tsconfig.build.json` → sin errores.
- Validación manual: ninguna.
- Limitación: nada consume todavía los campos; eso es de FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109.

- Resultado del PO: Ratificar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite) y E2E del sprint y de la feature (x-e2e-sprint, x-e2e) sobre la copia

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
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite) y E2E del sprint y de la feature (x-e2e-sprint, x-e2e) sobre la copia",
    "reference": "worktree:sha256:cb763578efbfe40528cfd9036b090b14af977e0c2068c63aa65769783e5ceb1d",
    "point_id": null,
    "affected_files": [
      "packages/gate/src/receipt.ts",
      "tests/recibo-reuso-esquema.test.ts"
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
    "technical_summary": "El recibo del gate guarda reuseKey (huella de árbol probado y comandos) y reusedFrom; hashReuseKey, esReutilizable y describirReuso en packages/gate/src/receipt.ts, aditivo y sin subir RECEIPT_VERSION",
    "functional_summary": "Un qa-mechanical aprobado deja la huella que permite reutilizarlo sobre el mismo árbol y comandos",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: campos opcionales; los recibos viejos se siguen leyendo"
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
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa58470e3d0ba7838",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa58470e3d0ba7838, leído de su transcripción. claude-opus-5-5: entrada 94, escritura de caché 118554, lectura de caché 5222627, salida 23549. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 118648,
    "output_tokens": 23549,
    "total_tokens": 5364824,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa58470e3d0ba7838",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac37b60a38e783fe5",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac37b60a38e783fe5, leído de su transcripción. claude-sonnet-5-5: entrada 24, escritura de caché 94234, lectura de caché 837615, salida 8715. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 94258,
    "output_tokens": 8715,
    "total_tokens": 940588,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac37b60a38e783fe5",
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
    "at": "2026-11-09T05:06:43.713Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:11:39.538Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿La huella del árbol de código sale de git write-tree (diseño D1) o del testedTree.hash ya existente?\",\"eleccion\":\"testedTree.hash de calcularArbolProbado\",\"alternativas\":[\"git write-tree del índice sin tickets/ ni .valmen/\",\"testedTree.hash\"],\"criterio\":\"El código manda sobre el diseño: write-tree escribe objetos en .git y exige git add -A, que las reglas prohíben; testedTree.hash ve el mismo contenido funcional sin el registro y además lo no commiteado\",\"fuente\":\"packages/engine/src/arbol-probado.ts:17-21; .valmen/features/pruebas-por-nivel/design.md:7\",\"reversion\":\"Cambiar el campo tree de la entrada de hashReuseKey; los recibos ya escritos no se reutilizan porque su huella no coincide\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:11:39.994Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué campos de cada comando y de la preparación entran en la huella de reutilización?\",\"eleccion\":\"command, args, cwd (por defecto .), expectExitCode (por defecto 0) y los comandos de la preparación; fuera propositionId, description, timeoutMs y artifactDirs; ordenados y sin duplicados\",\"alternativas\":[\"todo CommandCheckSpec\",\"solo command\",\"command+args+cwd+expectExitCode+setup\"],\"criterio\":\"Entra lo que cambia lo que se prueba; propositionId cambia con la numeración de criterios y rompería el reuso entre tickets; setup entra por la opción conservadora (otro ambiente)\",\"fuente\":\"packages/gate/src/decide.ts:363-379; packages/engine/src/test-setup.ts:34\",\"reversion\":\"Ajustar la lista de campos en hashReuseKey; una huella distinta solo hace que se vuelvan a correr los comandos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:11:50.020Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T05:13:50.196Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T05:15:24.357Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:647809887d0b036a9a6b3ad7a1bd9ef3ae4739aca9045ae1ae4e5047c7271735\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109-plan-1\",\"receiptStateHash\":\"sha256:f88677bb81ee9807f903b0c73eb09090407b1071a9c92314bfca2087888613c1\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T05:15:27.448Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:647809887d0b036a9a6b3ad7a1bd9ef3ae4739aca9045ae1ae4e5047c7271735."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T05:15:27.448Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T05:15:53.941Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T05:17:18.891Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T05:17:41.883Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T05:18:45.013Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":249,\"borradas\":0,\"total\":249,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/gate/src/receipt.ts\",\"tests/recibo-reuso-esquema.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T05:59:38.766Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T06:02:32.552Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:36.916Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:57.753Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:58.276Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:23.847Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:45.303Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:45.645Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:45.912Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:46.146Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:46.352Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:46.557Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:46.763Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
