# v3 — Acceso remoto por Tailscale desde ValmenServices

Dominio de la app de menú ValmenServices (`/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app/Sources/`,
SwiftUI: `Models.swift`, `ServiceManager.swift`, `WebPanel.swift`, `MenuViews.swift`).

### Requirement: R-REM-001 — Cada servicio de Mission Control DEBE ofrecer la opción «Acceso remoto», que lo arranca con `--host <IP de Tailscale>`

La IP sale de `tailscale ip -4`. Activada, el servicio se reinicia con `valmen serve --host <ip>`
y el panel muestra la URL `http://<ip>:<puerto>/` en lugar de «SOLO LOCAL». Desactivada, vuelve a
`127.0.0.1`. La elección se recuerda por servicio.

#### Scenario: Activar acceso remoto
- **GIVEN** Tailscale conectado con IP 100.x.y.z y el servicio «Mission Control Harness» corriendo en local
- **WHEN** el PO activa «Acceso remoto»
- **THEN** el servicio queda escuchando en 100.x.y.z:4175 y el panel muestra esa URL

### Requirement: R-REM-002 — Sin Tailscale conectado la opción NO DEBE abrir el servidor a otra interfaz

Si `tailscale ip -4` no devuelve una IP del rango de Tailscale (100.64.0.0/10), la opción queda
deshabilitada con el motivo, y nunca se usa `0.0.0.0`.

#### Scenario: Tailscale apagado
- **GIVEN** Tailscale desconectado
- **WHEN** el PO abre el menú del servicio
- **THEN** «Acceso remoto» está deshabilitado con «Tailscale no está conectado»

### Requirement: R-REM-003 — El panel DEBE mostrar cómo escribir desde lejos sin guardar el token en disco

Con acceso remoto, el panel muestra una vez el token de escritura que imprime `valmen serve` (o
dice que usa `VALMEN_TOKEN`), y aclara que sin token la vista es de solo lectura. La app no lo
guarda en disco.

#### Scenario: Token generado
- **GIVEN** acceso remoto activado sin `VALMEN_TOKEN`
- **WHEN** arranca el servicio
- **THEN** el panel muestra el token generado y la app no lo escribe en ningún archivo
