---
schema_version: 2
id: FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223
title: Barrer restos de Docker del worktree integrado sin tocar volúmenes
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

# FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223

## Solicitud original

Parte del sprint: Después de la poda, el harness barre los restos de Docker del proyecto con una lista cerrada de comandos, sin tocar volúmenes, y cierra los codegraph de la sesión integrada y los huérfanos. Ningún fallo hace fallar la integración.
- R-DOC-001: Después de integrar, el harness DEBE barrer los restos de Docker del worktree cuando Docker está disponible
- R-DOC-002: El barrido NO DEBE borrar volúmenes
- R-DOC-003: El barrido NO DEBE tocar contenedores en marcha ni recursos de otro proyecto compose
- R-DOC-004: Sin Docker, o si falla, la integración NO DEBE fallar
- R-DOC-005: Lo que borra el barrido DEBE quedar en el recibo de la limpieza
Depende de: FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223, FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Después de integrar, el harness DEBE barrer los restos de Docker del worktree cuando Docker está disponible El barrido NO DEBE borrar volúmenes El barrido NO DEBE tocar contenedores en marcha ni recursos de otro proyecto compose Sin Docker, o si falla, la integración NO DEBE fallar Lo que borra el barrido DEBE quedar en el recibo de la limpieza
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-DOC-005: lo cubre FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223 (El recibo de limpieza registra recursos de Docker y sigue leyendo los viejos)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un barrido de Docker que corre en la máquina donde se integra, después de la poda de `journey worktree integrate`, con una lista cerrada de comandos `docker`.
- Usuario o rol afectado: el PO y las sesiones que integran en la torre, donde vive Docker. En el Mac Docker no está instalado y el barrido se omite.
- Comportamiento actual: nada en el harness corre `docker`. Medido en TORRE-LAB el 2026-12-23 (`docker system df`): imágenes 29,9 GB, de los que se recuperan 8,3 GB; 10 contenedores, 7 detenidos; 24 volúmenes, 2,8 GB recuperables, entre ellos `agent-a0abdfd367648773b_*` y `agent-a5fbbde7668ab6ba3_*`; caché de compilación 0 B; 0 imágenes colgantes. Disco: 880 GB libres de 1007 GB.
- Comportamiento esperado: al integrar, en la torre se quitan los contenedores detenidos de los proyectos compose de los worktrees que la integración acaba de quitar, las imágenes colgantes y la caché de compilación de más de 24 h. Los volúmenes huérfanos se listan y no se borran. Todo queda en el recibo y en la salida, que sigue siendo 0.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no existe ningún barrido. `SUBCOMANDOS_DE_WORKTREE.integrate` (`packages/cli/src/worktree.ts`) termina en el retiro y en la poda de `agent-*` (FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223). En la torre, cada worktree es su propio proyecto compose: el volumen `agent-a0abdfd367648773b_redis_data` tiene la etiqueta `com.docker.compose.project=agent-a0abdfd367648773b`, que es el nombre de la carpeta del worktree. Así, el nombre de cada carpeta quitada identifica con precisión sus contenedores.
- Hipótesis pendientes: ninguna que bloquee. Las imágenes sin uso que no están colgantes (los 8,3 GB, por ejemplo `saiclouddocker/*:*-dev-bdc7c42` o `node:18-alpine`) quedan fuera: la spec pide solo colgantes, porque borrar las demás obliga a volver a bajarlas o compilarlas.
- Consumidores afectados: `journey worktree integrate` y su salida, y el recibo de `.valmen/backups/cleanup/` (`registrarDockerEnRecibo`, FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223).
- Archivos y flujo investigados: `packages/cli/src/worktree.ts` (`podaDeAgentes`, `integrate`), `packages/engine/src/limpieza.ts` (`podarAgentesInactivos`), `packages/engine/src/recibo-limpieza.ts` y `packages/engine/src/limpieza-git.ts` (patrón de lista cerrada). En SaiOpenCloud, el script remoto de pruebas de la torre (pruebas-torre-remoto.sh, en el repositorio de SaiOpenCloud) usa `docker run --rm` y volúmenes compartidos `saitest-*`, que no se tocan.
- Riesgos y compatibilidad: (a) borrar algo ajeno. Se mitiga con la lista cerrada: `container rm` sin `-f`, solo con los ids que devolvió el filtro `status=exited` más la etiqueta del proyecto; `image prune` sin `-a`; nunca `volume rm`, `volume prune` ni `system prune`. (b) Una llamada a Docker lenta o colgada en la integración: cada llamada tiene un tiempo máximo de 60 s y un fallo es un aviso. (c) En el Mac no hay `docker`: se omite con una línea.
- Impactos de sync, migración, Docker o despliegue: ninguno sobre un proyecto en uso. El ticket agrega al harness un barrido de restos locales y no cambia imágenes, publicación ni contenedores de ningún despliegue (`docker_impact: false`).

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por delegación DEL-20261223-001 del 2026-12-23 («podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Prueba primero: `tests/barrido-docker.test.ts`, con un ejecutor de Docker falso que registra cada llamada, y un caso por criterio C1–C10. En rojo antes de implementar. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10)
  2. `packages/engine/src/barrido-docker.ts` (nuevo): `EjecutorDeDocker` (por defecto `spawnSync("docker")` con 60 s de tope), `comandoDockerPermitido(args)` con la lista cerrada y `barrerDocker({ root, proyectos, recibo, docker?, ahora? })`. Pasos: `docker version` (si falla, «Docker no disponible: barrido omitido»); `container ls -a --filter status=exited --filter label=com.docker.compose.project=<p>` y `container rm <id>` por proyecto; `image ls --filter dangling=true` e `image rm <id>`; `builder prune -f --filter until=24h`; `volume ls --filter dangling=true`, que solo se reporta. Escribe con `registrarDockerEnRecibo` si quitó o reportó algo. Lo exporta `packages/engine/src/index.ts`. (C1, C2, C3, C4, C5, C6, C7, C8, C9)
  3. `packages/cli/src/worktree.ts`: `OpcionesDeWorktree.docker?`. `podaDeAgentes` devuelve también los nombres quitados y el recibo. Sin `--conservar`, `integrate` llama a `barrerDocker` con el nombre de la carpeta del ticket (si se quitó) y los `agent-*` podados, e imprime quitados, volúmenes reportados y bytes. Un fallo va a stderr y la salida sigue en 0. (C1, C6, C7, C10)
  4. Regresión y tipos: `tests/poda-al-integrar.test.ts`, `tests/worktree-retiro-por-defecto.test.ts`, `tests/recibo-limpieza-docker.test.ts` y `npx tsc --build tsconfig.build.json`. (C11, C12)
- Impactos declarados: ninguno (sin sincronización, migración ni contenedores de un proyecto desplegado).
- Tamaño previsto: unas 520 líneas (220 de producción, 300 de pruebas), 12 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket. Lo que borra no se reconstruye desde el recibo: los contenedores detenidos y las imágenes colgantes no tienen datos que recuperar (no se tocan volúmenes), y la caché se regenera en la siguiente compilación.

### Enmienda E-001 (2026-12-23)

- Motivo: Al conectar el barrido, las pruebas existentes de integrate (worktree-retiro-por-defecto, worktree-integrar-retirar y otras) usan el Docker del sistema por defecto: correr la suite en la torre borraría sus imágenes colgantes y su caché

- Paso 3 ampliado: con `VALMEN_BARRIDO_DOCKER=0` y sin un ejecutor inyectado, `integrate` no llama a Docker e imprime «Barrido de Docker apagado (VALMEN_BARRIDO_DOCKER=0).». Sirve también de interruptor para el PO. (C13)
- Paso 5 nuevo: `vitest.config.ts` fija `test.env.VALMEN_BARRIDO_DOCKER = "0"`, para que ninguna prueba toque el Docker real de la máquina. Las de `tests/barrido-docker.test.ts` inyectan su Docker falso y no se ven afectadas. (C13, C14)
- Criterios nuevos: C13 y C14, agregados al final de «Criterios de aceptación».

## Criterios de aceptación

- [x] C1: `integrate` quita los contenedores detenidos del proyecto compose del worktree quitado.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C1 -->
- [x] C2: el barrido quita las imágenes colgantes.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C2 -->
- [x] C3: el barrido limpia la caché de compilación de más de 24 horas.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C3 -->
- [x] C4: el barrido reporta los volúmenes huérfanos sin borrar ninguno.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C4 -->
- [x] C5: el barrido no quita contenedores de otro proyecto compose ni contenedores en marcha.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C5 -->
- [x] C6: sin Docker, `integrate` sale con 0 y dice «Docker no disponible: barrido omitido».
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C6 -->
- [x] C7: un error de Docker deja la salida de `integrate` en 0 con el error en stderr.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C7 -->
- [x] C8: el recibo de la limpieza lleva los ids quitados y los volúmenes reportados.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C8 -->
- [x] C9: un comando de Docker fuera de la lista cerrada se rechaza sin ejecutarse.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C9 -->
- [x] C10: la salida de `integrate` informa los bytes que liberó el barrido.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C10 -->
- [x] C11: el retiro y la poda al integrar mantienen su comportamiento anterior.
      <!-- test: npx vitest run tests/poda-al-integrar.test.ts tests/worktree-retiro-por-defecto.test.ts tests/recibo-limpieza-docker.test.ts -->
- [x] C12: el proyecto compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C13: con `VALMEN_BARRIDO_DOCKER=0`, `integrate` no llama a Docker y dice que el barrido está apagado.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C13 -->
- [x] C14: la suite de pruebas no llama al Docker real de la máquina.
      <!-- test: npx vitest run tests/barrido-docker.test.ts -t C14 -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/barrido-docker.ts` (nuevo): `comandoDockerPermitido` (lista cerrada), `dockerDelSistema` (`spawnSync` con 60 s de tope), `bytesDeDocker`, `proyectoComposeDe` y `barrerDocker`. Contenedores detenidos por etiqueta compose, imágenes colgantes con su tamaño, `builder prune --filter until=24h` y volúmenes huérfanos solo reportados. Escribe en el recibo con `registrarDockerEnRecibo`.
- `packages/cli/src/worktree.ts`: `OpcionesDeWorktree.docker`. `podaDeAgentes` devuelve las carpetas quitadas y el recibo. `integrate` barre Docker con el ticket quitado y los `agent-*` podados, y `VALMEN_BARRIDO_DOCKER=0` lo apaga (enmienda E-001).
- `packages/engine/src/index.ts` exporta el módulo. `vitest.config.ts` fija `VALMEN_BARRIDO_DOCKER=0` para que la suite no toque el Docker real (E-001).

## Pruebas

- En rojo antes de implementar: `npx vitest run tests/barrido-docker.test.ts`, 10/10 fallidas; C13 y C14 fallaron antes del interruptor.
- En verde: `tests/barrido-docker.test.ts`, 12/12.
- Regresión: `poda-al-integrar`, `worktree-retiro-por-defecto`, `recibo-limpieza-docker`, `worktree-integrar-retirar` y `worktree-cli`, 45/45 en total.
- Tipos y lint: `npx tsc --build tsconfig.build.json` y `npx eslint` sobre los archivos tocados, sin errores.
- Evidencia de la torre (solo lectura, 2026-12-23): `docker system df` y `docker volume ls -f dangling=true` por ssh a TORRE-LAB, `labadmin` dentro de WSL Ubuntu. No se borró nada allá.

- Resultado del PO: «podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos» — delegación DEL-20261223-001 del PO develop.av97. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/barrido-docker.test.ts 12/12; regresión de integrate 45/45; tsc y eslint sin errores; qa-mechanical approve

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-23",
    "build_reference": "commit:96004a065e428495e1cc4023e47708986b8066a0",
    "environment": "Mac del PO, Node 24, ValmenHarness en main; Docker falso en las pruebas; torre consultada solo en lectura",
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
    "description": "npx vitest run tests/barrido-docker.test.ts 12/12; regresión de integrate 45/45; tsc y eslint sin errores; qa-mechanical approve",
    "reference": "worktree:sha256:89f6163ef9002cfa4e9366270ec49801d3bee705ef13f048f121bc230de7e023",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/barrido-docker.ts",
      "packages/engine/src/index.ts",
      "packages/cli/src/worktree.ts",
      "tests/barrido-docker.test.ts",
      "vitest.config.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-23 · compuerta plan · etapa plan · recibo GR-20261223-FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223-plan-2 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_05 (0,9), criterio_08 (0,9), criterio_10 (0,9), criterio_11 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,15), compatibilidad_hacia_atras (0,86)
  - autorización: POLITICA-POR-DEFECTO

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
    "technical_summary": "barrerDocker con lista cerrada: container rm de los detenidos por etiqueta compose de cada worktree quitado, image rm de los colgantes, builder prune until=24h y volume ls dangling solo reportado; escribe la sección docker del recibo; VALMEN_BARRIDO_DOCKER=0 lo apaga",
    "functional_summary": "Al integrar en la torre se borran los restos de Docker que dejó el worktree, sin tocar volúmenes, y la salida dice cuánto se liberó",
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
    "at": "2026-12-23T07:49:17.771Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-23",
    "at": "2026-12-23T08:50:50.919Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-23",
    "at": "2026-12-23T08:50:52.241Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-23",
    "at": "2026-12-23T08:52:15.893Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"source\":\"delegacion\",\"quote\":\"podriamos ejecutar todos los tickets uno a uno aqui directamente en la sesion para no usar mas recursos, he irlos aprobando, probando y cerrando con la delegacion completa y que al final actualice el harness en la mac y en la torre para que ya le quede aplicado a ambos\",\"planHash\":\"sha256:93cd0f87646daa65d3688432843efb47a6094d09aa535b969a60da478a1ca585\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-23",
    "at": "2026-12-23T08:52:17.772Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: develop.av97 (fuente delegacion), plan sha256:93cd0f87646daa65d3688432843efb47a6094d09aa535b969a60da478a1ca585."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-23",
    "at": "2026-12-23T08:52:17.772Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-23",
    "at": "2026-12-23T08:52:19.023Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-23",
    "at": "2026-12-23T08:54:40.563Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"Al conectar el barrido, las pruebas existentes de integrate (worktree-retiro-por-defecto, worktree-integrar-retirar y otras) usan el Docker del sistema por defecto: correr la suite en la torre borraría sus imágenes colgantes y su caché\",\"fecha\":\"2026-12-23\",\"planHashAnterior\":\"sha256:93cd0f87646daa65d3688432843efb47a6094d09aa535b969a60da478a1ca585\",\"planHash\":\"sha256:808fd34125c79c9a93e74e9670c47fda979ce1dcf59abd3ec6b8e3d2fd620e90\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-23",
    "at": "2026-12-23T08:57:14.430Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:93a9eeb858a3ce6addf31e79855197afca34d8c496c329321382035dcfaf3659\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261223-FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223-plan-2\",\"receiptStateHash\":\"sha256:073526105bfa25d9d165a10b703daac6d7384d52449a94fab377796d91ef6aa1\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:57.341Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:57.486Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:57.707Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:58.071Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:58.212Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:58.348Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:58.524Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-23",
    "at": "2026-12-23T09:00:58.698Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-23",
    "at": "2026-12-23T14:08:41.826Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\",\"EVENT-009\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-23",
    "at": "2026-12-23T14:13:38.314Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
