---
schema_version: 2
id: IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101
title: Política por defecto versionada que cubre todos los tipos salvo SECURITY
type: IMPROVEMENT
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

# IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101

## Solicitud original

Parte del sprint: La política por defecto versionada cubre todo salvo SECURITY, las fechas de día salen con la zona del proyecto y npm run typecheck pasa en verde.
- R-POL-001: La política por defecto DEBE cubrir todo tipo de ticket salvo SECURITY
- R-POL-002: Ampliar la política NO DEBE anular las aprobaciones registradas con su versión anterior
- R-POL-003: Revocar la política DEBE revocar todas sus versiones
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La política por defecto DEBE cubrir todo tipo de ticket salvo SECURITY Ampliar la política NO DEBE anular las aprobaciones registradas con su versión anterior Revocar la política DEBE revocar todas sus versiones
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la política por defecto de aprobación (`POLITICA-POR-DEFECTO`) y la lista de tipos que una autorización de aprobación puede cubrir, en `@valmen/engine`, más los dos lectores que fijan el hash de la política (`approval-eligibility.ts` y `packages/server/src/approval-autorizaciones.ts`). Fuera: umbrales y banda de las compuertas, el registro `.valmen/approval/authorizations.jsonl`, las autorizaciones de QA y SECURITY, que sigue siendo de una persona.
- Usuario o rol afectado: el PO, que hoy tiene que aprobar a mano el análisis y el plan de un ticket DOCS o CLAUDIO aunque la compuerta dé APPROVE; y el agente que corre la jornada, que se detiene en esos tickets.
- Comportamiento actual: la política cubre siete tipos (BUGFIX, IMPROVEMENT, CHORE, FEATURE, SYNC, INTEGRATION, AGENT). Un ticket DOCS o CLAUDIO con la compuerta en APPROVE sale no elegible con el motivo «no lista el tipo DOCS». Visto en DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101: plan en APPROVE y hubo que preguntarle al PO.
- Comportamiento esperado: la política cubre todos los tipos de `TICKET_TYPES` salvo SECURITY (R-POL-001); las aprobaciones ya registradas con el hash de la versión del 2026-10-13 siguen valiendo después de ampliarla (R-POL-002), y revocar `POLITICA-POR-DEFECTO` revoca todas sus versiones (R-POL-003). La versión nueva cita la frase literal del PO del 2026-11-01: «la politica por defecto debería cubrir todos» (`.valmen/features/hallazgos-corrida-eficiente/feature.md:16`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - `TIPOS_APROBABLES` lista siete tipos (`packages/engine/src/approval-authorization.ts:25`) y deja fuera `DOCS` y `CLAUDIO`, que sí existen en `TICKET_TYPES` (`packages/core/src/contract.ts:96`). La política toma esa lista (`packages/engine/src/approval-authorization.ts:381`, `types: [...TIPOS_APROBABLES]`), y la cobertura filtra por tipo (`packages/engine/src/approval-authorization.ts:491`, `a.types.includes(ticket.type.toUpperCase())`): un DOCS no lo cubre ninguna autorización, y `primeraDimensionQueFalla` lo dice (`packages/engine/src/approval-eligibility.ts:306`). Crear una autorización con DOCS desde el CLI también falla (`packages/engine/src/approval-authorization.ts:217`).
  - Ampliar la lista cambia el hash de la política, porque `types` entra en el hash (`packages/engine/src/approval-authorization.ts:103`). Hoy solo existe una versión: `autorizacionesQueRespaldan` agrega `POLITICA_POR_DEFECTO` al registro (`packages/engine/src/approval-authorization.ts:414`), y `autorizacionQueRespalda` busca por id **y** hash (`packages/engine/src/approval-authorization.ts:432`). Una aprobación que cita el hash anterior caería en «no existe en el registro con ese hash» (`packages/engine/src/approval-eligibility.ts:512`), que es lo que valida la transición a `approved` e `in_progress`. Medido: el hash vigente (`sha256:c1bb46dd45f4…`) lo citan 34 tickets de este registro y 130 de SaiOpenCloud (`grep -rl c1bb46dd45f4`).
  - La revocación ya es por id: `conEstado` busca una revocación con `e.id === a.id` (`packages/engine/src/approval-authorization.ts:448`), y `revocarAutorizacionDeAprobacion` acepta `POLITICA-POR-DEFECTO` sin estar en el registro (`packages/engine/src/approval-authorization.ts:339`). Con varias versiones del mismo id, una revocación las alcanza a todas sin cambiar esa función (R-POL-003); falta la prueba que lo fije.
- Hipótesis pendientes:
  - Si las dos versiones entran a la vez en la lista de las que cubren, `autorizacionDeAprobacionQueCubre` devuelve la primera que cubra (`packages/engine/src/approval-authorization.ts:497`): una aprobación nueva de un BUGFIX podría citar la versión anterior. Hay que excluir de la cobertura las versiones reemplazadas. No se ha probado; se fija con una prueba en el plan.
  - Desde cuándo vale la versión nueva. Si su `validFrom` es el 2026-11-01, las pruebas con `AHORA` fijo antes de esa fecha (`tests/politica-por-defecto.test.ts:44`, 2026-10-13) dejarían de encontrar una política vigente, salvo que la versión que aprueba se elija por fecha (la más reciente con `validFrom <= ahora`). Se decide en el plan.
  - `listarAprobacionesAutomaticas` solo conoce la versión vigente (`packages/engine/src/approval-eligibility.ts:560`) y empareja por id y hash, con el id solo como respaldo (`packages/engine/src/approval-eligibility.ts:588`): una aprobación de la versión anterior se listaría como `hash-no-coincide`. Por leer el código, no ejecutado.
  - `CLAUDIO` entra en «todos». El supuesto ya está decidido en la feature (`.valmen/features/hallazgos-corrida-eficiente/feature.md:70`) y en la spec de R-POL-001 (`.valmen/features/hallazgos-corrida-eficiente/spec/h1-politica/spec.md`): la única exclusión por regla es SECURITY (AGENTS.md, «Gates»).
- Consumidores afectados:
  - `packages/engine/src/approval-eligibility.ts:211` y `:230` (elegibilidad y los motivos de lo que no cubre), `:424` (`aprobarPorAutorizacion`), `:510` (`motivoDeAprobacionPorAutorizacionInvalida`, que usan la transición y la validación) y `:560` (lista de aprobaciones automáticas, que consumen `packages/cli/src/commands.ts` y `packages/cli/src/hermes.ts`).
  - `packages/engine/src/reviewer.ts:608` y `:753` (el revisor de un REVIEW).
  - `packages/server/src/approval-autorizaciones.ts:44` (estado de la aprobación por defecto en Mission Control, que fija `POLITICA_POR_DEFECTO.hash`).
  - `packages/engine/src/authorization-options.ts:69` (los tipos que ofrece la pantalla de autorizaciones).
  - Por id, sin hash, no cambian: `packages/engine/src/agent-decisions.ts:113` (ratificación) y `packages/engine/src/next-step.ts:216`.
- Archivos y flujo investigados: `packages/engine/src/approval-authorization.ts` (constantes, hash, registro, política, cobertura, cupo), `packages/engine/src/approval-eligibility.ts` (elegibilidad → `aprobarPorAutorizacion` → validación de la aprobación), `packages/engine/src/reviewer.ts`, `packages/engine/src/authorization-options.ts`, `packages/server/src/approval-autorizaciones.ts`, `packages/core/src/contract.ts:96`, y las pruebas `tests/politica-por-defecto.test.ts`, `tests/autorizacion-aprobacion.test.ts`, `tests/autorizacion-aprobacion-canales.test.ts`, `tests/elegibilidad-aprobacion.test.ts`, `tests/pantalla-autorizaciones.test.ts`, `tests/proyecto-ajustes-servidor.test.ts` y `tests/decisiones-del-agente.test.ts`. Memoria: `buscar_memoria` con «política por defecto TIPOS_APROBABLES DOCS hash» no trae una causa resuelta; AP-014 (`.valmen/memory/aprendizajes.md:115`) es el antecedente de la política, no de su versión.
- Riesgos y compatibilidad:
  - Anular en silencio las aprobaciones en curso: es el riesgo principal (R-POL-002). La versión del 2026-10-13 se conserva con sus campos exactos, y una prueba fija su hash literal `sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a`.
  - Una prueba existente cambia a propósito: `tests/pantalla-autorizaciones.test.ts:130` afirma la lista exacta de siete tipos de `approval.types`. Ampliar `TIPOS_APROBABLES` la pone en rojo; el plan tiene que declararlo y citarla, o dejar `TIPOS_APROBABLES` igual y ampliar solo la política.
  - Autoridad: el ticket amplía la autorización que aprobaría su propio plan. AGENTS.md («Acciones que nunca se automatizan») deja a una persona crear o ampliar una autorización de aprobación, y un gate no amplía su propia autoridad. El plan lo aprueba el PO, no `approve-by-authorization`, y la frase del PO queda para ratificar.
  - Compatibilidad del registro: no cambia el formato de `authorizations.jsonl` ni el de los eventos `plan-approved`/`analysis-approved`; el campo `version: 1` del renglón sigue siendo la versión del esquema, no la de la política.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es código del motor sin datos persistidos nuevos; el registro de autorizaciones y los tickets ya escritos no se reescriben.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), compuerta `plan` con el evaluador `cascade` en REVIEW; la aprobación es del PO, no de `approve-by-authorization`: el ticket amplía la autorización que aprobaría su propio plan, y crear o ampliar una autorización de aprobación es de una persona (AGENTS.md, «Acciones que nunca se automatizan»; un gate no amplía su propia autoridad).
- Alcance y exclusiones: se tocan `packages/engine/src/approval-authorization.ts`, `packages/engine/src/approval-eligibility.ts`, `packages/server/src/approval-autorizaciones.ts`, la prueba nueva `tests/politica-por-defecto-versiones.test.ts` y una aserción de `tests/pantalla-autorizaciones.test.ts`. No se toca `.valmen/approval/authorizations.jsonl`, ni el formato de los eventos de aprobación, ni las autorizaciones de QA (`TIPOS_AUTORIZABLES`), ni los umbrales de las compuertas. Las fechas de día (`APA-AAAAMMDD`, el día del cupo) son del ticket hermano BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101 y no se tocan aquí.
- Decisiones del agente (para ratificar con `valmen ratify`): D-001, la versión que aprueba algo nuevo es la más reciente con `validFrom <= ahora`, y las anteriores solo verifican lo que ya aprobaron; D-002, `TIPOS_APROBABLES` se amplía (no solo la política), y por eso la aserción de siete tipos de `tests/pantalla-autorizaciones.test.ts:130` cambia a propósito.
- Pasos ordenados:
  1. Prueba primero: crear `tests/politica-por-defecto-versiones.test.ts` con un `it` por criterio, nombrado «C1:» … «C12:», sobre un registro temporal (`mkdtempSync`, `writeFixtureTicket` de `tests/helpers/fixtures.ts`, recibo con `buildReceipt`/`appendReceipt` como en `tests/politica-por-defecto.test.ts`) y `AHORA = 2026-11-02T15:00:00.000Z`. Correrla y verla en rojo: C1, C2, C3, C4, C6 y C9 fallan hoy por el tipo, el motivo o el hash; C7, C8, C10, C11 y C12 pasan hoy y se escriben igual, porque fijan lo que el cambio de los pasos 3 a 6 podría romper. (C1–C12)
  2. `packages/engine/src/approval-authorization.ts`, `TIPOS_APROBABLES`: añadir `"DOCS"` y `"CLAUDIO"` al final; sigue sin SECURITY. Esto abre también `crearAutorizacionDeAprobacion` a esos tipos. (C1, C3, C6)
  3. Mismo archivo: congelar la versión del 2026-10-13 como `POLITICA_POR_DEFECTO_20261013`, con sus campos literales —la lista de siete tipos escrita a mano, no `[...TIPOS_APROBABLES]`— para que su hash siga siendo `sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a`. (C7)
  4. Mismo archivo: `POLITICA_POR_DEFECTO` pasa a ser la versión del 2026-11-01: mismo id, `types: [...TIPOS_APROBABLES]`, mismos módulo, riesgo, impactos, etapas, modo y cupo; `validFrom` y `createdAt` `2026-11-01T00:00:00.000Z`; `actor` «Juan Andrade», `source` `politica-por-defecto` y `quote` con la frase literal «Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos». Exportar `VERSIONES_DE_POLITICA_POR_DEFECTO = [POLITICA_POR_DEFECTO_20261013, POLITICA_POR_DEFECTO]`, de la más antigua a la más nueva. (C1, C9)
  5. Mismo archivo: nueva `politicaPorDefectoEn(ahora)`, la última versión con `validFrom <= ahora` o `undefined`; y nueva `politicaPorDefectoVigente(root, ahora)`, esa versión con su estado (`conEstado`). `autorizacionesQueRespaldan` agrega **todas** las versiones (no solo la vigente) cuando el registro no trae una entrada con ese id, para que `autorizacionQueRespalda` encuentre por id y hash la que firmó una aprobación anterior. `autorizacionDeAprobacionQueCubre` filtra sobre el registro más solo `politicaPorDefectoEn(ahora)`, para que una aprobación nueva nunca cite una versión reemplazada. La revocación sigue por id en `conEstado` y alcanza a todas. (C8, C9, C11, C12)
  6. `packages/engine/src/approval-eligibility.ts`: en `elegibilidadDeAprobacion` (`:230`) la lista de vigentes usa `politicaPorDefectoVigente` en vez del hash fijo; el motivo de SECURITY (`:241`) pasa a «un ticket SECURITY no admite autorización: lo aprueba una persona»; en `listarAprobacionesAutomaticas` (`:560`) se agregan todas las `VERSIONES_DE_POLITICA_POR_DEFECTO`, para que una aprobación de la versión anterior no salga como `hash-no-coincide`. (C4, C10)
  7. `packages/server/src/approval-autorizaciones.ts`, `estadoPorDefecto` (`:44`): consultar `politicaPorDefectoVigente(root, ahora)` en vez de `POLITICA_POR_DEFECTO.hash`, así Mission Control informa el estado de la versión vigente. (C13)
  8. `tests/pantalla-autorizaciones.test.ts:130`, «C8 a C12 las constantes del motor»: la lista esperada de `approval.types` pasa de siete a nueve tipos, con `DOCS` y `CLAUDIO` al final. Es el único cambio a una prueba existente, porque el pedido cambia a propósito esa constante (D-002); cualquier otra prueba existente que se ponga en rojo detiene la implementación y se reporta en el ticket. (C5)
  9. Correr `npx vitest run tests/politica-por-defecto-versiones.test.ts` hasta verde, luego la regresión de C13 y `npx tsc --build tsconfig.build.json` (C14). Refactorizar con las pruebas en verde.
- Impactos declarados: ninguno. El ticket no declara sincronización, migración ni contenedores; no hay datos persistidos nuevos ni registros reescritos.
- Tamaño previsto: unas 340 líneas (80 de producción, 260 de pruebas), 14 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): `git revert` del commit de implementación. Ojo: si para entonces hay aprobaciones registradas con el hash de la versión del 2026-11-01, revertir del todo las deja sin respaldo («no existe en el registro con ese hash») y vuelven a una persona; para revertir sin eso, se quitan `DOCS` y `CLAUDIO` de la versión vigente agregando una tercera versión y se conserva la del 2026-11-01 en `VERSIONES_DE_POLITICA_POR_DEFECTO`. Para apagar la política sin tocar código: `valmen approval-authorize revoke --id POLITICA-POR-DEFECTO --actor <tú> --reason "<motivo>"`.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-POL-001): un plan DOCS de riesgo `normal`, sin impactos y con la compuerta `plan` en APPROVE sale elegible por `POLITICA-POR-DEFECTO`.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C1:" -->
- [x] C2 (R-POL-001): ese plan DOCS, aprobado por la política, deja el ticket en `approved`.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C2:" -->
- [x] C3 (R-POL-001): un plan CLAUDIO de riesgo `normal`, sin impactos y con la compuerta en APPROVE sale elegible por `POLITICA-POR-DEFECTO`.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C3:" -->
- [x] C4 (R-POL-001): un plan SECURITY con la compuerta en APPROVE no sale elegible, con un motivo que dice que lo aprueba una persona.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C4:" -->
- [x] C5 (R-POL-001): las opciones de la pantalla de autorizaciones ofrecen los nueve tipos de `TICKET_TYPES` salvo SECURITY.
      <!-- test: npx vitest run tests/pantalla-autorizaciones.test.ts -t "C8 a C12" -->
- [x] C6 (R-POL-001): una persona puede crear una autorización de aprobación con el tipo DOCS.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C6:" -->
- [x] C7 (R-POL-002): la versión del 2026-10-13 conserva el hash `sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a`.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C7:" -->
- [x] C8 (R-POL-002): un ticket `approved` por la versión del 2026-10-13 pasa a `in_progress` después de la ampliación.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C8:" -->
- [x] C9 (R-POL-002): una aprobación nueva por la política cita el hash de la versión del 2026-11-01.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C9:" -->
- [x] C10 (R-POL-002): la lista de aprobaciones automáticas muestra una aprobación de la versión del 2026-10-13 con estado `vigente`.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C10:" -->
- [x] C11 (R-POL-003): con `POLITICA-POR-DEFECTO` revocada, ni un plan BUGFIX ni uno DOCS salen elegibles.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C11:" -->
- [x] C12 (R-POL-003): con `POLITICA-POR-DEFECTO` revocada, una aprobación registrada por la versión del 2026-10-13 deja de valer.
      <!-- test: npx vitest run tests/politica-por-defecto-versiones.test.ts -t "C12:" -->
- [x] C13 (regresión): las pruebas existentes de autorización, elegibilidad, política por defecto, revisor, ratificación y Mission Control siguen en verde.
      <!-- test: npx vitest run tests/politica-por-defecto.test.ts tests/autorizacion-aprobacion.test.ts tests/autorizacion-aprobacion-canales.test.ts tests/elegibilidad-aprobacion.test.ts tests/agente-revisor.test.ts tests/decisiones-del-agente.test.ts tests/jornada-reporte.test.ts tests/proyecto-ajustes-servidor.test.ts tests/vista-proyecto-ajustes.test.ts tests/revocar-autorizacion-pantalla.test.ts tests/pantalla-autorizaciones.test.ts -->
- [x] C14 (regresión): la compilación de producción pasa sin errores.
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, en orden de prueba primero:

- `tests/politica-por-defecto-versiones.test.ts` (nueva, 11 pruebas C1–C4, C6–C12): vista en rojo antes de implementar (7 fallaban: C1, C2, C3, C4, C6, C7, C9; C8, C10, C11 y C12 pasaban y fijan lo que el cambio podía romper).
- `packages/engine/src/approval-authorization.ts`: `TIPOS_APROBABLES` suma `DOCS` y `CLAUDIO` (sigue sin SECURITY); `POLITICA_POR_DEFECTO_20261013` congelada con campos literales (hash `sha256:c1bb46dd…` intacto); `POLITICA_POR_DEFECTO` es la versión del 2026-11-01 con la frase del PO; `VERSIONES_DE_POLITICA_POR_DEFECTO`, `politicaPorDefectoEn(ahora)` y `politicaPorDefectoVigente(root, ahora)`; `autorizacionesQueRespaldan` agrega todas las versiones y `autorizacionDeAprobacionQueCubre` solo la vigente a `ahora`.
- `packages/engine/src/approval-eligibility.ts`: la lista de vigentes usa `politicaPorDefectoVigente`; el motivo de SECURITY dice «lo aprueba una persona»; `listarAprobacionesAutomaticas` incluye todas las versiones.
- `packages/server/src/approval-autorizaciones.ts`: `estadoPorDefecto` consulta `politicaPorDefectoVigente`.
- `tests/pantalla-autorizaciones.test.ts` («C8 a C12 las constantes del motor»): la lista de `approval.types` pasa a nueve tipos. Único cambio a una prueba existente, declarado por el plan (D-002).

Ninguna otra prueba existente se puso en rojo. No se tocó `.valmen/approval/authorizations.jsonl`.

## Pruebas

Directorio: raíz del repositorio (el worktree del ticket). Requisitos: Node 24 y `npm install` hecho; sin servicios externos.

- `npx vitest run tests/politica-por-defecto-versiones.test.ts` — esperado: 11 pruebas en verde (C1–C4, C6–C12).
- `npx vitest run tests/pantalla-autorizaciones.test.ts -t "C8 a C12"` — esperado: verde; los nueve tipos con `DOCS` y `CLAUDIO` al final (C5).
- `npx vitest run tests/politica-por-defecto.test.ts tests/autorizacion-aprobacion.test.ts tests/autorizacion-aprobacion-canales.test.ts tests/elegibilidad-aprobacion.test.ts tests/agente-revisor.test.ts tests/decisiones-del-agente.test.ts tests/jornada-reporte.test.ts tests/proyecto-ajustes-servidor.test.ts tests/vista-proyecto-ajustes.test.ts tests/revocar-autorizacion-pantalla.test.ts tests/pantalla-autorizaciones.test.ts` — esperado: 11 archivos, 280 pruebas en verde (C13).
- `npx tsc --build tsconfig.build.json` — esperado: sin salida y código 0 (C14).

Validación manual: ninguna requerida. Tras integrar, el PO puede ver en Mission Control que la política por defecto lista nueve tipos y que las aprobaciones ya hechas con la versión del 2026-10-13 siguen `vigente`.

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/politica-por-defecto-versiones.test.ts (11 en verde, antes 7 en rojo); regresión C13 (11 archivos, 280 en verde); npx tsc --build tsconfig.build.json; suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, el plan DOCS sale elegible y el SECURITY no, y validan 271 y 447 tickets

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
    "description": "npx vitest run tests/politica-por-defecto-versiones.test.ts (11 en verde, antes 7 en rojo); regresión C13 (11 archivos, 280 en verde); npx tsc --build tsconfig.build.json; suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, el plan DOCS sale elegible y el SECURITY no, y validan 271 y 447 tickets",
    "reference": "worktree:sha256:e0391af507f596fd984fd3c099e89ff9e1258ea0efb15734547cc20341dddae9",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/approval-authorization.ts",
      "packages/engine/src/approval-eligibility.ts",
      "packages/server/src/approval-autorizaciones.ts",
      "tests/pantalla-autorizaciones.test.ts",
      "tests/politica-por-defecto-versiones.test.ts"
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
    "technical_summary": "La política por defecto queda versionada: la del 2026-10-13 congelada con su hash c1bb46dd y la del 2026-11-01, vigente, con DOCS y CLAUDIO en TIPOS_APROBABLES; las versiones anteriores solo verifican lo que ya aprobaron",
    "functional_summary": "La política por defecto aprueba análisis y planes de todos los tipos salvo SECURITY, y lo ya aprobado con la versión anterior sigue valiendo",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Amplía lo que aprueba la política por defecto en los proyectos que usan el harness (SaiOpenCloud incluido); SECURITY sigue siendo de una persona"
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
    "model": null,
    "reasoning_effort": null,
    "notes": "Sesión del subagente de implementación (claude-sonnet-5-5); no expone los números de la sesión. El gasto completo queda en la sesión orquestadora.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-sonnet-5-5-sin-numeros-expuestos",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ae5daa255043b1fd9",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ae5daa255043b1fd9, leído de su transcripción. claude-opus-5-5: entrada 104, escritura de caché 154144, lectura de caché 5655521, salida 34719. El total incluye la caché leída.",
    "input_tokens": 154248,
    "output_tokens": 34719,
    "total_tokens": 5844488,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ae5daa255043b1fd9",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a4a3f5cad23311eee",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a4a3f5cad23311eee, leído de su transcripción. claude-sonnet-5-5: entrada 66, escritura de caché 128516, lectura de caché 3336051, salida 21209. El total incluye la caché leída.",
    "input_tokens": 128582,
    "output_tokens": 21209,
    "total_tokens": 3485842,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a4a3f5cad23311eee",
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
    "at": "2026-11-02T02:34:53.829Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T02:40:45.364Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T02:44:15.420Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué versión de la política por defecto aprueba algo nuevo, y cuáles solo verifican?\",\"eleccion\":\"La más reciente con validFrom <= ahora aprueba; las anteriores solo verifican por id y hash lo que ya aprobaron\",\"alternativas\":[\"Siempre la última versión, sin mirar la fecha\",\"La versión nueva con el validFrom de la anterior (2026-10-13)\"],\"criterio\":\"Cumple R-POL-002 sin reescribir el registro, no fecha la frase del PO del 2026-11-01 antes de que la dijera y conserva el comportamiento de las pruebas con AHORA fijo del 2026-10-13\",\"fuente\":\".valmen/features/hallazgos-corrida-eficiente/design.md:3 (D1, opción B); packages/engine/src/approval-authorization.ts:497; tests/politica-por-defecto.test.ts:44\",\"reversion\":\"Cambiar politicaPorDefectoEn para que devuelva siempre la última versión de VERSIONES_DE_POLITICA_POR_DEFECTO\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T02:44:15.844Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Se amplía TIPOS_APROBABLES o solo los tipos de la política por defecto?\",\"eleccion\":\"Se amplía TIPOS_APROBABLES con DOCS y CLAUDIO, y la aserción de siete tipos de tests/pantalla-autorizaciones.test.ts:130 cambia a propósito\",\"alternativas\":[\"Dejar TIPOS_APROBABLES igual y ampliar solo la política, sin tocar la prueba existente\"],\"criterio\":\"La spec de R-POL-001 dice que DOCS y CLAUDIO entran en los tipos aprobables; con solo la política, el motivo de elegibilidad seguiría diciendo que una autorización no puede cubrir DOCS y una persona no podría crear una para DOCS\",\"fuente\":\".valmen/features/hallazgos-corrida-eficiente/spec/h1-politica/spec.md:9; packages/engine/src/approval-eligibility.ts:307; packages/engine/src/approval-authorization.ts:217\",\"reversion\":\"Quitar DOCS y CLAUDIO de TIPOS_APROBABLES y poner la lista de nueve tipos solo en la versión vigente de la política\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T02:44:24.639Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T02:55:30.386Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:67f9a4262466e3f890cdaba63543b98f9583f715e03ddb4192cb8095f7f4f9b1\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:08.601Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan Andrade (recibo GR-20261102-IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101-plan-1, canal cli, decidida 2026-11-02T02:56:08.597Z): «Apruebo el plan (Recomendado)», respondido por AskUserQuestion con el REVIEW a la vista. Cada criterio en banda tiene su caso en tests/politica-por-defecto-versiones.test.ts: criterio_02 (el plan DOCS aprobado por la política queda approved), criterio_04 (SECURITY no sale elegible), criterio_07 (la versión del 2026-10-13 conserva su hash c1bb46dd), criterio_09 (la aprobación nueva cita el hash nuevo), criterio_11 (revocada, ni BUGFIX ni DOCS salen elegibles) y criterio_12 (revocada, la aprobación vieja deja de valer). criterio_05 lo cubre la regresión de tests/pantalla-autorizaciones.test.ts, que cambia a propósito (D-002)."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:09.025Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan Andrade (fuente cli), plan sha256:67f9a4262466e3f890cdaba63543b98f9583f715e03ddb4192cb8095f7f4f9b1."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:09.025Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:42.726Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T02:59:30.710Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T03:00:07.832Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T03:00:21.983Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":343,\"borradas\":25,\"total\":368,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/approval-authorization.ts\",\"packages/engine/src/approval-eligibility.ts\",\"packages/server/src/approval-autorizaciones.ts\",\"tests/pantalla-autorizaciones.test.ts\",\"tests/politica-por-defecto-versiones.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:11.304Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:11.814Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:29.004Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:13.308Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:53.965Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:54.341Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:54.664Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:54.901Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:55.110Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:55.312Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:55.515Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
