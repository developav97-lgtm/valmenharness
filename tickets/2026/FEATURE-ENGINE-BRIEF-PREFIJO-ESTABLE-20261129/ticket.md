---
schema_version: 2
id: FEATURE-ENGINE-BRIEF-PREFIJO-ESTABLE-20261129
title: Brief con prefijo estable cacheable y skill que espera notificaciones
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

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261130-001 del 2026-11-30 («Sí, delego (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Alcance y exclusiones:
  - R-CACHE-001: reordenar `renderBriefDeSubagente` y quitar dos datos del ticket de lo común; sin cambiar el contenido de las reglas ni el modelo `BriefDeSubagente`.
  - R-CACHE-002: una frase en `skills/corrida-orquestada/SKILL.md`.
  - Fuera del alcance: no se mide el cobro de la caché; no se cambia `valmen resume`, `next-step.ts` ni la tabla de comandos; no se toca `skills/corrida-orquestada/referencias/*` salvo necesidad (el tope de `SKILL.md` está casi lleno: 6325 de 6335 B que exige `tests/solapa-suite-sprint.test.ts:234-236`).
- Pruebas existentes que cambian a propósito: ninguna. Las del brief usan `toContain` y el orden relativo (contrato antes de «Lo que NO haces», encabezado antes de «Dónde trabajas:»), que se conserva (`tests/journey-brief.test.ts:154-177`, `tests/journey-brief-comandos.test.ts:93`). Si una cae en rojo, se detiene y se reporta en el ticket.
- Consumidores cuyo comportamiento cambia: `journeyBriefCommand` (`packages/cli/src/commands.ts:4582`) imprime o escribe con `--out` el brief reordenado; ningún otro módulo llama a `renderBriefDeSubagente`.
- Pasos ordenados:
  1. Pruebas primero, en rojo. Nuevo `tests/brief-prefijo-estable.test.ts`, con `crearEntornoOla` y `writeFixtureTicket` como `tests/brief-contexto-contenido.test.ts:15-40`: dos tickets distintos en `approved` y uno en `intake` y uno SECURITY; parte cada brief en `SEPARADOR_DEL_TICKET` y compara prefijos y sufijos. Lee `skills/corrida-orquestada/SKILL.md` para la regla de espera. Correr `npx vitest run tests/brief-prefijo-estable.test.ts` y verlas en rojo (C1–C4, C6–C8). (C1, C2, C3, C4, C6, C7, C8)
  2. `packages/engine/src/journey-brief.ts`: constante exportada `SEPARADOR_DEL_TICKET` («=== Desde aquí, lo propio del ticket ===»); `contratoDeEntrega()` sin parámetro, con `<ID>` en la línea del consumo de IA y la indicación «el id está en la primera línea tras el separador»; `prohibiciones` sin la ruta del worktree: «trabajas solo en el worktree de «Dónde trabajas»», conservando `No toques el checkout principal (<raíz>)`. (C1, C2, C3)
  3. Mismo archivo, `renderBriefDeSubagente`: primero una línea fija («Brief de subagente de la corrida orquestada: hasta el separador, el texto es el mismo para todo ticket del proyecto.»), «Contrato de entrega:» y «Lo que NO haces:»; después el separador y, sin cambiar su contenido ni su orden interno, todo lo que hoy va antes (título con id, encabezado de subagente nuevo, estado, dónde trabajas, siguiente paso, modelos, plan, criterios, pruebas puntuales, skills, presupuesto, tabla de comandos) y al final el bloque SECURITY. (C1–C4, C6)
  4. `skills/corrida-orquestada/SKILL.md`: en «Lanzar los subagentes» (`:28`), una frase: mientras los subagentes corren, el orquestador espera la notificación de fin de cada uno y no repite `journey next --wave` ni lee su estado. Para no pasar de 6335 B se acorta texto redundante de ese mismo archivo, sin quitar frases que exigen `tests/skill-corrida-orquestada.test.ts` ni `tests/solapa-suite-sprint.test.ts`; `valmen sync` regenera la copia en `.valmen/skills/`. (C7, C8, C9)
  5. Regresión y compilación, sin editar lo existente: `npx vitest run tests/brief-prefijo-estable.test.ts tests/journey-brief.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-wip.test.ts tests/journey-brief-worktree.test.ts tests/brief-contexto-contenido.test.ts tests/brief-pruebas-puntuales.test.ts tests/consumo-desde-fases.test.ts tests/contexto-orquestador.test.ts tests/journey-ola-cli.test.ts tests/skill-corrida-orquestada.test.ts tests/solapa-suite-sprint.test.ts tests/skills-catalogo-tope.test.ts` y `npx tsc --build tsconfig.build.json`. (C5, C9)
  6. Entrega: contrato en `## Pruebas`, criterios marcados, `valmen secrets` y commit WIP en la rama con `git add` explícito de `packages/engine/src/journey-brief.ts`, `skills/corrida-orquestada/SKILL.md`, su copia en `.valmen/skills/`, la prueba nueva y el ticket.
- Impactos declarados: ninguno. Sincronización: sin datos sincronizados ni clientes desactualizados; la copia de la skill se regenera con `valmen sync` y los briefs ya escritos no cambian. Migración: ninguna que ordenar ni revertir. Contenedores: ninguna imagen que publicar. `sync_impact`, `migration_impact` y `docker_impact` siguen en falso.
- Tamaño previsto: unas 190 líneas (40 de producción y de skill, 150 de pruebas), 9 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit del ticket; el brief vuelve a salir con lo propio del ticket al principio y la skill sin la frase de espera. No hay datos persistidos que deshacer: el brief se genera al pedirlo.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: Dos briefs de implementación de tickets distintos del mismo proyecto son idénticos byte a byte hasta el separador (R-CACHE-001)
      <!-- test: npx vitest run tests/brief-prefijo-estable.test.ts -->
- [x] C2: El texto anterior al separador es el mismo para un ticket en `intake` y uno en `approved` (R-CACHE-001)
      <!-- test: npx vitest run tests/brief-prefijo-estable.test.ts -->
- [x] C3: El texto anterior al separador no contiene el id, el título ni la ruta del worktree del ticket (R-CACHE-001)
      <!-- test: npx vitest run tests/brief-prefijo-estable.test.ts -->
- [x] C4: Después del separador vienen, en orden, el id, el estado, el plan aprobado, los criterios y la tabla de comandos del ticket (R-CACHE-001)
      <!-- test: npx vitest run tests/brief-prefijo-estable.test.ts -->
- [x] C5: Los briefs conservan el contrato de entrega, lo que no se hace y la tabla de comandos, y `journey brief --out` escribe el mismo texto (regresión de `journey brief`)
      <!-- test: npx vitest run tests/journey-brief.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-wip.test.ts tests/journey-brief-worktree.test.ts tests/brief-contexto-contenido.test.ts tests/brief-pruebas-puntuales.test.ts tests/consumo-desde-fases.test.ts tests/contexto-orquestador.test.ts tests/journey-ola-cli.test.ts -->
- [x] C6: El bloque «Ticket SECURITY — solo persona» de un ticket SECURITY queda después del separador (R-CACHE-001)
      <!-- test: npx vitest run tests/brief-prefijo-estable.test.ts -->
- [x] C7: `skills/corrida-orquestada/SKILL.md` manda esperar la notificación de fin de cada subagente mientras corren (R-CACHE-002)
      <!-- test: npx vitest run tests/brief-prefijo-estable.test.ts -->
- [x] C8: `skills/corrida-orquestada/SKILL.md` prohíbe repetir `journey next --wave` y leer el estado de los subagentes mientras corren (R-CACHE-002)
      <!-- test: npx vitest run tests/brief-prefijo-estable.test.ts -->
- [x] C9: `SKILL.md` no pasa de 6335 bytes, su copia proyectada es idéntica y las pruebas de la skill siguen en verde (regresión de la skill)
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts tests/solapa-suite-sprint.test.ts tests/skills-catalogo-tope.test.ts -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/journey-brief.ts`: constante exportada `SEPARADOR_DEL_TICKET`; `renderBriefDeSubagente` arranca con una línea fija, «Contrato de entrega:» y «Lo que NO haces:», y después del separador va todo lo propio del ticket (id y título, estado, dónde trabajas, siguiente paso, modelos, plan, criterios, pruebas puntuales, skills, presupuesto, tabla de comandos) y al final el bloque SECURITY. `contratoDeEntrega()` sin parámetro (`<ID>` y «el id está en la primera línea tras el separador») y `prohibiciones` sin la ruta del worktree.
- `skills/corrida-orquestada/SKILL.md` (y copia en `.valmen/skills/`): frase de espera de la notificación de fin de cada subagente, sin repetir `journey next --wave` ni leer su estado; se acortó texto redundante para quedar en 6300 B (tope 6335). `valmen sync` no regeneró la copia, se copió con `cp` y `cmp` la confirma idéntica.
- Prueba nueva `tests/brief-prefijo-estable.test.ts` (7 casos), vista en rojo antes de implementar. Ninguna prueba existente se editó.

## Pruebas

Directorio: raíz del worktree. Sin requisitos de ambiente ni validaciones manuales.

- `npx vitest run tests/brief-prefijo-estable.test.ts` → 7 pruebas en verde (C1–C4, C6–C8).
- `npx vitest run tests/journey-brief.test.ts tests/journey-brief-comandos.test.ts tests/journey-brief-wip.test.ts tests/journey-brief-worktree.test.ts tests/brief-contexto-contenido.test.ts tests/brief-pruebas-puntuales.test.ts tests/consumo-desde-fases.test.ts tests/contexto-orquestador.test.ts tests/journey-ola-cli.test.ts` → en verde (C5).
- `npx vitest run tests/skill-corrida-orquestada.test.ts tests/solapa-suite-sprint.test.ts tests/skills-catalogo-tope.test.ts` → en verde (C9).
- `npx tsc --build tsconfig.build.json` → sin errores.

- Resultado del PO: Ratifico todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "commit:b1401b8ab71cb679db010223961eae3d86e3b53a",
    "environment": "checkout principal, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en rojo: `npx vitest run` — 8 rojos en 5 archivos: adapters, config-view (x3) cuentan archivos proyectados sin AGENTS.subagente.md ni valmen-subagente.md; mcp-server, next-step (x2), vista-modelos-ajustes esperan Opus en análisis/plan",
    "reference": "commit:e39a031de1cda4fbeadddfa81da5aa80f0d466e7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-30",
    "kind": "x-e2e",
    "description": "E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical",
    "reference": "worktree:sha256:d655b8200659d4351da4c9d31e14602587072c9ce955ae8798744c11e9830621",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/journey-brief.ts",
      "skills/corrida-orquestada/SKILL.md",
      "tests/brief-prefijo-estable.test.ts"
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
    "date": "2026-11-30",
    "technical_summary": "El brief arranca con un prefijo común estable (contrato y prohibiciones) y deja lo propio del ticket tras un separador; la skill manda esperar la notificación de fin.",
    "functional_summary": "Los subagentes de un tramo comparten el prefijo del brief y la caché lo reutiliza.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: cambia el texto del brief y de la skill."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a4d1e12100e36c76c",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a4d1e12100e36c76c, leído de su transcripción. claude-sonnet-5-5: entrada 56, escritura de caché 100853, lectura de caché 2905237, salida 19017. El total incluye la caché leída.",
    "input_tokens": 100909,
    "output_tokens": 19017,
    "total_tokens": 3025163,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a4d1e12100e36c76c",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-afdd9b565929ff38e",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-afdd9b565929ff38e, leído de su transcripción. claude-sonnet-5-5: entrada 40, escritura de caché 77986, lectura de caché 1961487, salida 12447. El total incluye la caché leída.",
    "input_tokens": 78026,
    "output_tokens": 12447,
    "total_tokens": 2051960,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-afdd9b565929ff38e",
    "confidence": "high",
    "id": "CONSUMO-002"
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T06:24:30.571Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:15.850Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"PO\",\"source\":\"delegacion\",\"quote\":\"Sí, delego (Recomendado)\",\"planHash\":\"sha256:5ead462a880b82bf03ff70e95b645448e2c38d5695fdf69863605c5a344c8769\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:16.200Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: PO (fuente delegacion), plan sha256:5ead462a880b82bf03ff70e95b645448e2c38d5695fdf69863605c5a344c8769."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:16.200Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-30",
    "at": "2026-11-30T06:26:16.478Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-30",
    "at": "2026-11-30T06:29:26.471Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-30",
    "at": "2026-11-30T06:30:02.450Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":144,\"borradas\":23,\"total\":167,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/journey-brief.ts\",\"skills/corrida-orquestada/SKILL.md\",\"tests/brief-prefijo-estable.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-30",
    "at": "2026-11-30T15:52:41.350Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-30",
    "at": "2026-11-30T16:07:49.708Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-30",
    "at": "2026-11-30T16:08:29.763Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-30",
    "at": "2026-11-30T16:10:38.353Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:08.073Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:08.486Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:08.764Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:09.168Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:09.664Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:09.973Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:10.305Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:10.604Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:10.915Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
