---
schema_version: 2
id: FEATURE-ADAPTER-REVISOR-ALTERNO-20261215
title: Revisor alterno cuando el modelo reviewer es el productor del artefacto
type: FEATURE
module: ADAPTER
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

# FEATURE-ADAPTER-REVISOR-ALTERNO-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-RVD-001: Si el modelo del rol reviewer es el mismo que produjo el artefacto, el revisor DEBE tomar otro modelo declarado
- R-RVD-002: El revisor NO DEBE ser nunca el modelo productor
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Si el modelo del rol reviewer es el mismo que produjo el artefacto, el revisor DEBE tomar otro modelo declarado El revisor NO DEBE ser nunca el modelo productor
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la elección del modelo que revisa un `review` de análisis o plan (`valmen review-agent`, spec m2 de la feature mejoras-corrida-pruebas, R-RVD-001 y R-RVD-002). No cambia qué decide el revisor, ni las barreras de registro, ni la autorización.
- Usuario o rol afectado: quien corre una jornada con perfil `claude-code-completo` (o cualquier routing donde el rol `reviewer` coincide con el modelo productor) y hoy ve «NO PROCEDE»; el PO, que deja de recibir un REVIEW sin revisor solo por esa coincidencia.
- Comportamiento actual: `modeloDelRevisor` toma solo el rol `reviewer`; si su modelo es el mismo que produjo el análisis o el plan contesta `ok: false` («el revisor es el mismo modelo que produjo el artefacto … elegí otro en el rol reviewer») y `review-agent` imprime NO PROCEDE sin llamar a ningún modelo.
- Comportamiento esperado: con la coincidencia, busca otro modelo declarado en este orden —rol `reviewer-alterno` del routing, si existe; luego el rol `agent-plan`; luego `agent-analysis`— y toma el primero que no sea ningún productor registrado. El resultado nombra qué modelo y por qué se eligió (en la salida de `review-agent` y en el recibo). Si ninguno sirve, sigue en NO PROCEDE con el motivo. Nunca elige un productor (R-RVD-002).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la elección es de un solo candidato. `modeloDelRevisor` (`packages/adapter/src/routing.ts:1548-1580`) hace `routeFor(rutas, "reviewer")` (`:1552`) y, si el normalizado coincide con algún productor, devuelve `{ok:false}` (`:1570-1575`); no hay camino de reemplazo. Lo llama una sola vez `prepararRevision` (`packages/engine/src/reviewer.ts:294-299`), que ante `ok:false` hace `rechazo(...)` (`:300`), y el CLI lo imprime como NO PROCEDE (`packages/cli/src/commands.ts:4018-4020`). Caso real: en `claude-code-completo` los roles `agent-analysis` y `agent-plan` son `claude-sonnet-5-5` (`routing.ts:532-533`); un proyecto que fija `reviewer` en Sonnet queda sin revisor. Buscar en memoria: AP-004/AP-014 y los cerrados FEATURE-ADAPTER-AGENTE-REVISOR-20261007 y SECURITY-ENGINE-APROBACION-POR-REVISOR-20261007 introdujeron la separación; ninguno prevé reemplazo.
- Hipótesis pendientes: (1) la spec nombra los roles `plan` y `analysis`; en el código se llaman `agent-plan` y `agent-analysis` (`routing.ts:162-170`): se traduce a esos ids, sin parámetro nuevo. (2) `reviewer-alterno` no existe como rol: `readRouting` rechaza claves que no estén en `ROLES` (`routing.ts:1027-1038`) y `comprobarPerfilCompleto` exige todos los roles de `ROLES` en cada perfil (`:599-605`). Hay que declararlo en `ROLES` como rol opcional, sin valor en presets ni perfiles incorporados (`resolveRouting` ya tolera un rol sin valor: queda `sin-asignar`, `:1114-1120`), y excluirlo de la exigencia de completitud. (3) Con el perfil `claude-code-completo` y solo Sonnet declarado en esos tres roles, la regla no encuentra reemplazo salvo que el proyecto declare `reviewer-alterno`: es el comportamiento que pide R-RVD-002, pero conviene que el plan lo diga en la documentación. (4) Un `agent-plan` como `gpt-6-sol` tiene proveedor `codex` (ejecutor, no catálogo): `reviewWithModel` ya habla con `codex` y `claude-code` según el proveedor del rol (`packages/gate-llm-judge/src/reviewer.ts:314-349`, prueba C7 en `tests/agente-revisor.test.ts:864`); se asume sin cambios y el plan lo comprueba con una prueba.
- Consumidores afectados: `prepararRevision` (`packages/engine/src/reviewer.ts:294`) y por ahí `valmen review-agent` (`packages/cli/src/commands.ts:4000-4090`, incluidos `--dry-run`, `--json` y `--record`); `lineasDeRevision` (`commands.ts:3933`) que muestra el revisor; `registrarDecisionDelRevisor` y sus barreras (`reviewer.ts:416-515`), que ya rechazan un revisor igual a un productor y no cambian; `ROLES` y su consumidor (`routing.ts:85`, `packages/server/src/routing.ts:344`, `packages/cli/src/setup.ts:286`, `packages/server/src/chat.ts:241`), que listan los roles.
- Archivos y flujo investigados: `routing.ts:1455-1580` (normalizar, `mismoModelo`, `modeloDelRevisor`), `routing.ts:85-175` (ROLES), `:480-500` y `:520-560` (perfiles), `:1020-1040` (lectura del routing), `:1060-1130` (`resolveRouting`), `:1647` (`rutasDelProyecto`); `engine/src/reviewer.ts:95-183, 255-307, 378-415, 495-520`; `cli/src/commands.ts:3933-4075`; tests actuales `tests/agente-revisor.test.ts:331-518` y `tests/routing.test.ts:131-165, 853-870`; spec `.valmen/features/mejoras-corrida-pruebas/spec/m2-revisor/spec.md` y diseño D2.
- Riesgos y compatibilidad: (a) tres pruebas existentes describen el comportamiento viejo a propósito y cambian con el pedido: `tests/agente-revisor.test.ts:420` y `:443` esperan NO PROCEDE con el preset `balanced`, donde `agent-plan` (`gpt-6-sol`) ya es otro modelo y ahora será el reemplazo; y `tests/routing.test.ts:131` (lista exacta de `ROLES`) más `:853` (cada perfil completo). El plan declara estos cambios; ninguna se edita sin eso. (b) El caso de «sin productor conocido» no cambia: el reemplazo no inventa un productor. (c) Comparar con `normalizarModelo` y no con `mismoModelo`: las barreras de registro usan igualdad normalizada; el reemplazo debe usar la misma comparación para no elegir algo que la barrera luego rechace. Se evalúa si conviene también excluir por prefijo (`claude-haiku-4-5` frente a su sufijo de fecha). (d) Registro: el recibo hoy guarda el revisor sin el motivo de su elección; se agrega un campo opcional que un recibo viejo no tiene, y se lee igual. (e) Un reemplazo toma proveedor y esfuerzo de su rol, no del `reviewer`.
- Impactos de sync, migración, Docker o despliegue: ninguno: lógica pura de elección en el adaptador y el motor, sin datos sincronizados, migraciones ni imagen; un proyecto sin `reviewer-alterno` en su routing.yaml lee igual que antes.

## Plan

- Gate de plan y aprobación:
- Alcance: elección del revisor de `review-agent` (R-RVD-001, R-RVD-002) según D-001. Exclusiones: no cambia qué decide el revisor, ni `registrarDecisionDelRevisor` y sus barreras (`packages/engine/src/reviewer.ts:416-515`), ni la autorización, ni presets distintos de `claude-code-completo`. Sin parámetros nuevos: los roles `plan` y `analysis` de la spec son `agent-plan` y `agent-analysis`.
- Pasos ordenados:
  1. Pruebas primero, en rojo (C1-C7): `tests/agente-revisor.test.ts` (casos de elección con reemplazo, sin reemplazo, recibo y salida) y `tests/routing.test.ts` (rol opcional).
  2. `packages/adapter/src/routing.ts`, `ROLES`: declarar `reviewer-alterno` (consumidor «valmen review-agent») como rol opcional, con un campo `optional` en `RoleSpec`; `comprobarPerfilCompleto` (`:595-606`) deja de exigirlo y `readRouting` (`:1027-1038`) lo acepta (C6, C7).
  3. `routing.ts`, perfil `claude-code-completo` (`:520-540`): declarar `"reviewer-alterno"` con `claude-opus-5-5` y el esfuerzo de `OPUS_ALTO` (C5). Los demás perfiles no lo declaran: `resolveRouting` lo deja `sin-asignar` (`:1114-1120`).
  4. `routing.ts`, `modeloDelRevisor` (`:1548-1580`): recorrer `reviewer`, `reviewer-alterno`, `agent-plan`, `agent-analysis`; saltar los roles sin modelo; comparar con `normalizarModelo` (la misma igualdad de las barreras); gana el primero que no sea productor. El resultado `ok` suma `motivoDeEleccion` (qué rol y por qué); sin ninguno válido, `ok:false` con el motivo que nombra los roles probados (C1-C4).
  5. `packages/engine/src/reviewer.ts`: `prepararRevision` (`:294-307`) y `revisorDe` (`:150`) llevan el motivo y el rol al `RevisorElegido`; el recibo lo guarda como campo opcional que un recibo viejo no tiene y se lee igual (C8).
  6. `packages/cli/src/commands.ts`, `lineasDeRevision` (`:3933`): imprimir modelo, rol y motivo cuando hubo reemplazo (C8). Documentar en la ayuda de `review-agent` que, sin `reviewer-alterno`, un proyecto todo en Sonnet sigue en NO PROCEDE.
  7. Pruebas existentes que cambian a propósito, una por una (regla «una prueba existente en rojo no se edita»; el cambio sale de este plan aprobado): (a) `tests/agente-revisor.test.ts:420`, motivo: el preset `balanced` tiene `agent-plan` en `gpt-6-sol`, ya otro modelo, y ahora es el reemplazo, así que no hay NO PROCEDE; pasa a esperar el reemplazo y mantiene el caso de NO PROCEDE con un routing donde ningún rol sirve. (b) `:443`, mismo motivo, para el mismo modelo con otro prefijo de proveedor. (c) `tests/routing.test.ts:131`, motivo: la lista exacta de `ROLES` gana `reviewer-alterno`. (d) `tests/routing.test.ts:853`, motivo: «cada perfil completo» recorre `ROLES` y el rol opcional no está en todos los perfiles; el bucle exige solo los no opcionales. Ninguna otra prueba existente se toca.
  8. Verde con `npx vitest run tests/agente-revisor.test.ts tests/routing.test.ts` y `npx tsc` (C1-C8); `valmen secrets` antes del commit.
- Impactos declarados: sincronización: ninguno, sin datos sincronizados ni clientes por actualizar. Migración: ninguna; un routing.yaml sin `reviewer-alterno` se lee igual que antes. Contenedores: ninguno, sin imagen ni publicación.
- Tamaño previsto: unas 330 líneas (90 de producción, 240 de pruebas), 8 criterios. Nota de riesgo: `claude-code-completo` ya fija `reviewer` en Opus, por lo que si el productor es Opus el alterno (Opus) tampoco sirve y sigue NO PROCEDE; es lo que exige R-RVD-002.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket; para un proyecto, quitar `reviewer-alterno` de su routing.yaml o del perfil (D-001). El recibo viejo sigue leyéndose.

### Enmienda E-001 (2026-12-15)

- Motivo: La implementación encontró 5 pruebas existentes más que describen el comportamiento que R-RVD-001 cambia a propósito; se declaran antes de tocarlas (regla de pruebas existentes en rojo)

Cinco pruebas existentes más cambian a propósito, porque describen el comportamiento que R-RVD-001 reemplaza o porque recorren todos los roles de `ROLES`. Se suman al paso 7 (C7), una por una:

1. `tests/agente-revisor.test.ts:392`. Sin rol `reviewer` y con productor Opus, R-RVD-001 elige ahora el primer rol distinto del productor (`agent-plan`). Para seguir probando «no hay revisor posible», el caso usa un routing sin ningún rol que difiera del productor, y espera el motivo nuevo.
2. `tests/agente-revisor.test.ts:491` (C10 del ticket anterior). Productor y `reviewer` en Opus: ahora procede con el reemplazo de `agent-plan`. La prueba pasa a afirmar ese reemplazo y su motivo, y se agrega el caso sin reemplazo posible, que sigue en NO PROCEDE (R-RVD-002).
3. `tests/agente-revisor.test.ts:1781` (`--producer`). Con un productor declarado igual al revisor, ahora procede con el reemplazo, sale con 0 y el recibo nombra el modelo. El código 3 queda para el caso sin reemplazo, en la misma prueba.
4. `tests/routing.test.ts:183`. El recorrido de roles de los presets excluye los roles `optional` (`reviewer-alterno`): un preset no está obligado a declararlos.
5. `tests/routing.test.ts:242`. «Los tres presets sin configurar nada» excluye los roles `optional`, igual que el punto 4.

No cambia ningún otro paso. Los criterios siguen siendo los mismos comandos (`npx vitest run tests/agente-revisor.test.ts`, `npx vitest run tests/routing.test.ts`, `npx tsc`).

## Criterios de aceptación

- [x] C1: con `reviewer` igual al productor, `modeloDelRevisor` elige `reviewer-alterno` si existe y es distinto (R-RVD-001)
      <!-- test: npx vitest run tests/agente-revisor.test.ts -->
- [x] C2: sin `reviewer-alterno` válido, elige `agent-plan` y luego `agent-analysis`, en ese orden, el primero distinto del productor
      <!-- test: npx vitest run tests/agente-revisor.test.ts -->
- [x] C3: nunca devuelve un modelo que coincida con un productor, aun con otro prefijo de proveedor (R-RVD-002)
      <!-- test: npx vitest run tests/agente-revisor.test.ts -->
- [x] C4: si ningún rol sirve, `review-agent` imprime NO PROCEDE con los roles probados y no llama a ningún modelo
      <!-- test: npx vitest run tests/agente-revisor.test.ts -->
- [x] C5: el perfil `claude-code-completo` declara `reviewer-alterno` con `claude-opus-5-5`
      <!-- test: npx vitest run tests/routing.test.ts -->
- [x] C6: un perfil que no declara `reviewer-alterno` sigue siendo completo y su routing resuelve el rol como `sin-asignar`
      <!-- test: npx vitest run tests/routing.test.ts -->
- [x] C7: `readRouting` acepta la clave `reviewer-alterno` y sigue rechazando una clave desconocida
      <!-- test: npx vitest run tests/routing.test.ts -->
- [x] C8: con reemplazo, la salida de `review-agent` y el recibo nombran el modelo, el rol y el motivo; un recibo sin ese campo se lee igual
      <!-- test: npx vitest run tests/agente-revisor.test.ts -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "La suite del sprint S1 quedó en rojo",
    "status": "closed",
    "severity": "normal",
    "actual": "La suite completa del sprint S1 falló sobre commit:581f8c9ee06651065b8d80de3714b13f95085b2f",
    "expected": "La suite completa del sprint S1 en verde",
    "evidence": [
      "EVIDENCE-001",
      "EVIDENCE-005"
    ],
    "affected_files": [],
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

- `packages/adapter/src/routing.ts`: `RoleSpec.optional`, rol opcional `reviewer-alterno`, `comprobarPerfilCompleto` no lo exige, `claude-code-completo` lo declara en `claude-opus-5-5`, y `modeloDelRevisor` recorre `reviewer`, `reviewer-alterno`, `agent-plan`, `agent-analysis` (primero distinto del productor, con `normalizarModelo`) y devuelve `rol`, `reemplazo` y `motivoDeEleccion`.
- `packages/engine/src/reviewer.ts`: `RevisorElegido` y el resultado llevan `rol` y `motivoDeEleccion` opcionales, solo con reemplazo; un recibo viejo sin ellos se lee igual.
- `packages/cli/src/commands.ts` y `main.ts`: línea `Reemplazo:` en la salida y ayuda de `review-agent`.
- Pruebas existentes cambiadas como declaran el paso 7 y la Enmienda E-001: `agente-revisor.test.ts` (los casos C4 de los dos modelos, `modeloDelRevisor`, C10, `--producer`) y `routing.test.ts` (lista de `ROLES`, perfiles completos, presets y «tres presets»). Ninguna otra.

## Pruebas

- Directorio: raíz del repositorio (el worktree). Sin requisitos de ambiente.
- `npx vitest run tests/agente-revisor.test.ts` -> 47 pruebas en verde.
- `npx vitest run tests/routing.test.ts` -> 105 pruebas en verde.
- `npx tsc` -> sin errores.
- Validaciones manuales: ninguna.

- Resultado del PO: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: agente-revisor y routing 191/191, puesta-en-marcha en verde tras el arreglo de doctor, npx tsc 0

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
    "point_id": "POINT-001"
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
    "description": "Arreglo de POINT-001 (bc608a8d, doctor ignora roles opcionales) y entrega del ticket; suite S1 repetida en verde en 179d621b",
    "reference": "worktree:sha256:11d191e86cbfbd394010b3487fcae3fbab21585de2858ebba842a5046551892b",
    "point_id": "POINT-001",
    "affected_files": [
      "packages/adapter/src/routing.ts",
      "packages/engine/src/reviewer.ts",
      "packages/cli/src/commands.ts",
      "packages/cli/src/main.ts",
      "packages/cli/src/setup.ts",
      "tests/agente-revisor.test.ts",
      "tests/routing.test.ts"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-ADAPTER-REVISOR-ALTERNO-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: corresponde_a_la_investigacion (0,79), compatibilidad_hacia_atras (0,8)
  - autorización: POLITICA-POR-DEFECTO
- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-ADAPTER-REVISOR-ALTERNO-20261215-plan-2 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: cubre_todos_los_criterios (0,85), corresponde_a_la_investigacion (0,84), compatibilidad_hacia_atras (0,64)
  - autorización: POLITICA-POR-DEFECTO

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-12-15",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-12-15",
    "technical_summary": "Rol opcional reviewer-alterno y búsqueda que nunca elige al productor; doctor ignora roles opcionales sin modelo",
    "functional_summary": "Un REVIEW ya no se queda sin revisor cuando el modelo del rol escribió el artefacto",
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
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a20c532fcef1cc4d6",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a20c532fcef1cc4d6, leído de su transcripción. claude-sonnet-5-5: entrada 48, escritura de caché 91885, lectura de caché 1549759, salida 11148. El total incluye la caché leída.",
    "input_tokens": 91933,
    "output_tokens": 11148,
    "total_tokens": 1652840,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a20c532fcef1cc4d6",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a36f84a798f899cc9",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a36f84a798f899cc9, leído de su transcripción. claude-sonnet-5-5: entrada 24, escritura de caché 58759, lectura de caché 550401, salida 5693. El total incluye la caché leída.",
    "input_tokens": 58783,
    "output_tokens": 5693,
    "total_tokens": 614877,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a36f84a798f899cc9",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a9cc50018c6c6f8ac",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a9cc50018c6c6f8ac, leído de su transcripción. claude-sonnet-5-5: entrada 76, escritura de caché 108184, lectura de caché 3210420, salida 32901. El total incluye la caché leída.",
    "input_tokens": 108260,
    "output_tokens": 32901,
    "total_tokens": 3351581,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a9cc50018c6c6f8ac",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 5 tickets (FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 ×71, FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215 ×46, FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 ×39, FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 ×35, FEATURE-ADAPTER-REVISOR-ALTERNO-20261215 ×30), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 196677134 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Revisión de pruebas en tickets y features\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949",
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
    "date": "2026-12-15",
    "at": "2026-12-16T03:52:39.193Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T03:54:46.846Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T03:56:01.714Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde sale el revisor alterno si los roles agent-plan y agent-analysis también son el modelo productor?\",\"eleccion\":\"Rol opcional reviewer-alterno en ROLES; el perfil claude-code-completo lo declara con claude-opus-5-5 (el modelo al que ya escala la cascada). Orden: reviewer, reviewer-alterno, agent-plan, agent-analysis; gana el primero distinto del productor\",\"alternativas\":[\"reviewer-alterno sin valor por defecto en ningún perfil\",\"Elegir un modelo fijo en código\"],\"criterio\":\"Sin valor por defecto, con el perfil actual (todo Sonnet) la mejora no cambiaría nada; Opus ya es el modelo de escalamiento de las compuertas, así que no agrega un proveedor ni un costo nuevo\",\"fuente\":\"packages/adapter/src/routing.ts:1548-1580; .valmen/features/mejoras-corrida-pruebas/design.md D2\",\"reversion\":\"quitar reviewer-alterno del perfil\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T03:56:43.878Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:58.819Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:4cf1aba93c1d276271f94984f9de4968a4db86938f337f17ebe31ffefa3d14bc\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-ADAPTER-REVISOR-ALTERNO-20261215-plan-1\",\"receiptStateHash\":\"sha256:df12b951ba3454e443e1d623bea587b32506a04109046f0544989ee98b6c9768\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:58.819Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:4cf1aba93c1d276271f94984f9de4968a4db86938f337f17ebe31ffefa3d14bc."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T03:57:58.819Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T03:58:21.642Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T03:59:33.628Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"La implementación encontró 5 pruebas existentes más que describen el comportamiento que R-RVD-001 cambia a propósito; se declaran antes de tocarlas (regla de pruebas existentes en rojo)\",\"fecha\":\"2026-12-15\",\"planHashAnterior\":\"sha256:4cf1aba93c1d276271f94984f9de4968a4db86938f337f17ebe31ffefa3d14bc\",\"planHash\":\"sha256:54cd0431844308c4057928bd7526773bf39e597e650ca31aa51993a261dad43d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T03:59:43.863Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:54cd0431844308c4057928bd7526773bf39e597e650ca31aa51993a261dad43d\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-ADAPTER-REVISOR-ALTERNO-20261215-plan-2\",\"receiptStateHash\":\"sha256:123a2e5fefe6028eb6b9c3378854aace6bdf582f5902171cf127297788a308b7\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T04:03:40.692Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T04:03:56.711Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":380,\"borradas\":41,\"total\":421,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/routing.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/reviewer.ts\",\"tests/agente-revisor.test.ts\",\"tests/routing.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T04:23:40.228Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T04:23:40.360Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:38.254Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:54.814Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:55.237Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:55.567Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T04:29:13.724Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:10.498Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:08.180Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"EVENT-005\",\"EVENT-010\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:21.902Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:22.038Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:22.178Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:22.300Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:10.596Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:19.954Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:20.347Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:20.466Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:20.593Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:20.717Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:20.838Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:20.956Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-12-15",
    "at": "2026-12-16T04:42:21.095Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
