---
schema_version: 2
id: FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129
title: Vista Corrida con tarjetas por feature y barra inferior en el celular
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

# FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129

## Solicitud original

Parte del sprint: La vista Corrida, pensada primero para el celular, muestra el resumen con barra inferior y en tema claro y oscuro. El panel explica cómo escribir desde lejos con un token que no se guarda en disco.
- R-VIS-001: La vista «Corrida» DEBE mostrar una tarjeta por feature en curso con sus cuatro contadores y la barra de tramos
- R-VIS-002: En pantallas angostas la navegación DEBE ir en una barra inferior y la vista NO DEBE usar tablas ni la escena de Agentes
- R-VIS-003: La vista DEBERÍA refrescarse sola y DEBE verse bien en tema claro y oscuro
Depende de: FEATURE-SERVER-RESUMEN-CORRIDA-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La vista «Corrida» DEBE mostrar una tarjeta por feature en curso con sus cuatro contadores y la barra de tramos En pantallas angostas la navegación DEBE ir en una barra inferior y la vista NO DEBE usar tablas ni la escena de Agentes La vista DEBERÍA refrescarse sola y DEBE verse bien en tema claro y oscuro
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la interfaz de Mission Control (`packages/server/web/index.html`, un solo archivo con CSS, marcado y módulo). Tres cambios: una vista nueva que pinta una tarjeta por feature en curso desde `GET /api/corrida/resumen` (ya integrado); la navegación del celular pasa de bloque apilado a barra inferior fija por debajo de 768 px; y esa vista se refresca sola y usa solo los tokens del tema (claro y oscuro). No toca el servidor ni el manejo del token de escritura en `localStorage` (`valmen.token`, `index.html:5047`, `:5077`), que es de SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129.
- Usuario o rol afectado: el PO, que mira la corrida desde el celular (Tailscale) y desde el escritorio.
- Comportamiento actual: no existe una vista de resumen por feature. `#/corrida` es un alias de `#/agentes` (`RUTAS_DE_AGENTES`, `index.html:14579`) y pinta `vistaCorrida` (`:11142`): la escena animada de Agentes (`montajeDeAgentes`, `cargarEscena`), tres paneles con tabla (`tablaDeAgentes`, `.corrida-agente` con `th`/`td`) y el detalle de la jornada. En pantallas angostas el menú lateral se apila encima del contenido en dos columnas (`@media (max-width: 767px)`, `index.html:499-522`): el contenido arranca después de la marca, el selector de proyecto, el perfil y los diez enlaces del menú.
- Comportamiento esperado: (1) «Corrida» muestra una tarjeta por feature con nombre, los cuatro contadores (pendientes, en curso, en pruebas del PO, cerrados), una barra de tramos (hechos, actual, por hacer), las sesiones vivas con modelo, el consumo del tramo, y debajo «Espera tu decisión» con `esperaAlPo`; el detalle por ticket queda enlazado a `#/feature/<slug>`. (2) Por debajo de 768 px la navegación va en una barra inferior fija y el contenido empieza arriba, sin desplazamiento horizontal; la vista no usa `<table>` ni carga la escena. (3) La vista se repinta sola y se ve bien en claro y oscuro.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es capacidad que falta, no un defecto. Lo comprobado leyendo el código: (a) el dato ya existe: `GET /api/corrida/resumen` (`packages/server/src/server.ts:1195-1213`) devuelve `ResumenDeCorrida { features: FeatureEnCurso[] }` (`packages/server/src/resumen-corrida.ts:60-97`) con `tramo {actual,total}`, `tickets {pendientes,enCurso,awaitingUserTests,cerrados}`, `sesiones[]`, `esperaAlPo[]`, `consumo {medido,restante}` y `aviso`; es solo lectura y sin token, y nada de la interfaz lo consume (`grep resumen` en `index.html` `grep corrida/resumen` sin coincidencias). (b) La única vista de la corrida es `vistaCorrida` (`index.html:11142-11304`), que arma escena, tablas y detalle: no sirve para el celular ni se puede reutilizar sin cargar la escena (`cargarEscena`, `:11166`). (c) La ruta `corrida` está atada a Agentes: `esRutaDeAgentes` (`:14580`), `TITULOS.corrida = "Agentes"` (`:14593`), la marca del menú (`:14807`), el refresco `programarRefrescoDeCorrida` (`:11313-11326`) y `marcarPendientes` (`:14634`). Las pruebas existentes lo fijan: `tests/vista-corrida.test.ts:200-208` exige que el menú no tenga `data-vista="corrida"` y que `#/corrida` pinte la misma vista que `#/agentes`. (d) En celular el CSS apila `.lateral` (`:499-522`) y deja el menú como cuadrícula de dos columnas en el flujo normal: no hay barra inferior, y `:root`/`@media (prefers-color-scheme: light)` (`:56-135`) ya ofrecen todos los tokens necesarios (`--panel`, `--borde`, `--acento`, `--ok`, `--alerta`, `--tenue`, `--barra`…), con tema por preferencia del sistema y sin selector manual.
- Hipótesis pendientes: (H1) `.lateral` está dentro de `body.armazon` con `grid`; hacerlo `position: fixed` solo en `nav` dentro de un `aside` estático funciona si ningún ancestro tiene `transform`; se confirma en el navegador a 375x812. (H2) Diez entradas no caben en una barra de 375 px: se resuelve con las cinco principales visibles (Inicio, Tickets, Corrida, Agentes, Procesos) y el resto con desplazamiento horizontal de la propia barra; se confirma al verlo. (H3) El selector de proyecto y el perfil deben seguir accesibles en celular: se conservan en una franja superior compacta; se confirma que el contenido «empieza arriba».
- Consumidores afectados: el menú (`index.html:4949-4982`) gana una entrada y `tests/menu-grupos.test.ts:73-79` (grupo «En vivo» exacto) cambia a propósito; `tests/vista-corrida.test.ts:200-208` y `tests/vista-corrida-jornada-vigente.test.ts:162` NO cambian porque `#/corrida` sigue siendo alias de Agentes (la vista nueva usa otra ruta, ver decisión); `tests/vista-marco-responsivo.test.ts`, `tests/inicio-decisiones.test.ts:359` (`.inicio-columnas`), `tests/vista-cambiar-perfil.test.ts:300` y `tests/vista-modelos-ajustes.test.ts:295` leen el bloque `@media (max-width: 767px)` y deben seguir en verde; `tests/tema-tokens.test.ts` y `revisar_presentacion` vigilan colores fijos. `packages/server/src/resumen-corrida.ts` y `server.ts` no se tocan.
- Archivos y flujo investigados: `packages/server/web/index.html` (CSS `:56-135` tokens, `:499-522` móvil, `:2250-2275` `.tarjetas`/`.tarjeta`, `:2943-2958` `.progreso`; marcado `:4932-4982` menú; módulo: `api` `:5032`, `el` `:5093`, `vistaCorrida` `:11142`, `puedeRefrescar` `:14455`, `conectarEventos` `:14494` que repinta con `navegar({conservarVista:true})`, `marcarTitulo` `:14603`, `navegar` `:14779-14850`); `packages/server/src/server.ts:1195`; `packages/server/src/resumen-corrida.ts`; `scripts/verificar-interfaz.mjs` (DOM mínimo sin media queries, con el que se prueban las vistas); `.valmen/features/vista-corrida/spec/v2-vista/spec.md`. Memoria: `valmen memory search` devolvió IMPROVEMENT-WEB-VISTA-MARCO-RESPONSIVO-20261008 (marco con tokens y celular) y FEATURE-WEB-VISTA-LIENZO-20261008 (refresco de 5 s); se reutiliza su patrón de refresco y de pruebas de CSS por lectura del HTML.
- Riesgos y compatibilidad: (1) enlaces guardados a `#/corrida` siguen llevando a Agentes (compatibilidad total). (2) Pasar el menú a barra inferior afecta a todas las vistas en celular: Inicio, Tickets, Modelos, etc.; el riesgo es que la barra tape el último contenido, así que `main` lleva `padding-bottom` con `env(safe-area-inset-bottom)`. (3) El resumen puede traer `features: []` (sin corrida) o `aviso` por feature: la vista debe mostrar el vacío y el aviso, y un error recuperable con «Reintentar». (4) Privacidad: el endpoint ya entrega solo metadatos de sesión; la vista no muestra texto de prompts. (5) Colores: solo tokens; nada de hex ni `rgb()` nuevos. (6) El refresco: se reutiliza `refrescoDeCorrida` y `puedeRefrescar` para no repintar bajo un diálogo; se cancela en `navegar`.
- Impactos de sync, migración, Docker o despliegue: ninguno; solo cambia un archivo estático servido por el servidor local (sin datos sincronizados, sin migración, sin contenedores). No toca despliegue ni seguridad.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador cascade (el plan toca código y cierra una transición); lo aprueba la política por defecto si da APPROVE (`valmen approve-by-authorization --stage plan`) y, si da REVIEW, el revisor; la persona ratifica la decisión D-001 con `valmen ratify` antes de cerrar.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/vista-resumen-corrida.test.ts` con `ejecutarInterfaz` (`scripts/verificar-interfaz.mjs`, hash `#/resumen`, respuesta falsa de `/api/corrida/resumen`) y lectura del HTML como texto: una prueba por regla pedida (C1 a C14) y una de regresión por comando tocado: el menú (grupos intactos salvo «En vivo», en `tests/menu-grupos.test.ts`, ya existente), `#/corrida` sigue pintando Agentes (`tests/vista-corrida.test.ts:207`, sin editarla) y el bloque móvil de las demás vistas (`tests/inicio-decisiones.test.ts:359`, `tests/vista-cambiar-perfil.test.ts:300`). Se observan en rojo antes de implementar. (C1 a C14)
  2. Menú: en `packages/server/web/index.html:4949-4982` agregar, en el grupo «En vivo» antes de «Agentes», `<a href="#/resumen" data-vista="resumen">` con rótulo «Corrida» y un icono SVG propio; en `TITULOS` (`:14593`) añadir `resumen: "Corrida"`. `RUTAS_DE_AGENTES` no cambia: `#/corrida` y `#/jornadas` siguen siendo Agentes (D-001). Cambio a propósito de una prueba existente: `tests/menu-grupos.test.ts:73-79` (el grupo «En vivo» pasa de [Agentes, Procesos] a [Corrida, Agentes, Procesos]) porque el pedido (R-VIS-002, barra inferior con las vistas principales) agrega la entrada; se cita aquí con ese motivo y no se toca ninguna otra prueba existente. (C12)
  3. Vista: en el módulo de `index.html`, junto a `vistaCorrida` (`:11142`), la función `vistaResumenCorrida()`: pide `GET /api/corrida/resumen` con `api` (`:5032`), usa `revisionVistaJornadas` y `sigueVigente` como `vistaCorrida` para no pintar una foto ajena, y pinta con `el` (`:5093`) una tarjeta `.res-tarjeta` por feature: nombre con enlace a `#/feature/<slug>`, cuatro contadores (pendientes, en curso, en pruebas del PO, cerrados) en `.res-contadores`, barra `.res-tramos` con un segmento por tramo (`hecho`, `actual`, `falta`) y el texto «Tramo N de M», sesiones vivas (agente, modelo, estado, sin tabla) y consumo del tramo (tokens medidos de entrada y salida y lo que resta), y el `aviso` de la feature si lo trae. Debajo, la sección «Espera tu decisión» con `esperaAlPo` (tipo, ticket enlazado a `#/ticket/<id>`, acción). Estados: cargando, vacío («No hay features en curso»), y error recuperable con botón «Reintentar» que conserva la pantalla. Sin `<table>`, sin `cargarEscena` ni `montajeDeAgentes`. Cableado en `navegar` (`:14779`): rama `nombre === "resumen"`, marca del enlace activo `data-vista="resumen"` y el desmontaje de la escena que ya hace para toda ruta que no es de Agentes. (C1 a C9, C11)
  4. Refresco: `programarRefrescoDeResumen()` copia el patrón de `programarRefrescoDeCorrida` (`:11313`): reutiliza `refrescoDeCorrida`, `REFRESCO_DE_CORRIDA_MS` y `puedeRefrescar` (`:14455`), no repinta bajo un diálogo ni con un campo en foco, y se cancela en `navegar`. Los eventos del servidor ya llaman a `navegar({conservarVista:true})` (`conectarEventos`, `:14494`), así que un ticket que cambia de estado repinta sin recargar. (C13)
  5. CSS: bloque `res-*` con solo variables del tema (`--panel`, `--panel-alto`, `--borde`, `--acento`, `--ok`, `--alerta`, `--tenue`, `--texto`, `--radio`), sin hex ni `rgb()`; barra de tramos con `--ok` hechos, `--acento` actual y `--borde` por hacer. Dentro del `@media (max-width: 767px)` existente (`:499-522`): `.lateral nav` pasa a `position: fixed; inset: auto 0 0 0` con una fila de enlaces de icono y rótulo corto, fondo `--barra` con borde superior `--borde`, desplazamiento horizontal propio y `padding-bottom: env(safe-area-inset-bottom)`; se ocultan los rótulos de grupo; el `aside` queda como franja superior compacta (marca, proyecto, perfil) para que el contenido empiece arriba; `main` lleva `padding-bottom` para no quedar tapado; `.res-*` en una sola columna y `body` sin desplazamiento horizontal. No cambia ninguna regla fuera del bloque móvil salvo las nuevas. (C10, C14, C15, C16)
  6. Verificación en el navegador, obligatoria porque el ticket toca pantallas y el DOM mínimo de las pruebas no evalúa media queries: servidor local (`preview_start`), `resize_window` a 375x812 (preset móvil), recorrer `#/resumen`, `#/inicio`, `#/tickets` y `#/agentes` en tema claro y en tema oscuro (`colorScheme` light y dark), comprobando barra inferior fija, contenido que empieza arriba, ningún desplazamiento horizontal (`document.documentElement.scrollWidth <= 375`), contraste legible de la barra y de la barra de tramos, y el refresco al cambiar un ticket de estado. Restablecer el viewport a desktop al terminar. Registrar capturas y pasos como evidencia del ticket. (C15, C16)
  7. `revisar_presentacion` (MCP) o `valmen ux review --id FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129` sobre `packages/server/web/index.html`: sin colores a mano; un color legítimo se marca con `valmen:allow-color` y su motivo. `valmen secrets` antes de commitear. (C14)
  8. Entrega: sección `## Pruebas` con los comandos exactos, directorio (raíz del repositorio), resultado esperado, el recorrido manual del paso 6 y el requisito de ambiente (servidor local con un proyecto con delegación abierta o jornada vigente); criterios verificados con `- [x]`; transición a `awaiting_user_tests` y alto para el PO. El manejo del token en `localStorage` no se toca (es de SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129).
- Impactos declarados:
  - Sincronización: ninguno; no hay datos sincronizados ni clientes con versión previa: la vista lee un endpoint ya integrado y el archivo estático se sirve con el servidor, de modo que un cliente con el HTML anterior solo no ve la entrada nueva.
  - Migración: ninguna; no hay orden de aplicación ni reversión de datos.
  - Contenedores: ninguno; no cambia la imagen ni su publicación.
- Tamaño previsto: unas 650 líneas (unas 300 de producción en `index.html`: 130 de CSS, 160 de JS y marcado; unas 350 de pruebas), 16 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit de la rama `valmen/ticket-vista-corrida-celular` devuelve `index.html` y `tests/menu-grupos.test.ts` al estado anterior; sin datos que deshacer ni migración. Parcial: quitar la entrada del menú y la rama `#/resumen` de `navegar` desactiva la vista sin tocar la barra inferior.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: La vista `#/resumen` pinta una tarjeta por cada feature del resumen, con su nombre enlazado a `#/feature/<slug>`
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C2: Cada tarjeta muestra los cuatro contadores: pendientes, en curso, en pruebas del PO, cerrados
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C3: Cada tarjeta muestra la barra de tramos con un segmento por tramo marcado según su avance
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C4: Cada tarjeta muestra el texto «Tramo N de M» del tramo actual
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C5: Cada tarjeta lista las sesiones vivas con su modelo
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C6: Cada tarjeta muestra el consumo medido del tramo
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C7: Bajo las tarjetas, «Espera tu decisión» lista cada elemento de `esperaAlPo` con su ticket enlazado
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C8: Sin features en curso la vista dice «No hay features en curso» sin pintar tarjetas
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C9: Si el endpoint falla, la vista muestra el error con un botón «Reintentar» que vuelve a pedir el resumen
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C10: Por debajo de 768 px el CSS fija la navegación en una barra inferior con `position: fixed` anclada abajo
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C11: La vista no crea tablas ni monta la escena de Agentes
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C12: El menú tiene la entrada «Corrida» hacia `#/resumen` en «En vivo» mientras `#/corrida` sigue pintando Agentes
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts tests/menu-grupos.test.ts tests/vista-corrida.test.ts -->
- [x] C13: La vista se repinta sola cada pocos segundos mientras está abierta
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts -->
- [x] C14: Los estilos nuevos usan solo variables del tema, sin colores fijos
      <!-- test: npx vitest run tests/vista-resumen-corrida.test.ts tests/tema-tokens.test.ts -->
- [x] C15: En el navegador a 375x812 en tema claro, la navegación está abajo con el contenido arriba, sin desplazamiento horizontal
      <!-- verify: manual -->
- [x] C16: En el navegador a 375x812 en tema oscuro, la vista conserva contraste legible
      <!-- verify: manual -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "La barra inferior tapa el final del contenido",
    "status": "closed",
    "severity": "low",
    "actual": "main tiene padding-bottom de 56 px y la barra mide 61 px (de y=751 a 812); el último hijo de main termina en y=756, y en #/tickets una celda llega a 755",
    "expected": "padding-bottom de main mayor o igual a la altura de la barra, más env(safe-area-inset-bottom), para que nada quede bajo la barra",
    "evidence": [
      "EVIDENCE-006"
    ],
    "affected_files": [
      "packages/server/web/index.html"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
    "title": "La barra inferior no cabe en 375 px",
    "status": "closed",
    "severity": "low",
    "actual": "A 375 px la entrada «Agentes» queda cortada a la derecha",
    "expected": "Las entradas caben en 375 px, o el desplazamiento horizontal se nota (sin cortes a media entrada)",
    "evidence": [],
    "affected_files": [
      "packages/server/web/index.html"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-003",
    "title": "En el celular el contenido no empieza arriba",
    "status": "closed",
    "severity": "normal",
    "actual": "A 375x812, en tema claro y oscuro, el primer hijo de main en #/resumen queda en y=334: hay unos 300 px de cabecera (proyecto, perfil, «Pedir un cambio», «actualizado»)",
    "expected": "La franja superior queda compacta (marca, proyecto, perfil) y el contenido empieza cerca del borde superior, como dice el paso 5 del plan (C15)",
    "evidence": [],
    "affected_files": [
      "packages/server/web/index.html"
    ],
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

- `packages/server/web/index.html`: entrada «Corrida» (`#/resumen`) en «En vivo» antes de «Agentes»; `TITULOS.resumen`; rama `nombre === "resumen"` en `navegar`; bloque `Resumen de la corrida` con `tarjetaDeResumen`, `vistaResumenCorrida` (cargando/vacío/error con «Reintentar») y `programarRefrescoDeResumen` (reutiliza `refrescoDeCorrida`, `REFRESCO_DE_CORRIDA_MS`, `puedeRefrescar`); CSS `.res-*` con solo variables del tema; en `@media (max-width: 767px)`, `.lateral nav` pasa a barra inferior fija con `env(safe-area-inset-bottom)`, el `aside` queda como franja superior y `main` lleva `padding-bottom`.
- `tests/vista-resumen-corrida.test.ts` (nuevo, 14 pruebas, una por C1-C14; vistas por `ejecutarInterfaz`, CSS por lectura del HTML). Vistas en rojo antes de implementar (14 fallos), luego en verde.
- Cambio a propósito de una prueba existente, declarado en el plan (paso 2): `tests/menu-grupos.test.ts:73-79`, el grupo «En vivo» pasa de [Agentes, Procesos] a [Corrida, Agentes, Procesos] porque R-VIS-002 agrega la entrada. Ninguna otra prueba existente se tocó.
- `valmen ux review`: 0 colores fijos (EVIDENCE-001).
- No se hizo la verificación en el navegador (C15, C16): queda para el subagente de verificación.

## Pruebas

Directorio de ejecución: raíz del repositorio (o del worktree).

Comandos y resultado esperado (todo en verde):

1. `npx vitest run tests/vista-resumen-corrida.test.ts` — 14 pruebas (C1-C14).
2. `npx vitest run tests/menu-grupos.test.ts tests/vista-corrida.test.ts tests/tema-tokens.test.ts tests/inicio-decisiones.test.ts tests/vista-cambiar-perfil.test.ts tests/vista-modelos-ajustes.test.ts tests/vista-marco-responsivo.test.ts tests/vista-corrida-jornada-vigente.test.ts` — regresión (166 pruebas).
3. `valmen ux review --id FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129` — 0 colores fijos.

Validación manual (C15, C16), en el navegador con un servidor local sobre un proyecto con delegación abierta o jornada vigente, viewport 375x812 (`resize_window` preset móvil), en tema claro y luego oscuro (`colorScheme` light y dark):

1. Abrir `#/resumen`: tarjetas por feature con contadores, barra de tramos «Tramo N de M», sesiones, consumo y «Espera tu decisión».
2. La barra de navegación está fija abajo (desplazable en horizontal por sí sola), el contenido empieza arriba bajo la franja compacta (marca, proyecto, perfil) y nada queda tapado al final de la página.
3. `document.documentElement.scrollWidth <= 375` en `#/resumen`, `#/inicio`, `#/tickets` y `#/agentes`.
4. Contraste legible de la barra, la entrada activa, la barra de tramos y las tarjetas en ambos temas.
5. Cambiar un ticket de estado: la vista se repinta sola (hasta 5 s) sin recargar.
6. Restablecer el viewport a desktop al terminar.

Requisito de ambiente: servidor local de Mission Control (`valmen serve`) con un proyecto con delegación abierta o jornada vigente.

- Resultado del PO: falló — «Sí, falló: corrige (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

- Resultado del PO: pasaron — «prueba y cierra los que puedas» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:fa06c877a735e12e9fa3caedd63336fc21b8d3e3260a16dbf3fd78df59fe7395",
    "environment": "local: Mission Control en 127.0.0.1:4181, viewport 375x812, claro y oscuro",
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
      "C15: el contenido empieza en y=334 (POINT-003); la barra tapa 4-5 px del final (POINT-001); la entrada «Agentes» queda cortada a 375 px (POINT-002)"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:0c050d5c623768be5efb7c372791a11d9ba8272a412f50fc74e6ad6ee33619c4",
    "environment": "local: checkout principal 585c1bb5, Node 24; servidor en 100.87.144.45 (Tailscale) y navegador a 375x812",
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
    "po_confirmation": "prueba y cierra los que puedas",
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
    "description": "Suite del sprint S2 de vista-corrida en verde: `npx vitest run`",
    "reference": "commit:2eb027bc94415a0dab8d95473bea46b240c7d608",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "ux-review",
    "description": "Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E de la feature sobre main: (1) valmen serve --host 100.87.144.45 (tailscale ip -4): escucha solo en esa IP (lsof), GET /api/corrida/resumen sin token devuelve 200 con JSON por feature y POST sin token devuelve 401; (2) con VALMEN_TOKEN el CLI integrado no imprime el token (0 apariciones en la salida); (3) en el navegador a 375x812, en claro y oscuro, #/resumen, #/inicio, #/tickets y #/agentes sin desplazamiento horizontal, barra inferior fija, padding 78 px contra una barra de 62, contenido en y=163 y contraste de 6.4:1 o más; (4) la app ValmenServices no se compiló porque falta Xcode: queda para el PO.",
    "reference": "commit:e05552f8b5dde3563eb20c419a65c1ed2697239b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "x-qa-cli",
    "description": "QA por CLI del orquestador, autorizada por el PO («prueba y cierra los que puedas»): los 3 comandos test: dieron rc=0. C15 y C16 los verificó en el navegador un subagente Sonnet a 375x812, en claro y oscuro, después de los puntos: scrollWidth 375 en las 4 rutas, nav fijo de 750 a 812, padding-bottom 78 contra una barra de 62, contenido en y=163 y contraste de 6.43:1 o más",
    "reference": "commit:585c1bb5c4aa71fbe7249a7c73b58b122fff40ef",
    "point_id": null,
    "affected_files": [
      "packages/server/web/index.html",
      "tests/vista-resumen-corrida.test.ts",
      "tests/menu-grupos.test.ts"
    ]
  },
  {
    "id": "EVIDENCE-006",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "3 comandos test: con rc=0; C15 y C16 verificados en el navegador; 3 puntos con retest aprobado; suite completa en verde en S2",
    "reference": "worktree:sha256:0c050d5c623768be5efb7c372791a11d9ba8272a412f50fc74e6ad6ee33619c4",
    "point_id": "POINT-001"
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
    "po_confirmation": "prueba y cierra los que puedas"
  },
  {
    "id": "RETEST-002",
    "date": "2026-11-29",
    "point_id": "POINT-002",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "prueba y cierra los que puedas"
  },
  {
    "id": "RETEST-003",
    "date": "2026-11-29",
    "point_id": "POINT-003",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "prueba y cierra los que puedas"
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
    "technical_summary": "Vista #/resumen en packages/server/web/index.html con tarjetas .res-* usando solo variables del tema; en el celular, barra de navegación inferior fija con área segura, franja superior compacta y padding de main calculado",
    "functional_summary": "El PO ve desde el celular, en una pantalla, cada feature en curso con su tramo, sus contadores y lo que espera su decisión; la navegación queda abajo",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: cambio de interfaz sin migración"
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
    "source": "manual: sesión orquestadora de la corrida vista-corrida (Opus 5.5) con subagentes Sonnet 5.5 y Opus 5.5; sirvió los 4 tickets de la feature, así que no se reparten números",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 4 tickets (SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129 ×46, FEATURE-SERVER-RESUMEN-CORRIDA-20261129 ×29, FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129 ×29, SECURITY-WEB-TOKEN-SOLO-MEMORIA-PESTANA-20261129 ×4), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 35975065 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: vista-corrida\".",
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
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-ae7c0fd4197097f09",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 18 intervención(es) sobre el registro, 3 con fallo. 18 de 46 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 7 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 5811694 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 126028,
    "output_tokens": 25870,
    "total_tokens": 5963592,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-ae7c0fd4197097f09",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a6a452274061dbb03",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 6 intervención(es) sobre el registro, 0 con fallo. 6 de 24 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 3 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 2616265 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 107311,
    "output_tokens": 24348,
    "total_tokens": 2747924,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a6a452274061dbb03",
    "confidence": "high",
    "id": "CONSUMO-004"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-ab914320f5dd79b1c",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 5 intervención(es) sobre el registro, 0 con fallo. 5 de 25 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 2 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 2331025 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 68022,
    "output_tokens": 11073,
    "total_tokens": 2410120,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-ab914320f5dd79b1c",
    "confidence": "high",
    "id": "CONSUMO-005"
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
    "at": "2026-11-29T15:52:20.549Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T21:51:08.636Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T21:52:07.741Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Con qué ruta se publica la vista nueva de resumen, si #/corrida ya es alias de Agentes?\",\"eleccion\":\"Ruta #/resumen (data-vista=resumen), entrada «Corrida» en el grupo En vivo; #/corrida y #/jornadas siguen como alias de Agentes\",\"alternativas\":[\"Tomar #/corrida y cambiar tests/vista-corrida.test.ts (obliga a editar pruebas existentes); ruta #/corrida-resumen\"],\"criterio\":\"Conservador y reversible: no rompe enlaces guardados ni pruebas existentes que fijan el alias (una prueba en verde no se edita)\",\"fuente\":\"tests/vista-corrida.test.ts:200-208; packages/server/web/index.html:14579\",\"reversion\":\"Quitar la entrada del menú y la rama de navegar para #/resumen; no hay datos ni migración\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T21:52:10.212Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261129-FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129-analysis-1\",\"receiptStateHash\":\"sha256:57102a3a701a04117a6f1bfbe6ad28fa4e469098e4bc72daf5f95cf0488b7a5f\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T21:52:54.519Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T21:55:49.436Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:40e2b3923425cb858897a05cd1750ceefb327149e1090d6ad0383f0f7eca4230\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129-plan-1\",\"receiptStateHash\":\"sha256:dfbe5d4c69e48e0eadd5df62546e8c9d97bec1aef06afd79f4b06bc73bd6a251\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T21:56:08.303Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:40e2b3923425cb858897a05cd1750ceefb327149e1090d6ad0383f0f7eca4230."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T21:56:08.303Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T21:56:11.920Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T21:58:50.340Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T21:59:11.022Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T21:59:28.974Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":636,\"borradas\":5,\"total\":641,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/web/index.html\",\"tests/menu-grupos.test.ts\",\"tests/vista-resumen-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T22:02:15.468Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T22:02:44.658Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T22:02:45.538Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T22:02:54.401Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T22:04:32.318Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T22:04:32.689Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T22:04:43.767Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T22:04:44.585Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T22:04:51.190Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T22:04:51.910Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:35.592Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:54.111Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:54.568Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:55.010Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:55.461Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:55.900Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:56.339Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:56.779Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:57.221Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:57.658Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-29T22:06:58.268Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-29T22:07:16.530Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":94,\"borradas\":9,\"total\":103,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/web/index.html\",\"tests/vista-resumen-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:36.888Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:12.380Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:21.984Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:22.299Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:24.514Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:34.670Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:35.414Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:36.333Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-003 para POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:37.204Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:39.379Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:46.383Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:09.482Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-004\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:12.462Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-048",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:12.863Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-049",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:13.258Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-050",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:13.560Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-051",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:13.858Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-052",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:14.106Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-053",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:42.281Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-054",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:43.071Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-055",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:43.864Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-056",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:46.254Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
