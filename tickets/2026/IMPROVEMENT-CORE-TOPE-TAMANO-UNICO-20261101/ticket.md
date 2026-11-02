---
schema_version: 2
id: IMPROVEMENT-CORE-TOPE-TAMANO-UNICO-20261101
title: Un solo tope de líneas leído de la configuración al descomponer y al entregar
type: IMPROVEMENT
module: CORE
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

# IMPROVEMENT-CORE-TOPE-TAMANO-UNICO-20261101

## Solicitud original

Parte del sprint: Las bases que no dependen de nada: un solo tope de tamaño leído de la configuración, una sola regla de dependencia, CLAUDE.md sin la importación duplicada, show por sección y brief con sus comandos, gate-decide con motivo por proposición, cleanup --confirm negado a un agente y consumo medido desde las transcripciones.
- R-TAM-001: El tope de líneas DEBE ser uno y leerse de la configuración
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El tope de líneas DEBE ser uno y leerse de la configuración
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 26-oct al 1-nov-2026 que origina la feature (sha256 15f0d9b43670…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
- ¿Cuál es el tope único de líneas? Hoy conviven 600 (`delivery-budget`) y 900 (`TOPE_DE_LINEAS_AL_DESCOMPONER`), y la mediana real de la semana fue 1.300. Decidido por el PO el 2026-11-01 con AskUserQuestion: «900 (Recomendado)». El tope único es 900.

## Descripción funcional

- Alcance: el tope de líneas por ticket que usan el motor de descomposición (`valmen feature decompose`/`materialize` y la ruta del servidor) y el que usan la revisión del plan y el aviso de tamaño al integrar una entrega. Pasa a ser un solo número, `delivery-budget` de `.valmen/config.yaml`. El tope de criterios (`TOPE_DE_CRITERIOS = 20`) queda fuera del alcance.
- Usuario o rol afectado: el PO, que hoy ve dos topes que no coinciden (la descomposición acepta tickets de 900 líneas que la compuerta de plan y la integración marcan sobre el tope de 600), y el arquitecto, los planificadores y el orquestador, que leen esos topes.
- Comportamiento actual: la descomposición compara contra la constante `TOPE_DE_LINEAS_AL_DESCOMPONER = 900`, fija en el código y escrita además a mano en el prompt y en el esquema del arquitecto; la revisión del plan y el aviso de entrega comparan contra `delivery-budget` (600 en este repositorio, 600 por defecto sin la clave). Cambiar `delivery-budget` no mueve el tope al descomponer.
- Comportamiento esperado: los dos flujos comparan contra el mismo número, leído de `delivery-budget`; con `delivery-budget: 900`, una feature descompuesta y una entrega integrada comparan ambas contra 900 (escenario de R-TAM-001 en `.valmen/features/corrida-eficiente/spec/s9-tamano/spec.md`). El valor lo decidió el PO: 900 (ver «Supuestos y decisiones pendientes»).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): hay dos fuentes del tope de líneas. (1) `packages/engine/src/tope-descomposicion.ts:18` declara `TOPE_DE_LINEAS_AL_DESCOMPONER = 900` y `ticketsSobreElTope` lo compara en `:49-51`; `assertDentroDelTope` lo nombra en el error en `:73-74`. El comentario `:9-11` dice a propósito que «es una constante propia y no `delivery-budget`». (2) `packages/engine/src/tamano-entrega.ts:56-72` (`topeDeEntrega`) lee `delivery-budget` de `.valmen/config.yaml` con 600 por defecto (`:12`), y lo usan `registrarEntrega` (`:75-79`) y la revisión del plan en `packages/engine/src/revision-previa.ts:408-416`. Además el 900 está duplicado como texto en el prompt del arquitecto `packages/engine/src/decompose.ts:470-474` (regla 7 de `SISTEMA_DESCOMPOSICION`), en la descripción del esquema `packages/engine/src/decompose.ts:502-505` (`ESQUEMA_DESCOMPOSICION`, «como máximo 900») y en el comentario `packages/engine/src/decompose.ts:350`. Ninguno de esos tres textos se deriva de la constante, así que hay hoy cuatro lugares con el número. `.valmen/config.yaml:33` declara `delivery-budget: 600`.
- Hipótesis pendientes: (a) el valor por defecto sin la clave: hoy 600 en `tamano-entrega.ts:12`; con un solo tope, la decisión del PO («900») sugiere que el valor por defecto también sea 900, lo que cambia a propósito el comportamiento que fijan pruebas existentes; se decide en el plan y se registra con `valmen agent-decision`. (b) Cómo llega el tope al prompt: `SISTEMA_DESCOMPOSICION` y `ESQUEMA_DESCOMPOSICION` son constantes exportadas que el CLI y el servidor pasan tal cual; para que lleven el número de la configuración tienen que pasar a construirse con el tope (por ejemplo una función que reciba `root` o el número), y el plan elige la forma. Sin comprobar todavía si hay consumidores fuera del monorepo de esas constantes (`packages/engine/src/index.ts:32-33` las reexporta).
- Consumidores afectados: `packages/engine/src/decompose.ts:353` (`assertDentroDelTope` al descomponer, con `exigirEstimacion: true`) y `packages/engine/src/materialize.ts:580` (al materializar, con `exigirEstimacion: false`; recibe `paths.root`); `packages/cli/src/features.ts:388,394` y `packages/server/src/server.ts:944,950`, que pasan `SISTEMA_DESCOMPOSICION` y `ESQUEMA_DESCOMPOSICION` al modelo; `packages/engine/src/revision-previa.ts:408` (hallazgo `excede_el_tope_sin_decision`); `packages/engine/src/worktree-integrar.ts:150` y `packages/engine/src/integration-commit.ts:347` (`registrarEntrega`, evento `delivery-size`); `packages/engine/src/journey-handoff.ts:27` solo lee el `tope` guardado en eventos ya registrados, no cambia. Pruebas que fijan los valores actuales: `tests/tope-tamano-descomposicion.test.ts:136-137` (borde de 900 aceptado, en un laboratorio sin `delivery-budget`) y `:289-291` (el prompt nombra «900 líneas»); `tests/entrega-tope.test.ts:92-98` (600 por defecto), `:190`, `:218-232` (900 contra el tope de 600 por defecto); `tests/plan-tamano.test.ts:138-145` y `:182-189` (600 por defecto). Textos que nombran el número: `.valmen/skills/descomposicion/SKILL.md:14` («unas 900») y la plantilla `packages/core/src/template.ts:120-122`, que ya remite a `delivery-budget`.
- Archivos y flujo investigados: descomponer: `decomposeFeature` (`packages/engine/src/decompose.ts:311`) llama al modelo con el prompt de `SISTEMA_DESCOMPOSICION`, relee el YAML y corta con `assertDentroDelTope` antes de escribir `tickets.yaml`; materializar: `materializeFeature` (`packages/engine/src/materialize.ts:567-584`) repite el corte para grafos escritos a mano. Entregar: la integración (`worktree-integrar.ts:150`, `integration-commit.ts:347`) mide el diff con `medirEntrega` y compara con `topeDeEntrega(root)`; avisa, no bloquea. Planificar: `revision-previa.ts:404-418` compara «Tamaño previsto» con `topeDeEntrega(input.root)`. No hay ciclo de importación si `tope-descomposicion.ts` pasa a usar `topeDeEntrega`: `tamano-entrega.ts` solo importa de `@valmen/core`. Memoria consultada (`buscar_memoria`): sin antecedentes de este síntoma; AP-011 y AP-013 (`.valmen/memory/aprendizajes.md:92,107`) tratan de la descomposición pero no del tope.
- Riesgos y compatibilidad: (1) Con el código cambiado y `delivery-budget: 600` en `.valmen/config.yaml:33`, la descomposición de este repositorio pasaría a rechazar tickets de 601 a 900 líneas hasta que la configuración diga 900: cambiar `.valmen/config.yaml` lo hace el orquestador al integrar, no este ticket, y el plan lo declara. (2) Proyectos que usan el harness sin `delivery-budget` cambian de tope por defecto si el plan sube el valor por defecto; los que lo declaran pasan a descomponer contra su propio número (SaiOpenCloud, por ejemplo). (3) Las pruebas existentes que fijan 600 por defecto o «900 líneas» en el prompt se ponen en rojo a propósito; el plan las declara una por una, como pide el estándar de pruebas. (4) Los eventos `delivery-size` ya registrados guardan su `tope`; no se reescriben (append-only). (5) Cambiar la firma de constantes exportadas (`SISTEMA_DESCOMPOSICION`, `ESQUEMA_DESCOMPOSICION`, `TOPE_DE_LINEAS_AL_DESCOMPONER`) rompe a quien las importe; dentro del monorepo son el CLI, el servidor y las pruebas.
- Impactos de sync, migración, Docker o despliegue: ninguno; es lógica del motor del harness y un texto de prompt, sin datos sincronizados, migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; con APPROVE se aprueba con `valmen approve-by-authorization` bajo la autorización vigente del PO y se ratifica con `valmen ratify` antes de cerrar; con REVIEW decide el revisor (`valmen review-agent --record`); con BLOCK se detiene y se reporta.
- Modo: harness completo (feature corrida-eficiente, sprint S1); toca el motor, el CLI y el servidor.
- Alcance: un solo tope de líneas por ticket, `delivery-budget` de `.valmen/config.yaml`, usado al descomponer, al materializar, en la revisión del plan y en el aviso de entrega; el valor por defecto sin la clave pasa de 600 a 900 (decisión D-002); el prompt y el esquema del arquitecto se construyen con ese número (decisión D-003).
- Exclusiones: el tope de criterios (`TOPE_DE_CRITERIOS = 20`, `packages/engine/src/revision-previa.ts:57`) no cambia; los eventos `delivery-size` ya registrados no se reescriben; `.valmen/config.yaml` no se toca en este ticket: **el orquestador cambia `delivery-budget: 600` por `delivery-budget: 900` (`.valmen/config.yaml:33`) al integrar**, y hasta entonces este repositorio descompone contra 600; la skill `.valmen/skills/descomposicion/SKILL.md:14` («unas 900») queda igual, porque coincide con el valor decidido y cambiarla obliga a regenerar las proyecciones con `valmen sync`.
- Pasos ordenados:
  1. Pruebas primero, en `tests/tope-unico.test.ts` (nuevo), observadas en rojo antes de tocar el código: un laboratorio temporal con `.valmen/config.yaml` que declara `delivery-budget` según el caso, la feature y la spec de prueba como en `tests/tope-tamano-descomposicion.test.ts`, y un `callModel` falso para `decomposeFeature`. Cubren C1 a C12, C19, C20; C10 y C11 interceptan el `fetch` (`fetchImpl` en `handleApi`, `vi.stubGlobal("fetch", …)` para `featureDecompose`) y leen `messages[0].content` del cuerpo enviado. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12, C19, C20)
  2. `packages/engine/src/tamano-entrega.ts`: `TOPE_DE_ENTREGA_POR_DEFECTO` pasa a exportarse como `TOPE_DE_LINEAS_POR_DEFECTO = 900` (`:12`); `topeDeEntrega(root)` (`:56-72`) queda como la única lectura del tope y su comentario dice que lo usan la entrega, el plan y la descomposición. `pasaElTope` sale de `registrarEntrega` (`packages/engine/src/tamano-entrega.ts:75-79`), que no cambia: devuelve `pasaElTope: medida.total > tope`, con `tope = topeDeEntrega(root)`; es una comparación estricta, así que una entrega igual al tope no lo pasa. (C5, C7, C20)
  3. `packages/engine/src/tope-descomposicion.ts`: se borra `TOPE_DE_LINEAS_AL_DESCOMPONER` (`:18`) y el comentario `:9-11`; `ticketsSobreElTope` y `assertDentroDelTope` reciben el tope en `opciones.topeDeLineas: number` y lo usan en la comparación (`:49-51`) y en el mensaje (`:73-74`). (C1, C3, C4, C6, C12)
  4. `packages/engine/src/decompose.ts`: `decomposeFeature` (`:353`) pasa `topeDeLineas: topeDeEntrega(root)`; `SISTEMA_DESCOMPOSICION` (`:443`) se reemplaza por `sistemaDescomposicion(topeDeLineas: number): string`, que escribe el número en la regla 7 (`:470-474`); `ESQUEMA_DESCOMPOSICION` (`:480`) se reemplaza por `esquemaDescomposicion(topeDeLineas: number)`, con «como máximo N» en `estimated_lines` (`:504`); el comentario `:350` deja de nombrar 900. (C1, C2, C4, C6, C8, C9)
  5. `packages/engine/src/materialize.ts:580`: `assertDentroDelTope` recibe `topeDeLineas: topeDeEntrega(paths.root)`. (C3)
  6. `packages/engine/src/index.ts:32-33` (`export * from "./tamano-entrega.js"` y `export * from "./tope-descomposicion.js"`) y `:105` (`export * from "./decompose.js"`): los reexports se conservan como `export *`, de modo que `@valmen/engine` deja de exportar `TOPE_DE_LINEAS_AL_DESCOMPONER`, `SISTEMA_DESCOMPOSICION` y `ESQUEMA_DESCOMPOSICION` al borrarlos en sus módulos, y pasa a exportar `TOPE_DE_LINEAS_POR_DEFECTO`, `sistemaDescomposicion` y `esquemaDescomposicion`; se confirma con `rg` que ningún paquete del monorepo (`packages/*/src`) ni prueba (`tests/`) importa las constantes borradas, y la prueba `tests/tope-unico.test.ts` importa `* as engine from "@valmen/engine"` para comprobar los dos lados del reexport. (C12, C19)
  7. `packages/cli/src/features.ts:388,394` (`featureDecompose`) y `packages/server/src/server.ts:944,950` (ruta `POST /api/features/:slug/decompose`): llaman a `sistemaDescomposicion(topeDeEntrega(root))` y `esquemaDescomposicion(topeDeEntrega(root))` con la raíz que ya reciben (`root`, `context.root`). (C10, C11)
  8. Pruebas existentes que cambian a propósito, porque el plan cambia el comportamiento que fijan (estándar «una prueba existente en rojo no se edita» salvo que el plan lo declare): `tests/tope-tamano-descomposicion.test.ts:30-31,263-291` y `tests/feature-decompose.test.ts:26,492-493` pasan de las constantes a `sistemaDescomposicion(900)`/`esquemaDescomposicion(900)` con las mismas aserciones (motivo: D-003 quita las constantes); `tests/entrega-tope.test.ts:92-98` espera 900 por defecto, `:190` espera `tope: 900`, `:218-232` miden 1000 líneas contra el tope de 900 (motivo: D-002); `tests/plan-tamano.test.ts:138-145` espera «900» en el mensaje y `:182-189` declara 1000 líneas sin la clave (motivo: D-002); `tests/entrega-tope.test.ts:317-323` («C15 commitea un ticket de 900 líneas con tope de 400») escribe `delivery-budget: 400` en el `config.yaml` de su laboratorio, que hoy solo trae `project-id` (`:264`) y dependía del 600 por defecto para dar `pasaElTope: true` (motivo: D-002). Cualquier otra prueba existente que se ponga en rojo detiene la implementación y se reporta en el ticket. (C13, C14, C15, C16)
  9. Verificación: `npx vitest run tests/tope-unico.test.ts tests/tope-tamano-descomposicion.test.ts tests/feature-decompose.test.ts tests/materializar-feature.test.ts tests/entrega-tope.test.ts tests/plan-tamano.test.ts tests/features-view.test.ts` y `npx tsc --build tsconfig.build.json`; luego `valmen gate qa-mechanical` con el evaluador `command`. (C1 a C20)
- Consumidores de las firmas que cambian (búsqueda `grep -rn` sobre `packages/*/src` y `tests/`, sin `dist/`), con el paso que ajusta cada uno o la regresión que lo cubre:
  - `TOPE_DE_ENTREGA_POR_DEFECTO`: no se exporta; solo lo usa `packages/engine/src/tamano-entrega.ts:12,63,68,70` → paso 2 lo renombra a `TOPE_DE_LINEAS_POR_DEFECTO` en esas cuatro líneas; C7.
  - `TOPE_DE_LINEAS_AL_DESCOMPONER`: `packages/engine/src/tope-descomposicion.ts:18,49,51,74` → paso 3; sin importadores fuera del módulo; C12.
  - `ticketsSobreElTope`: solo `packages/engine/src/tope-descomposicion.ts:70` (dentro de `assertDentroDelTope`) → paso 3 le pasa `opciones` con `topeDeLineas`; C1, C6.
  - `assertDentroDelTope`: `packages/engine/src/decompose.ts:353` → paso 4; C1, C2, C4, C6, C14. `packages/engine/src/materialize.ts:580` → paso 5; C3, C17.
  - `SISTEMA_DESCOMPOSICION`, `ESQUEMA_DESCOMPOSICION`: `packages/cli/src/features.ts:388,394` → paso 7; C11. `packages/server/src/server.ts:944,950` → paso 7; C10, C18. `tests/feature-decompose.test.ts:26,492-493` y `tests/tope-tamano-descomposicion.test.ts:30-31,263-291` → paso 8; C13, C14.
  - `topeDeEntrega`: `packages/engine/src/revision-previa.ts:408` sin cambio de firma → regresión C16; `tests/entrega-tope.test.ts:96,98,106` → paso 8; C15.
  - `registrarEntrega` (sin cambio de firma, cambia el tope por defecto): `packages/engine/src/worktree-integrar.ts:150` → regresión C15; `packages/engine/src/integration-commit.ts:347` → regresión C15 (`tests/entrega-tope.test.ts:317-323`, paso 8).
  - Lectores de `pasaElTope` ya registrado, sin cambio: `packages/engine/src/worktree-integrar.ts:194`, `packages/engine/src/journey-handoff.ts:192`, `packages/engine/src/notify.ts:833` leen el valor guardado en el evento `delivery-size`; los cubre C15.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores.
- Tamaño previsto: unas 330 líneas (60 de producción, 270 de pruebas entre la prueba nueva y las existentes que cambian), 20 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <hash>`); no deja datos ni configuración que deshacer. Si el orquestador ya subió `delivery-budget` a 900, se puede dejar: con el código anterior solo afecta a la revisión del plan y al aviso de entrega.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-TAM-001): con `delivery-budget: 700`, `decomposeFeature` rechaza un grafo con un ticket estimado en 800 líneas sin escribir `tickets.yaml`.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C2 (R-TAM-001): con `delivery-budget: 1000`, `decomposeFeature` acepta un ticket estimado en 950 líneas.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C3 (R-TAM-001): con `delivery-budget: 700`, `materializeFeature` no crea ningún ticket cuando el grafo trae uno estimado en 800 líneas.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C4 (R-TAM-001): el error del tope al descomponer con `delivery-budget: 700` nombra el tope de 700 líneas.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C5 (R-TAM-001): con `delivery-budget: 900`, `registrarEntrega` (`packages/engine/src/tamano-entrega.ts:75`) devuelve `tope: 900` con `pasaElTope: true` para una entrega de 901 líneas, que es estrictamente mayor que el tope.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C6 (R-TAM-001): con `delivery-budget: 900`, `decomposeFeature` rechaza un ticket estimado en 901 líneas.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C7 (R-TAM-001): sin `delivery-budget` en `.valmen/config.yaml`, `topeDeEntrega` devuelve 900.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C8 (R-TAM-001): `sistemaDescomposicion(700)` nombra «700 líneas» en la regla del tamaño.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C9 (R-TAM-001): `esquemaDescomposicion(700)` describe `estimated_lines` con «como máximo 700».
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C10 (R-TAM-001): la ruta `POST /api/features/:slug/decompose` envía al arquitecto un mensaje de sistema con el tope de `delivery-budget: 700`.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C11 (R-TAM-001): `featureDecompose` del CLI envía al arquitecto un mensaje de sistema con el tope de `delivery-budget: 700`.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C12 (R-TAM-001): `@valmen/engine` ya no exporta `TOPE_DE_LINEAS_AL_DESCOMPONER`.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C13 (regresión de `valmen feature decompose`): `tests/tope-tamano-descomposicion.test.ts` pasa completo.
      <!-- test: npx vitest run tests/tope-tamano-descomposicion.test.ts -->
- [x] C14 (regresión de `valmen feature decompose`): `tests/feature-decompose.test.ts` pasa completo.
      <!-- test: npx vitest run tests/feature-decompose.test.ts -->
- [x] C15 (regresión de la integración de una entrega): `tests/entrega-tope.test.ts` pasa completo.
      <!-- test: npx vitest run tests/entrega-tope.test.ts -->
- [x] C16 (regresión de `valmen precheck plan`): `tests/plan-tamano.test.ts` pasa completo.
      <!-- test: npx vitest run tests/plan-tamano.test.ts -->
- [x] C17 (regresión de `valmen feature materialize`): `tests/materializar-feature.test.ts` pasa completo.
      <!-- test: npx vitest run tests/materializar-feature.test.ts -->
- [x] C18 (regresión de la ruta `POST /api/features/:slug/decompose`): `tests/features-view.test.ts` pasa completo.
      <!-- test: npx vitest run tests/features-view.test.ts -->
- [x] C19 (R-TAM-001): `@valmen/engine` reexporta `sistemaDescomposicion`, `esquemaDescomposicion`, `TOPE_DE_LINEAS_POR_DEFECTO` desde `packages/engine/src/index.ts`.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->
- [x] C20 (R-TAM-001): con `delivery-budget: 900`, `registrarEntrega` devuelve `pasaElTope: false` para una entrega de exactamente 900 líneas.
      <!-- test: npx vitest run tests/tope-unico.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecha según el plan aprobado, en modo harness completo.

- `packages/engine/src/tamano-entrega.ts`: `TOPE_DE_LINEAS_POR_DEFECTO = 900` (exportado); `topeDeEntrega` es la única lectura del tope.
- `packages/engine/src/tope-descomposicion.ts`: se borra `TOPE_DE_LINEAS_AL_DESCOMPONER`; `ticketsSobreElTope` y `assertDentroDelTope` reciben `topeDeLineas` en `opciones`.
- `packages/engine/src/decompose.ts`: `decomposeFeature` pasa `topeDeEntrega(root)`; `SISTEMA_DESCOMPOSICION` y `ESQUEMA_DESCOMPOSICION` pasan a `sistemaDescomposicion(tope)` y `esquemaDescomposicion(tope)`.
- `packages/engine/src/materialize.ts`: `assertDentroDelTope` recibe `topeDeEntrega(paths.root)`.
- `packages/cli/src/features.ts` (`featureDecompose`) y `packages/server/src/server.ts` (`POST /api/features/:slug/decompose`): construyen el prompt y el esquema con el tope del proyecto.
- Pruebas existentes cambiadas a propósito, como declara el paso 8 del plan (D-002 y D-003): `tests/tope-tamano-descomposicion.test.ts` y `tests/feature-decompose.test.ts` (de las constantes a `sistemaDescomposicion(900)`/`esquemaDescomposicion(900)`, mismas aserciones); `tests/entrega-tope.test.ts` (C4 espera 900; C7 `tope: 900`; C10 y C11 miden 1000 líneas contra 900; C15 escribe `delivery-budget: 400` en su laboratorio); `tests/plan-tamano.test.ts` (C5 espera «900»; C10 declara 1000 líneas sin la clave). Ninguna otra prueba existente se puso en rojo.
- No se tocó `.valmen/config.yaml`: el orquestador cambia `delivery-budget` a 900 al integrar.
- Prueba nueva `tests/tope-unico.test.ts`, observada en rojo antes del código (10 de 13 fallaban) y en verde después.

## Pruebas

- Directorio: raíz del repositorio (o del worktree del ticket).
- Comando: `npx vitest run tests/tope-unico.test.ts tests/tope-tamano-descomposicion.test.ts tests/feature-decompose.test.ts tests/materializar-feature.test.ts tests/entrega-tope.test.ts tests/plan-tamano.test.ts tests/features-view.test.ts` y `npx tsc --build tsconfig.build.json`.
- Resultado esperado: 7 archivos, 141 pruebas en verde; la compilación sin errores. Verificado en la implementación; también en verde `tests/worktree-integrar.test.ts`, `tests/notify*`, `tests/revision-previa*` y `tests/journey*` (167 pruebas).
- Validación manual: ninguna; no toca interfaz.
- Entorno: Node 24; sin red ni servicios (los `fetch` de C10 y C11 son falsos).
- Limitación: la suite completa la corre el orquestador al integrar. `tsc --noEmit -p tsconfig.json` ya traía un error en `tests/vista-tickets-turno.test.ts`, ajeno al ticket.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/entrega-tope.test.ts tests/feature-decompose.test.ts tests/features-view.test.ts tests/materializar-feature.test.ts tests/plan-tamano.test.ts tests/tope-tamano-descomposicion.test.ts tests/tope-unico.test.ts -> 7 archivos -> Test Files 7 passed (7)  Tests 143 passed (143) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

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
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/entrega-tope.test.ts tests/feature-decompose.test.ts tests/features-view.test.ts tests/materializar-feature.test.ts tests/plan-tamano.test.ts tests/tope-tamano-descomposicion.test.ts tests/tope-unico.test.ts -> 7 archivos -> Test Files 7 passed (7)  Tests 143 passed (143) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:5e85e775f69a0ff8a2be3a09d28b44ed7e03b359b520a41700f32f503e985df3",
    "point_id": null,
    "affected_files": [
      "packages/cli/src/features.ts",
      "packages/engine/src/decompose.ts",
      "packages/engine/src/materialize.ts",
      "packages/engine/src/tamano-entrega.ts",
      "packages/engine/src/tope-descomposicion.ts",
      "packages/server/src/server.ts",
      "tests/entrega-tope.test.ts",
      "tests/feature-decompose.test.ts",
      "tests/plan-tamano.test.ts",
      "tests/tope-tamano-descomposicion.test.ts",
      "tests/tope-unico.test.ts"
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
    "technical_summary": "Un solo tope de líneas, delivery-budget de la configuración, al descomponer, materializar y entregar; la constante de 900 deja de ser propia.",
    "functional_summary": "La descomposición y el aviso de entrega comparan contra el mismo número, 900 por decisión del PO.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Sin migración; delivery-budget del harness pasa a 900."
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
    "reasoning_effort": null,
    "notes": "Subagente sonnet de la fase implementación lanzado por el orquestador; la sesión no expone números, por eso se declara manual sin cifras. El gasto completo queda en la sesión del orquestador.",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación sin contador de tokens expuesto",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a4f6f59c78e2a9c40",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a4f6f59c78e2a9c40, leído de su transcripción. claude-opus-5-5: entrada 108, escritura de caché 153900, lectura de caché 5889002, salida 34444. El total incluye la caché leída.",
    "input_tokens": 154008,
    "output_tokens": 34444,
    "total_tokens": 6077454,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a4f6f59c78e2a9c40",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a196f55f69652e208",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a196f55f69652e208, leído de su transcripción. claude-sonnet-5-5: entrada 72, escritura de caché 142867, lectura de caché 3878677, salida 23775. El total incluye la caché leída.",
    "input_tokens": 142939,
    "output_tokens": 23775,
    "total_tokens": 4045391,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a196f55f69652e208",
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
    "at": "2026-11-01T22:53:54.601Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-01T22:56:35.091Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se lanza la ola si la capacidad de la máquina (3) la ocupan 2 worktrees de la corrida pausada de SaiOpenCloud?\",\"eleccion\":\"Subir managed-execution-capacity a 5 en ~/.valmen/bindings.local.yaml mientras dura la corrida y volver a 3 al cerrar\",\"alternativas\":[\"Correr de a uno\",\"Liberar las reservas de la corrida pausada\"],\"criterio\":\"Las reservas pausadas no consumen recursos ahora; liberarlas pondría en riesgo retomar JOR-20261028 y correr de a uno triplica el reloj\",\"fuente\":\"DEL-20261101-001; ~/.valmen/bindings.local.yaml managed-execution-capacity\",\"reversion\":\"Volver managed-execution-capacity a 3\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-01T22:59:09.364Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-01T23:00:56.840Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué tope usa el motor cuando .valmen/config.yaml no declara delivery-budget?\",\"eleccion\":\"900, el mismo número que el PO decidió como tope único\",\"alternativas\":[\"Dejar 600 por defecto\",\"Usar 900 solo al descomponer y 600 al entregar\"],\"criterio\":\"R-TAM-001 pide un solo tope y el PO eligió 900 el 2026-11-01; con 600 por defecto un proyecto sin la clave rechazaría al descomponer tickets que hoy se aceptan (601 a 900)\",\"fuente\":\"packages/engine/src/tamano-entrega.ts:12; packages/engine/src/tope-descomposicion.ts:18; ticket «Supuestos y decisiones pendientes»\",\"reversion\":\"Volver TOPE_DE_LINEAS_POR_DEFECTO a 600 en packages/engine/src/tamano-entrega.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-01T23:00:57.254Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cómo llega el tope configurado al prompt y al esquema del arquitecto?\",\"eleccion\":\"Funciones sistemaDescomposicion(topeDeLineas) y esquemaDescomposicion(topeDeLineas) que reemplazan a las constantes; el CLI y el servidor las llaman con topeDeEntrega(root)\",\"alternativas\":[\"Mantener las constantes con 900 fijo\",\"Constantes con un marcador que se reemplaza\"],\"criterio\":\"Una constante con el número escrito es una segunda fuente del tope, que es lo que R-TAM-001 elimina; quitar la constante hace que el compilador encuentre cada uso\",\"fuente\":\"packages/engine/src/decompose.ts:443,480; packages/cli/src/features.ts:388; packages/server/src/server.ts:944\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-01T23:02:34.899Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-01T23:06:39.951Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-IMPROVEMENT-CORE-TOPE-TAMANO-UNICO-20261101-plan-1\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C12, la cobertura de criterios y la compatibilidad quedan respaldadas. Pero el plan no incluye el reexport de `packages/engine/src/index.ts:32-33`, que el diagnóstico señaló, así que no responde por completo a la investigación. Con una proposición no respaldada, la decisión es rechazar.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-01T23:10:56.655Z",
    "action": "reviewer-rejected",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-IMPROVEMENT-CORE-TOPE-TAMANO-UNICO-20261101-plan-2\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"reviewerModel\":\"claude-sonnet-5-5\",\"reason\":\"C5 es ambiguo o contradictorio: pide `pasaElTope: true` para 901 líneas con tope 900, y el artefacto no define `pasaElTope`. La compatibilidad hacia atrás no está verificada: el plan no comprueba quién importa `TOPE_DE_ENTREGA_POR_DEFECTO` ni quién llama a `assertDentroDelTope` o `ticketsSobreElTope` con la firma vieja. La cobertura de criterios y la correspondencia con el diagnóstico sí están respaldadas.\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-01T23:14:17.525Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:dc156e0f3fbeff23cfec4ddbae82061be634ca177bf7d6ba97507db3098902c5\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261101-IMPROVEMENT-CORE-TOPE-TAMANO-UNICO-20261101-plan-3\",\"receiptStateHash\":\"sha256:32fcbc206556e5683fca7450a97017934b8c79013e4c68034f69bb3cded631c2\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-01T23:14:17.970Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:dc156e0f3fbeff23cfec4ddbae82061be634ca177bf7d6ba97507db3098902c5."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-01T23:14:17.970Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-01T23:14:31.379Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-01T23:18:39.783Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-01T23:18:43.428Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-01T23:19:11.824Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":458,\"borradas\":147,\"total\":605,\"tope\":600,\"pasaElTope\":true,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:18.490Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:09:56.170Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:09:56.675Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:51.998Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-009\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:24.376Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:24.807Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:25.183Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:25.438Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:25.782Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:26.073Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:26.339Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
