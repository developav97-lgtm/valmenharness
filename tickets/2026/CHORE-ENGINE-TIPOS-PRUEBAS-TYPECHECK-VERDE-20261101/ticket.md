---
schema_version: 2
id: CHORE-ENGINE-TIPOS-PRUEBAS-TYPECHECK-VERDE-20261101
title: Errores de tipos de las pruebas corregidos sin tocar aserciones
type: CHORE
module: ENGINE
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

# CHORE-ENGINE-TIPOS-PRUEBAS-TYPECHECK-VERDE-20261101

## Solicitud original

Parte del sprint: La política por defecto versionada cubre todo salvo SECURITY, las fechas de día salen con la zona del proyecto y npm run typecheck pasa en verde.
- R-TIP-001: `npm run typecheck` DEBE terminar sin errores
- R-TIP-002: Arreglar los tipos NO DEBE cambiar lo que las pruebas comprueban
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `npm run typecheck` DEBE terminar sin errores Arreglar los tipos NO DEBE cambiar lo que las pruebas comprueban
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: solo tipos de TypeScript de las pruebas y de la declaración del DOM falso que usan (`scripts/verificar-interfaz.d.mts`). No cambia código de `packages/*/src`, ni el `.mjs` del verificador, ni ninguna aserción, ni el JavaScript que ejecuta vitest.
- Usuario o rol afectado: quien mantiene el harness y quien redacta el parte de una corrida; hoy no puede afirmar «`tsc` sin errores» porque el chequeo del proyecto está en rojo (feature `hallazgos-corrida-eficiente`, `.valmen/features/hallazgos-corrida-eficiente/feature.md:31`).
- Comportamiento actual: `node --run typecheck` (= `npm run typecheck`, `package.json:20`: `npm run build && tsc --noEmit -p tsconfig.json`) compila bien los paquetes (`tsc --build tsconfig.build.json`) y después termina con salida distinta de 0 y 54 errores, todos en 7 archivos de `tests/`: `procesos-vista` 20, `vista-tickets-turno` 16, `portafolio-vista` 7, `vista-proyecto-ajustes` 6, `progreso-feature-entregado` 2, `vista-modelos-ajustes` 2, `ajustes-proveedores` 1. Las 102 pruebas de esos 7 archivos pasan en vitest (vitest no comprueba tipos).
- Comportamiento esperado: `node --run typecheck` termina con salida 0 y sin `error TS` (R-TIP-001), y el JavaScript que ejecuta cada prueba tocada es el mismo que antes del cambio, sin una aserción distinta (R-TIP-002).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): tres causas que suman los 54 errores (27 + 23 + 4), reproducidas con `node --run typecheck` sobre 63dd05a5 (54 `error TS`).
  1. La declaración del DOM falso no describe el nodo real. `scripts/verificar-interfaz.d.mts:11-32` declara `attrs?` y `className?` opcionales y no declara `style` ni `type`, pero el constructor de `Nodo` en `scripts/verificar-interfaz.mjs:31-46` los fija siempre (`this.style = {}`, `this.attrs = {}`, `this.className = ""`, `this.type = ""`). Produce: TS18048/TS2532 «`attrs` is possibly undefined» (`tests/procesos-vista.test.ts:245,248,277`, `tests/vista-modelos-ajustes.test.ts:146`, `tests/vista-proyecto-ajustes.test.ts:128,206,207`); TS2339 «`style`/`type` does not exist» (`tests/progreso-feature-entregado.test.ts:178-179`, `tests/vista-proyecto-ajustes.test.ts:236,244,250`, `tests/vista-tickets-turno.test.ts:229,234`); y los 13 TS2345 de `tests/vista-tickets-turno.test.ts` (líneas 34, 36, 38, 182, 192, 199, 207, 214, 229, 234, 245, 257, 296): el alias local `Nodo` (`tests/vista-tickets-turno.test.ts:21`) exige `attrs` y `className` obligatorios, y con `exactOptionalPropertyTypes` (`tsconfig.json`) un predicado `(n: Nodo) => boolean` no es asignable al `(nodo: NodoFalso) => boolean` que pide `buscarNodos` (`scripts/verificar-interfaz.d.mts:77-80`).
  2. Los ayudantes locales piden `NodoFalso` y reciben `NodoFalso | undefined`. `ResultadoDeInterfaz.contenido` es `NodoFalso | undefined` (`scripts/verificar-interfaz.d.mts:37`), y `texto`/`conClase` de `tests/portafolio-vista.test.ts:98,108` y `tests/procesos-vista.test.ts:119,129` lo reciben como `NodoFalso`: 6 TS2345 en portafolio (142, 147, 155, 186, 195, 209) y 17 en procesos (162-315). En tiempo de ejecución `contenido` existe (las 102 pruebas pasan) y `buscarNodos` ya tolera `undefined` (`scripts/verificar-interfaz.mjs:620-621`).
  3. El chequeo no tiene el DOM: `tsconfig.json` usa `lib: ["ES2023"]` sin `DOM` y la declaración del verificador no declara el `location` que instala (`scripts/verificar-interfaz.mjs:686`), así que `globalThis.location` es TS7017 (`tests/portafolio-vista.test.ts:201`, `tests/vista-modelos-ajustes.test.ts:172`, `tests/vista-tickets-turno.test.ts:209`); `localStorage` sí tipa porque lo declara `@types/node`. Y `tests/ajustes-proveedores.test.ts:372,381` tipa `confirm?: (m) => boolean`, que con `exactOptionalPropertyTypes` no admite volver a asignarle el `undefined` guardado (TS2412).
- Hipótesis pendientes: por qué se acumularon sin que nadie lo viera. Hipótesis: las compuertas `qa-mechanical` de esos tickets (6 del 2026-10-14 y `progreso-feature-entregado`, e1337ffa del 2026-11-01, según `git log -1` de cada archivo) corrieron `npx vitest run`, que transpila sin comprobar tipos, y ninguna declaró `typecheck`. No se verifica en este ticket; queda como dato para la feature, no como alcance.
- Consumidores afectados: `scripts/verificar-interfaz.d.mts` lo importan como tipo unas 30 pruebas de `tests/` (`grep -rl verificar-interfaz tests`); ningún código de `packages/*/src` lo importa. El `.mjs` lo usan vitest (`vitest.config.ts:89`) y el comando de verificación de la interfaz, y no se toca. Los 7 archivos de prueba no los importa nadie.
- Archivos y flujo investigados: `package.json:14-21` (scripts `build` y `typecheck`), `tsconfig.json` (opciones estrictas, `lib`, `paths`), `tsconfig.build.json`, `packages/engine/tsconfig.json` (los paquetes compilan solo `src/**`), `scripts/verificar-interfaz.d.mts` y `scripts/verificar-interfaz.mjs:31-46,620-625`, los 7 archivos de prueba en las líneas citadas, `vitest.config.ts:86-87`, `packages/gate-command/src/command.ts:40-60,299` (el gate corre el programa con `spawnSync`, sin shell: un criterio no puede encadenar con `&&`), `.valmen/config.yaml:25-33` (`test-commands` admite `npx vitest run`, `npx tsc` y `node`; `test-timeout` 420; `delivery-budget` 900). `buscar_memoria` («typecheck errores de tipos en pruebas tsc --noEmit») no devolvió ningún caso previo de este síntoma.
- Riesgos y compatibilidad: el riesgo que fija R-TIP-002 es que «arreglar tipos» cambie lo que la prueba comprueba (un `?.` nuevo, un `if (!x) return`, un `expect` distinto). Se controla con dos reglas: solo se usan construcciones que TypeScript borra (anotaciones, `as`, `!`, `declare`, cambios en `.d.mts`), y se comprueba que `module.stripTypeScriptTypes` de Node (`node:module`, probado en v26.10.0 del equipo) da el mismo texto, sin espacios, antes y después en cada archivo tocado. Hacer obligatorios `attrs` y `className` en `NodoFalso` solo vuelve redundantes los `?.`/`??` existentes, que `tsc` acepta y el ESLint del proyecto no marca (`eslint.config.js:50-62`, sin `no-unnecessary-condition`). Ninguna prueba en rojo: las 102 de los 7 archivos pasan antes del cambio.
- Impactos de sync, migración, Docker o despliegue: ninguno; solo cambian tipos de pruebas y una declaración `.d.mts` de una herramienta de pruebas.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`. La aprobación es de la política por defecto del PO (`valmen approve-by-authorization` si la compuerta da APPROVE; `valmen review-agent --record` si da REVIEW); este ticket no la registra en la fase de plan. Modo: harness completo, porque el ticket viene de la feature `hallazgos-corrida-eficiente` (sprint S1). Decisión del agente D-001 (dónde se corrigen los tipos del DOM falso), para ratificar.
- Alcance: tipos de `scripts/verificar-interfaz.d.mts` y de los 7 archivos de prueba con errores. Exclusiones: `scripts/verificar-interfaz.mjs`, todo `packages/*/src`, `tsconfig*.json` (no se añade `DOM` a `lib`), cualquier aserción, `it`/`describe`, ayudante o dato de prueba en tiempo de ejecución, y comentarios nuevos en las pruebas (la guardia de C2 compara el texto sin tipos).
- Pasos ordenados:
  1. Rojo: correr `node --run typecheck` y dejar en `## Pruebas` la salida 1 con 54 `error TS` en los 7 archivos; correr las guardias de C2, C3 y C4 y dejar su verde de partida (102 pruebas pasan, el JS sin tipos es igual a 63dd05a5, el `.mjs` no cambia). (C1, C2, C3, C4)
  2. En `scripts/verificar-interfaz.d.mts`, interfaz `NodoFalso`: `attrs` y `className` pasan de opcionales a obligatorios, y se añaden `readonly style: Record<string, string>` y `readonly type: string`, como los fija el constructor de `Nodo` (`scripts/verificar-interfaz.mjs:31-46`). En el mismo archivo, `declare global { var location: { hash: string } }`, que es lo que el verificador instala en `globalThis` (`scripts/verificar-interfaz.mjs:684-686`). Quita los TS18048, TS2532, TS2339, los 13 TS2345 de `vista-tickets-turno` y los 3 TS7017. (C1, C4)
  3. En `tests/portafolio-vista.test.ts` (ayudantes `texto` y `conClase`, líneas 98 y 108) y `tests/procesos-vista.test.ts` (líneas 119 y 129): `conClase` acepta `NodoFalso | undefined`, como `buscarNodos`; las llamadas `texto(contenido)` pasan a `texto(contenido!)`. Solo anotaciones y `!`, que TypeScript borra. (C1, C2, C3)
  4. En `tests/ajustes-proveedores.test.ts:372` la conversión de `globalThis` declara `confirm?: ((m: string) => boolean) | undefined`, para que la línea 381 pueda devolverle el valor guardado. (C1, C2, C3)
  5. Correr `node --run typecheck`; si queda algún `error TS` en `tests/progreso-feature-entregado.test.ts`, `tests/vista-modelos-ajustes.test.ts`, `tests/vista-proyecto-ajustes.test.ts` o `tests/vista-tickets-turno.test.ts`, corregirlo solo con anotaciones, `as` o `!` en la línea del error, sin `?.`, `??` ni condiciones nuevas, y volver a correr hasta salida 0. (C1)
  6. Correr la guardia de C2 (los 7 archivos sin tipos y sin espacios, iguales a 63dd05a5), `npx vitest run` de los 7 archivos (C3) y la guardia de C4; escribir en `## Pruebas` el contrato de entrega: comandos exactos, directorio (la raíz del worktree), resultado esperado y requisito de ambiente (Node con `module.stripTypeScriptTypes`, v23.2 o posterior, y el commit 63dd05a5 presente en el repositorio). (C2, C3, C4)
- Impactos declarados: ninguno de sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en `false`); los cambios son de tipos de pruebas y no llegan a ningún paquete publicado.
- Tamaño previsto: unas 70 líneas (8 en la declaración `.d.mts`, unas 60 de tipos en 7 archivos de prueba), 4 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): `git revert` del commit del ticket; la declaración vuelve a sus opcionales y las pruebas a su texto anterior, sin efecto en tiempo de ejecución porque nada de lo cambiado llega al JavaScript.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-TIP-001): `npm run typecheck`, corrido como `node --run typecheck`, termina con salida 0
      <!-- test: node --run typecheck -->
- [x] C2 (R-TIP-002): cada uno de los 7 archivos de prueba tocados, sin tipos y sin espacios, es el mismo texto que en 63dd05a5
      <!-- test: node -e "const {execFileSync:x}=require('child_process'),{readFileSync:r}=require('fs'),{stripTypeScriptTypes:s}=require('module');const n=c=>s(c).replace(/\s+/g,'');let m=0;for(const f of ['ajustes-proveedores','portafolio-vista','procesos-vista','progreso-feature-entregado','vista-modelos-ajustes','vista-proyecto-ajustes','vista-tickets-turno']){const p='tests/'+f+'.test.ts';if(n(x('git',['show','63dd05a5:'+p],{encoding:'utf8'}))!==n(r(p,'utf8'))){console.error('cambia el JS de '+p);m=1}}process.exit(m)" -->
- [x] C3 (R-TIP-002): las 102 pruebas de los 7 archivos tocados siguen pasando
      <!-- test: npx vitest run tests/ajustes-proveedores.test.ts tests/portafolio-vista.test.ts tests/procesos-vista.test.ts tests/progreso-feature-entregado.test.ts tests/vista-modelos-ajustes.test.ts tests/vista-proyecto-ajustes.test.ts tests/vista-tickets-turno.test.ts -->
- [x] C4 (R-TIP-002): `scripts/verificar-interfaz.mjs`, el DOM falso que ejecutan las pruebas, queda igual que en 63dd05a5
      <!-- test: node -e "require('child_process').execFileSync('git',['diff','--quiet','63dd05a5','--','scripts/verificar-interfaz.mjs'])" -->

## Puntos

```json
[]
```

## Implementación

Solo tipos, sin cambio en tiempo de ejecución. Rojo de partida: `node --run typecheck` salió 1 con 54 `error TS` en los 7 archivos (ajustes-proveedores 1, portafolio-vista 7, procesos-vista 20, progreso-feature-entregado 2, vista-modelos-ajustes 2, vista-proyecto-ajustes 6, vista-tickets-turno 16); las guardias de C2, C3 (102 pruebas) y C4 estaban en verde.

- `scripts/verificar-interfaz.d.mts`: `NodoFalso.attrs` y `className` pasan a obligatorios; se añaden `style` y `type` (como fija el constructor de `Nodo`, `scripts/verificar-interfaz.mjs:31-46`); `declare global { var location: { hash: string } }` (lo que instala `scripts/verificar-interfaz.mjs:684-686`). Con esto bajaron de 54 a 24 errores.
- `tests/portafolio-vista.test.ts` y `tests/procesos-vista.test.ts`: `conClase` acepta `NodoFalso | undefined` y las llamadas `texto(contenido)` pasan a `texto(contenido!)`.
- `tests/ajustes-proveedores.test.ts:372`: `confirm?: ((m: string) => boolean) | undefined`.
- Los otros cuatro archivos (progreso-feature-entregado, vista-modelos-ajustes, vista-proyecto-ajustes, vista-tickets-turno) quedaron sin errores solo con la declaración: no se tocaron (paso 5 sin trabajo).
- Sin `?.`, `??` ni condiciones nuevas, sin comentarios nuevos en las pruebas; `scripts/verificar-interfaz.mjs` intacto.

## Pruebas

Directorio de ejecución: la raíz del worktree (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-tipos-pruebas-typecheck-verde`) o la raíz del repositorio con la rama integrada.

Requisito de ambiente: Node con `module.stripTypeScriptTypes` (v23.2 o posterior; el proyecto usa Node 24) y el commit 63dd05a5 presente en el repositorio.

Comandos y resultado esperado:

1. C1: `node --run typecheck` -> salida 0, sin `error TS` (antes: salida 1 con 54).
2. C2: `node -e "const {execFileSync:x}=require('child_process'),{readFileSync:r}=require('fs'),{stripTypeScriptTypes:s}=require('module');const n=c=>s(c).replace(/\s+/g,'');let m=0;for(const f of ['ajustes-proveedores','portafolio-vista','procesos-vista','progreso-feature-entregado','vista-modelos-ajustes','vista-proyecto-ajustes','vista-tickets-turno']){const p='tests/'+f+'.test.ts';if(n(x('git',['show','63dd05a5:'+p],{encoding:'utf8'}))!==n(r(p,'utf8'))){console.error('cambia el JS de '+p);m=1}}process.exit(m)"` -> salida 0, sin mensajes.
3. C3: `npx vitest run tests/ajustes-proveedores.test.ts tests/portafolio-vista.test.ts tests/procesos-vista.test.ts tests/progreso-feature-entregado.test.ts tests/vista-modelos-ajustes.test.ts tests/vista-proyecto-ajustes.test.ts tests/vista-tickets-turno.test.ts` -> 7 archivos, 102 pruebas pasan.
4. C4: `node -e "require('child_process').execFileSync('git',['diff','--quiet','63dd05a5','--','scripts/verificar-interfaz.mjs'])"` -> salida 0.

Resultado observado en esta sesión: los cuatro en verde (typecheck salida 0; C2 salida 0; 7 archivos y 102 pruebas pasan; C4 salida 0).

Validación manual: ninguna. Rollback: `git revert` del commit del ticket.

- Resultado del PO: Ratificar y cerrar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npm run typecheck (salida 0, antes 54 error TS); npx vitest run de los 7 archivos de pruebas (102 en verde); guardias C2 y C4 (salida 0); suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-01",
    "build_reference": "commit:f3009f69fa65a4185b1916b9010c2197c560acaf",
    "environment": "local, main f3009f69, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-01",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar y cerrar todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-01",
    "kind": "x-e2e",
    "description": ".valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt: E2E de la feature en una copia de main f3009f69 (política DOCS elegible y SECURITY no, validación de 271 y 447 tickets, fechas locales a las 22:26 de Bogotá, plan-amend y su rechazo de entrega, typecheck en 0 y suite de 5920 en verde)",
    "reference": "commit:f3009f69fa65a4185b1916b9010c2197c560acaf",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-01",
    "kind": "automated-test",
    "description": "npm run typecheck (salida 0, antes 54 error TS); npx vitest run de los 7 archivos de pruebas (102 en verde); guardias C2 y C4 (salida 0); suite completa en main f3009f69 (327 archivos, 5920 en verde, 49 omitidas); E2E de la feature (.valmen/features/hallazgos-corrida-eficiente/e2e/e2e-20261101.txt)",
    "reference": "worktree:sha256:355fc9bdb57812010524fb13c9dfc760cac1592f2625376f556d84648119b940",
    "point_id": null,
    "affected_files": [
      "scripts/verificar-interfaz.d.mts",
      "tests/ajustes-proveedores.test.ts",
      "tests/portafolio-vista.test.ts",
      "tests/procesos-vista.test.ts"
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
    "date": "2026-11-01",
    "technical_summary": "scripts/verificar-interfaz.d.mts declara el nodo real (attrs, className, style, type y location); las pruebas solo suman anotaciones y ! que TypeScript borra",
    "functional_summary": "npm run typecheck vuelve a pasar sin cambiar lo que comprueban las pruebas",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno en tiempo de ejecución: solo tipos de pruebas y una declaración"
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
    "source": "manual:subagente-implementacion-sonnet-sin-numeros",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-af04559ff0adbbee9",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-af04559ff0adbbee9, leído de su transcripción. claude-opus-5-5: entrada 102, escritura de caché 110077, lectura de caché 5299077, salida 30672. El total incluye la caché leída.",
    "input_tokens": 110179,
    "output_tokens": 30672,
    "total_tokens": 5439928,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-af04559ff0adbbee9",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a7883cae1f651f6c0",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a7883cae1f651f6c0, leído de su transcripción. claude-sonnet-5-5: entrada 34, escritura de caché 90189, lectura de caché 1219658, salida 7886. El total incluye la caché leída.",
    "input_tokens": 90223,
    "output_tokens": 7886,
    "total_tokens": 1317767,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a7883cae1f651f6c0",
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
    "at": "2026-11-02T02:34:54.283Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T02:40:56.034Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T02:41:54.361Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde se corrigen los errores de attrs, className, style y type del DOM falso: en la declaración o con conversiones en cada prueba?\",\"eleccion\":\"En scripts/verificar-interfaz.d.mts, para que NodoFalso declare lo que el constructor de Nodo fija siempre (attrs, className, style, type); en las pruebas solo quedan anotaciones, as y ! que TypeScript borra\",\"alternativas\":[\"Conversiones (n as X).type en cada prueba\",\"Añadir DOM a lib del tsconfig\"],\"criterio\":\"La declaración miente sobre el nodo real (scripts/verificar-interfaz.mjs:31-46); corregirla quita 27 de 54 errores sin tocar el JavaScript de las pruebas, y una conversión con paréntesis cambiaría el texto que compara la guardia de R-TIP-002; añadir DOM a lib cambia los tipos de todo el monorepo\",\"fuente\":\"scripts/verificar-interfaz.mjs:31-46, scripts/verificar-interfaz.d.mts:11-32\",\"reversion\":\"git revert del commit del ticket: la declaración vuelve a sus opcionales y las pruebas a su texto anterior\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T02:43:47.546Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T02:46:25.154Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:f24a2f420135c09173b93d0dde1f9179992a8654415e4ea5604739ac6cc6cc04\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261102-CHORE-ENGINE-TIPOS-PRUEBAS-TYPECHECK-VERDE-20261101-plan-1\",\"receiptStateHash\":\"sha256:7a0b0f1be59e898612d4a95b1b33d5477e32b23931b7068598ce9cd671bf69a6\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T02:46:47.870Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:f24a2f420135c09173b93d0dde1f9179992a8654415e4ea5604739ac6cc6cc04."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T02:46:47.870Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T02:47:10.050Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T02:48:27.228Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T02:48:27.919Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T02:56:44.324Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":19,\"borradas\":10,\"total\":29,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"scripts/verificar-interfaz.d.mts\",\"tests/ajustes-proveedores.test.ts\",\"tests/portafolio-vista.test.ts\",\"tests/procesos-vista.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:13.503Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:14.062Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T03:28:29.837Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:14.418Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:32.423Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:32.778Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:33.078Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:33.310Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:33.522Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:33.783Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T03:32:34.012Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
