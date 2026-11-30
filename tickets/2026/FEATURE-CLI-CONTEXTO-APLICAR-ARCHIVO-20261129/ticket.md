---
schema_version: 2
id: FEATURE-CLI-CONTEXTO-APLICAR-ARCHIVO-20261129
title: valmen contexto --aplicar acorta el índice y archiva memorias sin borrar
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
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-CLI-CONTEXTO-APLICAR-ARCHIVO-20261129

## Solicitud original

Parte del sprint: Lo que se apoya en el primer tramo. El perfil de subagente sin herramientas de navegador (con revisión humana aparte), valmen contexto --aplicar que archiva sin borrar, y el rol del orquestador en routing.yaml citado en el brief.
- R-KCTX-004: `valmen contexto --aplicar` DEBE acortar el índice y archivar sin borrar
Depende de: FEATURE-CLI-CONTEXTO-VISTA-PREVIA-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen contexto --aplicar` DEBE acortar el índice y archivar sin borrar
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen contexto --aplicar` hace efectiva la revisión que hoy solo muestra la vista previa (R-KCTX-003): mueve las memorias de corridas cerradas a `<memoria>/archivo/` con su ruta original anotada, quita sus entradas del índice y deja cada entrada restante en una línea corta (150 caracteres, `LINEA_CORTA_MAX`). Nunca borra un archivo. Sin `--aplicar` el comando no cambia.
- Usuario o rol afectado: la persona (PO) que mantiene la memoria de Claude Code de un proyecto, y toda sesión que carga `MEMORY.md` como contexto fijo.
- Comportamiento actual: `valmen contexto` mide y lista (largas, archivables) y termina con «Vista previa: no se cambió nada.» (`packages/cli/src/contexto.ts:75`); no hay forma de aplicar el resultado.
- Comportamiento esperado: con `--aplicar` el comando imprime primero la misma vista previa, y después escribe: (1) cada archivable se mueve a `archivo/` conservando su subruta, con una primera línea `<!-- archivado desde: <ruta original> el <fecha> -->` y el cuerpo intacto; (2) `MEMORY.md` se reescribe sin las entradas archivadas y con las largas acortadas, tras guardar su versión anterior en `archivo/MEMORY.antes-<fecha>.md`; (3) el informe dice qué se movió. Ante la duda (archivo ilegible, sin vínculo comprobable, ruta fuera de la memoria) se conserva. Repetirlo no cambia nada.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): capacidad ausente, no un defecto. `revisarIndice` ya clasifica (`packages/engine/src/contexto.ts:117-150`: `largas` por `LINEA_CORTA_MAX` en `:12` y `archivables` con el vínculo comprobable de D-001), pero ningún código escribe: el módulo declara que «la escritura de `--aplicar` llega aparte» (`packages/engine/src/contexto.ts:3-4`); la tabla no admite la bandera (`packages/cli/src/command-table.ts:230`, solo `--project`, `--memory-dir`, `--json`) y el CLI solo formatea (`packages/cli/src/contexto.ts:25-81`). Búsqueda en memoria (`valmen memory search`): sin antecedentes del tema; solo AP-001 (criterio compuesto bloquea el plan) aplica al armar criterios.
- Hipótesis pendientes: (H1) renombrar a `archivo/` dentro de la misma carpeta de memoria es atómico en el mismo volumen; si `archivo/` fuera otro punto de montaje (no en la ruta derivada) `rename` fallaría y se debe copiar y verificar antes de quitar el original, lo cual sería un borrado: se decide que ante ese error se conserva el original y se reporta (D-001 de este ticket). (H2) Claude Code podría volver a leer `MEMORY.md` mientras se reescribe: se escribe a un temporal en la misma carpeta y se renombra. (H3) Si una entrada apunta a una subcarpeta (una subcarpeta dentro de la memoria), se conserva la subruta bajo `archivo/`; no hay índices así en SaiOpenCloud conocidos, queda cubierto por una prueba.
- Consumidores afectados: solo `contextoCommand` (`packages/cli/src/contexto.ts`), el despacho (`packages/cli/src/main.ts:1668`, que no cambia: pasa `options.flags`), la tabla (`packages/cli/src/command-table.ts:230`, se agrega `--aplicar` a `booleanas`) y su línea en `USAGE` (`packages/cli/src/main.ts:261-263`). Las pruebas que cruzan tabla, `USAGE` y despacho (`tests/cli-tabla-comandos.test.ts`, `tests/cli-mensajes-coherencia.test.ts`) y `tests/contexto-vista-previa.test.ts` (10 casos) deben seguir en verde: son la regresión del comportamiento sin `--aplicar`.
- Archivos y flujo investigados: `packages/engine/src/contexto.ts` (clasificación pura sobre `memoryDir`, lee el cuerpo de cada memoria), `packages/cli/src/contexto.ts` (resuelve proyecto, memoria, arma el informe), `packages/cli/src/limpieza.ts:50-92` (patrón de vista previa y confirmación; `--confirm` se niega en sesión de agente), `tests/contexto-vista-previa.test.ts:1-100` (fixture de 100 entradas con 30 archivables, `home` temporal, `fotoDelArbol`), `.valmen/features/orquestacion-costos/spec/k1-contexto/spec.md` (R-KCTX-004). Flujo propuesto: medir y revisar como hoy → imprimir la vista previa → `aplicarRevision` en el motor (mueve, anota, reescribe el índice) → imprimir el resultado.
- Riesgos y compatibilidad: (1) PRIVACIDAD Y DATOS DE LA PERSONA: escribe en `~/.claude/projects/<proyecto>/memory` solo al correr el comando real y con `--aplicar` explícito; las pruebas usan un `home` temporal y jamás tocan `~/.claude` ni SaiOpenCloud (el worktree no corre el comando real). (2) Falso positivo de «cerrada» archivaría una memoria viva: lo cubre D-001 de la vista previa (vínculo comprobable) y el archivo queda recuperable, con su ruta original anotada. (3) Colisión de nombre en `archivo/`: se sufija `-2`, `-3`… en vez de sobrescribir. (4) Ruta de una entrada con `..` o absoluta: se ignora y se conserva (no se mueve nada fuera de la memoria). (5) Fallo a mitad: se mueven los archivos primero y el índice se reescribe al final de forma atómica; un fallo antes del índice deja el índice intacto, y como cada memoria movida ya no existe en su ruta, repetir `--aplicar` retoma sin pérdida (la entrada huérfana se conserva por «archivo ilegible»; se acepta). (6) Entradas largas: el corte conserva `- [título](archivo)` completo y recorta el gancho con «…»; si el prefijo solo ya pasa de 150 se deja tal cual (no se rompe un enlace). (7) Sesión de agente: no se agrega confirmación aparte porque la operación es reversible (nada se borra, el índice previo se guarda); queda como D-002 de este ticket.
- Impactos de sync, migración, Docker o despliegue: ninguno (modifica un comando del CLI y el módulo de contexto del motor; sin cambio de esquema del registro, sin tocar `valmen sync` ni proyecciones, sin contenedores ni despliegue).

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan). La compuerta `plan` (cascade) quedó en REVIEW con un criterio distinto en banda en cada corrida (último criterio_19=0.72, nada bajo 0,5); el PO aprobó el 2026-11-30 con AskUserQuestion: «Apruebo el plan (Recomendado)».
- Pasos ordenados:
  1. Pruebas primero: crear `tests/contexto-aplicar.test.ts` con la fixture de `tests/contexto-vista-previa.test.ts` (100 entradas, 30 archivables, `home` temporal de `tests/helpers/ola.ts`) y un caso en rojo por criterio C1–C15; observarlas fallar (la bandera aún no existe). (C1–C15)
  2. Motor, `packages/engine/src/contexto.ts`: agregar `aplicarRevision({ memoryDir, indice, revision, fecha })` que (a) mueve cada archivable con `renameSync` a `archivo/<subruta>`, sufijando `-2`, `-3` si el destino existe y anteponiendo la línea `<!-- archivado desde: <ruta> el <fecha> -->` mediante escritura del destino y retiro del original solo tras verificar el destino; (b) ignora y conserva toda ruta con `..` o absoluta; (c) ante cualquier error de un archivo lo deja en `noArchivadas` con su motivo y sigue; (d) guarda el índice previo en `archivo/MEMORY.antes-<fecha>.md`, y escribe el índice nuevo a un temporal y lo renombra, quitando las entradas archivadas y acortando con `acortarEntrada` (recorta el gancho con «…» a 150; deja tal cual si solo el prefijo ya pasa); (e) si no hay nada que archivar ni que acortar, no escribe ningún archivo —tampoco el índice previo de (d)— y la salida dice «nada que aplicar»; (f) devuelve `{ archivadas, noArchivadas, acortadas }`. Reutiliza `LINEA_CORTA_MAX` y `ENTRADA`. (C1–C7, C9–C14, C19)
  3. CLI, `packages/cli/src/contexto.ts`: leer `flags["aplicar"] === true`; tras imprimir la vista previa (hoy `:55-74`) cambiar la última línea a «Aplicado: …» y llamar a `aplicarRevision`; sin la bandera mantener «Vista previa: no se cambió nada.»; con `--json` agregar `aplicado` al informe. Sin `--aplicar` el flujo no cambia. (C8, C15, C16)
  4. Tabla y ayuda: `packages/cli/src/command-table.ts:230` agrega `--aplicar` a `booleanas`; `packages/cli/src/main.ts:261-263` actualiza la línea de `USAGE` con `[--aplicar]` y dice que archiva sin borrar. (C17, C18)
  5. Correr, en este orden y sin repetir sin editar: `npx vitest run tests/contexto-aplicar.test.ts`, `npx vitest run tests/contexto-vista-previa.test.ts`, `npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts`, `npx tsc --build tsconfig.build.json`, `valmen secrets`. No se corre la suite completa (es del sprint). (C1–C18)
  6. Entrega: completar `## Pruebas` con comandos, directorio (raíz del worktree), resultado esperado y la validación manual de la persona, que corre `valmen contexto --project <id>` real y después `--aplicar` sobre su memoria (el ticket no lo hace); marcar los criterios con `- [x]` y pasar a `awaiting_user_tests`.
- Impactos declarados: ninguno de sincronización, migración ni contenedores: no cambia el esquema del registro ni `valmen sync`; sí escribe en la memoria de la persona (`~/.claude/projects/<proyecto>/memory`) solo con `--aplicar` explícito, y es reversible porque nada se borra: cada memoria queda en `archivo/` con su ruta original y el índice previo se guarda.
- Tamaño previsto: unas 330 líneas (90 de producción, 240 de pruebas), 19 criterios; contra `delivery-budget` 900.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit (`git revert`) quita la bandera. Los datos aplicados se deshacen sin código: mover de vuelta cada archivo de `archivo/` a la carpeta de memoria (la primera línea anotada dice su ruta) y restaurar `archivo/MEMORY.antes-<fecha>.md` como `MEMORY.md`.

## Criterios de aceptación

- [x] C1. Con `--aplicar`, cada memoria archivable de la fixture queda en `archivo/`
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C2. Con `--aplicar`, la memoria archivada empieza con `<!-- archivado desde: <ruta> el <fecha> -->` seguida de su cuerpo intacto
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C3. Con `--aplicar`, el índice reescrito omite las entradas archivadas
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C4. Con `--aplicar`, ninguna entrada del índice pasa de 150 caracteres
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C5. Con `--aplicar`, una entrada acortada conserva su enlace `(archivo.md)`
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C6. Con `--aplicar`, ningún archivo de la memoria desaparece del árbol
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C7. Con `--aplicar`, el índice previo queda guardado en `archivo/MEMORY.antes-<fecha>.md`
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C8. Con `--aplicar`, la salida muestra la vista previa antes de lo aplicado
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C9. Un segundo `--aplicar` sobre la memoria ya aplicada no escribe ningún archivo
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C10. Con `--aplicar`, una memoria sin vínculo comprobable se conserva en su lugar
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C11. Con `--aplicar`, si `archivo/<nombre>` existe, la memoria nueva se guarda con sufijo `-2`
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C12. Con `--aplicar`, una entrada con ruta fuera de la memoria no se mueve
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C13. Con `--aplicar`, si mover una memoria falla, su original sigue en su lugar
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C14. Con `--aplicar`, una memoria cuyo traslado falla sale en `noArchivadas`
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C15. Con `--aplicar --json`, el informe trae `aplicado` con lo archivado
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->
- [x] C16. Sin `--aplicar`, el comando no escribe nada
      <!-- test: npx vitest run tests/contexto-vista-previa.test.ts -->
- [x] C17. La tabla de comandos, el `USAGE` y el despacho siguen coherentes con `--aplicar` declarada
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts -->
- [x] C18. Los tipos del motor compilan sin errores
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C19. Con `--aplicar`, un traslado fallido no cambia el código de salida 0 del comando
      <!-- test: npx vitest run tests/contexto-aplicar.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, con prueba primero (12 de 16 casos en rojo antes de implementar):
- `packages/engine/src/contexto.ts`: `aplicarRevision` (archiva a `archivo/<subruta>` con cabecera de origen, sufijo `-2`, `-3`; ignora rutas con `..` o absolutas; un fallo deja el original y sale en `noArchivadas`; guarda `archivo/MEMORY.antes-<fecha>.md`; reescribe el índice por temporal + rename; sin cambios no escribe nada) y `acortarEntrada`. El retiro del original ocurre solo tras releer y comparar el destino.
- `packages/cli/src/contexto.ts`: `--aplicar` tras la vista previa («Aplicado: …» o «nada que aplicar»), `aplicado` en `--json`, salida 0 aun con traslados fallidos.
- `packages/cli/src/command-table.ts` y `main.ts`: `--aplicar` en la tabla y en `USAGE`.
- `tests/contexto-aplicar.test.ts`: 16 casos (C1–C15 y C19) sobre `home` temporal.
- Verificado con `npm run build` y el dist del worktree; no se corrió sobre `~/.claude` ni SaiOpenCloud.

## Pruebas

Directorio: raíz del worktree/repositorio. Requisitos: Node 24, dependencias instaladas.
- `npx vitest run tests/contexto-aplicar.test.ts` → 16 pasan (C1–C15, C19).
- `npx vitest run tests/contexto-vista-previa.test.ts` → 10 pasan (C16).
- `npx vitest run tests/cli-tabla-comandos.test.ts tests/cli-mensajes-coherencia.test.ts` → 45 pasan (C17).
- `npx tsc --build tsconfig.build.json` → sin errores (C18).
- `valmen secrets` → sin hallazgos.

Validación manual de la persona (el ticket no la hace): con el dist ya integrado, `valmen contexto --project <id>` y revisar la vista previa; luego `valmen contexto --project <id> --aplicar` sobre su memoria real. Esperado: las memorias archivables quedan en `<memoria>/archivo/` con su primera línea `<!-- archivado desde: … -->`, el índice previo en `archivo/MEMORY.antes-<fecha>.md`, ninguna entrada del índice pasa de 150 caracteres, y un segundo `--aplicar` dice «nada que aplicar». Deshacer: mover de vuelta cada archivo de `archivo/` y restaurar `MEMORY.antes-<fecha>.md` como `MEMORY.md`.

- Resultado del PO: Ratifico todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "commit:b1401b8ab71cb679db010223961eae3d86e3b53a",
    "environment": "checkout principal, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratifico todo (Recomendado)"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de orquestacion-costos en rojo: `npx vitest run` — Rojos de S2: mcp-server, next-step (x2), vista-modelos-ajustes por ROUTING; adapters y config-view también por SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129 (archivo .claude/agents/valmen-subagente.md)",
    "reference": "commit:e39a031de1cda4fbeadddfa81da5aa80f0d466e7",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-30",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de orquestacion-costos en verde: `npx vitest run` — Tras las correcciones 5452e833, 7a28e2cf y 8362149c: 395 archivos, 6718 pruebas en verde, 49 omitidas (mismo árbol de código que la corrida verde)",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-30",
    "kind": "x-e2e",
    "description": "E2E de la feature en el checkout principal, CLI sin pantalla (docs/evidencia/e2e-orquestacion-costos-20261130.txt): sync --check en 0 con AGENTS.subagente.md de 5892 B y .claude/agents/valmen-subagente.md; contexto en vista previa sobre memoria de prueba temporal; --aplicar archivó 1 memoria en archivo/ sin borrar y guardó el índice previo; repetirlo no aplicó nada; dos briefs comparten 2807 caracteres de prefijo; la ola corre sin reservas muertas. El relevo del tramo no se pudo leer en el E2E (sin tramo escrito): lo cubren tests/tramo-dependencia-integrada.test.ts y tests/routing-rol-orquestador.test.ts.",
    "reference": "commit:4263baf272dadd6ee2f22b75be1f75b13994ac9b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-30",
    "kind": "automated-test",
    "description": "npx vitest run: 395 archivos, 6718 pruebas en verde; criterios por comando en qa-mechanical; E2E en docs/evidencia/e2e-orquestacion-costos-20261130.txt",
    "reference": "worktree:sha256:3d034bc59fb379160e6bdf28b9bd678821a508a7a3f487c3849f8302646fa9ea",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/contexto.ts",
      "packages/cli/src/contexto.ts",
      "tests/contexto-aplicar.test.ts"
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
    "date": "2026-11-30",
    "technical_summary": "valmen contexto --aplicar archiva en archivo/ con la ruta original anotada, guarda el índice previo y acorta entradas; nunca borra y repetirlo no escribe.",
    "functional_summary": "La persona acorta su índice de memoria y archiva lo cerrado sin perder nada.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno; aplicarlo sobre la memoria real o SaiOpenCloud lo decide el PO."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-acf94d636d67e8b16",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-acf94d636d67e8b16, leído de su transcripción. claude-sonnet-5-5: entrada 54, escritura de caché 83771, lectura de caché 2670957, salida 17019. El total incluye la caché leída.",
    "input_tokens": 83825,
    "output_tokens": 17019,
    "total_tokens": 2771801,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-acf94d636d67e8b16",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-aaafa36a14971ec15",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-aaafa36a14971ec15, leído de su transcripción. claude-sonnet-5-5: entrada 26, escritura de caché 111118, lectura de caché 1181930, salida 16098. El total incluye la caché leída.",
    "input_tokens": 111144,
    "output_tokens": 16098,
    "total_tokens": 1309172,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-aaafa36a14971ec15",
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
    "at": "2026-11-29T15:54:10.513Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T13:02:47.289Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué hace --aplicar si mover a archivo/ falla (otro volumen, permisos)?\",\"eleccion\":\"Conserva el original, no borra y reporta la memoria como no archivada\",\"alternativas\":[\"Copiar y borrar el original\"],\"criterio\":\"Nada se borra: opción conservadora y reversible\",\"fuente\":\".valmen/features/orquestacion-costos/spec/k1-contexto/spec.md:R-KCTX-004\",\"reversion\":\"Reintentar --aplicar; no hay nada que deshacer\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T13:02:47.831Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿--aplicar exige confirmación aparte o se niega en sesión de agente, como cleanup --confirm?\",\"eleccion\":\"No: la vista previa va antes en la misma salida y la operación es reversible (se mueve, no se borra; el índice previo se guarda)\",\"alternativas\":[\"Negarse en sesión de agente como cleanup --confirm\"],\"criterio\":\"Reversible; el pedido manda mostrar la vista previa antes, no confirmar\",\"fuente\":\"packages/cli/src/limpieza.ts:56-66\",\"reversion\":\"Agregar la negativa por variableDeSesionDeAgente en packages/cli/src/contexto.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T13:02:52.382Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T13:16:23.348Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Juan David Andrade (recibo GR-20261130-FEATURE-CLI-CONTEXTO-APLICAR-ARCHIVO-20261129-analysis-1, canal cli, decidida 2026-11-30T13:16:23.344Z): PO por AskUserQuestion el 2026-11-30: «Apruebo el análisis (Recomendado)». La pregunta le mostró causa_especifica=0.895 (única en banda): es un requisito nuevo sin defecto, así que la causa es la ausencia de --aplicar en valmen contexto."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-30",
    "at": "2026-11-30T13:16:26.926Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-30",
    "at": "2026-11-30T15:38:27.890Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261130-FEATURE-CLI-CONTEXTO-APLICAR-ARCHIVO-20261129-plan-4, canal cli, decidida 2026-11-30T15:38:27.882Z): PO por AskUserQuestion el 2026-11-30: «Apruebo el plan (Recomendado)». La pregunta le mostró criterio_19=0.72 (un traslado fallido no cambia el código de salida 0), única en banda, cubierta por el paso 2 (c) y su prueba con fixtures."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-30",
    "at": "2026-11-30T15:38:28.505Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:9839fdcf763c047769b25bec179c2bc34fbe238bae73dce138495a7fc5627ab9\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-30",
    "at": "2026-11-30T15:38:29.058Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:9839fdcf763c047769b25bec179c2bc34fbe238bae73dce138495a7fc5627ab9."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-30",
    "at": "2026-11-30T15:38:29.058Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-30",
    "at": "2026-11-30T15:39:10.702Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-30",
    "at": "2026-11-30T15:40:45.541Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-30",
    "at": "2026-11-30T15:42:06.794Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":431,\"borradas\":26,\"total\":457,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/contexto.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/contexto.ts\",\"tests/contexto-aplicar.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T15:52:43.520Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T16:07:52.296Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T16:08:33.061Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T16:10:39.686Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:35.734Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:36.070Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:36.337Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:36.642Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:37.060Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:37.367Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:37.666Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:37.937Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-30",
    "at": "2026-11-30T16:11:38.205Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
