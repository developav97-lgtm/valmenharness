---
schema_version: 2
id: FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023
title: Reporte final de la corrida armado por el motor con decisiones y REVIEW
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

# FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023

## Solicitud original

Parte del sprint: Las piezas del motor y de las compuertas, cada una verificable sola. Analysis y qa-mechanical sin REVIEW espurio, evento de cierre de jornada, nombre en fecha local con los heredados, cierre sin puntos en verified, reporte final armado por el motor y tope de tamaño al descomponer.
- R-COR-007: El motor DEBE armar el reporte final de la corrida
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El motor DEBE armar el reporte final de la corrida
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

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

- Alcance: un subcomando nuevo de solo lectura, `valmen journey report --id <JOR-…> [--project <id>]`, que arma desde el registro el reporte final de una jornada con seis secciones fijas y en este orden: 1) qué quedó implementado (por ticket, con los requisitos que cubre), 2) cómo funciona, 3) cómo revisarlo (pasos para el PO y ruta de la evidencia E2E), 4) decisiones del agente (una por línea: pregunta, elección y motivo), 5) REVIEW resueltos (compuerta, proposiciones que quedaron bajas y motivo de quien lo resolvió) y 6) pendiente de la persona (lo que debe ratificar, lo detenido y por qué). Lo que el registro no tiene se escribe «sin dato». No escribe nada, no mueve tickets ni cierra la jornada. Fuera de alcance: que la skill lo corra y lo entregue (R-COR-008, IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023), que el siguiente paso de la jornada lo pida (FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023) y registrar la evidencia E2E (R-COR-004).
- Usuario o rol afectado: el PO que recibe la corrida, y el orquestador que hoy redacta el reporte a mano.
- Comportamiento actual: no existe ningún comando que arme el reporte. `journey` solo admite plan, advance, next, brief, handoff, notify-plans, approve-eligible, clear-stop, worktree e install-trigger (`packages/cli/src/main.ts:2032-2066`), y el más cercano, `journey handoff`, lista solo qué probar, los cerrados por política y los sin entregar (`packages/engine/src/journey-handoff.ts:72-78`): no lee `agent-decision` ni recibos. En la corrida de llaves (SaiOpenCloud, 19–23 oct) el orquestador escribió el reporte y dejó fuera las 29 decisiones y el motivo de los 11 REVIEW (`.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md:134-138`).
- Comportamiento esperado: `valmen journey report --id JOR-…` imprime las seis secciones con todas las decisiones del agente de los tickets de la jornada y todos sus REVIEW resueltos con su motivo; un ticket sin evidencia E2E dice «sin dato» en «cómo revisarlo»; una jornada inexistente o un id que no es `JOR-…` falla con mensaje y código de salida, como `journey handoff`.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la funcionalidad no existe; los datos sí, repartidos en tres registros que nadie junta. (1) Los tickets de la jornada y su orden están en la última revisión de `.valmen/journeys/events.jsonl`, que proyecta `readJourneys` (`packages/engine/src/journeys.ts:213`). (2) Las decisiones del agente son eventos `agent-decision` del bloque `## Eventos` con `details` JSON `{id, pregunta, eleccion, alternativas, criterio, fuente, reversion}` (`packages/engine/src/agent-decisions.ts:21`, `:91-106`); lo pendiente de ratificar ya lo calcula `decisionesPorRatificar` (`packages/engine/src/agent-decisions.ts:117`), que incluye las aprobaciones de análisis y plan de la política por defecto o del revisor. (3) Los REVIEW viven en `.valmen/receipts/<ticket>.jsonl` (`packages/engine/src/receipts.ts:33-55`); la versión vigente de cada corrida sale de `currentReceipts` (`packages/engine/src/receipts.ts:72`); un REVIEW resuelto lleva `humanDecision` (persona, `packages/gate/src/receipt.ts:184`, `:375-381`) o `reviewerDecision` con `decision`, `reason` y `porProposicion` (revisor, `packages/engine/src/reviewer.ts:393-395`, `:678-681`); las proposiciones que lo dejaron en revisión son las de `propositions[]` con `inBand` o `effect.outcome` en `review`/`block` y su `description` (`packages/gate/src/decide.ts:355-375`). Comprobado con datos reales del registro: JOR-20261014 tiene 13 tickets, 88 `agent-decision`, 13 ratificaciones y 10 recibos vigentes en `review` (9 resueltos por el revisor, 1 por una persona); JOR-20261023 tiene 9 tickets, 8 decisiones y 1 REVIEW resuelto por el revisor (conteo sobre `tickets/2026/*/ticket.md` y `.valmen/receipts/*.jsonl` en este worktree, script de solo lectura).
- Hipótesis pendientes: ninguna que bloquee el plan; dos huecos del registro se resolvieron con decisiones del agente, a ratificar: D-001, la evidencia E2E se reconoce como entrada de `## Evidencia` con `kind: x-e2e` —el enum no tiene tipo E2E (`packages/core/src/contract.ts:234-243`) y admite extensiones `x-` (`packages/core/src/contract.ts:253`; la fuente de D-001 dice `:252`, la línea del comentario anterior); la entrada tiene `reference` (`packages/engine/src/append.ts:259-266`)—, y los tickets que registran el E2E (R-COR-004) deben usar ese tipo; D-002, «cómo funciona» sale del `functional_summary` del último cierre (`packages/engine/src/report.ts:116`), si no de `## Implementación` cuando no dice «Pendiente.», y si no «sin dato». Los requisitos de cada ticket salen de `coverage[].covered_by` del `tickets.yaml` de su feature (`packages/core/src/tickets-yaml.ts:101-105`), ubicada con `procedenciaDeTicket` (`packages/engine/src/provenance.ts:55`); un ticket que no viene de una feature dice «sin dato». Los pasos para el PO salen del contrato `## Pruebas`, que ya interpreta `leerContrato` (`packages/engine/src/journey-handoff.ts:121-148`, hoy no exportado). Lo detenido sale de `paradasActivas` (`packages/engine/src/autonomous-stops.ts:139`), de recibos vigentes en `block` o en espera de persona según `veredictoDeCompuerta` (`packages/engine/src/receipts.ts:125-143`) y de tickets en `blocked` o `changes_requested`.
- Consumidores afectados: el dispatcher de `journey` en `packages/cli/src/main.ts:2032-2066` y su ayuda (`packages/cli/src/main.ts:283-286`), la tabla de banderas `packages/cli/src/command-table.ts:340-358`, y el índice del motor `packages/engine/src/index.ts`. Lo consumirán después la skill `corrida-orquestada` (R-COR-008) y el siguiente paso de la jornada (FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023, que depende de este). El MCP (`packages/mcp/src/tools.ts`) y el servidor no exponen `journey handoff` y no cambian.
- Archivos y flujo investigados: `packages/cli/src/journey-handoff.ts:50-136` (forma de un subcomando de jornada: valida `JOR-…`, resuelve el proyecto con `proyectoDeLaOla`, `packages/cli/src/commands.ts:4287-4306`, y devuelve `CommandResult`), `packages/engine/src/journey-handoff.ts:199-266` (recorre los tickets de la jornada por `order` con `findTicket`), `packages/engine/src/agent-decisions.ts`, `packages/engine/src/receipts.ts`, `packages/engine/src/reviewer.ts`, `packages/gate/src/receipt.ts`, `packages/engine/src/report.ts`, `packages/engine/src/provenance.ts`, `packages/engine/src/autonomous-stops.ts`, `packages/core/src/contract.ts`, `.valmen/features/corrida-autonoma/spec/s1-corrida/spec.md` (R-COR-007) y `design.md` (D3: lo arma el motor).
- Riesgos y compatibilidad: el comando es nuevo y de solo lectura, no cambia formatos ni registros append-only. El mensaje «journey admite: …» de `packages/cli/src/main.ts:2065` lo fija literal la prueba existente `tests/journey-ola-cli.test.ts:212`: añadir `report` a la lista cambia ese texto a propósito, y el plan tiene que declararlo (regla de pruebas en rojo) o dejar el mensaje intacto. Recibos viejos sin `reviewerDecision`, sin `description` en las proposiciones o con líneas ilegibles (`readReceipts` lanza ante JSON inválido, `packages/engine/src/receipts.ts:51-54`) no deben tumbar el reporte: se dicen «sin dato». Una jornada grande (88 decisiones) da un reporte largo; sin tope de caracteres, como el parte con `SIN_TOPE` (`packages/cli/src/journey-handoff.ts:48`). El texto del registro puede traer un secreto: el parte ya omite el contrato con `scanSecrets` (`packages/engine/src/journey-handoff.ts:157-169`) y el reporte debe hacer lo mismo con lo que imprime.
- Impactos de sync, migración, Docker o despliegue: ninguno; es un comando de solo lectura del CLI del harness, sin sincronización, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: pendiente de la compuerta `plan` (evaluador cascade); si da APPROVE, `valmen approve-by-authorization --stage plan` bajo la política por defecto; si da REVIEW, el revisor con `valmen review-agent --record`. FEATURE de riesgo normal, sin SECURITY, migración ni despliegue.
- Alcance: el subcomando de solo lectura `valmen journey report --id <JOR-…> [--project <id>]` y su módulo del motor. Exclusiones: la skill que lo entrega (R-COR-008), el siguiente paso de la jornada que lo pide (R-COR-004/R-COR-005) y la escritura de la evidencia E2E; no se expone por MCP ni por el servidor; no se guarda el reporte ni se cierra la jornada.
- Pasos ordenados:
  1. Prueba primero: crear `tests/jornada-reporte.test.ts` sobre un registro temporal con `crearEntornoOla`, `crearJornada`, `enJornada` y `ticketEn` (`tests/helpers/ola.ts`), recibos escritos con `appendReceipt` y una feature temporal con `tickets.yaml` y `coverage`; cubre C1–C18 llamando a `journeyReportCommand` y a `armarReporteDeJornada`, y se observa en rojo antes del paso 2 (C1–C18).
  2. `packages/engine/src/journey-handoff.ts`: exportar `leerContrato` (hoy privada, `:121`) sin cambiar su comportamiento, para que el reporte lea los pasos del contrato `## Pruebas` con la misma regla que el parte (C7).
  3. `packages/engine/src/journey-report.ts` (nuevo): `armarReporteDeJornada({ project, journeyId })` devuelve un `ReporteDeJornada` y `renderReporteDeJornada(reporte)` el texto con las seis secciones en el orden de R-COR-007 y la constante `SIN_DATO = "sin dato"`. Lee la jornada con `readJourneys` (falla con `TicketError` EXIT_INVARIANT si no existe, como `armarParteDeJornada`); por ticket, en el orden de la jornada: `findTicket` + `parseTicket`; requisitos de `coverage[].coveredBy` del `tickets.yaml` de la feature que da `procedenciaDeTicket`; «cómo funciona» con `functional_summary` del último `## Cierre`, si no `## Implementación` sin «Pendiente.», si no SIN_DATO (D-002); «cómo revisarlo» con `leerContrato` sobre `## Pruebas`, omitido con el tipo del hallazgo si `scanSecrets` encuentra algo, y la `reference` de la evidencia `kind: x-e2e` (constante `KIND_E2E`, D-001) o SIN_DATO; decisiones de los eventos `agent-decision` (`AGENT_DECISION_ACTION`) con id, pregunta, elección y criterio; REVIEW resueltos de `currentReceipts(readReceipts(...))` con `outcome === "review"` y `humanDecision` o `reviewerDecision` en `approve`, con la compuerta, las proposiciones con `effect.outcome` en `review`/`block` (su `description` o su id) y el `reason` de quien lo resolvió; pendiente de la persona con `decisionesPorRatificar`, los recibos que `veredictoDeCompuerta` deja en `espera-persona` o `bloqueada`, `paradasActivas` filtradas a los tickets de la jornada con su `reason` y `detail`, y los tickets en `blocked` o `changes_requested`. Un `readReceipts` que lanza por una línea ilegible se captura y el ticket dice SIN_DATO en sus REVIEW. Exportar desde `packages/engine/src/index.ts` (C1–C16, C18).
  4. `packages/cli/src/journey-report.ts` (nuevo): `journeyReportCommand(flags, opciones)` con la misma validación de `--id` que `journey handoff` (`/^JOR-…$/`, EXIT_SCHEMA), `proyectoDeLaOla` para el proyecto, `withAccessMode("ask", …)` para que no escriba, e imprime `renderReporteDeJornada`; los errores con `toFailure` (C16, C17, C18).
  5. `packages/cli/src/main.ts`: rama `rest[0] === "report"` en el dispatcher de `journey` (`:2032-2066`), línea de ayuda junto a `journey handoff` (`:283-286`) y `report` en el mensaje «journey admite: …» (`:2065`); `packages/cli/src/command-table.ts:340-358`: `report: { conValor: ["--id", "--project"] }`. Este paso cambia a propósito el texto que fija la prueba existente `tests/journey-ola-cli.test.ts:212`: es la única prueba existente que se edita, solo para añadir `report` a la lista esperada (C19).
  6. Verde y regresión: `npx vitest run tests/jornada-reporte.test.ts tests/jornada-handoff.test.ts tests/jornada-cerrada.test.ts tests/cli-tabla-comandos.test.ts tests/journey-ola-cli.test.ts` y `npx tsc --build tsconfig.build.json`; con el CLI compilado del worktree, `node packages/cli/dist/main.js journey report --id JOR-20261014` sobre el registro real del worktree debe listar sus 88 decisiones y sus 10 REVIEW resueltos (C20 y verificación funcional, no criterio).
- Impactos declarados: ninguno; sin sincronización, migración, contenedores ni despliegue.
- Tamaño previsto: unas 720 líneas (330 de producción: 260 del módulo del motor, 55 del comando, 15 de dispatcher, ayuda y tabla; 390 de pruebas), 20 criterios.
- Si excede el tope: sigue: el reporte es una sola salida de forma fija y partirlo por secciones deja un comando que imprime secciones incompletas y una dependencia más para FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023; el tope es orientativo, avisa y no bloquea (`.valmen/config.yaml:32`). Queda como decisión del agente D-003.
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <hash>`): borra los dos módulos nuevos, la prueba nueva, la rama del dispatcher, la línea de ayuda, la entrada de la tabla y el `export` de `leerContrato`, y devuelve el texto de `tests/journey-ola-cli.test.ts:212`. El comando no escribe en el registro, así que no hay datos que deshacer.

## Criterios de aceptación

- [x] C1: (R-COR-007) `journey report --id <JOR>` sobre una jornada existente imprime las seis secciones del reporte en el orden de la spec.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C2: «Qué quedó implementado» lista cada ticket de la jornada, en el orden de la jornada, con los requisitos que le asigna el `coverage` de su feature.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C3: un ticket de la jornada que no viene de ninguna feature muestra «sin dato» como requisitos.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C4: «Cómo funciona» muestra el `functional_summary` del último cierre del ticket.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C5: un ticket sin cierre muestra en «Cómo funciona» el texto de su `## Implementación`.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C6: un ticket sin cierre con `## Implementación` en «Pendiente.» muestra «sin dato» en «Cómo funciona».
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C7: «Cómo revisarlo» muestra los comandos del contrato `## Pruebas` del ticket.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C8: «Cómo revisarlo» muestra la referencia de la evidencia `x-e2e` del ticket.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C9: un ticket sin evidencia `x-e2e` muestra «sin dato» como evidencia E2E en «Cómo revisarlo».
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C10: con 29 `agent-decision` repartidas entre los tickets de la jornada, «Decisiones del agente» tiene una línea por cada una con la forma «<ticket> D-nnn: <pregunta> → <elección> (<criterio>)».
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C11: con 11 REVIEW resueltos por una persona o por el revisor, «REVIEW resueltos» tiene una entrada por cada uno con la forma «<ticket> <compuerta>: <proposiciones bajas> — <quién>: <motivo>».
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C12: un REVIEW sin resolver no aparece en «REVIEW resueltos».
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C13: un REVIEW sin resolver aparece en «Pendiente de la persona» con su compuerta.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C14: «Pendiente de la persona» lista lo que `decisionesPorRatificar` devuelve para cada ticket de la jornada.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C15: «Pendiente de la persona» lista las paradas activas de los tickets de la jornada con su motivo.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C16: un contrato `## Pruebas` con un secreto no aparece en el reporte, que nombra el tipo de hallazgo sin el valor.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C17: `journey report` con un `--id` que no empieza por `JOR-` sale con código 2.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C18: `journey report` sobre una jornada que no existe sale con código 3.
      <!-- test: npx vitest run tests/jornada-reporte.test.ts -->
- [x] C19: `journey` con un subcomando desconocido nombra `report` en el mensaje «journey admite».
      <!-- test: npx vitest run tests/journey-ola-cli.test.ts -->
- [x] C20: las pruebas existentes de `tests/jornada-handoff.test.ts`, `tests/jornada-cerrada.test.ts`, `tests/cli-tabla-comandos.test.ts` pasan sin editarse.
      <!-- test: npx vitest run tests/jornada-handoff.test.ts tests/jornada-cerrada.test.ts tests/cli-tabla-comandos.test.ts -->

## Puntos

```json
[]
```

## Implementación

Se siguió el plan aprobado, paso por paso, con la prueba primero.

- `tests/jornada-reporte.test.ts` (nuevo, 16 pruebas): se escribió antes que el código y se observó en rojo (el módulo `journey-report` no existía).
- `packages/engine/src/journey-handoff.ts`: `leerContrato` pasa a exportarse, sin cambiar su comportamiento.
- `packages/engine/src/journey-report.ts` (nuevo): `armarReporteDeJornada`, `renderReporteDeJornada`, `SIN_DATO` y `KIND_E2E`. Lee la jornada, los tickets, los eventos `agent-decision`, los recibos vigentes y las paradas activas; es de solo lectura. Todo texto libre del registro pasa por `scanSecrets` y un secreto se reemplaza por su tipo. Un `readReceipts` que lanza por una línea ilegible deja al ticket en «sin dato» en sus REVIEW.
- `packages/cli/src/journey-report.ts` (nuevo): `journeyReportCommand`, con la validación de `--id` de `journey handoff` y `withAccessMode("ask", …)`.
- `packages/cli/src/main.ts`, `packages/cli/src/command-table.ts`: rama `report` del dispatcher, línea de ayuda y entrada de la tabla de banderas.
- `tests/journey-ola-cli.test.ts:212`: la única prueba existente que se edita, a propósito (paso 5 del plan, C19): se añadió `report` a la lista del mensaje «journey admite».
- `packages/engine/src/index.ts`: exporta el módulo nuevo.

Desviación del plan, registrada como D-004: la `reference` de una evidencia solo admite `commit:<sha40>` o `worktree:sha256:<hash>` (`packages/core/src/validators.ts:199`), no una ruta como suponía D-001; el reporte muestra por eso la `description` de la evidencia `x-e2e` (donde va la ruta o el recorrido) y su `reference` entre paréntesis.

Hallazgo para la persona: sobre el registro real, `journey report --id JOR-20261014` lista las 88 decisiones y 6 REVIEW resueltos, no los 10 que contaba el análisis. Los 10 recibos vigentes en `review` son 6 aprobados (5 por el revisor y 1 por una persona), 3 con la decisión del revisor en `reject` y 1 sin decisión; esos 4 los reemplazó una corrida posterior de la misma compuerta. El plan define «resuelto» como `approve` y se respetó; si se quiere listar también el rechazo del revisor, es un cambio chico en `resolucion`.

## Pruebas

Directorio: raíz del worktree del ticket (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-reporte-final-corrida`), con `node_modules` instalado.

- `npx vitest run tests/jornada-reporte.test.ts tests/jornada-handoff.test.ts tests/jornada-cerrada.test.ts tests/cli-tabla-comandos.test.ts tests/journey-ola-cli.test.ts`: 5 archivos y 115 pruebas pasan (16 son las nuevas).
- `npx tsc --build tsconfig.build.json`: sin salida.
- Verificación funcional: `node packages/cli/dist/main.js journey report --id JOR-20261014` sobre el registro del worktree imprime las seis secciones, con las 88 decisiones y 6 REVIEW resueltos (ver Implementación); `--id XX` sale con 2 y `--id JOR-1` con 3.
- Validación manual: leer el reporte de `JOR-20261014` y comprobar que cada ticket trae sus requisitos y que lo que falta dice «sin dato».
- No se corrió la suite completa (`npx vitest run`): la corre el orquestador al integrar.
- `npx tsc --noEmit -p tsconfig.json` falla en pruebas ajenas (`tests/ajustes-proveedores.test.ts`, `tests/portafolio-vista.test.ts`), sin errores en los archivos de este ticket.

Requisitos de ambiente: Node 24 y dependencias instaladas; el CLI compilado con `npx tsc --build tsconfig.build.json`.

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
    "reference": "worktree:sha256:679a095001f8c995a6f607bccbe8d8956bad9c43ffabd80d44b7341fc41649b4",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/command-table.ts",
      "packages/cli/src/journey-report.ts",
      "packages/cli/src/main.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-handoff.ts",
      "packages/engine/src/journey-report.ts",
      "tests/jornada-reporte.test.ts",
      "tests/journey-ola-cli.test.ts"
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
    "technical_summary": "valmen journey report --id arma el reporte de seis secciones desde el registro: implementado, cómo funciona, cómo revisarlo, decisiones, REVIEW resueltos y pendiente.",
    "functional_summary": "Al terminar una corrida el PO recibe qué quedó, cómo revisarlo y cada decisión y REVIEW con su motivo.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Comando nuevo, de solo lectura."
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
    "notes": "Fase implementation en un subagente sonnet lanzado por el orquestador; la sesión no expone números de tokens ni costo, y su gasto queda dentro de la sesión del orquestador.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación sin agregado de la sesión",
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
    "at": "2026-10-23T22:43:26.935Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-10-23",
    "at": "2026-10-23T23:49:52.646Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"Cómo reconoce el reporte la evidencia de punta a punta (E2E) de un ticket, si el enum de evidencia no tiene ese tipo\",\"eleccion\":\"Una entrada de ## Evidencia con kind x-e2e; su reference es la ruta que muestra «cómo revisarlo»\",\"alternativas\":[\"kind x-e2e\",\"kind manual-test con «E2E» en la descripción\",\"un bloque o archivo nuevo de evidencia E2E\"],\"criterio\":\"El contrato admite extensiones con prefijo x- sin tocar el enum ni migrar tickets; reconocerlo por texto libre sería adivinar. Lo adoptan los tickets que registran el E2E (R-COR-004)\",\"fuente\":\"packages/core/src/contract.ts:252\",\"reversion\":\"Cambiar la constante del tipo reconocido en el módulo del reporte; no hay datos escritos con ese tipo todavía\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-10-23",
    "at": "2026-10-23T23:49:53.044Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"De qué campo del registro sale la sección «cómo funciona» de cada ticket\",\"eleccion\":\"functional_summary del último cierre; si no hay cierre, la sección ## Implementación cuando no dice «Pendiente.»; si tampoco, «sin dato»\",\"alternativas\":[\"functional_summary y luego ## Implementación\",\"solo functional_summary\",\"Comportamiento esperado de la descripción funcional\"],\"criterio\":\"Es lo que ya usa el reporte de cerrados para «Se realizó», y la mayoría de los tickets de una jornada se reporta en awaiting_user_tests, antes de cerrar, con ## Implementación escrita; el comportamiento esperado es el pedido, no lo hecho\",\"fuente\":\"packages/engine/src/report.ts:116\",\"reversion\":\"Cambiar el orden de lectura en el módulo del reporte; es de solo lectura y no deja datos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-10-23",
    "at": "2026-10-23T23:50:53.647Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-10-23",
    "at": "2026-10-23T23:54:32.206Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"Se parte el ticket porque el tamaño previsto (unas 720 líneas, 20 criterios) pasa el delivery-budget de 600\",\"eleccion\":\"Sigue como un solo ticket\",\"alternativas\":[\"sigue en un ticket\",\"partir en comando con secciones 1-3 y un segundo ticket con decisiones, REVIEW y pendientes\"],\"criterio\":\"El reporte es una sola salida de forma fija; partirlo deja un comando con secciones incompletas y una dependencia más para FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023; el tope es orientativo, avisa y no bloquea\",\"fuente\":\".valmen/config.yaml:32\",\"reversion\":\"Partir el ticket antes de implementar; después de implementar, revertir el commit y rehacerlo en dos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-10-23",
    "at": "2026-10-23T23:54:36.951Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-10-23",
    "at": "2026-10-23T23:59:30.059Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan asigna cada criterio a un paso y a una prueba concretos. Los puntos en duda (formas de línea, REVIEW pendientes, códigos de salida, compatibilidad) tienen respaldo en los pasos 1 a 6.\",\"planHash\":\"sha256:7f87794dd5cd2c9bd36f8fe82b2a7b96f29caa6fc2e3a83385b8ecffdf47aaed\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261023-FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023-plan-1\",\"receiptStateHash\":\"sha256:ad25c32d998fcd83adb1526bacddbca26965dac30a07834ee6403bfd283c662e\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-10-23",
    "at": "2026-10-23T23:59:36.742Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:7f87794dd5cd2c9bd36f8fe82b2a7b96f29caa6fc2e3a83385b8ecffdf47aaed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-10-23",
    "at": "2026-10-23T23:59:36.742Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-10-23",
    "at": "2026-10-23T23:59:51.917Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-10-23",
    "at": "2026-10-24T00:04:41.451Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"Qué muestra el reporte como evidencia E2E si la reference del contrato de evidencia solo admite commit:<sha40> o worktree:sha256:<hash>\",\"eleccion\":\"La descripción de la evidencia x-e2e (donde va la ruta o el recorrido) seguida de su reference entre paréntesis\",\"alternativas\":[\"solo la reference\",\"la ruta como reference (el validador la rechaza)\",\"un campo nuevo en la evidencia\"],\"criterio\":\"El validador rechaza una ruta en reference (EVIDENCE-001.reference debe ser commit: o worktree:); la ruta del recorrido cabe en description, que es texto libre. Corrige la suposición de D-001 de que la reference era la ruta\",\"fuente\":\"packages/core/src/validators.ts:199\",\"reversion\":\"Mostrar solo la reference en renderReporteDeJornada; el reporte es de solo lectura y no deja datos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-10-23",
    "at": "2026-10-24T00:04:46.540Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-10-23",
    "at": "2026-10-24T00:06:17.262Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-10-23",
    "at": "2026-10-24T00:06:35.109Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿El reporte lista también los REVIEW que el revisor rechazó y una corrida posterior reemplazó?\",\"eleccion\":\"No: lista solo los REVIEW resueltos en approve, como define el plan\",\"alternativas\":[\"Listar también los rechazos reemplazados\"],\"criterio\":\"El reporte describe lo que quedó vigente; un rechazo reemplazado ya no decide nada y el plan aprobado define resuelto como approve\",\"fuente\":\"tickets/2026/FEATURE-ENGINE-REPORTE-FINAL-CORRIDA-20261023/ticket.md (## Plan, definición de resuelto)\",\"reversion\":\"Cambiar el filtro de resolucion en packages/engine/src/journey-report.ts para incluir reject\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-10-23",
    "at": "2026-10-24T00:06:41.333Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":1005,\"borradas\":24,\"total\":1029,\"tope\":600,\"pasaElTope\":true,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-10-23",
    "at": "2026-10-24T01:11:08.574Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:00.614Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\",\"D-004\",\"D-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:48.065Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:48.376Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:48.704Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:48.913Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:49.128Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:49.331Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-10-23",
    "at": "2026-10-24T01:13:49.532Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
