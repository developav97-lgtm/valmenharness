# v2 — Vista «Corrida» para el celular

Dominio de la interfaz de Mission Control (`packages/server/web/index.html`).

### Requirement: R-VIS-001 — La vista «Corrida» DEBE mostrar una tarjeta por feature en curso con sus cuatro contadores y la barra de tramos

La tarjeta lleva el nombre de la feature, los contadores (pendientes, en curso, en pruebas del PO,
cerrados), una barra con los tramos hechos, el actual y los que faltan, las sesiones vivas con su
modelo y el consumo del tramo. Debajo de las tarjetas va «Espera tu decisión» con lo que espera al
PO. El detalle por ticket sigue en Features, enlazado desde la tarjeta.

#### Scenario: Una feature en curso
- **GIVEN** el resumen con una feature en el tramo 2 de 4 y un ticket que espera prueba
- **WHEN** el PO abre «Corrida»
- **THEN** ve la tarjeta con los contadores y la barra, y el ticket en «Espera tu decisión»

### Requirement: R-VIS-002 — En pantallas angostas la navegación DEBE ir en una barra inferior y la vista NO DEBE usar tablas ni la escena de Agentes

Por debajo de 768 px el menú lateral no se apila encima del contenido: se reemplaza por una barra
inferior fija con las vistas principales. La vista «Corrida» no usa tablas y no carga la escena de
Agentes.

#### Scenario: Celular de 390 px
- **GIVEN** una pantalla de 390 px de ancho
- **WHEN** se abre Mission Control en «Corrida»
- **THEN** el contenido empieza arriba, la navegación está abajo y no hay desplazamiento horizontal

### Requirement: R-VIS-003 — La vista DEBERÍA refrescarse sola y DEBE verse bien en tema claro y oscuro

Se actualiza con los eventos del servidor (`/api/events`) o cada pocos segundos, sin recargar, y
solo usa tokens del tema.

#### Scenario: Ticket que pasa a pruebas
- **GIVEN** la vista abierta
- **WHEN** un ticket pasa a `awaiting_user_tests`
- **THEN** los contadores cambian sin recargar la página
