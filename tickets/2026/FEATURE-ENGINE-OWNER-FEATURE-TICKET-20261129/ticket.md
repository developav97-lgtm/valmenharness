---
schema_version: 2
id: FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129
title: Campo owner en features y tickets tomado del mapa modules o de whoami
type: FEATURE
module: ENGINE
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-12-10
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129

## Solicitud original

Parte del sprint: Dueño e ids sin choques. Features y tickets aceptan owner, tomado del mapa modules o de whoami, y las lecciones y jornadas nuevas llevan la persona en el id. Los ids ya escritos se siguen leyendo igual.
- R-OWN-002: Features y tickets DEBEN aceptar un campo `owner`, y al crearlos DEBERÍA tomarse del mapa de módulos o de `whoami`
Depende de: FEATURE-CLI-WHOAMI-ATRIBUCION-20261129.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Features y tickets DEBEN aceptar un campo `owner`, y al crearlos DEBERÍA tomarse del mapa de módulos o de `whoami`
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el frontmatter de tickets (`ticket.md`) y de features (`feature.md`) acepta un campo opcional `owner` (slug de persona); al crear un ticket o una feature, el motor lo calcula del mapa `modules:` de `.valmen/config.yaml` (dueño del módulo) y, si el módulo no tiene dueño, de `valmen whoami`. Los ids de lecciones y jornadas con persona son otro ticket del sprint y no entran aquí.
- Usuario o rol afectado: cada desarrollador de un monorepo compartido (varias personas) y el PO que quiere saber quién responde de un ticket o feature.
- Comportamiento actual: el parser exige exactamente 18 claves del ticket en orden (`packages/core/src/parser.ts:99-104`) y 6 claves de feature (`packages/core/src/feature.ts:75-82,114-124`); un `owner` colado hace fallar la lectura. `config.yaml` no tiene `modules:` (solo `people:`, `packages/adapter/src/config.ts:109`).
- Comportamiento esperado: un ticket o feature con `owner: <slug>` se lee y valida; sin `owner` se lee como hoy (dueño vacío). Al crear, `owner` = dueño de `modules[<módulo>]` si existe, si no `whoami`, si tampoco hay identidad no se escribe la línea. R-OWN-002 (`.valmen/features/multi-desarrollador/spec/m1-identidad/spec.md:18-31`).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el campo no existe en el contrato. (1) `FRONTMATTER_FIELDS` fija 18 claves (`packages/core/src/contract.ts:16-35`) y `parseFrontmatter` compara la tupla completa, longitud y orden (`packages/core/src/parser.ts:99-104`): un ticket con `owner` se rechaza. (2) `FEATURE_FRONTMATTER_FIELDS` son 6 y `parseFeatureFrontmatter` rechaza cualquier clave ajena y exige todas (`packages/core/src/feature.ts:75-82,114-130`). (3) Los creadores escriben una lista fija de campos: `createTicket` (`packages/engine/src/create.ts:151-171`, usa `replaceFrontmatterField`, que solo reemplaza claves existentes, `packages/core/src/edit.ts:30-57`) y `createFeature` (`packages/engine/src/features.ts:209-243`). (4) El mapa de dueños no existe: `readPeople` es lo único parecido (`packages/adapter/src/config.ts:109-120`) y la identidad la resuelve `resolverIdentidad` en el CLI (`packages/cli/src/identidad.ts:66-80`), paquete del que el motor no puede depender.
- Hipótesis pendientes: (a) lugar de `owner`: se propone después de `released_in` como 19.ª clave opcional, para que el orden del esquema 1/2 de los 18 no cambie; la alternativa (insertarlo en medio) rompería los tickets existentes. (b) Una clave `modules:` con valor persona: `modules: {ventas: luis}`; la coincidencia con el módulo del ticket (`[A-Z0-9]+`) se hace sin distinguir mayúsculas. Ambas se registran como decisión del agente en el plan.
- Consumidores afectados: `parseFrontmatter` y su tipo `Record<FrontmatterField,string>` (usado por `packages/cli/src/commands.ts:527-531`, `delegation.ts`, `ceremony.ts`, `packages/engine/src/manifest.ts:154`, `index-file.ts`); `validateDocument` (`packages/core/src/validate.ts`); `migrate.ts` (reescribe frontmatter con `replaceFrontmatterFields`); `parseFeatureFrontmatter` y `readFeature/listFeatures` (`packages/engine/src/features.ts:132-205`); creadores: `valmen create` (`packages/cli/src/main.ts:1164`), `crear_ticket` (`packages/mcp/src/tools.ts:2875`), `materialize` (`packages/engine/src/materialize.ts:663`), `feature new` (`packages/cli/src/features.ts:339`); test de equivalencia con la referencia (`tests/equivalence-parser.test.ts:72`, desactivado por defecto) y `tests/feature-contract.test.ts`.
- Archivos y flujo investigados: contract.ts, parser.ts, validate.ts:560-640, edit.ts, template.ts, feature.ts, create.ts, features.ts, materialize.ts:645-690, cli/identidad.ts, adapter/config.ts:95-120, spec m1-identidad. Memoria (`buscar_memoria`): sin precedente del campo; lo más cercano, AP-013 (cada « y » de un criterio cuenta como afirmación aparte), que se respeta al redactar los criterios.
- Riesgos y compatibilidad: leer tickets sin `owner` no cambia (las 18 claves siguen siendo válidas); un ticket CON `owner` no lo leería una versión vieja del harness, de modo que solo se escribe cuando hay dueño y no se sube `schema_version`. El orden de claves del esquema se conserva y `owner` solo puede ir al final. Un valor de `owner` debe ser un slug seguro (`[a-z0-9][a-z0-9._-]*`) para no romper el escalar plain. `modules:` inválido (valor no texto o vacío) falla, igual que `people:`, para no atribuir a otra persona. Los tickets existentes no se migran ni se reescriben.
- Impactos de sync, migración, Docker o despliegue: ninguno — cambio de contrato local del registro, sin sincronización de datos, migración de tickets existentes, contenedores ni despliegue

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

- [ ] R-OWN-002: Features y tickets DEBEN aceptar un campo `owner`, y al crearlos DEBERÍA tomarse del mapa de módulos o de `whoami`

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
    "at": "2026-11-29T15:55:38.934Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:37:24.488Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
