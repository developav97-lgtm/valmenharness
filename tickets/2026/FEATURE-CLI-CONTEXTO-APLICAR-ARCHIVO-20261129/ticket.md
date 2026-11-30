---
schema_version: 2
id: FEATURE-CLI-CONTEXTO-APLICAR-ARCHIVO-20261129
title: valmen contexto --aplicar acorta el índice y archiva memorias sin borrar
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

# FEATURE-CLI-CONTEXTO-APLICAR-ARCHIVO-20261129

## Solicitud original

Parte del sprint: Lo que se apoya en el primer tramo. El perfil de subagente sin herramientas de navegador (con revisión humana aparte), valmen contexto --aplicar que archiva sin borrar, y el rol del orquestador en routing.yaml citado en el brief.
- R-KCTX-004: `valmen contexto --aplicar` DEBE acortar el índice y archivar sin borrar
Depende de: FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen contexto --aplicar` DEBE acortar el índice y archivar sin borrar
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen contexto --aplicar` hace efectiva la revisión que hoy solo muestra la vista previa (R-KCTX-003): mueve las memorias de corridas cerradas a `<memoria>/archivo/` con su ruta original anotada, quita sus entradas del índice y deja cada entrada restante en una línea corta (150 caracteres, `LINEA_CORTA_MAX`). Nunca borra un archivo. Sin `--aplicar` el comando no cambia.
- Usuario o rol afectado: la persona (PO) que mantiene la memoria de Claude Code de un proyecto, y toda sesión que carga `MEMORY.md` como contexto fijo.
- Comportamiento actual: `valmen contexto` mide y lista (largas, archivables) y termina con «Vista previa: no se cambió nada.» (`packages/cli/src/contexto.ts:75`); no hay forma de aplicar el resultado.
- Comportamiento esperado: con `--aplicar` el comando imprime primero la misma vista previa, y después escribe: (1) cada archivable se mueve a `archivo/` conservando su subruta, con una primera línea `<!-- archivado desde: <ruta original> el <fecha> -->` y el cuerpo intacto; (2) `MEMORY.md` se reescribe sin las entradas archivadas y con las largas acortadas, tras guardar su versión anterior en `archivo/MEMORY.antes-<fecha>.md`; (3) el informe dice qué se movió. Ante la duda (archivo ilegible, sin vínculo comprobable, ruta fuera de la memoria) se conserva. Repetirlo no cambia nada.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): capacidad ausente, no un defecto. `revisarIndice` ya clasifica (`packages/engine/src/contexto.ts:117-150`: `largas` por `LINEA_CORTA_MAX` en `:12` y `archivables` con el vínculo comprobable de D-001), pero ningún código escribe: el módulo declara que «la escritura de `--aplicar` llega aparte» (`packages/engine/src/contexto.ts:3-4`); la tabla no admite la bandera (`packages/cli/src/command-table.ts:230`, solo `--project`, `--memory-dir`, `--json`) y el CLI solo formatea (`packages/cli/src/contexto.ts:25-81`). Búsqueda en memoria (`valmen memory search`): sin antecedentes del tema; solo AP-001 (criterio compuesto bloquea el plan) aplica al armar criterios.
- Hipótesis pendientes: (H1) renombrar a `archivo/` dentro de la misma carpeta de memoria es atómico en el mismo volumen; si `archivo/` fuera otro punto de montaje (no en la ruta derivada) `rename` fallaría y se debe copiar y verificar antes de quitar el original, lo cual sería un borrado: se decide que ante ese error se conserva el original y se reporta (D-001 de este ticket). (H2) Claude Code podría volver a leer `MEMORY.md` mientras se reescribe: se escribe a un temporal en la misma carpeta y se renombra. (H3) Si una entrada apunta a una subcarpeta (una subcarpeta dentro de la memoria), se conserva la subruta bajo `archivo/`; no hay índices así en SaiOpenCloud conocidos, queda cubierto por una prueba.
- Consumidores afectados: solo `contextoCommand` (`packages/cli/src/contexto.ts`), el despacho (`packages/cli/src/main.ts:1668`, que no cambia: pasa `options.flags`), la tabla (`packages/cli/src/command-table.ts:230`, se agrega `--aplicar` a `booleanas`) y su línea en `USAGE` (`packages/cli/src/main.ts:261-263`). Las pruebas que cruzan tabla, `USAGE` y despacho (`tests/cli-tabla-comandos.test.ts`, `tests/cli-mensajes-coherencia.test.ts`) y `tests/contexto-vista-previa.test.ts` (10 casos) deben seguir en verde: son la regresión del comportamiento sin `--aplicar`.
- Archivos y flujo investigados: `packages/engine/src/contexto.ts` (clasificación pura sobre `memoryDir`, lee el cuerpo de cada memoria), `packages/cli/src/contexto.ts` (resuelve proyecto, memoria, arma el informe), `packages/cli/src/limpieza.ts:50-92` (patrón de vista previa y confirmación; `--confirm` se niega en sesión de agente), `tests/contexto-vista-previa.test.ts:1-100` (fixture de 100 entradas con 30 archivables, `home` temporal, `fotoDelArbol`), `.valmen/features/orquestacion-costos/spec/k1-contexto/spec.md` (R-KCTX-004). Flujo propuesto: medir y revisar como hoy → imprimir la vista previa → `aplicarRevision` en el motor (mueve, anota, reescribe el índice) → imprimir el resultado.
- Riesgos y compatibilidad: (1) PRIVACIDAD Y DATOS DE LA PERSONA: escribe en `~/.claude/projects/<proyecto>/memory` solo al correr el comando real y con `--aplicar` explícito; las pruebas usan un `home` temporal y jamás tocan `~/.claude` ni SaiOpenCloud (el worktree no corre el comando real). (2) Falso positivo de «cerrada» archivaría una memoria viva: lo cubre D-001 de la vista previa (vínculo comprobable) y el archivo queda recuperable, con su ruta original anotada. (3) Colisión de nombre en `archivo/`: se sufija `-2`, `-3`… en vez de sobrescribir. (4) Ruta de una entrada con `..` o absoluta: se ignora y se conserva (no se mueve nada fuera de la memoria). (5) Fallo a mitad: se mueven los archivos primero y el índice se reescribe al final de forma atómica; un fallo antes del índice deja el índice intacto, y como cada memoria movida ya no existe en su ruta, repetir `--aplicar` retoma sin pérdida (la entrada huérfana se conserva por «archivo ilegible»; se acepta). (6) Entradas largas: el corte conserva `- [título](archivo)` completo y recorta el gancho con «…»; si el prefijo solo ya pasa de 150 se deja tal cual (no se rompe un enlace). (7) Sesión de agente: no se agrega confirmación aparte porque la operación es reversible (nada se borra, el índice previo se guarda); queda como D-002 de este ticket.
- Impactos de sync, migración, Docker o despliegue: ninguno (modifica un comando del CLI y el módulo de contexto del motor; sin cambio de esquema del registro, sin tocar `valmen sync` ni proyecciones, sin contenedores ni despliegue).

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

- [ ] R-KCTX-004: `valmen contexto --aplicar` DEBE acortar el índice y archivar sin borrar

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
    "at": "2026-11-29T15:54:10.513Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T13:02:47.289Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué hace --aplicar si mover a archivo/ falla (otro volumen, permisos)?\",\"eleccion\":\"Conserva el original, no borra y reporta la memoria como no archivada\",\"alternativas\":[\"Copiar y borrar el original\"],\"criterio\":\"Nada se borra: opción conservadora y reversible\",\"fuente\":\".valmen/features/orquestacion-costos/spec/k1-contexto/spec.md:R-KCTX-004\",\"reversion\":\"Reintentar --aplicar; no hay nada que deshacer\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T13:02:47.831Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿--aplicar exige confirmación aparte o se niega en sesión de agente, como cleanup --confirm?\",\"eleccion\":\"No: la vista previa va antes en la misma salida y la operación es reversible (se mueve, no se borra; el índice previo se guarda)\",\"alternativas\":[\"Negarse en sesión de agente como cleanup --confirm\"],\"criterio\":\"Reversible; el pedido manda mostrar la vista previa antes, no confirmar\",\"fuente\":\"packages/cli/src/limpieza.ts:56-66\",\"reversion\":\"Agregar la negativa por variableDeSesionDeAgente en packages/cli/src/contexto.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T13:02:52.382Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
