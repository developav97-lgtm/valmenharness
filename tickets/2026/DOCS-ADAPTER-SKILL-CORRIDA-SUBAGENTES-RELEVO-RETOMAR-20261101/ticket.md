---
schema_version: 2
id: DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101
title: Skill de corrida con subagente por fase, relevo, sesión por feature y retomar
type: DOCS
module: ADAPTER
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101

## Solicitud original

Parte del sprint: La skill de corrida orquestada usa todo lo anterior: subagente nuevo por fase con su modelo, navegador en Sonnet, relevo del orquestador, sesión por feature y sección para retomar un corte.
- R-SUB-001: La implementación DEBE correr en un subagente nuevo con el modelo de su fase
- R-SUB-004: La verificación en el navegador DEBERÍA delegarse a un subagente Sonnet
- R-ORQ-001: El orquestador DEBE pasar el relevo antes de que su contexto crezca sin control
- R-ORQ-002: La skill DEBERÍA abrir una sesión nueva por feature en vez de reutilizar la sesión madre
- R-CRT-003: La skill DEBE tener una sección para retomar una corrida cortada
Depende de: FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101, FEATURE-ENGINE-CIERRE-DELEGACION-FIN-CORRIDA-20261101, FEATURE-ENGINE-E2E-VISUAL-POR-TICKET-DE-PANTALLA-20261101, SECURITY-CLI-CLEANUP-CONFIRM-SOLO-PERSONA-20261101.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La implementación DEBE correr en un subagente nuevo con el modelo de su fase La verificación en el navegador DEBERÍA delegarse a un subagente Sonnet El orquestador DEBE pasar el relevo antes de que su contexto crezca sin control La skill DEBERÍA abrir una sesión nueva por feature en vez de reutilizar la sesión madre La skill DEBE tener una sección para retomar una corrida cortada
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 26-oct al 1-nov-2026 que origina la feature (sha256 15f0d9b43670…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el texto de la skill publicada `corrida-orquestada` (`skills/corrida-orquestada/SKILL.md` y sus `referencias/`, más su copia idéntica en `.valmen/skills/corrida-orquestada/`) y su prueba de contenido. No se toca código del motor ni del CLI: los comandos que la skill va a citar ya existen en `main` (`journey brief --out` con la línea de subagente nuevo, `delegation advance --phase`, `show --section`, `delegation status|finish`, `journey next --wave`, `resume`).
- Usuario o rol afectado: la sesión orquestadora de una corrida (la que el PO abre para «ejecuta el feature X de corrido» o «la jornada de hoy») y, por ella, el PO, que paga los tokens y retoma la corrida cuando se corta.
- Comportamiento actual: la skill 1.5.0 manda lanzar un subagente por ticket con su brief y «al terminar, lee su informe y vuelve a pedir la ola» (`skills/corrida-orquestada/SKILL.md:28`), sin decir qué subagente implementa tras aprobar el plan; el modelo por fase solo está en una referencia (`skills/corrida-orquestada/referencias/decisiones-e-ids.md:15`). No dice nada del relevo del orquestador, de abrir una sesión nueva por feature (solo una frase al final de `skills/corrida-orquestada/referencias/cierre.md:34`) ni de cómo retomar una corrida cortada, aunque su `description` lo promete (`SKILL.md:3`). La navegación en Sonnet solo figura para el E2E visual (`skills/corrida-orquestada/referencias/cierre.md:16`), no para el E2E de la feature ni dice qué lee el orquestador.
- Comportamiento esperado: el cuerpo de la skill manda (R-SUB-001) que, con el plan aprobado, la implementación corra en un subagente **nuevo** con el alias de su brief de implementación y prohíbe retomar con `SendMessage` al del análisis; (R-SUB-004) que la verificación en el navegador —E2E de la feature y E2E visual— la haga un subagente Sonnet con un brief de verificación y que el orquestador lea solo su informe y la ruta de la evidencia; (R-ORQ-001) que tras dos olas o al llegar a unos 300 k de contexto el orquestador escriba el archivo de estado de la corrida y siga en una sesión nueva que arranca por él y `valmen journey next --wave`; (R-ORQ-002) que cada feature se ejecute en una sesión nueva y no en la sesión madre; y (R-CRT-003) una sección para retomar una corrida cortada con el orden `delegation status` → archivo de estado → `valmen resume` en cada worktree abierto → commitear e integrar lo que haya → alinear el registro → pedir la ola.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  - R-SUB-001: el cuerpo no tiene la orden de un subagente nuevo por fase. `skills/corrida-orquestada/SKILL.md:20-28` describe un solo lanzamiento por ticket que «se detiene en el primer alto: plan por aprobar» y luego «vuelve a pedir la ola»; tras `journey approve-eligible` (`SKILL.md:34`) nada dice qué subagente sigue, y el atajo natural es retomar al del análisis. La revisión que origina la feature lo midió: «el orquestador retoma con `SendMessage` al subagente Opus del análisis» y la implementación «arranca con unos 328 k» y nunca pasa a Sonnet (`.valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md:72-75`). El modelo por fase vive solo en `skills/corrida-orquestada/referencias/decisiones-e-ids.md:15`. El motor ya hace su parte: el brief de una fase de implementación declara «Eres un subagente nuevo de la fase implementación…» (`packages/engine/src/journey-brief.ts:153`, estados con traspaso en `journey-brief.ts:29-33`) y el alias por fase (`journey-brief.ts:184-185`); falta que la skill lo use.
  - R-SUB-004: solo `skills/corrida-orquestada/referencias/cierre.md:16` dice que la navegación del E2E visual la hace un subagente Sonnet; el E2E de la feature (`skills/corrida-orquestada/referencias/cierre.md:5-10`) no lo dice, ningún texto dice que el orquestador lea solo el informe y la ruta, y no hay brief de verificación: `journey brief` no admite `awaiting_user_tests` ni `in_qa` (`packages/engine/src/journey-brief.ts:20-26`, `:245-246`), así que el brief de verificación lo escribe el orquestador.
  - R-ORQ-001 y R-ORQ-002: `grep -n -i "relevo\|sesión nueva\|300 k"` sobre la skill y sus referencias solo encuentra `skills/corrida-orquestada/referencias/cierre.md:34` («Cada corrida nueva abre una sesión nueva del orquestador»), al final del cierre; nada sobre relevo ni archivo de estado. La revisión mide orquestadores de hasta 958 k y una sesión madre de 545 k de contexto medio (`.valmen/features/corrida-eficiente/spec/s3-orquestador/spec.md:3-4`; asset `:70`). No existe un archivo de estado de corrida en el motor (`run-state.ts` es de procesos, `packages/engine/src/run-state.ts:21`).
  - R-CRT-003: la `description` promete retomar (`SKILL.md:3`) pero el cuerpo no tiene la sección; el caso JOR-20261028 quedó con dos worktrees sin commitear y el registro de `dev` en `intake` (asset `:99-124`).
- Hipótesis pendientes:
  - H1: el orquestador no siempre puede leer su propio tamaño de contexto; por eso el disparador contable es «tras dos olas» y el de 300 k es «unos», como dice la spec. No se puede comprobar en código; se verifica en la primera corrida medida (D5 del diseño).
  - H2: el ahorro de tokens que persigue la feature (≥35 %, `design.md` D5) depende de que el agente obedezca el texto; esta entrega solo puede comprobar que el texto lo manda.
- Consumidores afectados:
  - `tests/skill-corrida-orquestada.test.ts:57` fija `version: 1.5.0`; el cambio de contenido sube la versión (ver riesgos), así que esa aserción cambia a propósito y se declara en el plan.
  - `tests/skill-corrida-orquestada.test.ts:71-178` (frases del cuerpo: `journey next --wave`, «3 simultáneos por defecto», «único contexto», `approve-eligible`, «de a uno», «Tras integrar la ola», «Nunca» en cada línea con `git push`, y la regex `/subagente[^.]*\b(integra|aprueba) (la|el|su)/i` de `:169`) y `:190-266` (recorrido = cuerpo + referencias): lo que se mueva del cuerpo a `referencias/` solo puede ser lo que esas pruebas leen en el recorrido (`r`), no en el cuerpo (`t`).
  - `tests/skill-corrida-orquestada.test.ts:181-187` y `tests/contexto-orquestador.test.ts:32`, `:163-186`: la copia en `.valmen/skills/` debe ser idéntica al catálogo, y el cuerpo conserva «`valmen journey brief --id <ID>` con `--out <ruta>`», «dale solo la ruta y la orden de leerlo entero», `valmen resume --id <ID> --quiet` y las frases de «Contexto del orquestador».
  - `tests/cli-mensajes-coherencia.test.ts:693-701`: el cuerpo conserva ≥8 citas, entre ellas `journey next` y `approval-eligibility`; y `:519-524` recorre todo `.md` de `skills/` y `.valmen/skills/`, así que cada comando que citen las referencias nuevas debe existir con sus banderas.
  - `tests/skill-corrida-e2e-visual.test.ts:10-11` y `tests/delegacion-cierre-corrida.test.ts:341-343` leen `skills/corrida-orquestada/referencias/cierre.md`: si se toca, conservan sus frases y el orden `journey handoff` → `delegation finish`.
  - `tests/skills-catalogo-tope.test.ts:423-430`: mide con `syncProject` y `skill-budget: 6500` las skills recortadas; `corrida-orquestada` queda fuera (`:424`), por eso la medida de esta skill la lleva la prueba nueva.
  - Solo por nombre, sin cambio: `packages/engine/src/next-step.ts:98`, `packages/cli/src/commands.ts:3133`, `packages/adapter/src/templates.ts:63`, `tests/plantillas-compactas.test.ts:265`, `tests/next-step.test.ts:601`, `tests/retiro-disparador.test.ts:170`.
  - Proyectos que ya tienen la skill instalada: `derivaPublicada` (`packages/adapter/src/skills.ts:599-640`) compara la versión; con la misma versión y otro contenido, la copia del proyecto se informaría como «editada» a mano en vez de «version» (copia anterior).
- Archivos y flujo investigados: `skills/corrida-orquestada/SKILL.md:1-68`; `skills/corrida-orquestada/referencias/cierre.md:1-34`; `skills/corrida-orquestada/referencias/decisiones-e-ids.md:1-19` (iguales en `.valmen/skills/`, `diff -r` sin diferencias); `packages/engine/src/journey-brief.ts:20-33`, `:146-256`; `packages/engine/src/resume.ts:210-213`; `packages/adapter/src/agents-size.ts:112-146` (`readSkillBudget`, `measureSkill`, `skillWarning`); `packages/adapter/src/skills.ts:488-640`; `.valmen/config.yaml:41` (`skill-budget: 6500`) y `:33` (`delivery-budget: 900`); spec `s1-subagentes`, `s3-orquestador`, `s7-corte`; `design.md` D1 y D5; la ayuda del CLI (`node packages/cli/dist/main.js --help`: `show <ID> [--section]`, `journey brief … [--cliente] [--out]`, `delegation status|next|finish`, `delegation advance --phase analysis|plan`). Memoria: `valmen memory search "corrida orquestada relevo subagente retomar"` no trae una causa previa de este síntoma (AP-006, AP-007, AP-010, AP-012, AP-013 son de compuertas).
- Riesgos y compatibilidad:
  - Tope de la skill: `SKILL.md` pesa 6324 B y `sync` mide la proyección con su marca (unos 165 B más, `tests/skills-catalogo-tope.test.ts:423`), unos 6489 B contra 6500: quedan unos 10 B. Todo lo que se agregue al cuerpo debe salir de él hacia `referencias/`, solo lo que las pruebas leen en el recorrido.
  - Versión: el contenido cambia, así que la versión sube a 1.6.0 para que los proyectos instalados vean una copia anterior y no una edición a mano (`packages/adapter/src/skills.ts:594-597`).
  - Un solo escritor: el archivo de estado de la corrida no puede vivir en el checkout principal sin commitear (la revisión registra que eso frenó una integración, asset `:95-96`), ni en el scratchpad de la sesión, que una sesión nueva no conoce.
  - Retomar con código a medias: integrar al principal un worktree en `in_progress` con cambios sin terminar pondría la suite en rojo; lo conservador es commitear WIP en su rama e integrar solo lo que está en un borde de fase.
  - Compatibilidad: solo texto; ningún comando cambia, y las frases que fijan las pruebas existentes se conservan.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es texto de una skill y su prueba; `valmen sync` de los proyectos actualizará la copia por versión, sin migración, contenedor ni despliegue.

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

- [ ] R-SUB-001: La implementación DEBE correr en un subagente nuevo con el modelo de su fase
- [ ] R-SUB-004: La verificación en el navegador DEBERÍA delegarse a un subagente Sonnet
- [ ] R-ORQ-001: El orquestador DEBE pasar el relevo antes de que su contexto crezca sin control
- [ ] R-ORQ-002: La skill DEBERÍA abrir una sesión nueva por feature en vez de reutilizar la sesión madre
- [ ] R-CRT-003: La skill DEBE tener una sección para retomar una corrida cortada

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
    "date": "2026-11-01",
    "at": "2026-11-01T22:53:56.892Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T00:39:04.379Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
