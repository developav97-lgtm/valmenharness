---
schema_version: 2
id: SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129
title: Token de escritura remota mostrado una vez y sin guardarse en disco
type: SECURITY
module: SERVICES
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129

## Solicitud original

Parte del sprint: La vista Corrida, pensada primero para el celular, muestra el resumen con barra inferior y en tema claro y oscuro. El panel explica cómo escribir desde lejos con un token que no se guarda en disco.
- R-REM-003: El panel DEBE mostrar cómo escribir desde lejos sin guardar el token en disco
Depende de: FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El panel DEBE mostrar cómo escribir desde lejos sin guardar el token en disco
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
- ¿«Sin guardar el token en disco» alcanza también al navegador del equipo remoto? La web lo recuerda en `localStorage` (`packages/server/web/index.html:5077`). **Respondido por el PO (2026-11-29, AskUserQuestion, transmitido por el orquestador): «Ticket aparte después (Recomendado)».** Este SECURITY cubre solo la Mac (registro, `services.json`, UserDefaults, LaunchAgent). Propuesta de ticket aparte, que registra el orquestador: «La interfaz web guarda el token de escritura solo en la memoria de la pestaña (sin `localStorage`), en `packages/server/web/index.html:5044-5080`». Decisión D-001.

## Descripción funcional

- Alcance: la app de barra de menú ValmenServices (`/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app`, SwiftUI, sin git) y la salida de arranque de `valmen serve` (`packages/cli/src/main.ts`). Cuando un servicio de Mission Control arranca con «Acceso remoto» (`--host <IP de Tailscale>`), el token de escritura debe mostrarse una sola vez en el panel, con las instrucciones para escribir desde otro equipo de la tailnet, y no debe quedar en disco: ni en `~/Library/Application Support/ValmenServices/logs/`, ni en `services.json`, ni en UserDefaults, ni en el LaunchAgent. Nunca se escucha en `0.0.0.0`.
- Usuario o rol afectado: el PO, que abre Mission Control desde el celular o una tablet por Tailscale y necesita el token para mover tickets o decidir compuertas.
- Comportamiento actual: con «Acceso remoto», `valmen serve --host <ip>` genera un token y lo imprime por stdout; la app redirige stdout y stderr al registro en disco, así que el token quedaría guardado en `logs/<servicio>.log` (y en su rotación `.log.1`) y visible en «Ver salida». El panel no muestra el token ni explica cómo escribir desde lejos.
- Comportamiento esperado: la app genera el token en memoria, se lo pasa al proceso por la variable de entorno `VALMEN_TOKEN`, el CLI no imprime el valor cuando viene del entorno, y el panel muestra una vez el token y los pasos («abre http://<ip>:<puerto> en el otro equipo; en la primera escritura pega el token»). Tras cerrarlo, o al detener o reiniciar el servicio, el token se olvida; si la app adopta un proceso ya vivo, el panel dice que el token no está disponible y que reiniciar genera uno nuevo.

## Diagnóstico

- Memoria consultada (`buscar_memoria` «token de valmen serve --host impreso por stdout queda en logs de ValmenServices»): sin aprendizaje sobre ValmenServices. Precedente citado: SECURITY-MC-ESCRITURAS-AUTENTICADAS-20261005 (`tickets/2026/SECURITY-MC-ESCRITURAS-AUTENTICADAS-20261005/ticket.md:45`), origen del token fuera de loopback (R-CTRL-003). El ticket del que depende, FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129, dejó este riesgo como H2 (`tickets/2026/FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129/ticket.md`, sección Diagnóstico).
- Causa comprobada (con `ruta:línea`):
  1. El CLI imprime el token siempre que escucha fuera de loopback: `serve` lo toma de `VALMEN_TOKEN` o lo genera con `randomBytes(32)` (`packages/cli/src/main.ts:1843-1848`) y lo escribe en stdout en la línea «token de escritura» (`packages/cli/src/main.ts:1875`), **también cuando viene de `VALMEN_TOKEN`** (solo cambia el sufijo «(el de VALMEN_TOKEN)»). Pasarlo por el entorno, por sí solo, no basta.
  2. La app manda stdout y stderr del proceso al registro en disco: `start` abre el archivo con `openLog` y asigna `process.standardOutput = log` y `process.standardError = log` (`ServiceManager.swift:114-120`); `openLog` escribe en `logsURL/<nombre>.log` y rota a `.log.1` al pasar 2 MB sin borrar el contenido anterior (`ServiceManager.swift:265-273`). `runOnce` hace lo mismo (`:232-236`).
  3. El registro se muestra en la interfaz: `outputTail` lee los últimos 6000 bytes del archivo (`ServiceManager.swift:190-194`) y la hoja de ajustes anuncia la carpeta (`MenuViews.swift:224`). El token quedaría a la vista y en disco.
  4. El arranque remoto ya existe y es el único camino que produce token: `start` inserta `--host <ip>` solo si `remoteAccess == true`, `supportsRemoteAccess` y `Tailscale.ipActual()` devuelve una IP que pasa `esIPv4` (100.64.0.0/10) (`ServiceManager.swift:99-104`, `Models.swift:45-66`); sin eso arranca en 127.0.0.1, donde `esAnfitrionLocal` deja `writeToken` sin definir (`packages/server/src/server.ts:238-240`) y no hay token. `0.0.0.0` nunca pasa `esIPv4`.
  5. Lo que sí se persiste no lleva token hoy: `Service` es `Codable` y se guarda en `services.json` (`Models.swift:10-22`, `ServiceManager.swift:28-34`); `ServiceRuntime` no es `Codable` y vive solo en memoria (`Models.swift:90-97`). El LaunchAgent guarda solo `open -a <bundle>` (`ServiceManager.swift:314-324`). La app no usa UserDefaults (búsqueda `UserDefaults` en la carpeta `Sources` de la app: sin resultados). El token debe vivir en `ServiceRuntime`, nunca en `Service`.
  6. Comprobado en disco (sin imprimir contenido): `grep -c "token de escritura"` sobre los cinco `.log` de `~/Library/Application Support/ValmenServices/logs/` devuelve 0 en todos y `services.json` no contiene «token»: el riesgo todavía no se materializó, así que no hay que limpiar nada existente.
  7. El servidor recibe el token en `Authorization: Bearer <token>` y compara en tiempo constante (`packages/server/src/server.ts:254-270`); la interfaz web lo pide con `prompt` ante un 401 y lo envía en cada escritura (`packages/server/web/index.html:5044-5080`). Las instrucciones del panel deben describir ese flujo.
- Hipótesis pendientes:
  - H1: la interfaz web guarda el token pegado en `localStorage` («valmen.token», `packages/server/web/index.html:5077`), es decir, en el disco del navegador del equipo remoto. Decisión del análisis (conservadora, se registra con `valmen agent-decision`): el alcance de «no se guarda en disco» es la Mac que ejecuta el servicio (registro, `services.json`, UserDefaults, LaunchAgent), que es lo que declara el pedido; cambiar la web es otro módulo (`packages/server/web`) y otro comportamiento. Queda como pregunta para el PO al aprobar el plan, en «Supuestos y decisiones pendientes».
  - H2: un perfil de zsh que exporte `VALMEN_TOKEN` pisaría el de la app, porque el proceso corre con `/bin/zsh -lc` (`ServiceManager.swift:116-117`). Comprobado: `~/.zprofile` y `~/.zshrc` no lo definen (`grep -c` = 0); el plan no depende de eso, pero el panel solo puede mostrar el token que la app generó.
  - H3: `Process.environment` es visible para el mismo usuario con `ps eww <pid>`. No es disco y no lo ve otro usuario; se acepta y se declara en riesgos.
- Consumidores afectados: `ServiceManager.start/stop/restart/markStopped/reconcileProcesses` (`ServiceManager.swift`), `ServiceRuntime` (`Models.swift:90-97`), el panel `FullPanelView` (`WebPanel.swift:4-13`, barra `:167-178`) y el menú contextual (`MenuViews.swift:56-66`). En el harness, la salida de `valmen serve` (`packages/cli/src/main.ts:1860-1880`), que también lee quien lo arranca a mano en una terminal; ninguna prueba existente verifica esa salida (búsqueda de «token de escritura» y `VALMEN_TOKEN` en `tests/`: sin resultados; `tests/escrituras-autenticadas.test.ts` prueba el servidor con `writeToken`, no el texto).
- Archivos y flujo investigados: (los archivos `.swift` están en la carpeta Sources de la app, fuera de este repositorio) `ServiceManager.swift` (arranque, registro, adopción, LaunchAgent), `Models.swift` (Service, Tailscale, ServiceRuntime), `WebPanel.swift:1-30` y `:150-200`, `MenuViews.swift:55-75` y `:200-232`, `packages/cli/src/main.ts:1805-1885`, `packages/server/src/server.ts:238-270`, `packages/server/web/index.html:5040-5085`, `~/.local/bin/valmen` (enlace a `packages/cli/dist/main.js` del checkout principal: el cambio del CLI rige tras integrar y `npm run build`). Flujo: menú o panel → `setRemoteAccess` → `restart` → `start` con `--host <ip>` → zsh `exec valmen serve` → el CLI genera o lee el token → imprime → stdout → `logs/<servicio>.log`.
- Riesgos y compatibilidad:
  - Si la app se actualiza antes que el CLI, el token de `VALMEN_TOKEN` seguiría impreso al registro (causa 1). El orden importa: primero el CLI (integrado y compilado), después la app; y la app debe tolerar un CLI viejo sin romper el arranque.
  - Quien arranca `valmen serve --host` a mano con `VALMEN_TOKEN` deja de ver el valor en la salida (ya lo tiene, porque lo exportó); con el token generado la salida no cambia, porque ese es el único lugar donde se entrega.
  - Portapapeles: «Copiar» deja el token en el portapapeles, que un gestor de portapapeles podría persistir. Se acepta como acción explícita del PO y se declara en el panel.
  - Adopción: si la app se reinicia con el servicio vivo, el token se perdió (solo estaba en memoria); el panel lo dice y ofrece reiniciar. No hay forma de recuperarlo sin guardarlo, y eso es lo que se prohíbe.
  - El tráfico por Tailscale va cifrado por WireGuard, pero el servidor sigue siendo HTTP: el aviso del CLI («viaja en claro») sigue siendo válido fuera de la tailnet; nunca `0.0.0.0`.
  - Verificación: en esta máquina no hay Xcode, solo Command Line Tools (`swiftc` 6.4.2); `xcodebuild build` no corre. La lógica sin interfaz se verifica con un script `swiftc` fuera de la app y la interfaz con Xcode a cargo del PO; `swiftc -typecheck` del conjunto arrastra los 68 errores previos de `SettingsView`.
- Impactos de sync, migración, Docker o despliegue: ninguno de sync, migración ni Docker; despliegue: se recompila e instala la app en la máquina del PO y se recompila el CLI del harness (`npm run build`), sin despliegue a producción; `services.json` no cambia de forma.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan): Juan David Andrade, por AskUserQuestion el 2026-11-29, «Apruebo el plan (Recomendado)». Ticket SECURITY: no lo aprueba la política. Análisis aprobado por el PO (recibo analysis-1, «Apruebo el análisis (Recomendado)»).
- Orden obligatorio: **primero el CLI** (pasos 1-3, en este repositorio; rige tras integrar y `npm run build`, porque `~/.local/bin/valmen` enlaza a `packages/cli/dist/main.js` del checkout principal), **después la app** (pasos 4-9). Con la app nueva y el CLI viejo, el token de `VALMEN_TOKEN` seguiría impreso al registro (causa 1); por eso el PO instala la app solo tras el build del CLI.
- Pasos ordenados (los `.swift` están en la carpeta Sources de la app, `/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app`, sin git; no se crean archivos `.swift` para no tocar `ValmenServices.xcodeproj/project.pbxproj`):
  1. Prueba primero, en rojo: `tests/serve-salida-token.test.ts` importa `lineasDeArranqueServe` de `packages/cli/src/serve-salida.ts` (todavía no existe) y comprueba tres casos: (a) anfitrión `100.87.144.45`, token `"tok-de-entorno"` con origen `entorno` → ninguna línea contiene `tok-de-entorno` y una dice `(el de VALMEN_TOKEN; no se imprime)`; (b) mismo anfitrión, token generado → el valor aparece exactamente una vez, seguido de `(generado; no se guarda)`; (c) anfitrión `127.0.0.1` sin token → no hay línea «token de escritura» y sí «Escucha solo en 127.0.0.1». Se corre `npx vitest run tests/serve-salida-token.test.ts` y se observa en rojo (el módulo no existe). (C1, C2, C3)
  2. `packages/cli/src/serve-salida.ts`: función pura `lineasDeArranqueServe({ anfitrion, puerto, raiz, token, origenDelToken, ipLocal })` que devuelve las líneas que hoy arma `serve` en `packages/cli/src/main.ts:1860-1880`, con un único cambio: si `origenDelToken === "entorno"`, la línea es `token de escritura   (el de VALMEN_TOKEN; no se imprime)` sin el valor. `main.ts` la llama en lugar del arreglo literal; la generación del token (`main.ts:1843-1848`) no cambia. Se corre otra vez la prueba del paso 1, ahora en verde, y `npx tsc --noEmit -p tsconfig.json` sin errores. (C1, C2, C3)
  3. Regresión de lo existente del CLI: `npx vitest run tests/escrituras-autenticadas.test.ts` sigue en verde (el servidor exige el token igual que antes). (C4)
  4. Respaldo de la app: `cp -R Sources <scratchpad>/Sources.antes-token`; sirve de rollback.
  5. Prueba primero de la app, en rojo: script `chk.swift` en el scratchpad, compilado con `swiftc <app>/Sources/Models.swift chk.swift -o chk && ./chk`; llama a `WriteToken.generate()` (43 caracteres del alfabeto base64url y dos llamadas distintas), a `WriteToken.environment(base:token:)` (con token agrega `VALMEN_TOKEN` y pisa uno heredado; con `nil` quita el heredado y no agrega nada), codifica un `Service` con `JSONEncoder` y comprueba que el JSON no tiene ninguna clave con «token», y llama a `Tailscale.insertHost(_:ip:)` con `0.0.0.0` esperando `nil`. Antes del paso 6 no compila: queda observado en rojo. (C5, C6, C7, C8, C9)
  6. `Models.swift`: `enum WriteToken` con `generate() -> String?` (32 bytes de `SecRandomCopyBytes`, base64url sin relleno; `nil` si falla) y `environment(base: [String: String], token: String?) -> [String: String]`. En `ServiceRuntime` (`Models.swift:90-97`, solo en memoria, no `Codable`): `var writeToken: String?` y `var tokenUnavailable = false`. `Service` (`Models.swift:10-22`) no cambia. Se corre `chk` en verde. (C5, C6, C7, C8, C9)
  7. `ServiceManager.swift`: en `start` (`:99-120`), con `host != nil` se genera el token con `WriteToken.generate()`; si falla, se arranca en 127.0.0.1 con el mensaje «No se pudo generar el token: arrancó en 127.0.0.1» (cierra en falso). `process.environment = WriteToken.environment(base: ProcessInfo.processInfo.environment, token: token)` en todo arranque, así un `VALMEN_TOKEN` heredado nunca llega a un servicio local; el token se guarda solo en `runtime[id].writeToken`, nunca en `Service`, `services.json`, UserDefaults ni el LaunchAgent. `func dismissToken(_ id: UUID)` lo borra de memoria. `markStopped` (`:305-308`) borra `writeToken` y `tokenUnavailable`; `restart` (`:152-156`) pasa por `start` y genera uno nuevo. `adoptHost` (`:285-290`) marca `tokenUnavailable = true` cuando adopta un proceso con `--host` y no hay token en memoria. `runOnce` no cambia (no arranca `serve` remoto). (C10, C13, C14, C15, C17)
  8. `WebPanel.swift` (barra `:167-178` y zona del navegador `:183-200`): con `selectedHost != nil` y `writeToken != nil`, un aviso encima del navegador embebido con el título «Escribir desde lejos», los pasos («1. En el otro equipo de la tailnet abre http://<ip>:<puerto>. 2. En la primera escritura pega este token. 3. Se muestra solo esta vez y no se guarda en disco; si lo pierdes, reinicia el servicio.»), el token en fuente monoespaciada seleccionable, «Copiar» (`NSPasteboard`, con la nota de que queda en el portapapeles) y «Ya lo guardé», que llama `dismissToken`. Con `tokenUnavailable`, el aviso dice «El token se mostró al arrancar y no se guarda; reinicia el servicio para generar uno nuevo» con un botón «Reiniciar». Sin acceso remoto no aparece nada. Colores de `ValmenStyle`, sin colores a mano. (C11, C12, C15, C16, C18)
  9. Verificación sin Xcode (esta máquina solo tiene Command Line Tools; `xcodebuild` no corre): `swiftc -typecheck Sources/Models.swift Sources/ServiceManager.swift Sources/ResourceMonitor.swift` termina sin errores (hoy: 0), y `swiftc -typecheck Sources/*.swift` no da errores en `WebPanel.swift` y deja los 31 errores primarios previos solo en `MenuViews.swift:206-268` (`SettingsView`/`ServiceEditor`, 68 líneas con «error:» hoy, que este ticket no toca). La interfaz la compila y la recorre el PO en Xcode, tras el build del CLI, con Tailscale conectado, siguiendo `## Pruebas`. (C10, C11, C12, C13, C14, C15, C16, C17, C18, C19)
- Impactos declarados: sincronización: no aplica (la app no sincroniza datos ni hay clientes desplegados); migración: no aplica (`services.json` no cambia de forma; el token nunca se escribe en él); contenedores: no aplica; despliegue: se recompila el CLI del harness (`npm run build`) al integrar y después el PO recompila e instala la app en su máquina; no hay despliegue a producción.
- Tamaño previsto: unas 300 líneas (unas 150 de producción: 45 del CLI y 105 de Swift; unas 150 de pruebas: 80 de `tests/serve-salida-token.test.ts` y 70 de `chk.swift`, fuera del repositorio), 19 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): CLI: revertir el commit del ticket y `npm run build`, con lo que la salida vuelve a imprimir el token de `VALMEN_TOKEN`; la app vieja no pasa `VALMEN_TOKEN`, así que no se expone nada nuevo. App: restaurar Sources desde la copia del paso 4 y recompilar. No se escribió ningún dato persistente nuevo, así que no hay nada que limpiar en disco; si alguna prueba dejó el token en un registro, se borra ese `.log` a mano.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: Con el token tomado de `VALMEN_TOKEN` y un anfitrión fuera de loopback, la salida de arranque de `valmen serve` no contiene el valor del token.
      <!-- test: npx vitest run tests/serve-salida-token.test.ts -->
- [x] C2: Con el token generado y un anfitrión fuera de loopback, la salida de arranque lo muestra una sola vez con «(generado; no se guarda)».
      <!-- test: npx vitest run tests/serve-salida-token.test.ts -->
- [x] C3: Con el anfitrión 127.0.0.1, la salida de arranque no tiene línea de token.
      <!-- test: npx vitest run tests/serve-salida-token.test.ts -->
- [x] C4: Las escrituras fuera de loopback siguen exigiendo el token en `Authorization: Bearer`.
      <!-- test: npx vitest run tests/escrituras-autenticadas.test.ts -->
- [x] C5: `WriteToken.generate()` devuelve 43 caracteres base64url distintos en cada llamada.
      <!-- verify: manual -->
- [x] C6: `WriteToken.environment(base:token:)` con un token pone `VALMEN_TOKEN` con ese valor.
      <!-- verify: manual -->
- [x] C7: `WriteToken.environment(base:token:)` sin token quita el `VALMEN_TOKEN` heredado.
      <!-- verify: manual -->
- [x] C8: Un `Service` codificado para `services.json` no contiene el token.
      <!-- verify: manual -->
- [x] C9: `Tailscale.insertHost` rechaza `0.0.0.0`.
      <!-- verify: manual -->
- [x] C10: Con acceso remoto activo, el registro del servicio en `~/Library/Application Support/ValmenServices/logs/` no contiene el valor del token.
      <!-- verify: manual -->
- [x] C11: R-REM-003: el panel muestra una vez el token con los pasos para escribir desde lejos.
      <!-- verify: manual -->
- [x] C12: Tras «Ya lo guardé», el panel deja de mostrar el token. — marcado por el PO: «Si ya los puntos pasan esta todo bien»
      <!-- verify: manual -->
- [ ] C13: Tras detener el servicio, el panel no muestra el token anterior. — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [x] C14: Tras reiniciar el servicio, el panel muestra un token distinto del anterior.
      <!-- verify: manual -->
- [ ] C15: Al adoptar un servicio remoto ya vivo, el panel avisa que el token no está disponible. — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [ ] C16: El aviso de token no disponible trae el botón «Reiniciar». — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [x] C17: Sin acceso remoto, el entorno del servicio no lleva `VALMEN_TOKEN`.
      <!-- verify: manual -->
- [ ] C18: Sin acceso remoto, el panel no muestra aviso de token. — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [x] C19: El typecheck con `swiftc` de los tres archivos sin interfaz de la app (paso 9) termina sin errores.
      <!-- verify: manual -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "El token pegado en el panel queda en disco por WebKit",
    "status": "closed",
    "severity": "high",
    "actual": "WebPanel.swift:261 crea el navegador con WKWebView(), que usa el almacén persistente por defecto; con acceso remoto, el token que se pega en la primera escritura queda en localStorage («valmen.token», index.html:5312) dentro de ~/Library/WebKit",
    "expected": "El panel usa WKWebsiteDataStore.nonPersistent(), así que nada de la sesión web del panel llega a disco; «Ver en Mission Control» en el navegador del sistema queda declarado como riesgo en el ticket",
    "evidence": [],
    "affected_files": [],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Modo: flujo completo (SECURITY). Plan aprobado por el PO; orden CLI primero, app después.

- CLI: `packages/cli/src/serve-salida.ts` (función pura `lineasDeArranqueServe`) y `packages/cli/src/main.ts` la usa; con el token de `VALMEN_TOKEN` la salida ya no imprime el valor. Prueba primero: `tests/serve-salida-token.test.ts`, vista en rojo (el módulo no existía) y luego en verde (3 casos). Regresión: `tests/escrituras-autenticadas.test.ts` en verde. `npx tsc --noEmit` sin errores.
- App (`/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app/Sources`, sin git; respaldo en `Sources.antes-token` del scratchpad): `Models.swift` (`WriteToken.generate/environment`; `ServiceRuntime.writeToken` y `tokenUnavailable`, solo en memoria), `ServiceManager.swift` (token por arranque remoto, entorno del proceso sin `VALMEN_TOKEN` heredado, `dismissToken`, borrado en `markStopped`, `tokenUnavailable` en `adoptHost`, retorno a 127.0.0.1 con mensaje si no se genera), `WebPanel.swift` (aviso «Escribir desde lejos» y aviso de token no disponible con «Reiniciar»). No se crearon archivos `.swift`.
- Prueba de la app: script del scratchpad (`tok/main.swift`, nombrado así porque lleva código de nivel superior; compilado con `swiftc Models.swift main.swift`), visto en rojo (no compilaba sin `WriteToken`) y en verde (8 comprobaciones: C5-C9 y C17).
- Typecheck sin Xcode: los tres archivos sin interfaz dan 0 errores; `swiftc -typecheck *.swift` deja solo los 31 errores primarios previos en `MenuViews.swift`, ninguno en `WebPanel.swift`.
- Sin verificar por mí (necesitan la app compilada con Xcode y Tailscale): C10-C16 y C18, quedan sin marcar para el PO.
- POINT-001 (corrección): `WebPanel.swift:261`, único `WKWebView` de la app, ahora se crea con un `WKWebViewConfiguration` cuyo `websiteDataStore` es `WKWebsiteDataStore.nonPersistent()`; el token pegado en la web ya no llega a `~/Library/WebKit`. Prueba primero: `chk-webkit.sh` (grep del scratchpad), en rojo antes (`WKWebView()` sin configuración) y en verde después. Typecheck de la app entera: 68 líneas con «error:» antes y después, 0 en `WebPanel.swift`. Respaldo previo: `Sources.antes-webkit` del scratchpad (rollback).
- Riesgo aceptado: «Ver en Mission Control» (`ServiceManager.swift:186`) abre el navegador del sistema, y el token que se pega ahí lo guarda ese navegador (localStorage); no se cambia.

## Pruebas

Contrato de entrega (directorio de ejecución: raíz del repositorio para el CLI).

1. `npx vitest run tests/serve-salida-token.test.ts` — esperado: 3 pruebas en verde (C1-C3).
2. `npx vitest run tests/escrituras-autenticadas.test.ts` — esperado: en verde (C4).
3. App sin Xcode: `swiftc <app>/Sources/Models.swift <chk>/main.swift -o chk-token && ./chk-token` — esperado: ocho líneas `ok:` (C5-C9, C17). Typecheck: `swiftc -typecheck Models.swift ServiceManager.swift ResourceMonitor.swift` sin errores (C19).

Validaciones manuales (el PO, tras `npm run build` del CLI y compilar la app en Xcode, con Tailscale conectado):
- Activar «Acceso remoto» y arrancar un servicio `valmen serve`: el panel muestra «Escribir desde lejos» con un token y los pasos (C11); el registro en `~/Library/Application Support/ValmenServices/logs/` no contiene el valor (C10).
- «Ya lo guardé» oculta el token (C12); detener el servicio no deja el token anterior (C13); reiniciar muestra uno distinto (C14).
- Cerrar la app con el servicio remoto vivo y reabrirla (adopción): avisa que el token no está disponible (C15) con botón «Reiniciar» (C16).
- Sin acceso remoto: ningún aviso (C18) y el entorno no lleva `VALMEN_TOKEN` (C17).
Requisitos: Tailscale conectado, Xcode, CLI reconstruido.

Reprueba de POINT-001 (el PO, con la app recompilada en Xcode):
- Automática previa, sin Xcode: `bash <scratchpad>/chk-webkit.sh` (lee `Sources/*.swift`) — esperado: `OK: todo WKWebView usa almacén no persistente`, código de salida 0.
- Manual: con acceso remoto activo, pegar el token en el panel y escribir algo; cerrar la app y comprobar que `~/Library/WebKit/<id de la app>/WebsiteData/LocalStorage` no existe o no contiene `valmen.token` (`grep -r "valmen.token" ~/Library/WebKit/ 2>/dev/null` sin resultados de la app). Al reabrir la app el panel vuelve a pedir el token (la sesión no persiste).
- Fuera de alcance, riesgo aceptado: «Ver en Mission Control» usa el navegador del sistema, que guarda el token que se pega ahí.

- Resultado del PO: falló — «Corregir ahora (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

- Resultado del PO: pasaron — «Sí, cierra (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:d138fd69174a6a7ffe56f65a836f27d17854ec7f7446060969b1813fbd21bcb6",
    "environment": "revisión final (Opus) sobre main e1e77065 y app ValmenServices",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "El token pegado en el panel de la Mac persiste en ~/Library/WebKit (POINT-001): WebPanel.swift:261"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:d138fd69174a6a7ffe56f65a836f27d17854ec7f7446060969b1813fbd21bcb6",
    "environment": "Mac del PO con Xcode 27.2, ValmenServices Release instalado, Tailscale 100.87.144.45, celular del PO",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-004",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Sí, cierra (Recomendado)",
    "not_covered": [
      "C12: el token se oculta tras «Ya lo guardé»",
      "C13: el panel queda sin token al detener el servicio",
      "C15: aviso de token no disponible al adoptar un servicio remoto vivo",
      "C16: botón «Reiniciar» en ese aviso",
      "C18: sin aviso de token cuando no hay acceso remoto"
    ]
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de vista-corrida en verde: `npx vitest run`",
    "reference": "commit:2eb027bc94415a0dab8d95473bea46b240c7d608",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-revision-final",
    "description": "Revisión final (Opus) sobre main e1e77065: hallazgo importante, el token pegado en el panel persiste en ~/Library/WebKit (WebPanel.swift:261, POINT-001); 38/38 y 217/217 en verde",
    "reference": "commit:e1e77065dd1ff76cba7e119112c06b8c5bc115bb",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/serve-salida.ts",
      "packages/cli/src/main.ts",
      "tests/serve-salida-token.test.ts"
    ]
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E de la feature sobre main: (1) valmen serve --host 100.87.144.45 (tailscale ip -4): escucha solo en esa IP (lsof), GET /api/corrida/resumen sin token devuelve 200 con JSON por feature y POST sin token devuelve 401; (2) con VALMEN_TOKEN el CLI integrado no imprime el token (0 apariciones en la salida); (3) en el navegador a 375x812, en claro y oscuro, #/resumen, #/inicio, #/tickets y #/agentes sin desplazamiento horizontal, barra inferior fija, padding 78 px contra una barra de 62, contenido en y=163 y contraste de 6.4:1 o más; (4) la app ValmenServices no se compiló porque falta Xcode: queda para el PO.",
    "reference": "commit:e05552f8b5dde3563eb20c419a65c1ed2697239b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "x-build",
    "description": "Xcode 27.2: xcodebuild Release → BUILD SUCCEEDED con WebPanel.swift (WKWebsiteDataStore.nonPersistent), ServiceManager.swift y Models.swift del ticket; la app instalada en ~/Applications ya es esta compilación.",
    "reference": "commit:9f5020facaa9403b8c9e833932be557da9ea559e",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "x-qa-cli",
    "description": "Con acceso remoto activo (pid 10485), el token llega por el entorno (VALMEN_TOKEN, 43 caracteres) y no por la línea de comando. Ese valor aparece 0 veces en logs/, services.json, UserDefaults (ai.valmen.valmen-services), ~/Library/LaunchAgents, ~/Library/WebKit, Caches y HTTPStorages de la app; el WebKit de la app no se modifica desde el 29-sep (almacén no persistente). El log del servicio dice «token de escritura (el de VALMEN_TOKEN; no se imprime)» (C10, POINT-001).",
    "reference": "commit:1919b6ccfbbbf44240dd5c838ec0c53f7084a645",
    "point_id": null
  },
  {
    "id": "EVIDENCE-006",
    "date": "2026-11-29",
    "kind": "x-po-observa",
    "description": "El PO (2026-11-29): «si en el mission control veo el tocken» (C11, aviso en el panel). Desde el celular por Tailscale la lectura entra sin token, como se diseñó; un POST sin token a http://100.87.144.45:4175 devuelve 401.",
    "reference": "commit:1919b6ccfbbbf44240dd5c838ec0c53f7084a645",
    "point_id": null
  },
  {
    "id": "EVIDENCE-007",
    "date": "2026-11-29",
    "kind": "x-po-observa",
    "description": "El PO (2026-11-29), desde el celular por Tailscale, envió «Pedir un cambio»: «ya me pidió el token y funcionó». La escritura POST /api/chat/config exigió el token del panel y lo aceptó. El error que siguió (HTTP 400 del proveedor por el id de modelo del configurador) no es de este ticket.",
    "reference": "commit:1919b6ccfbbbf44240dd5c838ec0c53f7084a645",
    "point_id": null
  },
  {
    "id": "EVIDENCE-008",
    "date": "2026-11-29",
    "kind": "x-qa-cli",
    "description": "El PO reinició el servicio desde ValmenServices (pid 58987, hijo de la app, 20:26). El token del entorno cambió: huella sha256 6999c615… contra a4bcdc82… del anterior (C14). El valor nuevo aparece 0 veces en logs/, services.json, WebKit y Caches de la app. Escucha solo en 100.87.144.45:4175.",
    "reference": "commit:995e1d6c526690fdd7d48b24f1ff8752baef4a24",
    "point_id": null
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-29",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Sí, cierra (Recomendado)"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-29",
    "technical_summary": "El CLI no imprime el token de VALMEN_TOKEN (serve-salida.ts); ValmenServices lo genera con SecRandomCopyBytes, lo pasa por el entorno y lo muestra una vez; el WKWebView del panel usa un almacén no persistente. Verificado: token distinto por reinicio y 0 veces en disco; escritura sin token 401. No cubiertos: C12, C13, C15, C16 y C18 (aceptado por el PO: «Sí, cierra (Recomendado)»)",
    "functional_summary": "El PO escribe desde el celular por Tailscale con un token que ve una vez en el panel y que no queda guardado en la Mac",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "requiere recompilar ValmenServices (hecho) y el CLI integrado"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual: sesión orquestadora de vista-corrida (Opus 5.5) con subagentes Sonnet 5.5 y Opus 5.5; sirvió varios tickets, así que no se reparten números",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 6 tickets (SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129 ×68, FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129 ×55, FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129 ×36, FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129 ×35, FEATURE-SERVER-RESUMEN-CORRIDA-20261129 ×30), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 85882244 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: vista-corrida\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a525a50abc68f091d",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 14 intervención(es) sobre el registro, 1 con fallo. 14 de 40 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 11 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 4659031 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 155093,
    "output_tokens": 32447,
    "total_tokens": 4846571,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a525a50abc68f091d",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a324dce5aaf7cd717",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 7 intervención(es) sobre el registro, 0 con fallo. 7 de 26 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 5 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 2570330 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 79870,
    "output_tokens": 15939,
    "total_tokens": 2666139,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a324dce5aaf7cd717",
    "confidence": "high",
    "id": "CONSUMO-004"
  }
]
```

## Release

Sin publicar todavía.

## Eventos

```json
[
  {
    "kind": "ticket-event",
    "id": "EVENT-001",
    "date": "2026-11-29",
    "at": "2026-11-29T15:52:20.782Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T21:37:40.128Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿«Sin guardar el token en disco» incluye el localStorage del navegador remoto?\",\"eleccion\":\"El alcance es la Mac que ejecuta el servicio (registro, services.json, UserDefaults, LaunchAgent); la web queda fuera y se pregunta al PO al aprobar el plan\",\"alternativas\":[\"Cambiar la web a memoria de la pestaña en este ticket\",\"Dejar la web y no preguntar\"],\"criterio\":\"Lo conservador y reversible: el pedido nombra logs, services.json y UserDefaults; tocar packages/server/web es otro módulo y otro comportamiento\",\"fuente\":\"packages/server/web/index.html:5077\",\"reversion\":\"Abrir un ticket para la web si el PO lo pide; nada de este ticket lo impide\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T21:37:51.569Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T21:41:32.899Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Juan David Andrade (recibo GR-20261129-SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129-analysis-1, canal cli, decidida 2026-11-29T21:41:32.889Z): «Apruebo el análisis (Recomendado)» — respuesta del PO por AskUserQuestion, transmitida por el orquestador; diagnostico_explica_el_sintoma=0.895 en banda de revisión (0.1–0.9)"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T21:43:03.717Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T21:47:50.775Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:e1609b56d21ea226a5585279477c8e455279931f7915ab8dd62d1a4557db31eb\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T21:48:06.542Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:e1609b56d21ea226a5585279477c8e455279931f7915ab8dd62d1a4557db31eb."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T21:48:06.542Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T21:48:22.320Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T21:52:59.285Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T21:53:58.015Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":83,\"borradas\":19,\"total\":102,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/main.ts\",\"packages/cli/src/serve-salida.ts\",\"tests/serve-salida-token.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T22:02:15.751Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T22:10:25.580Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T22:10:29.064Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T22:10:29.404Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T22:11:00.713Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T22:11:01.554Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T22:11:02.249Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T22:11:02.914Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T22:11:03.596Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:01.487Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:02.030Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:02.477Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:10.469Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:24.227Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":0,\"borradas\":0,\"total\":0,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:37.796Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T23:46:51.188Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T23:48:46.318Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T23:52:20.136Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T23:56:37.023Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-007."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-30T01:49:30.827Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-008."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:33.134Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:33.536Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:35.240Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:48.164Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:49.937Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:51.548Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:52.318Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:54.643Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Sí, cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:55.414Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-30T01:52:16.446Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-29",
    "at": "2026-11-30T01:52:16.777Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-29",
    "at": "2026-11-30T01:52:17.281Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-29",
    "at": "2026-11-30T01:52:17.528Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-29",
    "at": "2026-11-30T02:01:12.682Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
