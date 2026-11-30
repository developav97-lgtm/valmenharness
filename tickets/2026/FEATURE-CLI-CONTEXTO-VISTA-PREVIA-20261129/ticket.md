---
schema_version: 2
id: FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129
title: valmen contexto mide el contexto fijo y revisa el índice de memoria
type: FEATURE
module: CLI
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

# FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129

## Solicitud original

Parte del sprint: Contexto base y cupo. valmen sync genera el AGENTS corto, valmen contexto mide en vista previa, el brief arranca con un prefijo estable, el plan y el brief del tramo cuentan solo la dependencia integrada, y las reservas de worktree muertas se liberan solas.
- R-KCTX-003: `valmen contexto` DEBE medir el contexto fijo y revisar el índice de memoria en vista previa
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen contexto` DEBE medir el contexto fijo y revisar el índice de memoria en vista previa
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un comando nuevo `valmen contexto [--project <id>] [--json]`, solo de lectura (vista previa). Mide los tokens estimados de cada archivo que una sesión de Claude Code carga siempre —`CLAUDE.md` por nivel (usuario, ancestros del proyecto, proyecto, local), `AGENTS.md` y el índice `MEMORY.md` del proyecto— y su total, y revisa el índice: señala las entradas que pasan de una línea corta y las memorias que parecen de una corrida cerrada, diciendo qué archivaría `--aplicar`. Fuera de este ticket: `--aplicar` (R-KCTX-004, ticket `FEATURE-CLI-CONTEXTO-APLICAR-*` del sprint S2) y el AGENTS corto (otro ticket de S1).
- Usuario o rol afectado: el PO y quien orquesta una corrida; mide cuánto contexto fijo paga cada sesión antes de acortarlo.
- Comportamiento actual: no existe `valmen contexto`. `valmen sync` solo mide `AGENTS.md` y skills contra un presupuesto (`packages/adapter/src/agents-size.ts:75`); nada mide `CLAUDE.md` ni `MEMORY.md`, que se cargan enteros en cada sesión y subagente.
- Comportamiento esperado: con un `MEMORY.md` de 100 entradas largas y 30 de corridas cerradas, `valmen contexto --project <id>` imprime los tokens por archivo y el total fijo, las entradas largas y las 30 memorias que `--aplicar` archivaría, y no cambia nada en disco (ni crea, ni mueve, ni escribe recibos). Código de salida 0 aunque haya hallazgos; los hallazgos son información, no fallo.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad ausente, no un defecto. No hay comando `contexto` en la tabla (`packages/cli/src/command-table.ts:230` lista `cleanup` y `worktree` como vecinos de solo-lectura/confirmación; ningún `contexto`) ni rama en el despacho (`packages/cli/src/main.ts:1664`). La estimación de tokens existe solo para AGENTS/skills: `Math.ceil(bytes / 4)` en `packages/adapter/src/agents-size.ts:78`, documentada como estimación comparable consigo misma (`:29-34`); se reutiliza esa misma regla para que los números de `sync` y de `contexto` coincidan.
- Hipótesis pendientes: (H1) el nombre de la carpeta de memoria de Claude Code es la ruta absoluta del proyecto con cada carácter no alfanumérico cambiado por `-` (visto con `/Users/juanandrade/Desktop/ValmenHarness` → `-Users-juanandrade-Desktop-ValmenHarness`); la regla para puntos o espacios en la ruta no está comprobada: el plan debe fijarla con fixtures y, si la carpeta calculada no existe, decirlo sin fallar y aceptar `--memory-dir <ruta>` como salida de emergencia. (H2) «Corrida cerrada» (supuesto conservador de `.valmen/features/orquestacion-costos/feature.md`, «Supuestos y decisiones pendientes»): una memoria cuenta como cerrada solo si su texto nombra una feature del registro con estado `complete` o una jornada del registro con `closedAt`; sin ese vínculo comprobable se conserva. La frase «cerrada el …» del índice NO basta por sí sola (no es comprobable contra el registro). (H3) «Línea corta» del índice: umbral de 150 caracteres por entrada, declarado como constante y ajustable con `context-index-line-max` en `.valmen/config.yaml` (el plan decide si se expone la clave o queda constante; lo irreversible no aplica porque es solo vista previa).
- Consumidores afectados: ninguno existente cambia de comportamiento. Se agregan: una rama `contexto` en `dispatch` (`packages/cli/src/main.ts:1664`), su entrada en la tabla (`packages/cli/src/command-table.ts:230`) y su línea en `USAGE` (`packages/cli/src/main.ts:260`); las pruebas que cruzan tabla, `USAGE` y despacho (`tests/cli-tabla-comandos.test.ts`, `tests/cli-mensajes-coherencia.test.ts`) deben seguir en verde con el comando nuevo. R-KCTX-004 (`--aplicar`, S2) reutilizará el mismo módulo de revisión: por eso la lógica pura vive en un módulo propio y el CLI solo formatea.
- Archivos y flujo investigados: `packages/cli/src/limpieza.ts` (patrón de comando con vista previa: `cleanupCommand(paths, flags, opciones)` devuelve `CommandResult`, `home`/`ahora` inyectables, `--json`), `packages/cli/src/main.ts:1664-1668` (despacho), `packages/cli/src/commands.ts:4433` (`proyectoDeLaOla`: `--project` o el `project-id` de `.valmen/config.yaml`; resuelve con `resolveAuthorizedProject`, `packages/engine/src/project-resolution.ts:36`), `packages/engine/src/features.ts:182` (`listFeatures` da `state` por feature), `packages/engine/src/journeys.ts:213` (`readJourneys` da `closedAt`), `packages/engine/src/transcript-usage.ts:198` (única otra lectura de `<home>/.claude/projects`, con `home` inyectable), `packages/adapter/src/agents-size.ts:75`. Flujo propuesto: resolver proyecto → ubicar archivos fijos bajo `home` y la raíz → medir → parsear el índice (líneas `- [título](archivo.md) — gancho`) → para cada entrada, leer su archivo y buscar slugs de features y ids de jornada → clasificar → imprimir.
- Riesgos y compatibilidad: (1) PRIVACIDAD Y SOLO LECTURA: leer `~/.claude` de la persona solo ocurre al correr el comando real; las pruebas usan un `home` temporal con fixtures y jamás tocan `~/.claude` ni SaiOpenCloud; una prueba comprueba que el árbol del `home` queda idéntico (hash de archivos) tras correr. (2) El informe no debe volcar el contenido de las memorias: solo rutas, tamaños, tokens y la primera parte de cada entrada larga. (3) Un `MEMORY.md` ausente o ilegible no es error: se reporta «sin índice de memoria» y se mide el resto. (4) Falso positivo de «cerrada» archivaría una memoria viva en S2: por eso H2 exige vínculo comprobable y ante la duda conserva. (5) La estimación es `bytes/4`, no un tokenizador: se muestra con `~`, como en `sync`. (6) Una sola constante de umbral y un solo módulo evitan que `--aplicar` y la vista previa discrepen.
- Impactos de sync, migración, Docker o despliegue: ninguno (comando nuevo de solo lectura; sin cambio de esquema del registro, sin tocar `valmen sync` ni proyecciones, sin contenedores ni despliegue).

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

- [ ] R-KCTX-003: `valmen contexto` DEBE medir el contexto fijo y revisar el índice de memoria en vista previa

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
    "at": "2026-11-29T15:54:09.323Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T06:22:06.435Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
