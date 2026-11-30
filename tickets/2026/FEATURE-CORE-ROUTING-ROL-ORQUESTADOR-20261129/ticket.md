---
schema_version: 2
id: FEATURE-CORE-ROUTING-ROL-ORQUESTADOR-20261129
title: Routing con orquestador en Sonnet 5.5 y Opus 5.5 solo para SYNC, SECURITY y cierre
type: FEATURE
module: CORE
workflow_status: analyzed
qa_status: pending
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

# FEATURE-CORE-ROUTING-ROL-ORQUESTADOR-20261129

## Solicitud original

Parte del sprint: Lo que se apoya en el primer tramo. El perfil de subagente sin herramientas de navegador (con revisión humana aparte), valmen contexto --aplicar que archiva sin borrar, y el rol del orquestador en routing.yaml citado en el brief.
- R-ROL-001: El routing DEBE declarar el rol del orquestador de tramo en Sonnet 5.5 por defecto
- R-ROL-002: Opus 5.5 DEBE quedar solo para el análisis de tickets SYNC o SECURITY y la revisión final
Depende de: FEATURE-ENGINE-BRIEF-PREFIJO-ESTABLE-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El routing DEBE declarar el rol del orquestador de tramo en Sonnet 5.5 por defecto Opus 5.5 DEBE quedar solo para el análisis de tickets SYNC o SECURITY y la revisión final
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el routing por defecto del perfil `claude-code-completo` y el brief del tramo (`valmen journey relevo --leer`).
- Usuario o rol afectado: el orquestador de tramo y el PO, que paga el consumo de cada fase.
- Comportamiento actual: el perfil manda `agent-analysis` y `agent-plan` a Opus 5.5 para todo tipo de ticket (`packages/adapter/src/routing.ts:523-526`); el brief del tramo no dice con qué modelo corre el orquestador (`packages/engine/src/journey-relevo.ts:450-497`); el modelo del orquestador solo se compara con el de la sesión en `journey next --wave` (`packages/cli/src/commands.ts:4487-4497`).
- Comportamiento esperado: el rol `orchestrator` queda en `claude-sonnet-5-5` y el brief del tramo lo cita; Opus 5.5 queda solo para el análisis de SYNC y SECURITY y para la revisión final (rol `reviewer`); análisis de otros tipos, plan, implementación y verificación van en Sonnet 5.5 (o Haiku en verificación, como hoy).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): (1) el perfil incorporado fija Opus en `agent-analysis` y `agent-plan` sin distinguir tipo (`packages/adapter/src/routing.ts:523-526`); (2) la excepción por tipo solo existe en `routing.yaml` del proyecto: `resolveRouting` lee `routing.porTipo` (`routing.ts:1057-1058`) y el perfil (`PerfilDeModelos`, `routing.ts:466-472`) no tiene `porTipo`, así que un default Opus solo para SYNC/SECURITY no es expresable hoy; (3) `orchestrator` ya es `claude-sonnet-5-5` en el perfil (`routing.ts:522`), pero `renderBriefDelTramo` no lo cita (`journey-relevo.ts:450`) y `leerRelevo` no resuelve el routing (`journey-relevo.ts:493-526`); (4) `reviewer` sale del preset balanced (`routing.ts:490-497`), no del perfil, y no es Opus.
- Hipótesis pendientes: (a) con `reviewer` en Opus, `modeloDelRevisor` (`routing.ts:1528-1558`) rechaza revisar un análisis SYNC producido por Opus (mismo modelo): falla del lado seguro con mensaje, SYNC/SECURITY igual son de revisión humana; (b) `.valmen/routing.yaml` de este repo fija `reviewer` en Sonnet medio y gana al perfil: no se toca, es decisión del proyecto; (c) las pruebas existentes que asumen Opus en análisis/plan del perfil (`tests/routing.test.ts:988`, `tests/vista-cambiar-perfil.test.ts:202`) cambian a propósito y el plan lo declara.
- Consumidores afectados: `fasesDeSesion` y el brief por fase (`routing.ts:1356`, `packages/engine/src/journey-brief.ts`), `despachoDeFase`/`modeloDeFase` (`routing.ts:1166,1224`), `valmen routing show` y las vistas Modelos/Agentes que listan rutas, `valmen gate code-review` y `review-agent` (`packages/engine/src/code-review.ts:428`), `avisoDelOrquestador` (`commands.ts:4487`). Perfiles `codex-completo`, `opencode-go` y los del proyecto: sin cambio.
- Archivos y flujo investigados: `packages/adapter/src/routing.ts` (ROLES 85-185, PERFILES_INCORPORADOS 513-566, parsePerfiles 653, resolveRouting 1050, rutasDelProyecto 1627, modeloDelRevisor 1528), `packages/engine/src/journey-relevo.ts` (renderBriefDelTramo, leerRelevo), `packages/cli/src/commands.ts:4487,4741`, `.valmen/routing.yaml`, `.valmen/profiles.yaml`, `tests/routing-por-tipo.test.ts`. Memoria (`buscar_memoria`): FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113 creó `por-tipo:` y el aviso del orquestador; sin causa raíz previa de este síntoma.
- Riesgos y compatibilidad: un `por-tipo:` del proyecto y un `roles:` del proyecto siguen ganando al perfil (el proyecto sobrescribe, como pide la spec); perfiles del proyecto sin `porTipo` se leen igual (campo opcional); `renderPerfiles` no cambia el formato de los perfiles de proyecto. El perfil incorporado cambia de modelo: más barato, riesgo de menor calidad de plan, reversible revirtiendo el perfil.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin sync, migración, contenedores ni despliegue; solo código del adaptador y del motor del harness)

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

- [ ] R-ROL-001: El routing DEBE declarar el rol del orquestador de tramo en Sonnet 5.5 por defecto
- [ ] R-ROL-002: Opus 5.5 DEBE quedar solo para el análisis de tickets SYNC o SECURITY y la revisión final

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

### Aprobaciones del agente

- 2026-11-30 · compuerta analysis · etapa análisis · recibo GR-20261130-FEATURE-CORE-ROUTING-ROL-ORQUESTADOR-20261129-analysis-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE, sin proposiciones en duda
  - en duda: ninguna
  - autorización: POLITICA-POR-DEFECTO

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
    "date": "2026-11-29",
    "at": "2026-11-29T15:54:10.753Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-30",
    "at": "2026-11-30T13:29:40.084Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-30",
    "at": "2026-11-30T13:31:01.389Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"Que rol es la revision final con Opus 5.5\",\"eleccion\":\"El rol reviewer del perfil claude-code-completo en claude-opus-5-5 high\",\"alternativas\":[],\"criterio\":\"reviewer ya consume valmen gate code-review y review-agent; no se crea un rol nuevo\",\"fuente\":\"packages/adapter/src/routing.ts:1528\",\"reversion\":\"Quitar reviewer del perfil: vuelve al preset balanced\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-30",
    "at": "2026-11-30T13:31:01.949Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"Donde vive el default Opus para SYNC y SECURITY\",\"eleccion\":\"Campo opcional porTipo en PerfilDeModelos, con el proyecto ganando sobre el perfil\",\"alternativas\":[],\"criterio\":\"por-tipo solo existe en routing.yaml del proyecto; el default debe venir en el perfil incorporado sin tocar routing.yaml\",\"fuente\":\"packages/adapter/src/routing.ts:1057\",\"reversion\":\"Quitar porTipo del perfil incorporado\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-30",
    "at": "2026-11-30T13:31:04.095Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261130-FEATURE-CORE-ROUTING-ROL-ORQUESTADOR-20261129-analysis-1\",\"receiptStateHash\":\"sha256:3cbfc0653b9f4146be4d9007f3f34667bb2d8bb3e15915e6d4a70176ed891f41\"}"
  }
]
```
