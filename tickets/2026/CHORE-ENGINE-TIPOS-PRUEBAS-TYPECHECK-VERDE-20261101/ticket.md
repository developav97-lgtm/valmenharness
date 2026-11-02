---
schema_version: 2
id: CHORE-ENGINE-TIPOS-PRUEBAS-TYPECHECK-VERDE-20261101
title: Errores de tipos de las pruebas corregidos sin tocar aserciones
type: CHORE
module: ENGINE
workflow_status: analyzed
qa_status: pending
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
  3. El chequeo no tiene el DOM: `tsconfig.json` usa `lib: ["ES2023"]` sin `DOM`, así que `globalThis.location` es TS7017 (`tests/portafolio-vista.test.ts:201`, `tests/vista-modelos-ajustes.test.ts:172`, `tests/vista-tickets-turno.test.ts:209`); `localStorage` sí tipa porque lo declara `@types/node`. Y `tests/ajustes-proveedores.test.ts:372,381` tipa `confirm?: (m) => boolean`, que con `exactOptionalPropertyTypes` no admite volver a asignarle el `undefined` guardado (TS2412).
- Hipótesis pendientes: por qué se acumularon sin que nadie lo viera. Hipótesis: las compuertas `qa-mechanical` de esos tickets (6 del 2026-10-14 y `progreso-feature-entregado`, e1337ffa del 2026-11-01, según `git log -1` de cada archivo) corrieron `npx vitest run`, que transpila sin comprobar tipos, y ninguna declaró `typecheck`. No se verifica en este ticket; queda como dato para la feature, no como alcance.
- Consumidores afectados: `scripts/verificar-interfaz.d.mts` lo importan como tipo unas 30 pruebas de `tests/` (`grep -rl verificar-interfaz tests`); ningún código de `packages/*/src` lo importa. El `.mjs` lo usan vitest (`vitest.config.ts:89`) y el comando de verificación de la interfaz, y no se toca. Los 7 archivos de prueba no los importa nadie.
- Archivos y flujo investigados: `package.json:14-21` (scripts `build` y `typecheck`), `tsconfig.json` (opciones estrictas, `lib`, `paths`), `tsconfig.build.json`, `packages/engine/tsconfig.json` (los paquetes compilan solo `src/**`), `scripts/verificar-interfaz.d.mts` y `scripts/verificar-interfaz.mjs:31-46,620-625`, los 7 archivos de prueba en las líneas citadas, `vitest.config.ts:86-87`, `packages/gate-command/src/command.ts:40-60,299` (el gate corre el programa con `spawnSync`, sin shell: un criterio no puede encadenar con `&&`), `.valmen/config.yaml:25-33` (`test-commands` admite `npx vitest run`, `npx tsc` y `node`; `test-timeout` 420; `delivery-budget` 900). `buscar_memoria` («typecheck errores de tipos en pruebas tsc --noEmit») no devolvió ningún caso previo de este síntoma.
- Riesgos y compatibilidad: el riesgo que fija R-TIP-002 es que «arreglar tipos» cambie lo que la prueba comprueba (un `?.` nuevo, un `if (!x) return`, un `expect` distinto). Se controla con dos reglas: solo se usan construcciones que TypeScript borra (anotaciones, `as`, `!`, `declare`, cambios en `.d.mts`), y se comprueba que `module.stripTypeScriptTypes` de Node (`node:module`, probado en v26.10.0 del equipo) da el mismo texto, sin espacios, antes y después en cada archivo tocado. Hacer obligatorios `attrs` y `className` en `NodoFalso` solo vuelve redundantes los `?.`/`??` existentes, que `tsc` acepta y el ESLint del proyecto no marca (`eslint.config.js:50-62`, sin `no-unnecessary-condition`). Ninguna prueba en rojo: las 102 de los 7 archivos pasan antes del cambio.
- Impactos de sync, migración, Docker o despliegue: ninguno; solo cambian tipos de pruebas y una declaración `.d.mts` de una herramienta de pruebas.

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

- [ ] R-TIP-001: `npm run typecheck` DEBE terminar sin errores
- [ ] R-TIP-002: Arreglar los tipos NO DEBE cambiar lo que las pruebas comprueban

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
  }
]
```
