# d2 — Barrido de Docker después de integrar

Dominio nuevo del motor para Docker (las llamadas salen de una lista cerrada, como `packages/engine/src/limpieza-git.ts` hace con git) y de la integración (`integrarWorktree`). Aplica en la máquina donde corre la integración; hoy, la torre.

### Requirement: R-DOC-001 — Después de integrar, el harness DEBE barrer los restos de Docker del worktree cuando Docker está disponible

Quita los contenedores detenidos del proyecto compose del worktree integrado, las imágenes colgantes (`dangling`) y la caché de compilación con más de 24 horas. Todo sale de una lista cerrada de comandos `docker`.

#### Scenario: Torre con restos del worktree
- **GIVEN** contenedores detenidos con la etiqueta compose del worktree integrado, imágenes colgantes y caché de compilación de hace dos días
- **WHEN** termina `valmen journey worktree integrate`
- **THEN** ya no están esos contenedores ni las imágenes colgantes ni esa caché, y la salida dice cuánto se liberó

### Requirement: R-DOC-002 — El barrido NO DEBE borrar volúmenes

Los volúmenes huérfanos se listan con su nombre y tamaño en la salida, y no se borran.

#### Scenario: Volumen huérfano de una base de prueba
- **GIVEN** un volumen que ningún contenedor usa
- **WHEN** corre el barrido
- **THEN** el volumen sigue existiendo y la salida lo reporta como «volumen huérfano, no borrado»

### Requirement: R-DOC-003 — El barrido NO DEBE tocar contenedores en marcha ni recursos de otro proyecto compose

#### Scenario: Otro proyecto en la torre
- **GIVEN** un contenedor detenido de otro proyecto compose y un contenedor del worktree en marcha
- **WHEN** corre el barrido
- **THEN** los dos siguen existiendo

### Requirement: R-DOC-004 — Sin Docker, o si falla, la integración NO DEBE fallar

Sin el binario `docker` o sin el demonio, el barrido se omite con una línea de aviso. Un error de Docker se reporta y la integración sale con código 0.

#### Scenario: Mac sin Docker
- **GIVEN** una máquina sin `docker` en el PATH
- **WHEN** termina la integración
- **THEN** sale con código 0 y la salida dice «Docker no disponible: barrido omitido»

### Requirement: R-DOC-005 — Lo que borra el barrido DEBE quedar en el recibo de la limpieza

El recibo de `.valmen/backups/cleanup/` lleva los identificadores de los contenedores e imágenes quitados y los volúmenes reportados.

#### Scenario: Recibo del barrido
- **GIVEN** un barrido que quitó dos contenedores y una imagen
- **WHEN** se lee el recibo
- **THEN** aparecen sus identificadores y los bytes liberados
