---
schema_version: 2
id: DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129
title: Skill corrida-orquestada con tramos hermanos lanzados por la administradora
type: DOCS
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
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129

## Solicitud original

Parte del sprint: Al cerrar un tramo se registra el consumo del orquestador, el relevo y el cierre de jornada retiran solos los worktrees integrados, y la skill manda lanzar los tramos como hermanos.
- R-HERM-001: La skill DEBE mandar que la sesión administradora lance cada tramo y que un tramo NO DEBE lanzar a otro
- R-HERM-002: La administradora DEBE recibir solo el resumen corto de cada tramo
- R-HERM-003: El relevo por contexto DEBE usar el comando, no un archivo a mano
Depende de: FEATURE-ENGINE-RELEVO-TRAMO-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La skill DEBE mandar que la sesión administradora lance cada tramo y que un tramo NO DEBE lanzar a otro La administradora DEBE recibir solo el resumen corto de cada tramo El relevo por contexto DEBE usar el comando, no un archivo a mano
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: texto de la skill `corrida-orquestada` en su fuente del catálogo (`skills/corrida-orquestada/SKILL.md` y `skills/corrida-orquestada/referencias/relevo-y-retomar.md`) y su copia instalada en `.valmen/skills/corrida-orquestada/` por `valmen sync`. Sin código de producción: el comando `valmen journey relevo` ya existe (FEATURE-ENGINE-RELEVO-TRAMO-20261129).
- Usuario o rol afectado: la sesión administradora (orquestador) que corre una feature por tramos, y cada sesión de tramo que ella lanza.
- Comportamiento actual: la skill manda relevar «tras dos olas, o con unos 300 k de contexto» escribiendo a mano un archivo de estado en `~/.valmen/corridas/<proyecto>-<JORNADA>.md`, y no dice quién lanza la sesión siguiente ni qué entrega un tramo al terminar.
- Comportamiento esperado: la administradora lanza cada tramo con contexto fresco y el brief de `valmen journey relevo --journey <JOR> --leer`; un tramo no lanza a otro (R-HERM-001); al terminar, el tramo corre `relevo --escribir` y entrega a la administradora solo un resumen corto que cita la ruta de `tramo-N.md` (R-HERM-002); el relevo imprevisto por contexto también pasa por `relevo --escribir`, el tope es el presupuesto del tramo y `~/.valmen/corridas/` deja de escribirse (R-HERM-003). Si el cliente no deja a la administradora lanzar sesiones sola, el tramo termina con la tarjeta lista para que el PO la acepte con un clic.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la skill es anterior al comando de relevo. `skills/corrida-orquestada/SKILL.md:55-57` («Relevo y sesión por feature») fija el disparador «Tras dos olas, o con unos 300 k de contexto» y un archivo de estado escrito por el orquestador; `skills/corrida-orquestada/referencias/relevo-y-retomar.md:7-11` repite el disparador, dice que el archivo «es texto que escribe el orquestador, no un comando» y fija la ruta `~/.valmen/corridas/<proyecto>-<JORNADA>.md`; `relevo-y-retomar.md:24` (retomar, paso 2) lee ese archivo. Ninguno de los dos archivos nombra `journey relevo`, ni quién lanza el tramo siguiente, ni el resumen del tramo. El comando ya existe: `packages/cli/src/main.ts:297` (`journey relevo --journey <id> (--escribir [--tramo <n>] … | --leer)`), `packages/cli/src/commands.ts:4670-4700` (`journeyRelevoCommand`) y `packages/engine/src/journey-relevo.ts:1-10` (escribe `.valmen/journeys/<JOR>/tramo-<N>.{json,md}` desde el registro; `--leer` arma el brief del tramo siguiente). El `tramo-N.md` ya lleva cerrados, entregados, bloqueados, pendientes, worktrees vivos, decisiones y pendientes del PO (`renderResumenDelTramo`, `journey-relevo.ts:340-377`), así que el archivo a mano sobra.
- Hipótesis pendientes: ninguna sobre el código. La forma exacta de «la tarjeta lista para que el PO la acepte» depende del cliente (en Claude Code, la propuesta de sesión que el PO acepta); la skill la nombra sin atarla a una herramienta.
- Consumidores afectados: las sesiones que obedecen la skill y las pruebas que leen su texto. Con aserciones sobre este texto: `tests/skill-corrida-relevo-retomar.test.ts:125-130` (C9, «Tras dos olas, o con unos 300 k de contexto»), `:132-136` (C10, contenido del archivo de estado), `:138-140` (C11, ruta `~/.valmen/corridas/`), `:142-147` (C12, lee el archivo de estado antes de `journey next --wave`), `:161-173` (C15, orden de retomar con «el archivo de estado»), `:183-189` (C17, presupuesto `skill-budget`), `:191-192` (C18, `version: 1.9.0`), `:195-200` (C19, copia idéntica); `tests/skill-corrida-orquestada.test.ts:57` (C1, `version: 1.9.0`); `tests/brief-contexto-contenido.test.ts:85-94` (C10, «relevo por presupuesto», `valmen journey brief --id <ID>`, «sin `SendMessage`» en la referencia); `tests/worktree-retiro-por-defecto.test.ts:145-160` (copia idéntica, `--conservar`, «retira por defecto», «retira el worktree por defecto», `valmen journey worktree create --id <ID>`); `tests/cli-mensajes-coherencia.test.ts` (los comandos que la skill cita existen: `journey relevo` está en la tabla).
- Archivos y flujo investigados: `packages/adapter/src/skills.ts:449` (`CATALOGO_DIR`, la fuente es `skills/`), `skills/corrida-orquestada/SKILL.md` (76 líneas, 6317 B, `version: 1.9.0` en `:4`), `skills/corrida-orquestada/referencias/relevo-y-retomar.md` (30 líneas), `.valmen/skills/corrida-orquestada/` (idéntica, `diff -r` sin diferencias), `.valmen/features/orquestacion-tramos/spec/t3-hermanos/spec.md`, `packages/engine/src/journey-relevo.ts`, `packages/adapter/src/agents-size.ts:112-114` (`skill-budget` en bytes, 6500 en `.valmen/config.yaml:41`). `buscar_memoria` («corrida-orquestada relevo tramo hermanos skill») no trae nada resuelto sobre esto.
- Riesgos y compatibilidad: (1) Presupuesto: el `SKILL.md` está en 6317 B contra 6500 B (`skill-budget`), con 183 B de margen; el cuerpo debe crecer casi nada y el detalle va a la referencia, o C17 avisa. (2) Choque con el hermano FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129, que en paralelo sube la versión a 1.10.0 y toca `skills/corrida-orquestada/referencias/cierre.md:31` y `skills/corrida-orquestada/referencias/relevo-y-retomar.md` (el relevo retira los worktrees integrados); el conflicto lo suma el orquestador al integrar y esta skill sube a 1.11.0. (3) Pruebas que fijan el texto viejo (C9, C11 y C18 de `skill-corrida-relevo-retomar`, C1 de `skill-corrida-orquestada`) cambian a propósito y se declaran en el plan (EST-009); C10, C12 y C15 se conservan con redacción compatible. Compatibilidad: un archivo viejo de `~/.valmen/corridas/` no se borra; la skill deja de mandar escribirlo.
- Impactos de sync, migración, Docker o despliegue: ninguno (texto de skill; `valmen sync` solo reproyecta la copia en `.valmen/skills/`).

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

- [ ] R-HERM-001: La skill DEBE mandar que la sesión administradora lance cada tramo y que un tramo NO DEBE lanzar a otro
- [ ] R-HERM-002: La administradora DEBE recibir solo el resumen corto de cada tramo
- [ ] R-HERM-003: El relevo por contexto DEBE usar el comando, no un archivo a mano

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
    "at": "2026-11-29T15:48:26.889Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T17:07:11.935Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
