# s1 — Subagentes por fase y contexto base liviano

Dominio de la skill `corrida-orquestada` (`skills/corrida-orquestada/`), del brief
(`packages/engine/src/journey-brief.ts`) y del bloque gestionado de `CLAUDE.md`
(`packages/adapter/src/claude-code.ts`). Propuestas 1, 2 y parte de 4 de la revisión.

### Requirement: R-SUB-001 — La implementación DEBE correr en un subagente nuevo con el modelo de su fase

Al aprobarse el plan, el orquestador genera el brief de implementación (`valmen journey brief`) y lanza
un subagente nuevo con el alias que ese brief declara. NO DEBE retomar al subagente del análisis con
`SendMessage` para implementar. La skill lo dice en su cuerpo, no solo en una referencia.

#### Scenario: Plan aprobado de un ticket FEATURE
- **GIVEN** un ticket aprobado cuyo brief de implementación declara alias `sonnet`
- **WHEN** el orquestador sigue la skill
- **THEN** la skill manda `journey brief` de implementación y un subagente nuevo `sonnet`, y prohíbe retomar al del análisis

### Requirement: R-SUB-002 — El brief de implementación DEBE ser el único traspaso y decirlo

El brief de la fase implementación incluye el plan aprobado y los criterios, y declara en su
encabezado que el subagente es nuevo y no hereda la conversación del análisis.

#### Scenario: Brief de un ticket approved
- **GIVEN** un ticket en `approved`
- **WHEN** se corre `valmen journey brief --id <ID>`
- **THEN** el texto trae el plan aprobado, los criterios y la línea que dice que es un subagente nuevo de la fase implementación

### Requirement: R-SUB-003 — El bloque gestionado de CLAUDE.md NO DEBE duplicar una importación de AGENTS.md

Si `CLAUDE.md` ya importa `@AGENTS.md` fuera del bloque gestionado, `valmen sync` escribe el bloque sin
esa línea; si no la importa, el bloque la conserva.

#### Scenario: CLAUDE.md de SaiOpenCloud
- **GIVEN** un `CLAUDE.md` con `@AGENTS.md` en la línea 8, fuera del bloque
- **WHEN** corre `valmen sync`
- **THEN** el archivo resultante tiene una sola línea `@AGENTS.md`

#### Scenario: CLAUDE.md sin importación propia
- **GIVEN** un `CLAUDE.md` sin `@AGENTS.md` fuera del bloque
- **WHEN** corre `valmen sync`
- **THEN** el bloque gestionado conserva `@AGENTS.md`

### Requirement: R-SUB-004 — La verificación en el navegador DEBERÍA delegarse a un subagente Sonnet

La skill manda que la verificación visual y el E2E de navegador los haga un subagente Sonnet con un
brief de verificación, y que el orquestador lea solo su informe y la ruta de la evidencia.

#### Scenario: E2E de una feature con pantallas
- **GIVEN** una feature con tickets de pantalla integrados
- **WHEN** toca el E2E
- **THEN** la skill lo encarga a un subagente Sonnet y el orquestador no maneja el navegador paso a paso
