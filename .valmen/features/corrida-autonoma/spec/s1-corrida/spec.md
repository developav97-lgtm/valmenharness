# s1 — Corrida de punta a punta por defecto y reporte final

Dominio de la skill `skills/corrida-orquestada/SKILL.md` (fuente en
`.valmen/skills/corrida-orquestada/SKILL.md`) y de un comando nuevo del motor para el reporte.
Origen: `assets/revision-corridas-saiopencloud-20261019-23.md`, propuesta 1.

### Requirement: R-COR-001 — La corrida DEBE registrar la delegación con la frase del pedido

Al recibir «ejecuta el feature X» o «los tickets A, B, C», el orquestador registra la frase
literal del PO con `valmen delegation grant --feature <slug>` (o `--tickets`) antes de la primera
ola, y cada aprobación que haga en la corrida cita ese registro en vez de repetir la frase.

#### Scenario: Pedido de una feature
- **GIVEN** el PO escribe «ejecuta el feature llaves-de-acceso de corrido»
- **WHEN** el orquestador arranca la corrida
- **THEN** existe una delegación con esa frase para la feature antes de que corra la primera compuerta, y la skill lo manda como paso 1

### Requirement: R-COR-002 — La corrida NO DEBE preguntar al PO lo que el agente puede validar

Un REVIEW elegible lo resuelve el revisor (`valmen review-agent --record`) y el plan elegible lo
aprueba la política por defecto (`valmen approve-by-authorization`), sin AskUserQuestion. Partir un
ticket por el tope, renovar la aprobación de un plan corregido y correr una prueba se registran con
`valmen agent-decision` y no se preguntan. La skill deja de decir «lo demás, en lote al PO»
(`SKILL.md:39`) para lo que la política por defecto cubre.

#### Scenario: Análisis en REVIEW de un ticket FEATURE sin despliegue
- **GIVEN** un ticket FEATURE de riesgo normal con la compuerta `analysis` en REVIEW
- **WHEN** el orquestador sigue el paso que da `valmen resume`
- **THEN** lo decide el revisor con `--record` y la corrida sigue, sin pregunta al PO

#### Scenario: Ticket que pasa el tope de criterios
- **GIVEN** un análisis con 24 criterios
- **WHEN** el orquestador lo parte en dos
- **THEN** queda una `agent-decision` con el motivo y la partición no se pregunta

### Requirement: R-COR-003 — La corrida DEBE detenerse solo ante lo que es de una persona, y en lote

SECURITY, despliegue, migración sobre una base compartida, un BLOCK que persiste y lo fuera del
alcance se juntan en **una** AskUserQuestion al empezar (lo que ya se sabe por el grafo) y en otra
al final, no una por ticket. Mientras esperan, la corrida sigue con los tickets que no dependen de
ellos.

#### Scenario: Dos SECURITY en una feature de siete tickets
- **GIVEN** una feature con dos tickets SECURITY y cinco que no lo son
- **WHEN** arranca la corrida
- **THEN** hay una sola pregunta que lista los dos SECURITY y los otros cinco avanzan sin esperarla

### Requirement: R-COR-004 — La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets

Antes de cerrar los tickets de una feature, el orquestador corre una prueba de punta a punta en el
ambiente de pruebas del proyecto que recorre los requisitos de la spec, incluido el contrato entre
pantalla y API cuando la feature tiene las dos, y anexa la evidencia (capturas, salida, pasos) al
ticket. Un defecto encontrado ahí vuelve como punto al ticket que lo causó. Sin ambiente de pruebas
declarado, la skill dice que el E2E queda para la persona y por qué, y el reporte lo nombra.

#### Scenario: Feature con pantalla y API
- **GIVEN** una feature con un ticket de API y uno de pantalla, los dos en `awaiting_user_tests`
- **WHEN** termina la última ola
- **THEN** corre el E2E en el ambiente de pruebas, la evidencia queda en el ticket, y ningún ticket de la feature pasa a `closed` antes de esa evidencia

#### Scenario: Defecto encontrado en el E2E
- **GIVEN** el E2E encuentra que la pantalla no envía un campo que la API exige
- **WHEN** el orquestador lo registra
- **THEN** el ticket de pantalla recibe un punto, se corrige, y el E2E se repite antes de cerrar

### Requirement: R-COR-005 — La corrida DEBE cerrar la feature

Con todos sus tickets cerrados, el orquestador corre `valmen feature verify <slug>` y
`valmen feature advance <slug> --to complete`, como ya lo hace `skills/corrida-delegada/SKILL.md:46-50`.

#### Scenario: Último ticket cerrado
- **GIVEN** una feature con todos sus tickets en `closed`
- **WHEN** termina la corrida
- **THEN** la feature queda en `complete` con su `verify.md`

### Requirement: R-COR-006 — La corrida NO DEBE terminar un turno preguntando por commit o integración

Commitear la entrega de cada ticket e integrar su rama al terminar la ola son parte de la corrida.
La skill lo dice y prohíbe cerrar un turno con «¿hago el commit?» o «¿integro la rama?». `git push`
sigue siendo de la persona.

#### Scenario: Ola integrada
- **GIVEN** una ola con tres tickets entregados en sus worktrees
- **WHEN** las pruebas de la ola están en verde
- **THEN** el orquestador commitea e integra sin preguntar y sigue con la ola siguiente

### Requirement: R-COR-007 — El motor DEBE armar el reporte final de la corrida

`valmen journey report --id <JORNADA>` imprime un reporte de forma fija con estas secciones, en
este orden: qué quedó implementado (por ticket, con el requisito que cubre), cómo funciona, cómo
revisarlo (pasos para el PO y ruta de la evidencia del E2E), decisiones del agente (una por línea
con pregunta, elección y motivo, leídas de `agent-decision`), REVIEW resueltos (compuerta,
proposición que quedó baja y motivo, leídos de los recibos), y pendiente de la persona (lo que debe
ratificar, lo detenido y por qué). No inventa texto: lo que no está en el registro se dice como
«sin dato».

#### Scenario: Corrida con decisiones y REVIEW
- **GIVEN** una jornada con 7 tickets, 29 `agent-decision` y 11 REVIEW decididos
- **WHEN** se corre `valmen journey report --id JOR-…`
- **THEN** el reporte lista las 29 decisiones y los 11 REVIEW con su motivo, y la sección de pendientes nombra lo que falta ratificar

#### Scenario: Ticket sin evidencia de E2E
- **GIVEN** un ticket de la jornada sin evidencia de punta a punta
- **WHEN** se arma el reporte
- **THEN** la sección «cómo revisarlo» dice «sin dato» para ese ticket

### Requirement: R-COR-008 — La corrida DEBE entregar el reporte del motor al terminar

El paso «Cerrar» de la skill corre `valmen journey report` y entrega su salida al PO, y pide la
ratificación en lote (`valmen ratify`) de lo que el reporte lista.

#### Scenario: Fin de corrida
- **GIVEN** la última ola integrada y el E2E en verde
- **WHEN** el orquestador cierra
- **THEN** el mensaje al PO es el reporte del motor seguido de una sola pregunta de ratificación
