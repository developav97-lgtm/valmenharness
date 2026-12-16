---
schema_version: 2
id: SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215
title: Integrar cambios de config.yaml y routing.yaml con aprobación de una persona
type: SECURITY
module: ENGINE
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

# SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215

## Solicitud original

Parte del sprint: Recibo con fila y marca de recheck, revisor distinto del productor, sin paradas falsas por plan vacío, integración de config aprobada por una persona y reúso del árbol probado en qa-agent.
- R-CFG-001: La integración DEBE aceptar un cambio de `.valmen/config.yaml` o `.valmen/routing.yaml` solo con la aprobación de una persona
- R-CFG-002: El camino de aprobación NO DEBE abrirse a credenciales ni al registro de delegaciones
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: La integración DEBE aceptar un cambio de `.valmen/config.yaml` o `.valmen/routing.yaml` solo con la aprobación de una persona El camino de aprobación NO DEBE abrirse a credenciales ni al registro de delegaciones
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: `valmen journey worktree integrate` gana una vía de excepción, `--aprueba-config --actor <persona> --quote "<frase>"`, que deja integrar una rama que cambia `.valmen/config.yaml` o `.valmen/routing.yaml` cuando una persona lo aprobó. La regla general de archivos prohibidos (`motivoDeArchivoProhibido`) no cambia para sus otros consumidores: el commit de la jornada autónoma y el code-review. Fuera de alcance: `.valmen/delegations/`, las rutas de credenciales (`SENSITIVE_PATH_PATTERNS`) y cualquier otro archivo del harness, que siguen rechazándose con o sin la opción.
- Usuario o rol afectado: el orquestador de una corrida orquestada, que integra desde el checkout principal, y el PO, que aprueba el cambio de configuración. Caso real: en SaiOpenCloud, IMPROVEMENT-PRUEBAS-DESTINO-POR-EQUIPO-20261215 agregó nombres a `qa-agent.env-passthrough` en `.valmen/config.yaml`; `journey worktree integrate` rechazó la rama y el PO autorizó un merge a mano («Integro con tu autorización (Recomendado)»), un camino sin la lista cerrada de git, sin unión de registros y sin rastro en el ticket.
- Comportamiento actual: toda rama que cambie (o renombre desde o hacia) `.valmen/config.yaml` o `.valmen/routing.yaml` se rechaza con salida 3 y el mensaje «La rama … cambia archivos que no se integran: …», sin opción para una persona. Lo único que queda es el merge a mano, fuera del motor.
- Comportamiento esperado: sin `--aprueba-config`, todo sigue igual (se rechaza). Con `--aprueba-config` más `--actor` y `--quote`, en una sesión atendida, la integración acepta esos dos archivos, deja en el ticket un evento con el actor y la frase, y cita a ambos en el mensaje del commit de integración. Un archivo de credenciales o de `.valmen/delegations/` en la misma rama se sigue rechazando, y una sesión desatendida (`VALMEN_UNATTENDED`) no puede usar la opción.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): la lista `PROHIBIDOS` de `packages/engine/src/integration-rules.ts:40-45` une `SENSITIVE_PATH_PATTERNS` con `/^\.valmen\/config\.yaml$/`, `/^\.valmen\/routing\.yaml$/` y `/^\.valmen\/delegations\//`, y `motivoDeArchivoProhibido` (`integration-rules.ts:48-56`) no admite excepción alguna. `integrarWorktree` la aplica a cada ruta de la rama (`packages/engine/src/worktree-integrar.ts:166-173`) y falla con `EXIT_INVARIANT` antes de tocar `main`. `IntegrarRequest` (`worktree-integrar.ts:48-54`) no tiene campo de aprobación, y el CLI solo traduce `--conservar` (`packages/cli/src/worktree.ts:125-129`; opciones en `worktree.ts:19-27`). No existe, por tanto, ningún camino con aprobación humana: el rechazo de config.yaml es incondicional, y por eso en el caso de SaiOpenCloud se acabó en un merge a mano.
- Hipótesis pendientes:
  - H1 (decidir en el plan): si `--aprueba-config` llega y la rama no cambia ninguno de los dos archivos, propongo integrar igual, sin registrar la aprobación y con un aviso («--aprueba-config no se usó»), para no dejar en el ticket una aprobación de algo que no ocurrió. Alternativa más estricta: rechazar.
  - H2 (decidir en el plan): `--actor` o `--quote` sin `--aprueba-config` deberían rechazarse con salida 2 (`EXIT_SCHEMA`) para que no se crea aprobado algo que no lo está.
  - H3 (riesgo residual, no se resuelve en código): el orquestador es un agente que escribe `--actor` y `--quote`; la barrera, como en `approve-plan`, es de proceso y no criptográfica (`packages/engine/src/plan-approval.ts:164-170`). La frase debe ser la respuesta literal del PO por AskUserQuestion, y conviene que la skill `corrida-orquestada` pida mostrarle antes el diff de `.valmen/config.yaml`.
  - H4 (comprobar en el plan): la integración no escanea secretos (`worktree-integrar.ts` no llama a `scanSecrets`). Hoy da igual porque config.yaml nunca entra, pero con la opción un valor secreto escrito en config.yaml entraría a `main`. Propongo escanear con `scanSecrets` las versiones de la rama de los dos archivos exentos (`git show <rama>:<ruta>`, ya en la lista cerrada, `packages/engine/src/worktree-integracion-git.ts:38-43`) y rechazar si hay hallazgos.
- Consumidores afectados:
  - `integrarWorktree` (`packages/engine/src/worktree-integrar.ts:83`) y su CLI `journey worktree integrate` (`packages/cli/src/worktree.ts:62-95`, cableado en `packages/cli/src/main.ts:2300-2305`, ayuda en `main.ts:423-429`): reciben la opción.
  - Sin cambio, y con pruebas de regresión que lo demuestren: `reglasDeIntegracion` del commit de la jornada autónoma (`packages/engine/src/integration-commit.ts:324`) y la comprobación de prohibidos del code-review (`packages/engine/src/code-review.ts:356-359`), que usan `motivoDeArchivoProhibido` sin opción. Por D4 la excepción va en `integrate`, no en la regla general (`.valmen/features/mejoras-corrida-pruebas/design.md:16-18`).
  - Documentación: la skill `corrida-orquestada` (`.valmen/skills/corrida-orquestada/SKILL.md:43`) describe `integrate` y conviene que nombre la opción y el paso de pedir la frase al PO.
  - Pruebas existentes que deben seguir en verde sin editarse: `tests/worktree-integrar.test.ts:161-165` (C11, routing.yaml rechazado) y `tests/worktree-integrar.test.ts:167-173` (C14, renombre de config.yaml rechazado), `tests/reglas-integracion.test.ts:103-108` (config.yaml prohibido para la jornada).
- Archivos y flujo investigados: CLI `journeyWorktreeCommand` (`packages/cli/src/worktree.ts:101-137`) → `SUBCOMANDOS_DE_WORKTREE.integrate` (`worktree.ts:62`) → `integrarWorktree` (`packages/engine/src/worktree-integrar.ts:83`): `exigirCheckoutPrincipal` (`packages/engine/src/worktree-git.ts:172`) impide correrlo desde un worktree enlazado, así que un subagente no puede integrar; luego las rutas de la rama salen de `cambiosDeRuta` + `rutasQueCuentan` (`packages/engine/src/rutas-tocadas.ts:62-83`), que incluyen el origen de un renombre, de modo que renombrar un `.env` hacia `.valmen/config.yaml` sigue mostrando el `.env`; la comprobación de prohibidos (`worktree-integrar.ts:166-173`); el avance directo, que solo commitea si hay índice o evento que anotar (`worktree-integrar.ts:229-254`), o el `merge --no-ff --no-commit` con el commit «Integra <ID> desde su worktree» (`worktree-integrar.ts:286-339`). El evento del tamaño de la entrega se anota con `appendEvent` tras el merge (`worktree-integrar.ts:206-223`; `packages/engine/src/mutate.ts:310`): el de la aprobación debe ir igual, **después** del merge, para no ensuciar el principal antes del `--ff-only`. Guardas de sesión: `assertSesionAtendida` (`packages/engine/src/plan-approval.ts:243-255`) mira solo `VALMEN_UNATTENDED`; `packages/cli/src/limpieza.ts:26-32` mira además `CLAUDECODE`. Lista cerrada de git de la integración (`packages/engine/src/worktree-integracion-git.ts:31-100`): `commit -m <mensaje>` admite cualquier texto no vacío, y `spawnSync` no pasa por shell, así que la frase va como argumento sin interpretarse.
- Riesgos y compatibilidad:
  - R1, apertura a credenciales y delegaciones (R-CFG-002): la excepción tiene que ser una lista exacta de dos rutas (`.valmen/config.yaml`, `.valmen/routing.yaml`) evaluada **después** de `SENSITIVE_PATH_PATTERNS` y de `.valmen/delegations/`, nunca un «saltar la regla». Un `.env` o un archivo de delegaciones en la misma rama sigue rechazando toda la integración (escenario «Rama con un .env» de la spec m4). La ruta fuera del proyecto (`/`, `..`) también se sigue rechazando.
  - R2, sesiones desatendidas: con `VALMEN_UNATTENDED` no vacío, `--aprueba-config` falla con `EXIT_INVARIANT` antes de leer la rama, reutilizando `assertSesionAtendida`. No se rechaza por `CLAUDECODE`: el orquestador es una sesión de Claude Code atendida por el PO, y la spec pide que sea él quien integre con la opción (escenario «Ticket A de SaiOpenCloud»). Decisión registrada con `valmen agent-decision`.
  - R3, autoridad: la opción no amplía la lista cerrada de git (`worktree-integracion-git.ts`) ni las reglas del commit autónomo; la jornada autónoma sigue sin poder commitear config.yaml.
  - R4, contenido del cambio de configuración: config.yaml gobierna `test-commands` (`.valmen/config.yaml:25`), `plan-approval-sources` y `qa-agent.env-passthrough`, es decir, qué se ejecuta y qué variables de entorno ve el agente de QA. Por eso la aprobación es de una persona, el actor y la frase quedan en el ticket y en el commit, y H4 propone escanear secretos.
  - Compatibilidad: sin la opción, el comportamiento y los mensajes no cambian; las pruebas C11 y C14 lo cubren. No cambian el formato del ticket ni el de los eventos: el evento nuevo es un `ticket-event` más, con su acción propia.
- Impactos de sync, migración, Docker o despliegue: ninguno. No toca datos sincronizados, esquema, contenedores ni despliegue; SaiOpenCloud recibe el cambio cuando actualice el paquete del harness.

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

- [ ] R-CFG-001: La integración DEBE aceptar un cambio de `.valmen/config.yaml` o `.valmen/routing.yaml` solo con la aprobación de una persona
- [ ] R-CFG-002: El camino de aprobación NO DEBE abrirse a credenciales ni al registro de delegaciones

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
    "at": "2026-12-16T03:52:39.668Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T04:03:00.260Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Qué cuenta como sesión desatendida para --aprueba-config de journey worktree integrate?\",\"eleccion\":\"Solo VALMEN_UNATTENDED no vacío, con assertSesionAtendida; CLAUDECODE no se rechaza\",\"alternativas\":[\"Rechazar también CLAUDECODE, como worktree prune --confirm (limpieza.ts)\"],\"criterio\":\"La spec m4 pide que el orquestador, una sesión de Claude Code atendida por el PO, integre con la opción; D4 dice 'en sesión atendida, como approve-plan', y approve-plan solo mira VALMEN_UNATTENDED\",\"fuente\":\"packages/engine/src/plan-approval.ts:244\",\"reversion\":\"Agregar CLAUDECODE a la guarda de la opción en el plan o la implementación\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T04:03:03.259Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T04:04:32.996Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por develop.av97 (recibo GR-20261215-SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215-analysis-1, canal cli, decidida 2026-12-16T04:04:32.993Z): Aprobado con la delegación explícita del PO para todas las compuertas de esta feature, SECURITY incluido: «te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado». Proposición en banda: diagnostico_explica_el_sintoma=0,895; las demás entre 0,93 y 0,94; ninguna bajo 0,5."
  }
]
```
