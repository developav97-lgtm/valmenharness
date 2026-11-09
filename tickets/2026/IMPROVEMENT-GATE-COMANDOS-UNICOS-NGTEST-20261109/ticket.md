---
schema_version: 2
id: IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109
title: El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test
type: IMPROVEMENT
module: GATE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109

## Solicitud original

Parte del sprint: El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test.sh, y los esquemas del recibo, del criterio y de la configuración aceptan lo nuevo sin dejar de leer lo ya escrito.
- R-QAG-001: El gate DEBE correr una sola vez cada comando idéntico de un ticket
- R-QAG-002: El gate DEBERÍA agrupar en una corrida los globs de ng-test.sh de un ticket
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El gate DEBE correr una sola vez cada comando idéntico de un ticket El gate DEBERÍA agrupar en una corrida los globs de ng-test.sh de un ticket
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Modo de trabajo: harness completo (ticket de una feature descompuesta, `pruebas-por-nivel`, sprint S1); su análisis y su plan pasan por las compuertas.
- Alcance: el evaluador por comandos del gate `qa-mechanical` (`evaluateWithCommands`, `packages/gate-command/src/command.ts:443`). Dentro: correr una sola vez los checks de criterios idénticos (R-QAG-001) y agrupar en una invocación los criterios de `ng-test.sh` que solo difieren en el glob (R-QAG-002). Fuera: reutilizar recibos entre corridas o tickets (R-QAG-003, ticket FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109), el esquema del recibo (FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109), la detección de Karma en `classifyEnvironmentFailure` y los checks fijos de otras compuertas.
- Usuario o rol afectado: el agente o la persona que corre `valmen gate qa-mechanical` en un proyecto con muchos criterios sobre el mismo comando; en SaiOpenCloud, sobre todo los tickets de pantallas Angular que declaran `sh .valmen/scripts/ng-test.sh '<glob>'`.
- Comportamiento actual: cada criterio corre su comando aunque otro criterio del mismo ticket declare exactamente el mismo; los criterios de `ng-test.sh` con globs distintos arrancan un Karma cada uno. Solo `manage.py test` y `pytest` se agrupan, y si dos criterios repiten la misma etiqueta, la etiqueta viaja repetida en la corrida conjunta.
- Comportamiento esperado: un comando idéntico (mismo programa, argumentos, directorio, código esperado, tope y directorios de evidencia) corre una vez y su resultado vale para cada criterio que lo declara, con la duración atribuida al primero; los criterios de `ng-test.sh` que solo difieren en el glob corren en una sola invocación con todos los globs y, si esa corrida falla, cada uno corre solo para que el recibo diga cuál falló.

## Diagnóstico

- Memoria: `buscar_memoria` («gate qa-mechanical agrupar comandos repetidos ng-test.sh globs Karma») no devolvió un caso de este síntoma (AP-001, AP-004, AP-005, AP-012 y AP-014 son de otras compuertas); no hay causa raíz previa que citar.
- Causa comprobada (con `ruta:línea`):
  1. R-QAG-001 — no hay deduplicación: `packages/gate/src/dynamic.ts:323-365` (`commandChecksFor`) emite un check por criterio, y `packages/gate-command/src/command.ts:485-488` corre `runCommandCheck` por cada check salvo que la corrida agrupada ya le haya dado resultado. Nada compara un check con los anteriores.
  2. R-QAG-002 — `ng-test.sh` no es agrupable: `packages/gate-command/src/command.ts:369` (`RUNNERS_AGRUPABLES`) solo reconoce `manage.py test` y `pytest`, y `claveDeGrupo` (`command.ts:384`) devuelve `null` para el resto, así que cada criterio va al bucle de `command.ts:485`.
  3. Agregar `ng-test.sh` a esa expresión no basta: `claveDeGrupo` toma la **última** etiqueta como la que varía (`command.ts:383-385`) y `correrGrupo` las pone al final (`command.ts:404-410`). El script de SaiOpenCloud recibe `'<glob>' [proyecto]` (`/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/.valmen/scripts/ng-test.sh:4,8-9`): con el proyecto declarado la última etiqueta es el proyecto, y además el script acepta un solo glob, así que varios globs posicionales se leerían como glob y proyecto.
  4. Efecto colateral comprobado del punto 1 en los agrupables: dos criterios con el mismo `manage.py test X` forman grupo y `correrGrupo` arma `manage.py test X X` (`command.ts:404-410`).
  - Reproducción con datos reales: `/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/.valmen/receipts/FEATURE-CUENTAS-PLAN-PANTALLA-20261028.jsonl:3` (recibo `GR-20261103-FEATURE-CUENTAS-PLAN-PANTALLA-20261028-qa-mechanical-1`, `approve`) tiene 17 `commandResults` con una sola invocación distinta, `sh .valmen/scripts/ng-test.sh **/adm-account-plan*.spec.ts`, y `latencyMs` 1 886 824 (31 min) por 17 Karma que probaron lo mismo; las líneas 4 a 8 del mismo archivo repiten el patrón con 16 a 19 copias.
- Hipótesis pendientes:
  1. Pasar varios globs en un solo argumento con llaves, `{g1,g2}`, hace que Karma corra la unión sin tocar el script. Comprobado en parte: Angular 14.0.2 resuelve `--include` con `glob` 8.0.1 (`/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/FrontEnd/node_modules/@angular-devkit/build-angular/src/builders/karma/find-tests.js:35,72`), y con esa misma biblioteca `{**/adm-account-plan*.spec.ts,**/creacion-manual/**/*.spec.ts}` devuelve 8 archivos, la unión exacta de 7 y 1. Falta una corrida real de Karma con el glob combinado: queda como validación manual en SaiOpenCloud.
  2. Un glob sin comodín (directorio o archivo) recibe un trato especial en `/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/FrontEnd/node_modules/@angular-devkit/build-angular/src/builders/karma/find-tests.js:58-71` que se pierde dentro de llaves; un patrón que no encuentra nada hace fallar al builder (`/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/FrontEnd/node_modules/@angular-devkit/build-angular/src/builders/karma/index.js:115`), así que la corrida conjunta caería al respaldo individual. Se evita sin depender de eso: solo se agrupan globs con comodín y sin llaves ni comas propias.
- Consumidores afectados: `packages/engine/src/evaluators.ts:290` (`evaluateGateBase` llama al evaluador) y `:307-310` (suma `durationMs` para `latencyMs`: con la duración en el primero, la latencia del recibo pasa a ser la real); `packages/engine/src/gate.ts:1011` (falla de entorno por `propositionId`, sigue habiendo un resultado por criterio) y `:1281-1293` (imprime una línea por resultado); `packages/gate/src/receipt.ts:88` (`CommandResultRecord`, no cambia de forma); `packages/engine/src/criteria-marks.ts` y `packages/engine/src/precision.ts:58` leen resultados por criterio o por presencia y no dependen de cuántas invocaciones hubo.
- Archivos y flujo investigados: `valmen gate qa-mechanical` → `commandChecksFor` (`packages/gate/src/dynamic.ts:301`, partición con `partirComando`, `:424`) → `evaluateGateBase` (`packages/engine/src/evaluators.ts:264`) → `evaluateWithCommands` (`packages/gate-command/src/command.ts:443`): validación de proposiciones (`:457-466`), grupos (`:468-483`, `claveDeGrupo` `:378`, `correrGrupo` `:398`), corrida individual y fallas de entorno (`:485-543`). Pruebas vigentes: `tests/comando-corrida-agrupada.test.ts`, `tests/comando-fallo-entorno.test.ts`, `tests/evaluators.test.ts`.
- Riesgos y compatibilidad: (a) un comando con efectos que dependan de correr varias veces dejaría de repetirse; un criterio de un ticket afirma el resultado de su comando, no su repetición, y la deduplicación se limita a checks de criterios (`criterio_NN`), así que los checks fijos de otras compuertas no cambian. (b) Una falla de entorno o un tope agotado del comando único se replica a todos sus criterios como revisión, que es lo mismo que daría cada corrida por separado. (c) La invocación del recibo de un grupo de `ng-test.sh` muestra el glob combinado, igual que hoy la de `manage.py test` muestra todas las etiquetas. (d) El recibo no cambia de esquema: los duplicados llevan el mismo resultado con `durationMs` 0, la convención que ya usa `correrGrupo` (`command.ts:424`). (e) Los recibos ya escritos se leen igual: no se toca la lectura.
- Impactos de sync, migración, Docker o despliegue: ninguno; es un cambio del evaluador local del harness, sin datos sincronizados, migraciones, imágenes ni despliegue.

## Plan

- Gate de plan y aprobación: pendiente; lo decide la política por defecto del PO (`valmen approve-by-authorization` si la compuerta da APPROVE) o el revisor (`valmen review-agent --record` si da REVIEW), no el subagente que planifica.
- Alcance: solo `packages/gate-command/src/command.ts` y una prueba nueva, `tests/comando-unico-ngtest.test.ts`. Exclusiones: R-QAG-003 y el esquema del recibo (otros tickets del sprint), `classifyEnvironmentFailure`, `commandChecksFor` (`packages/gate/src/dynamic.ts:301`), el script `ng-test.sh` de SaiOpenCloud y los checks fijos de otras compuertas.
- Decisiones del agente: D-001 (los globs viajan en un solo argumento entre llaves, `{g1,g2}`) y D-002 (qué cuenta como el mismo comando), registradas con `valmen agent-decision`; se ratifican antes de cerrar.
- Pasos ordenados:
  1. Prueba primero: crear `tests/comando-unico-ngtest.test.ts` con un `ng-test.sh` falso (anota `"$@"` en `invocaciones.log` y sale con 1 si un argumento dice «falla») y el `manage.py` falso de `tests/comando-corrida-agrupada.test.ts`, un `it` por criterio con el nombre que filtra su anotación («C1:» … «C12:»). Correr `npx vitest run tests/comando-unico-ngtest.test.ts` y ver en rojo C1–C6 y C8–C12 (C5 si el intento se cuenta más de una vez); C7 pasa desde el principio porque describe el comportamiento que se conserva (C1–C12).
  2. Comando único (R-QAG-001), en `packages/gate-command/src/command.ts`: función nueva `claveDeIdentidad(check)` que devuelve `null` si el check no es de criterio (`esCriterio`, `:286`) y, si lo es, `JSON.stringify` de `cwd`, `command`, `args`, `expectExitCode`, `timeoutMs`, `artifactDirs`, `as`, `onSuccess` y `onFailure` (D-002). En `evaluateWithCommands` (`:443`), antes de armar los grupos, un mapa `representante` lleva cada check al primero con su misma clave; los grupos (`:468-483`) se arman solo con representantes, así `manage.py test X` repetido no viaja dos veces en `correrGrupo`. En el bucle (`:485-543`) el representante corre como hoy y su desenlace —resultado o `CommandError`— se guarda; cada duplicado lo copia con su `propositionId`, su `description` y `durationMs` 0, y su respuesta sale por el mismo camino de siempre (`:517-542`), en el orden de los checks; un `CommandError` del representante deja a cada duplicado en revisión, como hoy a un criterio suelto (C1, C2, C3, C4, C5, C6, C7).
  3. Grupo de `ng-test.sh` (R-QAG-002), en el mismo archivo: `claveDeGrupo` (`:378`) pasa a devolver la clave y la posición de la etiqueta que varía. Para `manage.py test` y `pytest` la posición sigue siendo la última (`:383-387`). Para un check cuyo programa o argumento termina en `ng-test.sh`, la etiqueta es el argumento que sigue al script y entra en la clave lo que va antes y después (el proyecto); solo se agrupa un glob con comodín (`*`, `?` o `[`) y sin `{`, `}` ni `,`, así `todas` y una ruta sin comodín corren solos. `correrGrupo` (`:398`) arma la invocación conjunta con las etiquetas en esa posición: para `ng-test.sh` un solo argumento `{g1,g2}` (D-001); para los otros, como hoy. Si la corrida conjunta falla o no prueba, el respaldo individual de `:476-488` no cambia (C8, C9, C10, C11, C12).
  4. Regresión: `npx vitest run tests/comando-corrida-agrupada.test.ts`, `npx vitest run tests/comando-fallo-entorno.test.ts` y `npx vitest run tests/evaluators.test.ts` en verde sin editarlas; si alguna se pone en rojo se detiene y se reporta en el ticket (C13, C14, C15).
  5. Compilación: `npx tsc --build tsconfig.build.json` sin errores (C16).
  6. Entrega: `## Pruebas` con los comandos de los pasos 1, 4 y 5 desde la raíz del worktree, y la validación manual C17 para el responsable: en SaiOpenCloud, un ticket con dos criterios `sh .valmen/scripts/ng-test.sh '<glob>'` distintos corre `valmen gate qa-mechanical` y el recibo muestra una sola invocación de Karma cuyo «Executed N of N» suma los specs de los dos globs (C17).
- Pseudocódigo del paso 2:
  ```text
  representante = {}; vistos = {}
  para cada check: k = claveDeIdentidad(check)
    si k es null o k no está en vistos: vistos[k] = check; representante[check] = check
    si no: representante[check] = vistos[k]
  grupos <- solo checks con representante[check] == check
  para cada check en orden:
    rep = representante[check]
    desenlace = cache[rep] ?? (agrupados[rep] ?? runCommandCheck(rep))   # se guarda resultado o CommandError
    si rep != check: desenlace = copia con propositionId y description del check, durationMs 0
    responder(check, desenlace)                                          # mismo camino de hoy
  ```
- Impactos declarados: ninguno de sincronización, migración ni contenedores; el ticket no los declara y el cambio no toca datos, esquemas ni imágenes.
- Tamaño previsto: unas 330 líneas (80 de producción, 250 de pruebas), 17 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket con `git revert`; no hay datos ni recibos que migrar, y los recibos escritos con el cambio se siguen leyendo porque el esquema no cambia.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-QAG-001): Con 17 criterios que declaran el mismo comando `ng-test.sh`, el comando corre una sola vez.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C1:" -->
- [x] C2 (R-QAG-001): Cada uno de los 17 criterios del comando repetido recibe su propio resultado en el recibo.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C2:" -->
- [x] C3 (R-QAG-001): La duración del comando repetido queda solo en el resultado del primer criterio.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C3:" -->
- [x] C4 (R-QAG-001): Un comando repetido que falla corre una sola vez y responde 0 en cada criterio que lo declara.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C4:" -->
- [x] C5 (R-QAG-001): Un comando repetido que no se puede ejecutar deja en revisión cada criterio que lo declara.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C5:" -->
- [x] C6 (R-QAG-001): Dos criterios `manage.py test` con la misma etiqueta corren en una invocación que la nombra una sola vez.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C6:" -->
- [x] C7 (R-QAG-001): Un check que no es de criterio corre una vez por check aunque repita el comando de otro.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C7:" -->
- [x] C8 (R-QAG-002): Dos criterios `ng-test.sh` con globs distintos corren en una sola invocación con los dos globs entre llaves.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C8:" -->
- [x] C9 (R-QAG-002): Si la corrida conjunta de `ng-test.sh` falla, cada glob vuelve a correr en su propia invocación.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C9:" -->
- [x] C10 (R-QAG-002): Tras una corrida conjunta fallida de `ng-test.sh`, solo el criterio del glob que falla responde 0.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C10:" -->
- [x] C11 (R-QAG-002): Criterios `ng-test.sh` que declaran proyectos distintos corren en invocaciones separadas.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C11:" -->
- [x] C12 (R-QAG-002): Un criterio `ng-test.sh` cuyo argumento no tiene comodín corre en su propia invocación.
      <!-- test: npx vitest run tests/comando-unico-ngtest.test.ts -t "C12:" -->
- [x] C13: La corrida agrupada de `manage.py test` conserva el comportamiento que describe su prueba.
      <!-- test: npx vitest run tests/comando-corrida-agrupada.test.ts -->
- [x] C14: La clasificación de fallas del entorno conserva el comportamiento que describe su prueba.
      <!-- test: npx vitest run tests/comando-fallo-entorno.test.ts -->
- [x] C15: La elección y la división del trabajo del evaluador conservan el comportamiento que describe su prueba.
      <!-- test: npx vitest run tests/evaluators.test.ts -->
- [x] C16: El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C17 (R-QAG-002): En SaiOpenCloud, una corrida conjunta de dos globs de `ng-test.sh` ejecuta en Karma los specs de ambos globs.
      <!-- verify: manual -->

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Directorio: raíz del worktree. Requisitos: Node 24, sin servicios.

- `npx vitest run tests/comando-unico-ngtest.test.ts` → 12 pruebas en verde (C1-C12).
- `npx vitest run tests/comando-corrida-agrupada.test.ts tests/comando-fallo-entorno.test.ts tests/evaluators.test.ts` → en verde sin editarlas (C13-C15).
- `npx tsc --build tsconfig.build.json` → sin errores (C16).
- Manual (C17): en SaiOpenCloud, ticket con dos criterios `sh .valmen/scripts/ng-test.sh '<glob>'` distintos; `valmen gate qa-mechanical`; el recibo muestra una sola invocación de Karma cuyo «Executed N of N» suma los specs de ambos globs.

Observado en rojo antes del cambio: C1, C3, C4, C6, C8, C9, C12 (C2, C5, C7, C10, C11 describen comportamiento que se conserva).

- Resultado del PO: Corro C17 en SaiOpenCloud (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite), E2E de sprint y de la feature sobre la copia; C17 con Karma real en SaiOpenCloud, 3 de 3 SUCCESS

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-09",
    "build_reference": "commit:115ece19556b7d4c791f0073a994ec92438f1ef7",
    "environment": "checkout principal de ValmenHarness (main), copia del repositorio para el E2E y SaiOpenCloud (42586c99) para C17",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-09",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Corro C17 en SaiOpenCloud (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "npx vitest run (checkout principal, cierre de S1 y S2): 337 archivos, 6006 en verde, 49 omitidas, 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003 de IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-09",
    "kind": "x-e2e-sprint",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-sprint-S1-20261109.md: E2E del sprint S1 en una copia de main con el CLI compilado (un comando repetido corre una vez, ng-test agrupa globs en {g1,g2}, el recibo guarda reuseKey y testedTree, verify e2e-ambiente se lee sin comando, doctor muestra la suite completa por defecto y declarada)",
    "reference": "commit:ca7c28087ff346d52be392add0a720362271cc73",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-09",
    "kind": "x-e2e",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-09",
    "kind": "manual-test",
    "description": ".valmen/features/pruebas-por-nivel/e2e/c17-saiopencloud-karma-20261109.txt: en SaiOpenCloud, sh .valmen/scripts/ng-test.sh con '**/mod-pos.routing.spec.ts' ejecuta 2 specs, con '**/adm-printers.resolver.spec.ts' 1, y con '{**/mod-pos.routing.spec.ts,**/adm-printers.resolver.spec.ts}' (la forma que arma el gate) 3 de 3 SUCCESS en Karma",
    "reference": "commit:42586c9967e817700426e31fc4df1cc535b38a20",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-09",
    "kind": "automated-test",
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S1 (x-suite), E2E de sprint y de la feature sobre la copia; C17 con Karma real en SaiOpenCloud, 3 de 3 SUCCESS",
    "reference": "worktree:sha256:dd5d2785445d44603affe48e3582bc4b0fe7253ea48eef981503d833319e2e4f",
    "point_id": null,
    "affected_files": [
      "packages/gate-command/src/command.ts",
      "tests/comando-unico-ngtest.test.ts"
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
    "date": "2026-11-09",
    "technical_summary": "packages/gate-command/src/command.ts: los criterios con el mismo comando corren una sola vez y los demás copian el resultado con duración 0; los globs de ng-test.sh viajan juntos en un solo argumento {g1,g2}",
    "functional_summary": "El gate qa-mechanical deja de lanzar un Karma por criterio y de repetir el mismo comando",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: menos corridas del gate, mismo veredicto"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-sonnet-implementacion",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a6b07c10bd6ece0be",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a6b07c10bd6ece0be, leído de su transcripción. claude-opus-5-5: entrada 100, escritura de caché 146272, lectura de caché 5196569, salida 30503. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 146372,
    "output_tokens": 30503,
    "total_tokens": 5373444,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a6b07c10bd6ece0be",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a55a7a295dc344309",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a55a7a295dc344309, leído de su transcripción. claude-sonnet-5-5: entrada 20, escritura de caché 59675, lectura de caché 710565, salida 10872. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 59695,
    "output_tokens": 10872,
    "total_tokens": 781132,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a55a7a295dc344309",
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
    "date": "2026-11-09",
    "at": "2026-11-09T05:06:43.256Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:13:50.537Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:15:15.781Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se pasan varios globs de ng-test.sh en una sola invocación?\",\"eleccion\":\"Un solo argumento con los globs entre llaves, {g1,g2}, sin cambiar el script del proyecto\",\"alternativas\":[\"Varios globs posicionales y cambiar ng-test.sh en SaiOpenCloud\",\"Repetir --include desde el harness\"],\"criterio\":\"El script acepta un glob y un proyecto opcional; las llaves las expande glob 8.0.1, la biblioteca con la que Angular 14 resuelve --include, y no exige tocar otro repositorio\",\"fuente\":\"/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/.valmen/scripts/ng-test.sh:4; find-tests.js:72 de @angular-devkit/build-angular 14.0.2\",\"reversion\":\"Revertir el commit del ticket: ng-test.sh vuelve a correr un Karma por criterio\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:15:16.343Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué checks cuentan como el mismo comando para correrlo una sola vez?\",\"eleccion\":\"Solo checks de criterios (criterio_NN) con igual programa, argumentos, directorio, código esperado, tope y directorios de evidencia\",\"alternativas\":[\"Solo programa y argumentos\",\"Incluir los checks fijos de otras compuertas\"],\"criterio\":\"Es la opción conservadora: cualquier diferencia que pueda cambiar el resultado o la evidencia separa los checks, y los checks fijos de otras compuertas conservan su comportamiento como ya lo hace la agrupación\",\"fuente\":\"packages/gate-command/src/command.ts:378-388 y :494\",\"reversion\":\"Revertir el commit del ticket: cada criterio vuelve a correr su comando\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T05:16:34.958Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T05:19:30.236Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:9e98d156ca4dab74646556330e8765ae1f1e770b5b29d68471364c34f9220f1c\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109-plan-1\",\"receiptStateHash\":\"sha256:3a40bab1ffe64f87e55900d964be45a4a66677ae7568ff841461458c50aa1f71\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T05:19:30.724Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:9e98d156ca4dab74646556330e8765ae1f1e770b5b29d68471364c34f9220f1c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T05:19:30.724Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T05:20:38.091Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T05:21:15.845Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T05:21:41.852Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T05:22:00.635Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":286,\"borradas\":19,\"total\":305,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/gate-command/src/command.ts\",\"tests/comando-unico-ngtest.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T05:25:45.735Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Se detiene la corrida por los 2 rojos de la suite completa tras integrar S1 (qa-agent.test.ts y qa-por-politica.test.ts)?\",\"eleccion\":\"Seguir: son rojos previos y ajenos a la feature; no se editan y se reportan al PO como hallazgo\",\"alternativas\":[\"Detener la corrida hasta que se corrija la prueba; editar la prueba (prohibido por la regla de pruebas existentes)\"],\"criterio\":\"La autorización de la prueba se crea con ahora=2026-10-06 y validDays 30 (vence 2026-11-05), pero qaAgentCommand evalúa con la fecha real; ningún ticket de la feature tocó qa-agent ni autorizaciones (git diff 1f211be4..faa70be1 -- packages solo trae command.ts, dynamic.ts, receipt.ts)\",\"fuente\":\"DEL-20261109-001; tests/qa-agent.test.ts:31; tests/qa-agent.test.ts:108; tests/qa-por-politica.test.ts:31\",\"reversion\":\"Detener la corrida y abrir el BUGFIX de la prueba antes de seguir\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T05:59:38.298Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T06:02:32.045Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:36.438Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:59.327Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:00.395Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:23.449Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"EVENT-006\",\"D-003\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:46:58.225Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:05.998Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:06.276Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:06.539Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:06.746Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:06.952Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:07.164Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-09",
    "at": "2026-11-09T06:47:07.370Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
