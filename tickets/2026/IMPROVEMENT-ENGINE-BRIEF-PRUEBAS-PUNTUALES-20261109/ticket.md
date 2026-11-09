---
schema_version: 2
id: IMPROVEMENT-ENGINE-BRIEF-PRUEBAS-PUNTUALES-20261109
title: El brief y la skill piden solo las pruebas del ticket y no repetir sin editar
type: IMPROVEMENT
module: ENGINE
workflow_status: analyzed
qa_status: pending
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

- [ ] R-SPR-002: La suite completa DEBE pedirse al cerrar cada sprint, no tras cada ola (solo la parte de «El brief y la skill piden solo las pruebas del ticket y no repetir sin editar»; el resto lo cubre FEATURE-ENGINE-CADENCIA-SUITE-E2E-SPRINT-20261109)
- [ ] R-BRF-001: El brief de implementación DEBE pedir solo las pruebas puntuales del ticket
- [ ] R-BRF-002: El brief DEBE pedir no repetir una prueba sin haber editado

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
  }
]
```
