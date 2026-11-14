# p1 — Un solo carril de pruebas

Dominio del evaluador por comandos (`packages/gate-command/src/command.ts`), de los límites de la
corrida (`packages/adapter/src/config.ts:952`, `limits.max-concurrent`) y de la skill
`corrida-orquestada`, que hoy serializa Docker con un candado propio
(`~/.valmen/corridas/<JOR>/docker.lock`) que el motor no conoce.

### Requirement: R-CAR-001 — El motor DEBE serializar los comandos de prueba pesados entre worktrees

Los comandos de prueba que el proyecto declara pesados (clave nueva `test-lane` en
`.valmen/config.yaml`, con prefijos como los de `test-commands`) corren de a uno en toda la máquina:
el gate `qa-mechanical` y un comando `valmen test-lane run -- <comando>` toman el mismo candado, que
vive fuera del worktree. Un candado cuyo proceso ya no existe se libera solo.

#### Scenario: Dos gates a la vez
- **GIVEN** dos worktrees que corren `valmen gate qa-mechanical` con `docker compose run` declarado en `test-lane`
- **WHEN** arrancan con un segundo de diferencia
- **THEN** el segundo espera a que termine el primero y su recibo anota los milisegundos que esperó

#### Scenario: Proyecto sin test-lane
- **GIVEN** un proyecto sin la clave `test-lane`
- **WHEN** corre el gate
- **THEN** se comporta como hoy y no crea ningún candado

#### Scenario: Candado huérfano
- **GIVEN** un candado cuyo pid ya no existe
- **WHEN** otro comando pide el carril
- **THEN** lo toma sin esperar y lo deja anotado

### Requirement: R-CAR-002 — El gate DEBE reintentar una vez un comando que falló por el ambiente

Cuando un comando no llegó a probar (falla de red de Docker, host de base de datos sin resolver,
imagen inexistente), el gate lo corre una vez más antes de decidir. Si vuelve a fallar por el
ambiente, el recibo queda en `review` como hoy y dice que hubo reintento.

#### Scenario: Red de Docker
- **GIVEN** un comando que falla con «failed to set up container networking»
- **WHEN** corre el gate
- **THEN** el comando se reintenta una vez; si pasa, el recibo aprueba y anota el reintento

#### Scenario: Prueba en rojo
- **GIVEN** un comando que corrió y falló una aserción
- **WHEN** corre el gate
- **THEN** no hay reintento

### Requirement: R-CAR-003 — La corrida orquestada DEBE respetar el tope de subagentes simultáneos del proyecto

`valmen journey next --wave` no entrega más tickets que el tope declarado; sin declaración, 2 cuando
la máquina tiene menos de 16 GB de memoria y 3 en adelante. La skill `corrida-orquestada` deja de
fijar el número y cita el que da el motor.

#### Scenario: Máquina de 8 GB sin tope declarado
- **GIVEN** un proyecto sin `limits.max-concurrent` en una máquina de 8 GB
- **WHEN** se pide la ola con cinco tickets listos
- **THEN** entrega dos y dice de dónde sale el tope
