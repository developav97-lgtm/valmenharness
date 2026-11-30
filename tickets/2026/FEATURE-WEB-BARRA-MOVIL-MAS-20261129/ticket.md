---
schema_version: 2
id: FEATURE-WEB-BARRA-MOVIL-MAS-20261129
title: Barra inferior móvil con cuatro entradas y un Más que abre una hoja de opciones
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
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-WEB-BARRA-MOVIL-MAS-20261129

## Solicitud original

Pedido del PO del 2026-11-29, desde el iPhone: «el menú inferior queda totalmente abajo y como me toca hacer scroll para ver todas las opciones y la barra inferior del iPhone también queda ahí, cuando voy a arrastrar el scroll vertical a veces se me cambia la aplicación ... solo mostramos las 4 principales que serían inicio, tickets, feature y corridas y ya un más opciones y que nos abra como el menú estilo SaiCloud». Hoy, a menos de 768 px, la barra .lateral nav de packages/server/web/index.html tiene 11 entradas que se desplazan en horizontal (FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129, POINT-002), pegadas al borde inferior, donde el gesto de inicio del iPhone cambia de aplicación. Se pide: en el celular, la barra con cinco entradas fijas, sin desplazamiento horizontal: Inicio, Tickets, Features, Corrida (#/resumen) y Más. Más abre una hoja inferior con el resto de las vistas del menú, en lista con icono, nombre y chevron, como en los pantallazos de SaiCloud del PO (.valmen/features/vista-corrida/assets/). La barra debe quedar despegada del indicador de inicio con env(safe-area-inset-bottom) y altura táctil suficiente. Los contadores (badges) se conservan. En escritorio no cambia nada. Cambia a propósito las pruebas de la barra desplazable (tests/vista-resumen-corrida.test.ts, POINT-002) y, si aplica, tests/menu-grupos.test.ts: el plan debe declararlo.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/vista-corrida/assets/referencia-mapa-agentes.jpg` — Pantallazo de referencia del PO (2026-11-29) para FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129: mapa de agentes con orquestador, herramientas y subagentes (sha256 56c7c90995ec…)
- `.valmen/features/vista-corrida/assets/referencia-saicloud-tablero.png` — Pantallazo de SaiCloud del PO (2026-11-29), referencia de barra inferior con Más y hoja de opciones para FEATURE-WEB-BARRA-MOVIL-MAS-20261129 (sha256 b9f936a942e2…)
- `.valmen/features/vista-corrida/assets/referencia-saicloud-menu-mas.png` — Pantallazo de SaiCloud del PO (2026-11-29), referencia de barra inferior con Más y hoja de opciones para FEATURE-WEB-BARRA-MOVIL-MAS-20261129 (sha256 7cea1b0ce28d…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: solo la navegación de `packages/server/web/index.html` por debajo de 768 px. La barra inferior pasa de 11 entradas desplazables a cinco fijas (Inicio, Tickets, Features, Corrida y Más); Más abre una hoja inferior con las otras siete vistas en lista de icono, nombre y chevron, como en las referencias de SaiCloud (`.valmen/features/vista-corrida/assets/referencia-saicloud-tablero.png`: barra de cinco con «Más»; `referencia-saicloud-menu-mas.png`: hoja «Más» con filas icono, nombre, chevron).
- Usuario o rol afectado: el PO y cualquier persona que abra Mission Control desde el celular.
- Comportamiento actual: `.lateral nav` es una barra fija de 11 enlaces con desplazamiento horizontal y media entrada asomada (`index.html:569-603`); el gesto vertical cerca del borde inferior se cruza con el gesto de inicio del iPhone y obliga a desplazar para llegar a las vistas.
- Comportamiento esperado: cinco entradas fijas que reparten el ancho, sin desplazamiento horizontal; Más abre una hoja modal inferior (`<dialog>`) con Portafolio, Agentes, Procesos, Estándares, Modelos, Proveedores y Proyecto; la barra y la hoja se despegan del indicador de inicio con `env(safe-area-inset-bottom)`; las cuentas (badges) de Inicio, Tickets, Agentes y Estándares se conservan; en escritorio nada cambia.

- Decisiones del agente: tres, sin supuestos pendientes («Supuestos y decisiones pendientes» queda en «Ninguno»); se registran con `valmen agent-decision` al implementar y todas se revierten con un `git revert`.
- La hoja es un `<dialog>` modal nativo, como ya lo es «Pedir un cambio» (`index.html:5311`, `abrirPedirCambio` en `12113-12121`): da Escape, atrapa el foco y marca el resto como inerte sin código propio, y el DOM falso de `scripts/verificar-interfaz.mjs:134` ya implementa `showModal`.
- La hoja es una lista plana (sin los rótulos de grupo), como la referencia de SaiCloud.
- El indicador de «Más» cuando alguna vista oculta tiene cuenta pendiente es un punto, no un número: la suma de contadores de naturalezas distintas (alertas y agentes vivos) no significa nada.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): dos causas concretas y comprobadas en el código, ninguna es un defecto de lógica. Causa 1 (la barra desplazable): el menú tiene 11 enlaces `<a data-vista>` en `index.html:5266-5284` y ninguno se distingue como principal; el bloque móvil les da `flex: 0 0 calc((100vw - 12px) / 5.5)` (`:593`), de modo que a 375 px caben 5,5 entradas (unos 66 px cada una) y las otras 5,5 solo se alcanzan desplazando la barra (`overflow-x: auto`, `:579`). Causa 2 (el cruce con el gesto de inicio): el `<meta viewport>` (`:5`) es `width=device-width, initial-scale=1`, sin `viewport-fit=cover`; sin ese valor iOS devuelve 0 en `env(safe-area-inset-bottom)`, así que el relleno inferior de la barra (`:577-578`) es 0 y las entradas quedan sobre el indicador de inicio. En el celular el bloque `@media (max-width: 767px)` (`packages/server/web/index.html:502-625`) pone `.lateral nav` fija abajo con `overflow-x: auto` y `scroll-snap-type` (`:579-581`) y cada enlace en `flex: 0 0 calc((100vw - 12px) / 5.5)` con `scroll-snap-align: start` (`:593-596`), para que asome media entrada; los 11 enlaces salen del marcado del menú (`:5264-5285`) sin distinguir principales de secundarios. Además el `<meta viewport>` (`:5`) no lleva `viewport-fit=cover`, de modo que `env(safe-area-inset-bottom)` (usado en `:577-578` y `:612`) vale 0 en Safari y la barra queda pegada al borde: es la causa de que el gesto de inicio se cruce con la barra (hipótesis reforzada, por confirmar en el navegador a 375x812 con el área segura emulada).
- Hipótesis pendientes: (1) `viewport-fit=cover` es lo que activa el área segura en iOS; se confirma al verificar en el navegador, porque el emulador de la Browser pane puede no simular el área segura y entonces se comprueba por lectura del CSS. (2) Si el DOM falso de `scripts/verificar-interfaz.mjs` no sostiene el foco ni el evento `close` del `<dialog>`, hay que completarlo con lo mínimo (declarado como archivo posible del plan).
- Consumidores afectados: (a) `navegar` marca la entrada activa con `document.querySelectorAll("nav a")` y `dataset.vista` (`index.html:15313-15322`): si la hoja es un `<nav>` con enlaces `data-vista`, hereda `aria-current="page"` sin tocar `navegar`; (b) `ponerCuenta` actualiza `#cuenta-<vista>` (`:15134-15140`): las cuentas de Agentes y Estándares, hoy en entradas que pasan a la hoja, necesitan una copia con otro id en la hoja y que `ponerCuenta` también la actualice, porque un id no puede repetirse; (c) `tests/vista-resumen-corrida.test.ts` lee el CSS móvil con `reglaMovil` (`:301-318`) y `tests/menu-grupos.test.ts` lee el aside como texto (`:217-238`, `gruposDelMenu`); (d) la regla C12 de `vista-resumen-corrida.test.ts:253-263` busca las cadenas exactas `<a href="#/resumen" data-vista="resumen">` y `<a href="#/agentes" data-vista="agentes">`: por eso los enlaces del menú no ganan ningún atributo y las siete entradas secundarias se ocultan en el celular con un selector `:not([data-vista=...])` sobre las cuatro principales.
- Archivos y flujo investigados: `packages/server/web/index.html` (estilos del menú `:185-405`, bloque móvil `:502-625`, marcado `:5240-5330`, `navegar` `:15300-15370`, `ponerCuenta` `:15134`, `montarPedirCambio` `:12113-12143`, `dialog::backdrop` `:2380`, `--barra` `:98` y `:141`); `tests/vista-resumen-corrida.test.ts`; `tests/menu-grupos.test.ts`; `scripts/verificar-interfaz.mjs`; los dos pantallazos de SaiCloud; `FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129` (memoria: la barra desplazable nació ahí, POINT-001 a POINT-003). La búsqueda en memoria no devolvió un defecto previo de este síntoma.
- Riesgos y compatibilidad: (1) el cambio de `viewport-fit=cover` también hace que en horizontal las muescas dejen de recortar el contenido: se acepta porque el contenido no lleva elementos fijos laterales y `main` ya tiene relleno; se revisa en la verificación. (2) La hoja abierta y la ventana que pasa a 768 px o más: se cierra con `matchMedia` y `display: none` en escritorio. (3) Dos listas con las mismas siete vistas (nav y hoja) pueden desincronizarse: una prueba compara rutas y rótulos de la hoja con los enlaces del menú. (4) Las pruebas que cambian a propósito se declaran en el plan.
- Impactos de sync, migración, Docker o despliegue: ninguno; es HTML y CSS estáticos de la interfaz web, sin datos, esquema, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: política por defecto del PO (APPROVE con `valmen approve-by-authorization`; REVIEW con `valmen review-agent --record`); evaluador `cascade` (cambio con código y veredicto que cierra transición). Si el mismo REVIEW sale dos veces por la misma proposición, se detiene y se reporta.
- Pasos ordenados:
  1. Pruebas primero, en rojo, en el archivo nuevo `tests/barra-movil-mas.test.ts` (lee `index.html` como texto, como `menu-grupos.test.ts`, y ejecuta la interfaz con `scripts/verificar-interfaz.mjs`): una en rojo por criterio con prueba (C1 a C13 y C18); cada prueba cubre las aserciones de su criterio (C6: botón Cerrar, toque sobre el fondo y Escape; C8: el punto de Más; C9: Más marcado como activo; C11: la hoja oculta y las reglas base del menú sin cambios; C13: también la hoja y Más; C2: el POINT-002 reescrito); C19 es la regresión de los comandos existentes que el cambio toca (la barra de la vista Corrida y el menú por grupos).
  2. Marcado en `packages/server/web/index.html`: `viewport-fit=cover` en el `<meta viewport>` (`:5`); al final de `<nav aria-label="Navegación principal">` (`:5264`) el botón `<button type="button" class="mas" id="boton-mas" aria-haspopup="dialog" aria-controls="hoja-mas" aria-expanded="false">` con icono de tres rayas y la etiqueta «Más», más un punto `#mas-pendiente`; tras el `</div>` de `.principal` y junto a `#pedir-cambio` (`:5311`) el `<dialog id="hoja-mas" class="hoja-mas" aria-labelledby="hoja-mas-titulo">` con cabecera (título «Más» y botón «Cerrar» con `aria-label`) y un `<nav aria-label="Más vistas">` con siete `<a data-vista>` (icono, rótulo, `cuenta` con id `hoja-cuenta-<vista>` en Agentes y Estándares, chevron `aria-hidden`). Los `<a>` del menú lateral no cambian (C12 de `vista-resumen-corrida.test.ts` y C1/C2 de `menu-grupos.test.ts` siguen válidas). (C1, C3, C4, C8, C10)
  3. Estilos en `index.html`: fuera del bloque móvil, `.lateral nav .mas` y `.hoja-mas` con `display: none` (escritorio sin cambios); en `@media (max-width: 767px)` se quitan `overflow-x`, `scroll-snap-type`, `scrollbar-*` de `.lateral nav` y `scroll-snap-align` y el `flex: 0 0 calc(...)` de `.lateral nav a`, que pasan a `flex: 1 1 0`; se ocultan las siete entradas secundarias con `.lateral nav a:not([data-vista="inicio"]):not([data-vista="tickets"]):not([data-vista="features"]):not([data-vista="resumen"]) { display: none }`; `.lateral nav .mas` se estiliza igual que una entrada (columna, 48 px de alto mínimo, 10.5 px) y `.mas[aria-expanded="true"], .mas.activa` toma el estilo de `aria-current`; `.hoja-mas` es hoja inferior (`margin: auto 0 0`, `width: 100%`, `max-width: none`, esquinas superiores redondeadas, `max-height: 80dvh`, `overflow-y: auto`, `overscroll-behavior: contain`, `padding-bottom: env(safe-area-inset-bottom)`), filas de 52 px con icono, rótulo y chevron, y `animation` con subida corta anulada bajo `prefers-reduced-motion: reduce`. Solo variables del tema (`--panel`, `--texto`, `--tenue`, `--borde`, `--acento`, `--acento-suave`, `--alerta`, `--sobre-acento`, `--modelo`, `--velo` ya usado por `dialog::backdrop`). (C2, C10, C11, C12, C13, C18)
  4. Comportamiento en el script de `index.html`, junto a `montarPedirCambio` (`:12128`): `montarHojaMas()` llamada junto a `montarPedirCambio()` (`:15373`): el botón Más abre con `showModal()`, pone `aria-expanded="true"` y enfoca la primera entrada; `close` pone `aria-expanded="false"` y devuelve el foco al botón; el botón Cerrar y el clic sobre el fondo (destino igual al propio `<dialog>`) cierran; el clic en un enlace de la hoja cierra y deja que el `href` navegue; un `matchMedia("(min-width: 768px)")` cierra la hoja abierta; Escape lo da el `<dialog>`. `ponerCuenta` (`:15136`) también actualiza `hoja-cuenta-<vista>` y `#mas-pendiente`; `navegar` (`:15313`) marca `#boton-mas` con la clase `activa` cuando la vista actual es una de las siete de la hoja (el `aria-current` de los enlaces de la hoja ya lo pone el bucle existente sobre `nav a`). (C5, C6, C7, C8, C9)
  5. Pruebas existentes que cambian a propósito (el pedido elimina el desplazamiento horizontal): `tests/vista-resumen-corrida.test.ts:312-318`, la prueba «POINT-002: las entradas dejan asomar media entrada y se alinean al desplazarse», cuyas tres aserciones (`scroll-snap-type: x`, `scroll-snap-align: start`, `flex: 0 0 calc((100vw - Npx) / N.5)`) describen la barra desplazable; se reescribe como «POINT-002: la barra reparte cinco entradas iguales sin desplazamiento horizontal» (sin `overflow-x: auto` ni `scroll-snap`, `flex: 1 1 0`), y se actualiza la mención de la barra en el comentario de cabecera del archivo (`:5`) si la describe. No cambian: POINT-001 (`:302-310`, altura `calc(var(--alto-barra) + env(...))` y relleno de `main`, que se conservan), POINT-003 (`:320-`, franja superior), C10 (`:238-247`, barra fija abajo con área segura), C12 (`:253-263`, cadenas exactas del menú), C14 (sin colores fijos en el bloque móvil), y de `tests/menu-grupos.test.ts` ninguna: C1/C2/C3/C5/C7 leen el aside y los enlaces siguen intactos, C17 (`:218-238`, `.lateral { position: static; height: auto }`) y los pares de contraste de `:55-68` (el selector `.lateral nav a` mantiene sus colores) tampoco se tocan. Cualquier otra prueba existente en rojo se detiene y se reporta, no se edita. (C2, C19)
  6. Verificación en el navegador (Browser pane, servidor de la interfaz levantado desde el worktree): a 375x812 en tema claro y en oscuro, la barra con cinco entradas sin desplazamiento, Más que abre la hoja, Escape y el botón Cerrar que la cierran y elegir una vista que navega y cierra; en escritorio (≥768 px) menú lateral idéntico y sin Más; revisión con la hoja de SaiCloud como original; capturas en la sección `## Evidencia`. Después, `revisar_presentacion` sobre `index.html` sin hallazgos nuevos. (C14, C15, C16, C17)
  7. Contrato de entrega en `## Pruebas` (comandos, directorio, resultado esperado, validaciones manuales y entorno), `valmen secrets` y commit con `git commit -F`. Sin push.
- Impactos declarados: sincronización: ninguno, no hay datos sincronizados ni clientes con versión distinta (la interfaz se sirve estática); migración: ninguna; contenedores: ninguno, sin imagen ni publicación nueva.
- Tamaño previsto: unas 400 líneas (150 de producción: ~90 de CSS, ~30 de marcado, ~30 de JavaScript; 250 de pruebas), 19 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): `git revert` del commit de implementación; no hay datos ni esquema que revertir, y las pruebas vuelven al estado anterior con el mismo revert.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] A menos de 768 px la barra inferior muestra solo «Inicio, Tickets, Features, Corrida» más el botón Más
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C1" -->
- [x] La barra del celular no se desplaza en horizontal porque sus entradas reparten el ancho por igual
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C2" -->
- [x] Más es un botón con `aria-haspopup="dialog"`, `aria-controls="hoja-mas"` y `aria-expanded` que parte en `false`
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C3" -->
- [x] La hoja es un `<dialog>` con `aria-labelledby` que lista en orden «Portafolio, Agentes, Procesos, Estándares, Modelos, Proveedores, Proyecto» con las rutas del menú
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C4" -->
- [x] Al pulsar Más la hoja se abre como modal con el foco en su primera entrada
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C5" -->
- [x] Al cerrar la hoja el foco vuelve al botón Más con `aria-expanded` en `false`
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C6" -->
- [x] Elegir una vista de la hoja cierra la hoja al navegar a su ruta
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C7" -->
- [x] Las cuentas de «Agentes, Estándares» aparecen en la hoja con su número
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C8" -->
- [x] Con una vista de la hoja abierta la fila de esa vista lleva `aria-current="page"`
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C9" -->
- [x] La barra respeta `env(safe-area-inset-bottom)` con el `<meta viewport>` en `viewport-fit=cover`
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C10" -->
- [x] En escritorio el botón Más queda oculto con `display: none`
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C11" -->
- [x] Los estilos nuevos usan solo variables del tema, sin colores fijos
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C12" -->
- [x] Las entradas táctiles de la barra miden al menos 44 px de alto
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C13" -->
- [x] A 375x812 en tema claro la barra con su hoja se ven como en las referencias de SaiCloud
      <!-- verify: manual -->
- [x] A 375x812 en tema oscuro la barra con su hoja mantienen su contraste legible
      <!-- verify: manual -->
- [x] En escritorio el menú lateral se ve igual que antes del cambio
      <!-- verify: manual -->
- [x] `revisar_presentacion` no avisa de ningún color a mano nuevo en `index.html`
      <!-- verify: manual -->
- [x] Con `prefers-reduced-motion: reduce` la hoja se abre sin animación
      <!-- test: npx vitest run tests/barra-movil-mas.test.ts -t "C18" -->
- [x] Las pruebas del menú por grupos siguen en verde
      <!-- test: npx vitest run tests/menu-grupos.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, todo en `packages/server/web/index.html`:
- `viewport-fit=cover` en el `<meta viewport>`.
- Marcado: botón `#boton-mas` (con `#mas-pendiente`) al final de la navegación y `<dialog id="hoja-mas">` con cabecera, botón Cerrar y siete enlaces (`#hoja-mas-primera` en el primero, `hoja-cuenta-agentes` y `hoja-cuenta-estandares`).
- Estilos: base con `display: none` para `.mas` y `.hoja-mas`; en el bloque móvil la barra sin `overflow-x` ni `scroll-snap` y con `flex: 1 1 0`, las siete entradas secundarias ocultas, `.mas` y la hoja inferior (`.hoja-mas[open]`); `@keyframes hoja-mas-sube` y `prefers-reduced-motion` sin animación. Solo variables del tema.
- Script: `montarHojaMas()` (abrir con `showModal`, foco en la primera entrada, cierre por Cerrar, fondo, enlace, Escape y paso a escritorio); `ponerCuenta` también pinta la hoja y el punto de Más; `navegar` marca `#boton-mas` con `activa`.
- Desviación menor: un id (`hoja-mas-primera`) en el primer enlace para poder enfocarlo y comprobarlo con el DOM mínimo.
- Prueba existente cambiada a propósito, como declara el plan: `tests/vista-resumen-corrida.test.ts` POINT-002 (la barra deja de desplazarse). Sin otras pruebas existentes en rojo.
- `valmen ux review`: 0 colores fijos (EVIDENCE-001).
- Pendiente: la verificación en el navegador (criterios manuales) la hace otro subagente.

## Pruebas

Directorio: la raíz del repositorio (o del worktree `ticket-barra-movil-mas`). Entorno: Node 24, `npm install` hecho; no hace falta servidor para las pruebas automáticas.

Comandos y resultado esperado (todos en verde):
- `npx vitest run tests/barra-movil-mas.test.ts` — 15 pruebas (C1 a C13, C18 y C19).
- `npx vitest run tests/menu-grupos.test.ts` — el menú por grupos sin cambios.
- `npx vitest run tests/vista-resumen-corrida.test.ts` — con POINT-002 reescrita.

Archivos de prueba: `tests/barra-movil-mas.test.ts` (nuevo), `tests/vista-resumen-corrida.test.ts` (POINT-002). Limitación: el DOM mínimo no evalúa media queries ni emite `close`; estilos y marcado se leen como texto y el evento `close` se dispara a mano.

Validación manual (navegador, servidor de la interfaz levantado desde el worktree):
1. A 375x812, tema claro: la barra muestra Inicio, Tickets, Features, Corrida y Más, sin desplazarse en horizontal; Más abre la hoja con las siete vistas, el foco en Portafolio y el punto de Más si hay cuentas.
2. Escape, el botón Cerrar y un toque sobre el fondo cierran la hoja y devuelven el foco a Más; elegir una vista navega y la cierra; con una vista de la hoja abierta, Más y su fila quedan marcados.
3. Repetir en tema oscuro: contraste legible.
4. A 768 px o más: menú lateral idéntico y sin Más; con la hoja abierta, ensanchar la ventana la cierra.
5. Con movimiento reducido activado la hoja aparece sin animación.

- Resultado del PO: pasaron — «ya se ve la barra nueva, funciona bien» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:179379f22822e5b0406a689ad8802da3ec682666505f0373a122c22fec9feb7e",
    "environment": "iPhone del PO por Tailscale y navegador a 375x812 y escritorio, claro y oscuro",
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
    "po_confirmation": "Apruebo y cierra (Recomendado)",
    "not_covered": []
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "ux-review",
    "description": "Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de vista-corrida en verde: `npx vitest run`",
    "reference": "commit:de6a4a79ded9cfe9ee374fbe1d4af0acbcadf7b0",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "Navegador sobre main de6a4a79, 375x812, claro y oscuro: 5 entradas (Inicio, Tickets, Features, Corrida y Más), nav 375/375 sin desplazamiento, objetivos de 55 px, viewport-fit=cover y env(safe-area-inset-bottom) en la regla del nav. La hoja de Más tiene 7 vistas con icono, nombre, chevron y badge; el foco va al primer enlace, Escape la cierra y elegir navega y la cierra. Contraste mínimo 6.19:1. En escritorio el menú lateral no cambia",
    "reference": "commit:de6a4a79ded9cfe9ee374fbe1d4af0acbcadf7b0",
    "point_id": null,
    "affected_files": [
      "packages/server/web/index.html",
      "tests/barra-movil-mas.test.ts",
      "tests/vista-resumen-corrida.test.ts"
    ]
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "x-po-observa",
    "description": "El PO, en su iPhone por Tailscale, contra el servicio reiniciado con la interfaz nueva: «ya se ve la barra nueva, funciona bien».",
    "reference": "commit:a5402f14af7711741b82b647666cbbbbc34debc0",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "15 pruebas del ticket y la regresión en verde; suite 6461 en verde; navegador y prueba del PO en el iPhone",
    "reference": "worktree:sha256:179379f22822e5b0406a689ad8802da3ec682666505f0373a122c22fec9feb7e",
    "point_id": null,
    "affected_files": [
      "packages/server/web/index.html",
      "tests/barra-movil-mas.test.ts",
      "tests/vista-resumen-corrida.test.ts"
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
    "date": "2026-11-29",
    "technical_summary": "En el celular el nav muestra 5 entradas (Inicio, Tickets, Features, Corrida y Más); Más abre un dialog inferior con el resto de las vistas; viewport-fit=cover y env(safe-area-inset-bottom)",
    "functional_summary": "En el iPhone la barra queda con las 4 vistas principales y Más, sin desplazamiento horizontal y sin chocar con el gesto de inicio",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: cambio de interfaz"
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
    "source": "manual: sesión orquestadora de vista-corrida (Opus 5.5) con subagentes Sonnet 5.5; sirvió varios tickets, así que no se reparten números",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a1198b966d54f9c59",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 17 intervención(es) sobre el registro, 1 con fallo. 17 de 38 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 12 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 4505624 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 146080,
    "output_tokens": 28395,
    "total_tokens": 4680099,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a1198b966d54f9c59",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a4d77ffec54a4eebb",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 5 intervención(es) sobre el registro, 0 con fallo. 5 de 24 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 3 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 2715015 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 104220,
    "output_tokens": 28767,
    "total_tokens": 2848002,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a4d77ffec54a4eebb",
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
    "date": "2026-11-29",
    "at": "2026-11-30T00:00:54.582Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T00:00:56.109Z",
    "action": "design-references-updated",
    "actor": "cli",
    "details": "Referencias de diseño actualizadas: .valmen/features/vista-corrida/assets/referencia-mapa-agentes.jpg, .valmen/features/vista-corrida/assets/referencia-saicloud-tablero.png."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T00:00:56.898Z",
    "action": "design-references-updated",
    "actor": "cli",
    "details": "Referencias de diseño actualizadas: .valmen/features/vista-corrida/assets/referencia-mapa-agentes.jpg, .valmen/features/vista-corrida/assets/referencia-saicloud-tablero.png, .valmen/features/vista-corrida/assets/referencia-saicloud-menu-mas.png."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T00:05:12.639Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T00:07:54.386Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:5889b96450340fe8b6aaccce46cb1b98f040b1940f1e535a284ec48fd5e916e0\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261129-FEATURE-WEB-BARRA-MOVIL-MAS-20261129-analysis-2\",\"receiptStateHash\":\"sha256:a576c43e8fe61da2c4c6e5a1690b6e9696ab184ba04de56ae2b918411fbe0ee5\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T00:08:16.789Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T00:13:37.703Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:fb1edb9b4274e222a023470e05a59c4a73ab7230a9da87e1ca07840534a70add\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-WEB-BARRA-MOVIL-MAS-20261129-plan-2\",\"receiptStateHash\":\"sha256:491ae152822ac544f283c73d38c55f33c1b552a1d27dbab3c3b40fae0f3ba662\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T00:13:38.528Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:fb1edb9b4274e222a023470e05a59c4a73ab7230a9da87e1ca07840534a70add."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T00:13:38.528Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T00:13:53.603Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T00:16:28.551Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T00:16:58.823Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-30T00:17:11.998Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":545,\"borradas\":16,\"total\":561,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/web/index.html\",\"tests/barra-movil-mas.test.ts\",\"tests/vista-resumen-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-30T00:20:12.915Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-30T00:20:13.734Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-30T01:27:54.256Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-30T01:27:57.737Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-30T01:27:58.059Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-30T01:27:59.175Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-30T01:27:59.986Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:00.750Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:01.482Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Apruebo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-005\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:02.205Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:04.676Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:05.067Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:05.438Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:05.693Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-30T01:28:05.976Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
