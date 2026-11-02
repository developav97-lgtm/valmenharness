---
schema_version: 2
id: BUGFIX-ADAPTER-CLAUDE-MD-SIN-IMPORT-DUPLICADO-20261101
title: El bloque gestionado de CLAUDE.md no repite la importación de AGENTS.md
type: BUGFIX
module: ADAPTER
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

# BUGFIX-ADAPTER-CLAUDE-MD-SIN-IMPORT-DUPLICADO-20261101

## Solicitud original

Parte del sprint: Las bases que no dependen de nada: un solo tope de tamaño leído de la configuración, una sola regla de dependencia, CLAUDE.md sin la importación duplicada, show por sección y brief con sus comandos, gate-decide con motivo por proposición, cleanup --confirm negado a un agente y consumo medido desde las transcripciones.
- R-SUB-003: El bloque gestionado de CLAUDE.md NO DEBE duplicar una importación de AGENTS.md
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El bloque gestionado de CLAUDE.md NO DEBE duplicar una importación de AGENTS.md
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 26-oct al 1-nov-2026 que origina la feature (sha256 15f0d9b43670…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la proyección de `CLAUDE.md` que hace `valmen sync` para el runtime `claude` (`mergeClaudeMdBlock` y `renderClaudeMdBlock`). No toca `AGENTS.md`, el estilo de salida, `settings.json` ni `.worktreeinclude`.
- Usuario o rol afectado: quien mantiene un proyecto cuyo `CLAUDE.md` propio ya importa `@AGENTS.md` (SaiOpenCloud) y corre `valmen sync`; el agente de Claude Code que lee ese `CLAUDE.md`.
- Comportamiento actual: el bloque gestionado lleva siempre la línea `@AGENTS.md`, sin mirar si el resto del archivo ya la tiene. Reproducido con el `CLAUDE.md` real de SaiOpenCloud (`/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/CLAUDE.md`, importación propia en la línea 8): al fusionar queda con dos líneas `@AGENTS.md`, una de la persona y otra del bloque (con una copia sintética equivalente, líneas 9 y 19). Claude Code carga `AGENTS.md` dos veces y su contenido (50 626 bytes en SaiOpenCloud) entra duplicado en cada sesión. SaiOpenCloud ya muestra dos hoy: líneas 8 y 29.
- Comportamiento esperado: R-SUB-003 (`.valmen/features/corrida-eficiente/spec/s1-subagentes/spec.md:28`). Si `CLAUDE.md` ya importa `@AGENTS.md` fuera del bloque gestionado, el bloque se escribe sin esa línea y el archivo resultante tiene una sola. Si no la importa, el bloque la conserva. Dos corridas seguidas de `sync` dan el mismo texto (`sync --check` limpio).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `renderClaudeMdBlock()` no recibe parámetros y escribe `"@AGENTS.md"` fijo (`packages/adapter/src/claude-code.ts:297`). `mergeClaudeMdBlock(actual)` lo llama sin mirar el texto (`claude-code.ts:310`) y solo busca los marcadores `CLAUDE_MD_BEGIN`/`CLAUDE_MD_END` (`claude-code.ts:313-314`) para anexarlo (`claude-code.ts:322`) o reemplazarlo (`claude-code.ts:323`); nunca revisa si lo de afuera del bloque ya importa `@AGENTS.md`. Comprobado con `mergeClaudeMdBlock` compilado sobre un `CLAUDE.md` con importación propia: 2 líneas `@AGENTS.md` (9 y 19) y el resultado es estable en la segunda pasada, así que `--check` no lo detecta.
- Hipótesis pendientes: (1) Qué cuenta como «importa fuera del bloque»: se propone una línea completa `@AGENTS.md` (con espacios alrededor) fuera de bloques de código con cercas (```` ``` ````/`~~~`), porque Claude Code no resuelve importaciones dentro de bloques de código; otras formas (`@./AGENTS.md`, importación en medio de una frase) quedan sin detectar y se conserva el bloque con su línea, que es el lado seguro (duplicado, nunca ausente). Se decide en el plan y se registra con `valmen agent-decision`. (2) Si conviene avisar al hacer `sync` que se omitió la línea: no lo pide la spec; no se agrega.
- Consumidores afectados: `packages/adapter/src/projection.ts:218-222` (único llamador de `mergeClaudeMdBlock`, para el runtime `claude`); `sync` y `sync --check` por el contenido proyectado; los proyectos con `CLAUDE.md` propio (SaiOpenCloud confirmado; ValmenHarness no: su importación vive dentro del bloque, `CLAUDE.md:1-7`). Pruebas que ejercen el bloque: `tests/claude-code-respuesta.test.ts:129-169` (`renderClaudeMdBlock()` con `@AGENTS.md` incluido, bloque de 10 líneas o menos, idempotencia, marcador sin pareja) y `tests/proyeccion-denegados.test.ts:509` (`CLAUDE.md` contiene `@AGENTS.md` tras `sync` en un proyecto sin `CLAUDE.md` propio). `renderClaudeMdBlock` también se reexporta por `packages/adapter/src/index.ts:17` (`export *`); sin otros usos en `packages/` (búsqueda).
- Archivos y flujo investigados: `packages/adapter/src/claude-code.ts:287-324` (bloque y fusión), `packages/adapter/src/projection.ts:207-224` (lectura de `CLAUDE.md` con `leerSiExiste` y proyección), `tests/claude-code-respuesta.test.ts`, `tests/proyeccion-denegados.test.ts`, la spec R-SUB-003 y su cobertura (`.valmen/features/corrida-eficiente/tickets.yaml:89`), `CLAUDE.md` del repositorio y el de SaiOpenCloud. `buscar_memoria` («CLAUDE.md importación AGENTS.md duplicada bloque gestionado adapter») no trae un caso resuelto: los cuatro aprendizajes devueltos (AP-004, AP-007, AP-010, AP-013) son de compuertas, no de este síntoma. Flujo: `sync` → `projection.ts` lee `CLAUDE.md` → `mergeClaudeMdBlock(actual)` → `renderClaudeMdBlock()` → archivo proyectado.
- Riesgos y compatibilidad: (a) Quitar la línea del bloque cuando la persona la tiene afuera deja el archivo con una sola importación; si luego la persona borra la suya, el siguiente `sync` vuelve a poner la del bloque (el bloque se recalcula en cada corrida), sin pérdida. (b) Un proyecto con bloque viejo (con la línea) y la importación afuera cambia en el próximo `sync`: es el arreglo esperado, y `--check` lo marca desactualizado hasta entonces. (c) La firma pública `renderClaudeMdBlock()` sin argumentos debe seguir devolviendo el bloque con la línea (la prueba existente lo exige); el parámetro nuevo es opcional con valor por defecto. (d) Una importación afuera dentro de un bloque de código no debe contar; si se contara, el archivo quedaría sin importación. (e) El límite de 10 líneas del bloque no cambia: sin la línea queda más corto.
- Impactos de sync, migración, Docker o despliegue: ninguno. El cambio solo altera el texto que `valmen sync` proyecta en el `CLAUDE.md` de proyectos que ya tienen la importación; no hay migración de datos, ni contenedor, ni despliegue; la reversión es volver al código anterior y correr `valmen sync`.

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra la transición `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar. Decisión D-001 (`valmen agent-decision`, fuente DEL-20261101-001): cuenta como importación propia una línea que es exactamente `@AGENTS.md`, fuera del bloque gestionado y fuera de cercas de código.
- Alcance y exclusiones: solo `mergeClaudeMdBlock` y `renderClaudeMdBlock` en `packages/adapter/src/claude-code.ts`, más pruebas en `tests/claude-code-respuesta.test.ts`. No se toca `projection.ts` (sigue pasando el texto actual de `CLAUDE.md`), `AGENTS.md`, el estilo de salida, `settings.json`, `.worktreeinclude`, la config ni los demás runtimes. No se agrega aviso al omitir la línea.
- Pasos ordenados:
  1. Pruebas primero, en rojo: en `tests/claude-code-respuesta.test.ts` agregar `describe("R-SUB-003: el bloque no duplica la importación de AGENTS.md")` con los casos de C1 a C5, usando `mergeClaudeMdBlock` y `syncProject` como los casos vecinos de `R-RESP-003`; correr `npx vitest run tests/claude-code-respuesta.test.ts` y observar en rojo C1, C4 y C5 (C2 y C3 ya pasan con el código actual y quedan como contraste). (C1, C2, C3, C4, C5)
  2. En `packages/adapter/src/claude-code.ts`, `renderClaudeMdBlock(conImportacion = true)`: la línea `"@AGENTS.md"` solo entra si `conImportacion`; sin argumento el resultado es idéntico al actual. (C6)
  3. En el mismo archivo, nueva función `importaAgentsFuera(texto: string): boolean` (privada al módulo): recorre las líneas del texto sin el bloque gestionado, alterna el estado de cerca al ver una línea que empieza con tres acentos graves o tres virgulillas (tras `trim`) y devuelve verdadero si alguna línea fuera de cerca cumple `trim() === "@AGENTS.md"`. (C1, C3)
  4. En `mergeClaudeMdBlock`, tras validar los marcadores, calcular `fuera` (el texto sin lo comprendido entre `CLAUDE_MD_BEGIN` y `CLAUDE_MD_END`, o el texto entero si no hay bloque) y construir `renderClaudeMdBlock(!importaAgentsFuera(fuera))`; para `actual` vacío o `null` queda `renderClaudeMdBlock()`. Los dos `return` finales y la validación de marcadores no cambian. (C1, C2, C4, C5)
  5. Correr `npx vitest run tests/claude-code-respuesta.test.ts tests/proyeccion-denegados.test.ts` (nuevas en verde y regresión sin editar nada existente) y `npx tsc --build tsconfig.build.json`; el `CLAUDE.md` de este repositorio no cambia (su importación vive dentro del bloque), comprobado con `node packages/cli/dist/main.js sync --check` tras compilar. (C6, C7)
  6. Entrega: contrato en `## Pruebas`, criterios marcados, consumo de IA registrado, `valmen secrets`, commit solo con `git add` explícito de `packages/adapter/src/claude-code.ts`, `tests/claude-code-respuesta.test.ts` y el ticket.
- Impactos declarados: ninguno. `sync_impact`, `migration_impact` y `docker_impact` están en falso: no hay datos sincronizados, orden de migración ni imagen que publicar; el único efecto es que el próximo `valmen sync` de un proyecto con importación propia reescribe su `CLAUDE.md` sin la línea duplicada.
- Tamaño previsto: unas 90 líneas (20 de producción, 70 de pruebas), 7 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 600`).
- Rollback (obligatorio): revertir el commit del ticket (cambio de texto en un módulo y sus pruebas) y correr `valmen sync` para que el bloque vuelva a llevar siempre `@AGENTS.md`; el `CLAUDE.md` de la persona queda intacto fuera del bloque y no hay datos que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: Con un `CLAUDE.md` que importa `@AGENTS.md` fuera del bloque, `mergeClaudeMdBlock` devuelve un texto con una sola línea `@AGENTS.md` (R-SUB-003)
      <!-- test: npx vitest run tests/claude-code-respuesta.test.ts -->
- [x] C2: Con un `CLAUDE.md` sin importación propia, el bloque gestionado conserva la línea `@AGENTS.md`
      <!-- test: npx vitest run tests/claude-code-respuesta.test.ts -->
- [x] C3: Una línea `@AGENTS.md` dentro de una cerca de código no cuenta como importación propia y el bloque conserva la suya
      <!-- test: npx vitest run tests/claude-code-respuesta.test.ts -->
- [x] C4: Un bloque viejo que traía la línea se reescribe sin ella cuando la importación propia está afuera, y una segunda fusión da el mismo texto
      <!-- test: npx vitest run tests/claude-code-respuesta.test.ts -->
- [x] C5: Tras `syncProject` sobre un proyecto con `CLAUDE.md` propio que importa `@AGENTS.md`, el archivo tiene una sola línea `@AGENTS.md` y `sync --check` sale con código 0
      <!-- test: npx vitest run tests/claude-code-respuesta.test.ts -->
- [x] C6: `renderClaudeMdBlock()` sin argumentos sigue devolviendo el bloque de diez líneas o menos con `@AGENTS.md` y «prevalece» (prueba existente de `R-RESP-003`, sin editar)
      <!-- test: npx vitest run tests/claude-code-respuesta.test.ts -->
- [x] C7: `sync` en un proyecto sin `CLAUDE.md` propio sigue escribiendo un `CLAUDE.md` que contiene `@AGENTS.md` (prueba existente de regresión en `tests/proyeccion-denegados.test.ts`, sin editar)
      <!-- test: npx vitest run tests/proyeccion-denegados.test.ts -->

## Puntos

```json
[]
```

## Implementación

- `packages/adapter/src/claude-code.ts`: `renderClaudeMdBlock(conImportacion = true)` omite la línea `@AGENTS.md` solo si es falso (sin argumento, idéntico al anterior); nueva `importaAgentsFuera(texto)` (privada) recorre las líneas fuera de cercas (``` o ~~~) y detecta una línea que es exactamente `@AGENTS.md`; `mergeClaudeMdBlock` calcula el texto fuera del bloque gestionado y renderiza con `!importaAgentsFuera(fuera)`. Para `actual` vacío o `null` queda el bloque completo. Marcadores y los dos `return` finales sin cambios.
- `tests/claude-code-respuesta.test.ts`: `describe("R-SUB-003 ...")` con una tabla de casos (C1 a C4: una línea, idempotencia, bloque presente), una comprobación de que lo de afuera queda intacto y la de `syncProject` + `--check` (C5). Antes del cambio fallaron C1, C4 y C5 (3 de 20) y C2, C3 pasaban como contraste; después pasan los 20.
- Pruebas existentes (`R-RESP-003` y `tests/proyeccion-denegados.test.ts`): sin editar y en verde.
- Comprobación con el `CLAUDE.md` de este repositorio: `mergeClaudeMdBlock(CLAUDE.md) === CLAUDE.md` (no cambia; su importación vive dentro del bloque). `valmen sync --check` en el worktree lista 96 archivos faltantes porque el worktree recién creado no tiene los generados, con o sin este cambio (mismo código de salida con `git stash`); `CLAUDE.md` no aparece entre ellos.

## Pruebas

- Directorio: raíz del repositorio (o del worktree).
- Comando: `npx vitest run tests/claude-code-respuesta.test.ts tests/proyeccion-denegados.test.ts`
- Resultado esperado: 2 archivos, 53 pruebas, todas en verde (C1 a C5 en el primero; C6 es la prueba existente `R-RESP-003` y C7 la regresión de `proyeccion-denegados`).
- Compilación: `npx tsc --build tsconfig.build.json` sin errores.
- Validación manual: en un proyecto con `CLAUDE.md` propio que ya tiene la línea `@AGENTS.md`, correr `valmen sync`: el archivo queda con una sola línea `@AGENTS.md` y `valmen sync --check` sale 0.
- Ambiente: Node 24, `npm install` hecho; sin red ni servicios.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/claude-code-respuesta.test.ts tests/proyeccion-denegados.test.ts -> 2 archivos -> Test Files 2 passed (2)  Tests 53 passed (53) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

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
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-02",
    "kind": "automated-test",
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/claude-code-respuesta.test.ts tests/proyeccion-denegados.test.ts -> 2 archivos -> Test Files 2 passed (2)  Tests 53 passed (53) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:c7b74f6fe1e983882c6e16ddba2b917d31ea9c1b79b152e0fd6bb04e6c1dabe7",
    "point_id": null,
    "affected_files": [
      "packages/adapter/src/claude-code.ts",
      "tests/claude-code-respuesta.test.ts"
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
    "technical_summary": "El bloque gestionado de CLAUDE.md omite @AGENTS.md si el archivo ya lo importa fuera del bloque.",
    "functional_summary": "Claude Code ya no carga AGENTS.md dos veces en cada sesión y subagente.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Al correr valmen sync en cada proyecto."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-01",
    "session_reference": null,
    "model": "claude-sonnet-5-5",
    "reasoning_effort": "high",
    "notes": "Subagente de implementación; la sesión no expone números de tokens ni coste.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-BUGFIX-ADAPTER-CLAUDE-MD-SIN-IMPORT-DUPLICADO-20261101",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a39e65c75e95ca975",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a39e65c75e95ca975, leído de su transcripción. claude-sonnet-5-5: entrada 58, escritura de caché 109754, lectura de caché 2386566, salida 17786. El total incluye la caché leída.",
    "input_tokens": 109812,
    "output_tokens": 17786,
    "total_tokens": 2514164,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a39e65c75e95ca975",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ae10d7d90debd8601",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ae10d7d90debd8601, leído de su transcripción. claude-sonnet-5-5: entrada 36, escritura de caché 62686, lectura de caché 1405678, salida 8626. El total incluye la caché leída.",
    "input_tokens": 62722,
    "output_tokens": 8626,
    "total_tokens": 1477026,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ae10d7d90debd8601",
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
    "at": "2026-11-01T22:53:55.136Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-01T22:58:07.615Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-01T22:59:22.372Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"Qué cuenta como «CLAUDE.md ya importa @AGENTS.md fuera del bloque gestionado»\",\"eleccion\":\"Una línea que es exactamente @AGENTS.md (espacios alrededor admitidos), fuera del bloque gestionado y fuera de cercas de código (``` o ~~~)\",\"alternativas\":[\"Cualquier aparición del texto @AGENTS.md\",\"También @./AGENTS.md y menciones dentro de una frase\"],\"criterio\":\"Conservadora: si la detección falla en un caso raro el bloque conserva la línea (importación duplicada, nunca ausente); Claude Code no resuelve importaciones dentro de bloques de código; la spec R-SUB-003 habla de una importación de la persona, no de una mención\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/spec/s1-subagentes/spec.md:28-41; packages/adapter/src/claude-code.ts:310-323\",\"reversion\":\"Revertir el commit del ticket y correr valmen sync: el bloque vuelve a llevar siempre @AGENTS.md\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-01T22:59:57.717Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-01T23:01:24.968Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:8ea991382886adb5917d1e2aee964a70ea468128ca45ddd7afe46c906e8b8ff0\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-BUGFIX-ADAPTER-CLAUDE-MD-SIN-IMPORT-DUPLICADO-20261101-plan-1\",\"receiptStateHash\":\"sha256:abaa2889bb64c85005b764b342fee4da4ac17bc61722601b33c93b93c657cebf\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-01T23:01:25.443Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:8ea991382886adb5917d1e2aee964a70ea468128ca45ddd7afe46c906e8b8ff0."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-01T23:01:25.443Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-01T23:01:42.713Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-01T23:03:49.652Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-01T23:03:55.815Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-01T23:04:08.417Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":67,\"borradas\":5,\"total\":72,\"tope\":600,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:12.576Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T01:09:58.847Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T01:09:59.505Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:46.050Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:29.350Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:29.614Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:29.890Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:30.119Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:30.346Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:30.568Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:30.789Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
