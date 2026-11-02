---
schema_version: 2
id: FEATURE-WEB-FASE-EN-VIVO-FEATURE-Y-TICKET-20261101
title: La feature y el ticket muestran la fase en vivo del agente como la vista Agentes
type: FEATURE
module: WEB
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-WEB-FASE-EN-VIVO-FEATURE-Y-TICKET-20261101

## Solicitud original

Pedido del PO el 2026-11-01: «cuando los tickets están en ejecución con el agente, en la vista de agente me dice si están en plan, análisis, ejecución, pero al ingresar al feature ni en el ticket no se actualiza desde allá». La vista de la feature (packages/server/web/index.html, vistaFeature) y la del ticket (vistaTicket) deben mostrar la misma fase en vivo que la vista Agentes (GET /api/corrida/agentes) para los tickets que un agente está trabajando, y refrescarse sin recargar la página.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: solo la interfaz web, `packages/server/web/index.html`. La vista del ticket (`#/ticket/<ID>`) y el tablero de la feature (`#/feature/<slug>`) muestran la fase en vivo del agente que trabaja cada ticket —la misma que la columna «Fase» de la vista Agentes— y la repintan sola cada 5 s mientras están abiertas. Fuera de alcance: el servidor (`GET /api/corrida/agentes` ya trae lo necesario), la vigía de archivos del servidor y el ciclo de ocho pasos del ticket, que sigue saliendo del registro del checkout principal.
- Usuario o rol afectado: el PO que sigue una corrida orquestada desde Mission Control y entra a una feature o a un ticket para ver en qué va.
- Comportamiento actual: la vista Agentes dice, por ticket, si el agente está analizando, en compuerta, implementando o ejecutando, y se repinta cada 5 s; al entrar a la feature o al ticket esa fase no aparece, el ticket se ve en `intake` (o en el estado del principal) y la pantalla no cambia mientras el agente avanza en su worktree.
- Comportamiento esperado: con un agente vivo (trabajando o esperando) sobre un ticket, la vista del ticket muestra una franja «Agente en vivo» con la fase (confirmada tal cual, o inferida con su rótulo), el estado del ticket en el worktree del agente cuando el servidor lo trae, el modelo y hace cuánto fue su última herramienta; el tablero de la feature marca la fila de ese ticket como en curso y le pone la fase. Las dos se refrescan cada 5 s sin recargar la página ni mover el scroll, y dejan de consultar al salir de la vista.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): son dos huecos de la interfaz, no del servidor. (1) La fase en vivo solo se lee en la vista Agentes: `vistaCorrida` pide `GET /api/corrida/agentes` (`packages/server/web/index.html:10932`) y la pinta con `fraseDeFase` (`packages/server/web/index.html:10439`) en la columna Fase de `tablaDeAgentes` (`packages/server/web/index.html:10760`); ni `vistaTicket` (`packages/server/web/index.html:8239`, que solo lee `GET /api/tickets/<ID>` en `:8243`) ni `featuresTablero` (`packages/server/web/index.html:6858`, que clasifica cada fila con `featuresEstadoTicket` en `:6996` usando `t.state` del registro principal, `:6486`) consultan esa ruta. (2) El refresco en vivo de esas dos vistas depende solo del SSE de archivos (`conectarEventos`, `packages/server/web/index.html:14230`; `programarRefrescoPorEvento`, `:14199`), y el servidor vigila únicamente `tickets/` y `.valmen/` de cada raíz autorizada (`packages/server/src/server.ts:2394-2397`): el transcript del subagente (de donde salen `ultimaHerramienta` y `faseInferida`, `packages/server/src/agentes.ts:493`) y la copia del ticket en el worktree (de donde sale `ticketEstado`, `packages/server/src/agentes.ts:423`) no disparan ningún aviso. La vista Agentes no sufre esto porque tiene su propio sondeo de 5 s (`programarRefrescoDeCorrida`, `packages/server/web/index.html:11087`, `REFRESCO_DE_CORRIDA_MS` en `:10395`), que se corta fuera de Agentes (`:11092`). Comprobado leyendo el flujo: la carga útil de `/api/corrida/agentes` (`packages/server/src/server.ts:1130`, tipo `AgenteDeCorrida` en `packages/server/src/agentes.ts:80`) ya trae `ticket`, `estado`, `faseConfirmada`, `faseInferida`, `ticketEstado`, `modelo` y `ultimaHerramientaEn`.
- Hipótesis pendientes: ninguna que condicione el plan. Sin reproducción en navegador con una corrida real en esta fase; la causa se sostiene en que ninguna de las dos vistas llama a la ruta (`rg "corrida/agentes" packages/server/web/index.html` da solo `:5326`, `:10932` y `:14383`: Inicio, Agentes y la cuenta del menú).
- Consumidores afectados: `vistaTicket` (`packages/server/web/index.html:8239`) y `featuresTablero` (`packages/server/web/index.html:6858`, que usan `#/feature/<slug>` y `#/features` por `featuresPagina`, `:6619`); `navegar` (`packages/server/web/index.html:14515`), que ya cancela el sondeo de Agentes en `:14520` y tendrá que cancelar el nuevo. Se reutilizan sin cambiar su contrato `agentesVivos` (`:10402`), `fraseDeFase` (`:10439`), `agentesMarcoEstados` (`:10571`), `haceCuanto` (`:10496`), `puedeRefrescar` (`:14191`) y `REFRESCO_DE_CORRIDA_MS`. Pruebas existentes que recorren estas vistas: `tests/trabajo-features.test.ts` (tablero de la feature, sin proyecto elegido), `tests/interfaz-ejecutable.test.ts` (todas las vistas y el refresco SSE del ticket, `:316` y `:382`), `tests/estado-publico-web.test.ts` (detalle del ticket con proyecto y agentes simulados, `:261`), `tests/vista-corrida.test.ts` (sondeo de Agentes, `:432`) y `tests/tema-tokens.test.ts` (sin colores fijos en `index.html`, `:136`).
- Archivos y flujo investigados: `packages/server/web/index.html` (vistas, sondeo de Agentes, SSE y enrutado), `packages/server/src/server.ts:1122-1155` (ruta de agentes) y `:2381-2440` (vigía), `packages/server/src/agentes.ts` (`estadoDelTicket` `:423`, `actividadPorTicket` `:558`, `leerAgentesDeCorrida` `:631`), `scripts/verificar-interfaz.mjs:648` (arnés: sin `document.visibilityState`, así que un sondeo no corre salvo que la prueba lo inyecte, como `tests/vista-corrida.test.ts:440`). `buscar_memoria` («vista feature ticket fase en vivo agente corrida agentes refresco») no devolvió una causa previa de este síntoma. `.valmen/rules/` no tiene estándares de pantalla; la regla vigente es el tema por tokens de `:root` (`packages/server/web/index.html:77-147`) que vigila `tests/tema-tokens.test.ts:136`.
- Riesgos y compatibilidad: (a) más peticiones: una cada 5 s a `/api/corrida/agentes` solo con un proyecto elegido, la pestaña visible y la vista del ticket o de la feature abierta; la ruta lee transcripts con caché (`leerConCache`). (b) Repintar la vista entera cada 5 s movería la pantalla y plegaría lo abierto: el refresco es parcial, como `pintarBandaDeFases` (`packages/server/web/index.html:7875`), y respeta `puedeRefrescar`. (c) Una respuesta tardía de otra vista o de otro proyecto no debe pintar: se guarda la vista vigente como `bandaDeFasesActual` (`:7872`). (d) Las pruebas actuales sin proyecto elegido no ven la franja ni el sondeo, porque sin proyecto no se consulta la ruta, igual que Inicio (`:5324`). (e) Datos del transcript: solo se usan campos de la lista blanca y por `textContent`.
- Impactos de sync, migración, Docker o despliegue: ninguno; es un cambio de la interfaz servida por el propio harness, sin contrato nuevo del servidor, sin datos persistidos ni imagen.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; con APPROVE se aprueba con `valmen approve-by-authorization` bajo la autorización vigente del PO, dentro de la delegación DEL-20261101-001; con REVIEW decide el revisor (`valmen review-agent --record`); con BLOCK se detiene y se reporta. Las decisiones D-001 y D-002 las ratifica la persona con `valmen ratify` antes de cerrar.
- Alcance y exclusiones: solo `packages/server/web/index.html` y la prueba nueva `tests/fase-en-vivo-feature-ticket.test.ts`. No se toca el servidor (`packages/server/src/agentes.ts`, `packages/server/src/server.ts`), ni `featuresEstadoTicket` (`packages/server/web/index.html:6486`), ni `cicloDelTicket` (`:7978`), ni la vista Agentes (`vistaCorrida`, `:10917`).
- Pasos ordenados:
  1. Prueba primero: escribir `tests/fase-en-vivo-feature-ticket.test.ts` con un `it` por criterio automático, nombrado «C1: …» a «C14: …», y verla en rojo con `npx vitest run tests/fase-en-vivo-feature-ticket.test.ts`. Usa `ejecutarInterfaz` de `scripts/verificar-interfaz.mjs:648` con `localStorage: { "valmen.project": … }`, respuestas simuladas de `/api/portafolio`, `/api/corrida/agentes` (mutable entre ticks), `/api/tickets/<ID>`, `/api/features` y `/api/features/<slug>`, y el sondeo encendido inyectando `document.visibilityState = "visible"` con `vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })`, como `tests/vista-corrida.test.ts:432-445`. (C1–C14)
  2. `packages/server/web/index.html`, junto a `fraseDeFase` (`:10439`): `agenteVivoDelTicket(agentes, id)` —el primero de `agentesVivos` (`:10402`) con `ticket === id`, o `null`— y `franjaDeFaseEnVivo(agente)` —una `section.fase-en-vivo` con `aria-label="Agente en vivo"` y `aria-live="polite"`, el rótulo «Agente en vivo», la fase en `span.corrida-fase` con el texto de `fraseDeFase`, «inferida» en `span.corrida-inferida` cuando lo es, «worktree: <ticketEstado>» cuando el servidor lo trae y el enlace «Ver agentes →» a `#/agentes`—. Todo por `textContent` (`el`). (C1, C2, C3, C4)
  3. `packages/server/web/index.html`, junto a `programarRefrescoDeCorrida` (`:11087`): `let faseEnVivoActual = null` y `let refrescoDeFaseEnVivo = null`; `montarFaseEnVivo(pintar)` guarda `{ pintar }` como la vista vigente (el patrón de `bandaDeFasesActual`, `:7872`), no consulta nada si `proyectoSeleccionado === ""`, pide `GET /api/corrida/agentes` una vez y después cada `REFRESCO_DE_CORRIDA_MS` (`:10395`) con `programarFaseEnVivo()`; cada tick descarta la respuesta si la vista vigente cambió o `puedeRefrescar()` (`:14191`) da falso, se salta la pestaña oculta y se reprograma; un fallo de la ruta no pinta nada ni rechaza (se captura con `catch`, salvo `RESPUESTA_DE_PROYECTO_OBSOLETA`, que solo se descarta). (C5, C6, C7, C9, C12, C14)
  4. `vistaTicket` (`packages/server/web/index.html:8239`): justo después de `pagina.append(cicloDelTicket(turno))` (`:8269`) una `div.fase-en-vivo-zona` vacía, y `montarFaseEnVivo((agentes) => zona.replaceChildren(...))` con la franja del paso 2 o nada; la zona no se repinta con el resto de la vista y el tick no vuelve a pedir `/api/tickets/<ID>`. (C1, C2, C3, C4, C6, C7, C9)
  5. `featuresTablero` (`packages/server/web/index.html:6858`): en el bucle de filas (`:6996`) se guarda por ticket `{ fila, icono, base }` con `base = featuresEstadoTicket(t, porId)` y se añade un `span.feat-tk-fase` oculto; `featuresPagina` (`:6619`), tras `cont.append(featuresTablero(detalle))` (`:6708`), llama a `montarFaseEnVivo` con un pintor que, para cada fila con `agenteVivoDelTicket`, pone la clase `feat-tk-en-curso`, el glifo «◐», `aria-label`/`title` «en curso: <fase>» y el texto de la fase en el `span`; sin agente vivo restaura `base` (D-002). El tick no vuelve a pedir `/api/features/<slug>`. (C10, C11, C12, C14)
  6. `navegar` (`packages/server/web/index.html:14515`): junto a `bandaDeFasesActual = null` (`:14517`) y `clearTimeout(refrescoDeCorrida)` (`:14520`), `faseEnVivoActual = null` y `clearTimeout(refrescoDeFaseEnVivo)`, para que salir de la vista corte el sondeo y una respuesta tardía no pinte. (C8, C13)
  7. CSS de `packages/server/web/index.html`, junto a `.feat-tk` (`:2131`) y `.corrida-fase` (`:4402`): `.fase-en-vivo` con `display: flex; flex-wrap: wrap; gap; min-width: 0`, borde `var(--modelo)` y fondo `var(--modelo-suave)`, texto `var(--texto)`/`var(--tenue)`, `overflow-wrap: anywhere` en el estado del worktree; `.feat-tk-fase` con `grid-column: 2` y `overflow-wrap: anywhere`. Solo tokens del tema: nada de hex, `rgb()` ni nombres de color. (C15, C17, C18, C19, C20)
  8. Correr `npx vitest run tests/fase-en-vivo-feature-ticket.test.ts` (verde, C1–C14), `npx vitest run tests/tema-tokens.test.ts` (C15) y `npx vitest run tests/trabajo-features.test.ts tests/interfaz-ejecutable.test.ts tests/estado-publico-web.test.ts tests/vista-corrida.test.ts tests/menu-grupos.test.ts tests/inicio-decisiones.test.ts` (C16); `npm run build` copia la interfaz a `packages/cli/dist/web` para la verificación manual. Si una de las pruebas existentes se pone en rojo, se detiene y se reporta en el ticket sin editarla. (C14, C15, C16)
  9. Verificación en el navegador, la hace el orquestador con `valmen serve` del worktree y una corrida simulada o real: `#/ticket/<ID>` y `#/feature/<slug>` en tema claro (C17), en tema oscuro (C18) y a 390 px de ancho (C19, C20), con capturas como evidencia del ticket. (C17, C18, C19, C20)
- Pruebas existentes afectadas (no se editan): `tests/trabajo-features.test.ts:160` (`pintar` sin proyecto: no ve la fase ni el sondeo), `tests/interfaz-ejecutable.test.ts:103` (todas las vistas) y `:253-400` (refresco SSE del ticket con temporizadores falsos: sin proyecto elegido no hay sondeo nuevo que cambie sus cuentas), `tests/estado-publico-web.test.ts:261` (detalle del ticket con proyecto y agentes simulados: la franja aparece solo para el ticket con agente vivo y no lleva la clase `chip`), `tests/vista-corrida.test.ts:432` (sondeo de Agentes en `#/agentes` y su corte al ir a `#/tickets`, que no abre las vistas nuevas), `tests/menu-grupos.test.ts:323` y `tests/inicio-decisiones.test.ts:262` (cuentas que leen `/api/corrida/agentes` fuera de estas vistas), `tests/tema-tokens.test.ts:136` (sin colores fijos).
- Impactos declarados: ninguno de sincronización, migración ni contenedores; el ticket declara `sync_impact`, `migration_impact` y `docker_impact` en `false`.
- Tamaño previsto: unas 405 líneas (105 de producción —80 de JavaScript y 25 de CSS— y 300 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope de 900 líneas; los 20 criterios están en el tope y siguen en un ticket: son afirmaciones atómicas de las mismas dos vistas y el mismo sondeo, y partirlos dejaría una vista sin su refresco.
- Rollback (obligatorio): revertir el commit del ticket (`git revert <hash>`), que solo toca `packages/server/web/index.html` y `tests/fase-en-vivo-feature-ticket.test.ts`; no hay datos persistidos, contrato del servidor ni migración que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: La vista del ticket muestra la fase confirmada del agente vivo de ese ticket con el mismo texto que la columna Fase de la vista Agentes.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C1:" -->
- [x] C2: Con solo fase inferida, la franja en vivo del ticket rotula la fase como «inferida».
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C2:" -->
- [x] C3: La franja en vivo del ticket muestra el estado del ticket en el worktree del agente cuando el servidor trae `ticketEstado`.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C3:" -->
- [x] C4: Sin un agente vivo de ese ticket, la vista del ticket no pinta la franja en vivo.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C4:" -->
- [x] C5: Sin proyecto elegido, la vista del ticket no consulta `/api/corrida/agentes`.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C5:" -->
- [x] C6: Con la vista del ticket abierta, la franja en vivo muestra la fase nueva a los 5 s.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C6:" -->
- [x] C7: El refresco de 5 s de la vista del ticket no vuelve a pedir `/api/tickets/<ID>`.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C7:" -->
- [x] C8: Al salir de la vista del ticket deja de consultarse `/api/corrida/agentes` cada 5 s.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C8:" -->
- [x] C9: Un fallo de `/api/corrida/agentes` deja la vista del ticket pintada sin errores.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C9:" -->
- [x] C10: En el tablero de la feature, la fila de un ticket con agente vivo muestra la fase del agente.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C10:" -->
- [x] C11: En el tablero de la feature, la fila de un ticket con agente vivo se marca «en curso» aunque el registro principal lo tenga en `intake`.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C11:" -->
- [x] C12: Con el tablero de la feature abierto, la fase de la fila cambia a los 5 s.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C12:" -->
- [x] C13: Al salir del tablero de la feature deja de consultarse `/api/corrida/agentes` cada 5 s.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C13:" -->
- [x] C14: Un fallo de `/api/corrida/agentes` deja el tablero de la feature pintado sin errores.
      <!-- test: npx vitest run tests/fase-en-vivo-feature-ticket.test.ts -t "C14:" -->
- [x] C15: `packages/server/web/index.html` sigue sin colores fijos fuera de los tokens del tema.
      <!-- test: npx vitest run tests/tema-tokens.test.ts -->
- [x] C16: Las pruebas existentes de las vistas que el cambio toca siguen en verde.
      <!-- test: npx vitest run tests/trabajo-features.test.ts tests/interfaz-ejecutable.test.ts tests/estado-publico-web.test.ts tests/vista-corrida.test.ts tests/menu-grupos.test.ts tests/inicio-decisiones.test.ts -->
- [x] C17: La franja en vivo del ticket se lee con contraste suficiente en tema claro.
      <!-- verify: manual -->
- [x] C18: La franja en vivo del ticket se lee con contraste suficiente en tema oscuro.
      <!-- verify: manual -->
- [x] C19: A 390 px de ancho, la franja en vivo del ticket no provoca scroll horizontal.
      <!-- verify: manual -->
- [x] C20: A 390 px de ancho, la fase de la fila del tablero de la feature no provoca scroll horizontal.
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Modo: flujo completo (ticket aprobado por la política, delegación DEL-20261101-001). Solo se tocaron `packages/server/web/index.html` y la prueba nueva `tests/fase-en-vivo-feature-ticket.test.ts`; el servidor, `featuresEstadoTicket`, `cicloDelTicket` y `vistaCorrida` quedan intactos.

Prueba primero: las 14 pruebas C1–C14 se escribieron antes y se vieron en rojo (9 fallaban por la causa esperada; C4, C5, C8, C13 y C14 son negativas —sin franja, sin consulta, sin errores— y pasan antes de implementar porque describen lo que ya era cierto y que el cambio no debe romper).

Cambios en `packages/server/web/index.html`:
- `agenteVivoDelTicket` y `franjaDeFaseEnVivo`, junto a `fraseDeFase`: `section.fase-en-vivo` (`aria-label="Agente en vivo"`, `aria-live="polite"`) con la fase en `span.corrida-fase`, «inferida» en `span.corrida-inferida`, «worktree: <ticketEstado>» y el enlace «Ver agentes →». Todo por `textContent`.
- `montarFaseEnVivo(pintar)` con `faseEnVivoActual` y `refrescoDeFaseEnVivo`: pide `/api/corrida/agentes` una vez y cada `REFRESCO_DE_CORRIDA_MS`; no consulta sin proyecto; descarta la respuesta si la vista vigente cambió o `puedeRefrescar()` da falso; se salta la pestaña oculta; un fallo no pinta ni rechaza.
- `vistaTicket`: `div.fase-en-vivo-zona` tras `cicloDelTicket`; el tick solo reemplaza la zona, no vuelve a pedir el ticket.
- `featuresTablero` guarda por ticket existente `{ fila, icono, fase, base }` y añade `span.feat-tk-fase`; `featuresPagina` monta el sondeo con `featuresPintarFases` (clase `feat-tk-en-curso`, glifo «◐», `aria-label`/`title` «en curso: <fase>»; sin agente vivo restaura `base`, D-002). Si el tablero no tiene filas con ticket, corta el sondeo vigente.
- `navegar` corta `faseEnVivoActual` y su temporizador.
- CSS: `.fase-en-vivo*` y `.feat-tk-fase` solo con tokens (`--modelo`, `--modelo-suave`, `--texto`, `--tenue`, `--acento`); `flex-wrap`, `min-width: 0` y `overflow-wrap: anywhere`.

Evidencia: `valmen estandar revisar` sin colores fijos; `valmen ux review` anexó EVIDENCE-001 (0 colores fijos).

Qué mirar en el navegador (C17–C20, los verifica el orquestador con `valmen serve` del worktree y un agente vivo real o simulado para el ticket):
- `#/ticket/<ID>` en tema claro y en oscuro: la franja «Agente en vivo» (borde y fondo violeta tenue) se lee, la fase aparece como píldora y «inferida» sale rotulada cuando la fase no está confirmada; el enlace «Ver agentes →» queda a la derecha.
- `#/feature/<slug>`: la fila del ticket con agente muestra «◐», la clase de en curso y la fase debajo del título; al terminar el agente vuelve a lo que dice el registro.
- A 390 px, ambas vistas sin scroll horizontal: la franja envuelve en varias líneas y la fase de la fila (columna 2 de la rejilla) rompe palabras largas.

## Pruebas

Directorio de ejecución: `/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-fase-en-vivo-feature-y-ticket` (o la raíz tras integrar). Requisito: Node 24 y `npm run build` hecho (copia la interfaz a `packages/cli/dist/web`, que `tests/interfaz-ejecutable.test.ts` compara con la fuente).

Automáticas (todas en verde):
- `npx vitest run tests/fase-en-vivo-feature-ticket.test.ts` — 14 pruebas, C1–C14.
- `npx vitest run tests/tema-tokens.test.ts` — C15, 53 pruebas.
- `npx vitest run tests/trabajo-features.test.ts tests/interfaz-ejecutable.test.ts tests/estado-publico-web.test.ts tests/vista-corrida.test.ts tests/menu-grupos.test.ts tests/inicio-decisiones.test.ts` — C16, 115 pruebas, sin editar ninguna existente.
- `valmen gate qa-mechanical --id FEATURE-WEB-FASE-EN-VIVO-FEATURE-Y-TICKET-20261101 --evaluator command` — APPROVE.
- `npx prettier --check tests/fase-en-vivo-feature-ticket.test.ts packages/server/web/index.html` — limpio.

Manuales (C17–C20, sin marcar): `valmen serve` desde el worktree con el proyecto elegido y un agente vivo de un ticket que pertenezca a una feature; abrir `#/ticket/<ID>` y `#/feature/<slug>` en tema claro, oscuro y a 390 px; esperar 5 s para ver el cambio de fase.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/estado-publico-web.test.ts tests/fase-en-vivo-feature-ticket.test.ts tests/inicio-decisiones.test.ts tests/interfaz-ejecutable.test.ts tests/menu-grupos.test.ts tests/tema-tokens.test.ts tests/trabajo-features.test.ts tests/vista-corrida.test.ts -> 8 archivos -> Test Files 8 passed (8)  Tests 183 passed (183) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-02",
    "build_reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "environment": "local, main a075685f, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-02",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-02",
    "kind": "ux-review",
    "description": "Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-02",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-02",
    "kind": "x-e2e-visual",
    "description": "Navegador (Claude Browser) sobre valmen serve en :4180, main a075685f, 2026-11-01: #/feature/corrida-eficiente muestra «0/14 cerrados · 12 en pruebas · falta 14 %» en tarjeta y cabecera, filas en curso repintadas a «ejecutando» en ~5 s; #/ticket/IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101 con la franja «Agente en vivo · ejecutando · worktree: in_progress»; verificado en tema claro y oscuro a 375 px sin desborde horizontal (scrollWidth 375) y en escritorio",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-02",
    "kind": "automated-test",
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/estado-publico-web.test.ts tests/fase-en-vivo-feature-ticket.test.ts tests/inicio-decisiones.test.ts tests/interfaz-ejecutable.test.ts tests/menu-grupos.test.ts tests/tema-tokens.test.ts tests/trabajo-features.test.ts tests/vista-corrida.test.ts -> 8 archivos -> Test Files 8 passed (8)  Tests 183 passed (183) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:ea063e56b0679d4e3d88c55dc55227de0d85fd4660f7d73a88c4a5a7f3a650ee",
    "point_id": null,
    "affected_files": [
      "packages/server/web/index.html",
      "tests/fase-en-vivo-feature-ticket.test.ts"
    ]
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
    "date": "2026-11-02",
    "technical_summary": "El ticket muestra la franja Agente en vivo y cada fila del tablero de la feature su fase, con sondeo de /api/corrida/agentes cada 5 s.",
    "functional_summary": "Desde la feature y el ticket se ve en qué está el agente, sin ir a Agentes.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Recompilar y reiniciar valmen serve."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-claude-sonnet-5-5",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a48354b6023b63207",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a48354b6023b63207, leído de su transcripción. claude-opus-5-5: entrada 152, escritura de caché 165593, lectura de caché 10520319, salida 44045. El total incluye la caché leída.",
    "input_tokens": 165745,
    "output_tokens": 44045,
    "total_tokens": 10730109,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a48354b6023b63207",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a8ca62e5e35642326",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a8ca62e5e35642326, leído de su transcripción. claude-sonnet-5-5: entrada 62, escritura de caché 149280, lectura de caché 3453201, salida 24231. El total incluye la caché leída.",
    "input_tokens": 149342,
    "output_tokens": 24231,
    "total_tokens": 3626774,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a8ca62e5e35642326",
    "confidence": "high",
    "id": "CONSUMO-003"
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
    "date": "2026-11-01",
    "at": "2026-11-01T23:44:13.771Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T00:16:56.608Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿El arreglo va en la interfaz o en el servidor (vigía del worktree y de los transcripts)?\",\"eleccion\":\"Solo en la interfaz: un sondeo parcial de GET /api/corrida/agentes cada 5 s en la vista del ticket y el tablero de la feature, como el de la vista Agentes\",\"alternativas\":[\"vigilar desde el servidor los worktrees y los transcripts y avisar por SSE\",\"recargar la vista entera cada 5 s\"],\"criterio\":\"La ruta ya trae fase, estado del worktree y modelo; vigilar transcripts fuera del proyecto es un cambio de servidor más amplio; el sondeo parcial ya probado en Agentes es conservador y reversible (DEL-20261101-001)\",\"fuente\":\"packages/server/web/index.html:11087; packages/server/src/server.ts:2394; packages/server/src/agentes.ts:80\",\"reversion\":\"Revertir el commit del ticket en packages/server/web/index.html y la prueba nueva\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T00:16:57.032Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué hace la fila del tablero de la feature cuando un agente vivo trabaja un ticket que en el registro principal sigue en intake, analyzed o planned?\",\"eleccion\":\"Se marca en curso (◐) con la fase del agente al lado; sin agente vivo sigue la clasificación de featuresEstadoTicket\",\"alternativas\":[\"dejar el ícono del registro principal y solo añadir la fase\",\"cambiar featuresEstadoTicket para todos los casos\"],\"criterio\":\"«Listo para empezar» junto a «agente analizando» se contradice; envolver la clasificación sin tocar featuresEstadoTicket deja intactas sus pruebas (DEL-20261101-001)\",\"fuente\":\"packages/server/web/index.html:6486; packages/server/web/index.html:6996\",\"reversion\":\"Quitar la rama del agente vivo en la clasificación de la fila\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T00:17:00.895Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T00:19:41.668Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T00:22:58.559Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:df874c689ace78b1583dba8f3c5f2a6b65350fa5ec39a88ffa1124d5ec2834d9\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261102-FEATURE-WEB-FASE-EN-VIVO-FEATURE-Y-TICKET-20261101-plan-1\",\"receiptStateHash\":\"sha256:18a828749cfeeba52715b93dfe0706aaf0c07d9363f780559f789b9a05fae253\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T00:22:58.993Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:df874c689ace78b1583dba8f3c5f2a6b65350fa5ec39a88ffa1124d5ec2834d9."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T00:22:58.993Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T00:23:15.556Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T00:25:34.125Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T00:26:20.936Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T00:26:48.352Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T00:27:17.264Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":532,\"borradas\":3,\"total\":535,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:17.040Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:19.486Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:07.887Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:08.497Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:50.542Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:49.796Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:50.039Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:50.296Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:50.493Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:50.684Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:50.880Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:51.083Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
