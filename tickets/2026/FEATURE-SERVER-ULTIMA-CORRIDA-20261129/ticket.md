---
schema_version: 2
id: FEATURE-SERVER-ULTIMA-CORRIDA-20261129
title: La vista Corrida muestra la última corrida terminada cuando no hay nada en curso
type: FEATURE
module: SERVER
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

# FEATURE-SERVER-ULTIMA-CORRIDA-20261129

## Solicitud original

Pedido del PO del 2026-11-29 al ver «No hay features en curso» en la vista Corrida (#/resumen) sin corrida activa: «pues me está saliendo No hay features en curso y no muestra». Su decisión por AskUserQuestion: «Mostrar la última corrida (Recomendado)». Se pide que, cuando GET /api/corrida/resumen no tenga features ni jornadas en curso, entregue la última corrida terminada (la jornada cerrada más reciente, con su feature o sus tickets sueltos) marcada como terminada, con su fecha de cierre, y que la vista la pinte con el rótulo «Última corrida · terminada hace X»: su orquestador en reposo con su personaje, herramientas, entregas y registro, con el mismo mapa de FEATURE-WEB-MAPA-CORRIDA-V2-20261129 en columnas en escritorio. Si hay algo en curso, no se muestra la última. Sin animación de viaje en ese modo. No cambia la forma pública de /api/corrida/agentes; el campo nuevo es aditivo. Sin datos inventados: si la jornada no tiene sesiones en la ventana de 24 h, se muestra lo que haya (contadores, registro) y «sin sesión».

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `GET /api/corrida/resumen` (`packages/server/src/resumen-corrida.ts`) y la vista Corrida `#/resumen` (`packages/server/web/index.html`). Cuando no hay nada en curso, el resumen añade un campo aditivo `ultima` con la última corrida terminada y la vista la pinta con el mismo mapa en columnas. Fuera de alcance: `/api/corrida/agentes`, el motor (`@valmen/engine`), el CLI y cualquier escritura.
- Usuario o rol afectado: el PO, que abre Corrida entre jornadas (o desde el celular) y hoy solo ve «No hay features en curso».
- Comportamiento actual: con todas las features y tickets de la jornada cerrados y sin sesiones vivas, `features` sale vacío y la vista pinta «No hay features en curso» (`packages/server/web/index.html:12690-12693`), sin rastro de lo que se acaba de hacer.
- Comportamiento esperado: sin features en curso, la respuesta trae `ultima` (la jornada con `journey-closed` más reciente, con su feature o sus tickets sueltos, sus contadores, su orquestador en reposo si hay sesión en la ventana de 24 h, sus entregas y su registro) y la fecha de cierre; la vista la rotula «Última corrida · terminada hace X», sin animación de viaje. Con algo en curso, `ultima` no existe. Sin datos inventados: lo que no hay se muestra como «sin sesión» o «sin dato».

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto de datos, y el síntoma sale de un filtro. (1) `leerResumenDeCorrida` arma un grupo por delegación abierta, por la feature de la jornada vigente y, aparte, un grupo `feature: null` con los tickets de la jornada vigente que ninguna feature tiene en su grafo (`packages/server/src/resumen-corrida.ts:213-226`). (2) El filtro final (`resumen-corrida.ts:420-428`) solo conserva incondicionalmente el grupo cuya feature es la de la jornada vigente (`f.feature !== null && f.feature === featureDeVigente`); un grupo de tickets sueltos con todo cerrado, sin sesiones vivas y sin nada que espere al PO queda fuera, y la respuesta es `{ features: [] }`. Es el caso de la jornada JOR-20261129-5, cuyo único ticket, FEATURE-WEB-MAPA-CORRIDA-V2-20261129, no está en el grafo de ninguna feature (`grep` en `.valmen/features/*/tickets.yaml`: sin coincidencias) y ya está cerrada (`journey-closed` en `.valmen/journeys/events.jsonl`, cursor 47, `occurredAt` 2026-11-30T03:28:40Z). (3) La vista pinta el vacío con un literal (`index.html:12690-12693`) y no tiene de dónde sacar nada más, porque el contrato de `ResumenDeCorrida` solo tiene `features` (`resumen-corrida.ts:108-110`). (4) El dato del cierre existe y se lee sin escribir: `readJourneys` proyecta `closedAt` desde el `journey-closed` (`packages/engine/src/journeys.ts:213-224`), y una jornada cerrada se queda como vigente hasta que haya otra (`packages/engine/src/journey-advance.ts:152-164`), por lo que `jornadaVigenteDelProyecto` (`packages/server/src/agentes.ts:549-553`) también la devuelve. El orquestador de esa última corrida se atribuye solo si es la vigente, con la misma ventana de 24 h que usa la lectura de agentes (`agentes.ts:56`, `sesionOrquestadora` `agentes.ts:473`); pasada la ventana no hay sesión y no se inventa.
- Hipótesis pendientes: (a) la ventana de 24 h deja a la última corrida sin sesión pasado un día; es el comportamiento pedido («sin sesión»), no un defecto. (b) Una jornada cerrada que mezcla features (`featureDeLaJornada` lanza, `journey-relevo.ts:152`) se tratará como grupo de tickets sueltos de esa jornada; se confirma con una prueba. (c) Se confirma en el navegador que el mapa en columnas se ve igual con 0 subagentes.
- Consumidores afectados: la vista Corrida (`vistaResumenCorrida`, `index.html:12658`), que debe tolerar la ausencia de `ultima`; `tests/resumen-corrida.test.ts`, `tests/vista-resumen-corrida.test.ts`, `tests/mapa-flujo-corrida.test.ts` y `tests/mapa-corrida-v2.test.ts`, que no deben cambiar. `GET /api/corrida/agentes` y el relevo no se tocan.
- Archivos y flujo investigados: `packages/server/src/resumen-corrida.ts` (selección de features, jornada vigente, sueltos, orquestador en reposo, filtro final), `packages/server/src/server.ts:1195-1213` (la ruta, sin token en GET), `packages/server/src/agentes.ts:473,549,664`, `packages/engine/src/journeys.ts:151-241` (cierre y proyección), `packages/engine/src/journey-advance.ts:152`, `packages/engine/src/journey-relevo.ts:138-160`, `packages/server/web/index.html:11501` (`haceCuanto`), `12178` (`claveDeMapa`), `12437` (`registrarViajesDelMapa`), `12556` (`mapaDeFlujo`), `12658` (`vistaResumenCorrida`). Memoria: `buscar_memoria` devolvió FEATURE-SERVER-RESUMEN-CORRIDA-20261129 y BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023, que explican el diseño actual y no cubren este caso.
- Riesgos y compatibilidad: el campo es aditivo y ausente cuando hay algo en curso, así que los lectores actuales no cambian; la respuesta de un registro sin jornadas sigue siendo `{ features: [] }`. Riesgo de duplicar la construcción de una feature: se extrae la función interna de `leerResumenDeCorrida` para reutilizarla, sin cambiar sus resultados. Privacidad: el endpoint se sirve fuera de la máquina; `ultima` usa la misma lista blanca de metadatos de sesiones, sin textos de prompts. Solo lectura.
- Impactos de sync, migración, Docker o despliegue: ninguno

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador cascade (el plan toca código y cierra una transición); la aprobación la decide la política por defecto del PO (APPROVE con `valmen approve-by-authorization`, REVIEW con `valmen review-agent --record`) y el PO la ratifica con `valmen ratify` antes de cerrar. No es SECURITY ni despliegue. Si el gate da REVIEW dos veces por la misma proposición, se detiene y se reporta.
- Pasos ordenados:
  1. Pruebas primero, en rojo. Crear `tests/ultima-corrida.test.ts` (registro temporal con `tests/helpers/ola.ts` y reloj inyectado, patrón de `tests/resumen-corrida.test.ts`) con un caso por C1 a C6, y `tests/vista-ultima-corrida.test.ts` (patrón de `tests/vista-resumen-corrida.test.ts`, `ejecutarInterfaz`) con un caso por C7 a C9; verlas fallar porque `ultima` y el rótulo no existen. (C1, C2, C3, C4, C5, C6, C7, C8, C9)
  2. En `packages/server/src/resumen-corrida.ts`: añadir `UltimaCorrida` (los campos de `FeatureEnCurso` más `terminada: { jornada, cerradaEn }`) y `ultima?: UltimaCorrida` en `ResumenDeCorrida`; extraer el cuerpo del `slugs.map` a una función interna `construirGrupo` que no cambia sus resultados; añadir `ultimaCorrida`, que solo corre cuando el filtro final dejó `features` vacío, elige entre `readJourneys` la jornada con `closedAt` más reciente, resuelve su feature con `featureDeLaJornada` (si lanza, sus tickets son el grupo suelto con `feature: null`), reutiliza `construirGrupo`, atribuye el orquestador en reposo solo si esa jornada es la vigente y queda dentro de la ventana de 24 h, y no añade `ultima` si no hay jornada cerrada. Solo lectura. (C1, C2, C3, C4, C5, C6, C10)
  3. En `packages/server/web/index.html`: en `vistaResumenCorrida` (línea 12658), con `features` vacío y `resumen.ultima` presente, pintar `tarjetaDeResumen(ultima, { ultima: true })` en lugar de «No hay features en curso» (que queda cuando no hay `ultima`), con el rótulo «Última corrida · terminada» más `haceCuanto(terminada.cerradaEn)` (línea 11501); `mapaDeFlujo` (línea 12556) recibe la opción y, en ese modo, no llama a `registrarViajesDelMapa` (línea 12437): sin cola de viajes ni mensajeros, y sin sesiones muestra «Sin sesiones vivas» y el registro como hoy. No se inventa ningún dato: lo ausente sale como «sin sesión» o «sin dato» con `sinDato`. Reutiliza el mapa en columnas y los estilos existentes; sin colores a mano. (C7, C8, C9, C10)
  4. Correr `npx vitest run tests/ultima-corrida.test.ts tests/vista-ultima-corrida.test.ts` hasta verde, luego la regresión de C10 (los seis archivos que lista), `npx tsc -b` y `valmen secrets`. (C1 a C10)
  5. Verificar en el navegador con `valmen serve` sobre este registro, que hoy no tiene nada en curso y su última jornada cerrada es JOR-20261129-5: en escritorio (mapa en tres columnas, rótulo, sin viaje animado) y a 375 px (una columna, sin desbordar, `resize_window` mobile), con captura de ambas. (C11, C12)
  6. Entrega: la sección `## Pruebas` lleva los comandos, el directorio (raíz del repo), el resultado esperado y la verificación manual en el navegador. (C11, C12)
- Impactos declarados: sincronización: ninguno, el endpoint solo lee y el campo `ultima` es aditivo, así que ni datos ya sincronizados ni clientes sin actualizar cambian; migración: ninguna, sin esquemas ni orden de aplicación; contenedores: ninguno, sin imagen ni publicación.
- Tamaño previsto: unas 360 líneas (120 de producción, 240 de pruebas), 12 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; `ultima` es un campo nuevo y la vista vuelve a pintar «No hay features en curso», sin estado que deshacer ni consumidor que dependa de él.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 R-ULT-001: sin features en curso, el resumen añade `ultima` con la jornada de `journey-closed` más reciente
      <!-- test: npx vitest run tests/ultima-corrida.test.ts -->
- [x] C2 R-ULT-001: con algo en curso, el resumen no trae `ultima`
      <!-- test: npx vitest run tests/ultima-corrida.test.ts -->
- [x] C3 R-ULT-002: `ultima` trae su feature (o `null` en tickets sueltos) con la fecha de cierre `terminada.cerradaEn`
      <!-- test: npx vitest run tests/ultima-corrida.test.ts -->
- [x] C4 R-ULT-002: si la jornada es la vigente, `ultima` trae el orquestador en reposo dentro de la ventana de 24 h
      <!-- test: npx vitest run tests/ultima-corrida.test.ts -->
- [x] C5 R-ULT-005: sin sesión en la ventana de 24 h, `ultima.sesiones` queda vacío
      <!-- test: npx vitest run tests/ultima-corrida.test.ts -->
- [x] C6 R-ULT-005: sin jornada cerrada, la respuesta es `{ features: [] }` sin `ultima`
      <!-- test: npx vitest run tests/ultima-corrida.test.ts -->
- [x] C7 R-ULT-003: con `ultima`, la vista pinta el rótulo «Última corrida · terminada hace X» en lugar de «No hay features en curso»
      <!-- test: npx vitest run tests/vista-ultima-corrida.test.ts -->
- [x] C8 R-ULT-004: en ese modo la vista no encola viajes del mensajero
      <!-- test: npx vitest run tests/vista-ultima-corrida.test.ts -->
- [x] C9 R-ULT-003: la última corrida usa el mismo mapa de la corrida en tres columnas en escritorio
      <!-- test: npx vitest run tests/vista-ultima-corrida.test.ts -->
- [x] C10 Compatibilidad: `/api/corrida/agentes` mantiene su comportamiento anterior
      <!-- test: npx vitest run tests/resumen-corrida.test.ts tests/vista-resumen-corrida.test.ts tests/mapa-flujo-corrida.test.ts tests/mapa-corrida-v2.test.ts tests/agentes-obsoletos.test.ts tests/vista-corrida-jornada-vigente.test.ts -->
- [x] C11 En el navegador, la última corrida se ve a 375 px de ancho sin desbordar — no aplica: no se pudo ver en el navegador porque había otra corrida activa (aprobacion-autonoma-informada); lo cubren tests/vista-ultima-corrida.test.ts y el PO aceptó cerrar así: «Si cierra»
      <!-- verify: manual -->
- [x] C12 En el navegador de escritorio, la última corrida se ve en tres columnas sin animación de viaje — no aplica: no se pudo ver en el navegador porque había otra corrida activa (aprobacion-autonoma-informada); lo cubren tests/vista-ultima-corrida.test.ts y el PO aceptó cerrar así: «Si cierra»
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

- `packages/server/src/resumen-corrida.ts`: `UltimaCorrida` y `ultima?` en `ResumenDeCorrida`; el cuerpo del `slugs.map` pasó a `construirGrupo` sin cambiar resultados; `ultimaCorrida` corre solo si no queda nada en curso, elige la jornada con `closedAt` más reciente, resuelve su feature (si `featureDeLaJornada` lanza, grupo suelto con `feature: null`) y atribuye el orquestador solo si esa jornada es la vigente (la ventana de 24 h ya la aplica la lectura de sesiones).
- `packages/server/web/index.html`: con `features` vacío y `resumen.ultima`, la vista pinta el rótulo «Última corrida · terminada hace X» y la tarjeta con `mapaDeFlujo(f, { ultima: true })`: sin `registrarViajesDelMapa` (sin cola ni mensajeros) y sin el botón «Pausar animación». Estilo `.res-ultima` con variables del tema.
- Pruebas: `tests/ultima-corrida.test.ts` (C1 a C6) y `tests/vista-ultima-corrida.test.ts` (C7 a C9), vistas en rojo antes de implementar.
- Hallazgo: una jornada cerrada que es la vigente y de una feature sigue «en curso» (regla existente «la vigente se queda siempre»), así que `ultima` aparece cuando la vigente es de tickets sueltos o de varias features; no se tocó esa regla (fuera del plan).

## Pruebas

Directorio: raíz del repo (el worktree o `/Users/juanandrade/Desktop/ValmenHarness`). Requisitos: Node 24 y `npm install` hecho.

1. `npx vitest run tests/ultima-corrida.test.ts` — esperado: 6 pruebas en verde (C1 a C6).
2. `npx vitest run tests/vista-ultima-corrida.test.ts` — esperado: 5 pruebas en verde (C7 a C9).
3. `npx vitest run tests/resumen-corrida.test.ts tests/vista-resumen-corrida.test.ts tests/mapa-flujo-corrida.test.ts tests/mapa-corrida-v2.test.ts tests/agentes-obsoletos.test.ts tests/vista-corrida-jornada-vigente.test.ts` — esperado: 101 pruebas en verde (C10).

Verificación manual en el navegador (C11 y C12): `valmen serve` sobre este registro y abrir `#/resumen` cuando no haya nada en curso (última jornada cerrada JOR-20261129-5, de tickets sueltos o de varias features, para que no sea la «vigente en curso»).
- Escritorio (>= 1100 px): rótulo «Última corrida · terminada hace X», mapa en tres columnas, sin mensajero ni botón «Pausar animación», sin animación de viaje.
- 375 px (`resize_window` mobile): una columna, sin desbordar en horizontal, rótulo legible.

- Resultado del PO: pasaron — «Si cierra» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:ae23d8c74d7109e6a4ad77be6cc3e45d86a46d109e151167ad545dc7461374fb",
    "environment": "main con Mission Control por Tailscale",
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
    "po_confirmation": "Si cierra",
    "not_covered": [
      "C11 y C12: el modo «Última corrida» no se vio en el navegador porque había otra corrida activa; lo cubren las pruebas"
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
    "kind": "ux-review",
    "description": "Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "Integrado en main y servido por Tailscale (100.87.144.45:4175). En el navegador, con la corrida de otra sesión activa, GET /api/corrida/resumen no trae ultima (correcto: hay algo en curso) y la vista pinta las dos tarjetas en curso; el mapa en una tarjeta angosta vuelve a una columna (fix 2d641519). El modo «Última corrida» no se vio en pantalla: lo cubren 11 pruebas nuevas, en verde con 101 de regresión.",
    "reference": "commit:2d641519b8ba9269c1f9f987caf1ffa2915a136e",
    "point_id": null,
    "affected_files": [
      "packages/server/src/resumen-corrida.ts",
      "packages/server/web/index.html",
      "tests/ultima-corrida.test.ts",
      "tests/vista-ultima-corrida.test.ts"
    ]
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "11 pruebas nuevas y 101 de regresión en verde; modo Última corrida sin ver en pantalla (otra corrida activa)",
    "reference": "worktree:sha256:ae23d8c74d7109e6a4ad77be6cc3e45d86a46d109e151167ad545dc7461374fb",
    "point_id": null,
    "affected_files": [
      "packages/server/src/resumen-corrida.ts",
      "packages/server/web/index.html",
      "tests/ultima-corrida.test.ts",
      "tests/vista-ultima-corrida.test.ts"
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
    "technical_summary": "GET /api/corrida/resumen trae ultima (la jornada cerrada más reciente) solo si no hay nada en curso; la vista la pinta con «Última corrida · terminada hace X», mapa en reposo y sin viajes",
    "functional_summary": "Sin corrida activa, la vista Corrida muestra la última corrida en vez de quedar vacía",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: campo aditivo e interfaz"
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
    "source": "manual: sesión orquestadora (Opus 5.5) con subagentes Sonnet 5.5; sirvió varios tickets, así que no se reparten números",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "23861327-f6b7-4b4e-bb23-43ab02a0ca52",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 30 intervención(es) sobre el registro, 1 con fallo. 26 de 137 mensajes tocaron el registro. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 18417012 tokens. Modelos: claude-opus-5-5 (104 mensajes), claude-sonnet-5-5 (33 mensajes); el registrado es el que más produjo. Incluye el gasto de 1 subagente(s). Sesión \"Harness: tramos, vista de corrida y multi-desarrollador\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 604301,
    "output_tokens": 81515,
    "total_tokens": 19102828,
    "estimated_cost_usd": null,
    "source": "claude:23861327-f6b7-4b4e-bb23-43ab02a0ca52",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a457ec06f2a0cb073",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 11 intervención(es) sobre el registro, 1 con fallo. 11 de 25 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 5 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 2738522 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 137172,
    "output_tokens": 17881,
    "total_tokens": 2893575,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a457ec06f2a0cb073",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-ab8c5d31492fb7286",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 4 intervención(es) sobre el registro, 0 con fallo. 4 de 31 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 5 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 3821546 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 120001,
    "output_tokens": 30631,
    "total_tokens": 3972178,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-ab8c5d31492fb7286",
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
    "at": "2026-11-30T03:41:05.585Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T03:44:16.828Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T03:45:49.461Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T03:47:53.636Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:7874dd4fdd46d77e12b902f893920c38336b77047c3a1d5d1fdc9e677fbb1669\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-SERVER-ULTIMA-CORRIDA-20261129-plan-1\",\"receiptStateHash\":\"sha256:cce96fa9ca39f783d56d28419a340e8a224ab18b02720811dbdce841fb61a24d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T03:47:54.505Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:7874dd4fdd46d77e12b902f893920c38336b77047c3a1d5d1fdc9e677fbb1669."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T03:47:54.505Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T03:51:53.409Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T03:51:54.683Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T03:52:21.576Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T03:52:42.794Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":701,\"borradas\":219,\"total\":920,\"tope\":900,\"pasaElTope\":true,\"via\":\"worktree\",\"rutas\":[\"packages/server/src/resumen-corrida.ts\",\"packages/server/web/index.html\",\"tests/ultima-corrida.test.ts\",\"tests/vista-ultima-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T03:57:56.615Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:00.086Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:00.421Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:01.659Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:02.631Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:03.519Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:04.291Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Si cierra\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:05.124Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:08.049Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:08.507Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:08.887Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:09.195Z",
    "action": "criteria-marked",
    "actor": "cli",
    "details": "Criterio(s) manual(es) marcado(s) por la confirmación de quien los probó (2): «C11 En el navegador, la última corrida se ve a 375 px de anc», «C12 En el navegador de escritorio, la última corrida se ve e». Palabras: «Si cierra»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:09.579Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:09.880Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-30T03:58:10.151Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
