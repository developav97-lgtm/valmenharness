---
schema_version: 2
id: IMPROVEMENT-GATE-COMANDOS-UNICOS-NGTEST-20261109
title: El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test
type: IMPROVEMENT
module: GATE
workflow_status: analyzed
qa_status: pending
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

- [ ] R-QAG-001: El gate DEBE correr una sola vez cada comando idéntico de un ticket
- [ ] R-QAG-002: El gate DEBERÍA agrupar en una corrida los globs de ng-test.sh de un ticket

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
  }
]
```
