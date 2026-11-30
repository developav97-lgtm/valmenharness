---
schema_version: 2
id: FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129
title: Opción Acceso remoto en ValmenServices sobre la IP de Tailscale
type: FEATURE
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

# FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129

## Solicitud original

Parte del sprint: El servidor entrega el resumen de la corrida, de solo lectura y sin token. ValmenServices puede arrancar cada servicio en la IP de Tailscale, y si Tailscale no está conectado el servicio sigue en 127.0.0.1.
- R-REM-001: Cada servicio de Mission Control DEBE ofrecer la opción «Acceso remoto», que lo arranca con `--host <IP de Tailscale>`
- R-REM-002: Sin Tailscale conectado la opción NO DEBE abrir el servidor a otra interfaz
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Cada servicio de Mission Control DEBE ofrecer la opción «Acceso remoto», que lo arranca con `--host <IP de Tailscale>` Sin Tailscale conectado la opción NO DEBE abrir el servidor a otra interfaz
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la app de menú ValmenServices (`/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app/Sources/`, SwiftUI, fuera de este repositorio y sin git). Cada servicio que arranca `valmen serve` ofrece la opción «Acceso remoto», que lo reinicia con `--host <IP de Tailscale>`. Fuera de alcance: el token de escritura (R-REM-003, ticket SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129), el servidor y su vista para el celular.
- Usuario o rol afectado: el PO, que quiere abrir Mission Control desde el celular por la red Tailscale.
- Comportamiento actual: todo servicio arranca con el comando guardado en `services.json`; los de Mission Control escuchan solo en 127.0.0.1 (`Models.swift:47-48`) y el panel lo declara fijo con «127.0.0.1 · SOLO LOCAL» (`WebPanel.swift:68`). No existe ninguna opción de acceso remoto ni la app consulta a Tailscale.
- Comportamiento esperado: con Tailscale conectado, el menú del servicio permite activar «Acceso remoto»: el servicio se reinicia con `valmen serve --host <IP>` y el panel muestra `http://<IP>:<puerto>/`. Sin Tailscale conectado la opción queda deshabilitada con «Tailscale no está conectado» y el servicio sigue en 127.0.0.1; nunca se usa 0.0.0.0. La elección se recuerda por servicio y desactivarla devuelve el servicio a 127.0.0.1.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto: falta la capacidad, y el código existente no sirve tal cual por cinco motivos comprobados.
  1. El comando se guarda como texto fijo y se ejecuta tal cual con `exec <command>` bajo `/bin/zsh -lc` (`ServiceManager.swift:283-285`, `:73-75`); no hay dónde insertar un `--host` por servicio sin reescribir el comando en el arranque. Los dos servicios de Mission Control (`Models.swift:47`, `:48`) terminan en `serve --port <n>`; el servidor toma `--host` de `options.flags["host"]` y por defecto usa 127.0.0.1 (`packages/cli/src/main.ts:1838-1839`).
  2. La URL está atada a loopback: `Service.url` devuelve `healthURL` o `http://127.0.0.1:<port>` (`Models.swift:22-26`) y `healthURL` trae `127.0.0.1` escrito (`Models.swift:47-48`). Con el servidor en la IP de Tailscale, `checkHealth` (`ServiceManager.swift:172-183`) pegaría a 127.0.0.1, no conectaría y dejaría el servicio en `unhealthy`; el navegador embebido (`WebPanel.swift:177`) y «Abrir en el navegador» (`ServiceManager.swift:127-130`) abrirían una dirección donde no escucha nadie.
  3. La persistencia es `Codable` sincrónica: `services.json` se decodifica con `JSONDecoder` (`ServiceManager.swift:27`) y, si falla, la app cae a `ServiceDefaults.all` (`:29`) y pierde los servicios personalizados. Un campo nuevo no opcional rompería la lectura de todos los `services.json` existentes (la sintetizada exige la clave aunque tenga valor por defecto).
  4. El panel dice «SOLO LOCAL» con un texto literal (`WebPanel.swift:68`) y no sabe en qué dirección escucha cada servicio; `reconcileProcesses` (`ServiceManager.swift:158-170`) adopta un proceso ya vivo sin saber con qué `--host` nació.
  5. La app no consulta a Tailscale. Comprobado en esta máquina: `/usr/local/bin/tailscale` existe (también `/Applications/Tailscale.app`) y `tailscale ip -4` devuelve `100.87.144.45`, dentro de 100.64.0.0/10 (primer octeto 100, segundo 64–127). Un `Process` de la app no hereda el PATH de login (el shell sí lo hace por `-lc`, la app no), así que la ruta del ejecutable debe ser absoluta.
- Hipótesis pendientes:
  - H1 (por comprobar al implementar): el comportamiento de `tailscale ip -4` con Tailscale apagado (código de salida y texto). Se trata igual en los tres casos —ejecutable ausente, código distinto de 0, salida que no es una IP de 100.64.0.0/10— como «no conectado», así que la regla no depende de la respuesta.
  - H2 (por comprobar): `valmen serve --host 100.x.y.z` en `~/.local/bin/valmen` imprime el token generado por stdout, y la app redirige stdout al registro en disco (`ServiceManager.swift:77-78`, `:223-231`). Con acceso remoto el token generado terminaría en `~/Library/Application Support/ValmenServices/logs/`, contra la regla de que no se guarda. Es el alcance del ticket SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129 (depende de este); aquí solo se deja constancia y no se invade.
  - H3: la política de si «Acceso remoto» aplica a servicios que no son `valmen serve` (Angular, Hermes con su propio `--host 127.0.0.1`, la migración). Decisión del análisis: solo aplica a los que ejecutan `valmen … serve`; el resto no muestra la opción. La spec dice «cada servicio de Mission Control» y el servidor es el único que entiende `--host` de esta forma.
- Consumidores afectados: `ServiceManager.start/restart/checkHealth/openURL/reconcileProcesses` (`ServiceManager.swift`), `Service`/`ServiceRuntime`/`ServiceDefaults` (`Models.swift`), el menú del popover (`MenuViews.swift:56-61`, fila `ServiceRow` `:128-172`) y el panel (`WebPanel.swift:68`, `:129`, `:177`). No hay otros consumidores: el servidor (`packages/server`, `packages/cli/src/main.ts:1805-1900`) no cambia.
- Archivos y flujo investigados: `Models.swift` completo, `ServiceManager.swift` completo, `WebPanel.swift` completo, `MenuViews.swift:25-172`, `ValmenServicesApp.swift`, `ValmenServices.xcodeproj/project.pbxproj` (lista cerrada de seis archivos de código; un archivo `.swift` nuevo exigiría editar el `pbxproj`, por eso el plan no crea archivos). Flujo: el menú llama `manager.start(service)` (`MenuViews.swift:162`), que arma `shellLine` y lanza zsh; el estado se mide con `lsof` por puerto (`ServiceManager.swift:233-240`) y con una petición a `service.url` cada 2 s (`:145`). Servidor: `serve` en `main.ts:1805-1900`, `esAnfitrionLocal` en `packages/server/src/server.ts:238`. Memoria: `buscar_memoria` no devuelve nada de ValmenServices; los tickets parecidos son SECURITY-MC-ESCRITURAS-AUTENTICADAS-20261005 (origen del token fuera de loopback) y no cambian.
- Riesgos y compatibilidad:
  - Abrir la interfaz equivocada es el riesgo mayor: la IP se valida en código (cuatro octetos, 100 y 64–127) y se usa solo si pasa; nunca `0.0.0.0` ni una IP que no venga de `tailscale ip -4`. Sin IP válida el arranque cae a 127.0.0.1 y avisa; no hay un camino que enlace otra interfaz.
  - Compatibilidad de `services.json`: el campo nuevo es opcional (`Bool?`) para que los archivos existentes se sigan leyendo; con el campo ausente, el comportamiento es el de hoy.
  - La IP puede cambiar o Tailscale caerse con el servicio ya activo: si la IP guardada deja de existir, `listen` falla (EADDRNOTAVAIL) y el servicio queda `failed`, es decir, cierra en falso y no abre nada; el reinicio revalida.
  - Sin acceso remoto el panel y los servicios existentes deben comportarse igual que hoy (regresión por cada comando tocado: iniciar, detener, reiniciar, abrir en navegador, salud).
  - Cualquier equipo de la tailnet puede LEER el registro en el modo remoto (lo declara el propio `valmen serve`); las escrituras exigen el token. No se mitiga aquí.
  - Verificación: `xcodebuild build` es la única verificación automática posible; el proyecto no tiene objetivo de pruebas y el prefijo `xcodebuild` no está en `test-commands`, así que los criterios se verifican como `verify: manual`.
- Impactos de sync, migración, Docker o despliegue: ninguno de sync, migración ni Docker; despliegue: la app se recompila y se reinstala en la máquina del PO (no hay despliegue a producción) y el campo opcional de `services.json` es retrocompatible.

## Plan

- Gate de plan y aprobación: política por defecto del PO (APPROVE → `valmen approve-by-authorization`; REVIEW → `valmen review-agent --record`); sin SECURITY ni despliegue a producción. El token (R-REM-003) queda fuera: es del ticket SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129.
- Pasos ordenados (la app vive en `/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app`, sin git; rutas relativas a esa carpeta; no se crean archivos `.swift` para no tocar `ValmenServices.xcodeproj/project.pbxproj`):
  1. Respaldo previo: `cp -R Sources <scratchpad>/Sources.antes-remoto` y copia de `~/Library/Application Support/ValmenServices/services.json`; sirve de rollback y de caso de compatibilidad (C9).
  2. Prueba primero, en rojo: un script `chk.swift` fuera de la app (en el scratchpad) que compila con `swiftc Sources/Models.swift chk.swift` y llama a `Tailscale.esIPv4(_:)` con 100.87.144.45, 100.64.0.0, 100.127.255.255 (válidas) y con 100.63.255.255, 100.128.0.1, 0.0.0.0, 127.0.0.1, 192.168.1.5, «», «Tailscale is stopped», 100.87.144 y 100.87.144.45.7 (rechazadas). Antes del paso 3 no compila: queda observado en rojo. Cubre C6, C7 y C8 en su parte de decisión; se corre otra vez en verde tras el paso 3.
  3. `Models.swift`: agregar a `Service` el campo `var remoteAccess: Bool? = nil` (opcional, para leer los `services.json` existentes: C9), `var supportsRemoteAccess: Bool` (el comando ejecuta `valmen … serve` y no trae `--host`; solo los dos servicios de Mission Control, `:47-48`) y `func url(host: String) -> URL?` que cambia solo el host de `healthURL` o de `http://127.0.0.1:<port>` (`:22-26`). Agregar `enum Tailscale` con `esIPv4(_:) -> Bool` (cuatro octetos decimales, primero 100, segundo 64–127) y `ipActual(timeout: 2) -> String?`, que ejecuta `tailscale ip -4` con ruta absoluta (`/usr/local/bin/tailscale`, si no existe `/Applications/Tailscale.app/Contents/MacOS/Tailscale`), descarta stderr, y devuelve la primera línea solo si `esIPv4`; cualquier otro resultado (ejecutable ausente, código ≠ 0, tiempo agotado, salida inválida) es `nil`. Agregar `var host: String?` a `ServiceRuntime` (dirección en la que escucha). (C1, C6, C8, C9)
  4. `ServiceManager.swift`: `@Published private(set) var tailscaleIP: String?`, refrescada en el temporizador cada 10 s fuera del hilo principal y al abrir el menú (`MenuViews.swift`); `func setRemoteAccess(_ service: Service, _ on: Bool)` guarda el campo con `save` (`:45-50`) y, si el servicio está corriendo, llama `restart` (`:110-125`) para que el cambio rija; con `on == true` y sin IP válida no hace nada y deja el mensaje. En `start` (`:59-90`): si `remoteAccess == true`, `supportsRemoteAccess` y `Tailscale.ipActual()` válida, se arma la línea con `--host <ip>` insertado tras la primera palabra `serve` (en `shellLine`, `:283-285`; el `command` guardado no se reescribe) y `runtime.host = ip`; en cualquier otro caso se arranca con el comando tal cual en 127.0.0.1 y `runtime.host = nil`. Jamás se escribe `0.0.0.0` ni se acepta un host que no pasó `esIPv4`. `checkHealth` (`:172-183`), `openURL` (`:127-130`) y `reconcileProcesses` (`:158-170`) usan `url(host:)` con `runtime.host`; al adoptar un proceso vivo, el host se lee de `--host <ip>` en `processCommand(pid)` (`:247-251`) y solo si `esIPv4`. (C2, C4, C5, C7, C10)
  5. `MenuViews.swift` (`:56-61` y fila `:128-172`): en el menú contextual de cada servicio con `supportsRemoteAccess`, un `Toggle("Acceso remoto")` ligado a `setRemoteAccess`, deshabilitado con el texto «Tailscale no está conectado» cuando `tailscaleIP == nil`, y una etiqueta «REMOTO · <ip>» en la fila cuando el servicio escucha en la IP. `WebPanel.swift`: el pie `:68` pasa de literal a «<host> · SOLO LOCAL» o «<ip> · REMOTO (Tailscale)» según `runtime.host` del servicio seleccionado, la cabecera `:129` y `EmbeddedBrowser` (`:177`) muestran `url(host:)` y el mismo interruptor aparece junto a «Abrir en el navegador» (`:169`). (C1, C3, C6)
  6. Verificación: `xcodebuild -project ValmenServices.xcodeproj -scheme ValmenServices -configuration Debug -derivedDataPath <scratchpad>/dd build` termina en `BUILD SUCCEEDED` (C10); volver a correr `chk.swift` en verde (C8); con Tailscale conectado y con Tailscale apagado (`tailscale down` lo hace el PO, no el agente) se recorren C1–C7 y C9 siguiendo la sección `## Pruebas`. Sin push; el ticket pasa a `awaiting_user_tests`.
- Impactos declarados: sincronización: no aplica (la app no sincroniza datos); migración: no aplica en el sentido de la plataforma; la compatibilidad de `services.json` se cubre con el campo opcional (un `services.json` previo se lee sin cambios y uno nuevo lo leen también las versiones viejas porque `JSONDecoder` ignora claves desconocidas); contenedores: no aplica; despliegue: se recompila e instala la app en la máquina del PO, sin despliegue a producción.
- Tamaño previsto: unas 230 líneas (170 de producción en Swift, 60 del script `chk.swift`, fuera del repositorio), 10 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): restaurar `Sources` desde la copia del paso 1 y recompilar; el `services.json` guardado no se pierde porque la clave `remoteAccess` es ignorada por la versión anterior, y se quita a mano si se quiere limpiar. Con la opción desactivada el servicio vuelve a 127.0.0.1 sin reescribir ningún comando.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: el menú de cada servicio que ejecuta `valmen serve` muestra el interruptor «Acceso remoto» (R-REM-001)
      <!-- verify: manual -->
- [x] C2: con Tailscale conectado, activar «Acceso remoto» reinicia el servicio con `--host <IP de Tailscale>`, visible en su línea de comando de `ps` (R-REM-001)
      <!-- verify: manual -->
- [x] C3: con el acceso remoto activo el panel muestra `http://<IP>:<puerto>/` en lugar de «SOLO LOCAL» (R-REM-001)
      <!-- verify: manual -->
- [ ] C4: desactivar «Acceso remoto» reinicia el servicio en 127.0.0.1, como lo muestra `lsof -iTCP:<puerto> -sTCP:LISTEN` (R-REM-001) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [ ] C5: la elección de acceso remoto se conserva por servicio tras reiniciar la app (R-REM-001) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [ ] C6: con Tailscale apagado, «Acceso remoto» aparece deshabilitado con el motivo «Tailscale no está conectado» (R-REM-002) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [ ] C7: con Tailscale apagado y la elección guardada como activa, el servicio arranca en 127.0.0.1 sin escuchar en ninguna otra interfaz según `lsof` (R-REM-002) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
      <!-- verify: manual -->
- [x] C8: el script `chk.swift` rechaza como anfitrión toda dirección fuera de 100.64.0.0/10 (R-REM-002)
      <!-- verify: manual -->
- [x] C9: un `services.json` anterior, sin el campo `remoteAccess`, se lee sin perder ningún servicio
      <!-- verify: manual -->
- [x] C10: `xcodebuild build` del proyecto termina en BUILD SUCCEEDED
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Hecho en `/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app/Sources` (sin git; respaldo previo en el scratchpad de la sesión, `Sources.antes-remoto` y `services.json.antes-remoto`). No se creó ningún archivo `.swift` ni se tocó el `pbxproj`.

- `Models.swift`: `Service.remoteAccess: Bool?` (opcional, lee los `services.json` anteriores), `supportsRemoteAccess` (ejecutable `valmen`, trae `serve` y no trae `--host`: solo los dos servicios de Mission Control), `url(host:)` (cambia solo el host y solo si pasa `esIPv4`), `ServiceRuntime.host`, y `enum Tailscale` con `esIPv4` (cuatro octetos decimales, 100 y 64–127), `insertHost` (inserta `--host <ip>` tras `serve`) e `ipActual` (`tailscale ip -4` con ruta absoluta y tiempo máximo de 2 s; cualquier fallo es nil).
- `ServiceManager.swift`: `tailscaleIP` refrescada fuera del hilo principal cada 10 s y al abrir el menú; `setRemoteAccess` (guarda y reinicia si el servicio corre; con Tailscale caído no activa nada); `start` arma `--host <ip>` solo si la elección está activa, el servicio lo soporta y la IP se revalida en ese momento, si no arranca con el comando tal cual en 127.0.0.1 y deja el aviso; `checkHealth`, `openURL` y la adopción de procesos vivos (`adoptHost`, lee `--host` de `ps` y solo lo acepta si es `esIPv4`) usan `url(host:)`. El `command` guardado no se reescribe y no existe ningún camino con `0.0.0.0`. El manejo del token no se tocó.
- `MenuViews.swift`: interruptor «Acceso remoto» en el menú contextual (deshabilitado con «Tailscale no está conectado») y etiqueta «REMOTO <ip>» en la fila. `WebPanel.swift`: pie «<ip> · REMOTO (Tailscale)» o «127.0.0.1 · SOLO LOCAL», URL de cabecera y navegador embebido con `url(host:)`, e interruptor junto a «Abrir en el navegador».
- Hallazgo: esta máquina no tiene Xcode (solo Command Line Tools), así que `xcodebuild build` no corre (`xcode-select: error: tool 'xcodebuild' requires Xcode`). Sustituto honesto: `swiftc -typecheck` sobre los seis archivos da los mismos 68 errores antes y después del cambio, todos en `SettingsView` (`MenuViews.swift:209-259`) por el plugin de macros `SwiftUIMacros` ausente en las Command Line Tools; ninguno en código nuevo. C10 queda sin verificar.

## Pruebas

Ambiente: macOS con Tailscale instalado (`/usr/local/bin/tailscale`), Xcode completo para compilar, y `~/.local/bin/valmen` con los dos servicios de Mission Control (puertos 4174 y 4175). `tailscale down`/`up` lo hace el PO.

Automáticas (ya corridas por el agente, directorio `<scratchpad>/chk`):
- `swiftc -parse-as-library /Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app/Sources/Models.swift chk.swift -o chk && ./chk` — esperado `OK: todo verde`. Observado en rojo antes de implementar (`cannot find 'Tailscale' in scope`) y en verde después. Cubre `esIPv4` (3 válidas, 12 rechazadas), `url(host:)`, `supportsRemoteAccess`, `insertHost` y la lectura de un `services.json` sin `remoteAccess` (C8, C9 en su parte de decisión).
- Lectura del `services.json` real de respaldo con `Service` nuevo: 5 de 5 servicios, ninguno con `remoteAccess`, solo «Harness Saiopen» y «Mission Control Harness» soportan acceso remoto (C9).
- `./ip` (llama `Tailscale.ipActual()`) devolvió `100.87.144.45` con Tailscale conectado.

Del responsable, tras compilar y abrir la app en Xcode (`ValmenServices.xcodeproj`, esquema `ValmenServices`):
1. Compilar: `xcodebuild -project ValmenServices.xcodeproj -scheme ValmenServices -configuration Debug build` en `/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app` — esperado `BUILD SUCCEEDED` (C10).
2. Con Tailscale conectado, clic derecho en «Mission Control Harness» muestra el interruptor «Acceso remoto»; en «Angular SaiOpen» y «Hermes» no aparece (C1).
3. Activarlo con el servicio iniciado: se reinicia; `ps -ax | grep "serve --host"` muestra `--host 100.87.144.45` (C2); el panel muestra `http://100.87.144.45:4175/` y «100.87.144.45 · REMOTO (Tailscale)» (C3); `lsof -nP -iTCP:4175 -sTCP:LISTEN` muestra la IP de Tailscale y no `*` (C2).
4. Desactivarlo: `lsof -nP -iTCP:4175 -sTCP:LISTEN` muestra `127.0.0.1` (C4).
5. Activarlo, salir de la app y volver a abrirla: el interruptor sigue activo y el servicio adopta el proceso con la IP (C5).
6. `tailscale down`: el interruptor aparece deshabilitado con «Tailscale no está conectado» (C6, esperar hasta 10 s o reabrir el menú).
7. Con la elección guardada como activa y Tailscale apagado, iniciar el servicio: arranca en `127.0.0.1` y `lsof` no muestra otra interfaz (C7).
8. Copiar el `services.json` de respaldo anterior a `~/Library/Application Support/ValmenServices/` y abrir la app: están todos los servicios (C9).
Rollback: restaurar `Sources` desde la copia previa y recompilar.

- Resultado del PO: pasaron — «Sí, cierra (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:57d98f0af4294c64ddaa73cf91f3aeead65c97c9ca92b4a54ea1804b8259d624",
    "environment": "Mac del PO con Xcode 27.2, ValmenServices Release instalado (Sources sin git, sha256 del contenido 57d98f0af4294c64ddaa73cf91f3aeead65c97c9ca92b4a54ea1804b8259d624), Tailscale 100.87.144.45",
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
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Sí, cierra (Recomendado)",
    "not_covered": [
      "C4: volver a 127.0.0.1 al desactivar el acceso remoto, comprobado con lsof",
      "C5: que la elección se conserve tras reiniciar la app",
      "C6: interruptor deshabilitado con Tailscale apagado",
      "C7: arranque en 127.0.0.1 con Tailscale apagado y la elección activa"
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
    "description": "Suite del sprint S1 de vista-corrida en verde: `npx vitest run`",
    "reference": "commit:2f037c7e9395af14850ea94a643ac7182702ff0b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e-sprint",
    "description": "E2E S1: valmen serve --host 100.87.144.45 --port 47123 (IP de tailscale ip -4); curl sin token a /api/corrida/resumen → 200 con JSON por feature; POST sin token → 401; lsof: escucha solo en 100.87.144.45, no en 0.0.0.0. La app ValmenServices no se compiló: sin Xcode en la máquina.",
    "reference": "commit:2f037c7e9395af14850ea94a643ac7182702ff0b",
    "point_id": null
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
    "description": "Xcode 27.2 (27B52): xcodebuild -project ValmenServices.xcodeproj -scheme ValmenServices -configuration Release build → ** BUILD SUCCEEDED ** (código de salida 0), con el código de los dos tickets (acceso remoto y token). La app compilada reemplazó ~/Applications/ValmenServices.app (respaldo previo en el scratchpad de la sesión) y abrió (pid 10348). Logs de logs/ de Mission Control y Harness Saiopen sin la palabra token antes de activar el acceso remoto.",
    "reference": "commit:9f5020facaa9403b8c9e833932be557da9ea559e",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "x-qa-cli",
    "description": "Con «Acceso remoto» activado por el PO en Mission Control Harness: ps muestra «valmen --root … serve --host 100.87.144.45 --port 4175» (pid 10485), y lsof muestra que escucha solo en 100.87.144.45:4175, no en * ni en 0.0.0.0. tailscale ip -4 da 100.87.144.45 (C2).",
    "reference": "commit:1919b6ccfbbbf44240dd5c838ec0c53f7084a645",
    "point_id": null
  },
  {
    "id": "EVIDENCE-006",
    "date": "2026-11-29",
    "kind": "x-po-observa",
    "description": "El PO, por AskUserQuestion (2026-11-29), vio «Interruptor en el menú» (C1) y «URL con la IP» (C3), y abrió la vista desde el celular por Tailscale: «me dejo acceder a ver los features y las corridas».",
    "reference": "commit:1919b6ccfbbbf44240dd5c838ec0c53f7084a645",
    "point_id": null
  }
]
```

## Retests

```json
[]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-29",
    "technical_summary": "ValmenServices (fuera del repositorio): remoteAccess opcional, Tailscale.esIPv4 (100.64.0.0/10) y --host al arrancar; sin IP válida, 127.0.0.1; nunca 0.0.0.0. BUILD SUCCEEDED con Xcode 27.2; ps y lsof muestran solo 100.87.144.45. No cubiertos: C4, C5, C6 y C7 (aceptado por el PO: «Sí, cierra (Recomendado)»)",
    "functional_summary": "El PO activa por servicio el acceso remoto por Tailscale y abre Mission Control desde el celular",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "requiere recompilar ValmenServices (hecho)"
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
    "at": "2026-11-29T15:52:20.281Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T21:25:51.882Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T21:27:13.947Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T21:29:49.031Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:c0a8bcf356dde30952da3e28a53cd9a0513ee278630520780c31be7e06fcd8ef\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129-plan-2\",\"receiptStateHash\":\"sha256:86e3b986180e5c936520f74918a2b1d128b207b4d8eeee97d79cb9dfa35f6d60\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T21:30:33.732Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:c0a8bcf356dde30952da3e28a53cd9a0513ee278630520780c31be7e06fcd8ef."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T21:30:33.732Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T21:30:34.477Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T21:34:16.664Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T21:34:31.567Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":0,\"borradas\":0,\"total\":0,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T21:53:30.290Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T21:53:50.343Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:36.022Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T23:46:50.405Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T23:48:45.075Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T23:50:43.079Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:32.421Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:32.738Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:41.073Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:48.994Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:50.754Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:53.100Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Sí, cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-30T01:51:53.882Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-30T01:52:20.596Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-30T01:52:20.861Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-30T02:01:09.968Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
