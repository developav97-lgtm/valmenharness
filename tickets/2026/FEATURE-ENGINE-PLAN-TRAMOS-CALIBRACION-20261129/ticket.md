---
schema_version: 2
id: FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129
title: Plan de tramos calibrado con fases.jsonl, con duración, costo y --json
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

# FEATURE-ENGINE-PLAN-TRAMOS-CALIBRACION-20261129

## Solicitud original

Parte del sprint: El plan de tramos se calibra con fases.jsonl y muestra la duración y el costo estimados, con salida --json. El relevo se vuelve un comando que escribe y lee el estado del tramo desde el registro.
- R-TRAMO-003: La estimación DEBE calibrarse con `fases.jsonl` cuando hay datos
- R-TRAMO-004: El plan de tramos DEBE listar por tramo sus tickets, su duración y su costo estimados, y DEBERÍA ofrecer `--json`
Depende de: FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La estimación DEBE calibrarse con `fases.jsonl` cuando hay datos El plan de tramos DEBE listar por tramo sus tickets, su duración y su costo estimados, y DEBERÍA ofrecer `--json`
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: completar `valmen journey plan --project <id> --feature <slug> --tramos` (hecho en FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129) con R-TRAMO-003 y R-TRAMO-004: la estimación por ticket se calibra por tipo con lo medido en `.valmen/journeys/fases.jsonl` (sin datos del tipo, valor por defecto declarado y marcado «no calibrado»); cada tramo muestra sus tickets, su duración y su costo estimados; `--json` imprime el plan como JSON; y el plan se guarda en `.valmen/journeys/<JOR>/tramos.json`. Fuera: que el relevo o la vista lean `tramos.json` (el relevo hoy recalcula el plan, `packages/engine/src/journey-relevo.ts:301`), y la medición del consumo del orquestador (R-CONS-001, ticket FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129).
- Usuario o rol afectado: el PO o la sesión administradora que planea una feature grande antes de lanzar los tramos, y el relevo y la vista que leerán `tramos.json`.
- Comportamiento actual: `--tramos` estima 25 000 tokens por ticket para todos (`packages/engine/src/journey-tramos.ts:18`, usado en `:301`), no muestra duración ni costo, imprime solo texto con la última línea «Estimación sin calibrar…» (`journey-tramos.ts:306-321`), no acepta `--json` (`packages/cli/src/commands.ts:4580-4602`) y no escribe nada (prueba `tests/journey-tramos.test.ts:267-275`).
- Comportamiento esperado: con filas medidas de un tipo en `fases.jsonl`, los tickets de ese tipo se estiman con lo medido; un tipo sin filas usa el valor por defecto y la salida nombra los tramos estimados sin calibración; cada línea «Tramo N: …» conserva su prefijo y suma la duración y el costo estimados; `--json` devuelve cada tramo con tickets, olas, tokens, duración, costo y calibración; y con la jornada indicada el mismo JSON queda en `.valmen/journeys/<JOR>/tramos.json`. Sin `--tramos`, `journey plan` no cambia.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): capacidad que falta, comprobada leyendo el código del worktree. (1) La estimación es una constante única: `TOKENS_POR_TICKET_POR_DEFECTO = 25000` (`packages/engine/src/journey-tramos.ts:18`) entra como `tokensPorTicket` en `partirEnTramos` (`journey-tramos.ts:91-96`, `:206`, `:255`) y `planDeTramosDeFeature` la pasa fija (`journey-tramos.ts:301`); `Tramo` no tiene duración ni costo (`journey-tramos.ts:39-44`). (2) `fases.jsonl` **no guarda tokens ni líneas**: la fila `journey-phase` trae `ticketId`, `fase`, `duracionMs`, `costeUsd` y `medicion` (`packages/engine/src/journey-phases.ts:33-61`, leída por `leerFases` en `:131`); la fila `journey-phase-transcript` solo guarda la referencia a la transcripción del subagente (`packages/engine/src/phase-transcripts.ts:10-11,27`), cuyos números quedan en `## Consumo de IA` del ticket (`input_tokens`, `output_tokens`, `total_tokens`, `estimated_cost_usd`; lector `readTicket` en `packages/engine/src/tickets.ts:254`). (3) En el registro real hay 80 filas `journey-phase` (99 de FEATURE, 12 de IMPROVEMENT, 10 de BUGFIX contando marcas); `costeUsd` es `null` en todas y solo 24 son `medida` (comprobado con un recorrido de `.valmen/journeys/fases.jsonl`). (4) El tipo sale del frontmatter `type` del ticket; las líneas previstas, de `- Tamaño previsto:` (parser privado `lineasPrevistas`, `packages/engine/src/revision-previa.ts:160`) o de `estimated_lines`/`estimated_criteria` del grafo (`packages/core/src/feature.ts:211-215`). (5) Ya existe una mediana por tipo para costos de cierres (`packages/engine/src/budget.ts:262` privada, `learnTypicalCosts` en `:277`), sobre `estimated_cost_usd`. (6) `--tramos` solo admite los tres topes y devuelve `.texto` (`packages/cli/src/commands.ts:4580-4602`); la ayuda está en `packages/cli/src/main.ts:290`. (7) La carpeta `.valmen/journeys/<JOR>/` ya la usa el relevo (`journey-relevo.ts:150-151`) con `atomicWrite` (`:403`) y valida la jornada con `JOURNEY_ID_RE` y `readJourneys` (`:116-123`).
- Hipótesis pendientes: (H1) Qué «tokens» calibra R-TRAMO-003. Los medidos son de los subagentes: en tickets cerrados con transcripción, `input_tokens + output_tokens` ronda 120 k–190 k por fase y `total_tokens` (con caché leída) 1,6 M–15 M por ticket (p. ej. FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113, `## Consumo de IA`). Usarlos contra el tope de 350 k dejaría un ticket por tramo, y el tope protege el contexto de la sesión orquestadora (`.valmen/features/orquestacion-tramos/feature.md:14`), cuyo consumo aún no se mide (`docs/propuesta-orquestacion-tramos-20261129.md:96`). Propuesta para el plan, a registrar con `valmen agent-decision`: los tokens del tope siguen siendo los del orquestador por ticket (valor por defecto, marcado sin calibrar hasta que exista R-CONS-001), y el costo del tramo son los tokens de subagentes (entrada + salida, sin la caché leída) y los USD cuando el registro los trae, calibrados por tipo. (H2) Cómo se calibra «por línea y por criterio»: mediana por tipo del valor medido dividido por las líneas previstas del ticket medido, aplicada a `estimated_lines` del ticket a estimar; si falta la línea, la misma razón por criterio; un ticket medido sin ninguno de los dos no entra en la muestra. (H3) Qué es «hay datos»: al menos una fila `journey-phase` con `medicion: "medida"` y `duracionMs > 0` de un ticket de ese tipo cuyo archivo existe. (H4) De qué jornada es `<JOR>`: `--tramos` hoy no escribe y la prueba `tests/journey-tramos.test.ts:267-275` exige que el proyecto quede igual; se propone una bandera `--journey <JOR>` que, solo cuando está, escribe `tramos.json` en esa jornada ya existente, para no cambiar el comportamiento que describe esa prueba.
- Consumidores afectados: `journeyPlanCommand` (`packages/cli/src/commands.ts:4580-4602`) y su ayuda (`packages/cli/src/main.ts:290`); `planDeTramosDeFeature` y `renderPlanDeTramos` (`packages/engine/src/journey-tramos.ts:269,306`); el relevo, que llama a `planDeTramosDeFeature` y copia solo `tickets`, `olas`, `tokens` y `sprints` de cada tramo (`packages/engine/src/journey-relevo.ts:99-108,301-330`), así que los campos nuevos no cambian su `tramo-N.json`; las pruebas `tests/journey-tramos.test.ts` (parser de línea `:197` sobre el prefijo «Tramo N: X tickets, Y olas, Z tokens», `partirEnTramos` con `tokensPorTicket` en `:58-62`, C14 en `:267-275`) y las de relevo (`tests/journey-relevo.test.ts`, topes en `:45`); la herramienta MCP `armar_jornada` no se toca.
- Archivos y flujo investigados: `packages/cli/src/commands.ts:4565-4640` → `packages/engine/src/journey-tramos.ts:1-321` → `packages/engine/src/journey-phases.ts:33-131` y `packages/engine/src/phase-transcripts.ts:1-40`; `packages/engine/src/tickets.ts:254`; `packages/engine/src/budget.ts:236-330`; `packages/engine/src/revision-previa.ts:157-167`; `packages/core/src/feature.ts:200-216`; `packages/engine/src/journey-relevo.ts:95-151,290-330,380-405`; `tests/journey-tramos.test.ts:190-275`; `.valmen/features/orquestacion-tramos/spec/t1-plan/spec.md` (nombra `packages/engine/src/fases.ts`, que no existe: el módulo real es `journey-phases.ts`); `.valmen/features/orquestacion-tramos/spec/t4-consumo/spec.md`. Memoria consultada (`valmen memory search`): sin precedente de calibración de tramos; AP-003, AP-009, AP-012 a AP-014 tratan otros temas.
- Riesgos y compatibilidad: (R1) La prueba C14 existente (`tests/journey-tramos.test.ts:267-275`) exige que `--tramos` no escriba nada: escribir `tramos.json` sin opt-in la rompería; con `--journey` opcional se conserva. (R2) El prefijo de la línea de tramo lo parsea `tests/journey-tramos.test.ts:197`: duración y costo se añaden después de «Z tokens estimados», sin reordenar. (R3) `partirEnTramos` lo llaman las pruebas con `tokensPorTicket` numérico: la estimación por ticket entra como parámetro opcional y el valor uniforme queda de respaldo. (R4) Con pocos datos (24 filas medidas, `costeUsd` siempre `null`) la calibración será casi toda «no calibrada»: la salida debe decirlo, no inventar números (USD `null`, no cero). (R5) Leer el ticket de cada medido cuesta un `readTicket` por ticket de la muestra: acotado al registro local, sin red. (R6) `fases.jsonl` es append-only y solo se lee.
- Impactos de sync, migración, Docker o despliegue: ninguno; es lectura de `fases.jsonl` y de tickets, una bandera del CLI y un archivo derivado en `.valmen/journeys/<JOR>/`, sin sincronización, migraciones, contenedores ni despliegue.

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

- [ ] R-TRAMO-003: La estimación DEBE calibrarse con `fases.jsonl` cuando hay datos
- [ ] R-TRAMO-004: El plan de tramos DEBE listar por tramo sus tickets, su duración y su costo estimados, y DEBERÍA ofrecer `--json`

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
    "at": "2026-11-29T15:48:25.972Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T16:39:40.717Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
