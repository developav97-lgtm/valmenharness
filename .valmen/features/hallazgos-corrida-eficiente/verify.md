# Verificación — Los hallazgos de la corrida eficiente: política para todos, fechas locales, enmienda de plan y tipos en verde

Feature: `hallazgos-corrida-eficiente` · generado el 2026-11-01 desde el registro de tickets.

Tickets del grafo: 4 · cerrados: 4 · pendientes: 0.

## Tickets

### IMPROVEMENT-ENGINE-POLITICA-VERSIONADA-TODOS-TIPOS-20261101 — Política por defecto versionada que cubre todos los tipos salvo SECURITY

- Estado: closed · QA: approved
- Cierre técnico: La política por defecto queda versionada: la del 2026-10-13 congelada con su hash c1bb46dd y la del 2026-11-01, vigente, con DOCS y CLAUDIO en TIPOS_APROBABLES; las versiones anteriores solo verifican lo que ya aprobaron
- Cierre funcional: La política por defecto aprueba análisis y planes de todos los tipos salvo SECURITY, y lo ya aprobado con la versión anterior sigue valiendo
- Evidencia:
  - x-e2e: .valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt: E2E de la feature en una copia de main f3009f69 (política DOCS elegible y SECURITY no, validación de 271 y 447 tickets, fechas locales a las 22:26 de Bogotá, plan-amend y su rechazo de entrega, typecheck en 0 y suite de 5920 en verde)
  - automated-test: npx vitest run tests/politica-por-defecto-versiones.test.ts (11 en verde, antes 7 en rojo); regresión C13 (11 archivos, 280 en verde); npx tsc --build tsconfig.build.json; suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, el plan DOCS sale elegible y el SECURITY no, y validan 271 y 447 tickets

### BUGFIX-ENGINE-FECHAS-DIA-ZONA-PROYECTO-20261101 — Fechas de día del registro con el time-zone del proyecto

- Estado: closed · QA: approved
- Cierre técnico: fechaDelDia en core y fechaLocal(root, ahora) en el motor: las fechas de día (eventos, ids de recibos, autorizaciones, delegación, memoria, reporte, ticket nuevo) salen con el time-zone del proyecto; los instantes siguen en ISO UTC
- Cierre funcional: Un día registrado es el día del proyecto: en Bogotá, desde las 19:00 ya no se registra el día siguiente
- Evidencia:
  - x-e2e: .valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt: E2E de la feature en una copia de main f3009f69 (política DOCS elegible y SECURITY no, validación de 271 y 447 tickets, fechas locales a las 22:26 de Bogotá, plan-amend y su rechazo de entrega, typecheck en 0 y suite de 5920 en verde)
  - automated-test: npx vitest run tests/fechas-dia-zona-proyecto.test.ts (18 en verde, antes 16 en rojo); regresión C19 (15 archivos, 291 en verde); barrido de módulos (60 archivos, 925 en verde); suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, a las 22:26 de Bogotá (03:26 UTC del 2-nov) el evento salió fechado 2026-11-01 y el instante en UTC, y los recibos llevan GR-20261101

### CHORE-ENGINE-TIPOS-PRUEBAS-TYPECHECK-VERDE-20261101 — Errores de tipos de las pruebas corregidos sin tocar aserciones

- Estado: closed · QA: approved
- Cierre técnico: scripts/verificar-interfaz.d.mts declara el nodo real (attrs, className, style, type y location); las pruebas solo suman anotaciones y ! que TypeScript borra
- Cierre funcional: npm run typecheck vuelve a pasar sin cambiar lo que comprueban las pruebas
- Evidencia:
  - x-e2e: .valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt: E2E de la feature en una copia de main f3009f69 (política DOCS elegible y SECURITY no, validación de 271 y 447 tickets, fechas locales a las 22:26 de Bogotá, plan-amend y su rechazo de entrega, typecheck en 0 y suite de 5920 en verde)
  - automated-test: npm run typecheck (salida 0, antes 54 error TS); npx vitest run de los 7 archivos de pruebas (102 en verde); guardias C2 y C4 (salida 0); suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt)

### FEATURE-CLI-PLAN-AMEND-IN-PROGRESS-20261101 — valmen plan-amend enmienda el plan en in_progress con compuerta y aprobación

- Estado: closed · QA: approved
- Cierre técnico: valmen plan-amend anexa una enmienda E-00N al final de ## Plan con el evento plan-amended; la compuerta plan corre en in_progress solo con una enmienda pendiente; la entrega exige la aprobación vigente del plan enmendado; ratify lista la enmienda aprobada por el agente
- Cierre funcional: Un plan se enmienda durante la implementación con su compuerta y su aprobación, sin editar a mano el plan aprobado
- Evidencia:
  - x-e2e: .valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt: E2E de la feature en una copia de main f3009f69 (política DOCS elegible y SECURITY no, validación de 271 y 447 tickets, fechas locales a las 22:26 de Bogotá, plan-amend y su rechazo de entrega, typecheck en 0 y suite de 5920 en verde)
  - automated-test: npx vitest run tests/plan-amend.test.ts (20 en verde, antes 20 en rojo); regresiones C15 a C18 (382 en verde); npm run build y tsc --noEmit; suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); npm run typecheck salida 0; E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt); en el E2E, plan-amend anexó E-001 en in_progress, rechazó un ticket closed y la entrega sin aprobar la enmienda, y el revisor rechazó la enmienda de prueba

## Pendiente del PO

Nada: todos los tickets están cerrados.
