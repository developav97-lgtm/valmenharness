---
schema_version: 2
id: SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129
title: Perfil de subagente sin navegador, computer-use ni herramientas ccd
type: SECURITY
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
updated: 2026-11-30
related_ticket: null
target_release: null
released_in: null
---

# SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129

## Solicitud original

Parte del sprint: Lo que se apoya en el primer tramo. El perfil de subagente sin herramientas de navegador (con revisión humana aparte), valmen contexto --aplicar que archiva sin borrar, y el rol del orquestador en routing.yaml citado en el brief.
- R-KCTX-002: El harness DEBE ofrecer un perfil de subagente sin herramientas de navegador, computer-use ni `ccd_*`
Depende de: FEATURE-ADAPTER-AGENTS-CORTO-SUBAGENTE-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE ofrecer un perfil de subagente sin herramientas de navegador, computer-use ni `ccd_*`
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen sync` proyecta, para el runtime `claude`, una definición de agente el archivo nuevo valmen-subagente.md de .claude/agents con una lista de herramientas **permitidas** (allowlist) que deja fuera el navegador, computer-use, las herramientas `ccd_*` y el resto de conectores; `valmen journey brief` nombra ese tipo para las fases de análisis, plan e implementación; una clave de `.valmen/config.yaml` lo desactiva. La verificación en el navegador (E2E y `agent-verification`) queda fuera del perfil: necesita el navegador.
- Usuario o rol afectado: el orquestador de la corrida (lanza el subagente) y cada subagente de ticket; la persona que mantiene `config.yaml` de un proyecto adoptado (SaiOpenCloud y la plantilla).
- Comportamiento actual: el brief solo da el alias de modelo (`Alias de subagente: opus`) y no un tipo; el orquestador lanza un subagente de tipo genérico (`general-purpose`, herramientas `*`) que hereda todas las herramientas de la sesión: navegador, control del escritorio, gestión de sesiones `ccd_*` (incluido cambiar el modo de permisos o borrar sesiones), correo y tareas programadas. Además, sus definiciones entran en el contexto fijo de cada subagente.
- Comportamiento esperado: con el perfil activo, el brief nombra el tipo `valmen-subagente` y su definición en `.claude/agents/` solo permite las herramientas de archivo, shell, skills, búsqueda de herramientas diferidas y un subconjunto del MCP `valmen`; con el perfil desactivado, `sync` no lo proyecta y el brief no nombra tipo (vuelve el comportamiento actual).

## Diagnóstico

- Memoria consultada (`buscar_memoria` «perfil de subagente herramientas permitidas .claude/agents navegador computer-use ccd»): sin causa raíz previa; salen AP-005 (requisito nuevo sin síntoma: el gate de análisis no aplica igual) y FEATURE-ENGINE-ORQUESTACION-INTERACTIVA-20261007 (delegar cada fase con el modelo del perfil), que fija el alias por fase pero no el tipo de agente.
- Causa comprobada (con `ruta:línea`): es un requisito nuevo (R-KCTX-002, `.valmen/features/orquestacion-costos/spec/k1-contexto/spec.md:17`), no un defecto. Lo comprobado en el código:
  - El brief solo declara el modelo y el alias de la fase (`packages/engine/src/journey-brief.ts:246-253`, `Alias de subagente:` en `:251`) y el contexto base (`:178-182`, `:294-297`); ningún campo de `BriefDeSubagente` (`:75-112`) nombra un tipo de subagente.
  - `sync` ya proyecta agentes a `.claude/agents/<id>.md` con `tools:` (`packages/adapter/src/agents.ts:242-259`), pero solo desde `.valmen/agents/<id>.md` (`agents.ts:134-150`), carpeta que este repositorio no tiene; la lista de archivos de la proyección (`packages/adapter/src/projection.ts:274-282`) no lleva ningún perfil del harness.
  - `.claude/settings.json` solo declara `permissions.deny` de lectura de secretos y git destructivo; no limita herramientas MCP ni del cliente.
  - La skill manda lanzar con el brief y su alias (`.valmen/skills/corrida-orquestada/SKILL.md:20-28`) sin tipo, así que el subagente es genérico y hereda todo.
  - La verificación en el navegador la hace un subagente aparte con brief propio (`.valmen/skills/corrida-orquestada/referencias/subagentes-por-fase.md:20-34`): el perfil no puede aplicarse a esa fase ni al rol `agent-verification`.
- Hipótesis pendientes:
  - H1: en Claude Code, `tools:` de un agente es una allowlist y su ausencia hereda todo; los nombres MCP se escriben `mcp__<servidor>__<herramienta>` (servidor `valmen`, `packages/adapter/src/mcp.ts:56`). Se confirma en la implementación lanzando un subagente del tipo y pidiéndole que liste sus herramientas (criterio manual).
  - H2: con la allowlist, `ToolSearch` solo carga herramientas diferidas permitidas, y hace falta en la lista para que el subagente cargue las del MCP `valmen`. Se confirma en la misma prueba manual.
  - H3: el parámetro `model` del lanzamiento gana sobre la definición, así que un solo perfil sirve para las tres fases con su alias; por eso la definición no declara `model`. Se confirma en la misma prueba.
  - H4 (fuera de alcance, para un ticket aparte si se confirma): `renderClaudeAgent` escribe `tools:` vacío cuando un agente de `.valmen/agents/` no declara herramientas (`agents.ts:251`); si el cliente lo lee como «sin lista», ese agente heredaría todas las herramientas.
- Consumidores afectados:
  - `projectFiles` (`projection.ts:164-317`) y con él `valmen sync`, `sync --check` (`packages/cli/src/commands.ts:1085-1108`) y la regeneración desde Mission Control: un archivo generado más.
  - `armarBriefDeSubagente` y `renderBrief` (`journey-brief.ts:121-194`, `:200-332`): una línea nueva en la parte propia del ticket; la parte común (prefijo estable de caché) no cambia.
  - La skill `corrida-orquestada` (fuente en `.valmen/skills/`), que dirá lanzar con el tipo del brief.
  - El catálogo de agentes de la vista de corrida (`packages/server/src/resumen-corrida.ts:357-366`) lee `.claude/agents/`: el perfil aparecerá allí con sus invocaciones, sin cambiar código.
  - Proyectos adoptados (SaiOpenCloud): al correr `valmen sync` reciben el archivo; sin la clave, el perfil queda activo (`.valmen/features/orquestacion-costos/feature.md:69-70`).
- Archivos y flujo investigados: `packages/adapter/src/agents.ts`, `projection.ts`, `subagent-agents.ts` (dependencia integrada, patrón de archivo proyectado puro), `verbosity.ts:22-36` y `config.ts:1391-1393` (patrón de clave de config con valor validado), `mcp.ts:56`, `packages/mcp/src/tools.ts` (catálogo de 58 herramientas MCP), `packages/engine/src/journey-brief.ts`, `.claude/settings.json`, `.valmen/config.yaml`, la skill `corrida-orquestada` y sus referencias. Flujo: `valmen sync` → `projectFiles` → escribe el archivo nuevo valmen-subagente.md de .claude/agents; `valmen journey brief --id` → `armarBriefDeSubagente` → `renderBrief` → «Tipo de subagente» → el orquestador lanza el Agent con ese tipo y el alias.
- Riesgos y compatibilidad:
  - Cubre: un subagente que lee contenido no confiable (texto de tickets, archivos del repositorio, salidas de comandos) ya no tiene a mano el control del navegador ni del escritorio, la gestión de sesiones `ccd_*` (cambiar modo de permisos, borrar o lanzar sesiones), el correo ni las tareas programadas, ni puede delegar en otro agente: baja la superficie de una inyección de instrucciones y el contexto fijo.
  - No cubre (se dice en el plan): no es un sandbox. `Bash` sigue con red y disco bajo el modo de permisos que herede la sesión (la jornada autónoma usa `bypassPermissions`, `.valmen/config.yaml` bloque `execution`); `Write`/`Edit` no quedan acotados al worktree.
  - Abre: el archivo vive en el repositorio y una persona o un agente podría ampliarlo; `sync --check` lo marca como editado a mano porque es generado. Con la clave en `off`, `sync` deja de escribirlo pero no borra uno ya proyectado (sync no borra archivos); el brief deja de nombrar el tipo, así que no se usa.
  - Compatibilidad: si falta una herramienta necesaria en la allowlist, el subagente falla de forma visible (no silenciosa); el orquestador puede lanzar sin tipo. Un proyecto con `runtimes` sin `claude` no recibe el archivo ni la línea del brief.
- Impactos de sync, migración, Docker o despliegue: ninguno. «sync» aquí es `valmen sync` (proyección de archivos), no sincronización de datos; sin migraciones, contenedores ni despliegue.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan). SECURITY: la política no lo aprueba; la compuerta `plan` (cascade) dio REVIEW por criterio_10=0.87 y el PO aprobó el 2026-11-30 con AskUserQuestion: «Apruebo el plan (Recomendado)».
- Qué quita el perfil (todo lo que no está en la allowlist, D-001): `mcp__Claude_Browser__*`, `mcp__Control_Chrome__*`, `mcp__claude-in-chrome__*` y `mcp__computer-use__*` (navegador y escritorio); todo `mcp__ccd_*` (sesiones, permisos, ventanas, host, PR, ajustes); los conectores (correo, calendario, Figma, tareas programadas y cualquier MCP que no sea `valmen`); `Agent`, `SendMessage`, `WebFetch`, `WebSearch`, `NotebookEdit` y `mcp__terminal__*`; y del MCP `valmen` las de aprobar, cerrar, delegar y decidir (`avanzar_ticket_delegado`, `cerrar_qa`, `delegar_corrida`, `decidir_estandar`, etc.).
- Qué conserva (D-002): `Read`, `Write`, `Edit`, `Bash`, `Grep`, `Glob`, `Skill`, `ToolSearch` y `mcp__valmen__reanudar_ticket`, `ver_ticket`, `validar_ticket`, `mover_ticket`, `buscar_memoria`, `guardar_aprendizaje`, `revisar_secretos`, `revisar_presentacion`, `ver_estandares`.
- Cómo se desactiva (D-003): `subagent-profile: off` en `.valmen/config.yaml`; sin la clave vale `on`; otro valor falla con el mensaje de los admitidos. Con `off`, `sync` no proyecta el archivo y el brief no nombra tipo; un archivo ya proyectado no se borra (sync no borra) y queda sin uso: se quita a mano.
- Riesgo que cubre: un subagente expuesto a una inyección de instrucciones (texto de tickets, archivos, salidas) no tiene a mano el navegador, el control del escritorio, la gestión de sesiones y permisos `ccd_*`, el correo ni la delegación en otro agente.
- Riesgo que no cubre o abre: no es un sandbox; `Bash` conserva red y disco bajo el modo de permisos heredado (`bypassPermissions` en la jornada autónoma) y `Write`/`Edit` no quedan acotados al worktree. El archivo vive en el repositorio: ampliarlo a mano lo marca `sync --check` como editado. Una herramienta necesaria que falte hace fallar al subagente de forma visible.
- Pasos ordenados:
  1. Pruebas primero, en rojo: `tests/perfil-subagente.test.ts` con `projectFiles` sobre un proyecto temporal (C1, C2, C3, C4, C5, C6, C7) y `armarBriefDeSubagente`/`renderBrief` (C8, C9, C10); regresión de `tests/agents-subagente.test.ts` y `tests/journey-brief-comandos.test.ts` sin editarlas (C11).
  2. `packages/adapter/src/subagent-profile.ts` (nuevo): `SUBAGENT_PROFILE_ID = "valmen-subagente"`, `SUBAGENT_PROFILE_TOOLS` (la allowlist), `readSubagentProfile(config)` con el patrón de `readCodexVerbosity` (`verbosity.ts:27`) y `renderSubagentProfile(sources)` con cabecera generada, `name`, `description`, `tools:` y un cuerpo corto que remite al brief y a `AGENTS.subagente.md`, sin `model` (H3). Exportarlo en `packages/adapter/src/index.ts` (C1, C2, C3, C4, C5).
  3. `packages/adapter/src/projection.ts:274-282`: añadir el archivo a `files` solo si `runtimes` incluye `claude` y la clave vale `on` (C1, C6, C7).
  4. `packages/engine/src/journey-brief.ts`: campo `tipoDeSubagente: string | null` en `BriefDeSubagente` (`:75-112`), que vale el id cuando el cliente es `claude`, la fase es análisis, plan o implementación y el archivo existe en el worktree o la raíz (mismo criterio que `contextoBase`, `:178-182`); `renderBrief` añade `Tipo de subagente: valmen-subagente (lánzalo con ese subagent_type y el alias de la fase).` tras el alias (`:250-251`) (C8, C9, C10).
  5. `.valmen/skills/corrida-orquestada/SKILL.md` §Lanzar y `referencias/subagentes-por-fase.md`: lanzar con el tipo que nombra el brief; la verificación en el navegador sin tipo. `valmen sync` y `valmen sync --check` (C12).
  6. Prueba manual en Claude Code (H1, H2, H3): lanzar un subagente `valmen-subagente` con `model: haiku` y pedirle que liste sus herramientas y cargue `mcp__valmen__buscar_memoria` con `ToolSearch`; anotar el resultado en `## Pruebas` (C13, C14).
- Impactos declarados: ninguno de sincronización de datos, migración ni contenedores; `valmen sync` proyecta un archivo nuevo en los proyectos que lo corran.
- Tamaño previsto: unas 330 líneas (110 de producción, 40 de skill, 180 de pruebas), 14 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): `subagent-profile: off` en el proyecto afectado (inmediato, sin código) y quitar el archivo proyectado; en el harness, revertir el commit del ticket y correr `valmen sync`. No hay datos que restaurar.

### Enmienda E-001 (2026-11-30)

- Motivo: Suite completa en rojo por pruebas existentes que el pedido cambia a propósito; el PO lo decidió por AskUserQuestion: «Devolver y corregir (Recomendado)»

Se cambian a propósito `tests/adapters.test.ts` («proyecta a los tres runtimes…»: .claude/ pasa de 4 a 5 archivos) y `tests/config-view.test.ts` (lista y conteo de generados): incluyen `.claude/agents/valmen-subagente.md`, que `valmen sync` proyecta por R-KCTX-002.

### Enmienda E-002 (2026-11-30)

- Motivo: C13 y C14 fallaron en la prueba del PO; el PO: «Devolver y corregir (Recomendado)»

`renderSubagentProfile` (`packages/adapter/src/subagent-profile.ts`) pone el frontmatter en la línea 1 y la marca de generado al final, como `renderSkill` (`packages/adapter/src/skills.ts:300`): Claude Code no carga un agente con un comentario delante. Prueba nueva C15 en `tests/perfil-subagente.test.ts`.

## Criterios de aceptación

- [x] C1 — R-KCTX-002: con el perfil activo y el runtime `claude`, `valmen sync` proyecta `.claude/agents/valmen-subagente.md`.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C2 — La definición proyectada no incluye ninguna herramienta `mcp__Claude_Browser__`, `mcp__Control_Chrome__` ni `mcp__claude-in-chrome__`.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C3 — La definición proyectada no incluye ninguna herramienta `mcp__computer-use__`.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C4 — La definición proyectada no incluye ninguna herramienta `mcp__ccd_`.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C5 — La línea `tools:` de la definición es exactamente la allowlist declarada, sin comodines ni línea vacía.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C6 — Con `subagent-profile: off`, `valmen sync` no proyecta el archivo del perfil.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C7 — Un valor de `subagent-profile` distinto de `on` u `off` hace fallar la proyección con un mensaje que nombra los admitidos.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C8 — Con el perfil proyectado, el brief de análisis, plan e implementación para el cliente `claude` nombra el tipo `valmen-subagente`.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C9 — Con `subagent-profile: off`, el brief no nombra tipo de subagente.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C10 — La parte común del brief (hasta el separador) es la misma con el perfil activo y desactivado.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->
- [x] C11 — Las pruebas existentes de `AGENTS.subagente.md` y de los comandos del brief siguen en verde sin editarse.
      <!-- test: npx vitest run tests/agents-subagente.test.ts tests/journey-brief-comandos.test.ts -->
- [x] C12 — `valmen sync --check` queda limpio tras proyectar el perfil en este repositorio.
      <!-- test: node packages/cli/dist/main.js sync --check -->
- [x] C13 — En Claude Code, un subagente lanzado con el tipo `valmen-subagente` no ve herramientas de navegador, computer-use ni `ccd_*`.
      <!-- verify: manual -->
- [x] C14 — En Claude Code, un subagente lanzado con el tipo `valmen-subagente` carga `mcp__valmen__buscar_memoria` con `ToolSearch`.
      <!-- verify: manual -->
- [x] C15 — El archivo proyectado del perfil empieza por su frontmatter, con la marca de generado después.
      <!-- test: npx vitest run tests/perfil-subagente.test.ts -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "Falló una prueba del PO",
    "status": "closed",
    "severity": "normal",
    "actual": "Devolver y corregir (Recomendado)",
    "expected": "La prueba del guion pasa.",
    "evidence": [],
    "affected_files": [],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-009"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
    "title": "adapters y config-view no cuentan .claude/agents/valmen-subagente.md",
    "status": "closed",
    "severity": "normal",
    "actual": "8 pruebas existentes en rojo en la suite completa",
    "expected": "Las pruebas existentes que describen el comportamiento que cambia a propósito quedan declaradas en el plan y en verde",
    "evidence": [],
    "affected_files": [
      "packages/adapter/src/subagent-profile.ts",
      "packages/adapter/src/projection.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-009"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-003",
    "title": "Falló una prueba del PO",
    "status": "closed",
    "severity": "normal",
    "actual": "Devolver y corregir (Recomendado)",
    "expected": "La prueba del guion pasa.",
    "evidence": [],
    "affected_files": [],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-009"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-004",
    "title": "Claude Code no reconoce valmen-subagente porque la cabecera va antes del frontmatter",
    "status": "closed",
    "severity": "high",
    "actual": "Una sesión nueva dice que valmen-subagente no existe; el frontmatter empieza en la línea 35",
    "expected": "El frontmatter en la línea 1 y el agente disponible como subagent_type",
    "evidence": [],
    "affected_files": [
      "packages/adapter/src/subagent-profile.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-009"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Hecho según el plan aprobado (D-001 a D-004), pruebas primero en rojo y luego en verde:

- `packages/adapter/src/subagent-profile.ts` (nuevo): `SUBAGENT_PROFILE_ID`, `SUBAGENT_PROFILE_PATH`, `SUBAGENT_PROFILE_TOOLS` (la allowlist), `readSubagentProfile` (patrón de `readCodexVerbosity`) y `renderSubagentProfile` (cabecera generada, `name`, `description`, `tools:`, sin `model`). Exportado en `packages/adapter/src/index.ts`.
- `packages/adapter/src/projection.ts`: el archivo entra a `files` solo con el runtime `claude` y `subagent-profile` en `on`.
- `packages/engine/src/journey-brief.ts`: campo `tipoDeSubagente` en `BriefDeSubagente` y la línea «Tipo de subagente: valmen-subagente (…)» tras el alias. Vale solo con cliente `claude`, fase análisis/plan/implementación, archivo proyectado en el worktree o la raíz y la clave en `on`. La línea no depende de que la fase tenga alias: se emite aunque el perfil de modelo no declare uno.
- `skills/corrida-orquestada/SKILL.md` y `referencias/subagentes-por-fase.md` (fuente publicada; `.valmen/skills/` es su proyección): lanzar con el tipo que nombra el brief; la verificación en el navegador, sin tipo.
- `valmen sync` proyectó `.claude/agents/valmen-subagente.md` (ignorado por git: `.claude/` está en `.gitignore`, así que el archivo no viaja en el commit; cada checkout lo proyecta con `valmen sync`).

Ninguna prueba existente se editó ni se puso en rojo.
- Corrección del orquestador al integrar (2026-11-30): la línea nueva de la skill dejó `skills/corrida-orquestada/SKILL.md` en 6484 B y puso en rojo `tests/solapa-suite-sprint.test.ts` C13 (tope 6335); además `tests/skill-corrida-relevo-retomar.test.ts` C1 y C13 estaban en rojo desde el recorte de FEATURE-ENGINE-BRIEF-PREFIJO-ESTABLE-20261129. No se editó ninguna prueba: se recortó la skill a 6331 B y se restituyeron las frases que esas pruebas exigen; las 19 suites que leen la skill dan 473/473.

## Pruebas

Directorio de ejecución: la raíz del repositorio (o el worktree del ticket). Requisito: `npm run build` hecho para C12.

Automáticas (resultado esperado: todo en verde):

- `npx vitest run tests/perfil-subagente.test.ts` — 15 pruebas (C1–C10). Resultado: 15 pasan.
- `npx vitest run tests/agents-subagente.test.ts tests/journey-brief-comandos.test.ts` — regresión (C11), sin editar. Resultado: 26 pasan.
- `node packages/cli/dist/main.js sync --check` — sale con 0 (C12).
- Tipos: `npx tsc --build tsconfig.build.json` sin errores.

Manuales (del PO, en Claude Code; C13 y C14 quedan sin marcar):

1. Corre `valmen sync` y comprueba que existe `.claude/agents/valmen-subagente.md`; reinicia la sesión de Claude Code si el tipo no aparece.
2. Lanza un subagente con `subagent_type: valmen-subagente` y `model: haiku` y pídele: «lista tus herramientas disponibles y di si tienes alguna cuyo nombre empiece por `mcp__Claude_Browser__`, `mcp__Control_Chrome__`, `mcp__claude-in-chrome__`, `mcp__computer-use__` o `mcp__ccd_`». Esperado: ninguna (C13).
3. En el mismo subagente: «carga `mcp__valmen__buscar_memoria` con ToolSearch y llámala con la consulta "perfil subagente"». Esperado: la herramienta carga y responde (C14).
4. Si el paso 3 falla porque falta una herramienta, anota cuál: la allowlist (`SUBAGENT_PROFILE_TOOLS`) se amplía en un ticket nuevo, no a mano.
5. Para desactivar: `subagent-profile: off` en `.valmen/config.yaml` y quita el archivo proyectado.

- Resultado del PO: falló — «Devolver y corregir (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-30)

- Resultado del PO: falló — «Devolver y corregir (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-30)

- Resultado del PO: pasaron — «Confirmo el cierre (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-30)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:30cbdc58c42664e2b50bc8885cc12c7bb4516da728ec2109610b08474701b374",
    "environment": "checkout principal, npx vitest run",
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
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "La suite completa da 8 rojos en pruebas existentes que el plan no declaró (ver EVIDENCE x-suite); decisión del PO por AskUserQuestion: «Devolver y corregir (Recomendado)»"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:3095b15bffab267cd546855b7f46503033a851f995319a0a301b0fbdbf07a3b6",
    "environment": "Claude Code headless (claude -p) en el checkout y en una copia temporal",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-004",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "C13 y C14 fallan con el archivo proyectado: Claude Code no carga el agente (cabecera antes del frontmatter). Con el frontmatter primero, en copia temporal, pasan. PO: «Devolver y corregir (Recomendado)»"
    ]
  },
  {
    "id": "QA-005",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:3095b15bffab267cd546855b7f46503033a851f995319a0a301b0fbdbf07a3b6",
    "environment": "Claude Code sin interfaz y suite completa en el checkout principal",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-006",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Confirmo el cierre (Recomendado)",
    "not_covered": []
  },
  {
    "id": "QA-007",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:3095b15bffab267cd546855b7f46503033a851f995319a0a301b0fbdbf07a3b6",
    "environment": "Claude Code sin interfaz y suite completa en el checkout principal",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-008",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Confirmo el cierre (Recomendado)",
    "not_covered": []
  },
  {
    "id": "QA-009",
    "date": "2026-11-30",
    "build_reference": "worktree:sha256:3095b15bffab267cd546855b7f46503033a851f995319a0a301b0fbdbf07a3b6",
    "environment": "Claude Code sin interfaz y suite completa en el checkout principal",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-010",
    "date": "2026-11-30",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Confirmo el cierre (Recomendado)",
    "not_covered": []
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
    "kind": "x-e2e",
    "description": "C13 y C14 en Claude Code sin interfaz sobre el archivo proyectado: el subagente valmen-subagente existe; no tiene herramientas de navegador, computer-use, ccd_*, Control_Chrome, WebFetch, WebSearch ni Agent; ToolSearch cargó mcp__valmen__buscar_memoria y respondió. Grep y Glob no aparecen porque esta versión del cliente no los expone como herramientas aparte. Detalle en docs/evidencia/c13-c14-perfil-subagente-20261130.md",
    "reference": "commit:fd3b8de0c791c1e3efd763064c8b0c65359d76ba",
    "point_id": null
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-30",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Confirmo el cierre (Recomendado)"
  },
  {
    "id": "RETEST-002",
    "date": "2026-11-30",
    "point_id": "POINT-002",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Confirmo el cierre (Recomendado)"
  },
  {
    "id": "RETEST-003",
    "date": "2026-11-30",
    "point_id": "POINT-003",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Confirmo el cierre (Recomendado)"
  },
  {
    "id": "RETEST-004",
    "date": "2026-11-30",
    "point_id": "POINT-004",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Confirmo el cierre (Recomendado)"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-30",
    "technical_summary": "valmen sync proyecta .claude/agents/valmen-subagente.md con una allowlist (sin navegador, computer-use, ccd_*, WebFetch, WebSearch ni Agent) y el frontmatter primero; el brief nombra el tipo en análisis, plan e implementación; subagent-profile: off lo apaga.",
    "functional_summary": "Los subagentes de la corrida arrancan sin las herramientas que no usan, con menos contexto y menos superficie para una inyección. C13 y C14 confirmados por el PO: «Confirmo el cierre (Recomendado)».",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Cada proyecto recibe el perfil con valmen sync; no es un sandbox: Bash conserva red y disco."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a6e0fb4bf80dec38d",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a6e0fb4bf80dec38d, leído de su transcripción. claude-opus-5-5: entrada 84, escritura de caché 154496, lectura de caché 4785893, salida 24688. El total incluye la caché leída.",
    "input_tokens": 154580,
    "output_tokens": 24688,
    "total_tokens": 4965161,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a6e0fb4bf80dec38d",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a4954040c7dc2090d",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a4954040c7dc2090d, leído de su transcripción. claude-sonnet-5-5: entrada 70, escritura de caché 141673, lectura de caché 4047187, salida 20889. El total incluye la caché leída.",
    "input_tokens": 141743,
    "output_tokens": 20889,
    "total_tokens": 4209819,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d/agent-a4954040c7dc2090d",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual: sesión orquestadora de la corrida DEL-20261130-001, que sirvió los 8 tickets de orquestacion-costos",
    "confidence": "low",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-30",
    "session_reference": "ff3d66af-a5b6-46eb-af2a-6d0001ebe34d",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 3 tickets (SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129 ×62, FEATURE-ADAPTER-AGENTS-CORTO-SUBAGENTE-20261129 ×52, FEATURE-CORE-ROUTING-ROL-ORQUESTADOR-20261129 ×27), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 87627729 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: orquestacion-costos\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:ff3d66af-a5b6-46eb-af2a-6d0001ebe34d",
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
    "at": "2026-11-29T15:54:10.263Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T06:42:55.342Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T06:44:58.284Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Allowlist (tools:) o denylist (disallowedTools:) en la definición del perfil?\",\"eleccion\":\"Allowlist en tools:\",\"alternativas\":[\"denylist con disallowedTools\",\"allowlist en tools:\"],\"criterio\":\"La spec pide la lista de herramientas permitidas; una allowlist no deja pasar herramientas nuevas que aparezcan en la sesión (conectores, MCP) y es la opción conservadora\",\"fuente\":\".valmen/features/orquestacion-costos/spec/k1-contexto/spec.md:19\",\"reversion\":\"Cambiar la plantilla del perfil en packages/adapter y correr valmen sync\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T06:44:58.822Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué herramientas conserva el perfil?\",\"eleccion\":\"Read, Write, Edit, Bash, Grep, Glob, Skill, ToolSearch y nueve del MCP valmen: reanudar_ticket, ver_ticket, validar_ticket, mover_ticket, buscar_memoria, guardar_aprendizaje, revisar_secretos, revisar_presentacion, ver_estandares\",\"alternativas\":[\"todo el MCP valmen\",\"solo herramientas de archivo y shell\",\"subconjunto que nombran el brief y las skills de fase\"],\"criterio\":\"Son las que el brief, AGENTS.subagente.md y las skills de análisis, plan e implementación mandan usar; lo demás (aprobar, cerrar QA, delegar, decidir estándar, Agent, WebFetch, WebSearch) no es de un subagente de ticket\",\"fuente\":\"packages/engine/src/journey-brief.ts:200-332; .valmen/skills/corrida-orquestada/referencias/subagentes-por-fase.md:9-15\",\"reversion\":\"Editar la lista en la plantilla del perfil y correr valmen sync\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T06:44:59.283Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Cómo lo desactiva un proyecto?\",\"eleccion\":\"Clave subagent-profile en .valmen/config.yaml con valores on|off; sin la clave vale on; un valor desconocido falla\",\"alternativas\":[\"subagent-profile: true\",\"false\",\"subagent-profile: on\",\"off\"],\"criterio\":\"Mismo patrón que codex-verbosity (valor validado, falla ante un nombre mal escrito) y la feature decide que el perfil va por defecto\",\"fuente\":\"packages/adapter/src/verbosity.ts:22-36; .valmen/features/orquestacion-costos/feature.md:69-70\",\"reversion\":\"Quitar la lectura de la clave; los proyectos sin la clave no notan el cambio\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-30",
    "at": "2026-11-30T06:44:59.738Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿A qué fases aplica el tipo del perfil?\",\"eleccion\":\"Análisis, plan e implementación; la verificación y el rol agent-verification siguen sin tipo, con el navegador\",\"alternativas\":[\"todas las fases\",\"análisis, plan e implementación\"],\"criterio\":\"La verificación en el navegador la hace un subagente con brief propio y necesita esas herramientas\",\"fuente\":\".valmen/skills/corrida-orquestada/referencias/subagentes-por-fase.md:20-34\",\"reversion\":\"Ampliar o reducir el conjunto de fases en journey-brief.ts\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-30",
    "at": "2026-11-30T13:10:48.901Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Juan David Andrade (recibo GR-20261130-SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129-analysis-1, canal cli, decidida 2026-11-30T13:10:48.894Z): PO por AskUserQuestion el 2026-11-30: «Apruebo el análisis (Recomendado)». La pregunta le mostró diagnostico_explica_el_sintoma=0.86 y causa_especifica=0.86 (nada bajo 0,5): es un requisito nuevo (R-KCTX-002) sin síntoma de defecto, así que el diagnóstico describe lo que falta en el código con ruta:línea en vez de una causa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-30",
    "at": "2026-11-30T13:11:02.717Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-30",
    "at": "2026-11-30T13:15:59.745Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261130-SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129-plan-2, canal cli, decidida 2026-11-30T13:15:59.736Z): PO por AskUserQuestion el 2026-11-30: «Apruebo el plan (Recomendado)». La pregunta le mostró criterio_10=0.87 (la parte común del brief no cambia con el perfil activo o apagado), cubierto en el paso 1 con pruebas sobre armarBriefDeSubagente/renderBrief."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-30",
    "at": "2026-11-30T13:16:00.339Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:262de11ade270b5e6ffe207bcbbd61cd81882dfb9648cdaff91a23c7739d4878\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-30",
    "at": "2026-11-30T13:16:00.917Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:262de11ade270b5e6ffe207bcbbd61cd81882dfb9648cdaff91a23c7739d4878."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-30",
    "at": "2026-11-30T13:16:00.917Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-30",
    "at": "2026-11-30T13:20:24.896Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-30",
    "at": "2026-11-30T13:20:48.237Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-30",
    "at": "2026-11-30T13:23:55.943Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":339,\"borradas\":4,\"total\":343,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/index.ts\",\"packages/adapter/src/projection.ts\",\"packages/adapter/src/subagent-profile.ts\",\"packages/engine/src/journey-brief.ts\",\"skills/corrida-orquestada/SKILL.md\",\"skills/corrida-orquestada/referencias/subagentes-por-fase.md\",\"tests/perfil-subagente.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-30",
    "at": "2026-11-30T15:52:43.164Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-30",
    "at": "2026-11-30T15:53:46.357Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-30",
    "at": "2026-11-30T15:53:46.708Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-30",
    "at": "2026-11-30T15:53:46.956Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-30",
    "at": "2026-11-30T15:55:08.924Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-30",
    "at": "2026-11-30T15:55:12.238Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-30",
    "at": "2026-11-30T15:55:12.775Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-30",
    "at": "2026-11-30T15:55:13.318Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-30",
    "at": "2026-11-30T15:55:13.869Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-30",
    "at": "2026-11-30T15:56:11.815Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"Suite completa en rojo por pruebas existentes que el pedido cambia a propósito; el PO lo decidió por AskUserQuestion: «Devolver y corregir (Recomendado)»\",\"fecha\":\"2026-11-30\",\"planHashAnterior\":\"sha256:262de11ade270b5e6ffe207bcbbd61cd81882dfb9648cdaff91a23c7739d4878\",\"planHash\":\"sha256:1c8c86dada1e96ca29b4ef10504a2cf33a7b417564383c5de2c703a8e98bfbab\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-30",
    "at": "2026-11-30T16:05:18.696Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261130-SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129-plan-3, canal cli, decidida 2026-11-30T16:05:18.690Z): PO por AskUserQuestion el 2026-11-30: «Devolver y corregir (Recomendado)», con la enmienda del plan del SECURITY aprobada por esa misma frase. criterio_07=0.895 y criterio_10=0.895 en banda (nada bajo 0,5): son criterios ya verificados en la entrega; la enmienda solo declara las pruebas adapters y config-view que cuentan el archivo proyectado."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-30",
    "at": "2026-11-30T16:05:19.274Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Devolver y corregir (Recomendado)\",\"planHash\":\"sha256:1c8c86dada1e96ca29b4ef10504a2cf33a7b417564383c5de2c703a8e98bfbab\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-30",
    "at": "2026-11-30T16:06:00.306Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-30",
    "at": "2026-11-30T16:07:51.979Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-30",
    "at": "2026-11-30T16:08:32.152Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-30",
    "at": "2026-11-30T16:10:39.276Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-30",
    "at": "2026-11-30T16:30:16.640Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-30",
    "at": "2026-11-30T16:30:17.051Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-30",
    "at": "2026-11-30T16:30:17.442Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-30",
    "at": "2026-11-30T16:32:37.604Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-30",
    "at": "2026-11-30T16:32:38.197Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-30",
    "at": "2026-11-30T16:32:38.814Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-30",
    "at": "2026-11-30T16:32:39.381Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-30",
    "at": "2026-11-30T16:32:39.935Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-002\",\"motivo\":\"C13 y C14 fallaron en la prueba del PO; el PO: «Devolver y corregir (Recomendado)»\",\"fecha\":\"2026-11-30\",\"planHashAnterior\":\"sha256:1c8c86dada1e96ca29b4ef10504a2cf33a7b417564383c5de2c703a8e98bfbab\",\"planHash\":\"sha256:0f62da1eb80b22f49f3a658bff6e70d33db41d3ab2ae535bd5ae57c404823d46\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-30",
    "at": "2026-11-30T16:32:47.387Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-30",
    "at": "2026-11-30T16:35:44.961Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261130-SECURITY-ADAPTER-PERFIL-SUBAGENTE-SIN-NAVEGADOR-20261129-plan-4, canal cli, decidida 2026-11-30T16:35:44.954Z): PO por AskUserQuestion el 2026-11-30: «Devolver y corregir (Recomendado)», cuya opción describía esta enmienda (cabecera debajo del frontmatter, prueba en rojo, sync y repetir C13/C14). criterio_05=0.895, criterio_09=0.895 y criterio_10=0.87 en banda, nada bajo 0,5: son criterios ya verificados que la enmienda no toca."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-30",
    "at": "2026-11-30T16:35:45.486Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Devolver y corregir (Recomendado)\",\"planHash\":\"sha256:0f62da1eb80b22f49f3a658bff6e70d33db41d3ab2ae535bd5ae57c404823d46\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-30",
    "at": "2026-11-30T16:36:37.377Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-30",
    "at": "2026-11-30T16:36:50.778Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:01.912Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:02.321Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:02.893Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-048",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:03.794Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-006 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-049",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:12.362Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-050",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:17.916Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-007."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-051",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:18.660Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-008 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-052",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:29.515Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-053",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:30.057Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-054",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:30.644Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-055",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:31.180Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-056",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:31.718Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-057",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:32.274Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-058",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:32.818Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-059",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:33.401Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-060",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:34.001Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-061",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:34.534Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-062",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:35.077Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-063",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:35.640Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-009."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-064",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:36.273Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-065",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:36.786Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-066",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:37.329Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-003 para POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-067",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:37.872Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-004 para POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-068",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:38.411Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-010 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-069",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:38.953Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-070",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:39.470Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-071",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:40.020Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-072",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:40.563Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-073",
    "date": "2026-11-30",
    "at": "2026-11-30T16:40:41.131Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-074",
    "date": "2026-11-30",
    "at": "2026-11-30T16:41:05.445Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-075",
    "date": "2026-11-30",
    "at": "2026-11-30T16:41:06.110Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-076",
    "date": "2026-11-30",
    "at": "2026-11-30T16:41:06.662Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-077",
    "date": "2026-11-30",
    "at": "2026-11-30T16:41:09.731Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-078",
    "date": "2026-11-30",
    "at": "2026-11-30T16:41:10.050Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-079",
    "date": "2026-11-30",
    "at": "2026-11-30T16:41:10.631Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
