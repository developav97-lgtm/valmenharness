---
schema_version: 2
id: BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101
title: Fechas de día del registro con el time-zone del proyecto
type: BUGFIX
module: ENGINE
workflow_status: analyzed
qa_status: pending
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

- [ ] R-FEC-001: Toda fecha de día que escribe el harness DEBE salir con el `time-zone` del proyecto
- [ ] R-FEC-002: Los instantes NO DEBEN cambiar de formato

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
  }
]
```
