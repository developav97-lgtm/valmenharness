---
schema_version: 2
id: IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109
title: El brief y la skill piden solo las pruebas del ticket y no repetir sin editar
type: IMPROVEMENT
module: ENGINE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-09
updated: 2026-11-09
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109

## Solicitud original

Parte del sprint: La suite del sprint queda como evidencia en sus tickets y el brief y la skill piden solo las pruebas puntuales, sin repetir sin editar.
- R-SPR-002: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola
- R-BRF-001: El brief de implementación DEBE pedir solo las pruebas puntuales del ticket
- R-BRF-002: El brief DEBE pedir no repetir una prueba sin haber editado
Depende de: FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109, FEATURE-ENGINE-E2E-POR-TICKET-DECLARADO-20261109.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola El brief de implementación DEBE pedir solo las pruebas puntuales del ticket El brief DEBE pedir no repetir una prueba sin haber editado
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-SPR-002: lo cubre FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109 (La jornada pide la suite y el E2E al cerrar el sprint y el E2E final de la feature)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el texto del brief de subagente que imprime `valmen journey brief` (`packages/engine/src/journey-brief.ts`), la skill `pruebas-unitarias` (dominio del brief según `.valmen/features/pruebas-por-nivel/spec/p4-brief/spec.md:3`) y la frase de la skill `corrida-orquestada` que fija cuándo corre la suite completa (la parte de texto de R-SPR-002 que el grafo asigna a este ticket, `.valmen/features/pruebas-por-nivel/tickets.yaml:81-84`; decisión D2 de `.valmen/features/pruebas-por-nivel/design.md:16-20`). Cubre R-BRF-001, R-BRF-002 y la parte de skill y brief de R-SPR-002. Queda fuera la cadencia del motor (el «Siguiente paso de la jornada» ya pide la suite al cerrar el sprint, `packages/engine/src/journey-next-step.ts:218` y `:380`, hecho en FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109), el reuso del gate (R-QAG-003, ya integrado en `packages/engine/src/gate.ts:956`) y la evidencia de la suite (FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109).
- Usuario o rol afectado: el subagente de implementación de una corrida orquestada, que recibe el brief como único contexto (`packages/engine/src/journey-brief.ts:1-7`); el orquestador, que sigue la skill `corrida-orquestada`; y el PO, que paga en tiempo las suites y las corridas repetidas (`.valmen/features/pruebas-por-nivel/feature.md`).
- Comportamiento actual: el brief no lista los comandos de prueba del ticket: en implementación trae los criterios en bruto, con sus anotaciones dentro (`journey-brief.ts:112-117`, `:192-199`). La única regla de pruebas es una prohibición fija, «No corras `npx vitest run` sin archivos … La suite completa la corre el orquestador al integrar» (`journey-brief.ts:355`), que nombra la suite de este repositorio aunque el proyecto declare otra en `full-suite-commands` (`packages/engine/src/suite-completa.ts:38-56`), no prohíbe correr un módulo o una app entera (`manage.py test ModInventory`) y no dice nada de repetir una prueba sin haber editado. La skill `corrida-orquestada` pide la suite «Tras integrar la ola» con `npx vitest run` (`skills/corrida-orquestada/SKILL.md:47-49`), y la skill `pruebas-unitarias` no dice qué se corre ni cuántas veces (`skills/pruebas-unitarias/SKILL.md:20-42`).
- Comportamiento esperado: el brief de implementación lista cada comando `test:` de los criterios del ticket, una vez; prohíbe la suite completa del proyecto (la de `full-suite-commands`) y el módulo o la app entera de esos comandos, porque es de la suite del sprint; pide no repetir un comando sin haber editado archivos, y dice que `qa-mechanical` reutiliza el recibo aprobado del mismo árbol; dice que la suite la corre el orquestador al cerrar el sprint. La skill `corrida-orquestada` dice «al cerrar el sprint» en lugar de «tras integrar la ola», y `pruebas-unitarias` pide solo las pruebas puntuales del ticket y no repetir sin editar.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el brief se arma con textos fijos y no lee los criterios ni la configuración de la suite. `prohibiciones()` (`packages/engine/src/journey-brief.ts:351-359`) recibe solo la raíz y el worktree, y su tercera línea (`:355`) escribe a mano `npx vitest run` y «al integrar». El traspaso de implementación copia la sección de criterios como texto (`:112-117`) sin extraer los comandos, aunque el extractor ya existe: `extractCriteriaSpecs` (`packages/gate/src/dynamic.ts:146`) devuelve `command` por criterio, y es el que usa `qa-mechanical`. La suite del proyecto ya se lee con `suiteCompletaDelProyecto` (`packages/engine/src/suite-completa.ts:38`), que lanza un error con un `config.yaml` inválido; el siguiente paso de la jornada lo captura y avisa (`packages/engine/src/journey-next-step.ts:378-392`). En las skills, la frase sale del catálogo `skills/corrida-orquestada/SKILL.md:49`, con copia idéntica en `.valmen/skills/corrida-orquestada/SKILL.md` (comprobado con `diff`, sin diferencias), que proyecta `valmen sync`.
- Hipótesis pendientes: ninguna que bloquee el plan. Cómo derivar «el módulo entero» de un comando del ticket se decide en el plan con una regla en código (prefijo de `test-commands` sin argumentos, y para una etiqueta con puntos como `ModInventory.tests.test_x`, el prefijo más su primer segmento) y se registra con `valmen agent-decision`; es reversible.
- Consumidores afectados: `valmen journey brief` (`packages/cli/src/commands.ts:4447-4485`, que llama a `armarBriefDeSubagente` y `renderBriefDeSubagente`); la skill `corrida-orquestada`, que manda a generar el brief (`commands.ts:3135`); los subagentes que lo reciben. Pruebas que leen esos textos: `tests/journey-brief.test.ts:180-184` (C28 exige «No corras `npx vitest run` sin archivos» y «solo los archivos de prueba del ticket»: se conserva sin editar si la línea nueva mantiene esas frases con la suite por defecto), `tests/skill-corrida-orquestada.test.ts:114-118` (C11 exige «Tras integrar la ola»: el pedido cambia a propósito ese comportamiento —R-SPR-002 y D2—, así que el plan debe declararlo antes de tocarla), `tests/skills-publicadas.test.ts:81-92` (versión del catálogo igual a la publicada), `tests/skills-catalogo-tope.test.ts` (tope `skill-budget: 6500`, `.valmen/config.yaml:41`; `corrida-orquestada` mide hoy 6330 bytes) y `tests/plantillas-compactas.test.ts:147-149` (cita la skill `pruebas-unitarias`).
- Archivos y flujo investigados: `packages/engine/src/journey-brief.ts` (armado `:88-143`, render `:146-236`, contrato `:337-349`, prohibiciones `:351-359`); `packages/gate/src/dynamic.ts:73-93` (`CriterionSpec`) y `:146-233` (`extractCriteriaSpecs`); `packages/engine/src/suite-completa.ts:1-56`; `packages/adapter/src/config.ts:1201-1218` (`full-suite-commands`, por defecto `npx vitest run`); `packages/engine/src/gate.ts:300` (`testCommands`) y `:956`, `:1176` (reuso R-QAG-003); `packages/engine/src/journey-next-step.ts:218`, `:380-390`; `skills/corrida-orquestada/SKILL.md:47-49`; `skills/pruebas-unitarias/SKILL.md:1-64`; `tests/helpers/ola.ts:34-100` (`crearEntornoOla`, `ticketEn`). Memoria consultada (`buscar_memoria`): sin antecedente del brief; aplica AP-013 (`.valmen/memory/aprendizajes.md:107`), cada « y » de un criterio cuenta como afirmación aparte, así que los criterios se escriben atómicos.
- Riesgos y compatibilidad: el brief es texto para un modelo, sin contrato de máquina; agregar líneas no rompe a ningún lector de código. El riesgo es que `suiteCompletaDelProyecto` lance con un `config.yaml` inválido y el brief deje de imprimirse: se mitiga capturándolo y nombrando la suite de forma genérica, como hace `journey-next-step.ts:378-392`. La skill `corrida-orquestada` queda cerca del tope (6330/6500 bytes): el texto nuevo debe sumar menos de 170 bytes. Cambiar una skill del catálogo exige subir su `version:` y proyectar con `valmen sync` para que `skills-publicadas` y `valmen sync --check` sigan en verde. Proyectos ya adoptados reciben la skill nueva solo al sincronizar.
- Impactos de sync, migración, Docker o despliegue: ninguno (no toca sincronización de datos, migraciones, contenedores ni despliegue; `valmen sync` aquí es la proyección de skills del harness).

## Plan

- Gate de plan y aprobación: gate `plan` con evaluador `cascade` (el plan toca código y su veredicto cierra `planned → approved`); la aprobación sale de la política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`) y la persona la ratifica con `valmen ratify` antes de cerrar, junto con D-001, D-002 y D-003. Modo: harness completo, porque el pedido viene de una feature descompuesta y toca el motor (`journey-brief.ts`) y dos skills del catálogo.
- Alcance y exclusiones: se tocan `packages/engine/src/journey-brief.ts`, `skills/pruebas-unitarias/SKILL.md`, `skills/corrida-orquestada/SKILL.md` y sus copias en `.valmen/skills/` (proyectadas con `valmen sync` desde el worktree), y la prueba existente `tests/skill-corrida-orquestada.test.ts:114-118` (C11, cambio declarado en el paso 6). Se crea `tests/brief-pruebas-puntuales.test.ts`. No se tocan `packages/gate/src/dynamic.ts` (el extractor ya existe), `suite-completa.ts`, `journey-next-step.ts`, `journey-wave.ts`, `gate.ts`, `packages/engine/src/index.ts` ni la evidencia `x-suite` (FEATURE-ENGINE-EVIDENCIA-SUITE-SPRINT-20261109).
- Pasos ordenados:
  1. Prueba primero: crear `tests/brief-pruebas-puntuales.test.ts` con `crearEntornoOla` y `ticketEn` (`tests/helpers/ola.ts`), reescribiendo la sección `## Criterios de aceptación` del ticket del fixture y su `.valmen/config.yaml` (`test-commands`, `full-suite-commands`). Una prueba parametrizada por regla: R-BRF-001 (C1, C2, C3), R-BRF-002 (C4, C5, C6), R-SPR-002 en el brief (C7) y en las skills (C8, C9), la skill `pruebas-unitarias` (C10, C11) y la configuración ilegible (C12). Correr `npx vitest run tests/brief-pruebas-puntuales.test.ts` y observar todo en rojo.
  2. `packages/engine/src/journey-brief.ts`: nueva función `pruebasPuntuales(criterios, permitidos)` que usa `extractCriteriaSpecs` de `@valmen/gate` sobre la sección de criterios y devuelve los comandos `test:` sin repetir, en orden, más las ampliaciones prohibidas de D-001 (el prefijo de `testCommands(root)` con el que empieza cada comando, sin argumentos; y con una etiqueta con puntos sin barra, el prefijo más su primer segmento). El campo nuevo `pruebasPuntuales` de `BriefDeSubagente` vale `null` fuera de `ESTADOS_CON_TRASPASO`. (C1, C2)
  3. `journey-brief.ts`, `renderBriefDeSubagente`: tras «Criterios de aceptación:», un bloque «Pruebas puntuales del ticket (las de sus criterios, una vez cada una):» con un comando por línea y la línea «No corras enteros: …» con las ampliaciones; si ningún criterio declara `test:`, una línea que lo dice. (C1, C2)
  4. `journey-brief.ts`, `prohibiciones(raiz, worktree, suite)`: la línea de `:355` pasa a nombrar los comandos de `suiteCompletaDelProyecto(raiz)` («No corras `<suite>` sin archivos ni el módulo o la app entera de un comando del ticket: corre solo los archivos de prueba del ticket, los comandos de sus criterios. La suite completa es del sprint: la corre el orquestador al cerrar el sprint.»), con el error capturado y la suite nombrada como «la suite completa del proyecto» (D-002). Se agrega la línea «No repitas un comando de prueba sin haber editado archivos desde su última corrida: no prueba nada nuevo, y `valmen gate qa-mechanical` reutiliza el recibo aprobado sobre el mismo árbol de código.» Con la suite por defecto la línea conserva las frases que exige C28 de `tests/journey-brief.test.ts:180-184`, que no se edita. (C3, C4, C5, C6, C7, C12)
  5. `skills/pruebas-unitarias/SKILL.md`: sección corta «Qué se corre» tras «Prueba primero»: solo las pruebas puntuales del ticket (los comandos de sus criterios), ni un módulo ni una app entera ni la suite completa, que es del sprint; no se repite un comando sin haber editado. `version: 1.2.0 → 1.3.0` (D-003). (C10, C11)
  6. `skills/corrida-orquestada/SKILL.md:49`: «**Tras integrar la ola**, el orquestador corre `npx vitest run`» pasa a «**Al cerrar el sprint**, cuando el «Siguiente paso de la jornada» la pide, el orquestador corre la suite del proyecto (`full-suite-commands`; por defecto `npx vitest run`)», conservando «una sola vez», con menos de 170 bytes añadidos para no pasar `skill-budget: 6500`. `version: 1.6.0 → 1.7.0` (D-003). Cambio declarado de una prueba existente: `tests/skill-corrida-orquestada.test.ts:115` pasa de `/Tras integrar la ola/` a `/Al cerrar el sprint/`, porque R-SPR-002 y la decisión D2 de `.valmen/features/pruebas-por-nivel/design.md:16-20` cambian a propósito esa frase; las aserciones de `:116-117` no cambian. (C8, C9)
  7. `valmen sync` desde el worktree para proyectar las dos skills a `.valmen/skills/`, y `valmen sync --check` en 0. (C15)
  8. Verde y regresión: `npx vitest run tests/brief-pruebas-puntuales.test.ts`, `npx vitest run tests/journey-brief.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-publicadas.test.ts tests/skills-catalogo-tope.test.ts tests/plantillas-compactas.test.ts tests/skill-referencias.test.ts tests/skills.test.ts` y `npx tsc --build tsconfig.build.json`. Una prueba existente en rojo, fuera de la declarada en el paso 6, no se edita: se detiene y se reporta en el ticket. (C13, C14)
- Impactos declarados: ninguno; el ticket no declara sincronización, migración ni contenedores.
- Tamaño previsto: unas 330 líneas (95 de producción —80 de `journey-brief.ts`, 15 de las dos skills— y 235 de pruebas), 15 criterios, contra `delivery-budget: 900`.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket en `journey-brief.ts`, las dos skills y las pruebas, y volver a correr `valmen sync` para reponer las copias de `.valmen/skills/`; no hay datos ni estado persistido que deshacer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-BRF-001): El brief de implementación lista cada comando `test:` de los criterios del ticket una sola vez.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C2 (R-BRF-001): Con un criterio `python manage.py test ModInventory.tests.test_x`, el brief prohíbe correr `python manage.py test ModInventory` entero.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C3 (R-BRF-001): El brief prohíbe correr los comandos de `full-suite-commands` del proyecto.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C4 (R-BRF-002): El brief pide no volver a correr un comando de prueba sin haber editado archivos desde su última corrida.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C5 (R-BRF-002): El brief dice que `qa-mechanical` reutiliza el recibo aprobado sobre el mismo árbol de código.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C6 (R-BRF-002): En un proyecto cuyo `full-suite-commands` no es vitest, el brief de un ticket con criterios `ng-test.sh` no nombra `npx vitest run`.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C7 (R-SPR-002): El brief dice que la suite completa la corre el orquestador al cerrar el sprint.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C8 (R-SPR-002): La skill `corrida-orquestada` pide la suite completa al cerrar el sprint.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C9 (R-SPR-002): La skill `corrida-orquestada` ya no pide la suite tras integrar cada ola.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C10 (R-BRF-001): La skill `pruebas-unitarias` pide correr solo las pruebas puntuales del ticket.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C11 (R-BRF-002): La skill `pruebas-unitarias` pide no repetir una prueba sin haber editado.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C12 (D-002): Con un `full-suite-commands` ilegible, el brief se imprime nombrando la suite completa del proyecto de forma genérica.
      <!-- test: npx vitest run tests/brief-pruebas-puntuales.test.ts -->
- [x] C13: Las siete pruebas existentes de regresión que leen el brief o el catálogo de skills siguen en verde.
      <!-- test: npx vitest run tests/journey-brief.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-publicadas.test.ts tests/skills-catalogo-tope.test.ts tests/plantillas-compactas.test.ts tests/skill-referencias.test.ts tests/skills.test.ts -->
- [x] C14: El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C15: La copia de las dos skills en `.valmen/skills/` queda igual al catálogo (`valmen sync --check` sale en 0).
      <!-- verify: manual -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "La suite del sprint S3 quedó en rojo",
    "status": "closed",
    "severity": "normal",
    "actual": "La suite completa del sprint S3 falló sobre commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "expected": "La suite completa del sprint S3 en verde",
    "evidence": [
      "EVIDENCE-001",
      "EVIDENCE-002"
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

Hecho según el plan: `packages/engine/src/journey-brief.ts` (`pruebasPuntualesDe`, campo `pruebasPuntuales`, bloque «Pruebas puntuales del ticket», prohibiciones con la suite del proyecto y la línea de no repetir), `skills/pruebas-unitarias/SKILL.md` (1.3.0, sección «Qué se corre»), `skills/corrida-orquestada/SKILL.md` (1.7.0, suite al cerrar el sprint; recortados ~110 B de frases redundantes para no pasar `skill-budget`), copias proyectadas con `valmen sync`.

Desviación a ratificar: `tests/skill-corrida-orquestada.test.ts` además de `:115` (declarado) cambia `:57` de `1\.6\.0` a `1\.7\.0`, consecuencia directa del bump de versión D-003.

## Pruebas

Directorio: la raíz del worktree (o del repositorio tras integrar). Sin requisitos de ambiente.

1. `npx vitest run tests/brief-pruebas-puntuales.test.ts` — esperado: 6 pruebas en verde (en rojo sin el cambio; observado antes de implementar).
2. `npx vitest run tests/journey-brief.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-publicadas.test.ts tests/skills-catalogo-tope.test.ts tests/plantillas-compactas.test.ts tests/skill-referencias.test.ts tests/skills.test.ts` — esperado: 7 archivos en verde.
3. `npx tsc --build tsconfig.build.json` — esperado: sin errores.
4. `valmen sync --check` — esperado: salida 0.

- Resultado del PO: Ratificar todo (Recomendado). Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S3 (x-suite) y E2E de sprint y de la feature (x-e2e) sobre la copia

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-09",
    "build_reference": "commit:1611c2c186bae076daf2d8d457ded67909599a8f",
    "environment": "checkout principal de ValmenHarness (main) y copia del repositorio para el E2E",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-09",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Ratificar todo (Recomendado)",
    "not_covered": []
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de pruebas-por-nivel en rojo: `npx vitest run`",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": "POINT-001"
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-09",
    "kind": "test",
    "description": "npx vitest run tests/skill-corrida-relevo-retomar.test.ts tests/skill-corrida-orquestada.test.ts tests/brief-pruebas-puntuales.test.ts: 61/61; C18 estaba en rojo en la suite del sprint S3 (abb6f2d6)",
    "reference": "commit:1da6a9f7bcf862dd5ca0874d918f490e123c7825",
    "point_id": "POINT-001"
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-09",
    "kind": "x-e2e",
    "description": ".valmen/features/pruebas-por-nivel/e2e/e2e-feature-20261109.md: E2E final de la feature en una copia de main con el CLI compilado, de punta a punta en una feature de prueba de dos sprints (comando único y globs de ng-test agrupados, reuseKey y reusedFrom con --force-reason, E2E por ticket declarado, suite de sprint en rojo con punto al causante y en verde que destraba, validaciones de --result, brief con pruebas puntuales, doctor con la suite completa y E2E final sin e2e-sprint); de abb6f2d6 a HEAD solo cambió tests/skill-corrida-relevo-retomar.test.ts",
    "reference": "commit:abb6f2d6297248d9acb1246b7b63e2511e86b81d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-09",
    "kind": "x-suite",
    "description": "Suite del sprint S3 de pruebas-por-nivel en verde: `npx vitest run` — 6029 en verde, 49 omitidas; 2 en rojo previos y ajenos a la feature (tests/qa-agent.test.ts y tests/qa-por-politica.test.ts: autorización de prueba vencida por fecha, D-003), registrados por decisión del PO en un BUGFIX aparte",
    "reference": "commit:0d9efd1a8d6877dd3f0231c48991d409aed4f808",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-09",
    "kind": "automated-test",
    "description": "pruebas del ticket en su worktree, qa-mechanical APPROVE; suite completa del sprint S3 (x-suite) y E2E de la feature (x-e2e) sobre la copia",
    "reference": "worktree:sha256:172cd3024afe7d3ce589b9b61e6455106329a4cfa7b59c6327df05aba683cf1b",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/journey-brief.ts",
      "skills/corrida-orquestada/SKILL.md",
      "skills/pruebas-unitarias/SKILL.md",
      "tests/brief-pruebas-puntuales.test.ts",
      "tests/skill-corrida-orquestada.test.ts",
      "tests/skill-corrida-relevo-retomar.test.ts"
    ]
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-09",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Ratificar todo (Recomendado)"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-09",
    "technical_summary": "packages/engine/src/journey-brief.ts lista las pruebas test: del ticket y las ampliaciones que no se corren; skills pruebas-unitarias 1.3.0 y corrida-orquestada 1.7.0 (POINT-001: C18 de skill-corrida-relevo-retomar a 1.7.0)",
    "functional_summary": "El brief del subagente pide solo las pruebas del ticket y no repetir sin editar",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Cambia las skills proyectadas: requiere valmen sync en los proyectos"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente-implementacion-sonnet-5-5",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac18ca6f87cd288b0",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac18ca6f87cd288b0, leído de su transcripción. claude-opus-5-5: entrada 102, escritura de caché 116549, lectura de caché 5576418, salida 32674. El total incluye la caché leída. subagente opus de la fase analisis-plan en la corrida JOR-20261109",
    "input_tokens": 116651,
    "output_tokens": 32674,
    "total_tokens": 5725743,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-ac18ca6f87cd288b0",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-09",
    "session_reference": "5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a6442bd660bb9e6b2",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a6442bd660bb9e6b2, leído de su transcripción. claude-sonnet-5-5: entrada 62, escritura de caché 87572, lectura de caché 3078699, salida 16728. El total incluye la caché leída. subagente sonnet de la fase implementacion en la corrida JOR-20261109",
    "input_tokens": 87634,
    "output_tokens": 16728,
    "total_tokens": 3183061,
    "estimated_cost_usd": null,
    "source": "claude:5b9062fe-d636-4162-a3dd-9f2e52749377/agent-a6442bd660bb9e6b2",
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
    "date": "2026-11-09",
    "at": "2026-11-09T05:06:45.966Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-09",
    "at": "2026-11-09T06:08:13.747Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-09",
    "at": "2026-11-09T06:09:31.014Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo nombra el brief el módulo o la app entera que prohíbe correr?\",\"eleccion\":\"Por cada comando test: del ticket, el prefijo de test-commands con el que empieza, sin argumentos; y si el primer argumento tras el prefijo es una etiqueta con puntos sin barra (ModInventory.tests.test_x), además el prefijo con su primer segmento (ModInventory)\",\"alternativas\":[\"una frase genérica sin comandos\",\"inferir el módulo por la ruta del archivo de prueba\"],\"criterio\":\"El escenario de R-BRF-001 exige nombrar manage.py test ModInventory; la regla es determinista, sale de test-commands del proyecto y no adivina rutas\",\"fuente\":\".valmen/features/pruebas-por-nivel/spec/p4-brief/spec.md:10-13; packages/engine/src/gate.ts:300; packages/engine/src/suite-completa.ts:22-36\",\"reversion\":\"Revertir la función de ampliaciones en journey-brief.ts y dejar la frase genérica\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-09",
    "at": "2026-11-09T06:09:31.450Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué hace el brief si full-suite-commands no se puede leer?\",\"eleccion\":\"Captura el error y nombra la suite de forma genérica («la suite completa del proyecto»), sin dejar de imprimir el brief\",\"alternativas\":[\"fallar el brief\",\"usar npx vitest run\"],\"criterio\":\"Conservador: el brief es el único contexto del subagente y no debe caerse por la configuración; mismo patrón que el siguiente paso de la jornada\",\"fuente\":\"packages/engine/src/journey-next-step.ts:378-392\",\"reversion\":\"Dejar que el error se propague\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-09",
    "at": "2026-11-09T06:09:31.832Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Se sube la versión de las skills del catálogo que cambian?\",\"eleccion\":\"Sí: pruebas-unitarias 1.2.0→1.3.0 y corrida-orquestada 1.6.0→1.7.0, proyectadas con valmen sync\",\"alternativas\":[\"dejar la versión\"],\"criterio\":\"skills-publicadas compara la versión del catálogo con la publicada y la deriva se nombra por versión; es la convención de los commits previos\",\"fuente\":\"tests/skills-publicadas.test.ts:81-92; git log skills/corrida-orquestada/SKILL.md (efbb52c1)\",\"reversion\":\"Revertir el frontmatter y volver a correr valmen sync\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-09",
    "at": "2026-11-09T06:10:56.140Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-09",
    "at": "2026-11-09T06:13:31.824Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:cde24c0ce0c58f05d5736d13ade2d6149125663792146331721e42f182a8b828\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261109-IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109-plan-1\",\"receiptStateHash\":\"sha256:8b667ba7fcbbec6145050c9dc7306ba4aa742694e04df89d553d92612aa5dc6a\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-09",
    "at": "2026-11-09T06:13:32.266Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:cde24c0ce0c58f05d5736d13ade2d6149125663792146331721e42f182a8b828."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-09",
    "at": "2026-11-09T06:13:32.266Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-09",
    "at": "2026-11-09T06:16:11.009Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-09",
    "at": "2026-11-09T06:16:43.344Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-09",
    "at": "2026-11-09T06:16:44.156Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-09",
    "at": "2026-11-09T06:17:16.462Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Se acepta el cambio de tests/skill-corrida-orquestada.test.ts:57 (versión esperada 1.6.0 → 1.7.0) que el plan aprobado no declaraba?\",\"eleccion\":\"Aceptarlo y dejarlo a ratificar: es consecuencia directa de D-003 (subir la versión de la skill) y la aserción conserva su sentido\",\"alternativas\":[\"Revertir la subida de versión de la skill; devolver el ticket a changes_requested para declararlo en el plan\"],\"criterio\":\"La prueba comprueba la versión vigente de la skill; D-003 del plan aprobado sube esa versión a 1.7.0, así que la línea :57 cambia a propósito con ella. plan-amend no aplica: el ticket ya está en awaiting_user_tests\",\"fuente\":\"DEL-20261109-001; tests/skill-corrida-orquestada.test.ts:57; skills/corrida-orquestada/SKILL.md\",\"reversion\":\"Devolver el ticket a changes_requested y revertir la versión a 1.6.0 junto con la línea :57\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-09",
    "at": "2026-11-09T06:17:17.371Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":208,\"borradas\":13,\"total\":221,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/engine/src/journey-brief.ts\",\"skills/corrida-orquestada/SKILL.md\",\"skills/pruebas-unitarias/SKILL.md\",\"tests/brief-pruebas-puntuales.test.ts\",\"tests/skill-corrida-orquestada.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-09",
    "at": "2026-11-09T06:20:21.856Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-09",
    "at": "2026-11-09T06:20:22.086Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-09",
    "at": "2026-11-09T06:21:08.165Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Cómo se corrige POINT-001 (suite de S3 en rojo: tests/skill-corrida-relevo-retomar.test.ts C18 espera version 1.6.0)?\",\"eleccion\":\"Actualizar la versión esperada de C18 a 1.7.0, igual que D-004: la subida de versión es D-003 del plan aprobado y la aserción conserva su sentido\",\"alternativas\":[\"Revertir la subida de versión de corrida-orquestada; devolver el ticket a changes_requested\"],\"criterio\":\"C18 comprueba la versión vigente de skills/corrida-orquestada/SKILL.md, que D-003 sube a 1.7.0 a propósito; la prueba estaba fuera del conjunto de regresión del subagente y solo la vio la suite del sprint\",\"fuente\":\"DEL-20261109-001; tests/skill-corrida-relevo-retomar.test.ts:191; skills/corrida-orquestada/SKILL.md:4\",\"reversion\":\"Revertir esta línea y la versión de la skill a 1.6.0, con D-004\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-09",
    "at": "2026-11-09T06:21:08.875Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-09",
    "at": "2026-11-09T06:21:09.703Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":2,\"borradas\":2,\"total\":4,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"tests/skill-corrida-relevo-retomar.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-09",
    "at": "2026-11-09T06:24:39.823Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:05.682Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-09",
    "at": "2026-11-09T06:25:06.204Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:04.038Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-09",
    "at": "2026-11-09T06:34:26.750Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"EVENT-007\",\"D-004\",\"D-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-09",
    "at": "2026-11-09T06:35:12.850Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-09",
    "at": "2026-11-09T06:39:51.441Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-09",
    "at": "2026-11-09T06:39:51.857Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-09",
    "at": "2026-11-09T06:39:52.270Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:23.277Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:30.270Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:30.654Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:31.038Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:31.426Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:31.814Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:34.045Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-09",
    "at": "2026-11-09T06:40:34.506Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
