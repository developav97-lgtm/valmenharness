# t1 — Plan de tramos antes de correr

Dominio de `valmen journey plan` (`packages/cli/src/main.ts`, `packages/engine/src/journey-plan.ts`)
y de la estimación con `.valmen/journeys/fases.jsonl` (`packages/engine/src/fases.ts`).

### Requirement: R-TRAMO-001 — `journey plan --tramos` DEBE partir la feature en tramos que caben en un presupuesto

Cada tramo es una sesión orquestadora. El presupuesto es un tope de tickets, de olas o de tokens
estimados, con valores por defecto de 12 tickets, 3 olas y 350 k tokens; `--max-tickets`,
`--max-olas` y `--max-tokens` los cambian. Un tramo se cierra al llegar al primero de los tres.

#### Scenario: Feature de 53 tickets
- **GIVEN** una feature materializada con 53 tickets y los topes por defecto
- **WHEN** se corre `valmen journey plan --project <id> --feature <slug> --tramos`
- **THEN** la salida dice «<slug>: 53 tickets → N tramos» y ningún tramo pasa de 12 tickets, 3 olas ni 350 k tokens estimados

### Requirement: R-TRAMO-002 — Los cortes NO DEBEN romper una dependencia ni separar tickets que comparten archivos

Un ticket nunca queda en un tramo anterior a una de sus `depends_on`. Los tickets que comparten un
archivo de `affected_files` van en el mismo tramo, para que no corran en paralelo en ramas
distintas. Un sprint no se corta por la mitad salvo que pase el tope; si se corta, la salida lo dice.

#### Scenario: Dos tickets que tocan el mismo archivo
- **GIVEN** dos tickets sin dependencia entre sí que declaran el mismo archivo en `affected_files`
- **WHEN** se planean los tramos
- **THEN** ambos quedan en el mismo tramo

#### Scenario: Sprint más grande que el tope
- **GIVEN** un sprint de 15 tickets y tope de 12
- **WHEN** se planean los tramos
- **THEN** el sprint se reparte en dos tramos consecutivos y la salida avisa del corte

### Requirement: R-TRAMO-003 — La estimación DEBE calibrarse con `fases.jsonl` cuando hay datos

Los tokens y la duración estimados por ticket salen de lo medido en `fases.jsonl` (tokens por línea
y por criterio, por tipo de ticket). Sin datos del tipo se usa un valor por defecto declarado, y la
salida dice qué tramos se estimaron sin calibración.

#### Scenario: Tipo sin mediciones
- **GIVEN** un `fases.jsonl` sin filas de tickets BUGFIX
- **WHEN** se planea una feature con tickets BUGFIX
- **THEN** su estimación usa el valor por defecto y la salida lo marca como no calibrado

### Requirement: R-TRAMO-004 — El plan de tramos DEBE listar por tramo sus tickets, su duración y su costo estimados, y DEBERÍA ofrecer `--json`

El plan se guarda en `.valmen/journeys/<JOR>/tramos.json` para que el relevo y la vista lo lean.
`journey plan` sin `--tramos` mantiene su comportamiento actual.

#### Scenario: Salida legible y JSON
- **GIVEN** una feature de 20 tickets
- **WHEN** se corre con `--tramos --json`
- **THEN** sale un JSON con cada tramo, sus tickets, olas, tokens y duración estimados, y el archivo queda en disco
