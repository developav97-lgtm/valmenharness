# h4 — El chequeo de tipos del proyecto en verde

Dominio del script `typecheck` (`package.json:20`: `npm run build && tsc --noEmit -p tsconfig.json`).
Hoy da 54 errores en 7 archivos de `tests/`: `procesos-vista` (20), `vista-tickets-turno` (16),
`portafolio-vista` (7), `vista-proyecto-ajustes` (6), `progreso-feature-entregado` (2),
`vista-modelos-ajustes` (2) y `ajustes-proveedores` (1). Casi todos vienen de
`exactOptionalPropertyTypes` y de índices posiblemente `undefined`.

### Requirement: R-TIP-001 — `npm run typecheck` DEBE terminar sin errores

#### Scenario: Chequeo del proyecto
- **GIVEN** el repositorio en main
- **WHEN** se corre `npm run typecheck`
- **THEN** sale con 0 y sin líneas `error TS`

### Requirement: R-TIP-002 — Arreglar los tipos NO DEBE cambiar lo que las pruebas comprueban

Solo cambian los tipos, los ayudantes de prueba y las guardas de `undefined`. Ninguna aserción, ningún
caso y ningún `it`/`describe` se quita, se omite o se debilita, y las 7 pruebas siguen en verde.

#### Scenario: Las mismas pruebas
- **GIVEN** los 7 archivos corregidos
- **WHEN** se corre `npx vitest run` sobre ellos
- **THEN** pasan las mismas 102 pruebas que antes del cambio, y en cada `expect` el valor comprobado y el comparador siguen iguales
