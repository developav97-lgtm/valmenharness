# t3 — Tramos hermanos lanzados por la sesión administradora

Dominio de la skill `corrida-orquestada` (`.valmen/skills/corrida-orquestada/SKILL.md` y
`referencias/relevo-y-retomar.md`), que se proyecta con `valmen sync`.

### Requirement: R-HERM-001 — La skill DEBE mandar que la sesión administradora lance cada tramo y que un tramo NO DEBE lanzar a otro

La administradora lanza el tramo con contexto fresco y el brief de `journey relevo --leer`. Al
terminar un tramo, este escribe su relevo y entrega un resumen corto; la administradora lanza el
siguiente. Si el cliente no permite que la administradora lance sesiones sola, el tramo termina con
la tarjeta lista para que el PO la acepte con un clic.

#### Scenario: Fin del tramo 1
- **GIVEN** un tramo que agotó su lista
- **WHEN** termina
- **THEN** corre `relevo --escribir`, entrega el resumen a la administradora y no abre otra sesión

### Requirement: R-HERM-002 — La administradora DEBE recibir solo el resumen corto de cada tramo

El resumen del tramo es de pocas líneas: tickets cerrados, en pruebas del PO, decisión que falta y
la ruta del relevo. El detalle queda en el registro.

#### Scenario: Resumen al terminar
- **GIVEN** un tramo terminado
- **WHEN** entrega su informe
- **THEN** el informe cabe en las líneas que fija la skill y cita la ruta de `tramo-N.md`

### Requirement: R-HERM-003 — El relevo por contexto DEBE usar el comando, no un archivo a mano

La regla «tras dos olas o con unos 300 k» se reemplaza por el presupuesto del tramo; un relevo
imprevisto a mitad de tramo también pasa por `relevo --escribir`. `~/.valmen/corridas/` deja de
escribirse.

#### Scenario: Contexto lleno a mitad del tramo
- **GIVEN** un tramo que llega al límite de contexto antes de agotar su lista
- **WHEN** releva
- **THEN** escribe con `relevo --escribir` y la sesión siguiente arranca con `relevo --leer`
