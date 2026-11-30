---
schema_version: 2
id: FEATURE-WEB-BARRA-MOVIL-MAS-20261129
title: Barra inferior móvil con cuatro entradas y un Más que abre una hoja de opciones
type: FEATURE
module: WEB
workflow_status: intake
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-WEB-BARRA-MOVIL-MAS-20261129

## Solicitud original

Pedido del PO del 2026-11-29, desde el iPhone: «el menú inferior queda totalmente abajo y como me toca hacer scroll para ver todas las opciones y la barra inferior del iPhone también queda ahí, cuando voy a arrastrar el scroll vertical a veces se me cambia la aplicación ... solo mostramos las 4 principales que serían inicio, tickets, feature y corridas y ya un más opciones y que nos abra como el menú estilo SaiCloud». Hoy, a menos de 768 px, la barra .lateral nav de packages/server/web/index.html tiene 11 entradas que se desplazan en horizontal (FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129, POINT-002), pegadas al borde inferior, donde el gesto de inicio del iPhone cambia de aplicación. Se pide: en el celular, la barra con cinco entradas fijas, sin desplazamiento horizontal: Inicio, Tickets, Features, Corrida (#/resumen) y Más. Más abre una hoja inferior con el resto de las vistas del menú, en lista con icono, nombre y chevron, como en los pantallazos de SaiCloud del PO (.valmen/features/vista-corrida/assets/). La barra debe quedar despegada del indicador de inicio con env(safe-area-inset-bottom) y altura táctil suficiente. Los contadores (badges) se conservan. En escritorio no cambia nada. Cambia a propósito las pruebas de la barra desplazable (tests/vista-resumen-corrida.test.ts, POINT-002) y, si aplica, tests/menu-grupos.test.ts: el plan debe declararlo.

### Referencias de diseño

Adjuntos de la feature (ningún requisito de este ticket cita uno en particular). Se construye y se valida contra el original, no contra el texto de la spec:
- `.valmen/features/vista-corrida/assets/referencia-mapa-agentes.jpg` — Pantallazo de referencia del PO (2026-11-29) para FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129: mapa de agentes con orquestador, herramientas y subagentes (sha256 56c7c90995ec…)
- `.valmen/features/vista-corrida/assets/referencia-saicloud-tablero.png` — Pantallazo de SaiCloud del PO (2026-11-29), referencia de barra inferior con Más y hoja de opciones para FEATURE-WEB-BARRA-MOVIL-MAS-20261129 (sha256 b9f936a942e2…)
- `.valmen/features/vista-corrida/assets/referencia-saicloud-menu-mas.png` — Pantallazo de SaiCloud del PO (2026-11-29), referencia de barra inferior con Más y hoja de opciones para FEATURE-WEB-BARRA-MOVIL-MAS-20261129 (sha256 7cea1b0ce28d…)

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

- [ ]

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
    "date": "2026-11-29",
    "at": "2026-11-30T00:00:54.582Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T00:00:56.109Z",
    "action": "design-references-updated",
    "actor": "cli",
    "details": "Referencias de diseño actualizadas: .valmen/features/vista-corrida/assets/referencia-mapa-agentes.jpg, .valmen/features/vista-corrida/assets/referencia-saicloud-tablero.png."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T00:00:56.898Z",
    "action": "design-references-updated",
    "actor": "cli",
    "details": "Referencias de diseño actualizadas: .valmen/features/vista-corrida/assets/referencia-mapa-agentes.jpg, .valmen/features/vista-corrida/assets/referencia-saicloud-tablero.png, .valmen/features/vista-corrida/assets/referencia-saicloud-menu-mas.png."
  }
]
```
