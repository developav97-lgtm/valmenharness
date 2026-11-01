# s6 — E2E visual por ticket de pantalla

Dominio del siguiente paso de la jornada (`packages/engine/src/journey-next-step.ts`), de la
configuración del proyecto y de la skill. Propuesta 7 de la revisión.

### Requirement: R-E2V-001 — El siguiente paso DEBE pedir E2E visual para los tickets que tocan la interfaz

Con `e2e-visual-paths` declarado en `.valmen/config.yaml` (globs de archivos de interfaz), cada ticket
de la feature cuya entrega toca esos archivos necesita una evidencia `x-e2e-visual` propia antes de
cerrar; `journey next --wave` la pide por ticket.

#### Scenario: Ticket de pantalla sin evidencia visual
- **GIVEN** un ticket que tocó `FrontEnd/src/**` sin evidencia `x-e2e-visual`
- **WHEN** se pide `journey next --wave`
- **THEN** el paso de la jornada nombra ese ticket y pide su E2E visual

#### Scenario: Proyecto sin la clave
- **GIVEN** un proyecto sin `e2e-visual-paths`
- **WHEN** se pide la ola
- **THEN** el paso es el de hoy

### Requirement: R-E2V-002 — La evidencia visual DEBE cubrir tema claro, tema oscuro y 390 px

La skill y su receta de E2E visual mandan capturas en tema claro, tema oscuro y 390 px de ancho para
cada pantalla del ticket, con rutas propias en la descripción de la evidencia, no una descripción
copiada en todos los tickets.

#### Scenario: Dos tickets de pantalla
- **GIVEN** dos tickets de pantalla en la misma feature
- **WHEN** se anexa la evidencia visual
- **THEN** cada uno cita sus propias capturas de claro, oscuro y 390 px

### Requirement: R-E2V-003 — La ratificación DEBE pedirse después del E2E visual

La skill pide la ratificación en lote solo cuando el E2E visual de la feature está anexado.

#### Scenario: Ratificar antes de tiempo
- **GIVEN** tickets de pantalla sin `x-e2e-visual`
- **WHEN** el orquestador llega al cierre
- **THEN** la skill manda correr el E2E visual antes de la pregunta de ratificación
