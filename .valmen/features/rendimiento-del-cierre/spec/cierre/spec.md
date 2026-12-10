# cierre — Cierre en lote de una feature

Dominio de `packages/cli/src/delegation.ts` y `packages/cli/src/ceremony.ts`.

### Requirement: R-LOT-001 — `valmen delegation close` DEBE cerrar en un solo comando los tickets de una feature que esperan al PO

Con `--feature <slug> --po-confirmation "<frase literal>"` recorre, en orden de dependencias, los
tickets de la feature que están en `awaiting_user_tests` o `qa_approved` dentro de la delegación
vigente y les aplica la cadena de cierre que ya usa el cierre de un ticket. Los resúmenes de cierre
salen de lo que el ticket ya tiene escrito en `## Implementación` y `## Pruebas`.

#### Scenario: Feature con cinco tickets en espera
- **GIVEN** una feature delegada con cinco tickets en `awaiting_user_tests`, uno dependiente de otro
- **WHEN** se corre el cierre en lote con la frase del PO
- **THEN** los cinco quedan `closed`, la dependencia antes que su dependiente, cada uno con la frase literal en su ciclo de QA

### Requirement: R-LOT-002 — El lote NO DEBE cerrar lo que es de una persona ni detenerse por un ticket

Un ticket con gate humano duro (SECURITY, despliegue, migración), con ratificación pendiente o cuya
cadena falla se omite con su motivo y el lote sigue con los demás. La salida lista los cerrados y los
omitidos, y el código de salida es distinto de cero si hubo omitidos.

#### Scenario: Un SECURITY dentro del lote
- **GIVEN** una feature con tres tickets en espera, uno de tipo SECURITY
- **WHEN** se corre el cierre en lote
- **THEN** dos quedan `closed`, el SECURITY sigue en su estado y la salida dice por qué
