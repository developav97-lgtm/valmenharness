---
schema_version: 2
id: DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129
title: Skill corrida-orquestada con tramos hermanos lanzados por la administradora
type: DOCS
module: ADAPTER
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

# DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129

## Solicitud original

Parte del sprint: Al cerrar un tramo se registra el consumo del orquestador, el relevo y el cierre de jornada retiran solos los worktrees integrados, y la skill manda lanzar los tramos como hermanos.
- R-HERM-001: La skill DEBE mandar que la sesión administradora lance cada tramo y que un tramo NO DEBE lanzar a otro
- R-HERM-002: La administradora DEBE recibir solo el resumen corto de cada tramo
- R-HERM-003: El relevo por contexto DEBE usar el comando, no un archivo a mano
Depende de: FEATURE-ENGINE-RELEVO-TRAMO-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La skill DEBE mandar que la sesión administradora lance cada tramo y que un tramo NO DEBE lanzar a otro La administradora DEBE recibir solo el resumen corto de cada tramo El relevo por contexto DEBE usar el comando, no un archivo a mano
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: texto de la skill `corrida-orquestada` en su fuente del catálogo (`skills/corrida-orquestada/SKILL.md` y `skills/corrida-orquestada/referencias/relevo-y-retomar.md`) y su copia instalada en `.valmen/skills/corrida-orquestada/` por `valmen sync`. Sin código de producción: el comando `valmen journey relevo` ya existe (FEATURE-ENGINE-RELEVO-TRAMO-20261129).
- Usuario o rol afectado: la sesión administradora (orquestador) que corre una feature por tramos, y cada sesión de tramo que ella lanza.
- Comportamiento actual: la skill manda relevar «tras dos olas, o con unos 300 k de contexto» escribiendo a mano un archivo de estado en `~/.valmen/corridas/<proyecto>-<JORNADA>.md`, y no dice quién lanza la sesión siguiente ni qué entrega un tramo al terminar.
- Comportamiento esperado: la administradora lanza cada tramo con contexto fresco y el brief de `valmen journey relevo --journey <JOR> --leer`; un tramo no lanza a otro (R-HERM-001); al terminar, el tramo corre `relevo --escribir` y entrega a la administradora solo un resumen corto que cita la ruta de `tramo-N.md` (R-HERM-002); el relevo imprevisto por contexto también pasa por `relevo --escribir`, el tope es el presupuesto del tramo y `~/.valmen/corridas/` deja de escribirse (R-HERM-003). Si el cliente no deja a la administradora lanzar sesiones sola, el tramo termina con la tarjeta lista para que el PO la acepte con un clic.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la skill es anterior al comando de relevo. `skills/corrida-orquestada/SKILL.md:55-57` («Relevo y sesión por feature») fija el disparador «Tras dos olas, o con unos 300 k de contexto» y un archivo de estado escrito por el orquestador; `skills/corrida-orquestada/referencias/relevo-y-retomar.md:7-11` repite el disparador, dice que el archivo «es texto que escribe el orquestador, no un comando» y fija la ruta `~/.valmen/corridas/<proyecto>-<JORNADA>.md`; `relevo-y-retomar.md:24` (retomar, paso 2) lee ese archivo. Ninguno de los dos archivos nombra `journey relevo`, ni quién lanza el tramo siguiente, ni el resumen del tramo. El comando ya existe: `packages/cli/src/main.ts:297` (`journey relevo --journey <id> (--escribir [--tramo <n>] … | --leer)`), `packages/cli/src/commands.ts:4670-4700` (`journeyRelevoCommand`) y `packages/engine/src/journey-relevo.ts:1-10` (escribe `.valmen/journeys/<JOR>/tramo-<N>.{json,md}` desde el registro; `--leer` arma el brief del tramo siguiente). El `tramo-N.md` ya lleva cerrados, entregados, bloqueados, pendientes, worktrees vivos, decisiones y pendientes del PO (`renderResumenDelTramo`, `journey-relevo.ts:340-377`), así que el archivo a mano sobra.
- Hipótesis pendientes: ninguna sobre el código. La forma exacta de «la tarjeta lista para que el PO la acepte» depende del cliente (en Claude Code, la propuesta de sesión que el PO acepta); la skill la nombra sin atarla a una herramienta.
- Consumidores afectados: las sesiones que obedecen la skill y las pruebas que leen su texto. Con aserciones sobre este texto: `tests/skill-corrida-relevo-retomar.test.ts:125-130` (C9, «Tras dos olas, o con unos 300 k de contexto»), `:132-136` (C10, contenido del archivo de estado), `:138-140` (C11, ruta `~/.valmen/corridas/`), `:142-147` (C12, lee el archivo de estado antes de `journey next --wave`), `:161-173` (C15, orden de retomar con «el archivo de estado»), `:183-189` (C17, presupuesto `skill-budget`), `:191-192` (C18, `version: 1.9.0`), `:195-200` (C19, copia idéntica); `tests/skill-corrida-orquestada.test.ts:57` (C1, `version: 1.9.0`); `tests/brief-contexto-contenido.test.ts:85-94` (C10, «relevo por presupuesto», `valmen journey brief --id <ID>`, «sin `SendMessage`» en la referencia); `tests/worktree-retiro-por-defecto.test.ts:145-160` (copia idéntica, `--conservar`, «retira por defecto», «retira el worktree por defecto», `valmen journey worktree create --id <ID>`); `tests/cli-mensajes-coherencia.test.ts` (los comandos que la skill cita existen: `journey relevo` está en la tabla).
- Archivos y flujo investigados: `packages/adapter/src/skills.ts:449` (`CATALOGO_DIR`, la fuente es `skills/`), `skills/corrida-orquestada/SKILL.md` (76 líneas, 6317 B, `version: 1.9.0` en `:4`), `skills/corrida-orquestada/referencias/relevo-y-retomar.md` (30 líneas), `.valmen/skills/corrida-orquestada/` (idéntica, `diff -r` sin diferencias), `.valmen/features/orquestacion-tramos/spec/t3-hermanos/spec.md`, `packages/engine/src/journey-relevo.ts`, `packages/adapter/src/agents-size.ts:112-114` (`skill-budget` en bytes, 6500 en `.valmen/config.yaml:41`). `buscar_memoria` («corrida-orquestada relevo tramo hermanos skill») no trae nada resuelto sobre esto.
- Riesgos y compatibilidad: (1) Presupuesto: el `SKILL.md` está en 6317 B contra 6500 B (`skill-budget`), con 183 B de margen; el cuerpo debe crecer casi nada y el detalle va a la referencia, o C17 avisa. (2) Choque con el hermano FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129, que en paralelo sube la versión a 1.10.0 y toca `skills/corrida-orquestada/referencias/cierre.md:31` y `skills/corrida-orquestada/referencias/relevo-y-retomar.md` (el relevo retira los worktrees integrados); el conflicto lo suma el orquestador al integrar y esta skill sube a 1.11.0. (3) Pruebas que fijan el texto viejo (C9, C11 y C18 de `skill-corrida-relevo-retomar`, C1 de `skill-corrida-orquestada`) cambian a propósito y se declaran en el plan (EST-009); C10, C12 y C15 se conservan con redacción compatible. Compatibilidad: un archivo viejo de `~/.valmen/corridas/` no se borra; la skill deja de mandar escribirlo.
- Impactos de sync, migración, Docker o despliegue: ninguno (texto de skill; `valmen sync` solo reproyecta la copia en `.valmen/skills/`).

## Plan

- Gate de plan y aprobación: pendiente; por la política por defecto (`valmen approve-by-authorization` en APPROVE, `valmen review-agent --record` en REVIEW). DOCS sin impactos críticos.
- Alcance: solo texto de la skill `corrida-orquestada` en su fuente (`skills/corrida-orquestada/SKILL.md`, `skills/corrida-orquestada/referencias/relevo-y-retomar.md`), su copia en `.valmen/skills/corrida-orquestada/` por `valmen sync`, una prueba nueva y las pruebas de versión y de texto viejo que se declaran abajo. Fuera de alcance: el comando `journey relevo` (`packages/engine/src/journey-relevo.ts`, sin cambio), `referencias/cierre.md` (lo toca el hermano FEATURE-ENGINE-LIMPIEZA-WORKTREES-RELEVO-CIERRE-20261129) y lo que ya esté en `~/.valmen/corridas/` (no se borra).
- Diseño:
  - `SKILL.md`, sección «## Relevo y sesión por feature» (`skills/corrida-orquestada/SKILL.md:55-57`), se reescribe con el mismo título y casi el mismo tamaño: «La administradora lanza cada tramo con contexto fresco y el brief de `valmen journey relevo --journey <JOR> --leer`; un tramo no lanza a otro. Al agotar su lista o el presupuesto del tramo, el tramo corre `relevo --escribir` y le entrega un resumen corto. Cada feature se ejecuta en una sesión nueva, no en la sesión madre (`referencias/relevo-y-retomar.md`).» Se conserva la frase de C13 (`tests/skill-corrida-relevo-retomar.test.ts:149-153`). La sección «Retomar una corrida cortada» (`SKILL.md:59-61`) no cambia: «el archivo de estado» pasa a ser, en la referencia, el `tramo-N.md` del comando.
  - `referencias/relevo-y-retomar.md`, «## El relevo» (`:5-13`) se reescribe: el disparador es el presupuesto del tramo que fijó `valmen journey plan --tramos` (sin «dos olas» ni «300 k»); el archivo de estado lo escribe `valmen journey relevo --journey <JOR> --escribir` desde el registro en `.valmen/journeys/<JOR>/tramo-<N>.md`, con jornada, delegación, tickets por fase, worktrees y decisiones pendientes (frase de C10, `:132-136`); `~/.valmen/corridas/` deja de escribirse; un relevo imprevisto por contexto a mitad del tramo también va por `relevo --escribir`; la sesión nueva lee el archivo de estado con `relevo --leer`, comprueba con `valmen delegation status` la delegación y después pide la ola con `valmen journey next --wave` (orden de C12, `:142-147`). Se conserva el párrafo del subagente «relevo por presupuesto» (`tests/brief-contexto-contenido.test.ts:85-94`).
  - Sección nueva «## Tramos hermanos» en la referencia: la administradora lanza cada tramo y un tramo no lanza a otro; si el cliente no deja a la administradora abrir sesiones sola, el tramo termina con la tarjeta de la sesión siguiente lista para que el PO la acepte con un clic; el resumen del tramo a la administradora tiene 5 líneas como máximo: tickets cerrados, en pruebas del PO, la decisión que falta y la ruta de `tramo-N.md`; el detalle queda en el registro.
  - Retomar, paso 2 (`relevo-y-retomar.md:24`): «El archivo de estado del tramo, con `valmen journey relevo --journey <JOR> --leer`, si hay un tramo escrito; si no, el registro manda.»
  - Versión: `version: 1.9.0` → `1.11.0` (`SKILL.md:4`), una por encima del 1.10.0 del hermano; si al integrar la versión de `main` ya no es 1.10.0, el orquestador sube una por encima de la integrada.
  - Presupuesto: `SKILL.md` está en 6317 B contra `skill-budget: 6500` (`.valmen/config.yaml:41`); el cuerpo nuevo crece unos 110 B. Si `valmen sync` avisa, se recorta en la misma sección, no se sube el tope.
- Pasos ordenados:
  1. Prueba primero, observada en rojo: `tests/skill-corrida-tramos-hermanos.test.ts` (nuevo), que lee `skills/corrida-orquestada/SKILL.md` y `referencias/relevo-y-retomar.md` aplanados (como `tests/skill-corrida-relevo-retomar.test.ts:32-60`), con un `describe` por regla: R-HERM-001 (C1–C3), R-HERM-002 (C4, C5), R-HERM-003 (C6–C9). (C1–C9)
  2. Pruebas que cambian a propósito (EST-009, este plan las declara): `tests/skill-corrida-relevo-retomar.test.ts:125-130` (C9 «tras dos olas o con unos 300 k») pasa a exigir en la sección «Relevo y sesión por feature» `valmen journey relevo --journey <JOR> --leer` y la referencia; `:138-140` (C11, ruta `~/.valmen/corridas/<proyecto>-<JORNADA>.md`) pasa a exigir `.valmen/journeys/<JOR>/tramo-<N>.md`; `:191-192` (C18, `version: 1.9.0`) pasa a `1.11.0`; `tests/skill-corrida-orquestada.test.ts:57` (C1) pasa a `1.11.0`. Ninguna otra aserción de esos archivos cambia; C10, C12, C13, C15, C16, C17 y C19 siguen igual. (C10, C13)
  3. Editar `skills/corrida-orquestada/SKILL.md` (sección «Relevo y sesión por feature» y versión) y `skills/corrida-orquestada/referencias/relevo-y-retomar.md` («El relevo», «Tramos hermanos», retomar paso 2) según el diseño. (C1–C10)
  4. `node packages/cli/dist/main.js sync` para proyectar la copia en `.valmen/skills/corrida-orquestada/` sin aviso de presupuesto. (C11, C12)
  5. Verde: `npx vitest run tests/skill-corrida-tramos-hermanos.test.ts` y la regresión `npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts tests/brief-contexto-contenido.test.ts tests/worktree-retiro-por-defecto.test.ts tests/cli-mensajes-coherencia.test.ts`. (C1–C13)
- Pruebas existentes que cambian a propósito: las cuatro del paso 2, y solo esas.
- Impactos declarados: ninguno (sin sincronización de datos, migración ni contenedores; texto de skill).
- Tamaño previsto: unas 150 líneas (unas 30 de skill, 110 de prueba nueva, 10 de pruebas cambiadas), 13 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): `git revert` del commit del ticket y `valmen sync` reproyecta la skill 1.10.0 (o la que quede en `main`) en `.valmen/skills/`; no hay datos ni estado que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1. (R-HERM-001) La sección «Relevo y sesión por feature» del `SKILL.md` manda que la administradora lance cada tramo con el brief de `valmen journey relevo --journey <JOR> --leer`.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C2. (R-HERM-001) El `SKILL.md` dice que un tramo no lanza a otro.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C3. (R-HERM-001) La referencia `relevo-y-retomar.md` dice que, si el cliente no deja a la administradora abrir sesiones, el tramo termina con la tarjeta lista para que el PO la acepte.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C4. (R-HERM-002) La referencia fija el resumen del tramo a la administradora en 5 líneas como máximo.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C5. (R-HERM-002) La referencia nombra en el resumen los tickets cerrados, los que están en pruebas del PO, la decisión que falta y la ruta de `tramo-N.md`.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C6. (R-HERM-003) La referencia manda que un relevo imprevisto por contexto a mitad del tramo pase por `valmen journey relevo --journey <JOR> --escribir`.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C7. (R-HERM-003) En «El relevo» de la referencia, la sesión nueva corre `relevo --leer` antes de `valmen journey next --wave`.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C8. (R-HERM-003) Ni el `SKILL.md` ni la referencia mandan escribir `~/.valmen/corridas/<proyecto>-<JORNADA>.md`.
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C9. (R-HERM-003) Ni el `SKILL.md` ni la referencia conservan el disparador «tras dos olas, o con unos 300 k».
      <!-- test: npx vitest run tests/skill-corrida-tramos-hermanos.test.ts -->
- [x] C10. La skill del catálogo declara `version: 1.11.0`.
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts -->
- [x] C11. La copia de `.valmen/skills/corrida-orquestada/` es idéntica al catálogo, referencias incluidas.
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/worktree-retiro-por-defecto.test.ts -->
- [x] C12. `valmen sync` con `skill-budget: 6500` no avisa que `corrida-orquestada` pasa del presupuesto.
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -->
- [x] C13. Las pruebas de la skill, del brief y de la coherencia de comandos siguen en verde.
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts tests/brief-contexto-contenido.test.ts tests/worktree-retiro-por-defecto.test.ts tests/cli-mensajes-coherencia.test.ts -->

## Puntos

```json
[]
```

## Implementación

Prueba nueva en rojo (9 de 9) y luego en verde: `tests/skill-corrida-tramos-hermanos.test.ts`. Skill `corrida-orquestada` 1.11.0: «Relevo y sesión por feature» reescrita en `SKILL.md`; en `referencias/relevo-y-retomar.md`, «El relevo» por `relevo --escribir/--leer` y `tramo-<N>.md`, sección «Tramos hermanos» y paso 2 de retomar. Pruebas cambiadas a propósito (las cuatro del plan): `skill-corrida-relevo-retomar.test.ts` (C9, C11, C18) y `skill-corrida-orquestada.test.ts` (C1). Presupuesto: recortado en la misma sección, sin subir el tope; `sync` y `sync --check` sin aviso.

## Pruebas

Directorio: raíz del worktree. Resultado esperado: todo en verde.
- `npx vitest run tests/skill-corrida-tramos-hermanos.test.ts` (9 pruebas)
- `npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts tests/brief-contexto-contenido.test.ts tests/worktree-retiro-por-defecto.test.ts tests/cli-mensajes-coherencia.test.ts` (93 pruebas)
- `node packages/cli/dist/main.js sync --check` sin diferencias.
Validación manual: ninguna. Ambiente: Node 24.

- Resultado del PO: Apruebo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "commit:00728cac95eb02c44d2ed33ed1ee2e366e811676",
    "environment": "local, checkout principal: contrato de Pruebas, E2E por CLI y suite completa en 9aa86173",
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
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Apruebo y cierra (Recomendado)"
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
    "description": "Suite del sprint S3 de orquestacion-tramos en verde: `npx vitest run` — npx vitest run: 369 archivos y 6363 pruebas en verde, 0 fallos; npx tsc -b sin errores. Tras integrar BUGFIX-CLI-ROJOS-PREEXISTENTES-SUITE-20261129.",
    "reference": "commit:9aa86173e5c29d6318efeab6cc7b3068f584a68d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (aceptado por el PO) sobre un repositorio temporal con HOME aislado: journey plan --tramos/--json/--journey, journey relevo --escribir/--leer con --transcript, journey report, journey worktree integrate (retiro por defecto y --conservar), worktree prune, journey handoff con retiro de worktrees y sync --check. 7 flujos pasan; sync --check se arregló con valmen sync en el principal. Log: scratchpad/e2e-tramos/e2e.log",
    "reference": "commit:903f39afa2b9f8440203ff8f9da43f331d3fcb7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "Contrato de Pruebas del ticket en verde (scratchpad/contratos.log), E2E por CLI de la feature y suite completa 6363 en verde con tsc -b sin errores",
    "reference": "worktree:sha256:ff240edba8e0e5013f8e6c4622479ea0ac59054329b829a2d7f770a480bb8480",
    "point_id": null,
    "affected_files": [
      "skills/corrida-orquestada/SKILL.md",
      "skills/corrida-orquestada/referencias/relevo-y-retomar.md",
      "tests/skill-corrida-orquestada.test.ts",
      "tests/skill-corrida-relevo-retomar.test.ts",
      "tests/skill-corrida-tramos-hermanos.test.ts"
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
    "date": "2026-11-29",
    "technical_summary": "Skill corrida-orquestada con tramos hermanos lanzados por la administradora; detalle en Plan e Implementación del ticket",
    "functional_summary": "Skill corrida-orquestada con tramos hermanos lanzados por la administradora",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "none"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aee06d62d09ab326b",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aee06d62d09ab326b, leído de su transcripción. claude-opus-5-5: entrada 60, escritura de caché 94792, lectura de caché 3094993, salida 20341. El total incluye la caché leída.",
    "input_tokens": 94852,
    "output_tokens": 20341,
    "total_tokens": 3210186,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-aee06d62d09ab326b",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "885a79b3-3265-4eff-b45f-6e0721b10bde/agent-abb0a274a9c03fb2c",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 885a79b3-3265-4eff-b45f-6e0721b10bde/agent-abb0a274a9c03fb2c, leído de su transcripción. claude-sonnet-5-5: entrada 36, escritura de caché 75133, lectura de caché 1765968, salida 12692. El total incluye la caché leída.",
    "input_tokens": 75169,
    "output_tokens": 12692,
    "total_tokens": 1853829,
    "estimated_cost_usd": null,
    "source": "claude:885a79b3-3265-4eff-b45f-6e0721b10bde/agent-abb0a274a9c03fb2c",
    "confidence": "high",
    "id": "CONSUMO-002"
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
    "at": "2026-11-29T15:48:26.889Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T17:07:11.935Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T17:09:52.115Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T17:11:31.783Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:c89a00723dde025ab374943db3f0799ae2a8220452649d9ed64141b01d427b32\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-DOCS-ADAPTER-SKILL-TRAMOS-HERMANOS-20261129-plan-1\",\"receiptStateHash\":\"sha256:33bf2715958bed447b3898ecf2307799a230f6b9d7f01fcb823385009aae3f28\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T17:11:32.348Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:c89a00723dde025ab374943db3f0799ae2a8220452649d9ed64141b01d427b32."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T17:11:32.348Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T17:13:10.718Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T17:15:42.648Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T17:15:53.453Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":105,\"borradas\":14,\"total\":119,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"skills/corrida-orquestada/SKILL.md\",\"skills/corrida-orquestada/referencias/relevo-y-retomar.md\",\"tests/skill-corrida-orquestada.test.ts\",\"tests/skill-corrida-relevo-retomar.test.ts\",\"tests/skill-corrida-tramos-hermanos.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T17:21:53.177Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T17:40:52.439Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T17:51:21.675Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:59.028Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T17:52:59.471Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:01.310Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:01.897Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:02.509Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:02.955Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:03.354Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T17:53:03.847Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T17:54:07.511Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
