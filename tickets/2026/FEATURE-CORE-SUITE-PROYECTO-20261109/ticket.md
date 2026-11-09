---
schema_version: 2
id: FEATURE-CORE-SUITE-PROYECTO-20261109
title: El proyecto declara los comandos de su suite completa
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

# FEATURE-CORE-SUITE-PROYECTO-20261109

## Solicitud original

Parte del sprint: El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test.sh, y los esquemas del recibo, del criterio y de la configuración aceptan lo nuevo sin dejar de leer lo ya escrito.
- R-SPR-001: El proyecto DEBE poder declarar los comandos de su suite completa
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El proyecto DEBE poder declarar los comandos de su suite completa
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Modo de trabajo: harness completo. Es un ticket de la feature `pruebas-por-nivel` (sprint S1, R-SPR-001 de `.valmen/features/pruebas-por-nivel/spec/p2-sprint/spec.md:6-15`) y toca dos paquetes (`@valmen/adapter`, `@valmen/engine`) más el CLI.
- Alcance: el proyecto declara en `.valmen/config.yaml` la clave `full-suite-commands`, una lista de los comandos de su suite completa (por ejemplo, el backend en docker y `sh .valmen/scripts/ng-test.sh` en SaiOpenCloud). El motor la lee, la valida y la ofrece con un solo lector; sin la clave devuelve el comando de siempre del harness, `npx vitest run`. `valmen doctor` muestra qué suite completa vale y de dónde sale. Fuera de alcance, porque son de otros tickets del mismo grafo (`.valmen/features/pruebas-por-nivel/tickets.yaml:24-66`): que el «Siguiente paso de la jornada» la pida al cerrar el sprint y la skill `corrida-orquestada` deje de decir `npx vitest run` (FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109, R-SPR-002), la evidencia `x-suite` (FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109, R-SPR-003) y el texto del brief (IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109).
- Usuario o rol afectado: el orquestador de una corrida (el agente que integra y corre la suite) y quien configura un proyecto adoptado; indirectamente el PO, que hoy ve correr `npx vitest run` en proyectos que no usan vitest.
- Comportamiento actual: ningún lector conoce `full-suite-commands`; la configuración la acepta sin error (el parser no rechaza claves desconocidas, `packages/adapter/src/config.ts:39-59`) pero nadie la usa, y el único comando de suite completa del harness está escrito a mano en la skill y en el brief.
- Comportamiento esperado: con la clave, el lector devuelve esos comandos en el orden declarado y origen «config»; sin la clave, `npx vitest run` con origen «por defecto»; con un valor mal formado, un error que nombra la clave; y `valmen doctor` lo dice, avisando del comando que `test-commands` no autoriza.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es un requisito nuevo, sin síntoma que reproducir (AP-005, `.valmen/memory/aprendizajes.md:41`: el gate de análisis no aplica igual a un requisito sin síntoma). La carencia está comprobada en el código: `grep -rn "full-suite-commands" packages` no da ningún resultado, y el comando de la suite completa vive escrito en texto en tres lugares, ninguno leído de la configuración: la skill `skills/corrida-orquestada/SKILL.md:47-49` («Tras integrar la ola, el orquestador corre `npx vitest run`»), el brief del subagente `packages/engine/src/journey-brief.ts:355` y el comentario del contrato `packages/engine/src/journey-handoff.ts:118`. El único `npx vitest run` que sale de algo detectado es el de `valmen adopt` (`packages/adapter/src/adopt.ts:374`), que va a `test-commands`, no a una suite.
- Hipótesis pendientes: ninguna que bloquee el plan. Queda por confirmar al implementar que agregar una línea opcional a `valmen doctor` no cambia el texto que aseveran sus pruebas actuales (`tests/puesta-en-marcha.test.ts:343-480`, `tests/codegraph-estado.test.ts:91-120`): las leídas usan `toContain` y el código de salida, y las líneas opcionales no cuentan para el código de salida (`packages/cli/src/setup.ts:793-794`, comentario «nada de esto entra en `basicos` ni cambia el código de salida»).
- Consumidores afectados: hoy ninguno, porque la clave es nueva. Los que la van a usar son de tickets dependientes: `packages/engine/src/journey-next-step.ts` (R-SPR-002), la evidencia `x-suite` (R-SPR-003) y `packages/engine/src/journey-brief.ts:355` (R-BRF). `valmen doctor` (`packages/cli/src/setup.ts:523`) es el único consumidor que entra en este ticket, para que la declaración sea observable.
- Archivos y flujo investigados: `packages/adapter/src/config.ts` — `parseConfig` (`:39-59`), `readList` (`:72-91`, acepta un texto suelto como lista de uno y rechaza elementos que no son texto), `readQaAgentConfig` (`:1184-1199`, el precedente de una lista de comandos que tiene que estar autorizada en `test-commands`); `packages/engine/src/rama-base.ts:15-23` (patrón de lector del motor: sin archivo devuelve el valor por defecto, con un valor inválido falla con `EXIT_INVARIANT`), exportado por `packages/engine/src/index.ts:37`; `packages/engine/src/qa-agent.ts:162-183` (cómo se comprueba que un comando empiece con un prefijo de `test-commands`, con `partirComando` de `packages/gate/src/dynamic.ts:424`); `packages/engine/src/gate.ts:290-295` (`testCommands`, que suma el comando de `playwright:`) y `packages/engine/src/discovery.ts:113-136` (`configList`); `packages/cli/src/setup.ts:499-505` (`Hallazgo`) y `:523-880` (`doctorCommand`, con `basicos` y `opcionales`). En SaiOpenCloud, `test-commands` ya autoriza `docker compose run --rm backend python manage.py test` y `sh .valmen/scripts/ng-test.sh`, así que la suite que pide el escenario de R-SPR-001 quedaría autorizada.
- Riesgos y compatibilidad: la clave es aditiva; un `config.yaml` sin ella se lee igual y devuelve el comando de siempre, así que ningún proyecto adoptado cambia de comportamiento. Riesgo: que una lista vacía o un comando vacío dejen la suite sin correr en silencio, contra la restricción de la feature «ningún nivel pierde cobertura» (`.valmen/features/pruebas-por-nivel/feature.md:66`); se rechaza con error. Riesgo: que se exija la autorización en `test-commands` como error y rompa un proyecto cuya suite corre el orquestador y no el gate; se avisa en vez de fallar (D-002 del plan). Colisión posible con otros tickets del sprint S1 que tocan `packages/adapter/src/config.ts`: el cambio es una función nueva al final del archivo, sin editar las existentes.
- Impactos de sync, migración, Docker o despliegue: ninguno. No hay datos sincronizados, migraciones ni imágenes; la clave nueva es opcional y los `config.yaml` ya escritos se siguen leyendo igual.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra la transición `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente: D-001 (el lector vive en adapter y engine, como la rama base), D-002 (lista vacía es error; comando no autorizado es aviso) y D-003 (`valmen adopt` no escribe la clave), registradas con `valmen agent-decision`.
- Alcance y exclusiones: `packages/adapter/src/config.ts` (función y constante nuevas al final, sin editar las existentes), `packages/engine/src/suite-completa.ts` (nuevo) y su `export *` en `packages/engine/src/index.ts`, `packages/cli/src/setup.ts` (una línea opcional en `doctorCommand`) y un archivo de pruebas nuevo, `tests/suite-proyecto.test.ts`. No se tocan `journey-next-step.ts`, `journey-brief.ts`, `journey-handoff.ts`, la skill `corrida-orquestada`, `adopt.ts` ni ninguna prueba existente.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/suite-proyecto.test.ts` con un `describe` «R-SPR-001: el proyecto declara su suite completa» para el lector (C1 a C6, sobre `config.yaml` escritos en un directorio temporal con `mkdtempSync`, como `tests/worktree-rama-base.test.ts`) y otro «R-SPR-001: valmen doctor muestra la suite» (C7 a C9, llamando a `doctorCommand(PATHS(), { env: {}, codegraph: () => ({ estado: "no-instalado" }) })` como `tests/codegraph-estado.test.ts:91-120`). Correr `npx vitest run tests/suite-proyecto.test.ts` y observar el rojo (las funciones no existen). (C1, C2, C3, C4, C5, C6, C7, C8, C9)
  2. En `packages/adapter/src/config.ts`, después de `readQaAgentConfig`: `export const DEFAULT_FULL_SUITE_COMMANDS: readonly string[] = ["npx vitest run"]` y `export function readFullSuiteCommands(config: ConfigMap): readonly string[] | null`. Devuelve `null` sin la clave; con ella usa `readList(config, "full-suite-commands", [])` (un texto suelto vale como lista de uno, un valor que no es lista de textos falla con el mensaje de `readList`, que nombra la clave), recorta cada comando y llama a `fail` con un mensaje que nombra `full-suite-commands` si la lista queda vacía o si un comando es vacío (D-002). (C1, C3, C4, C5)
  3. Crear `packages/engine/src/suite-completa.ts` con `export interface SuiteCompleta { comandos: readonly string[]; origen: "config" | "defecto"; noAutorizados: readonly string[] }` y `export function suiteCompletaDelProyecto(root: string): SuiteCompleta`, con el patrón de `ramaBaseDelProyecto` (`packages/engine/src/rama-base.ts:15-23`): sin `.valmen/config.yaml` o sin la clave devuelve `DEFAULT_FULL_SUITE_COMMANDS` con origen `defecto`; con la clave, los comandos en el orden declarado y origen `config`; un valor inválido falla con `EXIT_INVARIANT` y el mensaje del lector. `noAutorizados` son los comandos que no empiezan, palabra a palabra con `partirComando` (`packages/gate/src/dynamic.ts:424`), con un prefijo de `testCommands(root)` (`packages/engine/src/gate.ts:290`), la misma regla de `packages/engine/src/qa-agent.ts:170-181`. Agregar `export * from "./suite-completa.js";` en `packages/engine/src/index.ts`, junto a `./rama-base.js` (`:37`). (C1, C2, C3, C6)
  4. En `packages/cli/src/setup.ts`, dentro de `doctorCommand` y solo si `adoptado`, una línea opcional «Suite completa» antes de la de Hermes: con origen `config`, estado `ok` y detalle con los comandos unidos por « · »; con origen `defecto`, estado `ok`, detalle `npx vitest run (por defecto del harness)` y arreglo `declara full-suite-commands en .valmen/config.yaml`; con `noAutorizados`, estado `aviso` y detalle que nombra cada comando no autorizado en `test-commands`; si el lector falla, estado `aviso` con su mensaje. Va en `opcionales`, que no cambian el código de salida. (C7, C8, C9)
  5. Verde y regresión: `npx vitest run tests/suite-proyecto.test.ts tests/puesta-en-marcha.test.ts tests/codegraph-estado.test.ts tests/worktree-rama-base.test.ts` sin editar ninguna prueba existente, y `npx tsc --build tsconfig.build.json`. Si una prueba existente se pone en rojo, se detiene y se reporta en el ticket. (C10, C11)
  6. Entrega: contrato en `## Pruebas`, criterios marcados, consumo de IA registrado, `valmen secrets` y commit WIP en la rama del worktree con `git add` explícito de los cuatro archivos de código, la prueba nueva, el ticket y sus recibos (sin `tickets/index.md`).
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados, orden de migración ni imagen que publicar; la clave es opcional y los `config.yaml` ya escritos se leen igual.
- Tamaño previsto: unas 260 líneas (80 de producción, 180 de pruebas), 11 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit del ticket. Ningún consumidor previo usa la clave ni el lector, y no hay datos que deshacer; si ya se integró FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109, que depende de este, se revierte primero ese.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: Con `full-suite-commands` declarada, `suiteCompletaDelProyecto` devuelve esos comandos en el orden declarado y con origen `config` (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C2: Sin la clave o sin `.valmen/config.yaml`, `suiteCompletaDelProyecto` devuelve `npx vitest run` con origen `defecto` (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C3: Un `full-suite-commands` que no es una lista de textos falla con un mensaje que nombra la clave (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C4: Un `full-suite-commands` con la lista vacía falla con un mensaje que nombra la clave (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C5: Un `full-suite-commands` con un comando vacío falla con un mensaje que nombra la clave (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C6: Un comando de la suite que no empieza con un prefijo de `test-commands` aparece en `noAutorizados` y uno que sí empieza no aparece (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C7: Con la suite declarada, la salida de `valmen doctor` muestra la línea «Suite completa» con sus comandos (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C8: Sin la clave, la salida de `valmen doctor` muestra `npx vitest run (por defecto del harness)` y sugiere declarar `full-suite-commands` (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C9: Con un comando no autorizado, `valmen doctor` lo nombra en un aviso y su código de salida es el mismo que sin la clave (R-SPR-001)
      <!-- test: npx vitest run tests/suite-proyecto.test.ts -->
- [x] C10: Las pruebas existentes de `valmen doctor` y de la rama base siguen en verde sin editarse
      <!-- test: npx vitest run tests/puesta-en-marcha.test.ts tests/codegraph-estado.test.ts tests/worktree-rama-base.test.ts -->
- [x] C11: El monorepo compila con el lector nuevo
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Directorio: raíz del worktree (o del repositorio tras integrar). Entorno: Node 24, sin servicios.

- `npx vitest run tests/suite-proyecto.test.ts` — esperado: 9 pruebas en verde (lector C1 a C6, `valmen doctor` C7 a C9). Rojo previo observado: 9 fallos antes de implementar.
- `npx vitest run tests/puesta-en-marcha.test.ts tests/codegraph-estado.test.ts tests/worktree-rama-base.test.ts` — esperado: verde sin editar ninguna prueba existente (C10).
- `npx tsc --build tsconfig.build.json` — esperado: sin salida ni errores (C11).
- Validación manual: en un proyecto adoptado, declarar `full-suite-commands` en `.valmen/config.yaml` y correr `valmen doctor`: aparece la línea «Suite completa» con los comandos; sin la clave dice `npx vitest run (por defecto del harness)`.
- Decisión de implementación: el valor por defecto no se audita contra `test-commands` (`noAutorizados` vacío con origen `defecto`); la sugerencia de declarar la clave va en el detalle porque el doctor solo muestra el arreglo en los hallazgos que no están en ok.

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
    "reference": "worktree:sha256:393db427e80b4530e9e92ae0f65db5358e5d7ca0602f94a3d0ec3a416af79618",
    "point_id": null,
    "affected_files": [
      "packages/adapter/src/config.ts",
      "packages/cli/src/setup.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/suite-completa.ts",
      "tests/suite-proyecto.test.ts"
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
    "technical_summary": "full-suite-commands en .valmen/config.yaml, leído en packages/adapter/src/config.ts y packages/engine/src/suite-completa.ts, con npx vitest run por defecto; valmen doctor muestra la línea Suite completa",
    "functional_summary": "El proyecto declara con qué comandos se corre su suite completa",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: sin la clave vale npx vitest run"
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
    "source": "manual:subagente-implementacion-sonnet",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a5dbfb30e12abe4b5",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a5dbfb30e12abe4b5, leído de su transcripción. claude-opus-5-5: entrada 104, escritura de caché 117970, lectura de caché 5821591, salida 24233. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 118074,
    "output_tokens": 24233,
    "total_tokens": 5963898,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a5dbfb30e12abe4b5",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa3f684c8e6ac60ea",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa3f684c8e6ac60ea, leído de su transcripción. claude-sonnet-5-5: entrada 36, escritura de caché 103262, lectura de caché 1443413, salida 10243. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 103298,
    "output_tokens": 10243,
    "total_tokens": 1556954,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-aa3f684c8e6ac60ea",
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
    "at": "2026-11-09T05:06:44.348Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:23:48.738Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:25:30.139Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El diagnóstico da una causa concreta y comprobable: es un requisito nuevo, y la carencia se verifica con un grep sin resultados y con tres lugares donde el comando está escrito a mano. Los archivos citados llevan rutas, líneas y descripciones coherentes con el comportamiento que se les atribuye. No pude abrir el repositorio, así que esto se apoya en las citas del propio artefacto.\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261109-FEATURE-CORE-SUITE-PROYECTO-20261109-analysis-1\",\"receiptStateHash\":\"sha256:452663b074709d43b3f0c452f31f79af12d098410f1567909b99032cf0a4f723\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:25:41.343Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde vive el lector de full-suite-commands?\",\"eleccion\":\"readFullSuiteCommands en packages/adapter/src/config.ts y suiteCompletaDelProyecto en packages/engine/src/suite-completa.ts\",\"alternativas\":[\"configList de discovery.ts, que no valida la forma\",\"una función suelta en el CLI\",\"adapter + engine como readBaseBranch/ramaBaseDelProyecto\"],\"criterio\":\"Sigue el patrón vigente de una clave validada en adapter y un lector del motor con valor por defecto; un solo lector para los tres tickets dependientes\",\"fuente\":\"packages/engine/src/rama-base.ts:15-23; packages/adapter/src/config.ts:1163-1199\",\"reversion\":\"Revertir el commit del ticket: ningún consumidor previo usa la clave\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T05:25:42.018Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué pasa con una lista vacía y con un comando que test-commands no autoriza?\",\"eleccion\":\"Lista vacía o comando vacío: error que nombra la clave; comando no autorizado: aviso en noAutorizados y en valmen doctor, sin fallar\",\"alternativas\":[\"Lista vacía cae al comando por defecto\",\"No autorizado es error, como qa-agent.regression-commands\",\"Sin comprobar autorización\"],\"criterio\":\"Conservador: una suite vacía no puede dejar de correr en silencio (feature.md:66), y la suite la corre el orquestador, no el gate, así que exigir test-commands como error rompería sin ganar seguridad; el aviso deja la decisión a la persona\",\"fuente\":\".valmen/features/pruebas-por-nivel/feature.md:66; packages/engine/src/qa-agent.ts:170-183\",\"reversion\":\"Cambiar el aviso por un fail en suiteCompletaDelProyecto; los config.yaml ya escritos no cambian\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T05:25:42.398Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿valmen adopt escribe la clave full-suite-commands al adoptar?\",\"eleccion\":\"No en este ticket: la declaración se descubre por valmen doctor, que sugiere la clave cuando vale el comando por defecto\",\"alternativas\":[\"adopt escribe la clave comentada\",\"adopt la escribe con el comando detectado\"],\"criterio\":\"adopt solo escribe lo que comprueba en disco y su salida tiene pruebas existentes; la cadencia que usa la suite es de otro ticket\",\"fuente\":\"packages/adapter/src/adopt.ts:512-530; .valmen/features/pruebas-por-nivel/tickets.yaml:39-44\",\"reversion\":\"Agregar la clave a adopt en un ticket aparte\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T05:26:11.181Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T05:28:03.915Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:c1f9e62074527cf23b14d0613ece09c69e0a98adee0c2b4e725e30facc479c5a\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-FEATURE-CORE-SUITE-PROYECTO-20261109-plan-1\",\"receiptStateHash\":\"sha256:c0a7b54d7e54ef65eaa9f9f0eb549c176791f38ac02857767f8d44ac52c1debb\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T05:28:04.397Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:c1f9e62074527cf23b14d0613ece09c69e0a98adee0c2b4e725e30facc479c5a."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T05:28:04.397Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T05:29:39.418Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T05:31:12.315Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T05:31:13.400Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T05:32:33.284Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":197,\"borradas\":1,\"total\":198,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/config.ts\",\"packages/cli/src/setup.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/suite-completa.ts\",\"tests/suite-proyecto.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T05:59:39.632Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:02:33.382Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:37.737Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:00.925Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:01.969Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:24.685Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"D-001\",\"D-002\",\"D-003\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:05.140Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:05.419Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:05.717Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:05.923Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:06.145Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:06.349Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:06.552Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
