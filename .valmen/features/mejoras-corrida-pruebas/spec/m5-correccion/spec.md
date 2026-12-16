# m5 — Una corrección tras entregar vuelve a pasar la compuerta de pruebas

Dominio del gate `qa-mechanical` (`packages/engine/src/gate.ts`, la guarda de estado) y de las transiciones del ticket.

### Requirement: R-CTE-001 — Un ticket en `awaiting_user_tests` DEBE poder volver a correr `qa-mechanical` sobre su árbol corregido

`valmen gate qa-mechanical --id <ID> --recheck` corre la compuerta en `awaiting_user_tests` sin cambiar el estado. El recibo nuevo lleva el árbol actual y queda marcado como verificación posterior a la entrega. Sin `--recheck`, la guarda de hoy no cambia.

#### Scenario: Corrección del orquestador tras entregar
- **GIVEN** un ticket en `awaiting_user_tests` cuyo árbol cambió después de su `qa-mechanical`
- **WHEN** corre `valmen gate qa-mechanical --id <ID> --recheck`
- **THEN** hay un recibo nuevo sobre el árbol actual, y el ticket sigue en `awaiting_user_tests`

### Requirement: R-CTE-002 — Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso

Si el recheck falla, el ticket recibe un punto abierto con la salida del comando, y el siguiente paso lo nombra.

#### Scenario: La corrección rompe un criterio
- **GIVEN** un recheck con un criterio que sale distinto de cero
- **WHEN** termina la compuerta
- **THEN** el ticket tiene un `POINT` abierto y `valmen resume` lo muestra como el siguiente paso
