---
schema_version: 2
id: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215
title: Recibo con la fila de cada comando y la marca de recheck tras la entrega
type: IMPROVEMENT
module: ENGINE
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

# IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando
- R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El recibo DEBE decir en qué fila corrió cada comando Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-LIV-004: lo cubre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 (Fila de pruebas livianas con prefijos y cupos propios en el carril)
- R-CTE-002: lo cubre FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215 (Recheck de qa-mechanical sobre un ticket en awaiting_user_tests)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: solo el **recibo** de la compuerta. Dos campos aditivos: la fila (`heavy` o `light`) en el resultado de cada comando del carril (R-LIV-004, parte del recibo) y la marca de verificación posterior a la entrega en el recibo (R-CTE-002, parte del recibo). La fila de livianas con su clave y sus cupos (`test-lane-light`, `cupos-livianos`) es de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; el `--recheck` del gate, la guarda de estado y el `POINT` del recheck en rojo son de FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215. Ambos dependen de este.
- Usuario o rol afectado: quien mide esperas por fila a partir de los recibos y quien audita un recibo emitido tras la entrega; el orquestador y el PO, indirectamente.
- Comportamiento actual: el resultado de un comando del carril guarda `laneDestination`, `laneSlot` y `laneWaitMs`, pero no la fila; con una sola fila hoy no hace falta, con dos no se podrían separar las esperas. El recibo no distingue una compuerta corrida antes de entregar de una corrida después (tampoco existe `--recheck`).
- Comportamiento esperado: cada resultado de un comando que pasó por el carril lleva `laneRow` (`"heavy"` hoy, porque `test-lane` solo declara pesados; `"light"` lo escribirá el ticket de la fila de livianas). Un recibo emitido con la marca de recheck guarda `recheck: { afterDelivery: true }`; sin la marca, el recibo no cambia ni un byte. Los recibos anteriores siguen válidos (campos opcionales, `receiptVersion` no sube).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el carril marca cada resultado en `envolverConCarril` (`packages/engine/src/test-lane.ts:236` torre, `:256-257` espera agotada, `:262-264` ejecución local) con `laneWaitMs`, `laneDestination` y `laneSlot`, y ningún sitio pone la fila. Los tipos que lo llevan no tienen el campo: `CommandCheckResult` (`packages/gate-command/src/command.ts:127-134`) y `CommandResultRecord` (`packages/gate/src/receipt.ts:132-139`). El motor pasa `evaluation.commandResults` tal cual al recibo (`packages/engine/src/gate.ts:1266-1268`), así que un campo nuevo en el resultado llega al recibo sin más cambios. Para la marca de recheck, `GateReceipt` (`packages/gate/src/receipt.ts:~235-300`), `ReceiptInput` (`:~480-530`) y `buildReceipt` (`:~553-585`) no tienen un campo de verificación posterior a la entrega, y `GateRunOptions` (`packages/engine/src/gate.ts:202`) no tiene la opción que lo pida; el `buildReceipt` del motor está en `gate.ts:1238-1290`.
- Hipótesis pendientes: (1) si el ticket de la fila de livianas necesita que `laneRow` salga también del tipo de salida de `gate.ts:1423-1432` (la línea de texto de cada comando); se deja fuera salvo que el plan lo pida, porque no es un criterio. (2) Nombre exacto del campo de la marca: se decide en el plan; el diseño (D5) solo exige que quede «la marca de verificación posterior a la entrega».
- Consumidores afectados: `envolverConCarril` (`test-lane.ts`) como productor; `evaluators.ts:295` y `test-setup.ts:62`, que lo usan sin leer los campos de carril; `packages/engine/src/gate.ts` y `packages/gate/src/receipt.ts` como escritores del recibo; lectores de recibos (`packages/engine/src/arbol-probado.ts:252-264`, `precision.ts:58`) que ignoran campos desconocidos. Pruebas existentes que tocan el carril o el recibo: `tests/carril-pruebas.test.ts`, `tests/carril-cupos-destino.test.ts`, `tests/recibo-destino-cupo.test.ts`, `tests/receipts-compat.test.ts`, `tests/receipt-identity.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/test-lane.ts` (envoltorio y candados), `packages/gate-command/src/command.ts` (tipo del resultado y agrupación de comandos, `:520-540`), `packages/gate/src/receipt.ts` (tipos y `buildReceipt`), `packages/engine/src/gate.ts` (construcción del recibo y salida de texto), spec `.valmen/features/mejoras-corrida-pruebas/spec/m1-fila-livianas` y `m5-correccion`, y `design.md` (D1 y D5). Memoria: `buscar_memoria` no devolvió un caso de este síntoma; los precedentes que añadieron campos aditivos al recibo (FEATURE-GATE-ARBOL-QA-RECIBO-20261010, IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210) mantienen `receiptVersion` y usan campos opcionales: se sigue su patrón.
- Riesgos y compatibilidad: bajo. Los campos son opcionales y solo se escriben cuando hay valor, así que un recibo sin carril o sin recheck queda idéntico (hay que comprobarlo con una prueba de regresión del recibo existente). `gateHash` y `stateHash` no cambian porque `laneRow` y la marca no entran en la política ni en el estado. El valor `light` queda declarado en el tipo pero no se produce hasta el ticket de la fila de livianas. Si ese ticket cambia el nombre del campo, se coordina con el orquestador: el nombre de este ticket es el que usa el grafo (S2 depende de este).
- Impactos de sync, migración, Docker o despliegue: ninguno; no hay datos sincronizados, migración, imagen ni despliegue, y los recibos viejos siguen leyéndose.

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

- [ ] R-LIV-004: El recibo DEBE decir en qué fila corrió cada comando (solo la parte de «Recibo con la fila de cada comando y la marca de recheck tras la entrega»; el resto lo cubre FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215)
- [ ] R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso (solo la parte de «Recibo con la fila de cada comando y la marca de recheck tras la entrega»; el resto lo cubre FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215)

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
    "at": "2026-12-16T03:52:38.799Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T03:54:26.141Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T03:55:26.854Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se llaman la fila del carril y la marca de verificación posterior a la entrega en el recibo?\",\"eleccion\":\"laneRow (heavy | light) en el resultado de cada comando del carril, y recheckAfterDelivery: true en GateReceipt, opcional y solo presente cuando vale true\",\"alternativas\":[\"laneClass\",\"postDelivery\"],\"criterio\":\"Sigue el prefijo lane* de laneDestination, laneSlot y laneWaitMs; el nombre de la marca dice qué es sin ambigüedad. Lo usa también FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215\",\"fuente\":\"packages/gate-command/src/command.ts:127-134; .valmen/features/mejoras-corrida-pruebas/design.md D5\",\"reversion\":\"renombrar los campos opcionales; ningún recibo anterior los tiene\"}"
  }
]
```
