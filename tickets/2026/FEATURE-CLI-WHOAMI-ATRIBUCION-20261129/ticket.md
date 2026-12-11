---
schema_version: 2
id: FEATURE-CLI-WHOAMI-ATRIBUCION-20261129
title: valmen whoami desde git y atribución de autorizaciones a esa persona
type: FEATURE
module: CLI
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CLI-WHOAMI-ATRIBUCION-20261129

## Solicitud original

Parte del sprint: Identidad y registros que se unen solos. valmen whoami resuelve la persona desde git, o desde people en config.yaml, y las autorizaciones, decisiones y ratificaciones se le atribuyen. index.md queda fuera de git y los JSONL append-only sin cursor llevan merge=union.
- R-OWN-001: `valmen whoami` DEBE devolver la persona de esta máquina desde la configuración de git
- R-OWN-003: Las autorizaciones, decisiones y ratificaciones DEBEN atribuirse a la persona de `whoami` en lugar de «PO»
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen whoami` DEBE devolver la persona de esta máquina desde la configuración de git Las autorizaciones, decisiones y ratificaciones DEBEN atribuirse a la persona de `whoami` en lugar de «PO»
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un comando nuevo `valmen whoami` que resuelve la persona de esta máquina, y el uso de esa identidad como actor por defecto en autorizaciones (QA y aprobación), delegación, decisiones del agente y ratificaciones (R-OWN-001, R-OWN-003; spec en `.valmen/features/multi-desarrollador/spec/m1-identidad/spec.md`).
- Usuario o rol afectado: cualquier persona que opera el CLI en una máquina con git configurado; hoy todo se atribuye a «PO» o a un actor tecleado a mano.
- Comportamiento actual: no existe `whoami`. `delegation grant` y la autorización de QA de la corrida caen a «PO» cuando falta el actor; `qa-authorize create`, `approval-authorize create`, `ratify`, `plan-approve` y `approve-plan` exigen `--actor` y fallan sin él.
- Comportamiento esperado: `valmen whoami` imprime el slug (de `people:` en `config.yaml` si el correo de git está allí; si no, parte local de `user.email` en minúsculas; si no, `user.name` normalizado) y sale con código distinto de 0 explicando cómo configurarlo si no hay nada. Sin `--actor`, esos comandos usan el slug; «PO» solo queda sin identidad. Lo ya escrito no se reescribe.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): falta de la capacidad, no un defecto. No hay ningún `whoami` ni lectura de `people` en `packages/*/src`. Los puntos que hoy fijan o exigen el actor: `packages/engine/src/delegation.ts:140` (`request.actor?.trim() || "PO"`), `packages/engine/src/qa-authorization.ts:300` (`request.actor.trim() || "PO"` en la autorización de corrida), `packages/engine/src/qa-authorization.ts:176-179` y `approval-authorization.ts:208-211` (error «falta --actor»), `packages/engine/src/agent-decisions.ts:249-250` y `:301-302` (ratificar exige actor), `packages/cli/src/delegation.ts:77` (`ACTOR` fijo del agente, no se toca).
- Hipótesis pendientes: (1) si `ratify` sin `--actor` pero con `--quote` debe resolver whoami (`commands.ts:4193` hoy trata actor y quote vacíos como «listar»; se conserva ese modo solo cuando ambos faltan). (2) `agent-decision` no registra actor hoy (`commands.ts:4095-4122`): la decisión es del agente; «atribuir decisiones» se lee como la ratificación y la aprobación del agente, sin cambiar el esquema escrito. Se decide conservador en el plan y se registra con `valmen agent-decision`. (3) El esquema de `people:` es mapa correo → slug; se valida en `packages/adapter/src/config.ts` junto a los demás lectores.
- Consumidores afectados: CLI (`packages/cli/src/command-table.ts:191,315,418,431-459,481`, `commands.ts` handlers de `qa-authorize`, `approval-authorize`, `plan-approve`, `ratify`, `approve-plan`, `delegation grant` en `packages/cli/src/delegation.ts:950-966`); engine (`delegation.ts`, `qa-authorization.ts`, `approval-authorization.ts`, `agent-decisions.ts`); servidor y MCP que llaman a esas funciones con actor propio no cambian porque pasan actor explícito.
- Archivos y flujo investigados: los citados más `packages/adapter/src/config.ts:39-97` (`parseConfig`, `readList`, `readMap`), `packages/cli/src/command-table.ts` (toda bandera/comando nuevo se declara allí y en `USAGE` de `main.ts`, con prueba de coherencia `tests/cli-tabla-comandos.test.ts`) y la spec m1. Memoria: sin precedente directo (`buscar_memoria`); patrón de autorizaciones en SECURITY-ENGINE-AUTORIZACION-APROBACION-20261007.
- Riesgos y compatibilidad: un actor derivado de git es una afirmación local, no una autenticación: no sustituye el canal humano ni las frases literales que exigen las autorizaciones (`exigirCanalHumano`), y no se usa para pasar controles. Los registros JSONL existentes con «PO» no se reescriben (append-only). `--actor` explícito sigue ganando. Sin git ni `people:` el comportamiento actual (error o «PO») se mantiene. Ejecutar git es un subproceso: se aísla en un módulo con `execFileSync` y se inyecta en pruebas.
- Impactos de sync, migración, Docker o despliegue: ninguno; no hay migración de datos, ni contenedores, ni sincronización, ni despliegue (solo CLI y lectura opcional de `people:` en `config.yaml`).

## Plan

- Gate de plan y aprobación:
- Pasos ordenados:
  1. Prueba primero: crear `tests/whoami-atribucion.test.ts` con una prueba en rojo por criterio C1–C12 (las de C11 y C12 son de regresión del comando tocado); se observan en rojo antes de implementar (C1–C12).
  2. `packages/adapter/src/config.ts`: añadir `readPeople(config)` que lee `people:` como mapa correo → slug con `readMap` y rechaza un valor que no sea texto; sin la clave devuelve `{}` (C2, C5).
  3. Módulo nuevo `packages/cli/src/identidad.ts`: `resolverIdentidad({ root, git })` devuelve el slug —`people[correo]`, si no la parte local de `user.email` en minúsculas, si no `user.name` normalizado (minúsculas, sin tildes, espacios a `-`)— o `undefined`; el git se inyecta (`GitIdentidad`) y `leerGitIdentidad()` lo implementa con `execFileSync("git", ["config", "--get", ...])` sin shell (C1–C4).
  4. `packages/cli/src/commands.ts`: `whoamiCommand(paths, deps)` imprime el slug y sale 0; sin identidad sale con `EXIT_SCHEMA` y dice cómo configurar `git config user.email` o `people:` en `.valmen/config.yaml` (C1–C4).
  5. `packages/cli/src/command-table.ts`: declarar `whoami: { conValor: [], booleanas: [] }`; `packages/cli/src/main.ts`: añadirlo a `USAGE` y al despacho, y añadir `conActorDeWhoami(command, rest, flags)`, que antes del despacho de `qa-authorize create`, `approval-authorize create`, `plan-approve`, `approve-plan`, `delegation grant` y `ratify` (este solo con `--quote`) pone `flags.actor` desde `resolverIdentidad` cuando falta; un `--actor` explícito gana y, sin identidad, no toca nada (C6–C13).
  6. Sin cambios en `packages/engine/src/delegation.ts:140` ni `qa-authorization.ts:300`: el CLI les pasa el actor y «PO» queda como respaldo sin identidad (C11). `agent-decision` no cambia: la decisión del agente no registra actor; «decisiones» se lee como la ratificación y la aprobación, y se registra con `valmen agent-decision`.
  7. Correr `npx vitest run tests/whoami-atribucion.test.ts`, `npx vitest run tests/cli-tabla-comandos.test.ts` y `npx tsc`, y documentar el contrato en `## Pruebas` (C1–C14).
- Impactos declarados:
  - sincronización: ninguno; no hay datos ya sincronizados ni clientes sin actualizar.
  - migración: ninguna; los registros JSONL con «PO» no se reescriben (append-only) y no hay orden de aplicación ni reversión de datos.
  - contenedores: ninguno; no hay imagen ni publicación, solo CLI y lectura opcional de `people:`.
- Tamaño previsto: unas 330 líneas (110 de producción, 220 de pruebas), 14 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket con `git revert`; no hay migración ni datos que deshacer. Sin `people:` en `config.yaml` el lector devuelve vacío, así que quitar el comando no deja residuos, y las atribuciones ya escritas quedan como historial.

## Criterios de aceptación

- [x] C1: R-OWN-001: `valmen whoami` imprime la parte local de `user.email` en minúsculas cuando no hay `people:`
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "correo" -->
- [x] C2: R-OWN-001: `valmen whoami` imprime el slug de `people:` cuando el correo de git está en el mapa
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "people" -->
- [x] C3: R-OWN-001: `valmen whoami` imprime `user.name` normalizado cuando no hay correo
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "nombre" -->
- [x] C4: R-OWN-001: `valmen whoami` sale con código distinto de 0 e indica cómo configurar git cuando no hay identidad
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "sin identidad" -->
- [x] C5: Un `people:` que no es un mapa de textos hace fallar la lectura de la configuración con un mensaje claro
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "people inválido" -->
- [x] C6: R-OWN-003: `valmen ratify` con `--quote` y sin `--actor` atribuye la ratificación a la persona de `whoami`
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "ratify" -->
- [x] C7: R-OWN-003: `valmen delegation grant` sin `--actor` atribuye la delegación a la persona de `whoami`
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "grant" -->
- [x] C8: R-OWN-003: `valmen qa-authorize create` sin `--actor` atribuye la autorización a la persona de `whoami`
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "qa-authorize" -->
- [x] C9: R-OWN-003: `valmen approval-authorize create` sin `--actor` atribuye la autorización a la persona de `whoami`
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "approval-authorize" -->
- [x] C10: Un `--actor` explícito gana sobre `whoami` en `ratify`
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "actor explícito" -->
- [x] C11: Sin identidad, `valmen delegation grant` sigue atribuyendo a «PO» como antes
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "sin identidad grant" -->
- [x] C12: `valmen ratify` sin `--actor` ni `--quote` sigue listando lo pendiente de ratificar
      <!-- test: npx vitest run tests/whoami-atribucion.test.ts -t "ratify lista" -->
- [x] C13: La tabla de comandos, `USAGE` y los mensajes del CLI siguen coherentes con `whoami` declarado
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts -->
- [x] C14: El monorepo compila sin errores de tipos con el comando y el lector de `people:` nuevos
      <!-- test: npx tsc -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "main.ts sin formato Prettier",
    "status": "closed",
    "severity": "low",
    "actual": "packages/cli/src/main.ts:1813 (commit 963a89ad) no cumple Prettier; falla tests/formato-prettier.test.ts",
    "expected": "main.ts formateado con Prettier y la prueba en verde",
    "evidence": [
      "EVIDENCE-002",
      "EVIDENCE-006"
    ],
    "affected_files": [
      "packages/cli/src/main.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-001"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

- `packages/adapter/src/config.ts`: `readPeople(config)`. Desvío del plan, decidido con `valmen agent-decision`: el parser de YAML no admite un correo como clave, así que `people:` se escribe `slug: correo` y el lector devuelve el mapa invertido correo → slug.
- `packages/cli/src/identidad.ts` (nuevo): `resolverIdentidad`, `leerGitIdentidad` (`execFileSync` sin shell, git inyectable), `normalizarNombre`.
- `packages/cli/src/commands.ts`: `whoamiCommand`. `packages/cli/src/command-table.ts` y `main.ts`: comando `whoami`, `USAGE` y `conActorDeWhoami` (ratify solo con `--quote`; `--actor` explícito gana; sin identidad no toca nada).
- `tests/whoami-atribucion.test.ts`: 12 pruebas, observadas en rojo (9 fallaban; C10-C12 son de comportamiento ya existente) antes de implementar.

## Pruebas

- Directorio: raíz del repositorio (worktree). Ambiente: Node 24, `npm install` hecho; las pruebas fijan su propio `GIT_CONFIG_GLOBAL`.
- `npx vitest run tests/whoami-atribucion.test.ts`: esperado 12 pruebas en verde (C1-C12).
- `npx vitest run tests/cli-tabla-comandos.test.ts`: esperado en verde (C13).
- `npx tsc`: esperado sin errores (C14).
- Validación manual: `git config user.email ana.perez@empresa.com && valmen whoami` imprime `ana.perez`; con `people:\n  ana: ana.perez@empresa.com` en `.valmen/config.yaml` imprime `ana`.

- Resultado del PO: Ratifico todo y cierra (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run tests/whoami-atribucion.test.ts tests/formato-prettier.test.ts y suite completa 6832 en verde; E2E de la feature por CLI

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-10",
    "build_reference": "commit:a1b48a1352aac21e8485424df0a3e68206005ad6",
    "environment": "local, checkout principal de ValmenHarness (main)",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-10",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo y cierra (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-10",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de multi-desarrollador en rojo: `npx vitest run`",
    "reference": "commit:117eb3584fc36b4b6100eba2d0bd1091c0f768c7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-10",
    "kind": "test",
    "description": "npx vitest run tests/formato-prettier.test.ts tests/whoami-atribucion.test.ts: 27 en verde",
    "reference": "commit:90a4d147d678cefc7300d31a2ef55962de19c653",
    "point_id": "POINT-001"
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-10",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de multi-desarrollador en verde: `npx vitest run`",
    "reference": "commit:c673317c2a280c6550f77e678948761af2ced7f3",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-10",
    "kind": "x-e2e-sprint",
    "description": "E2E S1 por CLI en repo git de prueba: whoami → ana.perez (exit 0); sync saca tickets/index.md del índice y lo deja en disco y en .gitignore; uses.jsonl recibe merge=union y events.jsonl con cursor no; segundo sync «al día»; fuera de git sync sin Aviso",
    "reference": "commit:c673317c2a280c6550f77e678948761af2ced7f3",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-12-10",
    "kind": "x-e2e",
    "description": "E2E de la feature por CLI en repo git nuevo (usuario luis.gomez): whoami → luis.gomez; sync saca tickets/index.md de git; ticket POS con modules {pos: carla} nace owner carla; feature branch crea feature/luis.gomez/cobro-rapido; el worktree nace de ella e integrate avanza la rama de la feature, no main; feature pr imprime git push -u y gh pr create --base dev sin ejecutarlos; memory save crea AP-luis-gomez-001",
    "reference": "commit:5e470a48ec5142a4fc712f5d7d8d35e235323338",
    "point_id": null
  },
  {
    "id": "EVIDENCE-006",
    "date": "2026-12-10",
    "kind": "automated-test",
    "description": "npx vitest run tests/whoami-atribucion.test.ts tests/formato-prettier.test.ts y suite completa 6832 en verde; E2E de la feature por CLI",
    "reference": "worktree:sha256:28c87c6ff99fa8716a01d0bc68844763474b3e19a2d5cc0dc6f667a5c4197d4d",
    "point_id": "POINT-001"
  }
]
```

### Aprobaciones del agente

- 2026-12-10 · compuerta plan · etapa plan · recibo GR-20261210-FEATURE-CLI-WHOAMI-ATRIBUCION-20261129-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: criterio_12 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,83), compatibilidad_hacia_atras (0,9)
  - autorización: POLITICA-POR-DEFECTO

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-12-10",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Ratifico todo y cierra (Recomendado)"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-12-10",
    "technical_summary": "valmen whoami desde people: o git; el CLI pone --actor desde whoami en autorizaciones, aprobaciones y ratificaciones cuando falta",
    "functional_summary": "Las autorizaciones y ratificaciones quedan a nombre de la persona y no de «PO»",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: sin identidad todo sigue como hoy"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-a1955559ef7dd864e",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-a1955559ef7dd864e, leído de su transcripción. claude-sonnet-5-5: entrada 32, escritura de caché 77651, lectura de caché 873876, salida 6579. El total incluye la caché leída.",
    "input_tokens": 77683,
    "output_tokens": 6579,
    "total_tokens": 958138,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-a1955559ef7dd864e",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-aa97d2d7751f17c85",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-aa97d2d7751f17c85, leído de su transcripción. claude-sonnet-5-5: entrada 22, escritura de caché 68990, lectura de caché 607952, salida 9419. El total incluye la caché leída.",
    "input_tokens": 69012,
    "output_tokens": 9419,
    "total_tokens": 686383,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-aa97d2d7751f17c85",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-10",
    "session_reference": "a571bc64-4a28-4ef4-bf48-db2982711571/agent-ab3e25172915c268a",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente a571bc64-4a28-4ef4-bf48-db2982711571/agent-ab3e25172915c268a, leído de su transcripción. claude-sonnet-5-5: entrada 66, escritura de caché 102440, lectura de caché 2758543, salida 21690. El total incluye la caché leída.",
    "input_tokens": 102506,
    "output_tokens": 21690,
    "total_tokens": 2882739,
    "estimated_cost_usd": null,
    "source": "claude:a571bc64-4a28-4ef4-bf48-db2982711571/agent-ab3e25172915c268a",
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
    "date": "2026-11-29",
    "at": "2026-11-29T15:55:38.423Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:25:57.586Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-10",
    "at": "2026-12-11T02:28:19.177Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-10",
    "at": "2026-12-11T02:30:13.893Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:186948b31e81341bfea2b09dcff4fa33c7058b6ffc63dc8d627a68401fa87d43\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261210-FEATURE-CLI-WHOAMI-ATRIBUCION-20261129-plan-1\",\"receiptStateHash\":\"sha256:ac571ea785f9941d6059f27df9a067b2539ce4d67f798af85236e5ae8c60b019\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-10",
    "at": "2026-12-11T02:30:34.052Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:186948b31e81341bfea2b09dcff4fa33c7058b6ffc63dc8d627a68401fa87d43."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-10",
    "at": "2026-12-11T02:30:34.052Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-10",
    "at": "2026-12-11T02:30:45.291Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-10",
    "at": "2026-12-11T02:33:43.156Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se escribe people: en config.yaml si el parser de YAML no admite un correo como clave?\",\"eleccion\":\"people: {<slug>: <correo>}; readPeople lo invierte a correo→slug\",\"alternativas\":[\"correo como clave entre comillas (el parser no lo admite);lista de pares\"],\"criterio\":\"El parser exige claves ^[A-Za-z_][A-Za-z0-9_-]*$; cambiarlo tocaría core y todo config.yaml\",\"fuente\":\"packages/core/src/yaml.ts:338\",\"reversion\":\"cambiar readPeople y la documentación; no hay datos escritos\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-10",
    "at": "2026-12-11T02:34:22.922Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-10",
    "at": "2026-12-11T02:34:47.664Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":408,\"borradas\":0,\"total\":408,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/config.ts\",\"packages/cli/src/command-table.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/identidad.ts\",\"packages/cli/src/main.ts\",\"tests/whoami-atribucion.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-10",
    "at": "2026-12-11T02:38:54.858Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-10",
    "at": "2026-12-11T02:38:55.724Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-10",
    "at": "2026-12-11T02:39:13.158Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-10",
    "at": "2026-12-11T02:39:21.112Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-10",
    "at": "2026-12-11T02:39:21.435Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-10",
    "at": "2026-12-11T02:39:21.759Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-10",
    "at": "2026-12-11T02:44:45.551Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-10",
    "at": "2026-12-11T02:45:22.982Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-10",
    "at": "2026-12-11T03:14:27.557Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:11.287Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Ratifico todo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-004\",\"D-001\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:33.482Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:33.618Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:33.752Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:33.866Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:33.996Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:34.174Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:34.284Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:34.390Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:34.499Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:34.609Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:34.722Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-12-10",
    "at": "2026-12-11T03:15:34.836Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
