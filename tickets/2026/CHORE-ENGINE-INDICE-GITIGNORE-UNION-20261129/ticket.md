---
schema_version: 2
id: CHORE-ENGINE-INDICE-GITIGNORE-UNION-20261129
title: index.md generado fuera de git y merge=union para JSONL sin cursor
type: CHORE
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

# CHORE-ENGINE-INDICE-GITIGNORE-UNION-20261129

## Solicitud original

Parte del sprint: Identidad y registros que se unen solos. valmen whoami resuelve la persona desde git, o desde people en config.yaml, y las autorizaciones, decisiones y ratificaciones se le atribuyen. index.md queda fuera de git y los JSONL append-only sin cursor llevan merge=union.
- R-REG-003: El índice de tickets NO DEBE versionarse
- R-REG-004: Los JSONL append-only sin cursor DEBEN llevar `merge=union` en `.gitattributes`
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El índice de tickets NO DEBE versionarse Los JSONL append-only sin cursor DEBEN llevar `merge=union` en `.gitattributes`
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen sync` deja `<registro>/index.md` fuera de git (`.gitignore` + `git rm --cached`, sin borrar el archivo) y completa `.gitattributes` con `merge=union` para los JSONL append-only sin cursor (R-REG-003, R-REG-004).
- Usuario o rol afectado: quien trabaja el harness en ramas paralelas (orquestador, subagentes, varios desarrolladores).
- Comportamiento actual: `tickets/index.md` está versionado (`git ls-files`) y es derivado: cada mutación lo reescribe (`packages/engine/src/mutate.ts:284`, `:347`), así que dos ramas lo cambian y chocan; el integrador lo regenera aparte (`packages/engine/src/worktree-integrar.ts:184`). `.gitattributes` lista a mano solo `.valmen/approval/uses.jsonl` y `.valmen/journeys/fases.jsonl`; el resto de JSONL sin cursor (delegations, receipts, qa/authorizations, approval/authorizations, autonomous-stops, journeys/handoffs|pasadas|arbol-sucio) puede dar conflicto de git al traer `main`. `syncProject` solo proyecta archivos de agentes y no toca `.gitignore` ni `.gitattributes` (`packages/cli/src/commands.ts:1052-1195`).
- Comportamiento esperado: tras `valmen sync`, `tickets/index.md` queda en `.gitignore`, fuera del índice de git y presente en disco; `.gitattributes` lleva `merge=union` en los JSONL sin cursor que falten y no agrega los que llevan cursor (`.valmen/journeys/events.jsonl`, `.valmen/executions/events.jsonl`). Repetir `sync` no cambia nada.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): (1) nada versiona o excluye el índice a propósito: `tickets/index.md` está en `git ls-files` y `.gitignore` no lo menciona (`.gitignore:1-45`), mientras su único lector, `index --check`, lo recalcula del registro (`packages/cli/src/commands.ts:756-775`) y todo escritor de tickets lo reescribe (`packages/engine/src/mutate.ts:347`). (2) `.gitattributes:1-11` se mantuvo a mano con dos rutas y ningún código lo completa; `syncProject` no lo toca (`packages/cli/src/commands.ts:1052-1195`). Los registros con cursor (`.valmen/executions/events.jsonl` 49 líneas con `"cursor"`, `.valmen/journeys/events.jsonl` 55) no deben ir en union: repetiría cursores (`packages/engine/src/worktree-registros.ts:4-8`, `:136-139`). Memoria consultada (`buscar_memoria`): sin precedente directo; el contexto está en FEATURE-ENGINE-INTEGRACION-RAMA-20261008.
- Hipótesis pendientes: (a) si `.valmen/approval/authorizations.jsonl` y `.valmen/qa/authorizations.jsonl` son estrictamente append-only (una revocación podría reescribirlos): se decide en el plan leyendo sus escritores; si se reescriben, quedan fuera de la lista. (b) Los recibos `.valmen/receipts/*.jsonl` con cursor (2 de 332: FEATURE-ENGINE-INTEGRACION-RAMA/WORKTREE-20261008) deben excluirse: la regla por archivo se deriva de si alguna línea trae `cursor`, no de un comodín de carpeta.
- Consumidores afectados: `valmen sync` (nuevo paso), `integration-commit.ts:64,282,361` y `worktree-integrar.ts:88,184` que ya tratan el índice como derivado (siguen igual: lo regeneran), `autonomous-run.ts:593`; `index --check` falla con «No se pudo leer el índice» si falta (`commands.ts:760`), por lo que debe regenerarlo o decir cómo, según R-REG-003 («los comandos que lo leen lo regeneran si falta»).
- Archivos y flujo investigados: `.gitignore`, `.gitattributes`, `packages/cli/src/commands.ts` (index, syncProject), `packages/engine/src/mutate.ts`, `packages/engine/src/worktree-registros.ts`, `packages/engine/src/worktree-integrar.ts`, `packages/engine/src/discovery.ts:396`, spec `.valmen/features/multi-desarrollador/spec/m3-registro/spec.md:26-43`. `tests/fixtures/saicloud/tickets/index.md` es fixture y no se toca.
- Riesgos y compatibilidad: `git rm --cached` solo si el directorio es repo git y el archivo está rastreado; fuera de git o con error, sync avisa y sigue sin fallar. Con `--check` no se escribe nada y se informa la diferencia. Quien no corra `sync` sigue como hoy. Un `merge=union` en un archivo que sí reescribe líneas las duplicaría: de ahí la hipótesis (a). Nunca se agregan rutas con cursor.
- Impactos de sync, migración, Docker o despliegue: ninguno (sin migración, contenedores ni despliegue); el único efecto es sobre el control de versiones de archivos del propio registro.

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

- [ ] R-REG-003: El índice de tickets NO DEBE versionarse
- [ ] R-REG-004: Los JSONL append-only sin cursor DEBEN llevar `merge=union` en `.gitattributes`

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
    "at": "2026-11-29T15:55:38.699Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-10",
    "at": "2026-12-11T02:27:14.450Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  }
]
```
