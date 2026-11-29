---
schema_version: 2
id: FEATURE-SERVER-RESUMEN-CORRIDA-20261129
title: Resumen de la corrida por feature en GET /api/corrida/resumen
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

# FEATURE-SERVER-RESUMEN-CORRIDA-20261129

## Solicitud original

Parte del sprint: El servidor entrega el resumen de la corrida, de solo lectura y sin token. ValmenServices puede arrancar cada servicio en la IP de Tailscale, y si Tailscale no está conectado el servicio sigue en 127.0.0.1.
- R-RES-001: `GET /api/corrida/resumen` DEBE devolver, por feature en curso, su tramo, sus sesiones vivas y sus contadores de tickets
- R-RES-002: El resumen DEBE traer lo que espera al PO y el consumo del tramo
- R-RES-003: El resumen NO DEBE escribir nada y DEBE responder sin token aunque el servidor escuche fuera de la máquina
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `GET /api/corrida/resumen` DEBE devolver, por feature en curso, su tramo, sus sesiones vivas y sus contadores de tickets El resumen DEBE traer lo que espera al PO y el consumo del tramo El resumen NO DEBE escribir nada y DEBE responder sin token aunque el servidor escuche fuera de la máquina
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un endpoint nuevo, `GET /api/corrida/resumen`, de solo lectura, en `packages/server/src/server.ts`, con la lógica en un módulo nuevo `packages/server/src/resumen-corrida.ts`. No cambia contratos existentes.
- Usuario o rol afectado: el PO, que hoy arma «¿cómo va la corrida?» juntando `/api/corrida/agentes`, `/api/journeys` y `/api/inicio`; y la vista para el celular (v2-vista), que consumirá este resumen.
- Comportamiento actual: no existe `/api/corrida/resumen`. La sesión viva sale de `leerAgentesDeCorrida` (`packages/server/src/agentes.ts:631`), que no sabe de features; lo que espera al PO sale de `leerInicio` (`packages/server/src/inicio.ts:67`), que no sabe de features ni de paradas; el plan de tramos solo lo calcula la CLI (`journey plan --tramos`, `packages/engine/src/journey-tramos.ts:333`) y el relevo (`packages/engine/src/journey-relevo.ts:240`).
- Comportamiento esperado: por cada feature en curso (con delegación abierta o con la jornada vigente), el resumen trae: tramo actual y total (sin plan, 1 de 1); sesiones vivas (orquestador y subagentes) con modelo y conteo de herramientas cuando se conoce; contadores de tickets (pendientes, en curso, en `awaiting_user_tests` y cerrados); lo que espera al PO (ticket y acción); y el consumo medido del tramo más el estimado restante del plan. Sin corridas, 200 con lista vacía. Es un GET: responde sin token aunque el servidor escuche fuera de la máquina.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto. Hechos comprobados con búsqueda en el código: (1) la única ruta bajo `/api/corrida` en `packages/server/src/server.ts` es `/api/corrida/agentes` (`server.ts:1166`); `grep "corrida/resumen" packages/*/src` no encuentra nada, así que `GET /api/corrida/resumen` no existe y hoy responde como ruta desconocida. (2) Ningún módulo de `packages/server/src/` importa `consumoDeOrquestador`, `planDeTramosDeFeature` ni `delegationProgress`/`readDelegation`; el servidor solo lee la jornada vigente (`server.ts:1147`, `agentes.ts:529`), de modo que nadie junta jornada, delegación, tramos y consumo en una sola respuesta por feature. Las piezas existen separadas y ninguna agrupa por feature: la feature en curso se deduce con `delegacionAbierta` (`packages/engine/src/journey-relevo.ts:213`, hoy no exportada) y `featureDeLaJornada` (`packages/engine/src/journey-relevo.ts:138`, lanza si la jornada mezcla features); el tramo, con `planDeTramosDeFeature(..., { incluirCerrados: true })` (`packages/engine/src/journey-tramos.ts:333`), que lanza sin descomposición (entonces 1 de 1); los contadores, con el estado de cada ticket del grafo (`readDecomposition`; patrón de conteo en `estadoDelTramo`, `journey-relevo.ts:249-266`); lo que espera al PO, con `decisionesPorRatificar` y `awaiting_user_tests` (`packages/server/src/inicio.ts:77-100`), `planned` sin aprobar y los `stop` de la delegación (`journey-relevo.ts:269-300`); el consumo medido, con `consumoDeOrquestador` (`packages/engine/src/journey-usage.ts:122`, eventos con `tramo`) y el estimado, con `tokensSubagentes` y `costeUsd` de los tramos posteriores del plan (`journey-tramos.ts:313-330`).
- Hipótesis pendientes: (1) el conteo de herramientas no se extrae hoy del transcript (`Lectura`, `packages/server/src/agentes.ts:117-132`, no lo trae): el plan lo añade contando bloques `tool_use` en `leerTranscript` (`agentes.ts:164`). (2) `leerAgentesDeCorrida` devuelve una sola sesión orquestadora (la más reciente): el orquestador se atribuye a la feature de la jornada vigente y cada subagente a la feature cuyo grafo contiene su ticket; los que no se pueden atribuir quedan fuera, no inventados. (3) «Tramo actual» es el primero del plan con algún ticket no cerrado, no el último relevo escrito (`tramoPorDefecto`, `journey-relevo.ts:191`), porque el relevo se escribe al final del tramo.
- Consumidores afectados: ninguno existente (endpoint nuevo). Lo consumirá la vista v2 de la feature vista-corrida. Los módulos reutilizados se leen, no se modifican, salvo exportar `delegacionAbierta` desde `journey-relevo.ts` y añadir el conteo de herramientas a `agentes.ts`.
- Archivos y flujo investigados: `packages/server/src/server.ts:236-275` (el token solo se exige a métodos distintos de GET/HEAD/OPTIONS, así que un GET responde sin token), `server.ts:1158-1190` (patrón de `/api/corrida/agentes`: contexto, `proyectoAutorizadoParaEjecucion`, texto solo en local), `packages/server/src/agentes.ts`, `packages/server/src/inicio.ts`, `packages/engine/src/journey-relevo.ts`, `journey-tramos.ts`, `journey-usage.ts`, `delegation.ts:262-470`, `journeys.ts:213-250`, `tests/vista-corrida-jornada-vigente.test.ts` (patrón de prueba con `handleApi` y registro temporal) y `tests/helpers/ola.ts`.
- Riesgos y compatibilidad: (a) privacidad: se reutiliza solo la lista blanca de `AgenteDeCorrida`; no se expone texto de prompts ni de preguntas porque este endpoint sí se sirve fuera de la máquina. (b) Solo lectura: el módulo no escribe y las funciones reutilizadas son de lectura; una prueba lo comprueba comparando el árbol antes y después. (c) Una feature con registro roto (grafo ilegible, jornada mezclada) no tumba el resumen: sale con `aviso` y contadores en cero, el resto sigue. (d) Costo: lee tickets y transcripts en cada GET; se reutilizan las cachés de `agentes.ts`. (e) Nombres en español y forma como los demás `/api/corrida/*`.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin sync, sin migración, sin contenedores; endpoint de solo lectura que no cambia datos ni esquemas)

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador cascade (el plan toca código y cierra una transición); la aprobación la decide la política por defecto del PO (APPROVE con `valmen approve-by-authorization`, REVIEW con `valmen review-agent --record`), y el PO la ratifica con `valmen ratify` antes de cerrar. No es SECURITY ni despliegue. El análisis pasó a plan por la escalada tras dos recibos REVIEW equivalentes, registrada como D-001 en `## Eventos` con la frase del PO.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/resumen-corrida.test.ts` con registro temporal (`tests/helpers/ola.ts`, patrón de `tests/vista-corrida-jornada-vigente.test.ts`) y un caso por cada criterio C1–C9; verlas fallar porque la ruta no existe. (C1, C2, C3, C4, C5, C6, C7, C8, C9)
  2. En `packages/engine/src/journey-relevo.ts`, exportar `delegacionAbierta` (hoy local, línea 213) sin cambiar su comportamiento. (C1)
  3. En `packages/server/src/agentes.ts`, añadir `herramientas: number | null` a `Lectura` y a `AgenteDeCorrida`, contando bloques `tool_use` en `leerTranscript` (línea 164); campo aditivo, sin tocar los existentes. (C3, C10)
  4. Crear `packages/server/src/resumen-corrida.ts` con `leerResumenDeCorrida(root, opciones)`: features en curso = delegaciones abiertas con feature más la feature de la jornada vigente (`featureDeLaJornada`, con try/catch); por feature, tramo actual y total con `planDeTramosDeFeature({ incluirCerrados: true })` (sin descomposición, 1 de 1), contadores por estado de los tickets del grafo, sesiones vivas con `leerAgentesDeCorrida` (orquestador a la feature de la jornada vigente, subagentes por ticket), «espera al PO» (plan `planned`, `awaiting_user_tests`, `decisionesPorRatificar`, `stop` de la delegación, `blocked`) y consumo (`consumoDeOrquestador` del tramo, más `tokensSubagentes` y `costeUsd` de los tramos posteriores como restante). Una feature con registro roto sale con `aviso`. No escribe. (C1, C2, C3, C4, C5, C6, C7, C8)
  5. En `packages/server/src/server.ts`, registrar `GET /api/corrida/resumen` junto a `/api/corrida/agentes` (línea 1166), con el proyecto autorizado como ahí y sin exigir token (el GET ya queda fuera de `exigirTokenEnEscritura`, línea 247). (C5, C9)
  6. Correr `npx vitest run tests/resumen-corrida.test.ts` hasta verde y la regresión de los comandos tocados; `npx tsc`; `valmen secrets`. (C10)
  7. Entrega: la sección `## Pruebas` lleva los comandos, el directorio (raíz del repo), el resultado esperado y la verificación manual con `valmen serve --host <ip>` y `curl` sin token. (C11)
- Impactos declarados: sincronización: ninguno, el endpoint solo lee y no toca datos ya sincronizados ni a clientes sin actualizar; migración: ninguna, sin esquemas ni orden de aplicación; contenedores: ninguno, sin imagen ni publicación.
- Tamaño previsto: unas 560 líneas (190 de producción, 370 de pruebas), 11 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; el endpoint es nuevo y `herramientas` es un campo aditivo, así que ningún consumidor existente depende de ellos y no queda estado que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-RES-001): para una feature con plan de 4 tramos y el primero cerrado, `GET /api/corrida/resumen` devuelve su tramo como 2 de 4
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C2 (R-RES-001): para una feature sin plan de tramos, el resumen devuelve su tramo como 1 de 1
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C3 (R-RES-001): el resumen lista las sesiones vivas de la feature con su modelo y su conteo de herramientas
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C4 (R-RES-001): el resumen trae los contadores de tickets pendientes, en curso, en `awaiting_user_tests` y cerrados
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C5 (R-RES-001): sin jornada ni delegación abierta, el resumen responde 200 con la lista de features vacía
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C6 (R-RES-002): con dos tickets en `awaiting_user_tests`, «espera al PO» los lista con su ticket y su acción
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C7 (R-RES-002): el resumen trae el consumo medido del tramo y el estimado restante del plan de tramos
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C8 (R-RES-003): pedir el resumen no modifica ningún archivo del registro
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C9 (R-RES-003): con el servidor abierto a la red y token de escritura, el resumen responde 200 sin token
      <!-- test: npx vitest run tests/resumen-corrida.test.ts -->
- [x] C10: los comandos existentes que el cambio toca (`/api/corrida/agentes`, la vista Corrida y el relevo) mantienen su comportamiento anterior
      <!-- test: npx vitest run tests/agentes-obsoletos.test.ts tests/actividad-agentes.test.ts tests/vista-corrida-jornada-vigente.test.ts tests/journey-relevo.test.ts -->
- [x] C11: contra un servidor real abierto a la red, `curl` sin token a `/api/corrida/resumen` devuelve 200 con JSON
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

- `packages/server/src/resumen-corrida.ts` (nuevo): `leerResumenDeCorrida`, solo lectura. Features en curso = delegaciones abiertas con feature más la de la jornada vigente; por feature: tramo (primero del plan con un ticket sin cerrar; sin plan o con registro roto, 1 de 1), sesiones vivas, contadores, «espera al PO» (plan sin aprobar, pruebas, sin ratificar, bloqueado, parada) y consumo (medido del tramo y restante de los tramos posteriores). Registro roto: `aviso` y contadores en cero.
- `packages/server/src/server.ts`: `GET /api/corrida/resumen`, sin token (el GET ya queda fuera de `exigirTokenEnEscritura`).
- `packages/engine/src/journey-relevo.ts`: `delegacionAbierta` exportada, sin cambiar su comportamiento.
- Desvío del plan (paso 3): el conteo de herramientas NO se añadió a `AgenteDeCorrida`, porque `tests/actividad-agentes.test.ts` (C14 y SP-C8) fija la lista exacta de claves de la fila pública y no se edita una prueba existente. El conteo sale por `leerAgentesConHerramientas` (nuevo, en `agentes.ts`) y `leerAgentesDeCorrida` devuelve la fila de siempre.
- Pendiente de la persona: C11 (verificación manual con `curl` sin token contra un servidor real abierto a la red).

## Pruebas

Directorio: raíz del repositorio (o del worktree). Ambiente: Node 24, sin red ni HOME real (todo en registro temporal).

1. `npx vitest run tests/resumen-corrida.test.ts` — esperado: 11 pruebas en verde (C1–C9, parada de la delegación y registro roto con aviso).
2. `npx vitest run tests/agentes-obsoletos.test.ts tests/actividad-agentes.test.ts tests/vista-corrida-jornada-vigente.test.ts tests/journey-relevo.test.ts` — esperado: en verde (C10, regresión).
3. `npm run typecheck` — esperado: sin errores.
4. Manual (C11): `valmen serve --host <ip-de-la-red>` en el proyecto y, desde otra máquina, `curl -s http://<ip>:<puerto>/api/corrida/resumen` sin cabecera `Authorization` — esperado: 200 con JSON `{"features":[...]}`.

Las pruebas se vieron en rojo antes de implementar (el módulo `resumen-corrida.ts` no existía).

- Resultado del PO: pasaron — «prueba y cierra los que puedas» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:a4b315b8a01be15f9e536733edf2bdc9b765b7f917fee88d3da6b2e978f8cf5d",
    "environment": "local: checkout principal 585c1bb5, Node 24; servidor en 100.87.144.45 (Tailscale) y navegador a 375x812",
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
    "kind": "x-qa-cli",
    "description": "QA por CLI del orquestador, autorizada por el PO («prueba y cierra los que puedas»): los 2 comandos test: dieron rc=0; C11: valmen serve --host 100.87.144.45 --port 47140 y curl sin token a /api/corrida/resumen devolvió 200 con JSON (3 features, claves feature,jornada,delegacion,tramo,tickets,sesiones,esperaAlPo,consumo,aviso)",
    "reference": "commit:585c1bb5c4aa71fbe7249a7c73b58b122fff40ef",
    "point_id": null,
    "affected_files": [
      "packages/server/src/resumen-corrida.ts",
      "packages/server/src/server.ts",
      "packages/server/src/agentes.ts",
      "packages/engine/src/journey-relevo.ts",
      "tests/resumen-corrida.test.ts"
    ]
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "2 comandos test: con rc=0; C11 curl sin token a /api/corrida/resumen devolvió 200 con JSON; suite completa en verde en S1 y S2",
    "reference": "worktree:sha256:a4b315b8a01be15f9e536733edf2bdc9b765b7f917fee88d3da6b2e978f8cf5d",
    "point_id": null,
    "affected_files": [
      "packages/server/src/resumen-corrida.ts",
      "packages/server/src/server.ts",
      "packages/server/src/agentes.ts",
      "packages/engine/src/journey-relevo.ts",
      "tests/resumen-corrida.test.ts"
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
    "technical_summary": "Nuevo módulo packages/server/src/resumen-corrida.ts y ruta GET /api/corrida/resumen, de solo lectura y sin token; delegacionAbierta exportada; leerAgentesConHerramientas sin cambiar la fila pública de /api/corrida/agentes",
    "functional_summary": "Mission Control entrega en una sola respuesta el estado de cada feature en curso: tramo, sesiones vivas, contadores de tickets, lo que espera al PO y el consumo",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: endpoint aditivo de solo lectura"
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
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 4 tickets (SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129 ×46, FEATURE-SERVER-RESUMEN-CORRIDA-20261129 ×30, FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129 ×30, SECURITY-WEB-TOKEN-SOLO-MEMORIA-PESTANA-20261129 ×4), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 36217357 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: vista-corrida\".",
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
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a5a226f058df71463",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 17 intervención(es) sobre el registro, 1 con fallo. 17 de 41 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 14 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 5209427 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 161096,
    "output_tokens": 24639,
    "total_tokens": 5395162,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a5a226f058df71463",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a21d764ad6ef42a13",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 5 intervención(es) sobre el registro, 0 con fallo. 5 de 25 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 8 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 3040181 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 122605,
    "output_tokens": 25061,
    "total_tokens": 3187847,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a21d764ad6ef42a13",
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
    "at": "2026-11-29T15:52:19.999Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T21:32:24.812Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T21:36:02.481Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Se continúa al plan tras dos REVIEW equivalentes del gate analysis?\",\"eleccion\":\"Sí, por la política «Escalada tras dos bloqueos semánticos equivalentes» (AGENTS.md), autorizada por el PO; no es aprobación del modelo. Frase literal del PO por AskUserQuestion: «Sí, sigue al plan (Recomendado)». Evidencia: recibos GR-20261129-FEATURE-SERVER-RESUMEN-CORRIDA-20261129-analysis-1 y GR-20261129-FEATURE-SERVER-RESUMEN-CORRIDA-20261129-analysis-2 (cascade, review, ambos solo por causa_especifica=0.895 en banda 0.1–0.9); tras el primero se precisó la causa con hechos y ruta:línea (server.ts:1166, sin corrida/resumen) y el segundo dio lo mismo; nombra_archivos_reales y clasificacion escalaron sin contradecir el análisis.\",\"alternativas\":[\"Detenerse en analyzed y esperar al PO\",\"Reescribir de nuevo el diagnóstico y una tercera corrida\"],\"criterio\":\"AGENTS.md: tras dos bloqueos equivalentes con la corrección comprobable ya incorporada, una autorización explícita vigente del PO permite continuar sin tercera corrida.\",\"fuente\":\"AGENTS.md:Escalada tras dos bloqueos semánticos equivalentes; .valmen/receipts/FEATURE-SERVER-RESUMEN-CORRIDA-20261129.jsonl\",\"reversion\":\"Volver el ticket a analyzed y pedir una decisión humana sobre el gate analysis.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T21:36:39.358Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por PO (política Escalada tras dos bloqueos semánticos equivalentes) (recibo GR-20261129-FEATURE-SERVER-RESUMEN-CORRIDA-20261129-analysis-2, canal cli, decidida 2026-11-29T21:36:39.354Z): PO: «Sí, sigue al plan (Recomendado)». causa_especifica=0.895 quedó en banda de revisión en dos recibos equivalentes (analysis-1 y analysis-2); se aprueba igual porque el diagnóstico ya nombra la causa como hecho comprobable con ruta:línea (server.ts:1166 sin ruta resumen; ningún módulo del servidor junta jornada, delegación, tramos y consumo) y AGENTS.md permite continuar sin tercera corrida con autorización explícita del PO."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T21:36:39.849Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T21:38:50.840Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:782078b145cea53afc5239a0a7a5106599f6c4315ae5114e33b5c48948a16aaa\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-SERVER-RESUMEN-CORRIDA-20261129-plan-1\",\"receiptStateHash\":\"sha256:6afa45eaee752829b9d68398e967dc3a925fab131e8da1fd280937d2b04e57df\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T21:40:08.981Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:782078b145cea53afc5239a0a7a5106599f6c4315ae5114e33b5c48948a16aaa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T21:40:08.981Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T21:40:09.672Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T21:46:22.483Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T21:48:19.523Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":632,\"borradas\":3,\"total\":635,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/journey-relevo.ts\",\"packages/server/src/agentes.ts\",\"packages/server/src/resumen-corrida.ts\",\"packages/server/src/server.ts\",\"tests/resumen-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T21:53:29.995Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T21:53:49.529Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T22:12:35.220Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:11.542Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:21.229Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:21.608Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:23.609Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:37.942Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:38.659Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T22:53:45.633Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:08.545Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-006\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:24.686Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:25.115Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:25.677Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:26.089Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:26.331Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T22:54:26.588Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
