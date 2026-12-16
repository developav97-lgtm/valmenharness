---
schema_version: 2
id: FEATURE-ADAPTER-REVISOR-ALTERNO-20261215
title: Revisor alterno cuando el modelo reviewer es el productor del artefacto
type: FEATURE
module: ADAPTER
workflow_status: analyzed
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-ADAPTER-REVISOR-ALTERNO-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-RVD-001: Si el modelo del rol reviewer es el mismo que produjo el artefacto, el revisor DEBE tomar otro modelo declarado
- R-RVD-002: El revisor NO DEBE ser nunca el modelo productor
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: Si el modelo del rol reviewer es el mismo que produjo el artefacto, el revisor DEBE tomar otro modelo declarado El revisor NO DEBE ser nunca el modelo productor
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la elección del modelo que revisa un `review` de análisis o plan (`valmen review-agent`, spec m2 de la feature mejoras-corrida-pruebas, R-RVD-001 y R-RVD-002). No cambia qué decide el revisor, ni las barreras de registro, ni la autorización.
- Usuario o rol afectado: quien corre una jornada con perfil `claude-code-completo` (o cualquier routing donde el rol `reviewer` coincide con el modelo productor) y hoy ve «NO PROCEDE»; el PO, que deja de recibir un REVIEW sin revisor solo por esa coincidencia.
- Comportamiento actual: `modeloDelRevisor` toma solo el rol `reviewer`; si su modelo es el mismo que produjo el análisis o el plan contesta `ok: false` («el revisor es el mismo modelo que produjo el artefacto … elegí otro en el rol reviewer») y `review-agent` imprime NO PROCEDE sin llamar a ningún modelo.
- Comportamiento esperado: con la coincidencia, busca otro modelo declarado en este orden —rol `reviewer-alterno` del routing, si existe; luego el rol `agent-plan`; luego `agent-analysis`— y toma el primero que no sea ningún productor registrado. El resultado nombra qué modelo y por qué se eligió (en la salida de `review-agent` y en el recibo). Si ninguno sirve, sigue en NO PROCEDE con el motivo. Nunca elige un productor (R-RVD-002).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la elección es de un solo candidato. `modeloDelRevisor` (`packages/adapter/src/routing.ts:1548-1580`) hace `routeFor(rutas, "reviewer")` (`:1552`) y, si el normalizado coincide con algún productor, devuelve `{ok:false}` (`:1570-1575`); no hay camino de reemplazo. Lo llama una sola vez `prepararRevision` (`packages/engine/src/reviewer.ts:294-299`), que ante `ok:false` hace `rechazo(...)` (`:300`), y el CLI lo imprime como NO PROCEDE (`packages/cli/src/commands.ts:4018-4020`). Caso real: en `claude-code-completo` los roles `agent-analysis` y `agent-plan` son `claude-sonnet-5-5` (`routing.ts:532-533`); un proyecto que fija `reviewer` en Sonnet queda sin revisor. Buscar en memoria: AP-004/AP-014 y los cerrados FEATURE-ADAPTER-AGENTE-REVISOR-20261007 y SECURITY-ENGINE-APROBACION-POR-REVISOR-20261007 introdujeron la separación; ninguno prevé reemplazo.
- Hipótesis pendientes: (1) la spec nombra los roles `plan` y `analysis`; en el código se llaman `agent-plan` y `agent-analysis` (`routing.ts:162-170`): se traduce a esos ids, sin parámetro nuevo. (2) `reviewer-alterno` no existe como rol: `readRouting` rechaza claves que no estén en `ROLES` (`routing.ts:1027-1038`) y `comprobarPerfilCompleto` exige todos los roles de `ROLES` en cada perfil (`:599-605`). Hay que declararlo en `ROLES` como rol opcional, sin valor en presets ni perfiles incorporados (`resolveRouting` ya tolera un rol sin valor: queda `sin-asignar`, `:1114-1120`), y excluirlo de la exigencia de completitud. (3) Con el perfil `claude-code-completo` y solo Sonnet declarado en esos tres roles, la regla no encuentra reemplazo salvo que el proyecto declare `reviewer-alterno`: es el comportamiento que pide R-RVD-002, pero conviene que el plan lo diga en la documentación. (4) Un `agent-plan` como `gpt-6-sol` tiene proveedor `codex` (ejecutor, no catálogo): `reviewWithModel` ya habla con `codex` y `claude-code` según el proveedor del rol (`packages/gate-llm-judge/src/reviewer.ts:314-349`, prueba C7 en `tests/agente-revisor.test.ts:864`); se asume sin cambios y el plan lo comprueba con una prueba.
- Consumidores afectados: `prepararRevision` (`packages/engine/src/reviewer.ts:294`) y por ahí `valmen review-agent` (`packages/cli/src/commands.ts:4000-4090`, incluidos `--dry-run`, `--json` y `--record`); `lineasDeRevision` (`commands.ts:3933`) que muestra el revisor; `registrarDecisionDelRevisor` y sus barreras (`reviewer.ts:416-515`), que ya rechazan un revisor igual a un productor y no cambian; `ROLES` y su consumidor (`routing.ts:85`, `packages/server/src/routing.ts:344`, `packages/cli/src/setup.ts:286`, `packages/server/src/chat.ts:241`), que listan los roles.
- Archivos y flujo investigados: `routing.ts:1455-1580` (normalizar, `mismoModelo`, `modeloDelRevisor`), `routing.ts:85-175` (ROLES), `:480-500` y `:520-560` (perfiles), `:1020-1040` (lectura del routing), `:1060-1130` (`resolveRouting`), `:1647` (`rutasDelProyecto`); `engine/src/reviewer.ts:95-183, 255-307, 378-415, 495-520`; `cli/src/commands.ts:3933-4075`; tests actuales `tests/agente-revisor.test.ts:331-518` y `tests/routing.test.ts:131-165, 853-870`; spec `.valmen/features/mejoras-corrida-pruebas/spec/m2-revisor/spec.md` y diseño D2.
- Riesgos y compatibilidad: (a) tres pruebas existentes describen el comportamiento viejo a propósito y cambian con el pedido: `tests/agente-revisor.test.ts:420` y `:443` esperan NO PROCEDE con el preset `balanced`, donde `agent-plan` (`gpt-6-sol`) ya es otro modelo y ahora será el reemplazo; y `tests/routing.test.ts:131` (lista exacta de `ROLES`) más `:853` (cada perfil completo). El plan declara estos cambios; ninguna se edita sin eso. (b) El caso de «sin productor conocido» no cambia: el reemplazo no inventa un productor. (c) Comparar con `normalizarModelo` y no con `mismoModelo`: las barreras de registro usan igualdad normalizada; el reemplazo debe usar la misma comparación para no elegir algo que la barrera luego rechace. Se evalúa si conviene también excluir por prefijo (`claude-haiku-4-5` frente a su sufijo de fecha). (d) Registro: el recibo hoy guarda el revisor sin el motivo de su elección; se agrega un campo opcional que un recibo viejo no tiene, y se lee igual. (e) Un reemplazo toma proveedor y esfuerzo de su rol, no del `reviewer`.
- Impactos de sync, migración, Docker o despliegue: ninguno: lógica pura de elección en el adaptador y el motor, sin datos sincronizados, migraciones ni imagen; un proyecto sin `reviewer-alterno` en su routing.yaml lee igual que antes.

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

- [ ] R-RVD-001: Si el modelo del rol reviewer es el mismo que produjo el artefacto, el revisor DEBE tomar otro modelo declarado
- [ ] R-RVD-002: El revisor NO DEBE ser nunca el modelo productor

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
    "date": "2026-12-15",
    "at": "2026-12-16T03:52:39.193Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T03:54:46.846Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T03:56:01.714Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde sale el revisor alterno si los roles agent-plan y agent-analysis también son el modelo productor?\",\"eleccion\":\"Rol opcional reviewer-alterno en ROLES; el perfil claude-code-completo lo declara con claude-opus-5-5 (el modelo al que ya escala la cascada). Orden: reviewer, reviewer-alterno, agent-plan, agent-analysis; gana el primero distinto del productor\",\"alternativas\":[\"reviewer-alterno sin valor por defecto en ningún perfil\",\"Elegir un modelo fijo en código\"],\"criterio\":\"Sin valor por defecto, con el perfil actual (todo Sonnet) la mejora no cambiaría nada; Opus ya es el modelo de escalamiento de las compuertas, así que no agrega un proveedor ni un costo nuevo\",\"fuente\":\"packages/adapter/src/routing.ts:1548-1580; .valmen/features/mejoras-corrida-pruebas/design.md D2\",\"reversion\":\"quitar reviewer-alterno del perfil\"}"
  }
]
```
