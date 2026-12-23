---
schema_version: 2
id: FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223
title: El recibo de limpieza registra recursos de Docker y sigue leyendo los viejos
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
created: 2026-12-23
updated: 2026-12-23
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223

## Solicitud original

Parte del sprint: Integrar un worktree lo poda cuando quedó integrado y limpio y reporta el espacio liberado. El paso de limpieza corre después del commit, aislado y sin cambiar el código de salida. El recibo de limpieza acepta entradas de Docker y sigue leyendo los recibos viejos.
- R-DOC-005: Lo que borra el barrido DEBE quedar en el recibo de la limpieza
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Lo que borra el barrido DEBE quedar en el recibo de la limpieza
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-DOC-005: lo cubre FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223 (Barrer restos de Docker del worktree integrado sin tocar volúmenes)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el recibo de recuperación de `.valmen/backups/cleanup/<marca>.json` y un lector tipado de ese recibo. El barrido de Docker (FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223) es quien lo usa: este ticket solo deja el formato, el escritor y el lector.
- Usuario o rol afectado: el PO o el agente que quiere saber qué se borró al integrar.
- Comportamiento actual: `aplicarVista` (`packages/engine/src/limpieza.ts:443-480`) escribe `{ creado, worktrees[], respaldos[] }` solo si quitó algo. No hay lugar para Docker ni ningún lector en el código: el recibo se lee a mano.
- Comportamiento esperado: el recibo acepta una sección opcional `docker` (contenedores e imágenes quitados, caché liberada, volúmenes solo reportados y bytes liberados). Un lector devuelve el recibo tipado y lee igual los recibos viejos, que no la tienen.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el formato vive en línea dentro de `aplicarVista` (`packages/engine/src/limpieza.ts:465-480`), sin tipo ni lector. `CARPETA_DE_RECIBOS` es privada (`limpieza.ts:51`), y el nombre `<marca>[-n].json` se calcula también en línea (`limpieza.ts:450-464`).
- Hipótesis pendientes: ninguna.
- Consumidores afectados: `aplicarLimpieza`, `aplicarPoda`, `podarAgentesInactivos` y `retirarWorktreesDeLaJornada`, que siguen escribiendo el mismo JSON. Las pruebas que leen el recibo (`tests/worktree-prune.test.ts` C10 y `tests/poda-al-integrar.test.ts` C12).
- Archivos y flujo investigados: `packages/engine/src/limpieza.ts` (`aplicarVista`, `marcaDeTiempo`, `CARPETA_DE_RECIBOS`) y `.valmen/backups/.gitignore` (los recibos no se versionan).
- Riesgos y compatibilidad: un recibo viejo sin `docker` debe seguir leyéndose. Reescribir un recibo existente para agregar `docker` se hace con `atomicWrite`: el recibo no es un bloque append-only del registro y queda ignorado por git.
- Impactos de sync, migración, Docker o despliegue: ninguno. El ticket define el formato del recibo; no corre comandos de Docker.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261223-001 del 2026-12-23 («podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Prueba primero: `tests/recibo-limpieza-docker.test.ts`, un caso por criterio C1–C5, en rojo antes de implementar. (C1, C2, C3, C4, C5)
  2. `packages/engine/src/recibo-limpieza.ts` (nuevo): tipos `ReciboDeLimpieza` y `DockerDelRecibo`, `CARPETA_DE_RECIBOS`, `rutaDeReciboNuevo(root, ahora)` (la marca y el sufijo `-n` de hoy), `escribirReciboDeLimpieza`, `leerReciboDeLimpieza(root, ruta)` (sin `docker` da `docker: null`; un JSON inválido falla con `EXIT_SCHEMA` y nombra la ruta) y `registrarDockerEnRecibo(root, recibo | null, docker, ahora)`, que agrega la sección a un recibo existente o crea uno nuevo con `worktrees` y `respaldos` vacíos. (C1, C2, C3, C4, C5)
  3. `packages/engine/src/limpieza.ts`: `aplicarVista` usa `rutaDeReciboNuevo` y `escribirReciboDeLimpieza` en vez del JSON en línea, sin cambiar el contenido escrito. `packages/engine/src/index.ts` exporta el módulo nuevo. (C6)
  4. Regresión y tipos: `tests/worktree-prune.test.ts`, `tests/poda-al-integrar.test.ts` y `npx tsc --build tsconfig.build.json`. (C6, C7)
- Impactos declarados: ninguno (sin sincronización, migración ni contenedores).
- Tamaño previsto: unas 230 líneas (90 de producción, 140 de pruebas), 7 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket. Los recibos escritos siguen siendo JSON válidos para el formato anterior, porque `docker` es una clave adicional.

## Criterios de aceptación

- [x] C1: leer un recibo viejo sin `docker` devuelve sus worktrees y respaldos con `docker: null`.
      <!-- test: npx vitest run tests/recibo-limpieza-docker.test.ts -t C1 -->
- [x] C2: leer un recibo con `docker` devuelve sus contenedores, imágenes, volúmenes reportados y bytes.
      <!-- test: npx vitest run tests/recibo-limpieza-docker.test.ts -t C2 -->
- [x] C3: registrar Docker en un recibo existente conserva sus worktrees y respaldos.
      <!-- test: npx vitest run tests/recibo-limpieza-docker.test.ts -t C3 -->
- [x] C4: registrar Docker sin recibo previo crea uno nuevo en `.valmen/backups/cleanup/`.
      <!-- test: npx vitest run tests/recibo-limpieza-docker.test.ts -t C4 -->
- [x] C5: leer un recibo con JSON inválido falla con un mensaje que nombra su ruta.
      <!-- test: npx vitest run tests/recibo-limpieza-docker.test.ts -t C5 -->
- [x] C6: la poda sigue escribiendo el recibo con el mismo contenido de antes.
      <!-- test: npx vitest run tests/worktree-prune.test.ts tests/poda-al-integrar.test.ts -->
- [x] C7: el proyecto compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/recibo-limpieza.ts` (nuevo): `CARPETA_DE_RECIBOS`, los tipos `ReciboDeLimpieza` y `DockerDelRecibo`, `rutaDeReciboNuevo`, `escribirReciboDeLimpieza`, `leerReciboDeLimpieza` (un recibo viejo da `docker: null`; un JSON inválido falla con `EXIT_SCHEMA` nombrando la ruta) y `registrarDockerEnRecibo`.
- `packages/engine/src/limpieza.ts`: `aplicarVista` escribe con el módulo nuevo y el contenido no cambia. Se quitaron `CARPETA_DE_RECIBOS`, `marcaDeTiempo` y el import de `atomicWrite`, que quedaron sin uso.
- `packages/engine/src/index.ts`: exporta `recibo-limpieza.js`.

## Pruebas

- En rojo antes de implementar: `npx vitest run tests/recibo-limpieza-docker.test.ts`, 5/5 fallidas (el módulo no existía).
- En verde: el mismo archivo, 5/5.
- Regresión: `tests/worktree-prune.test.ts`, `tests/poda-al-integrar.test.ts` y `tests/jornada-retiro-worktrees.test.ts`, en verde (29/29 junto con el archivo nuevo).
- Tipos y lint: `npx tsc --build tsconfig.build.json` y `npx eslint packages/engine/src`, sin errores.

- Resultado del PO: «podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos» — delegación DEL-20261223-001 del PO develop.av97. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/recibo-limpieza-docker.test.ts 5/5; regresión de la poda 29/29; tsc y eslint sin errores; qa-mechanical approve

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-23",
    "build_reference": "commit:e2bdc0951831c395e4deace39511c9f009dcea71",
    "environment": "Mac del PO, Node 24, repositorio ValmenHarness en main",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-23",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "«podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos» — delegación DEL-20261223-001 del PO develop.av97"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-23",
    "kind": "automated-test",
    "description": "npx vitest run tests/recibo-limpieza-docker.test.ts 5/5; regresión de la poda 29/29; tsc y eslint sin errores; qa-mechanical approve",
    "reference": "worktree:sha256:105d4d863995ab431bc935c632a4b806b96473ee45ec0e693d16724a905ca04a",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/recibo-limpieza.ts",
      "packages/engine/src/limpieza.ts",
      "packages/engine/src/index.ts",
      "tests/recibo-limpieza-docker.test.ts"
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
    "date": "2026-12-23",
    "technical_summary": "Módulo recibo-limpieza: formato tipado con sección docker opcional, lector compatible con recibos viejos y registrarDockerEnRecibo; aplicarVista escribe con él sin cambiar el contenido",
    "functional_summary": "Lo que borre el barrido de Docker queda en el mismo recibo de recuperación que la poda",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno hasta actualizar el harness en el Mac y en la torre"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-23",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión que atendió varios tickets de la delegación; sin números por ticket para no repartir a ojo un costo que no se midió por ticket. Sin transcripción utilizable en el registro de fases.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:sesión de Claude Code por delegación DEL-20261223-001",
    "confidence": "medium",
    "id": "CONSUMO-001"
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
    "date": "2026-12-23",
    "at": "2026-12-23T07:49:17.038Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-23",
    "at": "2026-12-23T08:32:56.090Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-23",
    "at": "2026-12-23T08:32:56.434Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-23",
    "at": "2026-12-23T08:33:41.828Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"source\":\"delegacion\",\"quote\":\"podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos\",\"planHash\":\"sha256:bfd112510157e755769c9b1a7c0d300233580867230c91753e90dc5af71d7512\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-23",
    "at": "2026-12-23T08:33:42.092Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: develop.av97 (fuente delegacion), plan sha256:bfd112510157e755769c9b1a7c0d300233580867230c91753e90dc5af71d7512."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-23",
    "at": "2026-12-23T08:33:42.092Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-23",
    "at": "2026-12-23T08:33:42.230Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:24.929Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:25.453Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:26.196Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:27.254Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:27.695Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:28.142Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:28.528Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-23",
    "at": "2026-12-23T08:48:28.883Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-23",
    "at": "2026-12-23T14:08:41.048Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-23",
    "at": "2026-12-23T14:12:50.497Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
