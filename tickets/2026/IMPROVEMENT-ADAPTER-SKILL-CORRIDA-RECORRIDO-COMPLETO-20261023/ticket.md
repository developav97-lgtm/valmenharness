---
schema_version: 2
id: IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023
title: Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto
type: IMPROVEMENT
module: ADAPTER
workflow_status: intake
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-10-23
updated: 2026-10-23
related_ticket: null
target_release: null
released_in: null
---

# IMPROVEMENT-ADAPTER-SKILL-CORRIDA-RECORRIDO-COMPLETO-20261023

## Solicitud original

Parte del sprint: La skill corrida-orquestada con el recorrido completo por defecto. Delegación registrada, decisiones sin preguntar, preguntas en lote, E2E, cierre, parte y limpieza, ids de AP y ADR, y reporte entregado sin preguntar por el commit.
- R-COR-001: La corrida DEBE registrar la delegación con la frase del pedido
- R-COR-002: La corrida NO DEBE preguntar al PO lo que el agente puede validar
- R-COR-003: La corrida DEBE detenerse solo ante lo que es de una persona, y en lote
- R-COR-004: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets
- R-COR-005: La corrida DEBE cerrar la feature
- R-COR-006: La corrida NO DEBE terminar un turno preguntando por commit o integración
- R-COR-008: La corrida DEBE entregar el reporte del motor al terminar
- R-LIM-004: El paso Cerrar de la skill DEBE correr el parte y la vista previa de limpieza
- R-DIM-002: El orquestador DEBE asignar los ids de AP y ADR de la corrida
Depende de: FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023, FEATURE-ENGINE-JORNADA-FECHA-LOCAL-HEREDADOS-20261023, FEATURE-ENGINE-TOPE-TAMANO-DESCOMPOSICION-20261023, FEATURE-ENGINE-EVENTO-JORNADA-CERRADA-20261023.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La corrida DEBE registrar la delegación con la frase del pedido La corrida NO DEBE preguntar al PO lo que el agente puede validar La corrida DEBE detenerse solo ante lo que es de una persona, y en lote La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets La corrida DEBE cerrar la feature La corrida NO DEBE terminar un turno preguntando por commit o integración La corrida DEBE entregar el reporte del motor al terminar El paso Cerrar de la skill DEBE correr el parte y la vista previa de limpieza El orquestador DEBE asignar los ids de AP y ADR de la corrida
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Fuera de alcance

Lo que el grafo asignó a otros tickets y este no hace:
- R-COR-004: lo cubre FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023 (Siguiente paso de la jornada exige E2E, cierre de feature y reporte)
- R-COR-005: lo cubre FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023 (Siguiente paso de la jornada exige E2E, cierre de feature y reporte)

### Referencias de diseño

Adjuntos que cita la spec del dominio de este ticket (ningún requisito suyo cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/corrida-autonoma/assets/revision-corridas-saiopencloud-20261019-23.md` — Revisión de las corridas orquestadas de SaiOpenCloud del 19 al 23-oct-2026 que origina la feature (sha256 57643c3ec95b…)

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
- ¿La frase del PO al pedir la corrida puede aprobar los planes SECURITY y el despliegue a dev de esa corrida, como pasó en llaves-de-acceso (`approve-plan --quote` y `git push` con autorización en la sesión)? Conservador mientras no se decida: no los cubre; el orquestador los junta en una sola AskUserQuestion al empezar y otra al final (R-COR-003), y `SKILL.md:40` y `:60` quedan como están.
- ¿Un despliegue a dev cuenta como «despliegue» para la elegibilidad (`packages/engine/src/approval-eligibility.ts:131-136`)? Conservador: sigue contando hasta que el PO decida; cambiarlo es otro ticket, porque toca la autoridad de aprobación.

## Descripción funcional

- Alcance:
- Usuario o rol afectado:
- Comportamiento actual:
- Comportamiento esperado:

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
- Hipótesis pendientes:
- Consumidores afectados:
- Archivos y flujo investigados:
- Riesgos y compatibilidad:
- Impactos de sync, migración, Docker o despliegue:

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

- [ ] R-COR-001: La corrida DEBE registrar la delegación con la frase del pedido
- [ ] R-COR-002: La corrida NO DEBE preguntar al PO lo que el agente puede validar
- [ ] R-COR-003: La corrida DEBE detenerse solo ante lo que es de una persona, y en lote
- [ ] R-COR-004: La corrida DEBE probar la feature de punta a punta antes de cerrar sus tickets (solo la parte de «Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto»; el resto lo cubre FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023)
- [ ] R-COR-005: La corrida DEBE cerrar la feature (solo la parte de «Skill corrida-orquestada con recorrido completo, cierre y reporte por defecto»; el resto lo cubre FEATURE-ENGINE-SIGUIENTE-PASO-E2E-CIERRE-FEATURE-20261023)
- [ ] R-COR-006: La corrida NO DEBE terminar un turno preguntando por commit o integración
- [ ] R-COR-008: La corrida DEBE entregar el reporte del motor al terminar
- [ ] R-LIM-004: El paso Cerrar de la skill DEBE correr el parte y la vista previa de limpieza
- [ ] R-DIM-002: El orquestador DEBE asignar los ids de AP y ADR de la corrida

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
    "date": "2026-10-23",
    "at": "2026-10-23T22:43:27.734Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  }
]
```
