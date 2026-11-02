---
schema_version: 2
id: DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101
title: Skill de corrida con subagente por fase, relevo, sesión por feature y retomar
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

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), con su respuesta «Apruebo el plan (Recomendado)» del 2026-11-01; la política por defecto no cubre DOCS.
- Alcance y exclusiones: `skills/corrida-orquestada/SKILL.md`, `skills/corrida-orquestada/referencias/decisiones-e-ids.md`, `skills/corrida-orquestada/referencias/cierre.md`, dos referencias nuevas (`skills/corrida-orquestada/referencias/subagentes-por-fase.md` y `skills/corrida-orquestada/referencias/relevo-y-retomar.md`), su copia byte a byte en `.valmen/skills/corrida-orquestada/`, la prueba nueva `tests/skill-corrida-relevo-retomar.test.ts` y la línea `tests/skill-corrida-orquestada.test.ts:57`. No se toca código de `packages/` (el brief ya declara el subagente nuevo en `packages/engine/src/journey-brief.ts:153`), ni `.valmen/config.yaml` (`skill-budget` sigue en 6500), ni la skill `corrida-delegada`. No se agrega un comando de brief de verificación (D-002) ni se automatiza el archivo de estado: es texto que el orquestador escribe.
- Pasos ordenados:
  1. Pruebas primero, en rojo: `tests/skill-corrida-relevo-retomar.test.ts` con un `it` por criterio nombrado «C1:» … «C19:», sobre `CUERPO` (`skills/corrida-orquestada/SKILL.md` sin frontmatter, con `\s+` aplanado y sin `**`) y `RECORRIDO` (cuerpo más cada `referencias/*.md`, como `tests/skill-corrida-orquestada.test.ts:33-43`); C17 con el laboratorio de `tests/skills-catalogo-tope.test.ts:423-430` (`adoptProject` + `syncProject` en un `mkdtempSync` con `skill-budget: 6500`, y `expect(stdout).not.toContain("La skill \`corrida-orquestada\` pasa del presupuesto")`); C19 con la comparación de `tests/skills-catalogo-tope.test.ts:407-421` (SKILL.md y cada referencia, por nombre y contenido). Cambiar a propósito `tests/skill-corrida-orquestada.test.ts:57` de `1\.5\.0` a `1\.6\.0` (D-004). Correr `npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts` y ver en rojo C1–C16, C18 y C19. (C1–C19)
  2. Cuerpo de `skills/corrida-orquestada/SKILL.md`, frontmatter `version: 1.6.0`: en «Lanzar los subagentes», un punto que manda, con el plan aprobado, `valmen journey brief --id <ID>` de implementación y un subagente **nuevo** con el alias que declara ese brief, y que nunca retoma con `SendMessage` al del análisis para implementar, con la cita a `referencias/subagentes-por-fase.md`; en «Cerrar», que la verificación en el navegador la hace un subagente Sonnet con un brief de verificación; una sección `## Relevo y sesión por feature` (tras dos olas o con unos 300 k de contexto, el archivo de estado de la corrida y una sesión nueva que arranca por él y `valmen journey next --wave`; cada feature en una sesión nueva, no en la sesión madre) citando `referencias/relevo-y-retomar.md`; y una sección `## Retomar una corrida cortada` con el orden `valmen delegation status` → archivo de estado → `valmen resume --id <ID>` en cada worktree abierto → commitear e integrar lo que haya → alinear el registro → pedir la ola. Ninguna línea nueva nombra `git push` (la prueba de `tests/skill-corrida-orquestada.test.ts:154-163` exige «Nunca» en esas líneas) ni escribe «subagente … integra la/el/su» o «aprueba la/el/su» en una misma frase (regex de `:169`). (C1, C2, C6, C9, C13, C14, C15, C18)
  3. Lugar para el tope (C17): `SKILL.md` pesa 6324 B y su proyección unos 6489 B contra 6500, así que lo que entra al cuerpo sale de él, solo lo que las pruebas leen en el recorrido y no en el cuerpo. En este orden, hasta que C17 pase: (a) `SKILL.md:26` (ids `AP-…`/`ADR-…`) pasa a `referencias/decisiones-e-ids.md` «Los ids de AP y ADR», con las frases exactas «orquestador, no el subagente, asigna los ids `AP-…` y `ADR-…`» y «no escribe `aprendizajes.md` ni `decisions.md`» que lee `tests/skill-corrida-orquestada.test.ts:263-266`; (b) de `SKILL.md:64` salen «con QA por agente vigente y promovida, la hace el agente», «No marques `[x]`…» y «Un ticket de una feature no se cierra antes del E2E…» hacia `referencias/cierre.md` §1 y «Después», sin la palabra `x-e2e-visual` antes de §2 (`tests/skill-corrida-e2e-visual.test.ts:30-37` compara posiciones) y sin mover `journey handoff`, `delegation finish` ni `cleanup` (`tests/delegacion-cierre-corrida.test.ts:341-351`); (c) de `SKILL.md:36` la variante `valmen plan-approve --code <código> …` pasa a `referencias/decisiones-e-ids.md`, y el cuerpo conserva `valmen approve-plan`, «en lote al PO» y «Sin frase literal no hay aprobación» (`tests/skill-corrida-orquestada.test.ts:94-101`); (d) de `SKILL.md:49` la frase «Un rojo se devuelve al subagente…» pasa a `referencias/cierre.md` «Después»; (e) el paréntesis de `SKILL.md:14` deja de nombrar «modelo por fase», que ahora va en el cuerpo. El cuerpo conserva todo lo que fijan `tests/skill-corrida-orquestada.test.ts:71-178`, `tests/contexto-orquestador.test.ts:163-180` y `tests/cli-mensajes-coherencia.test.ts:693-701` (≥8 citas, con `journey next` y `approval-eligibility`). (C17, C20)
  4. `skills/corrida-orquestada/referencias/subagentes-por-fase.md` (nueva): la fase de implementación con `valmen journey brief --id <ID> --cliente <c> --out <ruta>` para que el brief declare el alias, el subagente nuevo y la prohibición de `SendMessage`; el subagente cierra análisis y plan con `valmen delegation advance --id <ID> --phase analysis|plan`, que el brief ya trae, sin copiar su tabla de comandos; el orquestador lee el plan con `valmen show <ID> --section Plan` en vez del ticket entero; la verificación en el navegador (E2E de la feature y E2E visual de `referencias/cierre.md`): un subagente Sonnet con un brief de verificación en un archivo (ambiente de pruebas, tickets y pantallas, rutas de captura, lo prohibido —sin código, sin commit, sin aprobar— e informe de 8 líneas), el orquestador lee solo su informe y la ruta de la evidencia, y es el orquestador quien corre `valmen add-evidence` en el principal (D-002). (C3, C4, C5, C7, C8)
  5. `skills/corrida-orquestada/referencias/relevo-y-retomar.md` (nueva): el relevo (disparador; el archivo de estado con jornada, delegación, tickets por fase, worktrees y decisiones pendientes; su ruta `~/.valmen/corridas/<proyecto>-<JORNADA>.md` (D-001); la sesión nueva arranca leyendo ese archivo y después `valmen journey next --wave`); la sesión por feature; y retomar paso a paso: `valmen delegation status --delegation <DEL-…>`, el archivo de estado, `valmen resume --id <ID>` en cada worktree abierto, commit WIP en la rama de cada worktree con `git add` explícito de los archivos del ticket, `valmen journey worktree integrate --id <ID>` solo de lo que está en un borde de fase, y un `in_progress` sigue con un subagente nuevo de implementación en su worktree sin integrarse a medias (D-003); alinear el registro y pedir la ola. Cada comando citado existe con sus banderas (`tests/cli-mensajes-coherencia.test.ts:519-524` recorre todo `.md` de `skills/`). (C10, C11, C12, C16)
  6. Copia byte a byte, sin pasar por el modelo: `cp skills/corrida-orquestada/SKILL.md .valmen/skills/corrida-orquestada/SKILL.md` y `cp skills/corrida-orquestada/referencias/*.md .valmen/skills/corrida-orquestada/referencias/`, verificada con `diff -r skills/corrida-orquestada .valmen/skills/corrida-orquestada` sin salida. (C19)
  7. Verde y regresión: `npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts tests/contexto-orquestador.test.ts tests/cli-mensajes-coherencia.test.ts tests/skill-corrida-e2e-visual.test.ts tests/delegacion-cierre-corrida.test.ts tests/skills-catalogo-tope.test.ts tests/skill-presupuesto.test.ts tests/plantillas-compactas.test.ts`. Una prueba existente en rojo —salvo la línea 57 declarada en D-004— no se edita: se detiene y se reporta en el ticket. (C20)
- Consumidores y pruebas existentes, cada uno con su paso o su regresión:
  - `tests/skill-corrida-orquestada.test.ts:57` (versión): cambia a propósito en el paso 1 (D-004); `:71-178` y `:190-266`: pasos 2 y 3; regresión C20.
  - `tests/skill-corrida-orquestada.test.ts:181-187` y `tests/contexto-orquestador.test.ts:32`, `:163-186` (copia idéntica y frases del cuerpo): pasos 3 y 6; regresión C19 y C20.
  - `tests/cli-mensajes-coherencia.test.ts:519-524` (citas de todo `.md` de `skills/` y `.valmen/skills/`) y `:693-701` (≥8 citas del cuerpo): pasos 3–5; regresión C20.
  - `tests/skill-corrida-e2e-visual.test.ts:10-11`, `:30-37` y `tests/delegacion-cierre-corrida.test.ts:341-351` (`referencias/cierre.md`): paso 3 (b) y (d); regresión C20.
  - `tests/skills-catalogo-tope.test.ts:423-430` (la medida con `syncProject`, que deja fuera `corrida-orquestada` en `:424`): no cambia; su método lo usa C17.
  - `packages/adapter/src/skills.ts:594-640` (`derivaPublicada`, deriva por versión): motivo de D-004; sin cambio de código.
  - `packages/adapter/src/agents-size.ts:112-146` (`readSkillBudget`, `measureSkill`, `skillWarning`): lo ejerce C17 por `syncProject`; sin cambio de código.
  - `packages/engine/src/journey-brief.ts:153` y `:184-185` (línea de subagente nuevo y alias): la skill los cita; sin cambio.
  - Solo por nombre, sin cambio: `packages/engine/src/next-step.ts:98`, `packages/cli/src/commands.ts:3133`, `packages/adapter/src/templates.ts:63`, `tests/plantillas-compactas.test.ts:265`, `tests/next-step.test.ts:601`, `tests/retiro-disparador.test.ts:170`.
- Impactos declarados: ninguno; sin sincronización, migración ni contenedores. Los proyectos con la skill instalada la reciben en su próximo `valmen sync` como copia anterior (1.5.0 → 1.6.0).
- Tamaño previsto: unas 360 líneas (unas 160 de texto de la skill con su copia en `.valmen/skills/`, unas 200 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope de 900 líneas de `delivery-budget`; 20 criterios, en el límite de la revisión previa.
- Rollback (obligatorio): revertir los commits de la rama `valmen/ticket-skill-corrida-subagentes-relevo-retomar` (o no integrarla). Es texto: la skill vuelve a 1.5.0 con su copia y su prueba, las dos referencias nuevas desaparecen y los proyectos la reciben de vuelta en el siguiente `valmen sync`. No hay datos, migraciones ni comandos que deshacer; si alguien ya escribió un archivo en `~/.valmen/corridas/`, queda como nota suelta sin efecto.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: El cuerpo de `SKILL.md` manda que, con el plan aprobado, la implementación corra en un subagente nuevo con el alias que declara su brief de implementación (R-SUB-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C1:" -->
- [x] C2: El cuerpo de `SKILL.md` prohíbe retomar con `SendMessage` al subagente del análisis para implementar (R-SUB-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C2:" -->
- [x] C3: La receta de implementación pasa `--cliente <c>` a `valmen journey brief --id <ID>` para que el brief declare el alias (R-SUB-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C3:" -->
- [x] C4: El recorrido cita `valmen delegation advance --id <ID> --phase` como el cierre de fase del subagente (R-SUB-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C4:" -->
- [x] C5: El recorrido manda leer el plan con `valmen show <ID> --section Plan` (R-SUB-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C5:" -->
- [x] C6: El cuerpo de `SKILL.md` manda que la verificación en el navegador la haga un subagente Sonnet con un brief de verificación (R-SUB-004)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C6:" -->
- [x] C7: El recorrido dice que el orquestador lee solo el informe del subagente de verificación con la ruta de la evidencia (R-SUB-004)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C7:" -->
- [x] C8: El recorrido manda que `valmen add-evidence` de la verificación lo corra el orquestador (D-002)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C8:" -->
- [x] C9: El cuerpo de `SKILL.md` manda el relevo del orquestador con sus dos disparadores, «tras dos olas» junto a «unos 300 k de contexto» (R-ORQ-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C9:" -->
- [x] C10: El recorrido nombra el contenido del archivo de estado: jornada, delegación, tickets por fase, worktrees, decisiones pendientes (R-ORQ-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C10:" -->
- [x] C11: El recorrido nombra la ruta del archivo de estado `~/.valmen/corridas/<proyecto>-<JORNADA>.md` (D-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C11:" -->
- [x] C12: La receta del relevo pone la lectura del archivo de estado antes de `valmen journey next --wave` (R-ORQ-001)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C12:" -->
- [x] C13: El cuerpo de `SKILL.md` manda ejecutar cada feature en una sesión nueva, no en la sesión madre (R-ORQ-002)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C13:" -->
- [x] C14: El cuerpo de `SKILL.md` tiene la sección `## Retomar una corrida cortada` (R-CRT-003)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C14:" -->
- [x] C15: Esa sección nombra en este orden: `valmen delegation status`, «el archivo de estado», `valmen resume --id <ID>`, «commitear e integrar», «alinear el registro», «pedir la ola» (R-CRT-003)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C15:" -->
- [x] C16: El recorrido manda que un worktree en `in_progress` se commitee WIP en su rama sin integrarse a medias (D-003)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C16:" -->
- [x] C17: `valmen sync` con `skill-budget: 6500` no avisa que `corrida-orquestada` pasa del presupuesto
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C17:" -->
- [x] C18: La skill declara `version: 1.6.0` (D-004)
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C18:" -->
- [x] C19: La copia de `.valmen/skills/corrida-orquestada/` es idéntica al catálogo, referencias incluidas
      <!-- test: npx vitest run tests/skill-corrida-relevo-retomar.test.ts -t "C19:" -->
- [x] C20: Las pruebas existentes de la skill siguen en verde (regresión de la skill `corrida-orquestada`)
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts tests/contexto-orquestador.test.ts tests/cli-mensajes-coherencia.test.ts tests/skill-corrida-e2e-visual.test.ts tests/delegacion-cierre-corrida.test.ts tests/skills-catalogo-tope.test.ts tests/skill-presupuesto.test.ts tests/plantillas-compactas.test.ts -->


## Puntos

```json
[]
```

## Implementación

Hecho en el worktree `valmen/ticket-skill-corrida-subagentes-relevo-retomar`, sin tocar `packages/` ni `.valmen/config.yaml`:

- `skills/corrida-orquestada/SKILL.md` (1.6.0): punto 3 de «Lanzar los subagentes» (implementación en subagente nuevo, sin `SendMessage` al del análisis), la verificación en el navegador en «Cerrar», y las secciones «Relevo y sesión por feature» y «Retomar una corrida cortada». Para caber en 6500 B salieron del cuerpo, hacia las referencias, los ids `AP-…`/`ADR-…`, la variante `plan-approve --code`, lo de QA por agente y `[x]`, la frase del rojo de la suite y la línea de «un comando falta».
- Referencias nuevas `subagentes-por-fase.md` y `relevo-y-retomar.md`; ampliadas `decisiones-e-ids.md` y `cierre.md`.
- Copia byte a byte en `.valmen/skills/corrida-orquestada/` (`diff -r` sin salida).
- Prueba nueva `tests/skill-corrida-relevo-retomar.test.ts` (C1–C19); `tests/skill-corrida-orquestada.test.ts:57` pasa de `1.5.0` a `1.6.0` a propósito (D-004).
- Observado en rojo antes de implementar: C1–C16, C18, C19 y la línea 57 (19 fallos); C17 pasaba con 6489 B y se vio en rojo al crecer el cuerpo (6357 B) antes de recortar. Cuerpo final: 6330 B (la proyección queda bajo 6500).

## Pruebas

Directorio de ejecución: la raíz del repositorio (o de su worktree). Requisitos: Node 24 y `npm install` hecho; sin ambiente adicional.

- Pruebas del ticket: `npx vitest run tests/skill-corrida-relevo-retomar.test.ts` — esperado: 19 pruebas en verde (C1–C19).
- Regresión de la skill: `npx vitest run tests/skill-corrida-orquestada.test.ts tests/contexto-orquestador.test.ts tests/cli-mensajes-coherencia.test.ts tests/skill-corrida-e2e-visual.test.ts tests/delegacion-cierre-corrida.test.ts tests/skills-catalogo-tope.test.ts tests/skill-presupuesto.test.ts tests/plantillas-compactas.test.ts` — esperado: todo en verde.
- Resultado de la sesión: los nueve archivos juntos, `Test Files 9 passed`, `Tests 311 passed`.
- Copia: `diff -r skills/corrida-orquestada .valmen/skills/corrida-orquestada` — esperado: sin salida.
- Validación manual (opcional): leer `skills/corrida-orquestada/referencias/relevo-y-retomar.md` y confirmar que el orden de retomar es el que el PO quiere.
- Nota: `valmen sync --check` en el worktree reporta proyecciones (`.claude/`, `.codex/`, `.agents/`, `.opencode/`) «falta» tanto en la base como con el cambio; no es del ticket.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/cli-mensajes-coherencia.test.ts tests/contexto-orquestador.test.ts tests/delegacion-cierre-corrida.test.ts tests/plantillas-compactas.test.ts tests/skill-corrida-e2e-visual.test.ts tests/skill-corrida-orquestada.test.ts tests/skill-corrida-relevo-retomar.test.ts tests/skill-presupuesto.test.ts tests/skills-catalogo-tope.test.ts -> 9 archivos -> Test Files 9 passed (9)  Tests 311 passed (311) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-02",
    "build_reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "environment": "local, main a075685f, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-02",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-02",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-02",
    "kind": "automated-test",
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/cli-mensajes-coherencia.test.ts tests/contexto-orquestador.test.ts tests/delegacion-cierre-corrida.test.ts tests/plantillas-compactas.test.ts tests/skill-corrida-e2e-visual.test.ts tests/skill-corrida-orquestada.test.ts tests/skill-corrida-relevo-retomar.test.ts tests/skill-presupuesto.test.ts tests/skills-catalogo-tope.test.ts -> 9 archivos -> Test Files 9 passed (9)  Tests 311 passed (311) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:26c352331c60007a73f25d22b97532f3d9a0a56c972a86a7792f91d402a6435a",
    "point_id": null,
    "affected_files": [
      ".valmen/skills/corrida-orquestada/SKILL.md",
      ".valmen/skills/corrida-orquestada/referencias/cierre.md",
      ".valmen/skills/corrida-orquestada/referencias/decisiones-e-ids.md",
      ".valmen/skills/corrida-orquestada/referencias/relevo-y-retomar.md",
      ".valmen/skills/corrida-orquestada/referencias/subagentes-por-fase.md",
      "skills/corrida-orquestada/SKILL.md",
      "skills/corrida-orquestada/referencias/cierre.md",
      "skills/corrida-orquestada/referencias/decisiones-e-ids.md",
      "skills/corrida-orquestada/referencias/relevo-y-retomar.md",
      "skills/corrida-orquestada/referencias/subagentes-por-fase.md",
      "tests/skill-corrida-orquestada.test.ts",
      "tests/skill-corrida-relevo-retomar.test.ts"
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
    "date": "2026-11-02",
    "technical_summary": "Skill corrida-orquestada 1.6.0: implementación en subagente nuevo con el modelo del brief, navegador en un subagente Sonnet, relevo del orquestador, sesión por feature y sección para retomar un corte.",
    "functional_summary": "La corrida gasta menos y se retoma limpia tras un corte.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Proyectar con valmen sync a cada proyecto."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación (sonnet), sesión sin números expuestos",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aa5718937f67014aa",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aa5718937f67014aa, leído de su transcripción. claude-opus-5-5: entrada 134, escritura de caché 151382, lectura de caché 8380804, salida 50075. El total incluye la caché leída.",
    "input_tokens": 151516,
    "output_tokens": 50075,
    "total_tokens": 8582395,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-aa5718937f67014aa",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ad84765e483a059ed",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ad84765e483a059ed, leído de su transcripción. claude-sonnet-5-5: entrada 62, escritura de caché 112391, lectura de caché 3562278, salida 30807. El total incluye la caché leída.",
    "input_tokens": 112453,
    "output_tokens": 30807,
    "total_tokens": 3705538,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ad84765e483a059ed",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 279 intervención(es) sobre el registro, 5 con fallo. 278 de 1117 mensajes tocaron el registro. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 297047579 tokens. Modelos: claude-opus-5-5 (1054 mensajes), claude-sonnet-5-5 (59 mensajes), claude-haiku-5-5 (4 mensajes); el registrado es el que más produjo. Incluye el gasto de 15 subagente(s). Sesión \"Revisión ejecuciones saiopencloud semana\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 3189868,
    "output_tokens": 761933,
    "total_tokens": 300999380,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b",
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T00:40:32.903Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Dónde vive el archivo de estado de la corrida que pide R-ORQ-001?\",\"eleccion\":\"Fuera de todo checkout, en ~/.valmen/corridas/<proyecto>-<JORNADA>.md, junto al machine-capacity.json de la máquina\",\"alternativas\":[\"en el checkout principal sin commitear\",\"en el scratchpad de la sesión\",\"en .valmen/journeys commiteado\"],\"criterio\":\"No ensucia el checkout principal (un archivo sin commitear frenó una integración) y una sesión nueva lo encuentra por nombre; el registro sigue siendo la fuente de verdad y el archivo solo la resume\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/assets/revision-corridas-saiopencloud-20261026-1101.md:95; .valmen/features/corrida-eficiente/spec/s3-orquestador/spec.md:8\",\"reversion\":\"Cambiar la ruta en skills/corrida-orquestada/referencias/relevo-y-retomar.md y su copia, y subir la versión\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T00:40:33.297Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Con qué brief va el subagente Sonnet de la verificación en el navegador (R-SUB-004), si journey brief no admite awaiting_user_tests?\",\"eleccion\":\"El orquestador escribe un brief de verificación en un archivo (ambiente, tickets y pantallas, rutas de captura, lo prohibido y el informe de 8 líneas) y anexa él la evidencia con add-evidence; no se agrega un comando nuevo\",\"alternativas\":[\"un comando nuevo journey brief --verify\",\"que el subagente anexe la evidencia en el principal\"],\"criterio\":\"Ticket DOCS sin código: la opción reversible es texto; un solo escritor del checkout principal obliga a que add-evidence lo corra el orquestador\",\"fuente\":\"DEL-20261101-001; packages/engine/src/journey-brief.ts:20-26; packages/engine/src/journey-brief.ts:245-246; skills/corrida-orquestada/SKILL.md:57\",\"reversion\":\"Quitar la receta de skills/corrida-orquestada/referencias/subagentes-por-fase.md y su copia\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T00:40:33.659Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"Al retomar un corte, ¿se integra un worktree en in_progress con código sin terminar?\",\"eleccion\":\"Se commitea WIP en su rama; se integra solo lo que está en un borde de fase (analyzed, planned, approved, awaiting_user_tests) y un in_progress sigue con un subagente nuevo de implementación en el mismo worktree\",\"alternativas\":[\"integrar todo lo que haya\",\"descartar los cambios sin commitear\"],\"criterio\":\"Conservadora y reversible: no pone la suite del principal en rojo ni pierde trabajo\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/spec/s7-corte/spec.md:39; skills/corrida-orquestada/SKILL.md:49\",\"reversion\":\"Cambiar el paso en skills/corrida-orquestada/referencias/relevo-y-retomar.md\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T00:40:34.029Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Sube la versión de la skill y cambia la aserción de tests/skill-corrida-orquestada.test.ts:57?\",\"eleccion\":\"Sí: 1.5.0 pasa a 1.6.0 y la aserción cambia a propósito, declarada en el plan\",\"alternativas\":[\"mantener 1.5.0 sin tocar la prueba\"],\"criterio\":\"Con la misma versión y otro contenido, derivaPublicada informa la copia del proyecto como editada a mano en vez de copia anterior\",\"fuente\":\"DEL-20261101-001; packages/adapter/src/skills.ts:594-597; tests/skill-corrida-orquestada.test.ts:57\",\"reversion\":\"Volver a 1.5.0 en SKILL.md, su copia y la prueba\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T00:43:23.583Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T00:54:40.788Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:2f33f33a0d53b312f2e153f695ad1b933876db3155777fda84fe774f9b9f9071\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T00:54:41.260Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan Andrade (fuente cli), plan sha256:2f33f33a0d53b312f2e153f695ad1b933876db3155777fda84fe774f9b9f9071."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T00:54:41.260Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T00:54:53.470Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T00:58:46.817Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T00:59:46.509Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T01:00:41.595Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":309,\"borradas\":17,\"total\":326,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"skills/corrida-orquestada/SKILL.md\",\"skills/corrida-orquestada/referencias/cierre.md\",\"skills/corrida-orquestada/referencias/decisiones-e-ids.md\",\"skills/corrida-orquestada/referencias/relevo-y-retomar.md\",\"skills/corrida-orquestada/referencias/subagentes-por-fase.md\",\"tests/skill-corrida-orquestada.test.ts\",\"tests/skill-corrida-relevo-retomar.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:13.542Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:12.663Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:13.261Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:47.027Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:51.478Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:51.840Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:52.218Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:52.440Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:52.694Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:52.941Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:20:28.287Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-01",
    "at": "2026-11-02T01:20:30.672Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  }
]
```
