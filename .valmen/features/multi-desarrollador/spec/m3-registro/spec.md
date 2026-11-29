# m3 — Registro sin choques entre máquinas

Dominio de los contadores (`packages/engine/src/memory.ts`, `packages/engine/src/journey-advance.ts`),
del índice (`packages/engine/src/discovery.ts:389`) y de `.gitattributes`.

### Requirement: R-REG-001 — Las lecciones nuevas DEBEN numerarse `AP-<persona>-NNN` cuando hay identidad

El contador es por persona: cuenta solo las `AP-<persona>-…` previas. Las `AP-NNN` ya escritas se
leen y se citan igual, y sin identidad se sigue usando `AP-NNN`.

#### Scenario: Dos personas el mismo día
- **GIVEN** `ana` y `luis` en máquinas distintas, cada uno con su primera lección
- **WHEN** guardan su aprendizaje
- **THEN** quedan `AP-ana-001` y `AP-luis-001`, y unir las ramas no repite ids

### Requirement: R-REG-002 — Las jornadas nuevas DEBEN llamarse `JOR-AAAAMMDD-<persona>` cuando hay identidad

Una segunda jornada del mismo día y persona sigue con `-2`, `-3`. Las `JOR-AAAAMMDD` existentes se
leen igual.

#### Scenario: Jornada de ana
- **GIVEN** `whoami` igual a `ana` el 2026-12-01
- **WHEN** se arma la jornada
- **THEN** se llama `JOR-20261201-ana`

### Requirement: R-REG-003 — El índice de tickets NO DEBE versionarse

`valmen sync` (o la inicialización) agrega `<registro>/index.md` a `.gitignore` y lo saca del
índice de git sin borrarlo del disco; los comandos que lo leen lo regeneran si falta.

#### Scenario: Proyecto con index.md versionado
- **GIVEN** un proyecto con `tickets/index.md` en git
- **WHEN** se corre `valmen sync`
- **THEN** `tickets/index.md` queda en `.gitignore`, fuera del índice de git y presente en el disco

### Requirement: R-REG-004 — Los JSONL append-only sin cursor DEBEN llevar `merge=union` en `.gitattributes`

`valmen sync` agrega los que falten y no toca los que llevan cursor, que sigue uniendo el integrador.

#### Scenario: Registro sin la regla
- **GIVEN** un JSONL append-only sin cursor que no está en `.gitattributes`
- **WHEN** se corre `valmen sync`
- **THEN** queda con `merge=union` y `events.jsonl` no se agrega
