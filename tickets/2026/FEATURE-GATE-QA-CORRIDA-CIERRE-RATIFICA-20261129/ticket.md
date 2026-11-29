---
schema_version: 2
id: FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129
title: La QA de la corrida cierra tickets elegibles sin promoción y entra en ratify
type: FEATURE
module: GATE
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

# FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129

## Solicitud original

Parte del sprint: La QA por agente de los tickets de la corrida cierra sin sombra ni qa-promote y lo cerrado entra en la ratificación en lote.
- R-QAC-004: La QA por agente de la corrida DEBE poder cerrar sin promoción aparte
- R-QAC-005: Lo que cerró la QA de la corrida DEBE entrar en la ratificación en lote
Depende de: SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La QA por agente de la corrida DEBE poder cerrar sin promoción aparte Lo que cerró la QA de la corrida DEBE entrar en la ratificación en lote
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el cierre de QA por política (`valmen qa-policy-close`) para los tickets cubiertos por la autorización v2 de una corrida delegada, y la lista de lo que el agente decidió o aprobó que `valmen ratify`, `closed` y `valmen journey report` consumen. No cambia la autorización de corrida (la creó SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129), ni `qa-agent`, ni la sombra de las autorizaciones permanentes.
- Usuario o rol afectado: el PO, que delega una corrida y hoy tendría que correr 20 tickets en sombra y `qa-promote` antes de que un ticket de la corrida cierre; y el orquestador, que corre `qa-agent` y `qa-policy-close` sobre cada ticket.
- Comportamiento actual: `cerrarQaPorPolitica` se niega mientras `modoEfectivoDeQaAgent` no devuelva `close` (exige `qa-agent.mode: close` y una promoción registrada), aunque una autorización de corrida vigente cubra el ticket. Y un ciclo de QA cerrado por política no deja nada que `decisionesPorRatificar` liste: el ticket pasa a `closed` sin que la persona vea ese cierre en `valmen ratify` ni en el reporte de la jornada.
- Comportamiento esperado: un ticket que una autorización v2 vigente cubre (y que pasa `qa-eligibility` completa, con recibo de `qa-agent` aprobado del HEAD actual) cierra su ciclo de QA sin sombra ni promoción, atribuido a la autorización y a la frase del PO. Ese cierre deja un evento que entra en `decisionesPorRatificar`: `closed` exige `valmen ratify` y el reporte de la jornada lo lista con la autorización de corrida. Un ticket fuera de la corrida, o cubierto solo por una autorización permanente v1, conserva el comportamiento de hoy: en sombra no cierra y su cierre no entra en la ratificación.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): (1) la sombra frena el cierre sin mirar qué autorización cubre al ticket: `packages/engine/src/qa-policy-close.ts:49-56` llama a `modoEfectivoDeQaAgent` antes de leer el ticket y la autorización, y falla si el modo no es `close` (`packages/engine/src/qa-shadow.ts:163-179`: exige `qa-agent.mode: close` **y** una promoción en el registro de promociones (`qaPromotionsPath`), que `promoverQaAgent` solo concede con 20 comparaciones concordantes, `qa-shadow.ts:107-152`). La autorización de corrida (`crearAutorizacionDeCorrida`, `packages/engine/src/qa-authorization.ts:269-312`, `version: 2` con `delegation` y `tickets`) ya está en `autorizacionQueCubre` (`qa-authorization.ts:401-436`), pero el cierre nunca la distingue de una permanente: el chequeo de autorización llega después, en `qa-policy-close.ts:110-135`. (2) Lo cerrado por política no entra a la ratificación: `qaApproveByPolicy` anota la acción `qa-approved-by-policy` con un texto libre (`packages/engine/src/append.ts:1037`, y `tests-result-by-policy` en `append.ts:909`), y `decisionesPorRatificar` solo recoge `agent-decision` y las aprobaciones de análisis y plan de la política por defecto (`packages/engine/src/agent-decisions.ts:25,118-160`). Por eso `transition` a `closed` no se detiene (`packages/engine/src/transition.ts:712-717`) y `journey report` no lo lista (`packages/engine/src/journey-report.ts:326-330,466-477`). Reproducido con datos reales: `tests/qa-sombra.test.ts:219-223` (sombra rechaza el cierre antes de escribir nada, pasa hoy) y el recorrido de `tests/qa-por-politica.test.ts:145-176` con `promover()`: sin la promoción el mismo ticket se niega.
- Hipótesis pendientes: (a) que `decisionesPorRatificar` deba recibir la raíz para consultar el registro de autorizaciones: se descarta, porque es una función pura sobre el ticket y los consumidores (`packages/server/src/inicio.ts`, `packages/server/src/turno.ts`, `journey-relevo.ts`) no la tienen; la acción propia del evento lleva la autorización, la delegación y la frase. (b) Si los cierres por una autorización permanente v1 también deben ratificarse: el spec solo lo pide para la corrida (R-QAC-005), y exigirlo cambiaría el cierre de tickets que hoy cierran sin ratify; se deja fuera y se registra con `valmen agent-decision` (conservador y reversible). (c) La frase de AGENTS.md «Empieza en sombra hasta que una persona promueva la política» (`packages/adapter/src/templates.ts:146`, AGENTS.md:270) queda incompleta para la corrida, pero `tests/plantillas-compactas.test.ts:48` fija el tope en 11 700 B con 41 B de margen y subirlo es decisión del PO: no se toca en este ticket y queda como pendiente de redacción.
- Consumidores afectados: `cerrarQaPorPolitica` (`qa-policy-close.ts`), su comando `qaPolicyCloseCommand` (`packages/cli/src/commands.ts:4294-4312`), `qaApproveByPolicy` (`append.ts:992`), `decisionesPorRatificar` y todo lo que la lee: `valmen ratify` (`commands.ts:4177`, `agent-decisions.ts:186-213`), la transición a `closed` (`transition.ts:712`), `journey report` (`journey-report.ts:328`), el relevo de jornada (`journey-relevo.ts:301`), la vista Inicio y Turno del servidor (`packages/server/src/inicio.ts:80`, `packages/server/src/turno.ts:174`, `packages/server/src/server.ts:1410`). `concordanciaEnSombra` (`qa-shadow.ts:55`) ya ignora los ciclos con confirmación por política, así que los cierres de la corrida no cuentan para los 20 de la promoción permanente. Los avisos `QA aprobada por política` (`notify.ts:640-655`, `hermes.ts:927`) siguen iguales.
- Archivos y flujo investigados: `qa-authorization.ts` (autorización v2, vencimiento con la delegación, `autorizacionQueCubre` con id de ticket, riesgo real e impactos), `qa-eligibility.ts` (las seis reglas, entre ellas la autorización y el diff), `qa-policy-close.ts` (recibo aprobado del HEAD y árbol, elegibilidad, autorización del recibo vigente, cupo, escritura a `in_qa` y `qa_approved`), `qa-shadow.ts`, `qa-policy-verify.ts` (el cierre por política cita la autorización por id y hash aunque ya haya vencido: sigue siendo creíble después de `delegation finish`), `agent-decisions.ts`, `journey-report.ts`, `transition.ts`, `append.ts`. Memoria: `valmen memory search` no trae una causa raíz previa; los tickets parecidos son FEATURE-ENGINE-QA-PERIODO-SOMBRA-20261005 y SECURITY-ENGINE-QA-POR-POLITICA-20261005 (el origen de la sombra y de la atribución por política). Flujo: `qa-agent` deja el recibo con la autorización (`qa-agent.ts`) → `qa-policy-close` (hoy: sombra, ticket, recibo, elegibilidad, autorización, cupo, escritura) → `valmen ratify` → `closed`.
- Riesgos y compatibilidad: el cierre sin sombra solo se abre si `autorizacionQueCubre` devuelve una autorización v2 vigente para ese id de ticket, su riesgo real y sus impactos; el resto del cierre (recibo del HEAD y árbol actuales, elegibilidad completa con las seis reglas, la autorización del recibo igual a la vigente, cupo) no cambia y se sigue comprobando después, así que la sombra no se salta nada que no sea la sombra. Una delegación terminada o una autorización revocada deja de cubrir y el ticket vuelve al camino de la sombra. Compatibilidad: la acción nueva solo la escribe el cierre de corrida; las versiones anteriores del motor la ignoran en `decisionesPorRatificar` (no rompen), el bloque de eventos es append-only y no hay datos que migrar; las autorizaciones v1 y los tickets ya cerrados por política no se tocan. Riesgo funcional: los tickets de una corrida que hoy llegaban a `closed` sin `ratify` pasarán a pedirlo, que es lo que pide R-QAC-005. SECURITY, SYNC, INTEGRATION y AGENT siguen fuera por tipo (`TIPOS_AUTORIZABLES`, `qa-eligibility.ts:TIPOS_NUNCA_ELEGIBLES`).
- Impactos de sync, migración, Docker o despliegue: ninguno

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

- [ ] R-QAC-004: La QA por agente de la corrida DEBE poder cerrar sin promoción aparte
- [ ] R-QAC-005: Lo que cerró la QA de la corrida DEBE entrar en la ratificación en lote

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
    "at": "2026-11-29T18:34:38.226Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T20:04:37.124Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
