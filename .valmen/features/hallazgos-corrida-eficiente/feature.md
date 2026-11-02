---
schema_version: 2
id: hallazgos-corrida-eficiente
title: Los hallazgos de la corrida eficiente: política para todos, fechas locales, enmienda de plan y tipos en verde
state: decomposed
created: 2026-11-01
updated: 2026-11-01
---

# Los hallazgos de la corrida eficiente: política para todos, fechas locales, enmienda de plan y tipos en verde

## Problema

La corrida orquestada de `corrida-eficiente` (2026-11-01, JOR-20261101) cerró sus 14 tickets, pero
dejó cuatro hallazgos sin ticket que el PO pidió corregir: «Y podemos corregir esos hallazgos por
ejemplo en el primero la politica por defecto debería cubrir todos».

- **La política no cubre DOCS.** `TIPOS_APROBABLES` (`packages/engine/src/approval-authorization.ts:25`)
  lista siete tipos y deja fuera `DOCS` y `CLAUDIO` (`packages/core/src/contract.ts:96`). El plan de
  DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101 dio APPROVE y aun así hubo que
  preguntarle al PO.
- **Las fechas de día salen en UTC.** Hay 18 sitios con `toISOString().slice(0, 10)`: los eventos del
  ticket (`append.ts:96`, `transition.ts:140`), los recibos (`gate.ts:436`), los ids de autorización,
  aprendizajes y estándares, y el cierre de la delegación. El proyecto ya declara `time-zone`
  (`zonaDelProyecto`, `packages/engine/src/discovery.ts:295`), pero solo la usa la jornada. En
  Bogotá (UTC−5), desde las 19:00 el día que se registra es el siguiente.
- **No hay cómo enmendar un plan en `in_progress`.** Tres pruebas existentes cayeron durante la
  implementación de BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101. El motor no deja volver a
  `planned` (`packages/core/src/transitions.ts:60`), así que la enmienda D-005 se escribió a mano en el
  paso 7 del plan, sin compuerta ni aprobación propia, y quedó solo para ratificar.
- **`npm run typecheck` está en rojo.** Hay 54 errores de tipos en 7 archivos de pruebas, entre ellos
  `tests/progreso-feature-entregado.test.ts` de la misma corrida. La compilación de producción pasa,
  pero el chequeo del proyecto no, y el parte de la corrida dijo «`tsc` sin errores».

(El quinto hallazgo, la etiqueta «0.90 en banda» que era 0,895 redondeado, se corrigió en modo
directo en e1609e2f.)

## Objetivo

Que la política por defecto apruebe todo lo que no es de una persona por regla. Que un día registrado
sea el día del proyecto. Que un plan se pueda enmendar en `in_progress` con su propia compuerta y su
aprobación. Y que el chequeo de tipos del proyecto pase, para que «sin errores» sea verdad.

## Alcance

- Dentro:
  - La política por defecto y las autorizaciones cubren todos los tipos salvo SECURITY, con
    versiones para que las aprobaciones ya registradas con el hash anterior sigan valiendo.
  - Las fechas de día del registro con el `time-zone` del proyecto. Los instantes ISO con `Z` siguen
    en UTC.
  - `valmen plan-amend`: enmienda append-only del plan en `in_progress`, con compuerta `plan` y
    aprobación por la política, el revisor o una persona.
  - Los errores de tipos de las pruebas, sin cambiar ninguna aserción.
- Fuera:
  - Los umbrales y la banda de las compuertas.
  - SECURITY, despliegue, migraciones y BLOCK: siguen siendo de una persona.
  - `qa_approved → closed` y el lector de agentes en segundo plano.
  - Retomar JOR-20261028.

## Restricciones

- Los registros append-only se siguen leyendo igual. Un ticket o recibo ya escrito con fecha UTC no
  se reescribe.
- Ninguna prueba existente se edita para que pase. El CHORE de tipos solo cambia tipos y nunca una
  aserción.
- Ampliar la política es una decisión del PO: se cita su frase literal y la persona la ratifica.

## Supuestos y decisiones pendientes

- ¿Entra `CLAUDIO` en «todos»? Conservador: sí, porque el PO dijo «todos» y la única exclusión por
  regla es SECURITY (AGENTS.md, «Gates»).

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
