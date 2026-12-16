---
schema_version: 2
id: IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215
title: qa-agent reutiliza el árbol probado por qa-mechanical aprobado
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
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-QRU-001: Si el árbol del commit entregado es igual al `testedTree` de un `qa-mechanical` aprobado del ticket, `qa-agent` NO DEBE volver a correr esos criterios
- R-QRU-002: Con un árbol distinto, `qa-agent` DEBE correr todo como hoy
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Si el árbol del commit entregado es igual al `testedTree` de un `qa-mechanical` aprobado del ticket, `qa-agent` NO DEBE volver a correr esos criterios Con un árbol distinto, `qa-agent` DEBE correr todo como hoy
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `correrQaAgent` (`packages/engine/src/qa-agent.ts:129`-`353`) y el recibo de `qa-agent`
  (`packages/engine/src/qa-agent-receipt.ts:29-44`). Cuando el código entregado es el mismo que ya
  probó un `qa-mechanical` aprobado del ticket, `qa-agent` no vuelve a correr los comandos de los
  criterios y cita ese recibo; la regresión y la prueba nueva de un BUGFIX contra la base siguen
  corriendo siempre. No cambia `qa-mechanical`, ni la elegibilidad, ni el cierre de la QA.
- Usuario o rol afectado: quien corre `valmen qa-agent --id --base --delivered` (el agente de QA, la
  corrida orquestada) y quien audita el recibo de `qa-agent`; ninguna pantalla cambia.
- Comportamiento actual: `qa-agent` crea el worktree del commit entregado (`qa-agent.ts:290`) y corre
  todos los comandos de los criterios (`:292-298`), la regresión (`:299-304`) y, en un BUGFIX, la
  prueba nueva contra el base (`:304-338`), aunque `qa-mechanical` haya aprobado ese mismo código
  minutos antes. El recibo no menciona ningún recibo de compuerta.
- Comportamiento esperado: (R-QRU-001) si el hash de contenido del árbol del commit entregado es igual
  al `testedTree.hash` de un `qa-mechanical` aprobado y vigente del ticket, los comandos de los criterios
  se saltan y el recibo de `qa-agent` lleva `criteriosReutilizados` con el id del recibo de origen, su
  ticket y la huella; siguen corriendo la regresión (`qa-agent.regression-commands`) y la prueba nueva
  del BUGFIX contra el base. (R-QRU-002) con un árbol distinto, sin recibo aprobado o sin `testedTree`,
  corre todo como hoy.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - `correrQaAgent` no consulta los recibos de compuerta: los únicos insumos son el ticket, el config del
    base y git (`qa-agent.ts:129-290`); los criterios se corren siempre en `for (const check of checks)`
    (`qa-agent.ts:292-298`) y no hay ningún `readReceipts` en el archivo.
  - La huella que guarda `qa-mechanical` NO es el `tree` de git que usa `qa-agent`: `treeHash` del recibo de
    `qa-agent` es `<delivered>^{tree}` (`qa-agent.ts:144`, `qa-agent-receipt.ts:33`), mientras que
    `testedTree.hash` es el sha256 encuadrado de los archivos funcionales sin `tickets/` ni `.valmen/`
    (`packages/engine/src/arbol-probado.ts:133-205`, `encuadrar` de `integration-commit.ts`). Igualarlos
    directamente nunca coincide; el tree git además cambia con cada línea de `ticket.md` o recibo commiteado.
  - Por eso se calcula la huella del entregado con el mismo cálculo: `calcularArbolProbado`
    (`arbol-probado.ts:133`) sobre el worktree limpio ya creado del commit entregado, con
    `{root: <worktree>, ticketsDir: paths.ticketsDir}`. Debe llamarse justo después de `crearWorktree`
    (`qa-agent.ts:290`) y antes de `imponerBase(entregado)` (`:291`): `imponerBase` reescribe los scripts de pruebas
    con los del base (`:276-288`) y esos archivos sí entran en el hash. En un worktree recién creado no hay
    archivos sin seguimiento, así que el cálculo no depende de lo que haya en el checkout del agente.
    `calcularArbolProbado` lanza su propio `git` (`arbol-probado.ts:50-57`), no el de la lista cerrada de
    `qa-agent-git.ts`: solo lee (`rev-parse`, `ls-files`, `status`) en una carpeta temporal propia.
  - El recibo de origen se busca con `readReceipts(paths, ticketId)` + `currentReceipts`
    (`packages/engine/src/receipts.ts:44-55`, `:72`): el más reciente con `gate === "qa-mechanical"`,
    `outcome === "approve"`, `humanDecision === null`, `noAplica` ausente y `testedTree.hash` igual. Es del
    mismo ticket (R-QRU-001 dice «del ticket»), a diferencia de `buscarReciboReutilizable`
    (`packages/engine/src/reuso-arbol.ts:34-61`), que busca en todos los tickets por `reuseKey`.
- Qué sigue corriendo siempre: la regresión de `qa-agent.regression-commands` (`qa-agent.ts:299-304`) y, en
  un BUGFIX, la prueba nueva contra el commit base (`:305-338`, `contraBase`). Lo primero porque
  `qa-mechanical` no corre `regression-commands`; lo segundo porque la compuerta mecánica solo prueba el
  código entregado y nunca el base. Una reutilización no puede aprobar un BUGFIX sin ese resultado contra
  la base.
- Cómo cita el recibo: se agrega a `ReciboQaAgent` un campo opcional y aditivo
  `criteriosReutilizados?: { receiptId, ticketId, treeHash, reuseKey? }` (misma forma que `ReusedFromRecord`
  de `packages/gate/src/receipt.ts:44-49`) y un renglón en `reasons`/salida del comando (`packages/cli/src/commands.ts:4462`)
  con la frase `describirReuso`. Los comandos de criterios omitidos no aparecen en `commands` (fase
  `entregado` solo trae la regresión); `reproducirReciboQaAgent` (`qa-agent-receipt.ts:84-94`) añade el
  paso «criterios: reutilizados de <recibo>». Un recibo viejo sin el campo se sigue leyendo (consumidores:
  `qa-shadow.ts:23,43`, `qa-agent-receipt.ts:ultimoReciboConLinea`, `packages/cli/src/commands.ts:4436-4480`).
- Hipótesis pendientes (las decide el agente con `valmen agent-decision`; no bloquean):
  - D-001: además del árbol, ¿se exige que los comandos de los criterios de ahora coincidan con los del
    recibo de origen? Propuesta: sí cuando el recibo trae `reuseKey` (se compara con `huellaDeReuso`, que
    ya iguala árbol, comandos y preparación) y, sin `reuseKey`, solo el árbol como pide la spec. Opción
    conservadora: no reutilizar si no se puede comprobar.
  - D-002: el recibo de `qa-mechanical` de otro ticket con el mismo árbol no cuenta (la spec dice «del
    ticket»); queda como mejora posterior.
  - D-003: si el cálculo del árbol falla (git sin responder), no se reutiliza y se corre todo, con la razón
    en el recibo; nunca se aprueba por reutilización ante un fallo.
- Consumidores afectados: `correrQaAgent` y su comando `qaAgentCommand` (`packages/cli/src/commands.ts:4440`),
  `qa-shadow.ts` y `qa-policy-close` (leen el recibo de `qa-agent`; el campo nuevo es opcional), pruebas
  existentes `tests/qa-agent.test.ts`, `tests/qa-corrida-cierre.test.ts`, `tests/qa-por-politica.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/qa-agent.ts`, `qa-agent-receipt.ts`, `qa-agent-git.ts`,
  `arbol-probado.ts`, `reuso-arbol.ts`, `receipts.ts`, `packages/gate/src/receipt.ts` (`TestedTreeRecord`
  `:316`, `esReutilizable` `:700`), `.valmen/features/mejoras-corrida-pruebas/design.md` (D6) y
  `.valmen/features/mejoras-corrida-pruebas/spec/m6-qa-reuso/spec.md`. Memoria: `buscar_memoria` devolvió FEATURE-GATE-ARBOL-QA-RECIBO-20261010,
  FEATURE-GATE-REUSO-ARBOL-CODIGO-20261109 y SECURITY-ENGINE-COMPUERTA-QA-AGENT-20261005, de donde sale el
  esquema del recibo con `testedTree` y el diseño de qa-agent; ninguno cubre el reúso en `qa-agent`.
- Riesgos y compatibilidad: (1) un falso positivo aprobaría criterios sin correrlos: se mitiga comparando
  contenido (no commit) y exigiendo recibo aprobado, sin decisión humana y sin `noAplica`; con cualquier
  duda corre todo (R-QRU-002). (2) El hash del entregado debe calcularse antes de `imponerBase`, o jamás
  coincidiría si el base difiere en scripts. (3) Compatibilidad: campo opcional en el recibo; recibos
  anteriores y sin `testedTree` no se reutilizan. (4) La regresión y la prueba contra el base no se saltan
  nunca, así que el veredicto sigue exigiendo ambos.
- Impactos de sync, migración, Docker o despliegue: ninguno (código del motor y recibo aditivo; sin
  migración de datos, contenedores ni despliegue)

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

- [ ] R-QRU-001: Si el árbol del commit entregado es igual al `testedTree` de un `qa-mechanical` aprobado del ticket, `qa-agent` NO DEBE volver a correr esos criterios
- [ ] R-QRU-002: Con un árbol distinto, `qa-agent` DEBE correr todo como hoy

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
    "at": "2026-12-16T03:52:39.883Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T04:03:33.526Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
