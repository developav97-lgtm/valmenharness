---
schema_version: 2
id: BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129
title: El drift reconoce miembros de un objeto exportado y no bloquea por ellos
type: BUGFIX
module: GATE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129

## Solicitud original

Parte del sprint: La delegación crea, acota y vence sola la autorización de QA por agente de la corrida, con la regla del proyecto reescrita, y el drift deja de bloquear por miembros exportados de un objeto.
- R-QAC-006: El drift NO DEBE bloquear la QA por un miembro exportado de un objeto
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El drift NO DEBE bloquear la QA por un miembro exportado de un objeto
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el detector de drift (`valmen drift`, y el chequeo `drift` de la elegibilidad de QA por agente) al contrastar citas `Nombre.miembro` de un plan o diagnóstico contra el código.
- Usuario o rol afectado: el agente que planifica y el responsable de la QA; un hallazgo falso de drift impide que un ticket sea elegible para QA por agente.
- Comportamiento actual: una cita `Nombre.miembro` cuyo miembro sí existe se marca como `simbolo-ausente` o `miembro-ausente` cuando el contenedor es un objeto o espacio de nombres exportado, o cuando el método declara parámetros de tipo (`run<T>(`).
- Comportamiento esperado: la cita no produce hallazgo si el miembro existe como propiedad o método de una clase, objeto o espacio de nombres exportado con ese nombre; una cita a un miembro o un contenedor que no existen se sigue marcando (R-QAC-006).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): dos huecos independientes en `packages/engine/src/drift.ts`. (1) `indexar` solo reconoce como contenedor `class|interface|struct|enum|trait` (`drift.ts:221`); un `export const Cfg = {...}`, un `export namespace Ns {...}` o un `export function Util` nunca entran a `indice.clases`, y la cita cae en `simbolo-ausente` (`drift.ts:370-378`). (2) `declara` exige que tras el nombre venga `=`, `:`, `(` o `?:` (`drift.ts:279`); un método genérico como `static run<T>(` (`packages/core/src/fs.ts:232`) no cumple, y `MutationLock.run` se marca `miembro-ausente` (`drift.ts:386-398`) aunque `MutationLock` está declarada en `packages/core/src/fs.ts:161`. El resultado alimenta la regla `drift` de `packages/engine/src/qa-eligibility.ts:235-242`, que exige cero hallazgos.
- Reproducción con datos reales: se copió `packages/core/src/fs.ts` a un laboratorio con un ticket `in_progress` que cita `MutationLock.run`, `MutationLock.acquire`, `Cfg.load`, `Cfg.nombre`, `Ns.hacer`, `Ns.k`, `Util.extra` y `Cfg.nada`. `scanDrift` devolvió `miembro-ausente MutationLock.run` (el único falso positivo de la clase; `acquire` pasa) y `simbolo-ausente` para las seis citas del objeto, el espacio de nombres y la función; solo `Cfg.nada` debía marcarse. Prueba descartable, ya borrada.
- Hipótesis pendientes: los miembros de forma abreviada (`{ a, b }`, `export { X }` y `export default`) tampoco los reconoce `declara`; no los pide R-QAC-006 y quedan fuera, con el riesgo de seguir marcándolos.
- Consumidores afectados: `scanDrift` lo usan `packages/engine/src/qa-eligibility.ts:235`, `packages/cli/src/commands.ts` (`valmen drift`) y `packages/mcp/src/tools.ts` (`revisar_drift`); todos solo leen `findings`, ninguno cambia de contrato. Pruebas existentes: `tests/drift.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/drift.ts` completo (`indexar` → `scanDrift` → `declara`), `packages/engine/src/qa-eligibility.ts:185-245`, `packages/core/src/fs.ts:161,232`, spec `.valmen/features/qa-autorizada-por-corrida/spec/q1-autorizacion/spec.md:68-76`, `tests/drift.test.ts`. Memoria (`buscar_memoria`): sin antecedentes del síntoma.
- Riesgos y compatibilidad: aflojar el índice puede dejar de marcar un miembro realmente ausente; se mitiga conservando los casos de marca existentes (miembro ausente de clase, clase ausente, comentario no declara) y acotando el nuevo contenedor a declaraciones `export` de `const|let|var|namespace|module|function`. Aceptar `<...>(` tras el nombre es más estricto que aceptar `<` suelto, para no confundir comparaciones. Sin cambio de tipos públicos ni de formato del informe.
- Impactos de sync, migración, Docker o despliegue: ninguno (código del motor y pruebas; sin datos, migraciones, contenedores ni despliegue).

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), por Juan David Andrade con valmen approve («Apruebo el plan (Recomendado)»); compuerta `plan` decidida y registrada en su recibo.
- Pasos ordenados:
  1. Pruebas primero, en rojo, en `tests/drift.test.ts`: un `describe("miembros de un contenedor exportado")` con un laboratorio que copia la forma real de `packages/core/src/fs.ts` (`export class MutationLock` con `static run<T>(...)`), un `export const Cfg = { load(x) {}, nombre: 1 }` y un `export namespace Ns { export function hacer() {} }`; los casos de C1 a C3 deben fallar sin el arreglo. Los casos de C4 a C6 son de regresión y ya pasan. (C1, C2, C3, C4, C5, C6)
  2. En `packages/engine/src/drift.ts`, `declara` (línea 279): ampliar el patrón para aceptar parámetros de tipo entre el nombre y el paréntesis, `<[^>\n]*>\s*\(`, sin aceptar `<` suelto. (C1)
  3. En `packages/engine/src/drift.ts`, `indexar` (línea 221): registrar también como contenedor `export (declare)? (const|let|var|namespace|module|function) Nombre` con inicial mayúscula, en el mismo mapa `clases`; `scanDrift` no cambia, porque ya busca el miembro con `declara` en el archivo. Actualizar el comentario del encabezado de `indexar` y de `declara`. (C2, C3)
  4. Correr `npx vitest run tests/drift.test.ts` hasta verde y `npx tsc` sin errores; comprobar con `node packages/cli/dist/main.js drift --id BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129` (tras compilar) que el ticket no se marca a sí mismo. (C1 a C6)
- Impactos declarados: sincronización: ninguno, no hay datos sincronizados ni clientes que actualizar; migración: ninguna; contenedores: ninguno, no cambia imagen ni publicación. El único efecto de comportamiento es que `qa-eligibility` (`packages/engine/src/qa-eligibility.ts:235`) cuenta menos hallazgos falsos.
- Tamaño previsto: unas 120 líneas (20 de producción, 100 de pruebas), 6 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; solo cambian `packages/engine/src/drift.ts` y `tests/drift.test.ts`, sin datos ni migraciones, y volver al comportamiento anterior solo reintroduce los falsos positivos de drift.

### Enmienda E-001 (2026-11-29)

- Motivo: Revisión final de la corrida: POINT-001. El PO aprobó la enmienda con «Apruebo las enmiendas (Recomendado)» (AskUserQuestion 2026-11-29).

POINT-001: en `packages/engine/src/drift.ts`, `declara` deja de aceptar una llamada precedida de punto (`.miembro(`) como declaración del miembro, de modo que una cita a `Cfg.missing` en un archivo que llama a `Cfg.missing()` se sigue marcando como `miembro-ausente`. Prueba en rojo primero en `tests/drift.test.ts`; C1 a C6 siguen en verde.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: R-QAC-006: una cita a un método genérico de una clase exportada (`MutationLock.run`) no produce hallazgo, y el recuento de hallazgos que usa `qa-eligibility` queda en cero
      <!-- test: npx vitest run tests/drift.test.ts -t "método genérico" -->
- [x] C2: R-QAC-006: una cita a un miembro de un objeto exportado con `export const` no produce hallazgo
      <!-- test: npx vitest run tests/drift.test.ts -t "objeto exportado" -->
- [x] C3: R-QAC-006: una cita a un miembro de un espacio de nombres exportado no produce hallazgo
      <!-- test: npx vitest run tests/drift.test.ts -t "espacio de nombres" -->
- [x] C4: una cita a un miembro que el objeto exportado no declara se sigue marcando como `miembro-ausente`
      <!-- test: npx vitest run tests/drift.test.ts -t "miembro que el objeto no declara" -->
- [x] C5: una cita a una clase que no existe en ninguna parte se sigue marcando como `simbolo-ausente`
      <!-- test: npx vitest run tests/drift.test.ts -t "no existe en ninguna parte" -->
- [x] C6: un nombre que solo aparece en un comentario sigue sin contar como declaración
      <!-- test: npx vitest run tests/drift.test.ts -t "comentario no declara" -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "drift acepta una llamada .miembro( como declaración",
    "status": "closed",
    "severity": "normal",
    "actual": "drift.ts:291: si el ticket cita Cfg.missing y el mismo archivo llama a Cfg.missing(), declara la acepta y el símbolo ausente pasa sin hallazgo",
    "expected": "Una llamada precedida de punto no cuenta como declaración del miembro",
    "evidence": [
      "EVIDENCE-005"
    ],
    "affected_files": [
      "packages/engine/src/drift.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

- `packages/engine/src/drift.ts`, `declara`: el patrón acepta parámetros de tipo entre el nombre y el paréntesis (`run<T>(`), sin aceptar `<` suelto.
- `packages/engine/src/drift.ts`, `indexar`: registra también como contenedor `export (declare)? (const|let|var|namespace|module|function) Nombre` con inicial mayúscula, en el mismo mapa de clases; `scanDrift` no cambia.
- `tests/drift.test.ts`: `describe("miembros de un contenedor exportado")` con 4 casos (C1 a C4); C5 y C6 los cubren pruebas ya existentes, que no se tocaron. Se vieron en rojo antes del arreglo (4 fallos) y en verde después (17/17).
- `drift --id` sobre este ticket: nada que avisar antes de la enmienda; ahora avisa solo por `Cfg.missing`, el ejemplo ficticio que la E-001 cita a propósito.
- E-001 / POINT-001: en `packages/engine/src/drift.ts`, `declara` ya no acepta `.miembro(` como declaración: el patrón admite el miembro tras inicio de línea o espacio con `(`, `<T>(`, `=`, `:` o `?:`, y tras un punto solo la asignación (`.campo =`, no `==`). Prueba en rojo primero (`una llamada precedida de punto no declara el miembro`, con `Otro.missing()` en el mismo archivo que declara `Otro`), verde tras el arreglo; C1 a C6 siguen en verde (18/18).

## Pruebas

- Directorio: raíz del repositorio (worktree del ticket). Ambiente: Node 24, `npm install` hecho.
- `npx vitest run tests/drift.test.ts` — esperado: 18 pruebas en verde.
- Por criterio: `npx vitest run tests/drift.test.ts -t "<texto>"` con los textos declarados en C1 a C6.
- `npx tsc` sin errores; `node packages/cli/dist/main.js drift --id BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129` — esperado: nada que avisar.
- Validaciones manuales: ninguna.
- Resultado del PO: cambios solicitados antes de su QA — «Puntos en los tickets ahora (Recomendado)» (2026-11-29, AskUserQuestion), por la revisión final de la corrida: POINT-001. Las enmiendas las aprobó con «Apruebo las enmiendas (Recomendado)».
- Resultado del PO: aprobado — «si dale la A porfa» (2026-11-29, en la sesión de la corrida), que autorizó la opción A: el orquestador corre por CLI los comandos de los criterios y cierra el ticket. Los 35 comandos `test:` de los tres tickets dieron rc=0 en el checkout principal (scratchpad/qa-cli.log).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:72e8592a0b81107d42142ac5856480674b2d908fbf2379d7a4bd2ca6076839ef",
    "environment": "revisión final de código (Opus) en el checkout principal",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "La QA funcional del PO no se hizo: el ciclo devuelve el ticket por POINT-001 de la revisión final, por decisión del PO"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:09558cae3fcd5357a09628efcfca63d2d0c0be9b93c5c2110a1a2336392fcded",
    "environment": "checkout principal, Node 24, CLI compilado",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-004",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "si dale la A porfa"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`",
    "reference": "commit:18a88f142965c728adb1ee8da94dfdf4c34921d3",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (mismo método que aceptó el PO en orquestacion-tramos) en un repositorio temporal con HOME aislado. 7 flujos pasan: 1) grant crea la autorización v2 ligada a la DEL, qa-authorize list la muestra y create --source delegacion sale con 3; 2) la cobertura solo alcanza al ticket de la corrida (no al ajeno, SECURITY, sync_impact ni riesgo alto), por script porque no hay comando CLI; 3) un grant con VALMEN_UNATTENDED=1 no crea la autorización y avisa; 4) qa-agent más qa-policy-close cierran en sombra citando la autorización de la corrida, ratify lo lista y el ticket ajeno no cierra; 5) delegation finish la vence y deja de cerrar; 6) revoke la revoca; 7) drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada. Log: scratchpad/e2e-qac/e2e.log",
    "reference": "commit:6462fa9a37edd6a956dc77241bfb468e4d4500f6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`",
    "reference": "commit:a106fb45dd3f6111401041ff571f1d34f9ce7d9a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI repetido tras corregir los puntos de la revisión final, en un repositorio temporal con HOME aislado. Pasan los 7 flujos y las 5 comprobaciones nuevas: 0) sin qa-run-authorization el grant no crea la v2 y avisa; 1 y 6) con la clave el grant crea la v2, list la muestra, create --source delegacion falla y revoke la revoca; 2) solo cubre el ticket de la corrida y gana sobre una v1 anterior; 3) un grant desatendido no la crea; 4) el cierre por política cita la v2 y entra en ratify, y el ajeno no cierra; 5) vence con finish, con stop y con un DEL corrupto, y list no se rompe; 7) el drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada y Cfg.missing. Log: scratchpad/e2e-qac-2/e2e.log",
    "reference": "commit:0342416abc9ebcb24b001d36e222551c9f8aca22",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "6 comandos test: de los criterios en verde (rc=0); retest de POINT-001 aprobado; suite completa 371 archivos / 6400 pruebas en verde; E2E por CLI repetido en verde",
    "reference": "worktree:sha256:09558cae3fcd5357a09628efcfca63d2d0c0be9b93c5c2110a1a2336392fcded",
    "point_id": "POINT-001"
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-29",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "si dale la A porfa"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-29",
    "technical_summary": "drift.ts: declara acepta métodos genéricos y no cuenta .miembro( como declaración; indexar reconoce export const/let/var/namespace/module/function como contenedores",
    "functional_summary": "El drift deja de bloquear por miembros de objetos exportados como MutationLock.run y sigue avisando de los miembros ausentes",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: motor local, sin despliegue"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a9e3122f470427b82",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a9e3122f470427b82, leído de su transcripción. claude-sonnet-5-5: entrada 22, escritura de caché 58118, lectura de caché 907425, salida 5795. El total incluye la caché leída.",
    "input_tokens": 58140,
    "output_tokens": 5795,
    "total_tokens": 971360,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a9e3122f470427b82",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a81f51cc9e376b0b6",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a81f51cc9e376b0b6, leído de su transcripción. claude-sonnet-5-5: entrada 44, escritura de caché 110473, lectura de caché 1920041, salida 12010. El total incluye la caché leída.",
    "input_tokens": 110517,
    "output_tokens": 12010,
    "total_tokens": 2042568,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a81f51cc9e376b0b6",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a7b45407fd32452a0",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a7b45407fd32452a0, leído de su transcripción. claude-sonnet-5-5: entrada 44, escritura de caché 58406, lectura de caché 1904332, salida 6984. El total incluye la caché leída.",
    "input_tokens": 58450,
    "output_tokens": 6984,
    "total_tokens": 1969766,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a7b45407fd32452a0",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 2 tickets (SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129 ×106, BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129 ×88), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 49439330 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: qa-autorizada-por-corrida\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2",
    "confidence": "high",
    "id": "CONSUMO-004"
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
    "date": "2026-11-29",
    "at": "2026-11-29T18:34:37.935Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T19:27:56.931Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T19:28:54.728Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T19:38:28.473Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129-plan-2, canal cli, decidida 2026-11-29T19:38:28.472Z): por el PO Juan David Andrade (valmen approve): PO por AskUserQuestion 2026-11-29. Proposiciones en banda: criterio_04, criterio_05, criterio_06 (0.79). El revisor enrutado (sonnet) coincide con el productor y no podía decidir. — palabras del PO: «Apruebo el plan (Recomendado)»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T19:38:28.752Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:ce410f8889d36edadae5610233069248ba974deadcb52dec79abf093b541b646\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T19:38:29.000Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:ce410f8889d36edadae5610233069248ba974deadcb52dec79abf093b541b646."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T19:38:29.000Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T19:40:02.861Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T19:40:20.444Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T19:40:41.545Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":67,\"borradas\":5,\"total\":72,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/drift.ts\",\"tests/drift.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T20:02:28.969Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T20:24:02.178Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T20:28:22.760Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:01.244Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:18.997Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:19.533Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:20.048Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:33.361Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo las enmiendas (Recomendado)\",\"planHash\":\"sha256:ce410f8889d36edadae5610233069248ba974deadcb52dec79abf093b541b646\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:45.683Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:46.713Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"Revisión final de la corrida: POINT-001. El PO aprobó la enmienda con «Apruebo las enmiendas (Recomendado)» (AskUserQuestion 2026-11-29).\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:ce410f8889d36edadae5610233069248ba974deadcb52dec79abf093b541b646\",\"planHash\":\"sha256:a1760bcadc1d3f9d5ddc46c23b48fa0413977f581af5a49499faf652d79216ec\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:47.650Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo las enmiendas (Recomendado)\",\"planHash\":\"sha256:a1760bcadc1d3f9d5ddc46c23b48fa0413977f581af5a49499faf652d79216ec\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:23.606Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:24.176Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:24.686Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:36.011Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:52.666Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":19,\"borradas\":2,\"total\":21,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/drift.ts\",\"tests/drift.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T20:52:15.506Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T20:54:57.136Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:40.296Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:40.788Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:43.940Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:36.524Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:47.974Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:48.271Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:48.547Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:50.243Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:50.506Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:50.742Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:51.012Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:51.284Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:51.552Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
