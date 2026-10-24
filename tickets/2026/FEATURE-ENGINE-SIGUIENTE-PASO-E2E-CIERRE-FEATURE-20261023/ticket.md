---
schema_version: 2
id: FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023
title: Siguiente paso de la jornada exige E2E, cierre de feature y reporte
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
created: 2026-10-23
updated: 2026-10-23
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023

## Solicitud original

Parte del sprint: La jornada vigente y el siguiente paso de la jornada. La API, la vista Corrida y los agentes muestran solo la corrida en curso, y el motor pide el E2E, el cierre de la feature y el reporte.
- R-COR-004: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets
- R-COR-005: La corrida DEBE cerrar la feature
Depende de: FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023, BUGFIX-ENGINE-CIERRE-SIN-VERIFIED-NI-DIFERIDOS-20261023, FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets La corrida DEBE cerrar la feature
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-COR-004: lo cubre IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023 (Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto)
- R-COR-005: lo cubre IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023 (Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto)

### Referencias de diseño

Adjuntos que cita la spec del dominio de este ticket (ningún requisito suyo cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la parte del motor de R-COR-004 y R-COR-005 (diseño D1-B, `.valmen/features/corrida-autonoma/design.md:3-11`): que `valmen journey next --wave` calcule y muestre, además de la ola, el **siguiente paso de la jornada** —E2E pendiente por feature, feature por cerrar y reporte por entregar—, leído del registro y de solo lectura. Fuera de alcance: que la skill `corrida-orquestada` lo siga, corra el E2E y entregue el reporte (IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023); correr el E2E, escribir la evidencia o mover tickets y features (el paso solo los pide); rechazar en `transition` el cierre de un ticket sin E2E (ver D-001 abajo).
- Usuario o rol afectado: la sesión orquestadora de una corrida (`journey next --wave` es su consulta de cada vuelta, `.valmen/skills/corrida-orquestada/SKILL.md:20,31`) y, a través de ella, el PO, que hoy recibe corridas que terminan en el parte sin E2E ni feature `complete`.
- Comportamiento actual: cuando todos los tickets de la jornada están entregados, `journey next --wave` imprime la ola con «Listos: Ninguno», «En curso: Ninguno» y la lista de entregados, y nada más (`packages/engine/src/journey-wave.ts:400-442`). El motor no dice que falta el E2E de la feature, que la feature tiene todos sus tickets cerrados y sigue sin `complete`, ni que queda armar y entregar el reporte; la skill termina en `journey handoff` (`.valmen/skills/corrida-orquestada/SKILL.md:69-71`). La revisión de la semana lo mide: 47 cierres sin E2E ni prueba del PO y 19 de 40 tickets del sincronizador cerrados antes de su E2E (`.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:84-85,130`).
- Comportamiento esperado: `journey next --wave` añade una sección «Siguiente paso de la jornada» con, en este orden y solo cuando aplica: 1) por cada feature cuyos tickets de la jornada están todos entregados (`awaiting_user_tests`, `in_qa`, `qa_approved`, `closed`) y alguno de los que siguen sin `closed` no tiene evidencia `x-e2e`: «corre el E2E de la feature <slug> y anéxalo con `valmen add-evidence --id <ID> --kind x-e2e …`», nombrando esos tickets, antes de cerrarlos; 2) por cada feature con todos los tickets de su grafo en `closed` y estado distinto de `complete`/`archived`: `valmen feature verify <slug>` y `valmen feature advance <slug> --to complete`; 3) con la ola agotada (sin listos ni en curso ni esperas de ventana) y sin pasos 1–2 pendientes: `valmen journey report --id <JORNADA>` para entregar al PO y `valmen journey handoff --id <JORNADA>` para cerrar la jornada; 4) con la jornada cerrada (`closedAt`), dice que la jornada está cerrada y no pide nada más. Sin nada de eso, la sección dice «Ninguno: sigue la ola.».

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el motor solo calcula el siguiente paso **por ticket** (`computeNextStep`, `packages/engine/src/next-step.ts:161`; `qa_approved` manda directo a `closed` sin mirar E2E, `:558-570`) y la **ola** de la jornada (`calcularOlaDeJornada`, `packages/engine/src/journey-wave.ts:197`), que clasifica en listos, en curso, en espera y entregados y se detiene ahí: un ticket entregado solo se anota en `entregados` (`:267-270`) y `renderOlaDeJornada` no tiene más secciones (`:400-442`). Ninguna función une la jornada con sus features: el registro de la jornada no guarda feature (`Journey`, `packages/engine/src/journeys.ts:100-102`, sobre `JourneyRevisionInput` `:66-73`), y el vínculo ticket→feature solo existe en `procedenciaDeTicket` (`packages/engine/src/provenance.ts:55`). Las piezas que el paso necesita ya existen y nadie las consulta desde la jornada: el tipo de evidencia E2E `KIND_E2E = "x-e2e"` (`packages/engine/src/journey-report.ts:40`, decisión D-001 de FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023) y su lectura (`:163-171`); el estado del grafo y lo que bloquea `complete` (`featureTicketStatuses` y `blockersToComplete`, `packages/engine/src/feature-verify.ts:55,111`; `completeFeature` exige `verify.md` y todos cerrados, `:253-284`); el estado de la feature (`readFeature(...).row.state`, `packages/engine/src/features.ts:133,148`); el cierre de la jornada (`closedAt`, `packages/engine/src/journeys.ts:101`, que `jornadaVigente` respeta en `packages/engine/src/journey-advance.ts:128-130`). Es el mismo patrón que AP-014 (`.valmen/memory/aprendizajes.md:115-123`): la capacidad existía y el siguiente paso no la consultaba.
- Hipótesis pendientes: ninguna que bloquee el plan. Tres se resuelven con decisiones del agente, a ratificar: D-001, el paso **pide** el E2E y no se añade un rechazo en `transition` a `closed` sin `x-e2e` (lo que el motor pide queda visible, D1-B; un rechazo duro rompería el cierre de tickets de feature en proyectos sin ambiente de pruebas, donde R-COR-004 dice que el E2E queda para la persona); D-002, el E2E se exige solo a los tickets que vienen de una feature (R-COR-004 habla de «los tickets de una feature»), y a los que siguen sin `closed` (a un cerrado ya no se le puede anteponer); D-003, la feature se ofrece para `complete` solo con **todos** los tickets de su grafo en `closed` (R-COR-005, «con todos sus tickets cerrados»), sin sugerir `--pendientes-del-po`: eso lo decide una persona. Queda por fijar en el plan si el paso vive en `OlaDeJornada` (campo nuevo) o en una función aparte que `journeyNextCommand` llama; las dos son de solo lectura.
- Consumidores afectados: `journeyNextCommand` (`packages/cli/src/commands.ts:4325-4364`, imprime en `:4358`); `OlaDeJornada`/`renderOlaDeJornada` (`packages/engine/src/journey-wave.ts:96-105,400`), exportados por `packages/engine/src/index.ts:50` y probados en `tests/journey-wave.test.ts` y `tests/journey-ola-cli.test.ts` (sus aserciones son `toContain`/`toEqual` sobre campos, ninguna fija la salida completa, `tests/journey-wave.test.ts:230-290`, `tests/journey-ola-cli.test.ts:37-110`). El MCP solo nombra `journey next` en un texto de ayuda (`packages/mcp/src/tools.ts:2809`) y no cambia; la vista y el servidor no consumen la ola. La skill `corrida-orquestada` lo consumirá en IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023.
- Archivos y flujo investigados: `journey next --wave` → `journeyNextCommand` (`packages/cli/src/commands.ts:4325`) → `calcularOlaDeJornada` (`packages/engine/src/journey-wave.ts:197`): lee la jornada (`readJourneys`, `:205-215`), los estados del registro (`allDocuments`, `:227-232`), paradas, worktrees y actividad, y clasifica (`:259-364`); → `renderOlaDeJornada` (`:400`). El reporte (`armarReporteDeJornada`, `packages/engine/src/journey-report.ts`) y el parte que cierra la jornada (`journey handoff`, `packages/engine/src/journeys.ts:152` `cerrarJornada`) son los comandos que el paso nombra. El cierre de feature: `valmen feature verify`/`feature advance --to complete` (`packages/cli/src/features.ts:183-186`, `packages/engine/src/feature-verify.ts:253`, máquina en `packages/core/src/feature.ts:65`).
- Riesgos y compatibilidad: cambio aditivo y de solo lectura: no escribe en el registro (la prueba existente C18 de `tests/journey-ola-cli.test.ts:97-110` lo fija y debe seguir en verde), no cambia formatos append-only ni la clasificación de la ola. La salida de `journey next` gana una sección al final; quien la lea por líneas no pierde nada de lo que ya imprimía. Leer el `tickets.yaml` de cada feature por ticket cuesta una lectura por feature: `procedenciaDeTicket` recorre todas las features por ticket (`packages/engine/src/provenance.ts:55-80`), aceptable para jornadas de decenas de tickets. Una feature con `tickets.yaml` ilegible o sin `feature.md` no debe tumbar la ola: el paso de esa feature se omite con un aviso. Riesgo de importación circular si `journey-wave.ts` importa `journey-report.ts`; se evita leyendo `KIND_E2E` desde un módulo nuevo o moviendo la constante sin cambiar su valor.
- Impactos de sync, migración, Docker o despliegue: ninguno: es una consulta de solo lectura del motor y del CLI del harness, sin datos sincronizados, sin migraciones, sin contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), con su respuesta «Aprobar el plan (Recomendado)» del 2026-10-23, tras el rechazo del revisor por no recibir el diagnóstico (`packages/engine/src/reviewer.ts:80`); se evalúa con `valmen gate plan --evaluator cascade`.
- Alcance: el siguiente paso de la jornada en `valmen journey next --wave`: un módulo nuevo del motor, de solo lectura, que lo calcula desde el registro (E2E pendiente por feature, feature por cerrar, reporte por entregar, jornada cerrada) y su sección en la salida del comando. Exclusiones: la skill `corrida-orquestada` (IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023); correr el E2E o escribir su evidencia; rechazar en `transition` el cierre sin E2E (D-001); el siguiente paso por ticket de `computeNextStep`; `calcularOlaDeJornada` y `renderOlaDeJornada` no cambian; no se expone por MCP ni por el servidor.
- Pasos ordenados:
  1. Prueba primero: crear `tests/jornada-siguiente-paso.test.ts` sobre un registro temporal con `crearEntornoOla`, `ticketEn`, `enJornada` y `crearJornada` (`tests/helpers/ola.ts`), una feature temporal con `feature.md` y `tickets.yaml` (como `conFeature`, `tests/jornada-reporte.test.ts:85-128`), evidencia `x-e2e` anexada al bloque `## Evidencia` del ticket (como `conEvidencia`, `:65-83`) y el cierre de la jornada con `cerrarJornada`; llama a `siguientePasoDeJornada` y a `journeyNextCommand` y cubre C1–C18; se observa en rojo antes del paso 2 (C1–C18).
  2. `packages/engine/src/journey-next-step.ts` (nuevo): `siguientePasoDeJornada({ project, journey, ola })` devuelve `{ pasos: PasoDeJornada[], avisos: string[] }`, con `PasoDeJornada = { tipo: "e2e" | "cerrar-feature" | "reporte" | "cerrada", feature: string | null, tickets: string[], texto: string }`. Agrupa los tickets de la jornada por la feature que da `procedenciaDeTicket` (`packages/engine/src/provenance.ts:55`); los que no vienen de una feature no entran en E2E ni en cierre (D-002). Paso `e2e`: si todos los tickets de esa feature en la jornada están en `ESTADOS_ENTREGADOS` (`packages/engine/src/journey-wave.ts:30`) y alguno que sigue sin `closed` no tiene en `## Evidencia` una entrada con `kind === KIND_E2E` (`packages/engine/src/journey-report.ts:40`), nombra esos tickets —«abiertos»: fuera de `closed`— y el comando `valmen add-evidence --id <ID> --kind x-e2e --description <ruta o pasos> --reference <commit:…>`. Paso `cerrar-feature`: si `readFeature(...).row.state` (`packages/engine/src/features.ts:133`) no es `complete` ni `archived` y `blockersToComplete(featureTicketStatuses(paths, slug), false)` (`packages/engine/src/feature-verify.ts:55,111`) está vacío, nombra `valmen feature verify <slug>` y `valmen feature advance <slug> --to complete` (D-003). Paso `reporte`: sin `closedAt`, con la ola «agotada» —`ola.listos` y `ola.enCurso` vacíos, sin espera por `ventana`— y sin pasos `e2e` ni `cerrar-feature`, nombra `valmen journey report --id <JORNADA>` para entregarlo al PO con la ratificación en lote y `valmen journey handoff --id <JORNADA>` que cierra la jornada. Paso `cerrada`: con `closedAt` y sin otros pasos, dice que la jornada se cerró y la fecha. Una feature sin `feature.md` o con un grafo que no se lee se omite con un aviso que la nombra, sin lanzar. `renderSiguientePasoDeJornada(resultado)` imprime «Siguiente paso de la jornada:» con los pasos numerados en el orden e2e, cerrar-feature, reporte, cerrada, o «- Ninguno: sigue la ola.», y los avisos. Exportar desde `packages/engine/src/index.ts` (C1–C17).
  3. `packages/cli/src/commands.ts`: en `journeyNextCommand` (`:4325-4364`), tras `calcularOlaDeJornada` y con la `jornada` que ya lee (`:4352`), llamar a `siguientePasoDeJornada` y añadir `renderSiguientePasoDeJornada` entre `renderOlaDeJornada(ola)` y el aviso de árbol sucio (`:4358`), dentro del mismo `withAccessMode("ask", …)` para que no escriba (C1, C11, C15, C16, C17, C18).
  4. `packages/cli/src/main.ts`: la línea de ayuda de `journey next --wave` (`:277-279`) dice que también imprime el siguiente paso de la jornada (sin criterio: texto de ayuda).
  5. Verde y regresión: `npx vitest run tests/jornada-siguiente-paso.test.ts tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/jornada-reporte.test.ts tests/jornada-cerrada.test.ts tests/cli-mensajes-coherencia.test.ts` y `npx tsc --build tsconfig.build.json`; con el CLI compilado del worktree, `node packages/cli/dist/main.js journey next --wave` sobre el registro real (verificación funcional, no criterio) (C19, C20).
- Impactos declarados: ninguno; sin sincronización, migración, contenedores ni despliegue.
- Tamaño previsto: unas 480 líneas (170 de producción: 150 del módulo del motor, 15 del comando, 5 de ayuda e índice; 310 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <hash>`): borra el módulo nuevo, su `export`, la prueba nueva, las líneas de `journeyNextCommand` y la línea de ayuda. El paso no escribe en el registro, así que no hay datos que deshacer.

## Criterios de aceptación

- [x] C1: (R-COR-004) con los tickets de una feature de la jornada todos entregados, uno abierto sin evidencia `x-e2e` hace que `journey next --wave` imprima «Siguiente paso de la jornada» con un paso E2E de esa feature.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C2: el paso E2E nombra cada ticket abierto de la feature que no tiene evidencia `x-e2e`.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C3: el paso E2E nombra el comando `valmen add-evidence --id <ID> --kind x-e2e`.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C4: con un ticket de la feature en la jornada todavía en `in_progress`, no hay paso E2E de esa feature.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C5: con evidencia `x-e2e` en cada ticket abierto de la feature, no hay paso E2E de esa feature.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C6: un ticket de la jornada que no viene de ninguna feature no genera paso E2E.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C7: (R-COR-005) con la feature fuera de `complete` con todos los tickets de su grafo en `closed`, el paso nombra `valmen feature verify <slug>`.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C8: ese mismo paso nombra `valmen feature advance <slug> --to complete`.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C9: con la feature ya en `complete`, no hay paso de cierre de feature.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C10: con un ticket del grafo de la feature en `awaiting_user_tests`, no hay paso de cierre de feature.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C11: con la ola agotada sin otros pasos de la jornada, el paso nombra `valmen journey report --id <JORNADA>`.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C12: ese mismo paso nombra `valmen journey handoff --id <JORNADA>`.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C13: con un ticket listo para despachar en la ola, no hay paso de reporte.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C14: con un paso E2E pendiente, no hay paso de reporte.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C15: con la jornada cerrada por `journey-closed`, la sección dice que la jornada está cerrada sin paso de reporte.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C16: sin ningún paso que aplicar, la sección dice «Ninguno: sigue la ola.».
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C17: una feature de la jornada sin `feature.md` deja que `journey next --wave` salga con 0, con un aviso que nombra el slug.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C18: `journey next --wave` con pasos de la jornada calculados deja idéntico todo el árbol del registro.
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts -->
- [x] C19: las pruebas existentes de la ola siguen en verde.
      <!-- test: npx vitest run tests/journey-wave.test.ts tests/journey-ola-cli.test.ts -->
- [x] C20: el monorepo compila.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Se siguió el plan aprobado sin salirse de él. Prueba primero: `tests/jornada-siguiente-paso.test.ts` se escribió antes que el módulo y se observó en rojo (20 de 20 fallaban: `siguientePasoDeJornada` no existía); después se implementó hasta verde.

- `packages/engine/src/journey-next-step.ts` (nuevo, solo lectura): `siguientePasoDeJornada({ project, journey, ola })` devuelve `{ pasos, avisos }` y `renderSiguientePasoDeJornada` lo imprime («Siguiente paso de la jornada:», pasos numerados en el orden e2e, cerrar-feature, reporte, cerrada, o «- Ninguno: sigue la ola.», y los avisos). Agrupa los tickets de la jornada por `procedenciaDeTicket` (D-002: los que no vienen de una feature no entran). Paso `e2e`: todos los tickets de la feature en la jornada entregados (`ola.entregados`) y alguno fuera de `closed` sin evidencia `x-e2e` (`KIND_E2E`). Paso `cerrar-feature` (D-003): feature fuera de `complete`/`archived` y `blockersToComplete(featureTicketStatuses(...), false)` vacío; nombra `valmen feature verify` y `valmen feature advance --to complete`, sin `--pendientes-del-po`. Paso `reporte`: sin `closedAt`, sin pasos anteriores y con la ola agotada (sin listos, sin en curso y sin espera por `ventana`). Paso `cerrada`: con `closedAt` y sin otros pasos. Una feature sin `feature.md` (o con uno inválido) se omite con un aviso que nombra el slug; un grafo ilegible omite solo el cierre, con aviso; un ticket ilegible cuenta como sin E2E, con aviso.
- `packages/engine/src/index.ts`: exporta el módulo.
- `packages/cli/src/commands.ts`: `journeyNextCommand` añade la sección entre la ola y el aviso de árbol sucio, dentro del mismo `withAccessMode("ask", …)`.
- `packages/cli/src/main.ts`: la ayuda de `journey next --wave` dice que también imprime el siguiente paso.
- Los comandos del texto van entre comillas invertidas: así `tests/cli-mensajes-coherencia.test.ts` (R-MSG-002) los valida contra la tabla de comandos (sin ellas, dos comandos en una frase se leían como una sola cita).
- Sin cambios en `calcularOlaDeJornada`, `renderOlaDeJornada`, `transition`, MCP ni servidor. Ninguna prueba existente se editó.
- Verificación funcional con el CLI compilado del worktree: `node packages/cli/dist/main.js journey next --wave` sobre el registro real imprime la ola y «Siguiente paso de la jornada: - Ninguno: sigue la ola.» (hay tickets en curso).

## Pruebas

- Directorio: la raíz del repositorio (el worktree o el checkout tras integrar).
- Ambiente: Node 24 y `npm install` hecho; sin red ni servicios. Las pruebas usan un registro temporal.
- Comandos y resultado esperado (todo en verde):
  - `npx vitest run tests/jornada-siguiente-paso.test.ts`: 20 pruebas en una tabla por regla (E2E, cierre de feature, reporte y jornada cerrada, y el comando con solo lectura y el aviso de feature sin `feature.md`). C1–C18.
  - `npx vitest run tests/journey-wave.test.ts tests/journey-ola-cli.test.ts tests/jornada-reporte.test.ts tests/jornada-cerrada.test.ts tests/cli-mensajes-coherencia.test.ts`: regresión de la ola, del comando `journey next --wave` y de la coherencia de los comandos citados. C19.
  - `npx tsc --build tsconfig.build.json`: sin salida. C20.
- Validación manual (opcional, no es criterio): `node packages/cli/dist/main.js journey next --wave` en un registro con una jornada vigente; al final aparece «Siguiente paso de la jornada:».
- Resultado de la sesión: 111 pruebas en verde en los seis archivos, `tsc` sin errores, `eslint` sin hallazgos en los archivos nuevos, 19 archivos de prueba que mencionan USAGE o `journey next` (401 pruebas) en verde.
- Limitación: el paso no corre el E2E ni escribe su evidencia (D-001): solo lo pide.

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-10-24",
    "build_reference": "commit:58011e85138dfdf4ea05949fdb850d68902b37b3",
    "environment": "local, main 58011e85, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-10-24",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar y cerrar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-10-24",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-autonoma sobre una copia del repositorio con el CLI de main: siguiente paso pide E2E, reporte con 6 secciones, jornada en fecha local con UTC ya en 24-oct, parte que anexa journey-closed una sola vez, /api/journeys con la vigente y ?todas=1; salida en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "commit:17c5fd77628907f4b542729c593375bdf032d0b6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-10-24",
    "kind": "automated-test",
    "description": "npx vitest run completa con --max-old-space-size=8192: 302 archivos, 5646 pruebas en verde; E2E de la feature en .valmen/features/corrida-autonoma/e2e/e2e-20261023.txt",
    "reference": "worktree:sha256:64111e51414343ed9b37e19e1444e3928688589d15f9cd454890a927698a0ea0",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/commands.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-next-step.ts",
      "tests/jornada-siguiente-paso.test.ts"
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
    "date": "2026-10-24",
    "technical_summary": "journey next --wave agrega «Siguiente paso de la jornada»: E2E de la feature pendiente, cierre de la feature y reporte con parte.",
    "functional_summary": "El motor le dice al orquestador cuándo correr el E2E, cerrar la feature y entregar el reporte.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Aditivo y de solo lectura en la salida de journey next."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-10-24",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión de subagente (implementación, claude-sonnet-5-5); el cliente no expone el agregado de tokens, sin números.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-sonnet-5-5",
    "confidence": "low",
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
    "date": "2026-10-23",
    "at": "2026-10-23T22:43:27.524Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-24T00:18:52.202Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿El motor rechaza en transition el cierre de un ticket de feature sin evidencia x-e2e, o solo lo pide el siguiente paso de la jornada?\",\"eleccion\":\"Solo lo pide el siguiente paso de journey next; transition no cambia\",\"alternativas\":[\"rechazo duro en transition a closed\",\"aviso en computeNextStep por ticket\"],\"criterio\":\"D1-B: lo que el motor pide queda visible; un rechazo duro rompería el cierre en proyectos sin ambiente de pruebas, donde R-COR-004 deja el E2E a la persona\",\"fuente\":\".valmen/features/corrida-autonoma/design.md:3-11; .valmen/features/corrida-autonoma/spec/s1-corrida/spec.md (R-COR-004)\",\"reversion\":\"Añadir la guarda en packages/engine/src/transition.ts en un ticket aparte\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-24T00:18:52.649Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿A qué tickets de la jornada exige el paso la evidencia E2E?\",\"eleccion\":\"Solo a los que vienen de una feature (procedenciaDeTicket) y siguen sin closed, cuando todos los de esa feature en la jornada están entregados\",\"alternativas\":[\"a todos los tickets de la jornada\",\"también a los ya cerrados\"],\"criterio\":\"R-COR-004 habla de los tickets de una feature y de anteponer el E2E al cierre; a un cerrado ya no se le puede anteponer\",\"fuente\":\"packages/engine/src/provenance.ts:55; packages/engine/src/journey-report.ts:40\",\"reversion\":\"Cambiar el filtro de la función del paso; sin datos persistidos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-24T00:18:53.010Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cuándo pide el paso cerrar la feature y con qué banderas?\",\"eleccion\":\"Solo con todos los tickets del grafo en closed y la feature fuera de complete/archived; feature verify y feature advance --to complete, sin sugerir --pendientes-del-po\",\"alternativas\":[\"ofrecer --pendientes-del-po con tickets en awaiting_user_tests\"],\"criterio\":\"R-COR-005 dice con todos sus tickets cerrados; aceptar pendientes del PO es una declaración que hace una persona\",\"fuente\":\"packages/engine/src/feature-verify.ts:111,253\",\"reversion\":\"Relajar la condición a blockersToComplete(estados, true)\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-24T00:19:10.137Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-24T00:22:31.021Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-24T00:26:56.554Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261024-FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"El plan respalda los criterios C4, C5 y C10, la cobertura de criterios y la compatibilidad hacia atrás. No respalda \\\"corresponde_a_la_investigacion\\\": el artefacto no incluye ningún diagnóstico con el que comparar el plan. Con una sola proposición sin respaldo, la decisión es rechazar.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-24T00:27:47.316Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan Andrade (recibo GR-20261024-FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023-plan-1, canal cli, decidida 2026-10-24T00:27:47.308Z): Aprobar el plan (Recomendado)"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-24T00:27:47.732Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"source\":\"cli\",\"quote\":\"Aprobar el plan (Recomendado)\",\"planHash\":\"sha256:7b39a7c8218a0dc1551238c1ad10d20e638bbdee01b5ccb717ff6f7cda04dce4\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-24T00:27:48.188Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan Andrade (fuente cli), plan sha256:7b39a7c8218a0dc1551238c1ad10d20e638bbdee01b5ccb717ff6f7cda04dce4."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-24T00:27:48.188Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-24T00:28:26.855Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-24T00:31:48.519Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-24T00:33:11.385Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T00:33:34.976Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":550,\"borradas\":2,\"total\":552,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:08.999Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:01.099Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:53.516Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:53.882Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:54.204Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:54.405Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:54.597Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:54.786Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:55.005Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
