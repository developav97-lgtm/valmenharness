# k1 — Contexto base liviano

Dominio de `valmen sync` (proyección de `AGENTS.md` y skills), de un nuevo `valmen contexto` y de
la memoria de Claude Code del proyecto (`~/.claude/projects/<proyecto>/memory/MEMORY.md`).

### Requirement: R-KCTX-001 — `valmen sync` DEBE generar un AGENTS corto para subagentes

Lleva el contrato de respuesta, las reglas del área del ticket y la tabla de comandos exactos, y
deja fuera lo que el brief ya trae. Su tamaño queda bajo un tope declarado (por defecto 8 KB) y
`valmen sync --check` lo verifica. El brief del subagente lo cita en lugar de `AGENTS.md`.

#### Scenario: Sync en un proyecto con AGENTS de 50 KB
- **GIVEN** un proyecto cuyo `AGENTS.md` pesa 50 KB
- **WHEN** se corre `valmen sync`
- **THEN** queda el AGENTS de subagentes por debajo del tope y el brief lo cita

### Requirement: R-KCTX-002 — El harness DEBE ofrecer un perfil de subagente sin herramientas de navegador, computer-use ni `ccd_*`

`valmen sync` escribe la definición del agente en `.claude/agents/` con la lista de herramientas
permitidas, y el brief manda lanzar el subagente con ese tipo. Un proyecto puede desactivarlo en
`config.yaml`.

#### Scenario: Brief de implementación
- **GIVEN** un proyecto con el perfil activo
- **WHEN** se pide `valmen journey brief --id <ID>`
- **THEN** el brief nombra el tipo de subagente y su definición no incluye herramientas de navegador, computer-use ni `ccd_*`

### Requirement: R-KCTX-003 — `valmen contexto` DEBE medir el contexto fijo y revisar el índice de memoria en vista previa

Reporta los tokens estimados de cada archivo que carga una sesión (CLAUDE.md por nivel, AGENTS.md,
MEMORY.md) y del total, y señala las entradas del índice de memoria que pasan de una línea corta y
las memorias de corridas cerradas. Sin `--aplicar` no escribe nada.

#### Scenario: MEMORY.md con 100 entradas largas
- **GIVEN** un MEMORY.md de 100 entradas, 30 de corridas cerradas
- **WHEN** se corre `valmen contexto --project <id>`
- **THEN** sale el total fijo estimado, las entradas largas y las 30 que archivaría, sin cambiar nada

### Requirement: R-KCTX-004 — `valmen contexto --aplicar` DEBE acortar el índice y archivar sin borrar

Mueve las memorias de corridas cerradas a `memory/archivo/` con su ruta original anotada, deja
cada entrada del índice en una línea corta y no borra ningún archivo. Ante la duda sobre si una
corrida está cerrada, conserva la memoria.

#### Scenario: Aplicar
- **GIVEN** la vista previa anterior
- **WHEN** se corre con `--aplicar`
- **THEN** las 30 memorias quedan en `memory/archivo/`, el índice ya no las lista y ningún archivo se borró
