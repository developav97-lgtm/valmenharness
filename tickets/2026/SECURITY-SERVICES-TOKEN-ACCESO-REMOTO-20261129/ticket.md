---
schema_version: 2
id: SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129
title: Token de escritura remota mostrado una vez y sin guardarse en disco
type: SECURITY
module: SERVICES
workflow_status: analyzed
qa_status: pending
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
- ¿«Sin guardar el token en disco» alcanza también al navegador del equipo remoto? La web lo recuerda en `localStorage` (`packages/server/web/index.html:5077`). Decisión del agente, conservadora y reversible: el alcance es la Mac que ejecuta el servicio; cambiar la web sería otro ticket. Pregunta al PO al aprobar el plan: «¿Abro un ticket para que la web lo guarde solo en memoria de la pestaña?».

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

- Gate de plan y aprobación:
- Pasos ordenados:
  <!-- Cada paso nombra archivo, símbolo o comando, y los criterios que cubre, por ejemplo
       «(C1, C2)». Un paso que no dice dónde ni con qué se toca no se puede ejecutar ni
       revisar, y la compuerta lo lee así. -->
  1.
  2.
- Impactos declarados:
  <!-- Una línea por cada impacto que el ticket declara, con las palabras de su proposición:
       sincronización (datos ya sincronizados y clientes que todavía no se actualizaron),
       migración (orden de aplicación y reversión) o contenedores (imagen y publicación). -->
- Tamaño previsto:
  <!-- «N líneas» de producción y pruebas, más el número de criterios, por ejemplo
       «unas 360 líneas (90 de producción, 270 de pruebas), 19 criterios». Se estima contra
       `delivery-budget` de `.valmen/config.yaml`. -->
- Si excede el tope:
  <!-- Con más líneas que `delivery-budget`: «se parte en <tickets dependientes>» o
       «sigue: <motivo>». Sin exceder, «no excede el tope». Lo decide quien planifica, sin
       esperar a una persona. Se parte solo en tickets que lleven cada uno su código y sus
       pruebas; si no hay un corte así, sigue. -->
- Rollback (obligatorio):

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] R-REM-003: El panel DEBE mostrar cómo escribir desde lejos sin guardar el token en disco

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Pendiente de ejecución.

## QA

```json
[]
```

## Evidencia

```json
[]
```

## Retests

```json
[]
```

## Cierre

```json
[]
```

## Consumo de IA

```json
[]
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
  }
]
```
