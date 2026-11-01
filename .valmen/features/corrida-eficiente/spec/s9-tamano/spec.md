# s9 — Un solo tope de tamaño

Dominio de `delivery-budget` (`.valmen/config.yaml`) y del techo al descomponer
(`packages/engine/src/tope-descomposicion.ts:18`). Propuesta 10 de la revisión.

### Requirement: R-TAM-001 — El tope de líneas DEBE ser uno y leerse de la configuración

La descomposición y el aviso de entrega usan el mismo número, `delivery-budget` de
`.valmen/config.yaml`; la constante de 900 deja de ser propia. El valor lo decide el PO (ver
«Supuestos y decisiones pendientes» de la feature).

#### Scenario: Proyecto con delivery-budget 900
- **GIVEN** `delivery-budget: 900`
- **WHEN** se descompone una feature y se integra una entrega
- **THEN** los dos comparan contra 900
