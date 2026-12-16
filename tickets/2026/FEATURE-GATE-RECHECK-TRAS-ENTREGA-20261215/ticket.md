---
schema_version: 2
id: FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215
title: Recheck de qa-mechanical sobre un ticket en awaiting_user_tests
type: FEATURE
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

# FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215

## Solicitud original

Parte del sprint: Segunda fila de pruebas livianas con cupos propios y recheck de qa-mechanical sobre un ticket entregado.
- R-CTE-001: Un ticket en `awaiting_user_tests` DEBE poder volver a correr `qa-mechanical` sobre su árbol corregido
- R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Depende de: IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Un ticket en `awaiting_user_tests` DEBE poder volver a correr `qa-mechanical` sobre su árbol corregido Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-CTE-002: lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 (Recibo con la fila de cada comando y la marca de recheck tras la entrega)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen gate qa-mechanical --id <ID> --recheck` corre la compuerta mecánica sobre un ticket en `awaiting_user_tests` sin cambiar su estado; el recibo nuevo lleva el árbol actual y la marca `recheckAfterDelivery`. Si el recheck sale en rojo, el ticket recibe un `POINT` abierto con la salida del comando y `valmen resume` lo nombra como el siguiente paso.
- Usuario o rol afectado: el orquestador y el agente que corrige un ticket ya entregado, y el responsable que prueba (ve el aviso en vez de una entrega que parece sana).
- Comportamiento actual: la compuerta `qa-mechanical` solo aplica a `in_progress` (`packages/gate/src/definitions.ts:381`) y el motor rechaza cualquier otro estado (`packages/engine/src/gate.ts:592-606`). Una corrección tras entregar no tiene cómo repetir la compuerta: quedó como evidencia `x-test` en FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215, y SaiOpenCloud vio «La verificación mecánica es anterior al último cambio del ticket» (`packages/engine/src/transition.ts:244-247`). En `awaiting_user_tests` el siguiente paso solo dice «espera a la persona» y no mira los puntos (`packages/engine/src/next-step.ts:597-609`).
- Comportamiento esperado: R-CTE-001 y R-CTE-002 de `.valmen/features/mejoras-corrida-pruebas/spec/m5-correccion`. Sin `--recheck` la guarda de hoy no cambia.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): faltan cuatro piezas, comprobadas leyendo el código.
  1. No hay bandera: `DE_LA_COMPUERTA` (`packages/cli/src/command-table.ts:67-70`) solo declara `--evaluator`, `--force-reason` y `--dry-run`; `runGateFromFlags` (`packages/cli/src/main.ts:1723-1782`) no pasa nada parecido a `runGate`. `GateRunOptions.recheckAfterDelivery` ya existe (`packages/engine/src/gate.ts:207-208`) y `runGate` ya lo escribe en el recibo (`gate.ts:1274`, `packages/gate/src/receipt.ts:565`; dependencia IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215), pero ningún llamador lo activa.
  2. La guarda de estado rechaza `awaiting_user_tests`: `definition.appliesTo.includes(workflow)` (`gate.ts:592`) con `appliesTo: ["in_progress"]` (`definitions.ts:381`). Hay un precedente de excepción puntual, `esEnmiendaPendiente` para `plan` en `in_progress` (`gate.ts:584-591`); el recheck sigue el mismo patrón sin tocar `appliesTo`.
  3. Un recheck en rojo no deja rastro en el ticket: `runGate` solo escribe el recibo y devuelve exit 3 (`gate.ts:1543`); `addPoint` (`packages/engine/src/append.ts:165`) crea el `POINT` pero nadie lo llama desde la compuerta, y `gate.ts` no importa `append.ts`. No hay ciclo de importación: `append.ts` no importa `gate.ts`.
  4. El siguiente paso ignora los puntos en `awaiting_user_tests`: solo `changes_requested` lee `PUNTOS_ABIERTOS` (`next-step.ts:128, 617-628`).
- Hipótesis pendientes: (a) el `POINT` lleva `severity` obligatoria dentro de `RISK_LEVELS` (`append.ts:171-173`): se usa `high`, a confirmar con la lista real al implementar; (b) `affected_files` puede ir vacío porque el recibo ya cita los criterios; (c) un recheck repetido sobre el mismo árbol y el mismo estado reutiliza el recibo aprobado (`reuso-arbol.ts`, `gate.ts:649-700` solo corta a los evaluadores de modelo): se comprueba con una prueba que no abra un punto doble sobre el mismo recibo rojo.
- Consumidores afectados: `valmen gate` (`main.ts:2387`) y `runGateFromFlags` (también lo usa `packages/cli/src/delegation.ts`, que no pasa la bandera: sin cambio); `next-step.ts` / `valmen resume` / `reanudar_ticket`; la tabla de banderas (`command-table.ts:564-567`) y la ayuda (`main.ts`); `exigirVerificacionMecanica` (`transition.ts:227-266`) no cambia: el recibo del recheck es el más reciente y por eso queda vigente al pasar a `in_qa` si hubiera. Pruebas vecinas: `tests/gate-mecanico.test.ts`, `tests/next-step.test.ts`.
- Archivos y flujo investigados: `packages/cli/src/main.ts:1723`, `packages/cli/src/command-table.ts:67,560-567`, `packages/engine/src/gate.ts:201-215,565-606,1130-1180,1255-1280,1536-1545`, `packages/gate/src/definitions.ts:372-385`, `packages/gate/src/receipt.ts:270,506,565`, `packages/engine/src/append.ts:140-230`, `packages/engine/src/next-step.ts:128,497-545,597-628`, `packages/engine/src/transition.ts:227-266,591`. Memoria: `buscar_memoria` devolvió FEATURE-GATE-ARBOL-QA-RECIBO-20261010 (recibo atado al árbol, causa del aviso de SaiOpenCloud) y nada que ya resuelva el recheck.
- Riesgos y compatibilidad: la bandera es aditiva y sin ella el comportamiento no cambia; `--recheck` fuera de `awaiting_user_tests` o con otra compuerta se rechaza con un mensaje claro (no se amplía la guarda). El recheck no mueve el estado ni marca criterios (esas marcas salen del cierre, `append.ts:1281-1296`). Riesgo: un punto abierto en `awaiting_user_tests` podría estorbar `in_qa`; se verifica que ninguna transición lea `Puntos` abiertos en esa arista. Un recheck en rojo no revierte la entrega: la decisión de devolver el ticket es de una persona. Los recibos son append-only: el recheck agrega, nunca edita.
- Impactos de sync, migración, Docker o despliegue: ninguno (solo CLI y motor; el recibo y el punto usan campos que ya existen; sin migración ni imagen).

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

- [ ] R-CTE-001: Un ticket en `awaiting_user_tests` DEBE poder volver a correr `qa-mechanical` sobre su árbol corregido
- [ ] R-CTE-002: Un recheck en rojo NO DEBE dejar el ticket como entregado sin aviso (solo la parte de «Recheck de qa-mechanical sobre un ticket en awaiting_user_tests»; el resto lo cubre IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215)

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
    "at": "2026-12-16T03:52:40.320Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T04:13:37.810Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
