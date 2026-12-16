# m2 — El revisor de un REVIEW es otro modelo

Dominio de la elección del revisor (`packages/adapter/src/routing.ts:1540-1580`, `packages/engine/src/reviewer.ts:532`) y de `valmen review-agent`.

### Requirement: R-RVD-001 — Si el modelo del rol reviewer es el mismo que produjo el artefacto, el revisor DEBE tomar otro modelo declarado

En vez de contestar «NO PROCEDE», `review-agent` busca un modelo distinto: primero el del rol `reviewer-alterno` si el routing lo declara, y si no, el del rol `plan` o el de `analysis` que no coincida con el productor. Si ninguno sirve, sigue contestando «NO PROCEDE» con el motivo.

#### Scenario: Análisis escrito con Sonnet y revisor Sonnet
- **GIVEN** un REVIEW de un análisis producido por `claude-sonnet-5-5` y el rol reviewer en `claude-sonnet-5-5`
- **WHEN** corre `valmen review-agent --id <ID> --stage analysis --record`
- **THEN** revisa con otro modelo declarado, por ejemplo `claude-opus-5-5`, y el recibo nombra el modelo y por qué se eligió

### Requirement: R-RVD-002 — El revisor NO DEBE ser nunca el modelo productor

Ninguna regla de reemplazo puede elegir el modelo que produjo el análisis o el plan.

#### Scenario: Solo hay un modelo declarado
- **GIVEN** un routing que solo declara `claude-sonnet-5-5`, y Sonnet como productor
- **WHEN** corre `review-agent`
- **THEN** contesta «NO PROCEDE» con el motivo y no llama a ningún modelo
