---
schema_version: 2
id: FEATURE-ADAPTER-AGENTS-CORTO-SUBAGENTE-20261129
title: valmen sync genera un AGENTS corto para subagentes
type: FEATURE
module: ADAPTER
workflow_status: awaiting_user_tests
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

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261130-001 del 2026-11-30 («Sí, delego (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Modo de trabajo: harness completo, porque cruza tres paquetes (adapter, cli, engine) y cambia lo proyectado para todo proyecto.
- Alcance: archivo proyectado `AGENTS.subagente.md`, su tope y su verificación, la cita en el brief, documentación y regeneración del archivo en este repositorio. Fuera de alcance: perfil de subagente sin herramientas de navegador ni la importación `@AGENTS.md` de `CLAUDE.md` (R-KCTX-002, S2), `valmen contexto` (otros tickets), cambiar el texto de `AGENTS.md`.
- Pasos ordenados:
  1. Pruebas primero, en rojo: archivo nuevo `tests/agents-subagente.test.ts` con una prueba por regla pedida (C1–C11) y regresiones de lo que se toca (C12–C13), sobre un laboratorio temporal con el patrón de `tests/agents-md-tamano.test.ts`; se observan en rojo antes de implementar (C1–C13).
  2. `packages/adapter/src/templates.ts`: constante `SUBAGENT_COMMANDS` (comando exacto y para qué sirve: `valmen resume`, `show --section`, `validate`, `transition`, `delegation start|advance`, `precheck`, `gate`, `secrets`, `agent-decision`) y `SUBAGENT_AGENTS_TITLE` (C1, C8).
  3. `packages/adapter/src/agents-size.ts`: `SUBAGENT_AGENTS_BUDGET_DEFAULT = 8000` y `readSubagentBudget(config)`, que lee `subagent-agents-budget` con `leerPresupuesto` (entero de al menos 1000; inválido falla nombrando la clave) y devuelve 8000 sin la clave (C3, C5).
  4. Archivo nuevo `packages/adapter/src/subagent-agents.ts`: `SUBAGENT_AGENTS_PATH = "AGENTS.subagente.md"` y `projectSubagentAgentsMd(model, budget)`, puro y determinista: cabecera `generatedHeader`, título, `RESPONSE_CONTRACT_TEMPLATE` (sin `AGENT_REPORT_RULE`: el informe lo fija el brief), una sección por archivo de reglas (estándares como «Estándares de <área>») con una viñeta por sección de la regla —título y primer párrafo en una línea, tope 240 caracteres—, la tabla `SUBAGENT_COMMANDS` y el puntero a `AGENTS.md` y `.valmen/rules/`. Escalera: si pasa del tope, solo títulos con puntero; devuelve `{ content, nivel }`. No incluye flujo, invariantes ni entrega, ni «Por qué» (C1, C2, C3, C4, C8).
  5. `packages/adapter/src/projection.ts`, `projectFiles`: agregar `{ path: SUBAGENT_AGENTS_PATH, content }` tras `AGENTS.md`, el campo `Projection.subagentAgentsMd` (medida con `measureAgentsMd`) y su aviso en `warnings` cuando supera el tope; exportar desde `index.ts` (C1, C4, C7).
  6. `packages/cli/src/commands.ts`, `syncProject`: con `--check`, además del contraste de bytes que ya cubre falta y edición a mano, fallar si `subagentAgentsMd.exceeded` con el mensaje de cuánto sobra y cómo bajarlo; sin `--check`, escribir el archivo, avisar y salir con 0; una línea de tamaño del corto junto a la de `AGENTS.md` (C6, C7, C13).
  7. `packages/engine/src/journey-brief.ts`: campo `contextoBase` (`SUBAGENT_AGENTS_PATH` si el archivo existe en el worktree o en la raíz, si no `null`) y, en `renderBriefDeSubagente`, una línea tras «Skills a cargar» que manda leer ese archivo y no `AGENTS.md` entero; sin archivo, el texto del brief no cambia (C9, C10).
  8. `tests/adapters.test.ts`, ayudante `rutas` (línea 367): excluir también `AGENTS.subagente.md`, porque esas pruebas listan solo archivos de runtime; es un cambio a propósito de una prueba existente, que este plan declara y que no cambia lo que afirman (C12).
  9. `docs/07-ADAPTADORES.md`: documentar el archivo, `subagent-agents-budget` y que `sync --check` lo exige; correr `valmen sync` en este repositorio para generar y versionar `AGENTS.subagente.md` (C11).
  10. Verificación: los comandos de cada criterio sobre sus archivos de prueba (no la suite completa), `valmen sync --check` y `valmen secrets`; contrato de pruebas en `## Pruebas`.
- Impactos declarados: sincronización: todo proyecto sincronizado recibe `AGENTS.subagente.md` en su próximo `valmen sync` y `valmen sync --check` falla hasta entonces; un cliente con harness anterior no lo tiene y el brief solo lo cita si existe. Sin migración, sin contenedores ni despliegue.
- Tamaño previsto: unas 600 líneas (unas 260 de producción y 340 de pruebas, documentación y regeneración), 13 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): `git revert` del commit del código, borrar `AGENTS.subagente.md` y correr `valmen sync` en cada proyecto; `.valmen/rules/` no cambia, la clave `subagent-agents-budget` es opcional y se ignora sin el código, y no hay datos que migrar.

## Criterios de aceptación

- [x] C1: `projectFiles` incluye `AGENTS.subagente.md` con la sección «Cómo se responde»
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C2: `AGENTS.subagente.md` lleva la tabla de comandos exactos sin las secciones de flujo, invariantes ni entrega de `AGENTS.md`
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C3: con un `AGENTS.md` de unos 50 KB, `AGENTS.subagente.md` pesa 8 000 B o menos por defecto
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C4: con un tope menor que las reglas reducidas, el archivo deja solo los títulos de las reglas con su puntero
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C5: `subagent-agents-budget` inválido falla con un mensaje que nombra la clave
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C6: `valmen sync --check` falla con el archivo ausente o editado a mano
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C7: `valmen sync --check` falla con un mensaje que dice cuántos bytes sobran cuando ni los títulos caben en el tope
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C8: cada comando de la tabla del archivo existe en la tabla de comandos de la CLI
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C9: el brief de subagente cita `AGENTS.subagente.md` cuando el archivo existe
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C10: el brief de subagente no cambia cuando el archivo no existe
      <!-- test: npx vitest run tests/agents-subagente.test.ts tests/brief-contexto-contenido.test.ts -->
- [x] C11: el `AGENTS.subagente.md` de este repositorio coincide con lo que proyecta `valmen sync`
      <!-- test: npx vitest run tests/agents-subagente.test.ts -->
- [x] C12: `AGENTS.md` y los archivos de runtime se proyectan igual que antes del cambio
      <!-- test: npx vitest run tests/adapters.test.ts tests/agents-md-tamano.test.ts tests/respuesta-agents-md.test.ts -->
- [x] C13: `valmen sync` sin `--check` sale con 0 aunque el corto pase del tope, con un aviso
      <!-- test: npx vitest run tests/agents-subagente.test.ts tests/sync-respaldo.test.ts -->

## Puntos

```json
[]
```

## Implementación

Modo: harness completo (plan aprobado por la delegación DEL-20261130-001).

Prueba primero: `tests/agents-subagente.test.ts` (21 pruebas, C1–C13) se escribió antes y se observó en rojo (20 de 21 fallaban; la restante era una regresión que ya pasaba).

Cambios:
- `packages/adapter/src/templates.ts`: `SUBAGENT_COMMANDS` (10 comandos exactos) y `SUBAGENT_AGENTS_TITLE`.
- `packages/adapter/src/agents-size.ts`: `SUBAGENT_AGENTS_BUDGET_DEFAULT` (8 000), `readSubagentBudget`, `describeSubagentAgentsSize` y `subagentAgentsWarning`.
- `packages/adapter/src/subagent-agents.ts` (nuevo): `SUBAGENT_AGENTS_PATH` y `projectSubagentAgentsMd(model, budget)` → `{ content, nivel }`, con la escalera completo → títulos.
- `packages/adapter/src/projection.ts`: el archivo tras `AGENTS.md`, `Projection.subagentAgentsMd` y su aviso en `warnings`; exportado desde `index.ts`.
- `packages/cli/src/commands.ts`: `sync --check` falla si el corto pasa del tope (bytes de más y cómo bajarlo); `sync` escribe, avisa y sale con 0; línea de tamaño del corto.
- `packages/engine/src/journey-brief.ts`: `contextoBase` y la línea «Contexto base» tras «Skills a cargar»; sin archivo, el brief no cambia.
- `tests/adapters.test.ts:367`: el ayudante `rutas` excluye también `AGENTS.subagente.md` (cambio a propósito declarado en el plan, paso 8).
- `docs/07-ADAPTADORES.md` y `AGENTS.subagente.md` regenerado con `valmen sync` (5 902 B de 8 000).

Decisión de implementación: la línea de tamaño del corto dice «tope», no «presupuesto», porque una prueba existente (`tests/agents-md-tamano.test.ts`, «no avisa si no hay presupuesto») exige que la salida de `sync` sin `agents-md-budget` no contenga esa palabra; no se editó esa prueba.

Nota de entorno: `npx valmen` resuelve a un `valmen` global; en el worktree se usó `node packages/cli/dist/main.js` tras `npm run build`.

## Pruebas

Directorio de ejecución: la raíz del worktree/repositorio. Requisitos: Node 24 y `npm run build` hecho (para la CLI de `dist`).

Comandos y resultado esperado (todos en verde):
- `npx vitest run tests/agents-subagente.test.ts` — 21 pruebas (C1–C9, C11).
- `npx vitest run tests/agents-subagente.test.ts tests/brief-contexto-contenido.test.ts` — 34 pruebas (C10).
- `npx vitest run tests/adapters.test.ts tests/agents-md-tamano.test.ts tests/respuesta-agents-md.test.ts` — 86 pruebas (C12).
- `npx vitest run tests/agents-subagente.test.ts tests/sync-respaldo.test.ts` — 33 pruebas (C13).
- `node packages/cli/dist/main.js sync --check` — «Archivos generados al día» y `AGENTS.subagente.md: 5 902 B … tope 8 000 B`.
- `node packages/cli/dist/main.js secrets` — sin secretos.

Validación manual: abrir `AGENTS.subagente.md` y comprobar que lleva «Cómo se responde», una viñeta por regla, la tabla de comandos y el puntero a `.valmen/rules/`.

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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T06:28:08.800Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-30",
    "at": "2026-11-30T06:30:13.575Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Sí, delego (Recomendado)\",\"planHash\":\"sha256:92ffd4d4eff3db1e9c6079d2166a511f1ab91b801cebbb0ddc84ec573da3700c\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-30",
    "at": "2026-11-30T06:30:13.993Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:92ffd4d4eff3db1e9c6079d2166a511f1ab91b801cebbb0ddc84ec573da3700c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-30",
    "at": "2026-11-30T06:30:13.993Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-30",
    "at": "2026-11-30T06:30:14.252Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-30",
    "at": "2026-11-30T06:38:03.104Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-30",
    "at": "2026-11-30T06:39:13.264Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":731,\"borradas\":4,\"total\":735,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"AGENTS.subagente.md\",\"docs/07-ADAPTADORES.md\",\"packages/adapter/src/agents-size.ts\",\"packages/adapter/src/index.ts\",\"packages/adapter/src/projection.ts\",\"packages/adapter/src/subagent-agents.ts\",\"packages/adapter/src/templates.ts\",\"packages/cli/src/commands.ts\",\"packages/engine/src/journey-brief.ts\",\"tests/adapters.test.ts\",\"tests/agents-subagente.test.ts\"]}"
  }
]
```
