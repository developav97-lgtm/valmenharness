---
schema_version: 2
id: IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215
title: qa-agent reutiliza el árbol probado por qa-mechanical aprobado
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
- Alcance: `correrQaAgent` y el recibo de `qa-agent`. Exclusiones: `qa-mechanical`, la elegibilidad, el cierre de la QA, reutilizar recibos de otros tickets. Decisiones del agente: D-001 (si el recibo trae `reuseKey`, los comandos de los criterios también deben coincidir), D-002 (nunca se reutiliza el recibo de otro ticket), D-003 (si falla el cálculo del árbol, se corre todo).
- Pasos ordenados:
  1. Pruebas en rojo primero, en `tests/qa-agent-reuso.test.ts` (nuevo), una por regla: mismo árbol (no corre los criterios, cita el recibo y corre la regresión), árbol distinto (corre todo), BUGFIX (corre su prueba contra la base aunque reutilice) y recibo de otro ticket (no se reutiliza); más una de D-001 y una de D-003. Regresión: se corre `tests/qa-agent.test.ts` sin editarlo (C1-C7).
  2. `packages/engine/src/qa-agent-receipt.ts`, `ReciboQaAgent`: campo opcional `criteriosReutilizados?: { receiptId, ticketId, treeHash, reuseKey? }`; `reproducirReciboQaAgent` añade el paso «criterios: reutilizados de <recibo>» (C1).
  3. `packages/engine/src/qa-agent.ts`, nueva función `buscarReciboParaReuso`: con `readReceipts` y `currentReceipts` (`receipts.ts`) toma el más reciente del mismo ticket con `gate === "qa-mechanical"`, `outcome === "approve"`, `humanDecision === null`, sin `noAplica` y `testedTree.hash` igual; con `reuseKey` compara también `huellaDeReuso` (D-001); recibos de otro ticket se descartan (D-002) (C1-C4).
  4. `packages/engine/src/qa-agent.ts`, `correrQaAgent`: tras `crearWorktree("entregado", ...)` y antes de `imponerBase`, `calcularArbolProbado` (`arbol-probado.ts`) sobre el worktree; si coincide, se salta el `for (const check of checks)` y se guarda `criteriosReutilizados`; si lanza, se corre todo y la razón queda en el recibo (D-003). La regresión y la prueba del BUGFIX contra la base no se saltan nunca (C3, C6).
  5. `packages/cli/src/commands.ts`, `qaAgentCommand`: imprime la frase de reuso en la salida cuando el recibo trae el campo (C1).
  6. Correr los archivos de prueba del ticket y `valmen secrets`; entregar con el contrato en `## Pruebas`.
- Impactos declarados: sincronización: ninguno, no hay datos sincronizados ni clientes que actualizar; migración: ninguna, el campo del recibo es opcional y los recibos anteriores se leen igual; contenedores: ninguno, sin imagen ni publicación.
- Tamaño previsto: unas 330 líneas (110 de producción, 220 de pruebas), 7 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; el campo `criteriosReutilizados` es aditivo, así que sin él `qa-agent` vuelve a correr todo como hoy y los recibos ya escritos siguen leyéndose.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-QRU-001): con el mismo árbol que un `qa-mechanical` aprobado del ticket, `qa-agent` no corre los comandos de los criterios y cita el recibo
      <!-- test: npx vitest run tests/qa-agent-reuso.test.ts -t "mismo árbol" -->
- [x] C2 (R-QRU-002): con un árbol distinto, `qa-agent` corre todo como hoy
      <!-- test: npx vitest run tests/qa-agent-reuso.test.ts -t "árbol distinto" -->
- [x] C3: en un BUGFIX con reutilización, su prueba nueva corre contra la base
      <!-- test: npx vitest run tests/qa-agent-reuso.test.ts -t "BUGFIX" -->
- [x] C4 (D-002): el recibo de otro ticket con el mismo árbol no se reutiliza
      <!-- test: npx vitest run tests/qa-agent-reuso.test.ts -t "otro ticket" -->
- [x] C5 (D-001 y D-003): con `reuseKey` y comandos distintos, o si falla el cálculo del árbol, se corre todo
      <!-- test: npx vitest run tests/qa-agent-reuso.test.ts -t "corre todo" -->
- [x] C6: la regresión de `qa-agent.regression-commands` corre aunque se reutilice el árbol
      <!-- test: npx vitest run tests/qa-agent-reuso.test.ts -t "regresión" -->
- [x] C7: el comportamiento anterior de `qa-agent` se mantiene sin recibo de `qa-mechanical`
      <!-- test: npx vitest run tests/qa-agent.test.ts -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/qa-agent-receipt.ts`: campos opcionales `criteriosReutilizados` y `reusoOmitido` en `ReciboQaAgent`; `reproducirReciboQaAgent` añade «criterios: reutilizados de <recibo>».
- `packages/engine/src/qa-agent.ts`: `buscarReciboParaReuso` (solo recibos del mismo ticket, D-002; con `reuseKey` compara también la huella, D-001) y, en `correrQaAgent`, `calcularArbolProbado` sobre el worktree entregado antes de `imponerBase`; con coincidencia se salta el bucle de criterios. La regresión y la prueba del BUGFIX contra la base corren siempre. Si el cálculo lanza, se corre todo y la razón queda en `reusoOmitido` (D-003). El árbol solo se calcula si hay un `qa-mechanical` aprobado del ticket.
- `packages/cli/src/commands.ts`: `qaAgentCommand` imprime la frase de reuso.
- `tests/qa-agent-reuso.test.ts` (nuevo, 8 pruebas, vistas en rojo antes de implementar).

## Pruebas

Directorio de ejecución: la raíz del worktree/repositorio. Requisitos: Node 24, git, `npm install` hecho.

- `npx vitest run tests/qa-agent-reuso.test.ts` — esperado: 8 pruebas en verde (C1-C6).
- `npx vitest run tests/qa-agent.test.ts` — esperado: en verde, sin editar (C7).
- Regresión relacionada: `npx vitest run tests/autorizacion-qa-corrida.test.ts tests/arbol-probado.test.ts tests/gate-reuso-arbol.test.ts tests/recibo-reuso-esquema.test.ts` — esperado: en verde.
- `npx tsc --build tsconfig.build.json && npx tsc --noEmit -p tsconfig.json` — esperado: sin errores.
- Validaciones manuales: ninguna.

Resultado del implementador: las anteriores, 92 pruebas en 6 archivos en verde y tsc sin errores.

- Resultado del PO: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: qa-agent-reuso 8/8 y regresión de qa-agent, autorización, árbol y reúso: 92/92; npx tsc 0

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-15",
    "build_reference": "commit:503c11668180d20baceb895595bd6f20079adf9b",
    "environment": "Mac del PO, Node 24; suites completas de S1 (179d621b) y S2 (840a224c) en verde",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-15",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`",
    "reference": "commit:581f8c9ee06651065b8d80de3714b13f95085b2f",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`",
    "reference": "commit:179d621bce7e42aa6bbaffb06d63fcaf52279771",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.",
    "reference": "commit:81e36c249add26a819fe153d1138b3a74bc2ee74",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-15",
    "kind": "x-e2e",
    "description": "E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.",
    "reference": "commit:0520fe0e05db95a5a84862291e027ee1d7f1e8e8",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-12-15",
    "kind": "automated-test",
    "description": "qa-agent-reuso 8/8 y regresión de qa-agent, autorización, árbol y reúso: 92/92; npx tsc 0",
    "reference": "worktree:sha256:601dc475972a0be8daa07349d7b8260942ddca68fcb5ad6c6e7aa55958eb8572",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/qa-agent.ts",
      "packages/engine/src/qa-agent-receipt.ts",
      "packages/cli/src/commands.ts",
      "tests/qa-agent-reuso.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_07 (0,86)
  - autorización: POLITICA-POR-DEFECTO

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
    "date": "2026-12-15",
    "technical_summary": "qa-agent omite los criterios cuando el árbol entregado es el testedTree de un qa-mechanical aprobado del mismo ticket y cita el recibo; regresión y prueba del BUGFIX corren siempre",
    "functional_summary": "La QA por agente deja de repetir pruebas ya aprobadas sobre el mismo código",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: harness local hasta el push"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a4ede023252d3b2cc",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a4ede023252d3b2cc, leído de su transcripción. claude-sonnet-5-5: entrada 38, escritura de caché 83120, lectura de caché 1203504, salida 11816. El total incluye la caché leída.",
    "input_tokens": 83158,
    "output_tokens": 11816,
    "total_tokens": 1298478,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a4ede023252d3b2cc",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a874896228b0ee218",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a874896228b0ee218, leído de su transcripción. claude-sonnet-5-5: entrada 24, escritura de caché 55540, lectura de caché 537589, salida 5705. El total incluye la caché leída.",
    "input_tokens": 55564,
    "output_tokens": 5705,
    "total_tokens": 598858,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a874896228b0ee218",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a3add1d6061ec1c2c",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a3add1d6061ec1c2c, leído de su transcripción. claude-sonnet-5-5: entrada 42, escritura de caché 90819, lectura de caché 1566281, salida 17634. El total incluye la caché leída.",
    "input_tokens": 90861,
    "output_tokens": 17634,
    "total_tokens": 1674776,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a3add1d6061ec1c2c",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:51.809Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Se exige que los comandos de los criterios coincidan con los del recibo de origen?\",\"eleccion\":\"Si el recibo trae reuseKey, deben coincidir (huellaDeReuso); sin reuseKey basta el árbol\",\"alternativas\":[\"Solo el árbol\",\"Siempre exigir comandos\"],\"criterio\":\"Opción conservadora: no reutilizar si no se puede comprobar\",\"fuente\":\"packages/engine/src/reuso-arbol.ts:34-61; spec m6-qa-reuso\",\"reversion\":\"Quitar la comparación de reuseKey en correrQaAgent\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:52.187Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Cuenta el recibo qa-mechanical de otro ticket con el mismo árbol?\",\"eleccion\":\"No: nunca se reutiliza el recibo de otro ticket\",\"alternativas\":[\"Buscar en todos los tickets como buscarReciboReutilizable\"],\"criterio\":\"La spec dice «del ticket»; conservador\",\"fuente\":\"packages/engine/src/receipts.ts:44-55; spec m6-qa-reuso\",\"reversion\":\"Ampliar la búsqueda a otros tickets en un ticket posterior\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:52.523Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué hacer si falla el cálculo del árbol entregado?\",\"eleccion\":\"Correr todo y dejar la razón en el recibo\",\"alternativas\":[\"Abortar qa-agent\",\"Reutilizar sin comprobar\"],\"criterio\":\"Nunca aprobar por reutilización ante un fallo (R-QRU-002)\",\"fuente\":\"packages/engine/src/arbol-probado.ts:133-205\",\"reversion\":\"Cambiar la rama de fallo en correrQaAgent\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T04:06:07.149Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T04:07:19.570Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:32e597c415ceb5fe119b21f1c73efdbe3006aaf1a06a01fe37311f8c5d3c2c6c\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215-plan-1\",\"receiptStateHash\":\"sha256:a59a4b132406b849e110c86abd96717a0ba66d4c1c387d41ea67f89eafd5133c\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T04:07:19.570Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:32e597c415ceb5fe119b21f1c73efdbe3006aaf1a06a01fe37311f8c5d3c2c6c."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T04:07:19.570Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T04:07:31.187Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T04:10:56.985Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T04:12:16.394Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":367,\"borradas\":3,\"total\":370,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/commands.ts\",\"packages/engine/src/qa-agent-receipt.ts\",\"packages/engine/src/qa-agent.ts\",\"tests/qa-agent-reuso.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T04:23:40.733Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:38.638Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T04:29:14.745Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:11.502Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:08.574Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:44.310Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:44.447Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:44.579Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:44.700Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:44.880Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:45.151Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:45.266Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:45.386Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:45.503Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001. Criterios marcados desde el recibo GR-20261215-IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215-qa-mechanical-2 de qa-mechanical: C3, C6, C7."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:45.623Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
