---
schema_version: 2
id: FEATURE-ADAPTER-AGENTS-CORTO-SUBAGENTE-20261129
title: valmen sync genera un AGENTS corto para subagentes
type: FEATURE
module: ADAPTER
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ADAPTER-AGENTS-CORTO-SUBAGENTE-20261129

## Solicitud original

Parte del sprint: Contexto base y cupo. valmen sync genera el AGENTS corto, valmen contexto mide en vista previa, el brief arranca con un prefijo estable, el plan y el brief del tramo cuentan solo la dependencia integrada, y las reservas de worktree muertas se liberan solas.
- R-KCTX-001: `valmen sync` DEBE generar un AGENTS corto para subagentes
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen sync` DEBE generar un AGENTS corto para subagentes
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen sync` proyecta, además de `AGENTS.md`, un segundo archivo corto, `AGENTS.subagente.md` en la raíz, para los subagentes de la corrida orquestada (R-KCTX-001). Lleva el contrato de respuesta, las reglas del proyecto reducidas por área y una tabla de comandos exactos; no repite lo que el brief del subagente ya trae. Su tamaño tiene un tope declarado (8 000 B por defecto, clave `subagent-agents-budget` de `.valmen/config.yaml`) que `sync --check` verifica, y el brief lo cita en lugar de `AGENTS.md`.
- Usuario o rol afectado: el orquestador y cada subagente que lanza (pagan el contexto fijo de cada sesión); el PO que mide el costo de la corrida. Todo proyecto con el harness recibe un archivo nuevo en el próximo `valmen sync`.
- Comportamiento actual: `projectFiles` proyecta un solo documento para agentes, `AGENTS.md` (24 696 B en este repositorio, 54 KB en SaiOpenCloud), y el brief no lo cita ni ofrece alternativa; el subagente carga el entero vía `CLAUDE.md` (`@AGENTS.md`). El tope existente (`agents-md-budget`) solo avisa y solo aplica a `AGENTS.md`.
- Comportamiento esperado: tras `valmen sync` existe `AGENTS.subagente.md` por debajo del tope; `valmen sync --check` falla si falta, está desactualizado o supera el tope; `valmen journey brief` dice que el contexto base del subagente es ese archivo cuando existe.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto. `projectFiles` arma la lista con un solo documento de agentes (`packages/adapter/src/projection.ts:215-223`, `{ path: "AGENTS.md", ... }`) y `projectAgentsMd` compone siempre contrato, todas las reglas, flujo, invariantes y entrega (`packages/adapter/src/project.ts:158-213`); no hay variante corta ni su tope (`packages/adapter/src/agents-size.ts:63-65` solo lee `agents-md-budget`). El brief no menciona `AGENTS.md` (`packages/engine/src/journey-brief.ts:182-300`); solo los prompts de los ejecutores lo piden (`packages/engine/src/journey-preparation.ts:91`, `packages/engine/src/autonomous-run.ts:236`).
- Hipótesis pendientes: (1) `CLAUDE.md` importa `@AGENTS.md` (`packages/adapter/src/claude-code.ts:297`), así que un subagente de Claude Code sigue cargando el `AGENTS.md` entero aunque el brief cite el corto; el ahorro real exige además un perfil de subagente que no cargue ese import, que es R-KCTX-002 (SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129, S2, depende de este ticket). Este ticket entrega el archivo, el tope y la cita; no mide el ahorro de contexto. (2) El brief fija el informe final en 8 líneas y `AGENT_REPORT_RULE` dice diez (`packages/adapter/src/templates.ts:208`): por eso el corto no la incluye y deja el informe al brief.
- Consumidores afectados: `projectFiles` en la CLI (`packages/cli/src/commands.ts:1017,1073`: sync, `--check` y `--dry-run`), el servidor (`packages/server/src/config.ts:288,335`, compara todos los archivos proyectados), `packages/engine/src/worktree.ts:152` (busca por ruta, no le afecta), `packages/engine/src/journey-brief.ts` (la cita) y las pruebas que enumeran lo proyectado: `tests/adapters.test.ts:362-395` (el ayudante `rutas` solo excluye `AGENTS.md` y los `toEqual` sobre la lista exacta de archivos fallarían con un archivo raíz más) y `tests/dogfooding-registro.test.ts:61-66` (exige que lo proyectado coincida con el disco: el repositorio debe regenerar y versionar el archivo nuevo). `tests/brief-contexto-contenido.test.ts` y `tests/agents-md-tamano.test.ts` fijan el brief y el documento actuales y no cambian.
- Archivos y flujo investigados: `packages/adapter/src/projection.ts` (proyección, avisos, `Projection`), `project.ts` (`projectAgentsMd`, `readRules`), `rule-projection.ts` (`routedRules`, `isStandardRule`), `agents-size.ts` (`measureAgentsMd`, `leerPresupuesto`), `templates.ts` (`RESPONSE_CONTRACT_TEMPLATE`, `generatedHeader`), `claude-code.ts`, `packages/cli/src/commands.ts:962-1215` (`syncProject`: `--check` compara bytes, `--dry-run`), `journey-brief.ts`. Medido en este repositorio: contrato 1 297 B; `estandares-proceso` 11 076 B (6 956 B sin «Por qué»), `proyecto` 1 897 B, `stack` 566 B; las reglas completas rebasan 8 000 B y hay que reducirlas por área (SaiOpenCloud: 18 estándares de presentación, 12 KB). Memoria: `buscar_memoria` no devolvió un caso resuelto igual; el antecedente de forma es R-RESP-001/005 (`tests/agents-md-tamano.test.ts`, `tests/respuesta-agents-md.test.ts`), cuyo patrón de pruebas se reutiliza.
- Riesgos y compatibilidad: (a) un proyecto con `runtimes` declarados recibe igualmente el archivo raíz, como `AGENTS.md`; (b) el tope duro con `--check` puede dejar el proyecto en rojo sin que `sync` lo arregle si contrato y tabla ya pasan del tope: la reducción se degrada de forma determinista (primer párrafo de cada regla, luego solo títulos) antes de fallar, y el mensaje dice cuánto sobra; (c) cambia lo proyectado para todo proyecto: `sync --check` marca el archivo como faltante hasta correr `valmen sync`; (d) la cita del brief solo aparece si el archivo existe, así que un proyecto sin sincronizar no cambia; (e) `journey-brief.ts` lo toca también FEATURE-ENGINE-BRIEF-PREFIJO-ESTABLE-20261129 (mismo sprint): aquí es un campo del brief y una línea de `renderBriefDeSubagente`, con riesgo de conflicto menor que resuelve el orquestador al integrar; (f) la tabla de comandos puede divergir del CLI: una prueba la cruza con `packages/cli/src/command-table.ts`.
- Impactos de sync, migración, Docker o despliegue: sync sí, porque cambia la proyección de todo proyecto (archivo nuevo, `valmen sync --check` en rojo hasta sincronizar; un proyecto con harness anterior no lo tiene y el brief no lo cita); sin migración, sin Docker, sin despliegue.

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

- [ ] R-KCTX-001: `valmen sync` DEBE generar un AGENTS corto para subagentes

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
    "at": "2026-11-29T15:54:09.048Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:03.903Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde vive el AGENTS corto y qué tope aplica?\",\"eleccion\":\"AGENTS.subagente.md en la raíz, siempre proyectado; tope subagent-agents-budget (8000 B por defecto, mínimo 1000); sync escribe y avisa, sync --check falla si lo supera\",\"alternativas\":[\"Dentro de .claude/ solo para runtime claude\",\"Sobrescribir AGENTS.md con la versión corta\"],\"criterio\":\"El spec pide el tope verificado por sync --check; la raíz sirve a todo runtime como AGENTS.md y no rompe la importación de CLAUDE.md; sync no bloquea la escritura, como agents-md-budget\",\"fuente\":\".valmen/features/orquestacion-costos/spec/k1-contexto/spec.md:R-KCTX-001; packages/adapter/src/agents-size.ts:63\",\"reversion\":\"Quitar la entrada de projectFiles y borrar el archivo; la clave de config es opcional\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:04.652Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué reglas lleva el AGENTS corto si no hay una versión por ticket?\",\"eleccion\":\"Todas las áreas, reducidas de forma determinista: título más primer párrafo recortado; si pasa del tope, solo títulos con puntero a .valmen/rules; el brief nombra el área a leer completa\",\"alternativas\":[\"Un archivo corto por área\",\"Solo las reglas de proceso\"],\"criterio\":\"Un archivo proyectado no puede depender del ticket; un archivo por área multiplica lo que sync escribe y verifica; la escalera mantiene el tope sin editar las reglas fuente\",\"fuente\":\"packages/adapter/src/rule-projection.ts:1-30; medida en el diagnóstico\",\"reversion\":\"Cambiar la reducción en el módulo nuevo; .valmen/rules no se toca\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:07.738Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
