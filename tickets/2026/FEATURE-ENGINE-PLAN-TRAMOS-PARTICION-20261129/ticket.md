---
schema_version: 2
id: FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129
title: journey plan --tramos parte la feature en tramos dentro del presupuesto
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

- [ ] R-TRAMO-001: `journey plan --tramos` DEBE partir la feature en tramos que caben en un presupuesto
- [ ] R-TRAMO-002: Los cortes NO DEBEN romper una dependencia ni separar tickets que comparten archivos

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
  }
]
```
