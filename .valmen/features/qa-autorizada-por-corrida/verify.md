# Verificación — Autorización de QA por agente automática dentro de una corrida delegada

Feature: `qa-autorizada-por-corrida` · generado el 2026-11-29 desde el registro de tickets.

Tickets del grafo: 3 · cerrados: 3 · pendientes: 0.

## Tickets

### SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129 — delegation grant crea la autorización de QA acotada a la corrida y vence con ella

- Estado: closed · QA: approved
- Cierre técnico: Autorización de QA v2 ligada a la delegación (delegation y tickets en el hash, v1 intacta); la crea solo delegation grant por CLI, en sesión atendida y con qa-run-authorization: true; vence con finish, stop, DEL ilegible o a 30 días; regla de AGENTS.md con la excepción
- Cierre funcional: Una corrida delegada con la frase del PO tiene su propia autorización de QA acotada a sus tickets, que vence con la delegación
- Evidencia:
  - x-suite: Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`
  - x-e2e: E2E por CLI de la feature (mismo método que aceptó el PO en orquestacion-tramos) en un repositorio temporal con HOME aislado. 7 flujos pasan: 1) grant crea la autorización v2 ligada a la DEL, qa-authorize list la muestra y create --source delegacion sale con 3; 2) la cobertura solo alcanza al ticket de la corrida (no al ajeno, SECURITY, sync_impact ni riesgo alto), por script porque no hay comando CLI; 3) un grant con VALMEN_UNATTENDED=1 no crea la autorización y avisa; 4) qa-agent más qa-policy-close cierran en sombra citando la autorización de la corrida, ratify lo lista y el ticket ajeno no cierra; 5) delegation finish la vence y deja de cerrar; 6) revoke la revoca; 7) drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada. Log: scratchpad/e2e-qac/e2e.log
  - x-suite: Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`
  - x-e2e: E2E por CLI repetido tras corregir los puntos de la revisión final, en un repositorio temporal con HOME aislado. Pasan los 7 flujos y las 5 comprobaciones nuevas: 0) sin qa-run-authorization el grant no crea la v2 y avisa; 1 y 6) con la clave el grant crea la v2, list la muestra, create --source delegacion falla y revoke la revoca; 2) solo cubre el ticket de la corrida y gana sobre una v1 anterior; 3) un grant desatendido no la crea; 4) el cierre por política cita la v2 y entra en ratify, y el ajeno no cierra; 5) vence con finish, con stop y con un DEL corrupto, y list no se rompe; 7) el drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada y Cfg.missing. Log: scratchpad/e2e-qac-2/e2e.log

### BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129 — El drift reconoce miembros de un objeto exportado y no bloquea por ellos

- Estado: closed · QA: approved
- Cierre técnico: drift.ts: declara acepta métodos genéricos y no cuenta .miembro( como declaración; indexar reconoce export const/let/var/namespace/module/function como contenedores
- Cierre funcional: El drift deja de bloquear por miembros de objetos exportados como MutationLock.run y sigue avisando de los miembros ausentes
- Evidencia:
  - x-suite: Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`
  - x-e2e: E2E por CLI de la feature (mismo método que aceptó el PO en orquestacion-tramos) en un repositorio temporal con HOME aislado. 7 flujos pasan: 1) grant crea la autorización v2 ligada a la DEL, qa-authorize list la muestra y create --source delegacion sale con 3; 2) la cobertura solo alcanza al ticket de la corrida (no al ajeno, SECURITY, sync_impact ni riesgo alto), por script porque no hay comando CLI; 3) un grant con VALMEN_UNATTENDED=1 no crea la autorización y avisa; 4) qa-agent más qa-policy-close cierran en sombra citando la autorización de la corrida, ratify lo lista y el ticket ajeno no cierra; 5) delegation finish la vence y deja de cerrar; 6) revoke la revoca; 7) drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada. Log: scratchpad/e2e-qac/e2e.log
  - x-suite: Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`
  - x-e2e: E2E por CLI repetido tras corregir los puntos de la revisión final, en un repositorio temporal con HOME aislado. Pasan los 7 flujos y las 5 comprobaciones nuevas: 0) sin qa-run-authorization el grant no crea la v2 y avisa; 1 y 6) con la clave el grant crea la v2, list la muestra, create --source delegacion falla y revoke la revoca; 2) solo cubre el ticket de la corrida y gana sobre una v1 anterior; 3) un grant desatendido no la crea; 4) el cierre por política cita la v2 y entra en ratify, y el ajeno no cierra; 5) vence con finish, con stop y con un DEL corrupto, y list no se rompe; 7) el drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada y Cfg.missing. Log: scratchpad/e2e-qac-2/e2e.log
  - automated-test: 6 comandos test: de los criterios en verde (rc=0); retest de POINT-001 aprobado; suite completa 371 archivos / 6400 pruebas en verde; E2E por CLI repetido en verde

### FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129 — La QA de la corrida cierra tickets elegibles sin promoción y entra en ratify

- Estado: closed · QA: approved
- Cierre técnico: cerrarQaPorPolitica omite la sombra solo con una autorización v2 de corrida; evento qa-approved-by-run-authorization; decisionesPorRatificar lista esos cierres
- Cierre funcional: La QA por agente de los tickets de una corrida delegada cierra sin qa-promote y lo cerrado entra en valmen ratify
- Evidencia:
  - x-suite: Suite del sprint S2 de qa-autorizada-por-corrida en verde: `npx vitest run`
  - x-e2e: E2E por CLI de la feature (mismo método que aceptó el PO en orquestacion-tramos) en un repositorio temporal con HOME aislado. 7 flujos pasan: 1) grant crea la autorización v2 ligada a la DEL, qa-authorize list la muestra y create --source delegacion sale con 3; 2) la cobertura solo alcanza al ticket de la corrida (no al ajeno, SECURITY, sync_impact ni riesgo alto), por script porque no hay comando CLI; 3) un grant con VALMEN_UNATTENDED=1 no crea la autorización y avisa; 4) qa-agent más qa-policy-close cierran en sombra citando la autorización de la corrida, ratify lo lista y el ticket ajeno no cierra; 5) delegation finish la vence y deja de cerrar; 6) revoke la revoca; 7) drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada. Log: scratchpad/e2e-qac/e2e.log
  - x-e2e: E2E por CLI repetido tras corregir los puntos de la revisión final, en un repositorio temporal con HOME aislado. Pasan los 7 flujos y las 5 comprobaciones nuevas: 0) sin qa-run-authorization el grant no crea la v2 y avisa; 1 y 6) con la clave el grant crea la v2, list la muestra, create --source delegacion falla y revoke la revoca; 2) solo cubre el ticket de la corrida y gana sobre una v1 anterior; 3) un grant desatendido no la crea; 4) el cierre por política cita la v2 y entra en ratify, y el ajeno no cierra; 5) vence con finish, con stop y con un DEL corrupto, y list no se rompe; 7) el drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada y Cfg.missing. Log: scratchpad/e2e-qac-2/e2e.log
  - automated-test: 12 comandos test: de los criterios en verde (rc=0); suite completa 371 archivos / 6400 pruebas en verde; E2E por CLI repetido en verde

## Pendiente del PO

Nada: todos los tickets están cerrados.
