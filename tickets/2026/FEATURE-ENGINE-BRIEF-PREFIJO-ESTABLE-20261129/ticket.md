---
schema_version: 2
id: FEATURE-ENGINE-BRIEF-PREFIJO-ESTABLE-20261129
title: Brief con prefijo estable cacheable y skill que espera notificaciones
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
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-BRIEF-PREFIJO-ESTABLE-20261129

## Solicitud original

Parte del sprint: Contexto base y cupo. valmen sync genera el AGENTS corto, valmen contexto mide en vista previa, el brief arranca con un prefijo estable, el plan y el brief del tramo cuentan solo la dependencia integrada, y las reservas de worktree muertas se liberan solas.
- R-CACHE-001: El brief DEBE empezar con un prefijo estable y dejar al final lo propio del ticket
- R-CACHE-002: La skill DEBE mandar que el orquestador espere las notificaciones y NO DEBE consultar en bucle
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El brief DEBE empezar con un prefijo estable y dejar al final lo propio del ticket La skill DEBE mandar que el orquestador espere las notificaciones y NO DEBE consultar en bucle
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el texto del brief de subagente (`valmen journey brief`, `renderBriefDeSubagente`) y la skill `corrida-orquestada` (catálogo `skills/` y su copia `.valmen/skills/`). No cambia el modelo `BriefDeSubagente` ni ningún otro comando.
- Usuario o rol afectado: la sesión orquestadora, que escribe un brief por ticket de una ola y lo lanza a varios subagentes seguidos; y cada subagente, que lo lee entero como único contexto.
- Comportamiento actual: el brief abre con lo propio del ticket (título e id, estado, worktree, siguiente paso, modelos) y lo común va mezclado detrás, con el id y la ruta del worktree puestos dentro del contrato y de las prohibiciones. Dos briefs de la misma fase difieren desde la primera línea, así que la caché del prompt no reutiliza nada entre subagentes del mismo tramo. La skill manda pedir la ola con `journey next --wave` pero no dice qué hacer mientras los subagentes corren, y el orquestador tiende a consultar en bucle.
- Comportamiento esperado: (R-CACHE-001) el brief empieza con un bloque estable (contrato de entrega y reglas de lo que no se hace, sin id ni ruta de ticket), idéntico byte a byte entre tickets del mismo proyecto, un separador declarado, y después todo lo propio del ticket. (R-CACHE-002) la skill manda esperar la notificación de fin de cada subagente y prohíbe repetir `journey next --wave` o leer el estado de los subagentes mientras corren.

## Diagnóstico

- Memoria consultada (`buscar_memoria` «brief de subagente prefijo estable caché orquestador espera notificaciones»): sin causa raíz previa. Precedentes de la misma pieza, todos cerrados: FEATURE-ENGINE-BRIEF-CONTEXTO-CONTENIDO-20261113 (encabezado de subagente nuevo, tabla de comandos, presupuesto) e IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109 (pruebas puntuales y prohibiciones); fijan el orden que hoy protegen sus pruebas.
- Causa comprobada (con `ruta:línea`):
  - `packages/engine/src/journey-brief.ts:186-306` (`renderBriefDeSubagente`) emite en este orden: título con id (`:188`), encabezado de subagente nuevo (`:189-193`), estado y registro (`:194-198`), «Dónde trabajas» con ruta y rama (`:207-213`), siguiente paso (`:215`), fases y modelo (`:217-229`), plan, criterios y pruebas puntuales (`:231-259`), skills, presupuesto con id (`:261-275`), tabla de comandos con id (`:276-292`) y recién al final «Contrato de entrega» (`:294-295`) y «Lo que NO haces» (`:297-298`). Lo común va al final y lo propio al principio: es el orden inverso al que reutiliza una caché por prefijo.
  - Dentro de lo común hay tres líneas con datos del ticket: `contratoDeEntrega(ticketId)` pone el id en la línea del consumo de IA (`:419`); `prohibiciones` pone la ruta del worktree (`:476`). El resto de `contratoDeEntrega` (`:416-424`) y de `prohibiciones` (`:475-480`) ya es igual para todo ticket del proyecto (la raíz del checkout y el nombre de la suite, `:473`, salen del proyecto, no del ticket).
  - `skills/corrida-orquestada/SKILL.md:16-28` (secciones «Pedir la ola» y «Lanzar los subagentes») no dicen qué hace el orquestador mientras los subagentes corren; no existe la regla de esperar la notificación ni la prohibición de consultar en bucle.
- Hipótesis pendientes:
  - Ninguna sobre la causa. Pendiente de medir, fuera de este ticket: cuántos tokens recupera de verdad la caché del cliente con el prefijo estable; este ticket solo garantiza la igualdad byte a byte del prefijo, no mide el cobro.
- Consumidores afectados:
  - `packages/cli/src/commands.ts:4582` (`journey brief`, con y sin `--out`): solo cambia el texto; la línea de retorno de `--out` no cambia.
  - Pruebas que fijan el texto: `tests/journey-brief.test.ts:154-177` (contrato antes de «Lo que NO haces»; `No toques el checkout principal (<raíz>)`), `tests/journey-brief-wip.test.ts:49`, `tests/journey-brief-comandos.test.ts:93` (encabezado de subagente nuevo antes de «Dónde trabajas:»), `tests/brief-contexto-contenido.test.ts:30-60`, `tests/brief-pruebas-puntuales.test.ts:63`, `tests/consumo-desde-fases.test.ts:386`, `tests/journey-ola-cli.test.ts:124,177` y `tests/contexto-orquestador.test.ts:108` (esperan `Brief de subagente — <ID>` en algún punto del texto, no al comienzo). Ninguna exige que el texto comience por lo propio del ticket.
  - `tests/skill-corrida-orquestada.test.ts` (texto de la skill y de sus `referencias/`), `tests/skills-catalogo-tope.test.ts` (tope de `skill-budget: 6500` bytes por skill; `SKILL.md` pesa hoy 6325, quedan 175) y `tests/cli-mensajes-coherencia.test.ts` (los comandos que cita la skill existen).
  - Subagentes ya lanzados con un brief del formato anterior: no se afectan, el brief es un archivo escrito.
- Archivos y flujo investigados: `packages/engine/src/journey-brief.ts` (entero), `packages/cli/src/commands.ts:4560-4600`, `skills/corrida-orquestada/SKILL.md` y `skills/corrida-orquestada/referencias/subagentes-por-fase.md`, `.valmen/features/orquestacion-costos/spec/k2-cache/spec.md`, los tests listados. El orden de `skills/` y `.valmen/skills/` es idéntico hoy (`diff -rq` sin diferencias); la copia sale de `valmen sync`.
- Riesgos y compatibilidad:
  - Mover el contrato y las prohibiciones al comienzo cambia el orden del texto: las pruebas existentes que dependen del orden relativo (contrato antes de prohibiciones, encabezado antes de «Dónde trabajas») se mantienen si se conserva ese orden relativo. Ninguna se edita; si una cae en rojo se detiene y se reporta, como manda el estándar.
  - El prefijo debe ser estable entre tickets de la misma fase y proyecto: no puede llevar id, ruta de worktree, estado, ni nada que dependa de `revisionExigida` por ticket. La tabla de comandos lleva el id y la marca «→» según el estado, por eso va después del separador.
  - El separador debe ser texto fijo y único, para que la prueba compare el prefijo hasta él.
  - Presupuesto de la skill: 175 bytes libres; la regla de espera cabe en una línea breve del cuerpo y el detalle va a `skills/corrida-orquestada/referencias/subagentes-por-fase.md`, citado desde el cuerpo.
  - No se toca el contenido de las reglas, solo su lugar y la sustitución de dos datos del ticket por referencias a secciones del propio brief.
- Impactos de sync, migración, Docker o despliegue: ninguno. Cambia texto generado en lectura y la skill; la copia `.valmen/skills/corrida-orquestada/` se regenera con `valmen sync` (sync del propio harness, no de datos de cliente). Sin migración, contenedor ni despliegue.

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

- [ ] R-CACHE-001: El brief DEBE empezar con un prefijo estable y dejar al final lo propio del ticket
- [ ] R-CACHE-002: La skill DEBE mandar que el orquestador espere las notificaciones y NO DEBE consultar en bucle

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
    "at": "2026-11-29T15:54:09.566Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T06:22:32.668Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
