# Spec: informe de cierre de feature para el PO

### Requirement: R-AINF-001 — El harness DEBE generar un informe de cierre de feature desde el registro

`valmen feature report <slug>` imprime el informe y `--escribir` lo guarda en `.valmen/features/<slug>/informe.md`. Cada vez que se genera, el archivo se reescribe entero. El informe junta todos los tickets de la feature, sin importar la jornada o la delegación en que se trabajaron.

#### Scenario: Feature con tickets en varias jornadas
- **GIVEN** una feature cuyos tickets se trabajaron en dos jornadas
- **WHEN** se corre `valmen feature report <slug>`
- **THEN** el informe incluye todos los tickets de la feature

### Requirement: R-AINF-002 — El informe DEBE listar los análisis y planes que dieron REVIEW y por qué se aprobaron

Lleva una sección por cada REVIEW resuelto, con:
- ticket, etapa y recibo;
- proposiciones en REVIEW, con su puntaje;
- quién lo aprobó;
- el motivo.

Cierra con un conteo de aprobaciones directas.

#### Scenario: Dos REVIEW aprobados
- **GIVEN** una feature con un análisis y un plan aprobados tras REVIEW
- **WHEN** se genera el informe
- **THEN** la sección de REVIEW lista los dos, con su proposición, su puntaje y su motivo

### Requirement: R-AINF-003 — El informe DEBE separar la QA cerrada por comando de la validación del PO en pantalla

Clasifica cada ticket en uno de tres grupos, a partir de su estado, sus criterios (`test:` o `verify: manual`), la evidencia `x-e2e-visual`, `qa-approved-by-run-authorization` y `po-confirmation`:
- **cerrado por comando en la máquina:** todos los criterios con `test:` y el ciclo de QA aprobado;
- **validar en pantalla en dev:** criterios `verify: manual`, con interfaz o con pantalla pendiente. Incluye el guion de pruebas de `guion_pruebas_po`;
- **otro pendiente:** bloqueados o sin cerrar.

#### Scenario: Back y pantalla
- **GIVEN** una feature con un ticket de engine cerrado por QA de agente y uno de web en `awaiting_user_tests` con un criterio `verify: manual`
- **WHEN** se genera el informe
- **THEN** el de engine aparece en «cerrado por comando» y el de web en «validar en pantalla en dev», con sus pasos

### Requirement: R-AINF-004 — El cierre de la corrida DEBERÍA dejar el informe escrito y citarlo

`delegation finish` de una delegación por feature, y el cierre de la corrida orquestada en la skill, corren `feature report --escribir` y citan la ruta de `informe.md` en su salida.

#### Scenario: Fin de la delegación
- **GIVEN** una delegación de feature con tickets cerrados y en pruebas
- **WHEN** se corre `valmen delegation finish`
- **THEN** se escribe `informe.md` y la salida imprime su ruta
