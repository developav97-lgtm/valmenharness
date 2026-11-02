---
schema_version: 2
id: BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101
title: Fechas de día del registro con el time-zone del proyecto
type: BUGFIX
module: ENGINE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101

## Solicitud original

Parte del sprint: La política por defecto versionada cubre todo salvo SECURITY, las fechas de día salen con la zona del proyecto y npm run typecheck pasa en verde.
- R-FEC-001: Toda fecha de día que escribe el harness DEBE salir con el `time-zone` del proyecto
- R-FEC-002: Los instantes NO DEBEN cambiar de formato
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Toda fecha de día que escribe el harness DEBE salir con el `time-zone` del proyecto Los instantes NO DEBEN cambiar de formato
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: las fechas de día (`AAAA-MM-DD` y `AAAAMMDD`) que el harness **escribe** en el registro o en un id —eventos y bloques del ticket, `created`/`updated`, ids de recibo `GR-`, ids `APA-`/`QAA-`/`DEL-`, cupo diario de autorizaciones, aprendizajes, estándares, memoria, rango por defecto del reporte, `released-at` por defecto de `deliver-manifest`, el parte de Hermes, el texto «terminó el …» de la delegación y la rama de trabajo resuelta— pasan a salir de una sola función con el `time-zone` de `.valmen/config.yaml`. Fuera de alcance: los instantes (`at`, `createdAt`, `decidedAt`, `usedAt`, `revokedAt`), que siguen en ISO UTC con `Z`, y los lectores que solo muestran o agrupan instantes ya escritos (lista en Diagnóstico). No se reescribe nada ya registrado.
- Usuario o rol afectado: el PO y los agentes que trabajan después de las 19:00 de Bogotá (00:00 UTC): el registro dice dos días distintos para el mismo momento, y el cupo diario de las autorizaciones se reinicia a las 19:00 locales.
- Comportamiento actual: conviven tres relojes. (1) UTC: los sitios con `toISOString().slice(0, 10)` (18 en `packages/*/src`, p. ej. `packages/engine/src/gate.ts:436`, `packages/engine/src/append.ts:96`, `packages/engine/src/transition.ts:140`). (2) La zona de la **máquina**: `today()` de `packages/core/src/edit.ts:170-175` con `getFullYear/getMonth/getDate`, que usan los eventos (`packages/core/src/edit.ts:161`, vía `packages/engine/src/mutate.ts:198`), `created` (`packages/engine/src/create.ts:148`), el release, las features y el id `DEL-` (`packages/engine/src/delegation.ts:129`). (3) La zona del **proyecto**: solo la jornada (`packages/engine/src/journey-advance.ts:89-98` con `zonaDelProyecto`, `packages/engine/src/discovery.ts:295`). Con datos reales de este registro: de 1230 recibos con id `GR-AAAAMMDD`, 551 llevan un día distinto del día de Bogotá de su `decidedAt` (p. ej. `GR-20261008-BUGFIX-CLI-JORNADA-CADUCA-MEDIANOCHE-20261007-analysis-1` con `decidedAt` `2026-10-08T01:21:23.402Z`, que es el 7-oct en Bogotá), mientras los 2288 eventos de ticket con `at` después de las 19:00 llevan el día local de la máquina (comprobado con un script sobre `tickets/2026/*/ticket.md` y `.valmen/receipts/*.jsonl`).
- Comportamiento esperado: con `time-zone: America/Bogota` y el reloj en `2026-11-02T01:30:00Z`, todo lo anterior dice `2026-11-01` / `20261101`; sin la clave `time-zone`, la fecha sale en UTC (`2026-11-02`), como hoy la jornada; los instantes no cambian de formato (R-FEC-001, R-FEC-002).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no hay una función de fecha de día del proyecto; cada sitio la calcula por su cuenta. `zonaDelProyecto` (`packages/engine/src/discovery.ts:295-317`) existe pero solo la consumen `packages/engine/src/journey-plan.ts:167` y `packages/engine/src/journey-advance.ts:126,149` (y `packages/cli/src/commands.ts:3180`). Los sitios UTC son `packages/engine/src/append.ts:96`, `packages/engine/src/transition.ts:140` (fecha de QA/evidencia, `transition.ts:662,669`), `packages/engine/src/gate.ts:436` (`defaultReceiptId`, también lo usa `packages/engine/src/code-review.ts:262`), `packages/engine/src/approval-authorization.ts:289,566`, `packages/engine/src/qa-authorization.ts:214,382` (el cupo compara `usedAt.startsWith(dia)` con `dia` UTC), `packages/engine/src/learnings.ts:182`, `packages/engine/src/standards.ts:249,317`, `packages/engine/src/memory.ts:397`, `packages/engine/src/manuales-auditar.ts:849`, `packages/cli/src/commands.ts:1761`, `packages/cli/src/hermes.ts:1428,1483,1530,1552`, `packages/adapter/src/config.ts:1098` (`resolveWorkBranch`) y los textos de delegación `packages/engine/src/delegation.ts:255` y `packages/cli/src/delegation.ts:227,619,643` (`at.slice(0, 10)`). Los sitios de zona de máquina son los ocho llamadores de `today()`: `packages/core/src/edit.ts:161`, `packages/engine/src/mutate.ts:198`, `create.ts:148`, `release.ts:177`, `features.ts:212,291`, `feature-verify.ts:232`, `feature-assets.ts:275`, `delegation.ts:129`; y `packages/engine/src/report.ts:312` (`defaultReportRange` con `getDate()` local). Consecuencia comprobada en un mismo cambio: `transition.ts:140` fecha la entrada de QA en UTC mientras `mutate.ts:198` fecha el evento en la zona de la máquina, y `packages/cli/src/hermes.ts:1530` pide a `contarAprobacionesDelDia` (`packages/engine/src/approval-eligibility.ts:633`, que compara el `date` local del evento) el día UTC.
- Hipótesis pendientes: (a) que alguna prueba existente fije `now` en horario nocturno sin `time-zone` y espere el día local de la máquina en un evento o en `created`: con la decisión de que sin clave se usa UTC, esa prueba se pondría en rojo; se detecta corriendo los archivos de prueba de los módulos tocados y, si aparece, se detiene y se reporta (no se edita). (b) `buscar_memoria` no devolvió antecedentes del síntoma (solo AP-011, ajeno).
- Consumidores afectados: el registro de tickets (eventos, `created`/`updated`, QA, evidencia), los recibos de compuerta y su orden por id, las autorizaciones de aprobación y de QA (id y cupo diario: `packages/engine/src/approval-eligibility.ts:267,433`, `packages/engine/src/reviewer.ts:642`, `packages/engine/src/qa-eligibility.ts:125`, `packages/engine/src/qa-policy-close.ts:126`), la memoria y los estándares, `valmen report` y `GET /api/report` (`packages/server/src/server.ts:1271`), `valmen deliver-manifest`, el parte de Hermes y `valmen delegation`. Quedan fuera, por ser lectores de instantes ya escritos, `packages/engine/src/usage.ts:108`, `packages/engine/src/precision.ts:111`, `packages/engine/src/journey-limits.ts:19`, `packages/engine/src/budget.ts:288`, `packages/adapter/src/kanban.ts:257`, `packages/engine/src/external-skills.ts:166`, los `validUntil.slice(0, 10)` de `packages/cli/src/commands.ts:3435,3513,3704,3737`, y las vistas del servidor `packages/server/src/inicio.ts:63` y `packages/server/src/portafolio.ts:71`.
- Archivos y flujo investigados: `packages/engine/src/discovery.ts:290-317`, `packages/engine/src/journey-advance.ts:89-98`, `packages/core/src/edit.ts:140-175`, `packages/engine/src/mutate.ts:195-230`, `packages/engine/src/append.ts:85-105`, `packages/engine/src/transition.ts:130-150`, `packages/engine/src/gate.ts:425-445`, los cupos de `approval-authorization.ts:560-571` y `qa-authorization.ts:376-387`, `packages/engine/src/approval-eligibility.ts:570-640`, `packages/cli/src/hermes.ts:1424-1556`, `packages/engine/src/report.ts:308-317`, `packages/adapter/src/config.ts:1094-1139`, `packages/engine/src/delegation.ts:120-135,245-258`; la spec `.valmen/features/hallazgos-corrida-eficiente/spec/h2-fechas/spec.md` y el diseño D2 de `.valmen/features/hallazgos-corrida-eficiente/design.md:18-24`; `.valmen/config.yaml:38` y el de SaiOpenCloud (`.valmen/config.yaml:57`) declaran `time-zone: America/Bogota`. Nota: la spec atribuye el «id de ticket nuevo» a `packages/adapter/src/config.ts:1098`, pero esa línea es `resolveWorkBranch`; el id de ticket lo da quien lo crea, y el día de `created` sale de `create.ts:148`.
- Riesgos y compatibilidad: (1) un proyecto **sin** `time-zone` en una máquina fuera de UTC verá sus eventos y `created` en UTC en vez de en la zona de la máquina; los dos proyectos que usan el harness declaran la clave, así que no cambia nada en ellos (decisión del agente, a registrar con `valmen agent-decision`, fuente spec h2 «Sin time-zone» y diseño D2). (2) Una `time-zone` inválida hoy solo rompe la jornada; con el cambio fallará cualquier escritura con el mismo mensaje de `zonaDelProyecto`, que es lo que pide fallar en vez de fechar en silencio. (3) El cupo diario pasa a contar por día local los `usedAt` ya escritos: no se reescriben, se leen convertidos; un uso de las 19:00-24:00 locales cuenta en su día local. (4) Los recibos viejos conservan su id; un id `GR-` nuevo puede coincidir en prefijo con uno viejo del mismo día y `defaultReceiptId` ya toma el mayor número existente (`gate.ts:437-443`), así que no pisa ninguno. (5) `@valmen/core` no lee el disco: `today()` recibe la zona como parámetro opcional y sin ella conserva su comportamiento para quien la llame así.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica del motor y del CLI sobre el registro local; no hay esquema, datos reescritos, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: compuerta `plan` con evaluador `cascade` (el plan toca código de varios módulos). Con APPROVE lo aprueba la política por defecto del PO con `valmen approve-by-authorization`; con REVIEW decide el revisor (`valmen review-agent --record`); un BLOCK es de una persona. Modo: harness completo, porque el cambio toca core, engine, adapter, cli y server.
- Alcance: una función de fecha de día y su uso en los sitios que **escriben** una fecha de día (Diagnóstico, «Causa comprobada»). Exclusiones: los instantes (`at`, `createdAt`, `decidedAt`, `usedAt`, `revokedAt`) no cambian; los lectores de instantes listados en «Consumidores afectados» como fuera no se tocan; no se reescribe ningún dato ya registrado; no se toca `zonaDelProyecto` salvo para reutilizarla.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/fechas-dia-zona-proyecto.test.ts` con un proyecto temporal con `time-zone: America/Bogota` y otro sin la clave, el reloj fijo en `2026-11-02T01:30:00Z` (C1–C18). Correr `npx vitest run tests/fechas-dia-zona-proyecto.test.ts` y ver los casos en rojo antes de tocar código.
  2. `packages/core/src/edit.ts`: nueva `fechaDelDia(ahora: Date, zona?: string): string` con `Intl.DateTimeFormat("en-CA", { timeZone })` y `formatToParts`, más `fechaCompacta` (`AAAAMMDD`); `today(now, zona?)` delega en ella (sin zona conserva la zona de la máquina, para no romper a quien la llame sin zona); `newEvent(..., momento, zona?)` pasa la zona a `today`. Core sigue sin leer el disco (C1, C2).
  3. `packages/engine/src/discovery.ts`: `fechaLocal(root, ahora)` y `fechaLocalCompacta(root, ahora)` junto a `zonaDelProyecto`, que llaman a `fechaDelDia(ahora, zonaDelProyecto(root))`; `packages/engine/src/journey-advance.ts` `jornadaDelDia` pasa a usar `fechaDelDia` para que haya una sola implementación (C1, C2).
  4. Eventos y bloques del ticket: `packages/engine/src/mutate.ts:198,207,209` (`today` y `newEvent` con la zona del proyecto), `packages/engine/src/append.ts:96`, `packages/engine/src/transition.ts:140`, `packages/engine/src/create.ts:148,183` y `packages/engine/src/release.ts:177,223,232` con `fechaLocal(paths.root, …)` (C3, C4, C5, C15, C17).
  5. Ids y recibos: `packages/engine/src/gate.ts:436` (`defaultReceiptId`), `packages/engine/src/manuales-auditar.ts:849`, `packages/engine/src/approval-authorization.ts:289`, `packages/engine/src/qa-authorization.ts:214` y `packages/engine/src/delegation.ts:129` con `fechaLocalCompacta` / `fechaLocal` (C6, C7, C8, C13).
  6. Cupos diarios: `cupoRestanteDeAprobacion` (`packages/engine/src/approval-authorization.ts:566`) y `cupoRestante` (`packages/engine/src/qa-authorization.ts:382`) comparan `fechaLocal(root, new Date(u.usedAt)) === fechaLocal(root, ahora)` en vez de `usedAt.startsWith(dia)`; los `usedAt` escritos no cambian (C9, C10).
  7. Memoria y estándares: `packages/engine/src/memory.ts:397`, `packages/engine/src/learnings.ts:182`, `packages/engine/src/standards.ts:249,317`, `packages/engine/src/features.ts:212,291`, `packages/engine/src/feature-verify.ts:232` y `packages/engine/src/feature-assets.ts:275` con `fechaLocal` (C11, C12).
  8. Delegación y CLI: `packages/engine/src/delegation.ts:255` y `packages/cli/src/delegation.ts:227,619,643` muestran `fechaLocal(root, new Date(at))` en vez de `at.slice(0, 10)`, y el `at` se sigue escribiendo con `toISOString()`; `packages/cli/src/commands.ts:1761` (`released-at` por defecto de `deliver-manifest`) y `packages/cli/src/hermes.ts:1428,1483,1530,1552` (rango, sesiones del día comparadas por día local del instante, aprobaciones del día y fecha del parte) con `fechaLocal` (C14, C16).
  9. Reporte y rama: `defaultReportRange(now, zona = "UTC")` en `packages/engine/src/report.ts:311-317` calcula `hasta` con `fechaDelDia`; sus llamadores `packages/cli/src/commands.ts:1687` y `packages/server/src/server.ts:1271` pasan `zonaDelProyecto(root)`. `resolveWorkBranch(workBranch, fecha, zona = "UTC")` en `packages/adapter/src/config.ts:1095-1099` usa `fechaDelDia` y la validación de `config.ts:1131` le pasa la `time-zone` del mismo documento (C18).
  10. Guarda estructural en `tests/fechas-dia-zona-proyecto.test.ts`: lee `packages/*/src/**/*.ts` y falla si aparece `toISOString().slice(0, 10)` fuera de la lista de lectores declarada en el Diagnóstico (C18).
  11. Verde y regresión: `npx vitest run tests/fechas-dia-zona-proyecto.test.ts` en verde, después las suites existentes de los comandos tocados (C19) y `npx tsc --build tsconfig.build.json` (C20). Si una prueba existente se pone en rojo, se detiene y se reporta en el ticket; no se edita.
- Impactos declarados: ninguno; sin sincronización, sin migración y sin contenedores (`sync_impact`, `migration_impact` y `docker_impact` en false). Los datos ya escritos no se reescriben.
- Tamaño previsto: unas 430 líneas (130 de producción, 300 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket devuelve cada sitio a su reloj anterior; no hay esquema ni datos que deshacer, y las fechas escritas mientras estuvo vigente siguen siendo fechas válidas `AAAA-MM-DD`.

## Criterios de aceptación

- [x] C1 (R-FEC-001): `fechaLocal` devuelve `2026-11-01` para `2026-11-02T01:30:00Z` en un proyecto con `time-zone: America/Bogota`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C2 (R-FEC-001): `fechaLocal` devuelve `2026-11-02` para el mismo instante en un proyecto sin `time-zone`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C3 (R-FEC-001): el evento que deja una transición de ticket a esa hora lleva `date` `2026-11-01`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C4 (R-FEC-001): la entrada de evidencia anexada a esa hora lleva `date` `2026-11-01`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C5 (R-FEC-001): un ticket creado a esa hora lleva `created` `2026-11-01`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C6 (R-FEC-001): el recibo de una compuerta corrida a esa hora lleva un id que empieza por `GR-20261101-`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C7 (R-FEC-001): una autorización de aprobación creada a esa hora lleva un id que empieza por `APA-20261101-`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C8 (R-FEC-001): una autorización de QA creada a esa hora lleva un id que empieza por `QAA-20261101-`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C9 (R-FEC-001): el cupo de aprobación consultado a `2026-11-02T01:30:00Z` descuenta un uso registrado a `2026-11-01T23:00:00Z`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C10 (R-FEC-001): el cupo de QA consultado a `2026-11-02T01:30:00Z` descuenta un uso registrado a `2026-11-01T23:00:00Z`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C11 (R-FEC-001): un aprendizaje guardado a esa hora lleva fecha `2026-11-01`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C12 (R-FEC-001): una propuesta de estándar hecha a esa hora lleva fecha `2026-11-01`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C13 (R-FEC-001): una delegación abierta a esa hora lleva el id `DEL-20261101-001`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C14 (R-FEC-001): el estado de una delegación cerrada a esa hora dice «terminada el 2026-11-01»
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C15 (R-FEC-002): el `at` del evento de esa transición es `2026-11-02T01:30:00.000Z`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C16 (R-FEC-002): el `at` del cierre de esa delegación es `2026-11-02T01:30:00.000Z`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C17 (R-FEC-001): sin `time-zone`, el evento de una transición a esa hora lleva `date` `2026-11-02`
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C18 (R-FEC-001): ningún archivo de `packages/*/src` calcula una fecha de día con `toISOString().slice(0, 10)` fuera de la lista de lectores declarada
      <!-- test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts -->
- [x] C19: las suites existentes de los comandos tocados siguen en verde
      <!-- test: npx vitest run tests/transitions.test.ts tests/receipt-identity.test.ts tests/autorizacion-aprobacion.test.ts tests/autorizacion-qa.test.ts tests/aprendizajes.test.ts tests/memory.test.ts tests/estandares.test.ts tests/delegation.test.ts tests/delegation-fase.test.ts tests/hermes.test.ts tests/report-delivery.test.ts tests/feature-assets.test.ts tests/jornada-fecha-local-heredados.test.ts tests/reglas-integracion.test.ts -->
- [x] C20: los paquetes compilan sin errores de tipos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, en el orden de sus pasos. Tamaño: unas 200 líneas de producción tocadas en 25 archivos y 300 de pruebas.

- Pruebas primero: `tests/fechas-dia-zona-proyecto.test.ts` se escribió y se corrió antes de tocar código (16 de 18 en rojo; C15 y C16, que fijan que los instantes no cambian, ya pasaban y son su guarda de regresión).
- `packages/core/src/edit.ts`: `fechaDelDia(ahora, zona = "UTC")` y `fechaCompacta` con `Intl.DateTimeFormat("en-CA")`; `today(now, zona?)` delega en ella cuando recibe zona y sin zona conserva la de la máquina; `newEvent(..., momento, zona?)` la pasa.
- `packages/engine/src/discovery.ts`: `fechaLocal(root, ahora)` y `fechaLocalCompacta(root, ahora)` sobre `zonaDelProyecto`; `journey-advance.ts` `jornadaDelDia` usa `fechaCompacta` (una sola fórmula).
- Eventos y bloques: `mutate.ts`, `append.ts`, `transition.ts`, `create.ts`, `release.ts`. Ids y recibos: `gate.ts` (`defaultReceiptId`), `approval-authorization.ts`, `qa-authorization.ts`, `delegation.ts`, `manuales-auditar.ts` (opción `zona` en `OpcionesReciboAuditoria`, que pasa `valmen manuales-auditar`). Cupos diarios: `cupoRestanteDeAprobacion` y `cupoRestante` comparan el día local del `usedAt` con el día local de `ahora`; los `usedAt` escritos no cambian.
- Memoria, estándares y features: `memory.ts`, `learnings.ts`, `standards.ts`, `features.ts`, `feature-verify.ts`, `feature-assets.ts`.
- Delegación y CLI: el texto «terminó/terminada el …» y la fecha de la delegación se muestran con `fechaLocal` del instante `at`, que se sigue escribiendo con `toISOString()`; `deliver-manifest` (`released-at` por defecto) y el parte de Hermes (rango, sesiones del día por día local del instante, aprobaciones del día, fecha del parte).
- Reporte y rama: `defaultReportRange(now, zona = "UTC")` calcula `hasta` con `fechaDelDia`, y `valmen report` y `GET /api/report` le pasan `zonaDelProyecto(root)`; `resolveWorkBranch(workBranch, fecha, zona = "UTC")` y la validación de `readIntegrationConfig` le pasan la `time-zone` del mismo documento (una zona inválida se ignora ahí: la rechaza quien lee `time-zone`).
- Guarda estructural (C18): la prueba falla si `packages/*/src` calcula una fecha de día con `toISOString().slice(0, 10)` fuera de dos lectores: `packages/engine/src/budget.ts` (ventana de instantes, ya listado en el Diagnóstico) y `packages/server/src/server.ts` (la validación de que un texto `AAAA-MM-DD` sea una fecha real, que no lee el reloj; no estaba en la lista del Diagnóstico y se agrega aquí).
- Sin cambios de alcance: no se tocó ningún instante, ningún dato registrado ni `zonaDelProyecto`.

## Pruebas

Directorio de ejecución: la raíz del repositorio (`/Users/juanandrade/Desktop/ValmenHarness`, o su worktree `.claude/worktrees/ticket-fechas-dia-zona-proyecto`). Requisitos de ambiente: Node 24, `npm ci` hecho; sin red ni servicios. La prueba fija la zona de la máquina en `Pacific/Auckland` para que ningún reloj coincida por casualidad con el de Bogotá o UTC.

1. `npx vitest run tests/fechas-dia-zona-proyecto.test.ts` — esperado: 18 pruebas en verde (C1–C18). Primera corrida, antes de implementar: 16 en rojo y 2 en verde (C15, C16).
2. `npx vitest run tests/transitions.test.ts tests/receipt-identity.test.ts tests/autorizacion-aprobacion.test.ts tests/autorizacion-qa.test.ts tests/aprendizajes.test.ts tests/memory.test.ts tests/estandares.test.ts tests/delegation.test.ts tests/delegation-fase.test.ts tests/hermes.test.ts tests/report-delivery.test.ts tests/feature-assets.test.ts tests/jornada-fecha-local-heredados.test.ts tests/reglas-integracion.test.ts` — esperado: las suites existentes en verde, sin editar ninguna (C19). Resultado en la implementación: 15 archivos, 291 pruebas en verde con la nueva.
3. `npx tsc --build tsconfig.build.json` — esperado: sin errores de tipos (C20). Resultado: sin salida.
4. Barrido adicional de los módulos tocados: `npx vitest run manuales feature report server release crear jornada journey integracion qa- plantilla referencia` — 60 archivos, 925 pruebas en verde.

Validaciones manuales: ninguna; todo lo pedido es observable por prueba. Limitación declarada: `npx tsc --noEmit -p tsconfig.json` (que usa `npm run typecheck`) sigue reportando errores en `tests/ajustes-proveedores.test.ts` y `tests/portafolio-vista.test.ts`, ajenos a este ticket y a los archivos tocados.

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/fechas-dia-zona-proyecto.test.ts (18 en verde, antes 16 en rojo); regresión C19 (15 archivos, 291 en verde); barrido de módulos (60 archivos, 925 en verde); suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, a las 22:26 de Bogotá (03:26 UTC del 2-nov) el evento salió fechado 2026-11-01 y el instante en UTC, y los recibos llevan GR-20261101

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-01",
    "build_reference": "commit:f3009f69fa65a4185b1916b9010c2197c560acaf",
    "environment": "local, main f3009f69, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-01",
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
    "date": "2026-11-01",
    "kind": "x-e2e",
    "description": ".valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt: E2E de la feature en una copia de main f3009f69 (política DOCS elegible y SECURITY no, validación de 271 y 447 tickets, fechas locales a las 22:26 de Bogotá, plan-amend y su rechazo de entrega, typecheck en 0 y suite de 5920 en verde)",
    "reference": "commit:f3009f69fa65a4185b1916b9010c2197c560acaf",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-01",
    "kind": "automated-test",
    "description": "npx vitest run tests/fechas-dia-zona-proyecto.test.ts (18 en verde, antes 16 en rojo); regresión C19 (15 archivos, 291 en verde); barrido de módulos (60 archivos, 925 en verde); suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, a las 22:26 de Bogotá (03:26 UTC del 2-nov) el evento salió fechado 2026-11-01 y el instante en UTC, y los recibos llevan GR-20261101",
    "reference": "worktree:sha256:a3b9c992180d425fa39a0cf6c57f70925c75bc4778e4c608c1ba805deeffc2f3",
    "point_id": null,
    "affected_files": [
      "packages/adapter/src/config.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/delegation.ts",
      "packages/cli/src/hermes.ts",
      "packages/core/src/edit.ts",
      "packages/engine/src/append.ts",
      "packages/engine/src/approval-authorization.ts",
      "packages/engine/src/create.ts",
      "packages/engine/src/delegation.ts",
      "packages/engine/src/discovery.ts",
      "packages/engine/src/feature-assets.ts",
      "packages/engine/src/feature-verify.ts",
      "packages/engine/src/features.ts",
      "packages/engine/src/gate.ts",
      "packages/engine/src/journey-advance.ts",
      "packages/engine/src/learnings.ts",
      "packages/engine/src/manuales-auditar.ts",
      "packages/engine/src/memory.ts",
      "packages/engine/src/mutate.ts",
      "packages/engine/src/qa-authorization.ts",
      "packages/engine/src/release.ts",
      "packages/engine/src/report.ts",
      "packages/engine/src/standards.ts",
      "packages/engine/src/transition.ts",
      "packages/server/src/server.ts",
      "tests/fechas-dia-zona-proyecto.test.ts"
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
    "date": "2026-11-01",
    "technical_summary": "fechaDelDia en core y fechaLocal(root, ahora) en el motor: las fechas de día (eventos, ids de recibos, autorizaciones, delegación, memoria, reporte, ticket nuevo) salen con el time-zone del proyecto; los instantes siguen en ISO UTC",
    "functional_summary": "Un día registrado es el día del proyecto: en Bogotá, desde las 19:00 ya no se registra el día siguiente",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Las fechas nuevas salen en hora local en los proyectos con time-zone; lo ya escrito no cambia"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": null,
    "model": "claude-sonnet-5-5",
    "reasoning_effort": "high",
    "notes": "Fase de implementación en un subagente de la corrida orquestada; la sesión no expone sus números de tokens ni su costo, y el gasto completo queda en la sesión del orquestador.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-corrida-orquestada",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a342d9e454bbc3bd5",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a342d9e454bbc3bd5, leído de su transcripción. claude-opus-5-5: entrada 110, escritura de caché 114741, lectura de caché 5828832, salida 35567. El total incluye la caché leída.",
    "input_tokens": 114851,
    "output_tokens": 35567,
    "total_tokens": 5979250,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a342d9e454bbc3bd5",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a7bfedd87cd2d01ce",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a7bfedd87cd2d01ce, leído de su transcripción. claude-sonnet-5-5: entrada 150, escritura de caché 165817, lectura de caché 11359846, salida 43916. El total incluye la caché leída.",
    "input_tokens": 165967,
    "output_tokens": 43916,
    "total_tokens": 11569729,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a7bfedd87cd2d01ce",
    "confidence": "high",
    "id": "CONSUMO-003"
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
    "date": "2026-11-01",
    "at": "2026-11-02T02:34:54.078Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T02:42:06.487Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"Sin la clave time-zone, ¿con qué zona salen las fechas de día que hoy usan la zona de la máquina (today() de core: eventos, created, release, features, DEL-)?\",\"eleccion\":\"UTC en todos los sitios, vía zonaDelProyecto, igual que la jornada\",\"alternativas\":[\"Conservar la zona de la máquina solo para los sitios de today()\",\"Usar la zona de la máquina en todos los sitios\"],\"criterio\":\"La spec pide una sola función y fija UTC sin la clave; los dos proyectos que usan el harness declaran America/Bogota, así que no cambia ninguna fecha real; dos semánticas sin clave mantendrían el defecto\",\"fuente\":\".valmen/features/hallazgos-corrida-eficiente/spec/h2-fechas/spec.md:20-23; .valmen/features/hallazgos-corrida-eficiente/design.md:20-24; packages/engine/src/discovery.ts:295\",\"reversion\":\"Revertir el commit del ticket: today() vuelve a la zona de la máquina; no hay datos reescritos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T02:42:10.324Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T02:44:17.409Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:19.716Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:f75521afceaf5acb9149f0721b104a2049f5c6669becfa79e5419da404e46033\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261102-BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101-plan-1\",\"receiptStateHash\":\"sha256:e8fab5fb33bee0581c599fb4f1854da21dcf6bedd41f0d8158739f4559dbae09\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:20.152Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:f75521afceaf5acb9149f0721b104a2049f5c6669becfa79e5419da404e46033."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:20.152Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:44.736Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T03:03:39.510Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T03:03:40.263Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T03:03:59.686Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":642,\"borradas\":93,\"total\":735,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/config.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/delegation.ts\",\"packages/cli/src/hermes.ts\",\"packages/core/src/edit.ts\",\"packages/engine/src/append.ts\",\"packages/engine/src/approval-authorization.ts\",\"packages/engine/src/create.ts\",\"packages/engine/src/delegation.ts\",\"packages/engine/src/discovery.ts\",\"packages/engine/src/feature-assets.ts\",\"packages/engine/src/feature-verify.ts\",\"packages/engine/src/features.ts\",\"packages/engine/src/gate.ts\",\"packages/engine/src/journey-advance.ts\",\"packages/engine/src/learnings.ts\",\"packages/engine/src/manuales-auditar.ts\",\"packages/engine/src/memory.ts\",\"packages/engine/src/mutate.ts\",\"packages/engine/src/qa-authorization.ts\",\"packages/engine/src/release.ts\",\"packages/engine/src/report.ts\",\"packages/engine/src/standards.ts\",\"packages/engine/src/transition.ts\",\"packages/server/src/server.ts\",\"tests/fechas-dia-zona-proyecto.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:12.366Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:12.906Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:29.413Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:39.990Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo se despacha la ola si la corrida pausada de SaiOpenCloud ocupa 2 de los 3 cupos de la máquina?\",\"eleccion\":\"Subir managed-execution-capacity de 3 a 5 durante la corrida y restaurarlo a 3 al cerrarla\",\"alternativas\":[\"Despachar de a uno\",\"Integrar o retirar los worktrees de JOR-20261028\"],\"criterio\":\"Los worktrees de SaiOpenCloud son de una corrida en pausa que el PO retoma el martes; tocarlos no es de esta corrida, y de a uno triplica el tiempo\",\"fuente\":\"DEL-20261101-002; ~/.valmen/bindings.local.yaml:3; mismo criterio que en DEL-20261101-001\",\"reversion\":\"Volver managed-execution-capacity a 3 en ~/.valmen/bindings.local.yaml\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:13.890Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-005\",\"D-002\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:55.892Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:56.444Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:57.098Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:57.328Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:57.564Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:57.792Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:58.015Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
