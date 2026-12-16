---
schema_version: 2
id: FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215
title: Bloque pruebas en el binding con destino, cupos y paralelo validados
type: FEATURE
module: CORE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215

## Solicitud original

Parte del sprint: El binding de la máquina admite el bloque pruebas por proyecto, validado y con valores por defecto local y un cupo.
- R-EQP-001: El binding de un proyecto DEBE poder declarar el destino, los cupos y el paralelo de sus pruebas
- R-EQP-002: Sin declaración, las pruebas DEBEN correr en local con un cupo
- R-EQP-003: El binding NO DEBE aceptar un valor inválido en el bloque de pruebas
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El binding de un proyecto DEBE poder declarar el destino, los cupos y el paralelo de sus pruebas Sin declaración, las pruebas DEBEN correr en local con un cupo El binding NO DEBE aceptar un valor inválido en el bloque de pruebas
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el esquema cerrado de `~/.valmen/bindings.local.yaml` admite, por proyecto, un bloque opcional `pruebas` con `destino` (`local` o `torre`), `cupos` (entero >= 1) y `paralelo` (entero >= 1), y una función pura que resuelve el bloque con sus valores por defecto. Solo adaptador (`@valmen/adapter`); quien consume el bloque (candado, carril, torre) es de los sprints e2 a e4.
- Usuario o rol afectado: quien administra el archivo local de su máquina (el PO y cada compañero); el motor, que lee el archivo, no cambia de comportamiento.
- Comportamiento actual: `parseMachineBindings` rechaza cualquier clave de proyecto distinta de `root` y `hermes-profile` con «no admite la clave "pruebas"» (`packages/adapter/src/machine-bindings.ts:183`); no hay forma de declarar destino, cupos ni paralelo.
- Comportamiento esperado: (R-EQP-001) con `pruebas: { destino: torre, paralelo: 6 }` el binding lo expone tal cual y la resolución da destino `torre`, paralelo 6; (R-EQP-002) sin bloque, o sin archivo, la resolución da destino `local`, 1 cupo y paralelo sin fijar (el del script del proyecto); (R-EQP-003) un destino fuera de `local`/`torre`, o cupos o paralelo que no sean enteros positivos, fallan con «bindings.local.yaml: "projects.<id>.pruebas.<clave>" ...» que nombra clave y archivo, y una clave desconocida dentro del bloque también falla.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta. El esquema es cerrado: `assertOnlyKeys(binding, ["root", "hermes-profile"], ...)` en `packages/adapter/src/machine-bindings.ts:183`; el tipo `MachineProjectBinding` (`:22-25`) no tiene campo de pruebas y `renderMachineBindings` (`:121-135`) solo escribe `root` y `hermes-profile`. El patrón a imitar ya existe: `positiveInteger` (`:216-227`) valida enteros >= 1 con mensaje que nombra la clave y el archivo, y `optionalString` (`:247`) para opcionales. Las claves `pruebas`, `destino`, `cupos` y `paralelo` cumplen el patrón de clave `^[a-z][a-z0-9-]*$` (`:141`).
- Hipótesis pendientes: (1) el parser admite el mapa en línea `{ destino: torre, paralelo: 6 }` que usa la spec (`packages/core/src/yaml.ts:181`, «Analiza una colección en línea»), y también el bloque indentado; se comprueba con prueba al implementar. (2) `positiveInteger` hoy aplica un fallback y se usa para `managed-execution-capacity`; para `cupos` y `paralelo` hay que distinguir «sin declarar» (undefined) de «declarado inválido»; se resuelve con una variante que devuelva undefined sin fallback, sin cambiar la existente. (3) Mensaje de R-EQP-003: la spec cita «"pruebas.destino" debe ser local o torre» sin el prefijo `projects.<id>`; se mantiene el estilo vigente del archivo (`"projects.<id>.pruebas.destino"`), que contiene la subcadena `"pruebas.destino" debe ser local o torre` si la prueba busca esa parte; decisión de implementación, reversible.
- Consumidores afectados: `parseMachineBindings` lo llaman `packages/engine/src/project-resolution.ts:101,147` y `packages/engine/src/machine-capacity.ts:268`; `prepareMachineProjectBinding` (`machine-bindings.ts:63`, usado por `packages/cli/src/commands.ts:1490`) hace parse y render. Ninguno lee el bloque nuevo en este ticket. Un binding existente sin `pruebas` sigue parseando igual; un binding con `pruebas` que un valmen viejo lee falla por clave no admitida (esquema cerrado), lo cual es el comportamiento seguro buscado. Riesgo en `prepareMachineProjectBinding`: al agregar un proyecto a un archivo que ya tiene `pruebas` en otros, `renderMachineBindings` debe reescribirlo (hoy lo perdería), por eso el render debe emitir el bloque; hay que probarlo.
- Archivos y flujo investigados: `packages/adapter/src/machine-bindings.ts` (parse, render, preparación), `packages/engine/src/project-resolution.ts:55-75` (arma `AuthorizedProject` desde el binding; no se amplía aquí), `packages/engine/src/machine-capacity.ts:261-280` (lee solo `managedExecutionCapacity`), `packages/core/src/yaml.ts` (subconjunto estricto), pruebas vigentes en `tests/machine-bindings.test.ts`; memoria: `buscar_memoria` devolvió FEATURE-CONFIG-BINDINGS-MAQUINA-20261001 y FEATURE-ENGINE-CAPACIDAD-MAQUINA-20261001 (esquema cerrado y capacidad), sin una causa raíz previa para este pedido.
- Riesgos y compatibilidad: bajo. Aditivo y opcional; el archivo sigue sin versionarse y sin secretos (los valores son enums y enteros). Riesgo de perder el bloque al re-renderizar (arriba) y de aceptar enteros con formato raro (`1.5`, `0x2`, `-1`): `Number()` de `"0x2"` da 2, por lo que el plan exige validar con expresión `^[1-9][0-9]*$` para los dos enteros nuevos. Un cupo mayor que `managed-execution-capacity` no se rechaza aquí: la relación entre ambos la define el carril (e2).
- Impactos de sync, migración, Docker o despliegue: ninguno; no hay datos sincronizados, migraciones, contenedores ni despliegue, y el cambio es de código del adaptador con pruebas.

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

- [ ] R-EQP-001: El binding de un proyecto DEBE poder declarar el destino, los cupos y el paralelo de sus pruebas
- [ ] R-EQP-002: Sin declaración, las pruebas DEBEN correr en local con un cupo
- [ ] R-EQP-003: El binding NO DEBE aceptar un valor inválido en el bloque de pruebas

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
    "date": "2026-12-15",
    "at": "2026-12-16T00:51:37.562Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T00:53:23.177Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
