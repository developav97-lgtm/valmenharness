---
schema_version: 2
id: FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129
title: La QA de la corrida cierra tickets elegibles sin promoción y entra en ratify
type: FEATURE
module: GATE
workflow_status: closed
qa_status: approved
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

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por Juan David Andrade con valmen approve («Apruebo el plan (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Alcance: `packages/engine/src/qa-policy-close.ts` (cierre sin sombra para la autorización v2), `packages/engine/src/append.ts` (`qaApproveByPolicy` anota la acción de corrida), `packages/engine/src/agent-decisions.ts` (`decisionesPorRatificar` la lista), el mensaje de `qaPolicyCloseCommand` en `packages/cli/src/commands.ts` y la prueba nueva `tests/qa-corrida-cierre.test.ts`.
- Exclusiones: la autorización de corrida y su vencimiento (ya integrados), `qa-agent`, `qa-eligibility`, `modoEfectivoDeQaAgent` y la promoción de las autorizaciones permanentes; la redacción de la frase de sombra en `templates.ts`/`AGENTS.md` (D-003, tope de plantillas); el reporte de la jornada solo se prueba, no se edita.
- Pasos ordenados:
  1. Pruebas primero (C1 a C10, C12): crear `tests/qa-corrida-cierre.test.ts` con un repositorio git real y `qa-agent` de verdad, al estilo de `tests/qa-por-politica.test.ts:60-144`, una autorización v2 hecha con `crearAutorizacionDeCorrida` sobre una delegación registrada y `qa-agent.mode` sin promoción; verlas en rojo (la sombra rechaza, no hay evento ni pendiente). Cada prueba lleva el título de su criterio.
  2. `packages/engine/src/qa-policy-close.ts`, `cerrarQaPorPolitica`: leer el ticket y calcular `autorizacionQueCubre` antes de la comprobación de sombra (líneas 49-56 y 110-135); la sombra solo se omite cuando la cubre una autorización con `version === 2` y `source === DELEGACION_FUENTE`; en cualquier otro caso `modoEfectivoDeQaAgent` y su mensaje quedan como hoy. El resto del cierre (recibo del HEAD y árbol, `elegibilidadQa`, autorización del recibo igual a la vigente, cupo) no se toca. El resultado `CierrePorPolitica` añade `porCorrida: boolean` (C1, C2, C4, C5, C6).
  3. `packages/engine/src/append.ts`, `qaApproveByPolicy`: parámetro opcional `corrida?: { authorizationId, hash, delegation, quote, receipt }`; con él, la misma escritura atómica lleva `accion` `qa-approved-by-run-authorization` y `detalles` en JSON; sin él, `qa-approved-by-policy` como hoy. La constante de la acción vive en un módulo sin ciclo de importación con `append.ts` y `agent-decisions.ts` (C3, C10).
  4. `packages/engine/src/agent-decisions.ts`, `decisionesPorRatificar`: una rama para esa acción que devuelve `{ evento, tipo: "aprobacion", resumen }` con la autorización, la delegación, el recibo y la forma de reabrir; cuenta desde la última `agent-decisions-ratified` como las demás, así `transition` a `closed` (`transition.ts:712`), `ratificarDecisiones`, `journey report` (`journey-report.ts:328`), el relevo, Inicio y Turno la ven sin cambios (C7, C8, C9).
  5. `packages/cli/src/commands.ts`, `qaPolicyCloseCommand`: cuando `porCorrida`, añade la línea de que el cierre es de la autorización de la corrida y entra en `valmen ratify --id <ID>` (C12).
  6. Compilar y verlas en verde: `npx tsc` y los archivos de prueba del ticket, más los existentes `tests/qa-sombra.test.ts`, `tests/qa-por-politica.test.ts`, `tests/decisiones-del-agente.test.ts` y `tests/jornada-reporte.test.ts` sin editarlos (C11); si alguno falla se detiene y se reporta.
  7. Entrega: sección `## Pruebas` con el contrato, `valmen secrets`, commit WIP y `awaiting_user_tests`.
- Impactos declarados: sin sincronización (no hay datos sincronizados ni clientes que actualizar: el evento nuevo es un renglón más del bloque de eventos que un cliente sin actualizar ignora), sin migración (no cambia ningún esquema ni hay orden de aplicación; los tickets ya cerrados por política no se reescriben) y sin contenedores (no hay imagen ni publicación).
- Tamaño previsto: unas 420 líneas (70 de producción, 350 de pruebas), 12 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert`): el cierre vuelve a exigir la promoción y `decisionesPorRatificar` deja de listar el cierre de corrida. Datos: los eventos `qa-approved-by-run-authorization` ya escritos son append-only y quedan inertes sin el código (un lector viejo no los reconoce); los tickets que ya cerraron su QA por la corrida conservan su ciclo, que `qa-policy-verify` sigue validando por id y hash. Nada se borra ni se reescribe.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: R-QAC-004: Un ticket de la corrida, elegible, con recibo de qa-agent aprobado, cierra su ciclo por política aunque la QA por agente siga en sombra
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "cierra sin sombra ni promoción" -->
- [x] C2: R-QAC-004: El ciclo cerrado cita como confirmación la autorización de la corrida, con su id y hash, en vez de a un modelo
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "ciclo atribuido a la autorización de la corrida" -->
- [x] C3: R-QAC-004: El evento del cierre guarda la autorización, la delegación, la frase del PO
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "evento con autorización delegación y frase" -->
- [x] C4: R-QAC-004: Un ticket fuera de la delegación sigue rechazado por sombra sin escribir nada
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "fuera de la corrida sigue en sombra" -->
- [x] C5: R-QAC-004: Un ticket de la corrida cuya delegación terminó vuelve a rechazarse por sombra
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "delegación terminada vuelve a sombra" -->
- [x] C6: R-QAC-004: Un ticket de la corrida que deja de ser elegible no cierra, aunque la autorización de corrida lo cubra
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "no elegible no cierra" -->
- [x] C7: R-QAC-005: decisionesPorRatificar lista el cierre de la corrida con la autorización, la delegación, el recibo
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "lista el cierre de la corrida por ratificar" -->
- [x] C8: R-QAC-005: La transición a closed se rechaza hasta que la persona ratifica el cierre de la corrida
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "closed exige ratificar el cierre de la corrida" -->
- [x] C9: R-QAC-005: El reporte de la jornada nombra los dos cierres de la corrida con su autorización
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "reporte de la jornada nombra los cierres" -->
- [x] C10: R-QAC-005: Un cierre por una autorización permanente no deja evento de corrida ni entra en la ratificación
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "autorización permanente no entra en la ratificación" -->
- [x] C11: R-QAC-004: Las pruebas existentes de sombra, cierre por política, decisiones del agente, reporte de la jornada siguen en verde
      <!-- test: npx vitest run tests/qa-sombra.test.ts tests/qa-por-politica.test.ts tests/decisiones-del-agente.test.ts tests/jornada-reporte.test.ts -->
- [x] C12: R-QAC-005: qa-policy-close de un ticket de la corrida avisa que el cierre entra en valmen ratify
      <!-- test: npx vitest run tests/qa-corrida-cierre.test.ts -t "aviso de ratificar en qa-policy-close" -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, sin salirse del alcance:

- `packages/engine/src/qa-policy-close.ts`: `cerrarQaPorPolitica` calcula `autorizacionQueCubre` antes de la comprobación de sombra; solo la omite si cubre una autorización `version === 2` con `source === DELEGACION_FUENTE`. `CierrePorPolitica` añade `porCorrida`.
- `packages/engine/src/qa-corrida-accion.ts` (nuevo, sin ciclos): la acción `qa-approved-by-run-authorization`.
- `packages/engine/src/append.ts`: `qaApproveByPolicy` acepta `corrida` y, con él, escribe en la misma escritura el evento con autorización, hash, delegación, frase y recibo.
- `packages/engine/src/agent-decisions.ts`: `decisionesPorRatificar` lista ese evento (tipo `aprobacion`).
- `packages/cli/src/commands.ts`: `qaPolicyCloseCommand` avisa que el cierre entra en `valmen ratify`.
- `tests/qa-corrida-cierre.test.ts`: 11 pruebas (C1 a C10, C12), vistas en rojo antes de implementar.

## Pruebas

Directorio: raíz del worktree (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-qa-corrida-cierre-ratifica`). Ambiente: Node 24, git y `npm run build` hecho; sin servicios externos.

- `npx vitest run tests/qa-corrida-cierre.test.ts`: 11 pruebas pasan (C1 a C10 y C12).
- `npx vitest run tests/qa-sombra.test.ts tests/qa-por-politica.test.ts tests/decisiones-del-agente.test.ts tests/jornada-reporte.test.ts`: siguen en verde, sin editarlas (C11).
- Cada criterio corre con el comando que lleva debajo.
- Validación manual: ninguna.
- Resultado del PO: aprobado — «si dale la A porfa» (2026-11-29, en la sesión de la corrida), que autorizó la opción A: el orquestador corre por CLI los comandos de los criterios y cierra el ticket. Los 35 comandos `test:` de los tres tickets dieron rc=0 en el checkout principal (scratchpad/qa-cli.log).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "commit:44d70e1d0a3821a7c2d9e86887dcb153f1a978f4",
    "environment": "checkout principal, Node 24, CLI compilado",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "si dale la A porfa"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de qa-autorizada-por-corrida en verde: `npx vitest run`",
    "reference": "commit:c56cc5908472da1807e1dec705a7310da0c73179",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (mismo método que aceptó el PO en orquestacion-tramos) en un repositorio temporal con HOME aislado. 7 flujos pasan: 1) grant crea la autorización v2 ligada a la DEL, qa-authorize list la muestra y create --source delegacion sale con 3; 2) la cobertura solo alcanza al ticket de la corrida (no al ajeno, SECURITY, sync_impact ni riesgo alto), por script porque no hay comando CLI; 3) un grant con VALMEN_UNATTENDED=1 no crea la autorización y avisa; 4) qa-agent más qa-policy-close cierran en sombra citando la autorización de la corrida, ratify lo lista y el ticket ajeno no cierra; 5) delegation finish la vence y deja de cerrar; 6) revoke la revoca; 7) drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada. Log: scratchpad/e2e-qac/e2e.log",
    "reference": "commit:6462fa9a37edd6a956dc77241bfb468e4d4500f6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI repetido tras corregir los puntos de la revisión final, en un repositorio temporal con HOME aislado. Pasan los 7 flujos y las 5 comprobaciones nuevas: 0) sin qa-run-authorization el grant no crea la v2 y avisa; 1 y 6) con la clave el grant crea la v2, list la muestra, create --source delegacion falla y revoke la revoca; 2) solo cubre el ticket de la corrida y gana sobre una v1 anterior; 3) un grant desatendido no la crea; 4) el cierre por política cita la v2 y entra en ratify, y el ajeno no cierra; 5) vence con finish, con stop y con un DEL corrupto, y list no se rompe; 7) el drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada y Cfg.missing. Log: scratchpad/e2e-qac-2/e2e.log",
    "reference": "commit:0342416abc9ebcb24b001d36e222551c9f8aca22",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "12 comandos test: de los criterios en verde (rc=0); suite completa 371 archivos / 6400 pruebas en verde; E2E por CLI repetido en verde",
    "reference": "worktree:sha256:d31bf99bd922ee42618ccbb46b71cf97e949cb4c180854dcc0819bb9fa62aa5f",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/commands.ts",
      "packages/engine/src/agent-decisions.ts",
      "packages/engine/src/append.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/qa-corrida-accion.ts",
      "packages/engine/src/qa-policy-close.ts",
      "tests/qa-corrida-cierre.test.ts"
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
    "date": "2026-11-29",
    "technical_summary": "cerrarQaPorPolitica omite la sombra solo con una autorización v2 de corrida; evento qa-approved-by-run-authorization; decisionesPorRatificar lista esos cierres",
    "functional_summary": "La QA por agente de los tickets de una corrida delegada cierra sin qa-promote y lo cerrado entra en valmen ratify",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: motor y CLI locales, sin despliegue"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a523c08c49e96e30f",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a523c08c49e96e30f, leído de su transcripción. claude-sonnet-5-5: entrada 58, escritura de caché 111729, lectura de caché 3404476, salida 20913. El total incluye la caché leída.",
    "input_tokens": 111787,
    "output_tokens": 20913,
    "total_tokens": 3537176,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a523c08c49e96e30f",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a82799f721fc88244",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a82799f721fc88244, leído de su transcripción. claude-sonnet-5-5: entrada 86, escritura de caché 172449, lectura de caché 5737362, salida 30096. El total incluye la caché leída.",
    "input_tokens": 172535,
    "output_tokens": 30096,
    "total_tokens": 5939993,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a82799f721fc88244",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T20:05:24.488Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Los cierres de QA por una autorización permanente v1 también entran en la ratificación?\",\"eleccion\":\"No: solo los de la autorización de corrida v2\",\"alternativas\":[\"Solo la corrida\",\"Todo cierre por política\"],\"criterio\":\"el spec R-QAC-005 lo pide solo para la corrida y exigirlo a los v1 cambiaría tickets que hoy cierran sin ratify; conservador y reversible\",\"fuente\":\".valmen/features/qa-autorizada-por-corrida/spec/q1-autorizacion/spec.md:61\",\"reversion\":\"ampliar la condición del evento a todo cierre por política en un ticket posterior\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T20:05:25.033Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cómo sabe decisionesPorRatificar que un cierre es de la corrida sin consultar el registro de autorizaciones?\",\"eleccion\":\"Una acción de evento propia (qa-approved-by-run-authorization) con la autorización, delegación y frase en sus detalles\",\"alternativas\":[\"Pasar la raíz a decisionesPorRatificar\",\"Marcar el ciclo de QA\"],\"criterio\":\"la función es pura sobre el ticket y la leen inicio, turno y relevo sin raíz; el evento es append-only y se escribe atómico con el ciclo\",\"fuente\":\"packages/engine/src/agent-decisions.ts:118\",\"reversion\":\"quitar la rama del evento en decisionesPorRatificar; los eventos escritos quedan inertes\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T20:05:25.512Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Se reescribe la frase sobre la sombra de AGENTS.md para la corrida?\",\"eleccion\":\"No en este ticket: queda como pendiente de redacción\",\"alternativas\":[\"Reescribir y subir el tope\",\"Reescribir en el margen de 41 B\"],\"criterio\":\"el tope de plantillas es de 11 700 B con 41 B de margen y subirlo es del PO\",\"fuente\":\"tests/plantillas-compactas.test.ts:48\",\"reversion\":\"ticket de redacción con el tope que decida el PO\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T20:06:13.973Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T20:11:22.446Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129-plan-2, canal cli, decidida 2026-11-29T20:11:22.445Z): por el PO Juan David Andrade (valmen approve): PO por AskUserQuestion 2026-11-29. Proposición en banda: criterio_02 (0.72). El revisor enrutado (sonnet) coincide con el productor y no podía decidir. — palabras del PO: «Apruebo el plan (Recomendado)»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T20:11:22.718Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:b28978d6cd470b2cfa6ad7967b23ca8594712248738865a55d6984149b03229c\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T20:11:22.962Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:b28978d6cd470b2cfa6ad7967b23ca8594712248738865a55d6984149b03229c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T20:11:22.962Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T20:12:45.660Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T20:17:13.058Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T20:17:37.391Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":469,\"borradas\":12,\"total\":481,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/engine/src/agent-decisions.ts\",\"packages/engine/src/append.ts\",\"packages/engine/src/index.ts\",\"packages/engine/src/qa-corrida-accion.ts\",\"packages/engine/src/qa-policy-close.ts\",\"tests/qa-corrida-cierre.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T20:21:13.577Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T20:24:02.849Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T20:54:57.853Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:38.459Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"si dale la A porfa\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:41.291Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:08.470Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:08.792Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:10.651Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:11.225Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:11.467Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:11.756Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:12.020Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:53.057Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
