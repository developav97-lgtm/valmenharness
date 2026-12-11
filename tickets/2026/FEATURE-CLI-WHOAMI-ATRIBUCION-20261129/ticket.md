---
schema_version: 2
id: FEATURE-CLI-WHOAMI-ATRIBUCION-20261129
title: valmen whoami desde git y atribución de autorizaciones a esa persona
type: FEATURE
module: CLI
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

# FEATURE-CLI-WHOAMI-ATRIBUCION-20261129

## Solicitud original

Parte del sprint: Identidad y registros que se unen solos. valmen whoami resuelve la persona desde git, o desde people en config.yaml, y las autorizaciones, decisiones y ratificaciones se le atribuyen. index.md queda fuera de git y los JSONL append-only sin cursor llevan merge=union.
- R-OWN-001: `valmen whoami` DEBE devolver la persona de esta máquina desde la configuración de git
- R-OWN-003: Las autorizaciones, decisiones y ratificaciones DEBEN atribuirse a la persona de `whoami` en lugar de «PO»
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `valmen whoami` DEBE devolver la persona de esta máquina desde la configuración de git Las autorizaciones, decisiones y ratificaciones DEBEN atribuirse a la persona de `whoami` en lugar de «PO»
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: un comando nuevo `valmen whoami` que resuelve la persona de esta máquina, y el uso de esa identidad como actor por defecto en autorizaciones (QA y aprobación), delegación, decisiones del agente y ratificaciones (R-OWN-001, R-OWN-003; spec en `.valmen/features/multi-desarrollador/spec/m1-identidad/spec.md`).
- Usuario o rol afectado: cualquier persona que opera el CLI en una máquina con git configurado; hoy todo se atribuye a «PO» o a un actor tecleado a mano.
- Comportamiento actual: no existe `whoami`. `delegation grant` y la autorización de QA de la corrida caen a «PO» cuando falta el actor; `qa-authorize create`, `approval-authorize create`, `ratify`, `plan-approve` y `approve-plan` exigen `--actor` y fallan sin él.
- Comportamiento esperado: `valmen whoami` imprime el slug (de `people:` en `config.yaml` si el correo de git está allí; si no, parte local de `user.email` en minúsculas; si no, `user.name` normalizado) y sale con código distinto de 0 explicando cómo configurarlo si no hay nada. Sin `--actor`, esos comandos usan el slug; «PO» solo queda sin identidad. Lo ya escrito no se reescribe.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): falta de la capacidad, no un defecto. No hay ningún `whoami` ni lectura de `people` en `packages/*/src`. Los puntos que hoy fijan o exigen el actor: `packages/engine/src/delegation.ts:140` (`request.actor?.trim() || "PO"`), `packages/engine/src/qa-authorization.ts:300` (`request.actor.trim() || "PO"` en la autorización de corrida), `packages/engine/src/qa-authorization.ts:176-179` y `approval-authorization.ts:208-211` (error «falta --actor»), `packages/engine/src/agent-decisions.ts:249-250` y `:301-302` (ratificar exige actor), `packages/cli/src/delegation.ts:77` (`ACTOR` fijo del agente, no se toca).
- Hipótesis pendientes: (1) si `ratify` sin `--actor` pero con `--quote` debe resolver whoami (`commands.ts:4193` hoy trata actor y quote vacíos como «listar»; se conserva ese modo solo cuando ambos faltan). (2) `agent-decision` no registra actor hoy (`commands.ts:4095-4122`): la decisión es del agente; «atribuir decisiones» se lee como la ratificación y la aprobación del agente, sin cambiar el esquema escrito. Se decide conservador en el plan y se registra con `valmen agent-decision`. (3) El esquema de `people:` es mapa correo → slug; se valida en `packages/adapter/src/config.ts` junto a los demás lectores.
- Consumidores afectados: CLI (`packages/cli/src/command-table.ts:191,315,418,431-459,481`, `commands.ts` handlers de `qa-authorize`, `approval-authorize`, `plan-approve`, `ratify`, `approve-plan`, `delegation grant` en `packages/cli/src/delegation.ts:950-966`); engine (`delegation.ts`, `qa-authorization.ts`, `approval-authorization.ts`, `agent-decisions.ts`); servidor y MCP que llaman a esas funciones con actor propio no cambian porque pasan actor explícito.
- Archivos y flujo investigados: los citados más `packages/adapter/src/config.ts:39-97` (`parseConfig`, `readList`, `readMap`), `packages/cli/src/command-table.ts` (toda bandera/comando nuevo se declara allí y en `USAGE` de `main.ts`, con prueba de coherencia `tests/cli-tabla-comandos.test.ts`) y la spec m1. Memoria: sin precedente directo (`buscar_memoria`); patrón de autorizaciones en SECURITY-ENGINE-AUTORIZACION-APROBACION-20261007.
- Riesgos y compatibilidad: un actor derivado de git es una afirmación local, no una autenticación: no sustituye el canal humano ni las frases literales que exigen las autorizaciones (`exigirCanalHumano`), y no se usa para pasar controles. Los registros JSONL existentes con «PO» no se reescriben (append-only). `--actor` explícito sigue ganando. Sin git ni `people:` el comportamiento actual (error o «PO») se mantiene. Ejecutar git es un subproceso: se aísla en un módulo con `execFileSync` y se inyecta en pruebas.
- Impactos de sync, migración, Docker o despliegue: ninguno; no hay migración de datos, ni contenedores, ni sincronización, ni despliegue (solo CLI y lectura opcional de `people:` en `config.yaml`).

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

- [ ] R-OWN-001: `valmen whoami` DEBE devolver la persona de esta máquina desde la configuración de git
- [ ] R-OWN-003: Las autorizaciones, decisiones y ratificaciones DEBEN atribuirse a la persona de `whoami` en lugar de «PO»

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
    "at": "2026-11-29T15:55:38.423Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:25:57.586Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
