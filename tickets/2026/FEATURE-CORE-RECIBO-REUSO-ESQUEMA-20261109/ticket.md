---
schema_version: 2
id: FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109
title: El recibo guarda el árbol de código y el recibo del que se reutiliza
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
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CORE-RECIBO-REUSO-ESQUEMA-20261109

## Solicitud original

Parte del sprint: El gate qa-mechanical corre una vez cada comando y agrupa los globs de ng-test.sh, y los esquemas del recibo, del criterio y de la configuración aceptan lo nuevo sin dejar de leer lo ya escrito.
- R-QAG-003: El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-QAG-003: lo cubre FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 (El gate reutiliza un qa-mechanical aprobado sobre el mismo árbol y comandos)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: solo el **esquema** del recibo de compuerta y sus funciones puras en `@valmen/gate`
  (`packages/gate/src/receipt.ts`): la huella de reutilización (árbol de código + conjunto de
  comandos), la cita del recibo de origen, la regla de qué recibo es reutilizable y la frase que
  lo describe. Buscar el recibo, saltarse los comandos y emitir el recibo reutilizado lo hace
  FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109, que depende de este.
- Usuario o rol afectado: el agente que corre `valmen gate qa-mechanical` y la persona que audita
  un recibo; ninguna pantalla cambia.
- Comportamiento actual: el recibo de `qa-mechanical` guarda el árbol probado (`testedTree`), pero
  no la huella de los comandos con los que se probó ni un campo para decir «este resultado viene de
  otro recibo». Sin esos dos datos el gate no puede reconocer una corrida ya aprobada sobre el mismo
  código, y un recibo reutilizado no tendría dónde citar su origen.
- Comportamiento esperado: el recibo puede guardar `reuseKey` (huella del árbol de código y de los
  comandos) y `reusedFrom` (recibo, ticket y huella de origen); una función pura calcula la huella
  igual sin importar el orden ni la repetición de los comandos; otra dice si un recibo se puede
  reutilizar (solo `qa-mechanical` en `approve`, con huella); y los recibos ya escritos, sin estos
  campos, se siguen leyendo igual y nunca se reutilizan.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - `GateReceipt` (`packages/gate/src/receipt.ts:159-264`) no tiene campo para la huella de los
    comandos ni para el origen de un resultado reutilizado. Tiene `testedTree`
    (`packages/gate/src/receipt.ts:231`, tipo en `:274-286`), que ya es «el árbol de código sin
    `tickets/` ni `.valmen/`»: lo calcula `calcularArbolProbado`
    (`packages/engine/src/arbol-probado.ts:133-203`) con el sha256 del contenido de los archivos
    que git ve, excluidos los del registro (`packages/engine/src/arbol-probado.ts:82-88`).
  - El árbol solo no basta para reutilizar: dos tickets con el mismo código y comandos distintos
    tienen el mismo `testedTree.hash`. Los comandos que corre el gate son `CommandCheckSpec`
    (`packages/gate/src/decide.ts:363-379`: `command`, `args`, `cwd`, `expectExitCode`,
    `timeoutMs`, `description`, `propositionId`, `artifactDirs`); el recibo solo guarda su
    resultado (`commandResults`, `packages/gate/src/receipt.ts:219`), atado a `propositionId`, que
    cambia con la numeración de los criterios.
  - `evaluatorKey` (`packages/gate/src/receipt.ts:248`) es la huella de la **configuración** del
    evaluador y se compara con `stateHash` (`packages/engine/src/gate.ts:632-650`), que cambia con
    cada línea del ticket; y la repetición excluye a propósito el evaluador `command`
    (`packages/engine/src/gate.ts:650`). No sirve como huella de reutilización (D1, opción A
    descartada en `.valmen/features/pruebas-por-nivel/design.md`).
  - `buildReceipt` (`packages/gate/src/receipt.ts:475-537`) copia cada campo opcional solo si viene
    en `ReceiptInput` (`:437-472`): los campos nuevos tienen que entrar por ahí con el mismo patrón
    aditivo, sin subir `RECEIPT_VERSION` (`:31`), como `testedTree` y `commandResults`.
- Hipótesis pendientes:
  - El diseño D1 (`.valmen/features/pruebas-por-nivel/design.md:7`) pide `git write-tree` del
    índice. El código ya descartó eso a propósito (`packages/engine/src/arbol-probado.ts:17-21`:
    escribe objetos en `.git` y exige `git add -A`). Manda el código: la huella usa
    `testedTree.hash`, que ve lo mismo (contenido funcional sin el registro) y además lo no
    commiteado. Se registra con `valmen agent-decision`.
  - Qué entra en la huella de cada comando: `command`, `args`, `cwd` (por defecto `.`) y
    `expectExitCode` (por defecto 0) cambian lo que se prueba; `propositionId`, `description`,
    `timeoutMs` y `artifactDirs` no cambian el resultado de un `approve` y quedan fuera. Los
    comandos de la preparación del ambiente (`setup`, `packages/engine/src/test-setup.ts:34`)
    entran, por la opción conservadora: otra preparación es otro ambiente. Se registra con
    `valmen agent-decision`.
- Consumidores afectados:
  - `packages/engine/src/gate.ts:1110-1158` (arma el recibo de toda compuerta) y
    `packages/engine/src/code-review.ts:761` (recibo de `code-review`): no cambian en este ticket;
    pasarán los campos en FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109.
  - Lectores que tipan el JSON como `GateReceipt` sin validar: `readReceipts` y `currentReceipts`
    (`packages/engine/src/receipts.ts:44-76`), `packages/engine/src/usage.ts:53`,
    `veredictoDeCompuerta` (`packages/engine/src/receipts.ts:125-143`) y
    `motivoDeArbolNoVigente` (`packages/engine/src/arbol-probado.ts:226-269`). Campos opcionales
    nuevos no les cambian nada.
  - `summarizeReceipt` (`packages/gate/src/receipt.ts:627-640`), que usan `gate.ts:1380` y
    `code-review.ts:821`: suma una parte solo si el recibo trae `reusedFrom`; la línea de un recibo
    sin él queda igual (`tests/gate-decide.test.ts:638-644`).
- Archivos y flujo investigados: `packages/gate/src/receipt.ts`, `packages/gate/src/decide.ts`,
  `packages/gate/src/dynamic.ts:71-86`, `packages/engine/src/gate.ts:600-660` y `:840-870` y
  `:1040-1160`, `packages/engine/src/arbol-probado.ts`, `packages/engine/src/receipts.ts`,
  `packages/engine/src/usage.ts:40-60`, `packages/engine/src/test-setup.ts:34-50`,
  `tests/receipts-compat.test.ts`, `tests/gate-decide.test.ts:620-659`,
  `.valmen/features/pruebas-por-nivel/{feature.md,design.md,spec/p1-gate/spec.md,tickets.yaml}`.
  `buscar_memoria` («recibo qa-mechanical reutilizar árbol de código testedTree huella») no
  devolvió nada sobre reutilización de recibos.
- Riesgos y compatibilidad:
  - El registro es append-only: los recibos viejos no se reescriben. Los campos nuevos son
    opcionales y `RECEIPT_VERSION` no sube; un recibo sin `reuseKey` no es reutilizable, así que la
    historia nunca se usa para saltarse comandos.
  - Un recibo `review` (fallo de ambiente) o `block` nunca es reutilizable (R-QAG-003); tampoco un
    `noAplica` ni uno con decisión humana, porque su `approve` no salió de los comandos.
  - Una huella que dependa del orden o de la repetición de los comandos dejaría de reconocer el
    mismo conjunto tras R-QAG-001 (comandos únicos): la huella ordena y quita duplicados.
  - El tipo vive en `@valmen/gate`, no en `@valmen/core`: el módulo CORE del ticket nombra la capa
    de esquemas; `core` no se toca.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambio aditivo de tipos y funciones
  puras en `@valmen/gate`, sin datos de proyecto, sin migración, sin contenedores ni despliegue.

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

- [ ] R-QAG-003: El gate NO DEBE volver a correr comandos que ya aprobaron sobre el mismo árbol de código (solo la parte de «El recibo guarda el árbol de código y el recibo del que se reutiliza»; el resto lo cubre FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109)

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
    "at": "2026-11-09T05:06:43.713Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T05:11:39.538Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿La huella del árbol de código sale de git write-tree (diseño D1) o del testedTree.hash ya existente?\",\"eleccion\":\"testedTree.hash de calcularArbolProbado\",\"alternativas\":[\"git write-tree del índice sin tickets/ ni .valmen/\",\"testedTree.hash\"],\"criterio\":\"El código manda sobre el diseño: write-tree escribe objetos en .git y exige git add -A, que las reglas prohíben; testedTree.hash ve el mismo contenido funcional sin el registro y además lo no commiteado\",\"fuente\":\"packages/engine/src/arbol-probado.ts:17-21; .valmen/features/pruebas-por-nivel/design.md:7\",\"reversion\":\"Cambiar el campo tree de la entrada de hashReuseKey; los recibos ya escritos no se reutilizan porque su huella no coincide\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T05:11:39.994Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué campos de cada comando y de la preparación entran en la huella de reutilización?\",\"eleccion\":\"command, args, cwd (por defecto .), expectExitCode (por defecto 0) y los comandos de la preparación; fuera propositionId, description, timeoutMs y artifactDirs; ordenados y sin duplicados\",\"alternativas\":[\"todo CommandCheckSpec\",\"solo command\",\"command+args+cwd+expectExitCode+setup\"],\"criterio\":\"Entra lo que cambia lo que se prueba; propositionId cambia con la numeración de criterios y rompería el reuso entre tickets; setup entra por la opción conservadora (otro ambiente)\",\"fuente\":\"packages/gate/src/decide.ts:363-379; packages/engine/src/test-setup.ts:34\",\"reversion\":\"Ajustar la lista de campos en hashReuseKey; una huella distinta solo hace que se vuelvan a correr los comandos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T05:11:50.020Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
