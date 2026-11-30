# Verificación — Vista de la corrida: resumen por feature, vista para el celular y acceso remoto por Tailscale

Feature: `vista-corrida` · generado el 2026-11-29 desde el registro de tickets.

Tickets del grafo: 6 · cerrados: 6 · pendientes: 0.

## Tickets

### FEATURE-SERVER-RESUMEN-CORRIDA-20261129 — Resumen de la corrida por feature en GET /api/corrida/resumen

- Estado: closed · QA: approved
- Cierre técnico: Nuevo módulo packages/server/src/resumen-corrida.ts y ruta GET /api/corrida/resumen, de solo lectura y sin token; delegacionAbierta exportada; leerAgentesConHerramientas sin cambiar la fila pública de /api/corrida/agentes
- Cierre funcional: Mission Control entrega en una sola respuesta el estado de cada feature en curso: tramo, sesiones vivas, contadores de tickets, lo que espera al PO y el consumo
- Evidencia:
  - x-suite: Suite del sprint S1 de vista-corrida en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1: valmen serve --host 100.87.144.45 --port 47123 (IP de tailscale ip -4); curl sin token a /api/corrida/resumen → 200 con JSON por feature; POST sin token → 401; lsof: escucha solo en 100.87.144.45, no en 0.0.0.0. La app ValmenServices no se compiló: sin Xcode en la máquina.
  - x-e2e: E2E de la feature sobre main: (1) valmen serve --host 100.87.144.45 (tailscale ip -4): escucha solo en esa IP (lsof), GET /api/corrida/resumen sin token devuelve 200 con JSON por feature y POST sin token devuelve 401; (2) con VALMEN_TOKEN el CLI integrado no imprime el token (0 apariciones en la salida); (3) en el navegador a 375x812, en claro y oscuro, #/resumen, #/inicio, #/tickets y #/agentes sin desplazamiento horizontal, barra inferior fija, padding 78 px contra una barra de 62, contenido en y=163 y contraste de 6.4:1 o más; (4) la app ValmenServices no se compiló porque falta Xcode: queda para el PO.
  - x-qa-cli: QA por CLI del orquestador, autorizada por el PO («prueba y cierra los que puedas»): los 2 comandos test: dieron rc=0; C11: valmen serve --host 100.87.144.45 --port 47140 y curl sin token a /api/corrida/resumen devolvió 200 con JSON (3 features, claves feature,jornada,delegacion,tramo,tickets,sesiones,esperaAlPo,consumo,aviso)
  - automated-test: 2 comandos test: con rc=0; C11 curl sin token a /api/corrida/resumen devolvió 200 con JSON; suite completa en verde en S1 y S2

### FEATURE-SERVICES-ACCESO-REMOTO-TAILSCALE-20261129 — Opción Acceso remoto en ValmenServices sobre la IP de Tailscale

- Estado: closed · QA: approved
- Cierre técnico: ValmenServices (fuera del repositorio): remoteAccess opcional, Tailscale.esIPv4 (100.64.0.0/10) y --host al arrancar; sin IP válida, 127.0.0.1; nunca 0.0.0.0. BUILD SUCCEEDED con Xcode 27.2; ps y lsof muestran solo 100.87.144.45. No cubiertos: C4, C5, C6 y C7 (aceptado por el PO: «Sí, cierra (Recomendado)»)
- Cierre funcional: El PO activa por servicio el acceso remoto por Tailscale y abre Mission Control desde el celular
- Evidencia:
  - x-suite: Suite del sprint S1 de vista-corrida en verde: `npx vitest run`
  - x-e2e-sprint: E2E S1: valmen serve --host 100.87.144.45 --port 47123 (IP de tailscale ip -4); curl sin token a /api/corrida/resumen → 200 con JSON por feature; POST sin token → 401; lsof: escucha solo en 100.87.144.45, no en 0.0.0.0. La app ValmenServices no se compiló: sin Xcode en la máquina.
  - x-e2e: E2E de la feature sobre main: (1) valmen serve --host 100.87.144.45 (tailscale ip -4): escucha solo en esa IP (lsof), GET /api/corrida/resumen sin token devuelve 200 con JSON por feature y POST sin token devuelve 401; (2) con VALMEN_TOKEN el CLI integrado no imprime el token (0 apariciones en la salida); (3) en el navegador a 375x812, en claro y oscuro, #/resumen, #/inicio, #/tickets y #/agentes sin desplazamiento horizontal, barra inferior fija, padding 78 px contra una barra de 62, contenido en y=163 y contraste de 6.4:1 o más; (4) la app ValmenServices no se compiló porque falta Xcode: queda para el PO.
  - x-build: Xcode 27.2 (27B52): xcodebuild -project ValmenServices.xcodeproj -scheme ValmenServices -configuration Release build → ** BUILD SUCCEEDED ** (código de salida 0), con el código de los dos tickets (acceso remoto y token). La app compilada reemplazó ~/Applications/ValmenServices.app (respaldo previo en el scratchpad de la sesión) y abrió (pid 10348). Logs de logs/ de Mission Control y Harness Saiopen sin la palabra token antes de activar el acceso remoto.
  - x-qa-cli: Con «Acceso remoto» activado por el PO en Mission Control Harness: ps muestra «valmen --root … serve --host 100.87.144.45 --port 4175» (pid 10485), y lsof muestra que escucha solo en 100.87.144.45:4175, no en * ni en 0.0.0.0. tailscale ip -4 da 100.87.144.45 (C2).
  - x-po-observa: El PO, por AskUserQuestion (2026-11-29), vio «Interruptor en el menú» (C1) y «URL con la IP» (C3), y abrió la vista desde el celular por Tailscale: «me dejo acceder a ver los features y las corridas».

### FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129 — Vista Corrida con tarjetas por feature y barra inferior en el celular

- Estado: closed · QA: approved
- Cierre técnico: Vista #/resumen en packages/server/web/index.html con tarjetas .res-* usando solo variables del tema; en el celular, barra de navegación inferior fija con área segura, franja superior compacta y padding de main calculado
- Cierre funcional: El PO ve desde el celular, en una pantalla, cada feature en curso con su tramo, sus contadores y lo que espera su decisión; la navegación queda abajo
- Evidencia:
  - ux-review: Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.
  - x-suite: Suite del sprint S2 de vista-corrida en verde: `npx vitest run`
  - ux-review: Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.
  - x-e2e: E2E de la feature sobre main: (1) valmen serve --host 100.87.144.45 (tailscale ip -4): escucha solo en esa IP (lsof), GET /api/corrida/resumen sin token devuelve 200 con JSON por feature y POST sin token devuelve 401; (2) con VALMEN_TOKEN el CLI integrado no imprime el token (0 apariciones en la salida); (3) en el navegador a 375x812, en claro y oscuro, #/resumen, #/inicio, #/tickets y #/agentes sin desplazamiento horizontal, barra inferior fija, padding 78 px contra una barra de 62, contenido en y=163 y contraste de 6.4:1 o más; (4) la app ValmenServices no se compiló porque falta Xcode: queda para el PO.
  - x-qa-cli: QA por CLI del orquestador, autorizada por el PO («prueba y cierra los que puedas»): los 3 comandos test: dieron rc=0. C15 y C16 los verificó en el navegador un subagente Sonnet a 375x812, en claro y oscuro, después de los puntos: scrollWidth 375 en las 4 rutas, nav fijo de 750 a 812, padding-bottom 78 contra una barra de 62, contenido en y=163 y contraste de 6.43:1 o más
  - automated-test: 3 comandos test: con rc=0; C15 y C16 verificados en el navegador; 3 puntos con retest aprobado; suite completa en verde en S2

### SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129 — Token de escritura remota mostrado una vez y sin guardarse en disco

- Estado: closed · QA: approved
- Cierre técnico: El CLI no imprime el token de VALMEN_TOKEN (serve-salida.ts); ValmenServices lo genera con SecRandomCopyBytes, lo pasa por el entorno y lo muestra una vez; el WKWebView del panel usa un almacén no persistente. Verificado: token distinto por reinicio y 0 veces en disco; escritura sin token 401. No cubiertos: C12, C13, C15, C16 y C18 (aceptado por el PO: «Sí, cierra (Recomendado)»)
- Cierre funcional: El PO escribe desde el celular por Tailscale con un token que ve una vez en el panel y que no queda guardado en la Mac
- Evidencia:
  - x-suite: Suite del sprint S2 de vista-corrida en verde: `npx vitest run`
  - x-revision-final: Revisión final (Opus) sobre main e1e77065: hallazgo importante, el token pegado en el panel persiste en ~/Library/WebKit (WebPanel.swift:261, POINT-001); 38/38 y 217/217 en verde
  - x-e2e: E2E de la feature sobre main: (1) valmen serve --host 100.87.144.45 (tailscale ip -4): escucha solo en esa IP (lsof), GET /api/corrida/resumen sin token devuelve 200 con JSON por feature y POST sin token devuelve 401; (2) con VALMEN_TOKEN el CLI integrado no imprime el token (0 apariciones en la salida); (3) en el navegador a 375x812, en claro y oscuro, #/resumen, #/inicio, #/tickets y #/agentes sin desplazamiento horizontal, barra inferior fija, padding 78 px contra una barra de 62, contenido en y=163 y contraste de 6.4:1 o más; (4) la app ValmenServices no se compiló porque falta Xcode: queda para el PO.
  - x-build: Xcode 27.2: xcodebuild Release → BUILD SUCCEEDED con WebPanel.swift (WKWebsiteDataStore.nonPersistent), ServiceManager.swift y Models.swift del ticket; la app instalada en ~/Applications ya es esta compilación.
  - x-qa-cli: Con acceso remoto activo (pid 10485), el token llega por el entorno (VALMEN_TOKEN, 43 caracteres) y no por la línea de comando. Ese valor aparece 0 veces en logs/, services.json, UserDefaults (ai.valmen.valmen-services), ~/Library/LaunchAgents, ~/Library/WebKit, Caches y HTTPStorages de la app; el WebKit de la app no se modifica desde el 29-sep (almacén no persistente). El log del servicio dice «token de escritura (el de VALMEN_TOKEN; no se imprime)» (C10, POINT-001).
  - x-po-observa: El PO (2026-11-29): «si en el mission control veo el tocken» (C11, aviso en el panel). Desde el celular por Tailscale la lectura entra sin token, como se diseñó; un POST sin token a http://100.87.144.45:4175 devuelve 401.
  - x-po-observa: El PO (2026-11-29), desde el celular por Tailscale, envió «Pedir un cambio»: «ya me pidió el token y funcionó». La escritura POST /api/chat/config exigió el token del panel y lo aceptó. El error que siguió (HTTP 400 del proveedor por el id de modelo del configurador) no es de este ticket.
  - x-qa-cli: El PO reinició el servicio desde ValmenServices (pid 58987, hijo de la app, 20:26). El token del entorno cambió: huella sha256 6999c615… contra a4bcdc82… del anterior (C14). El valor nuevo aparece 0 veces en logs/, services.json, WebKit y Caches de la app. Escucha solo en 100.87.144.45:4175.

### FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129 — 

- Estado: closed · QA: approved
- Cierre técnico: Mapa del flujo en #/resumen (orquestador, barras de herramientas, subagentes y retorno) con variables del tema; GET /api/corrida/resumen suma llamadas, descripcion y entregas de forma aditiva
- Cierre funcional: El PO ve en la vista Corrida el flujo de la corrida: el orquestador, qué herramientas usa, los subagentes en ejecución y lo que vuelve
- Evidencia:
  - ux-review: Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.
  - ux-review: Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.
  - x-suite: Suite del sprint S3 de vista-corrida en verde: `npx vitest run`
  - x-e2e: E2E del mapa sobre main b344f4f7: en el navegador, en escritorio y a 375x812, en claro y oscuro, #/resumen muestra el orquestador, las barras de herramientas con nombres cortos y la cuenta completa, el subagente en ejecución y el retorno «N entregas de vuelta al orquestador». scrollWidth 375, .mapa 309/309, contraste de 5.01:1 o más. GET /api/corrida/resumen con llamadas, descripcion y entregas
  - automated-test: pruebas del ticket y su regresión en verde; suite S3 6446 en verde; navegador: C12-C14 y POINT-001 pasan

### FEATURE-WEB-BARRA-MOVIL-MAS-20261129 — Barra inferior móvil con cuatro entradas y un Más que abre una hoja de opciones

- Estado: closed · QA: approved
- Cierre técnico: En el celular el nav muestra 5 entradas (Inicio, Tickets, Features, Corrida y Más); Más abre un dialog inferior con el resto de las vistas; viewport-fit=cover y env(safe-area-inset-bottom)
- Cierre funcional: En el iPhone la barra queda con las 4 vistas principales y Más, sin desplazamiento horizontal y sin chocar con el gesto de inicio
- Evidencia:
  - ux-review: Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.
  - x-suite: Suite del sprint S3 de vista-corrida en verde: `npx vitest run`
  - x-e2e: Navegador sobre main de6a4a79, 375x812, claro y oscuro: 5 entradas (Inicio, Tickets, Features, Corrida y Más), nav 375/375 sin desplazamiento, objetivos de 55 px, viewport-fit=cover y env(safe-area-inset-bottom) en la regla del nav. La hoja de Más tiene 7 vistas con icono, nombre, chevron y badge; el foco va al primer enlace, Escape la cierra y elegir navega y la cierra. Contraste mínimo 6.19:1. En escritorio el menú lateral no cambia
  - x-po-observa: El PO, en su iPhone por Tailscale, contra el servicio reiniciado con la interfaz nueva: «ya se ve la barra nueva, funciona bien».
  - automated-test: 15 pruebas del ticket y la regresión en verde; suite 6461 en verde; navegador y prueba del PO en el iPhone

## Pendiente del PO

  - criterio manual: C4: desactivar «Acceso remoto» reinicia el servicio en 127.0.0.1, como lo muestra `lsof -iTCP:<puerto> -sTCP:LISTEN` (R-REM-001) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
  - criterio manual: C5: la elección de acceso remoto se conserva por servicio tras reiniciar la app (R-REM-001) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
  - criterio manual: C6: con Tailscale apagado, «Acceso remoto» aparece deshabilitado con el motivo «Tailscale no está conectado» (R-REM-002) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
  - criterio manual: C7: con Tailscale apagado y la elección guardada como activa, el servicio arranca en 127.0.0.1 sin escuchar en ninguna otra interfaz según `lsof` (R-REM-002) — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
  - criterio manual: C13: Tras detener el servicio, el panel no muestra el token anterior. — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
  - criterio manual: C15: Al adoptar un servicio remoto ya vivo, el panel avisa que el token no está disponible. — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
  - criterio manual: C16: El aviso de token no disponible trae el botón «Reiniciar». — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
  - criterio manual: C18: Sin acceso remoto, el panel no muestra aviso de token. — no aplica: aceptado sin probar por el PO, que eligió «Cerrar como no probados (Recomendado)» el 2026-11-29 con el servicio sin reiniciar, la app sin cerrar y Tailscale conectado
