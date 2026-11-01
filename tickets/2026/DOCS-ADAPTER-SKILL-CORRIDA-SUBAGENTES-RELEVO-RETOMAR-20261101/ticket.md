---
schema_version: 2
id: DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101
title: Skill de corrida con subagente por fase, relevo, sesión por feature y retomar
type: DOCS
module: ADAPTER
workflow_status: intake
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
  }
]
```
