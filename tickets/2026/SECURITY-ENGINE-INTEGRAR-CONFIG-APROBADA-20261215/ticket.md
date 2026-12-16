---
schema_version: 2
id: SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215
title: Integrar cambios de config.yaml y routing.yaml con aprobación de una persona
type: SECURITY
module: ENGINE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-15
updated: 2026-12-16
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

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), con su delegación para todas las compuertas de la feature: «te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado»; REVIEW respaldado por el revisor alterno (recibo plan-3).
- Alcance: `valmen journey worktree integrate` gana `--aprueba-config --actor <persona> --quote "<frase>"`. Con las tres y en sesión atendida, acepta exactamente `.valmen/config.yaml` y `.valmen/routing.yaml`; deja un evento `config-approved` en el ticket y cita actor y frase en el commit de integración.
- Exclusiones: `motivoDeArchivoProhibido` no cambia (lo siguen usando `reglasDeIntegracion`, `packages/engine/src/integration-commit.ts:324`, y el code-review, `packages/engine/src/code-review.ts:356-359`); la lista cerrada de git (`worktree-integracion-git.ts`) no se amplía; `SENSITIVE_PATH_PATTERNS` (`packages/core/src/denied.ts:23-28`), `.valmen/delegations/` y las rutas fuera del proyecto se siguen rechazando con o sin la opción. Sin cambio en el MCP: ninguna herramienta expone `integrate` (solo lo usan `packages/cli/src/worktree.ts` y el texto de `packages/engine/src/resume.ts:202`), así que no hay pruebas de MCP que tocar.
- Hipótesis del diagnóstico, resueltas:
  - H1 (D-002): con `--aprueba-config` y una rama que no cambia ninguno de los dos archivos, se integra igual, sin evento ni cita en el commit, con el aviso «--aprueba-config no se usó: la rama no cambia .valmen/config.yaml ni .valmen/routing.yaml». Cubre C12.
  - H2 (D-003): `--actor` o `--quote` sin `--aprueba-config`, `--aprueba-config` sin `--actor` o sin `--quote` (vacíos tras `trim`), o cualquiera de las tres en `create` o `remove`, salen con 2 (`EXIT_SCHEMA`) antes de tocar git. Cubre C13, C14.
  - H3 (riesgo residual, de proceso): el orquestador escribe `--actor` y `--quote`; como en `approve-plan` (`packages/engine/src/plan-approval.ts:164-170`) la barrera no es criptográfica. Mitigación documental en el paso 6: antes de integrar, el orquestador muestra al PO `git diff <base>...<rama> -- .valmen/config.yaml .valmen/routing.yaml` y le pide la decisión con AskUserQuestion; la frase es su respuesta literal. Cubre C20.
  - H4 (D-004): con la opción, `scanSecrets` (`packages/engine/src/secrets.ts:174`) se corre sobre la versión de la rama de cada archivo exento presente (`git show <rama>:<ruta>`, admitido por `motivoDeGitDeIntegracion`, `worktree-integracion-git.ts:38-43`); un hallazgo rechaza con salida 3 sin tocar la rama base. Un archivo borrado en la rama no se escanea. Cubre C11.
- Pseudocódigo del orden en `integrarWorktree`:
  ```
  si aprobacion: assertSesionAtendida("integrar con --aprueba-config")   // antes de leer la rama
  exigirCheckoutPrincipal; ramaBase; rama existe; ...                    // igual que hoy
  archivosDeLaRama = rutasQueCuentan(...)                                // incluye origen de renombres
  prohibidos = archivos.map(a => motivoAlIntegrar(a, aprobacion !== null))
  si prohibidos: fail(EXIT_INVARIANT)                                    // .env o delegations siguen aquí
  exentos = archivos ∩ RUTAS_DE_CONFIG_APROBABLE
  si aprobacion y exentos vacío: aviso H1; aprobacion = null
  si aprobacion: findTicket(paths, id) o fail; scanSecrets(git show rama:ruta) o fail
  merge / avance directo; tras el merge: appendEvent("config-approved") y git add del ticket
  commit con el cuerpo «Configuración aprobada por <actor>: «<frase>» (<archivos>)»
  ```
- Pasos ordenados (prueba primero: los pasos 1 y 2 se escriben y se observan en rojo antes de los 3-6):
  1. Pruebas nuevas en rojo, `tests/worktree-integrar-config-aprobada.test.ts`, con el laboratorio de `tests/helpers/worktree-lab.ts` (mismo `preparar` que `tests/worktree-integrar.test.ts:66-113`): una prueba por regla, con `integrarWorktree({ ..., apruebaConfig: { actor, quote }, env })`. Integra config.yaml (C1) y routing.yaml (C2) con la opción; sin la opción config.yaml se sigue rechazando (C3); con la opción se rechaza por `.env` (C4), por `.valmen/delegations/x.json` (C5) y por un `.pem` (C6), y en todos el `HEAD` de la rama base no se mueve; `VALMEN_UNATTENDED=1` falla antes de leer la rama (C7); el evento `config-approved` del ticket lleva actor y frase (C8); el mensaje del commit de merge los cita (C9); en avance directo, el commit siguiente los cita (C10); un secreto en config.yaml de la rama rechaza (C11); sin archivos exentos integra con el aviso de H1 y sin evento (C12).
  2. Pruebas de CLI en rojo en el mismo archivo, contra `journeyWorktreeCommand` (`packages/cli/src/worktree.ts:101`): `--actor` (y aparte `--quote`) sin `--aprueba-config` sale con 2 (C13); `--aprueba-config` sin `--quote` (y aparte sin `--actor`) sale con 2 (C14); `parseArgs` acepta las tres banderas en `journey worktree integrate` (C15).
  3. `packages/engine/src/integration-rules.ts`: exportar `RUTAS_DE_CONFIG_APROBABLE` (las dos rutas exactas) y `motivoDeArchivoProhibidoAlIntegrar(archivo, apruebaConfig)`: primero fuera del proyecto, luego `SENSITIVE_PATH_PATTERNS` y `.valmen/delegations/` (rechazo siempre), después la exención exacta si `apruebaConfig`, y por último `motivoDeArchivoProhibido` sin tocar. (C3–C6, C17)
  4. `packages/engine/src/worktree-integrar.ts`: `IntegrarRequest` gana `apruebaConfig?: { actor: string; quote: string }` y `env?`; `WorktreeIntegrado` gana `configAprobada: { actor, quote, archivos } | null`. En `integrarWorktree`: `assertSesionAtendida` (`plan-approval.ts:244`) antes de leer la rama; la comprobación de prohibidos (`worktree-integrar.ts:166-173`) usa la función del paso 3; aviso de H1; `findTicket` y `scanSecrets` antes de tocar la rama base; tras el merge, `appendEvent(paths, id, "config-approved", JSON{actor, quote, archivos})` como `anotarEntrega` (`worktree-integrar.ts:206-223`) y `git add` del ticket; mensaje de commit con el cuerpo de la aprobación en el merge (`worktree-integrar.ts:330`) y en el commit tras el avance directo (`worktree-integrar.ts:244-249`). Un fallo de `appendEvent` en merge aborta con `merge --abort`; en avance directo falla con salida 3 nombrando el registro pendiente. (C1, C2, C7–C12)
  5. CLI: `packages/cli/src/worktree.ts` — `OpcionesDeWorktree` gana `apruebaConfig`; `journeyWorktreeCommand` valida H2 y lo pasa al motor; `integrate` imprime «Configuración aprobada por <actor>: <archivos>.». `packages/cli/src/command-table.ts:394` declara `--actor` y `--quote` con valor y `--aprueba-config` booleana. `packages/cli/src/main.ts:423-429`: la ayuda documenta `[--aprueba-config --actor <persona> --quote "<frase>"]` conservando el prefijo `journey worktree create|integrate|remove --id <ID>`. (C13–C16)
  6. Documentación: `.valmen/skills/corrida-orquestada/referencias/decisiones-e-ids.md` gana el procedimiento (mostrar el diff, AskUserQuestion, frase literal, `integrate --aprueba-config`); `.valmen/skills/corrida-orquestada/SKILL.md:43` lo cita en una frase corta (la skill pesa 6331 bytes de 6500); `valmen sync` regenera las proyecciones. (C19, C20) Antes de escribir la documentación, se agrega en rojo a `tests/skill-corrida-orquestada.test.ts` el caso «diff de la configuración»: la referencia `decisiones-e-ids.md` nombra mostrar al PO el diff de `.valmen/config.yaml` o `.valmen/routing.yaml` antes de pedirle la frase, y `integrate --aprueba-config` (C20).
  7. Regresión, sin editar pruebas existentes: `tests/worktree-integrar.test.ts` (C11 y C14 de ese archivo: routing.yaml y renombre de config.yaml rechazados sin opción) (C3), `tests/reglas-integracion.test.ts:103-108` (C17), `tests/cli-tabla-comandos.test.ts` y `tests/worktree-cli.test.ts` (C15, C16), `tests/skills-catalogo-tope.test.ts` (C19) y `npx tsc --build tsconfig.build.json` (C18).
- Impactos declarados: ninguno de sincronización, migración ni contenedores (`sync_impact`, `migration_impact` y `docker_impact` en `false`); el impacto es de seguridad: la vía nueva abre a `main` dos archivos que gobiernan `test-commands` y `qa-agent.env-passthrough`, contenido por la aprobación humana, el escaneo de secretos y la exclusión de credenciales.
- Tamaño previsto: unas 400 líneas (110 de producción, 270 de pruebas, 20 de documentación), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`).
- Rollback (obligatorio): revertir el commit de integración del ticket con `git revert`; sin la opción el comportamiento ya es el de hoy, así que no hay datos ni registros que migrar. Un cambio de config.yaml integrado con la opción se revierte con su propio `git revert`, y el evento `config-approved` queda en el ticket como historial (append-only).

## Criterios de aceptación

- [x] C1: Con la opción completa en sesión atendida, `integrarWorktree` integra una rama que cambia `.valmen/config.yaml`.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C2: Con la opción, `integrarWorktree` integra una rama que cambia `.valmen/routing.yaml`.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C3: Sin `--aprueba-config`, una rama que cambia `.valmen/config.yaml` se sigue rechazando con salida 3.
      <!-- test: npx vitest run tests/worktree-integrar.test.ts -->
- [x] C4: Con la opción, una rama con `.valmen/config.yaml` más un `.env` se rechaza sin mover la rama base.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C5: Con la opción, una rama con `.valmen/config.yaml` más un archivo de `.valmen/delegations/` se rechaza sin mover la rama base.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C6: Con la opción, una rama con `.valmen/config.yaml` más un archivo `.pem` se rechaza sin mover la rama base.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C7: Con `VALMEN_UNATTENDED` no vacío, la opción falla con salida 3 antes de leer la rama.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C8: Tras integrar con la opción, el ticket tiene un evento `config-approved` que cita al actor con su frase.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C9: Tras un merge, el mensaje del commit de integración cita al actor con su frase.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C10: Tras un avance directo, el commit que sigue al avance cita al actor con su frase.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C11: Con la opción, un secreto en la versión de la rama de `.valmen/config.yaml` rechaza la integración sin mover la rama base.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C12: Con la opción sobre una rama sin cambios en los dos archivos exentos, se integra sin evento `config-approved` con el aviso «--aprueba-config no se usó».
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C13: Con `--actor` sin `--aprueba-config`, `journey worktree integrate` sale con 2.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C14: Con `--aprueba-config` sin `--quote`, `journey worktree integrate` sale con 2.
      <!-- test: npx vitest run tests/worktree-integrar-config-aprobada.test.ts -->
- [x] C15: La ayuda de `journey worktree` cuadra con la tabla de comandos.
      <!-- test: npx vitest run tests/cli-tabla-comandos.test.ts -->
- [x] C16: La validación previa de `journey worktree` se mantiene.
      <!-- test: npx vitest run tests/worktree-cli.test.ts -->
- [x] C17: `motivoDeArchivoProhibido` sigue rechazando `.valmen/config.yaml` para el commit de la jornada.
      <!-- test: npx vitest run tests/reglas-integracion.test.ts -->
- [x] C18: El monorepo compila sin errores de tipos.
      <!-- test: npx tsc --build tsconfig.build.json -->
- [x] C19: La skill `corrida-orquestada` sigue dentro de `skill-budget`.
      <!-- test: npx vitest run tests/skills-catalogo-tope.test.ts -->
- [x] C20: La referencia `decisiones-e-ids.md` de `corrida-orquestada` pide mostrar al PO el diff de la configuración antes de pedirle la frase.
      <!-- test: npx vitest run tests/skill-corrida-orquestada.test.ts -t "diff de la configuración" -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "La skill corrida-orquestada pasa del tope de bytes",
    "status": "closed",
    "severity": "normal",
    "actual": "Suite S1 en 581f8c9e: tests/solapa-suite-sprint.test.ts C13 (SKILL.md 6405 > 6335 bytes) y tests/skill-corrida-relevo-retomar.test.ts C17 (valmen sync avisa 6572 > skill-budget 6500)",
    "expected": "La skill queda bajo 6335 bytes y sync no avisa; el procedimiento vive en referencias/decisiones-e-ids.md",
    "evidence": [
      "EVIDENCE-005"
    ],
    "affected_files": [
      "skills/corrida-orquestada/SKILL.md",
      ".valmen/skills/corrida-orquestada/SKILL.md"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-001"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

- `packages/engine/src/integration-rules.ts`: `RUTAS_DE_CONFIG_APROBABLE` y `motivoDeArchivoProhibidoAlIntegrar` (fuera del proyecto, `SENSITIVE_PATH_PATTERNS` y `.valmen/delegations/` se rechazan siempre; `motivoDeArchivoProhibido` sin cambio).
- `packages/engine/src/worktree-integrar.ts`: `apruebaConfig` y `env`; `assertSesionAtendida` antes de leer la rama; aviso H1; `scanSecrets` sobre `git show <rama>:<ruta>`; evento `config-approved`; cita en el commit de merge y en el de avance directo; `configAprobada` en el resultado.
- `packages/cli/src/worktree.ts`, `command-table.ts`, `main.ts`: `--aprueba-config`, `--actor`, `--quote` (salida 2 si faltan o sobran).
- Documentación: `skills/corrida-orquestada/` (SKILL.md y `referencias/decisiones-e-ids.md`) y su copia en `.valmen/skills/`; `valmen sync` avisa que la skill queda 72 B sobre el `skill-budget` de 6500 B (la prueba `skills-catalogo-tope` pasa).

## Pruebas

Directorio: la raíz del repositorio. Sin requisitos de ambiente (laboratorios git temporales).

- `npx vitest run tests/worktree-integrar-config-aprobada.test.ts tests/skill-corrida-orquestada.test.ts` — esperado: todo verde.
- Regresión: `npx vitest run tests/worktree-integrar.test.ts tests/reglas-integracion.test.ts tests/cli-tabla-comandos.test.ts tests/worktree-cli.test.ts tests/skills-catalogo-tope.test.ts` — esperado: verde.
- `npx tsc --build tsconfig.build.json` — esperado: sin salida.
- Validación manual: ninguna.
- Resultado del PO: paso correcto

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-16",
    "build_reference": "commit:2c28f0e321b6df848c3c82478e1cdd01845a109f",
    "environment": "Mac del PO, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-16",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "comfirmo",
    "not_covered": []
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de mejoras-corrida-pruebas en rojo: `npx vitest run`",
    "reference": "commit:581f8c9ee06651065b8d80de3714b13f95085b2f",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de mejoras-corrida-pruebas en verde: `npx vitest run`",
    "reference": "commit:179d621bce7e42aa6bbaffb06d63fcaf52279771",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S1 con uso real en esta corrida (DEL-20261215-002): (1) valmen review-agent sobre el plan de SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 con productor Opus eligió otro modelo (revisor alterno), primero rechazó con un hueco real (C20 sin paso) y tras corregirlo aprobó; (2) valmen delegation advance aprobó por la regla el REVIEW del plan de FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215; (3) valmen doctor sin «sin modelo: reviewer-alterno»; (4) suite completa verde en 179d621b. integrate --aprueba-config y el reúso de qa-agent se ejercen en sus pruebas de integración con repositorios git temporales.",
    "reference": "commit:81e36c249add26a819fe153d1138b3a74bc2ee74",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-15",
    "kind": "x-e2e",
    "description": "E2E de la feature mejoras-corrida-pruebas, con uso real en DEL-20261215-002: revisor alterno sobre el plan SECURITY (rechazo con hueco real y luego aprobación), REVIEW de plan aprobado por la regla de la delegación, doctor sin falta por el rol opcional, recheck en vivo sobre un ticket entregado sin mover el estado; integrate --aprueba-config, reúso en qa-agent y fila de livianas en sus pruebas de integración. Suites completas de S1 (179d621b) y S2 (840a224c) en verde.",
    "reference": "commit:0520fe0e05db95a5a84862291e027ee1d7f1e8e8",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-12-16",
    "kind": "automated-test",
    "description": "worktree-integrar-config-aprobada y regresión 284/284; suites S1 y S2 en verde",
    "reference": "worktree:sha256:acb5db22e1a68b42433f52d90ab3c390436c44850edd0cb2f67c71ee89e4d94f",
    "point_id": "POINT-001"
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-12-16",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "<tu frase>"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-12-16",
    "technical_summary": "journey worktree integrate --aprueba-config con actor y frase; escaneo de secretos; rutas sensibles y delegations/ siguen rechazadas",
    "functional_summary": "Un cambio de config.yaml aprobado por una persona se integra sin merge a mano",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": "confirmo",
    "release_impact": "ninguno"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-16",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:sesión de Claude Code por delegación DEL-20261215-002",
    "confidence": "medium",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-16",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a211eb04efab31387",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a211eb04efab31387, leído de su transcripción. claude-opus-5-5: entrada 68, escritura de caché 105251, lectura de caché 2435822, salida 16925. El total incluye la caché leída.",
    "input_tokens": 105319,
    "output_tokens": 16925,
    "total_tokens": 2558066,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a211eb04efab31387",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-16",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-af96df04a17b5087d",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-af96df04a17b5087d, leído de su transcripción. claude-sonnet-5-5: entrada 54, escritura de caché 119876, lectura de caché 2452513, salida 23891. El total incluye la caché leída.",
    "input_tokens": 119930,
    "output_tokens": 23891,
    "total_tokens": 2596334,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-af96df04a17b5087d",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-16",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ae18f76ec29742367",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 9 intervención(es) sobre el registro, 0 con fallo. 9 de 33 mensajes tocaron el registro. Subagente de la sesión 9f4e5244-19e1-4cab-a735-96870b1b5949; su gasto no está en la madre. Duró 5 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 2552425 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 98795,
    "output_tokens": 22472,
    "total_tokens": 2673692,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ae18f76ec29742367",
    "confidence": "high",
    "id": "CONSUMO-004"
  }
]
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:57.252Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"H1: ¿qué hace integrate si llega --aprueba-config y la rama no cambia .valmen/config.yaml ni .valmen/routing.yaml?\",\"eleccion\":\"Integra igual, sin registrar evento de aprobación ni citarla en el commit, y devuelve el aviso «--aprueba-config no se usó»\",\"alternativas\":[\"Rechazar con salida 2\"],\"criterio\":\"La opción no concede nada si no hay archivo exento; registrar una aprobación de algo que no ocurrió ensuciaría la auditoría, y rechazar obligaría a repetir una integración legítima\",\"fuente\":\"packages/engine/src/worktree-integrar.ts:166\",\"reversion\":\"Cambiar el aviso por fail(EXIT_SCHEMA) en integrarWorktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:57.630Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"H2: ¿qué pasa con --actor o --quote sin --aprueba-config, o con --aprueba-config sin alguno de los dos, o en create/remove?\",\"eleccion\":\"Se rechaza con salida 2 (EXIT_SCHEMA) antes de tocar git\",\"alternativas\":[\"Ignorar las banderas sobrantes\"],\"criterio\":\"Que no parezca aprobado algo que no lo está; mismo patrón que approve-plan, que exige actor y frase con EXIT_SCHEMA\",\"fuente\":\"packages/engine/src/plan-approval.ts:181\",\"reversion\":\"Quitar la validación de journeyWorktreeCommand\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T04:05:57.972Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"H4: ¿se escanean secretos en los archivos exentos al integrar con --aprueba-config?\",\"eleccion\":\"Sí: scanSecrets sobre la versión de la rama (git show <rama>:<ruta>) de cada archivo exento presente; con hallazgos se rechaza con salida 3 sin tocar la rama base\",\"alternativas\":[\"No escanear y confiar en valmen secrets del subagente\"],\"criterio\":\"R-CFG-002 pide que la vía no se abra a credenciales; un secreto escrito en config.yaml es una credencial que entraría a main; git show ya está en la lista cerrada\",\"fuente\":\"packages/engine/src/worktree-integracion-git.ts:38\",\"reversion\":\"Quitar el escaneo de integrarWorktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T04:07:41.884Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T04:11:50.476Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por develop.av97 (recibo GR-20261215-SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215-plan-3, canal cli, decidida 2026-12-16T04:11:50.471Z): Delegación explícita del PO para todas las compuertas de la feature, SECURITY incluido: «te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado». En banda: criterio_16 0,82; criterio_17 0,89; criterio_19 0,73; cubre_todos_los_criterios 0,83; corresponde_a_la_investigacion 0,50; compatibilidad_hacia_atras 0,85. El revisor alterno (Sonnet, distinto del productor Opus) las respaldó todas y aprobó."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T04:11:50.860Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"source\":\"cli\",\"quote\":\"te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado\",\"planHash\":\"sha256:6a7daca60970f7dfb665e7871c1eeb6cd5a9c51b173e7115da8ef4d44532d0c5\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T04:12:05.491Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: develop.av97 (fuente cli), plan sha256:6a7daca60970f7dfb665e7871c1eeb6cd5a9c51b173e7115da8ef4d44532d0c5."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T04:12:05.491Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T04:12:21.550Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T04:18:28.730Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T04:18:50.761Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":409,\"borradas\":9,\"total\":418,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/main.ts\",\"packages/cli/src/worktree.ts\",\"packages/engine/src/integration-rules.ts\",\"packages/engine/src/worktree-integrar.ts\",\"skills/corrida-orquestada/SKILL.md\",\"skills/corrida-orquestada/referencias/decisiones-e-ids.md\",\"tests/skill-corrida-orquestada.test.ts\",\"tests/worktree-integrar-config-aprobada.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T04:23:40.607Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T04:23:41.047Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:38.499Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:56.069Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:56.396Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T04:28:56.724Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T04:29:14.414Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T04:40:11.172Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T04:41:08.458Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-16",
    "at": "2026-12-16T06:48:09.792Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-16",
    "at": "2026-12-16T06:49:35.576Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-16",
    "at": "2026-12-16T06:50:21.327Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-12-16",
    "at": "2026-12-16T06:50:24.628Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-12-16",
    "at": "2026-12-16T06:50:38.809Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-12-16",
    "at": "2026-12-16T06:50:45.829Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-12-16",
    "at": "2026-12-16T06:50:54.681Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-12-16",
    "at": "2026-12-16T06:50:54.833Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-12-16",
    "at": "2026-12-16T06:50:56.054Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-12-16",
    "at": "2026-12-16T06:52:04.855Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-12-16",
    "at": "2026-12-16T06:52:15.046Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-12-16",
    "at": "2026-12-16T06:55:26.931Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-12-16",
    "at": "2026-12-16T06:55:29.769Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
