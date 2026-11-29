---
schema_version: 2
id: FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129
title: journey plan --tramos parte la feature en tramos dentro del presupuesto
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
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129

## Solicitud original

Parte del sprint: Base independiente. `journey plan --tramos` parte la feature sin romper dependencias, el registro acepta el consumo del orquestador como dato aparte y el worktree se retira al integrar, con `worktree prune` en vista previa.
- R-TRAMO-001: `journey plan --tramos` DEBE partir la feature en tramos que caben en un presupuesto
- R-TRAMO-002: Los cortes NO DEBEN romper una dependencia ni separar tickets que comparten archivos
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `journey plan --tramos` DEBE partir la feature en tramos que caben en un presupuesto Los cortes NO DEBEN romper una dependencia ni separar tickets que comparten archivos
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: una bandera nueva `--tramos` en `valmen journey plan --project <id> --feature <slug>` que parte los tickets pendientes de la feature en tramos (una sesión orquestadora cada uno) dentro de un presupuesto de tickets, olas y tokens estimados, con `--max-tickets` (12), `--max-olas` (3) y `--max-tokens` (350 000) para cambiar los topes. Cubre R-TRAMO-001 y R-TRAMO-002. La calibración con `fases.jsonl`, la duración y el costo por tramo, `--json` y el archivo `.valmen/journeys/<JOR>/tramos.json` (R-TRAMO-003 y R-TRAMO-004) son de FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129, que depende de este.
- Usuario o rol afectado: el PO o la sesión administradora que lanza una feature grande en corrida orquestada y necesita saber cuántas sesiones orquestadoras hacen falta y qué tickets lleva cada una.
- Comportamiento actual: `journey plan` solo arma y escribe la jornada del día (`packages/engine/src/journey-plan.ts:114` `armarJornada`), con un tope plano `--max` que corta la lista ordenada (`journey-plan.ts:209-210`) sin mirar olas, tokens, sprints ni archivos compartidos; no existe `--tramos` (`packages/cli/src/commands.ts:4567-4626`, ayuda en `packages/cli/src/main.ts:286`).
- Comportamiento esperado: con `--tramos` la salida dice «<slug>: N tickets → M tramos» y lista por tramo sus tickets; ningún tramo pasa de ninguno de los tres topes (se cierra al llegar al primero); ningún ticket queda en un tramo anterior a una de sus `depends_on`; dos tickets que declaran el mismo archivo en `affected_files` quedan en el mismo tramo; un sprint no se corta salvo que pase el tope, y si se corta la salida lo avisa. Sin `--tramos`, `journey plan` se comporta igual que hoy.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto; comprobado leyendo el código del worktree. (1) `journeyPlanCommand` (`packages/cli/src/commands.ts:4567`) solo reconoce `--project`, `--feature`, `--tickets`, `--max` y `--to` y siempre llama a `armarJornada`, que **escribe** la jornada (`packages/engine/src/journey-plan.ts:248-249`); no hay ningún camino de solo lectura ni la palabra «tramo» en el motor. (2) El orden de la feature ya existe: `ordenDelGrafo` (`packages/engine/src/delegation.ts:294-320`) devuelve los tickets de `tickets.yaml` en orden topológico y falla ante un ciclo; no agrupa por sprint ni por archivo. (3) El sprint de cada ticket lo da `NormalizedTicket.sprint` (`packages/core/src/feature.ts:206-216`), que también trae `estimatedLines` y `estimatedCriteria`; `readDecomposition` (`packages/engine/src/materialize.ts:223`) lo lee. (4) `affected_files` **no** está en `tickets.yaml`: solo existe en `Puntos[].affected_files` del ticket, y `declaredFunctionalFiles` (`packages/engine/src/references.ts:177`) ya lo canoniza y expande carpetas (commit 7f1be3eb); `planAutonomousCollisions` (`packages/engine/src/autonomous-collisions.ts:70`) lo usa para colisiones de lote, no para tramos. (5) La «ola» la calcula hoy `calcularOlaDeJornada` (`packages/engine/src/journey-wave.ts:268`) en vivo sobre una jornada ya escrita, y el tope de simultáneos sale de `topeDeLaOla` (`journey-wave.ts:65`, 3 por defecto, 2 con menos de 16 GiB, o `autonomous.limits.max-concurrent`). (6) No hay estimación de tokens por ticket en el motor: `fases.jsonl` (`packages/engine/src/journey-phases.ts:33-73`) guarda duración y coste por fase, y su uso para calibrar es del ticket hermano.
- Hipótesis pendientes: (H1) Contar olas de un tramo como niveles de dependencia dentro del tramo, cada nivel partido por el tope de `topeDeLaOla`; se fija en el plan con una prueba determinista que inyecta el tope. (H2) Un grupo de tickets que comparten archivos se trata como un nodo: si sus dependencias cruzan con otro grupo en ambos sentidos se funden; si el grupo solo pasa el tope, va solo en su tramo y la salida lo avisa (no se puede partir sin romper R-TRAMO-002). (H3) El valor por defecto de tokens por ticket (constante declarada, sin calibrar) se fija en el plan; con 12 tickets debe quedar bajo 350 000 para que el escenario de 53 tickets lo decida el tope de tickets.
- Consumidores afectados: `journeyPlanCommand` (`packages/cli/src/commands.ts:4567`) y su ayuda (`packages/cli/src/main.ts:286`); la herramienta MCP `armar_jornada` (`packages/mcp/src/tools.ts:2824`) usa `armarJornada` y no cambia; las pruebas existentes de `armarJornada` (`tests/jornada-topes.test.ts`, `tests/jornada-preparacion.test.ts`) no se tocan. El ticket hermano FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129 y FEATURE-ENGINE-RELEVO-TRAMO-20261129 consumirán la función pura nueva.
- Archivos y flujo investigados: `packages/cli/src/commands.ts:4567-4626` → `packages/engine/src/journey-plan.ts:114-272` → `packages/engine/src/delegation.ts:294` → `packages/engine/src/materialize.ts:223`; `packages/core/src/feature.ts:206`; `packages/engine/src/references.ts:177`; `packages/engine/src/autonomous-collisions.ts:70`; `packages/engine/src/journey-wave.ts:65,268`; `packages/engine/src/sprint-cierre.ts:50`; `packages/engine/src/journey-phases.ts:33-73`; `.valmen/features/orquestacion-tramos/spec/t1-plan/spec.md`. Memoria consultada (`buscar_memoria`): sin precedente de tramos; FEATURE-CLI-PRESUPUESTO-SKILLS-20261010 y SECURITY-ENGINE-PARADA-SEGURA-20260926 tratan otros presupuestos.
- Riesgos y compatibilidad: (R1) `--tramos` no debe escribir la jornada ni avisar: es una vista previa de solo lectura, así que no altera el registro de jornadas; el archivo `tramos.json` queda para el ticket hermano. (R2) Tickets materializados sin `Puntos` (todos en `intake` al planear) no declaran archivos: no se agrupan por archivo, porque no hay evidencia de que compartan; la dependencia sí se respeta siempre (decisión registrada con `valmen agent-decision`). (R3) Los tickets cerrados se omiten igual que en `armarJornada` (`journey-plan.ts:154`). (R4) Sin `--tramos` el comando no cambia: se cubre con una prueba de regresión del comando.
- Impactos de sync, migración, Docker o despliegue: ninguno; es una bandera de solo lectura del CLI y una función pura del motor, sin sincronización, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código del motor y del CLI y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisiones del agente: D-001 los archivos salen de `Puntos[].affected_files` vía `declaredFunctionalFiles` (`packages/engine/src/references.ts:177`); D-002 `--tramos` es vista previa de solo lectura y `tramos.json` es del ticket de calibración.
- Modo: harness completo (funcionalidad nueva que toca motor y CLI, parte de la feature orquestacion-tramos).
- Alcance: R-TRAMO-001 y R-TRAMO-002. Fuera de alcance: calibración con `fases.jsonl`, duración y costo por tramo, `--json` y `tramos.json` (FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129).
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/journey-tramos.test.ts` con un caso por criterio C1–C16 (función pura con grafos sintéticos y el comando sobre un proyecto de prueba armado con `writeFixtureTicket` como en `tests/jornada-topes.test.ts`), y observarlas fallar con `npx vitest run tests/journey-tramos.test.ts`. (C1–C16)
  2. Crear `packages/engine/src/journey-tramos.ts` con la función pura `partirEnTramos({ tickets: {id, dependsOn, sprint, archivos}[], topes: {tickets, olas, tokens}, concurrencia, tokensPorTicket })`: (a) agrupa con unión-búsqueda los tickets que comparten un archivo; (b) condensa los grupos en nodos y funde los que forman ciclo por dependencias cruzadas; (c) ordena los nodos topológicamente, desempatando por el orden de sprint del grafo; (d) empaqueta en orden: un bloque de sprint que cabe en el resto del tramo entra entero, uno que no cabe abre tramo nuevo, uno que no cabe ni en un tramo vacío se corta nodo a nodo y deja un aviso «el sprint <S> se corta entre los tramos <a> y <b>»; un nodo que solo pasa el tope va solo en su tramo con aviso. Cada tramo se cierra al llegar al primero de los tres topes. Las olas de un tramo son sus niveles de dependencia internos, cada uno partido por `concurrencia`; los tokens, `tokensPorTicket` por ticket con la constante `TOKENS_POR_TICKET_POR_DEFECTO = 25000` (sin calibrar) y los topes por defecto `TOPES_DE_TRAMO_POR_DEFECTO = { tickets: 12, olas: 3, tokens: 350000 }`. (C2, C3, C4, C9, C10, C11, C12, C13)
  3. En el mismo archivo, `planDeTramosDeFeature(project, slug, opciones)`: lee el grafo con `ordenDelGrafo` (`packages/engine/src/delegation.ts:294`) y el sprint con `readDecomposition` (`packages/engine/src/materialize.ts:223`); omite los cerrados con `findTicket` + `parseTicket` como `armarJornada` (`packages/engine/src/journey-plan.ts:148-157`); toma los archivos con `declaredFunctionalFiles`; y `renderPlanDeTramos` escribe «<slug>: N tickets → M tramos», una línea por tramo con sus tickets, olas, tokens y sprints, y los avisos. No escribe nada en disco. Exportarlo desde `packages/engine/src/index.ts`. (C1, C14, C16)
  4. En `journeyPlanCommand` (`packages/cli/src/commands.ts:4567`): con `--tramos` exige `--feature`, valida `--max-tickets`, `--max-olas` y `--max-tokens` como enteros positivos (si no, código de esquema), toma la concurrencia de `topeDeLaOla({ root, memoriaTotal: totalmem() })` (`packages/engine/src/journey-wave.ts:65`), llama a `planDeTramosDeFeature` y devuelve su texto sin llamar a `armarJornada` ni avisar; sin `--tramos` el camino actual no cambia. Añadir la línea de `--tramos` a la ayuda de `packages/cli/src/main.ts:286`. (C1, C5, C6, C7, C8, C14, C15)
  5. Verde: correr `npx vitest run tests/journey-tramos.test.ts` hasta que pase y `npx tsc -b` sin errores; refactorizar con las pruebas en verde. (C1–C16)
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en `false`).
- Tamaño previsto: unas 600 líneas (230 de producción, 370 de pruebas), 16 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; `--tramos` no escribe en el registro ni en `.valmen/journeys/`, así que no deja datos que limpiar.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 R-TRAMO-001: con una feature de 53 tickets pendientes, `journey plan --tramos` imprime en su primera línea «<slug>: 53 tickets → N tramos»
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C2 R-TRAMO-001: con los topes por defecto ningún tramo lleva más de 12 tickets
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C3 R-TRAMO-001: con los topes por defecto ningún tramo pasa de 3 olas
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C4 R-TRAMO-001: con los topes por defecto ningún tramo pasa de 350 000 tokens estimados
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C5 R-TRAMO-001: `--max-tickets 5` deja todos los tramos en 5 tickets o menos
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C6 R-TRAMO-001: `--max-olas 1` deja todos los tramos en una ola
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C7 R-TRAMO-001: `--max-tokens 100000` deja todos los tramos en 100 000 tokens estimados o menos
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C8 R-TRAMO-001: un tope que no es entero positivo sale con el código de esquema
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C9 R-TRAMO-002: ningún ticket queda en un tramo anterior al de una de sus `depends_on`
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C10 R-TRAMO-002: dos tickets sin dependencia que declaran el mismo archivo en `affected_files` quedan en el mismo tramo
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C11 R-TRAMO-002: un sprint de 15 tickets con tope de 12 se reparte en dos tramos consecutivos
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C12 R-TRAMO-002: la salida avisa del corte del sprint que pasa el tope
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C13 R-TRAMO-002: un sprint que cabe en un tramo vacío pero no en el resto del actual abre un tramo nuevo sin cortarse
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C14 R-TRAMO-001: `journey plan --tramos` deja el registro de jornadas sin cambios
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C15 R-TRAMO-001: `journey plan` sin `--tramos` sigue escribiendo la jornada del día
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->
- [x] C16 R-TRAMO-001: los tickets cerrados de la feature no entran en ningún tramo
  <!-- test: npx vitest run tests/journey-tramos.test.ts -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/journey-tramos.ts` (nuevo): `partirEnTramos` (unión-búsqueda por archivo, fusión de ciclos con Tarjan, orden topológico por sprint, empaquetado por sprint con corte nodo a nodo y avisos), `planDeTramosDeFeature` y `renderPlanDeTramos`; exportado desde `packages/engine/src/index.ts`.
- `packages/cli/src/commands.ts` (`journeyPlanCommand`): rama `--tramos` con `--max-tickets`, `--max-olas` y `--max-tokens` validados como enteros positivos (código de esquema), concurrencia de `topeDeLaOla`; sin `--tramos` el camino no cambia.
- `packages/cli/src/command-table.ts` y `packages/cli/src/main.ts`: banderas declaradas (necesario para que el analizador acepte `--tramos` y los topes) y línea de ayuda. Fuera del plan literal pero imprescindible; sin efecto en otros comandos.
- Pruebas primero: `tests/journey-tramos.test.ts` observada en rojo (17 de 18 fallaban) y luego en verde (18 de 18).

## Pruebas

- Directorio: raíz del repositorio (worktree).
- Comando: `npx vitest run tests/journey-tramos.test.ts`
- Esperado: 18 pruebas en verde (C1–C16; C10 y C2–C4 con casos extra).
- Validación manual: ninguna; `--tramos` es de solo lectura.
- Entorno: Node 24, sin servicios.

- Resultado del PO: Apruebo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "commit:00728cac95eb02c44d2ed33ed1ee2e366e811676",
    "environment": "local, checkout principal: contrato de Pruebas, E2E por CLI y suite completa en 9aa86173",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Apruebo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.",
    "reference": "commit:9aa86173e5c29d6318efeab6cc7b3068f584a68d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log",
    "reference": "commit:903f39afa2b9f8440203ff8f9da43f331d3fcb7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores",
    "reference": "worktree:sha256:355165d29a15328055e4209f612d013232c91abe24595f9a41ac576a42c091ff",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-tramos.ts",
      "tests/journey-tramos.test.ts"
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
    "date": "2026-11-29",
    "technical_summary": "journey plan --tramos parte la feature en tramos dentro del presupuesto; detalle en Plan e Implementación del ticket",
    "functional_summary": "journey plan --tramos parte la feature en tramos dentro del presupuesto",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "none"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae50268941ebb2ee9",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae50268941ebb2ee9, leído de su transcripción. claude-opus-5-5: entrada 58, escritura de caché 141309, lectura de caché 2968094, salida 22349. El total incluye la caché leída.",
    "input_tokens": 141367,
    "output_tokens": 22349,
    "total_tokens": 3131810,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-ae50268941ebb2ee9",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a30a48dcdc5f5499f",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a30a48dcdc5f5499f, leído de su transcripción. claude-sonnet-5-5: entrada 62, escritura de caché 136980, lectura de caché 3340248, salida 24341. El total incluye la caché leída.",
    "input_tokens": 137042,
    "output_tokens": 24341,
    "total_tokens": 3501631,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-a30a48dcdc5f5499f",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 4 tickets (FEATURE-ENGINE-WORKTREE-RETIRO-INTEGRADO-20261129 ×108, FEATURE-ENGINE-RELEVO-TRAMO-20261129 ×93, FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129 ×63, BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129 ×22), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 108772790 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: orquestacion-tramos\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde",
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
    "date": "2026-11-29",
    "at": "2026-11-29T15:48:25.098Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T15:54:31.714Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde salen los affected_files para agrupar tickets en un tramo, si tickets.yaml no los declara?\",\"eleccion\":\"De Puntos[].affected_files de cada ticket materializado vía declaredFunctionalFiles; un ticket sin puntos no se agrupa por archivo\",\"alternativas\":[\"Agregar affected_files a tickets.yaml (cambio de esquema)\",\"Tratar a todo ticket sin declaración como colisión con todos\"],\"criterio\":\"Es la única declaración estructurada y canónica que ya usa el motor; no cambia el esquema y no inventa colisiones; la dependencia se respeta siempre\",\"fuente\":\"packages/engine/src/references.ts:177; packages/engine/src/autonomous-collisions.ts:5\",\"reversion\":\"Cambiar la fuente de archivos en la función de agrupación; no persiste nada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T15:54:32.250Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿--tramos escribe la jornada como journey plan sin la bandera?\",\"eleccion\":\"No: es vista previa de solo lectura; tramos.json es del ticket de calibración (R-TRAMO-004)\",\"alternativas\":[\"Escribir la jornada y además los tramos\"],\"criterio\":\"Opción conservadora y reversible: planear no es ejecutar; el reparto R-TRAMO-004 lo asigna al ticket hermano\",\"fuente\":\".valmen/features/orquestacion-tramos/tickets.yaml:72; packages/engine/src/journey-plan.ts:248\",\"reversion\":\"Agregar la escritura en el ticket hermano\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T15:54:37.302Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T15:55:24.537Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El diagnóstico identifica la causa con precisión: es una capacidad que falta, no un defecto. La respalda con referencias concretas de ruta y línea. Las hipótesis pendientes están separadas de los hechos comprobados.\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129-analysis-1\",\"receiptStateHash\":\"sha256:73271d8fcfa9aa48012f995d5dac66b03b5453b8159a262a61aa87a0a637cae8\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T15:57:08.318Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T15:59:32.797Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:2d4f28c0f13085cce627f76b78eaa4ecd4cc7f6e6eb39416109169521002169e\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129-plan-1\",\"receiptStateHash\":\"sha256:1a87385211bc6b05ab74ef56ae193d28c463eacf9b76ab2eb78bafd55499cbbf\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T15:59:49.251Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:2d4f28c0f13085cce627f76b78eaa4ecd4cc7f6e6eb39416109169521002169e."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T15:59:49.251Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T16:00:02.747Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T16:04:44.935Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T16:05:12.028Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Se acepta tocar packages/cli/src/command-table.ts, que no estaba en el plan?\",\"eleccion\":\"Sí: declarar --tramos y sus tres topes en la tabla de banderas de journey plan\",\"alternativas\":[\"Revertir y amendar el plan antes de integrar\"],\"criterio\":\"Sin la declaración el CLI rechaza las banderas que el plan pide; el cambio es mecánico y solo afecta a journey plan\",\"fuente\":\"DEL-20261129-001; packages/cli/src/command-table.ts:384\",\"reversion\":\"Revertir las líneas de journey plan en command-table.ts junto con el commit 804a0374\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T16:05:13.036Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":738,\"borradas\":2,\"total\":740,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/journey-tramos.ts\",\"tests/journey-tramos.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:49.704Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-005\",\"EVENT-007\",\"D-003\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T17:40:50.738Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:16.781Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:35.743Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:36.067Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:37.681Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:37.923Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:38.276Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:38.773Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:39.003Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:39.254Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:39.504Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:39.738Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
