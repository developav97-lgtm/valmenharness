---
schema_version: 2
id: FEATURE-ENGINE-FASES-DURACION-REAL-20261113
title: El registro de fases guarda la duración real, incluida la implementación
type: FEATURE
module: ENGINE
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-13
updated: 2026-11-13
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-FASES-DURACION-REAL-20261113

## Solicitud original

Parte del sprint: Bases del motor. Carril único de pruebas con tope de subagentes, compuertas que reintentan un fallo de ambiente y no repiten una corrida sobre el mismo estado, modelo por tipo de ticket en el routing, guion de pruebas del PO por sprint y medición real de fases y consumo.
- R-MED-001: El registro de fases DEBE guardar la duración real de cada fase, incluida la implementación
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El registro de fases DEBE guardar la duración real de cada fase, incluida la implementación
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: el registro de fases (`.valmen/journeys/fases.jsonl`, `packages/engine/src/journey-phases.ts`) y los caminos por los que un subagente o una sesión cierra una fase: `valmen transition`, `mover_ticket`, `delegation advance --phase` y el cierre de la implementación de la delegación. No incluye el consumo de la transcripción (R-MED-002, FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113) ni el reporte de worktrees (R-MED-003).
- Usuario o rol afectado: el PO y el orquestador, que leen cuánto duró cada fase en el parte diario (`hermes`), en Mission Control (`/api/modelos/fases`) y al calibrar el reparto de modelos por fase.
- Comportamiento actual: solo la jornada sin sesión (`runAutonomous`, `prepararTicket`) deja filas medidas; una fase hecha por un subagente de la corrida orquestada o delegada no deja ninguna, y la de una sesión interactiva queda «declarada» con `duracionMs: 0`. La implementación por subagente no tiene fila.
- Comportamiento esperado: cada fase que cierra un subagente —análisis, plan, implementación— deja una fila con su inicio, su fin y su duración medidos; una fila «declarada» sigue existiendo y se distingue de una medida. Escenario de la spec: una implementación de 14 minutos deja `duracionMs` cercano a 840000 y resultado medido.

## Diagnóstico

- Causa comprobada (con `ruta:línea`):
  1. Solo tres escritores llaman a `registrarFase` (`packages/engine/src/journey-phases.ts:57-85`), y ninguno es el camino del subagente: `runAutonomous` (`packages/engine/src/autonomous-run.ts:366`), `prepararTicket` (`packages/engine/src/journey-preparation.ts:213` y `:277`), ambos de la jornada sin sesión, y `review-agent --producer` (`packages/cli/src/commands.ts:3916`), que escribe `duracionMs: 0` y `resultado: "declarado"`.
  2. Los caminos por donde cierra una fase un subagente mueven el ticket sin tocar el registro de fases: `valmen transition` (`packages/cli/src/main.ts:1349`), `mover_ticket` (`packages/mcp/src/tools.ts:3703`), `cerrarFase` de `delegation advance --phase` (`packages/cli/src/delegation.ts:350`) y el paso a `awaiting_user_tests` de `closeDelegated` (`packages/cli/src/delegation.ts:530`).
  3. `RegistroDeFase` (`packages/engine/src/journey-phases.ts:30-50`) no tiene `inicio` ni `fin`, solo `duracionMs`, ni un campo que distinga lo medido de lo declarado: hoy la única marca es `resultado: "declarado"`.
  4. Evidencia en el registro real (`.valmen/journeys/fases.jsonl` del checkout principal, 50 filas): 9 de implementación, todas de la jornada sin sesión y la última del 2026-10-08; 27 «declaradas» con `duracionMs: 0` (24 de plan, 3 de análisis); ninguna fila de un subagente, aunque desde noviembre la corrida orquestada implementó todos los tickets de las features cerradas.
  5. El tiempo ya está en el ticket: cada transición deja su `at` en `## Eventos`, y `fasesPorTicket` (`packages/engine/src/fases.ts:137-167`) convierte esas marcas en tramos con `inicio`, `fin` y `ms`. La implementación es el tramo `in_progress` (abre `transition --to in_progress`, que el subagente corre al empezar, y cierra `--to awaiting_user_tests`); el plan es el tramo `analyzed`. El análisis es el tramo `intake`, que abre la creación del ticket: incluye la espera en cola hasta que se lanza el subagente, así que necesita una marca de inicio propia.
- Hipótesis pendientes:
  - H1: el tramo `intake` sobrestima el análisis en los tickets que nacen de una feature descompuesta (se crean en lote y se lanzan después). Este mismo ticket se creó a las 02:24 Z y el subagente empezó más tarde. Se resuelve con una marca de inicio de fase (decisión D-001 del plan), no con un ajuste a ojo.
  - H2: no se sabe en la transición qué modelo usó el subagente; el brief lo declara, pero el subagente puede correr otro. Se deja `modelo: ""` (sin reportar) y lo une R-MED-002 con la transcripción, sin inventar un número.
- Consumidores afectados (cambian o podrían cambiar de comportamiento):
  - `productoresDelTicket` (`packages/engine/src/reviewer.ts:165-183`): lee las filas de análisis y plan para elegir un revisor distinto del productor. Una fila medida con `modelo: ""` se descarta en `:178`, así que no cambia ni bloquea `review-agent --producer` (`packages/cli/src/commands.ts:3911-3914`).
  - `/api/modelos/fases` (`packages/server/src/server.ts:1876-1906`): toma la fila más reciente de cada fase como «usado»; una fila medida sin modelo taparía la última que sí lo trae. Hay que excluirla de esa elección para conservar la respuesta actual.
  - El parte diario de `hermes` (`packages/cli/src/hermes.ts:1486-1515`): suma `duracionMs` por fase y lista los modelos; con filas nuevas la suma crece (es lo que se pide) y `modelos` no debe listar `""`.
  - La línea WIP de `delegation advance` (`packages/cli/src/delegation.ts:277-300`): hoy nombra solo el ticket y su recibo; si la fase deja una fila en `fases.jsonl` del worktree, esa fila tiene que entrar en el commit WIP o se pierde al quitar el worktree.
  - El brief de subagente (`packages/engine/src/journey-brief.ts:288-365`): lista los comandos por fase; si hay marca de inicio, va primero en cada fase.
  - Pruebas existentes que leen el registro: `tests/jornada-ejecucion.test.ts:246`, `:307`, `:407-500`, `tests/jornada-preparacion.test.ts:268`, `tests/agente-revisor.test.ts:190`, `:1004`, `:1188`, `tests/routing.test.ts:1604`, `tests/vigilante-jornada.test.ts:147-212`, `tests/delegation-fase.test.ts:289-307` y `tests/journey-brief-comandos.test.ts:49-85`.
- Archivos y flujo investigados: `packages/engine/src/journey-phases.ts` (tipo, escritor y lector), `packages/engine/src/fases.ts` (tramos desde eventos), `packages/engine/src/transition.ts:138-170` (la transición escribe el evento con `at` bajo el lock), `packages/engine/src/autonomous-run.ts:355-390` y `packages/engine/src/journey-preparation.ts:205-300` (los ejecutores sin sesión, que lanzan al cliente con `VALMEN_UNATTENDED=1`, `packages/engine/src/plan-approval.ts:31`), `packages/cli/src/delegation.ts:164-396` y `:500-535`, `packages/cli/src/main.ts:1330-1375`, `packages/mcp/src/tools.ts:3699-3720`, los tres lectores y `.gitattributes` (`fases.jsonl merge=union`).
- Riesgos y compatibilidad:
  - Doble fila: el ejecutor de la jornada sin sesión corre `valmen transition` dentro de una corrida que ya registra su fila. Se evita omitiendo la fila medida cuando `VALMEN_UNATTENDED` está puesto, la misma marca que ya usa la aprobación.
  - Filas viejas: `leerFases` (`packages/engine/src/journey-phases.ts:88-114`) filtra por `kind` y `version: 1`. Los campos nuevos son opcionales al leer y `version` sigue en 1, así que un lector anterior no pierde filas; una fila vieja se lee con `inicio`/`fin` en `null` y su medición deducida (`declarada` si `resultado` es «declarado», `medida` si no).
  - Una marca de inicio con `kind` distinto no la lee `leerFases` como fila, así que ningún lector actual la cuenta como sesión.
  - Concurrencia entre worktrees: `fases.jsonl` se une por líneas (`.gitattributes`, `merge=union`) y el integrador lo une con `unirRegistro`; anexar filas en cada rama no genera conflicto.
  - Llamada en proceso: las pruebas de la jornada llaman a `transition` del motor directamente; por eso la fila medida se escribe en los cuatro puntos de entrada (CLI, MCP y los dos de la delegación) y no dentro de `transition`, que dejaría filas extra en esas pruebas.
- Impactos de sync, migración, Docker o despliegue: ninguno; es un archivo del registro local, append-only, con campos nuevos opcionales y compatibles con las filas existentes.

## Plan

- Gate de plan y aprobación: compuerta `plan` con el evaluador `cascade`; la aprueba la política por defecto del PO si da APPROVE (`valmen approve-by-authorization`), y un REVIEW lo decide el revisor (`valmen review-agent --record`). No es SECURITY, migración, despliegue ni riesgo alto. El PO ratifica D-001 a D-004 y esta aprobación con `valmen ratify` antes de cerrar.
- Alcance: R-MED-001 —la fila medida de análisis, plan e implementación de un subagente o una sesión, con inicio, fin, duración y medición, y la fila declarada distinguible—. Exclusiones: el consumo desde la transcripción y el modelo real de la fila (R-MED-002, FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113); el reporte de worktrees (R-MED-003); la verificación, que es del responsable y no la cierra un subagente; los ejecutores de la jornada sin sesión (`autonomous-run.ts`, `journey-preparation.ts`) no cambian de comportamiento; sin dependencias nuevas.
- Decisiones del agente: D-001 (inicio desde la marca de `valmen delegation start`, con respaldo en el tramo del workflow), D-002 (la fila se escribe en los cuatro puntos de entrada y se omite con `VALMEN_UNATTENDED`), D-003 (ejecutor `sesion`, modelo vacío, resultado `medido`), D-004 (campos nuevos opcionales, `version` sigue en 1).
- Responsables: implementación, el agente con el modelo de la fase (perfil `claude-code-completo`, claude-sonnet-5-5); pruebas del responsable y ratificación, el PO.
- Dependencias: ninguna. FEATURE-CLI-CONSUMO-DESDE-TRANSCRIPCION-20261113 puede apoyarse en la fila medida, no al revés.
- Pruebas existentes que el plan cambia a propósito (regla de pruebas en rojo): ninguna. Se revisaron las que leen el registro o la salida tocada y siguen valiendo sin editarse: `tests/jornada-ejecucion.test.ts:246`, `:307`, `:407-500` (llaman a `transition` del motor en proceso, que no escribe la fila por D-002), `tests/jornada-preparacion.test.ts:268`, `tests/agente-revisor.test.ts:190`, `:995-1008`, `:1188-1206`, `tests/routing.test.ts:1604`, `tests/vigilante-jornada.test.ts:147-212`, `tests/delegation-fase.test.ts:289-307` (`toContain` del ticket y el recibo; `fases.jsonl` se agrega al final) y `tests/journey-brief-comandos.test.ts:49-85` (`enOrden` comprueba el orden relativo; la marca va antes). Cualquier prueba existente que se ponga en rojo detiene la implementación y se reporta en el ticket.
- Consumidores cuyo comportamiento cambia (compatibilidad hacia atrás):
  - `leerFases` (`packages/engine/src/journey-phases.ts:88-114`): cada fila sale con `inicio`, `fin`, `medicion` y `origenDelInicio`; las filas viejas, con `inicio`/`fin` en `null`, `medicion` deducida de `resultado` y `origenDelInicio` en `null`. Las marcas `journey-phase-start` no salen como filas.
  - El parte diario de `hermes` (`packages/cli/src/hermes.ts:1497-1513`): `duracionMs` por fase suma también las filas medidas (cambio buscado); `modelos` deja fuera el modelo vacío, que se cuenta en `sinReportarModelo` como hoy.
  - `/api/modelos/fases` (`packages/server/src/server.ts:1876-1906`): la elección de «usado» ignora las filas con modelo vacío; la respuesta queda igual que hoy para los mismos datos de antes.
  - `productoresDelTicket` (`packages/engine/src/reviewer.ts:165-183`): sin cambio de código; la fila medida con modelo vacío se descarta en `:178`, así que `review-agent --producer` (`packages/cli/src/commands.ts:3911-3914`) sigue registrando la declarada.
  - `delegation advance --phase` (`packages/cli/src/delegation.ts:277-300`): la línea WIP nombra además `.valmen/journeys/fases.jsonl` cuando está sucio, al final de la lista; sigue sin nombrar `tickets/index.md` ni usar `-A`.
  - El brief de subagente (`packages/engine/src/journey-brief.ts:288-365`): cada fase de análisis, plan e implementación lleva primero `valmen delegation start --id <ID> --phase <fase>`.
  - `valmen transition` (`packages/cli/src/main.ts:1349`) y `mover_ticket` (`packages/mcp/src/tools.ts:3703`): a `analyzed`, `planned` o `awaiting_user_tests` anexan una fila en `fases.jsonl`; su salida no cambia.
- Pasos ordenados:
  1. Pruebas primero, en rojo: `tests/fases-duracion-real.test.ts` con un proyecto temporal (`writeFixtureTicket`, `tests/helpers/fixtures.ts`), eventos con `at` fijos y un reloj inyectado; casos de C1–C18. Se observan en rojo antes del paso 2. (C1–C18)
  2. `packages/engine/src/journey-phases.ts`: `RegistroDeFase` gana `inicio: string | null`, `fin: string | null`, `medicion: "medida" | "declarada"` y `origenDelInicio: string | null`; `registrarFase` los acepta opcionales (por defecto `fin = registradoEn`, `inicio = fin − duracionMs`, `medicion` «declarada» si `resultado` es «declarado», si no «medida»); `leerFases` completa las filas viejas igual. Nuevo `registrarInicioDeFase(root, { ticketId, fase, at })` anexa `{kind: "journey-phase-start", version: 1, ...}`. Nuevo `registrarFaseDeCierre({ root, ticketId, ticketText, to, env, ahora })`: mapea `analyzed → analysis`, `planned → plan`, `awaiting_user_tests → implementation` (otro destino o `env.VALMEN_UNATTENDED` no vacío → no escribe y devuelve `null`); toma de `fasesPorTicket` (`packages/engine/src/fases.ts:137`) el tramo que la transición acaba de cerrar; el inicio es la última marca de ese ticket y esa fase con `at` ≥ el inicio del tramo, o el inicio del tramo, y `origenDelInicio` dice cuál («marca de delegation start» o «transición a <estado>»/«creación del ticket»); escribe la fila con `ejecutor: "sesion"`, `modelo: ""`, `esfuerzo: ""`, `resultado: "medido"`, `duracionMs = fin − inicio`. (C1–C7, C11–C13)
  3. Puntos de entrada (D-002): después de `transition(...)` llaman a `registrarFaseDeCierre` con el texto del ticket ya movido y `process.env`: `packages/cli/src/main.ts:1349`, `packages/mcp/src/tools.ts:3703`, `packages/cli/src/delegation.ts:350` (`cerrarFase`) y `:530` (`closeDelegated`). Un error al anexar la fila no deshace la transición: se informa en stderr y la salida sigue. (C1, C8–C12)
  4. `packages/cli/src/delegation.ts`: subcomando `delegation start --id <ID> --phase analysis|plan|implementation`, despachado en `runDelegation` (`:659`) como `advance --phase`, sin pedir delegación; llama a `registrarInicioDeFase` y responde una línea. `packages/cli/src/command-table.ts` y la ayuda de `packages/cli/src/main.ts:318` lo documentan. `lineaWip` (`:277`) agrega `rutaDeGit(root, fasesPath(root))` al final de los candidatos. (C5, C17)
  5. `packages/engine/src/journey-brief.ts` `compuertasPorFase` (`:288`): primer comando de análisis, plan e implementación, `valmen delegation start --id ${ticketId} --phase <fase>`. (C18)
  6. Lectores: `packages/server/src/server.ts:1876` filtra `modelo !== ""` al elegir «usado»; `packages/cli/src/hermes.ts:1500` deja fuera el modelo vacío de `modelos`. (C15, C16)
  7. Regresión de lo tocado, sin editar pruebas existentes: `npx vitest run tests/jornada-ejecucion.test.ts tests/jornada-preparacion.test.ts tests/agente-revisor.test.ts tests/routing.test.ts tests/vigilante-jornada.test.ts` (C19) y `npx vitest run tests/delegation-fase.test.ts tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/transitions.test.ts tests/gitattributes-registros.test.ts` (C20). Después `npx tsc -p tsconfig.json --noEmit`, `npx eslint` y `npx prettier --check` sobre los archivos tocados, y `valmen secrets` antes del commit.
- Pseudocódigo del cierre:
  ```text
  registrarFaseDeCierre(req):
    fase = {analyzed: analysis, planned: plan, awaiting_user_tests: implementation}[req.to]
    si fase es nula o env.VALMEN_UNATTENDED: return null
    tramos = fasesPorTicket(eventos(req.ticketText))
    cerrado = tramos[len-2]            # el último es el que se acaba de abrir
    marca = última journey-phase-start de (ticketId, fase) con at >= cerrado.inicio
    inicio = marca?.at ?? cerrado.inicio ; fin = cerrado.fin
    si inicio o fin nulos: return null  # un hueco no se rellena
    registrarFase({..., inicio, fin, duracionMs: fin - inicio, medicion: medida, origenDelInicio})
  ```
- Impactos declarados: ninguno de sincronización, migración ni contenedores; el registro es un archivo local append-only, unido por líneas entre ramas, y no construye ni publica imágenes.
- Tamaño previsto: unas 470 líneas (190 de producción, 280 de pruebas), 20 criterios.
- Si excede el tope: no excede el tope (`delivery-budget: 900`); con 20 criterios sigue en un ticket: la marca de inicio y la fila de cierre se prueban juntas.
- Entrega prevista: desde la raíz del worktree, `npx vitest run tests/fases-duracion-real.test.ts` en verde, más la regresión del paso 7. Validación manual del PO: en un ticket de prueba, `valmen delegation start --id <ID> --phase implementation`, esperar unos minutos, `valmen transition ... --to awaiting_user_tests`, y ver en `.valmen/journeys/fases.jsonl` una fila de implementation con `medicion: "medida"` y `duracionMs` igual a esos minutos. Requiere `npm run build`.
- Rollback (obligatorio): revertir el commit del ticket. Las filas y marcas ya anexadas a `fases.jsonl` se quedan (es append-only): los lectores anteriores ignoran las marcas por su `kind` y leen las filas medidas como cualquier otra.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1. (R-MED-001) Un ticket que pasó 14 minutos en `in_progress` deja al pasar a `awaiting_user_tests` una fila de `implementation` con `duracionMs` 840000.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C2. Esa fila de implementación lleva `medicion: "medida"`.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C3. El `inicio` de esa fila es el `at` de la transición a `in_progress`.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C4. El `fin` de esa fila es el `at` de la transición a `awaiting_user_tests`.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C5. Con una marca de `valmen delegation start --phase analysis` posterior a la creación, la fila de análisis toma su inicio de la marca.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C6. Sin marca de inicio, la fila de análisis toma su inicio de la creación del ticket con `origenDelInicio` «creación del ticket».
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C7. Una marca de inicio anterior a la apertura del tramo no se usa como inicio.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C8. `valmen transition --to analyzed` deja una fila de análisis medida.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C9. `mover_ticket` a `planned` deja una fila de plan medida.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C10. `valmen delegation advance --phase analysis` deja una fila de análisis medida.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C11. El paso a `awaiting_user_tests` de `valmen delegation close` deja una fila de implementación medida.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C12. Con `VALMEN_UNATTENDED=1`, `valmen transition --to analyzed` no anexa ninguna fila.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C13. La fila de `review-agent --producer` se lee con `medicion: "declarada"`.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C14. Una fila anterior sin los campos nuevos se lee con `inicio` en `null`.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C15. `/api/modelos/fases` sigue mostrando como «usado» la última fila de la fase que trae modelo.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C16. El parte diario no lista el modelo vacío entre los modelos de la fase.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C17. La línea WIP de `delegation advance --phase` nombra `.valmen/journeys/fases.jsonl` cuando la fase anexó una fila.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C18. El brief de subagente lista `valmen delegation start --id <ID> --phase implementation` antes de la transición a `in_progress`.
      <!-- test: npx vitest run tests/fases-duracion-real.test.ts -->
- [x] C19. Las pruebas existentes que leen el registro de fases siguen en verde sin editarse.
      <!-- test: npx vitest run tests/jornada-ejecucion.test.ts tests/jornada-preparacion.test.ts tests/agente-revisor.test.ts tests/routing.test.ts tests/vigilante-jornada.test.ts -->
- [x] C20. Las pruebas existentes de los comandos que cierran una fase siguen en verde sin editarse.
      <!-- test: npx vitest run tests/delegation-fase.test.ts tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/transitions.test.ts tests/gitattributes-registros.test.ts -->

## Puntos

```json
[]
```

## Implementación

Se siguió el plan aprobado, con las pruebas primero en rojo (`tests/fases-duracion-real.test.ts`, 17 de 18 en rojo antes de implementar; C13 ya pasaba porque su valor sale por defecto de `resultado: "declarado"`).

- `packages/engine/src/journey-phases.ts`: `RegistroDeFase` gana `inicio`, `fin`, `medicion` y `origenDelInicio` (opcionales al escribir, completados al leer las filas viejas); nuevos `registrarInicioDeFase`, `registrarFaseDeCierre` y `anotarFaseTrasTransicion` (D-004: `version` sigue en 1; el error al anexar se avisa y no deshace la transición).
- Puntos de entrada (D-002): `valmen transition` (`packages/cli/src/main.ts`), `mover_ticket` (`packages/mcp/src/tools.ts`), `cerrarFase` y `closeDelegated` (`packages/cli/src/delegation.ts`); se omite con `VALMEN_UNATTENDED`.
- `valmen delegation start --id <ID> --phase analysis|plan|implementation` (D-001) en `packages/cli/src/delegation.ts`, `command-table.ts` y la ayuda; `lineaWip` nombra `.valmen/journeys/fases.jsonl` al final.
- `packages/engine/src/journey-brief.ts`: `delegation start` es el primer comando de análisis, plan e implementación.
- Lectores: `packages/server/src/server.ts` (el «usado» ignora el modelo vacío) y `packages/cli/src/hermes.ts` (`modelos` sin el modelo vacío).
- D-003: la fila de cierre lleva `ejecutor: "sesion"`, modelo vacío y `resultado: "medido"`.

Ninguna prueba existente se editó.

## Pruebas

Directorio de ejecución: la raíz del worktree/repositorio. Requisito de ambiente: Node 24 y `npm run build` hecho.

- `npx vitest run tests/fases-duracion-real.test.ts` — esperado: 18 de 18 en verde (C1–C18).
- `npx vitest run tests/jornada-ejecucion.test.ts tests/jornada-preparacion.test.ts tests/agente-revisor.test.ts tests/routing.test.ts tests/vigilante-jornada.test.ts` — esperado: 231 de 231 en verde (C19).
- `npx vitest run tests/delegation-fase.test.ts tests/delegation.test.ts tests/journey-brief-comandos.test.ts tests/transitions.test.ts tests/gitattributes-registros.test.ts` — esperado: 54 de 54 en verde (C20).
- `npx tsc -p tsconfig.json --noEmit`: sin errores en lo tocado (los que salen en `tests/comando-unico-ngtest.test.ts`, `tests/gate-mismo-estado.test.ts` y `tests/gate-reuso-arbol.test.ts` ya estaban); `npx eslint` sobre los archivos tocados: sin salida.

Validación manual del PO: en un ticket de prueba, `valmen delegation start --id <ID> --phase implementation`, esperar unos minutos, `valmen transition --id <ID> --entity ticket --to awaiting_user_tests`, y ver en `.valmen/journeys/fases.jsonl` una fila de `implementation` con `medicion: "medida"` y `duracionMs` igual a esos minutos. Requiere `npm run build`.

- Resultado del PO: Si ya hiciste las pruebas y pasaron ratifica y cierra. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: tests/fases-duracion-real.test.ts 18/18 y 285 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-13",
    "build_reference": "commit:be6d9cc430d7e4552ae4dbe0be51e5f334bfe492",
    "environment": "checkout principal, Node 24, main en be6d9cc4",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-13",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Si ya hiciste las pruebas y pasaron ratifica y cierra"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-13",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de corrida-liviana en verde: `npx vitest run` — 6201 pasan, 49 omitidas y 2 fallan: tests/qa-agent.test.ts y tests/qa-por-politica.test.ts, las de BUGFIX-TESTS-QA-AGENT-AUTORIZACION-VENCIDA-20261109 (vencen por fecha; el PO decidió el 2026-11-09 «Verde + BUGFIX aparte»). La primera corrida tuvo 8 rojos causados por el sprint (skill corrida-orquestada sobre el tope, Hermes sin guion_pruebas_po, brief sin registrar_consumo_ia), corregidos en 76e0c56e y a8c2f5a4 sin editar pruebas existentes.",
    "reference": "commit:a8c2f5a4c26bdc34888b622c4af24a364a285baa",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-13",
    "kind": "x-e2e",
    "description": ".valmen/features/corrida-liviana/e2e/e2e-feature-20261113.md: 10 de 10 flujos OK sobre un clon; no verificado: cierre sin manual: (exige confirmación del PO), evaluador cascade en R-CTX-004 (se ejerció con jev) y la etiqueta integrado de delegation finish",
    "reference": "commit:1c791c3a631df5a107967a93e38128c1d7aa7113",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-13",
    "kind": "automated-test",
    "description": "tests/fases-duracion-real.test.ts 18/18 y 285 de regresión; suite completa del sprint (2 fallos conocidos, vencidos por fecha); E2E de la feature 10/10",
    "reference": "worktree:sha256:d3745742fd9768fa0cf91c4875b4405cd59e48462783c2767a4b2fa4e321f14d",
    "point_id": null,
    "affected_files": [
      "packages/engine/src/journey-phases.ts",
      "packages/cli/src/delegation.ts"
    ]
  }
]
```

## Retests

```json
[]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-13",
    "technical_summary": "Marca de inicio con valmen delegation start y fila medida con inicio, fin y duración al cerrar cada fase; la fila declarada se distingue.",
    "functional_summary": "El registro de fases dice cuánto tardó de verdad cada fase, incluida la implementación.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Ninguno: cambio del harness, sin despliegue."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente de implementación sonnet, sin números de sesión expuestos",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a5fc3289f0c0012f1",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a5fc3289f0c0012f1, leído de su transcripción. claude-opus-5-5: entrada 94, escritura de caché 137703, lectura de caché 5830710, salida 33156. El total incluye la caché leída.",
    "input_tokens": 137797,
    "output_tokens": 33156,
    "total_tokens": 6001663,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-a5fc3289f0c0012f1",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-13",
    "session_reference": "9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-adad93235fe863455",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-adad93235fe863455, leído de su transcripción. claude-sonnet-5-5: entrada 110, escritura de caché 149490, lectura de caché 7779321, salida 41438. El total incluye la caché leída.",
    "input_tokens": 149600,
    "output_tokens": 41438,
    "total_tokens": 7970359,
    "estimated_cost_usd": null,
    "source": "claude:9599b495-a511-43fd-8ea5-e99b5a0976d8/agent-adad93235fe863455",
    "confidence": "high",
    "id": "CONSUMO-003"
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
    "date": "2026-11-13",
    "at": "2026-11-14T02:24:12.365Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-13",
    "at": "2026-11-14T03:06:13.825Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-13",
    "at": "2026-11-14T03:07:32.824Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde sale el inicio de una fase de subagente?\",\"eleccion\":\"De una marca de inicio que escribe el nuevo valmen delegation start --id <ID> --phase analysis|plan|implementation (kind journey-phase-start en fases.jsonl), primer comando de cada fase en el brief; sin marca, del evento del workflow que abrió el tramo (fasesPorTicket), y la fila dice cuál usó en origenDelInicio\",\"alternativas\":[\"solo el tramo del workflow\",\"marca de inicio con respaldo en el tramo\",\"que valmen resume escriba la marca\"],\"criterio\":\"El tramo intake incluye la espera en cola de los tickets creados en lote (H1); resume y el brief son de solo lectura por contrato; el respaldo conserva una medida cuando falta la marca\",\"fuente\":\"packages/engine/src/fases.ts:137; packages/engine/src/journey-brief.ts:1-7\",\"reversion\":\"Quitar el subcomando y la línea del brief: el inicio vuelve a salir del tramo del workflow\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-13",
    "at": "2026-11-14T03:07:33.186Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Dónde se escribe la fila medida al cerrar la fase?\",\"eleccion\":\"En los cuatro puntos de entrada que cierran una fase (valmen transition, mover_ticket, delegation advance --phase y el paso a awaiting_user_tests de closeDelegated), no dentro de transition() del motor; se omite con VALMEN_UNATTENDED puesto\",\"alternativas\":[\"dentro de transition() del motor\",\"en los puntos de entrada del CLI y el MCP\"],\"criterio\":\"Las pruebas de la jornada llaman a transition() en proceso y leen la primera fila del ticket; el ejecutor sin sesión ya registra su fila y se lanza con VALMEN_UNATTENDED=1, así no hay doble fila\",\"fuente\":\"packages/cli/src/main.ts:1349; packages/mcp/src/tools.ts:3703; packages/cli/src/delegation.ts:350; packages/cli/src/delegation.ts:530; packages/engine/src/plan-approval.ts:31; tests/jornada-ejecucion.test.ts:483\",\"reversion\":\"Quitar la llamada en los cuatro puntos: el registro vuelve a dejar solo las filas de la jornada\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-13",
    "at": "2026-11-14T03:07:33.543Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué modelo y ejecutor lleva la fila medida?\",\"eleccion\":\"ejecutor sesion, modelo vacío (sin reportar), modeloUsado y costeUsd null, resultado medido; el modelo real lo une R-MED-002 con la transcripción\",\"alternativas\":[\"el modelo del perfil de la fase\",\"vacío, sin reportar\"],\"criterio\":\"La transición no sabe qué modelo corrió el subagente (H2); un modelo del perfil se leería como el productor en productoresDelTicket y cambiaría el revisor elegido; vacío se descarta en reviewer.ts:178\",\"fuente\":\"packages/engine/src/reviewer.ts:165-183; .valmen/features/corrida-liviana/spec/p5-medicion/spec.md\",\"reversion\":\"Revertir el commit del ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-13",
    "at": "2026-11-14T03:07:33.902Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo crece el formato de la fila sin romper a los lectores?\",\"eleccion\":\"Campos nuevos inicio, fin, medicion (medida|declarada) y origenDelInicio, opcionales al leer; version sigue en 1; una fila vieja se lee con inicio y fin null y medicion deducida de resultado\",\"alternativas\":[\"version 2\",\"campos opcionales con version 1\"],\"criterio\":\"leerFases y los lectores filtran version === 1: subirla escondería las filas nuevas a un binario anterior; .gitattributes une fases.jsonl por líneas\",\"fuente\":\"packages/engine/src/journey-phases.ts:96-107; .gitattributes\",\"reversion\":\"Revertir el commit: las filas escritas con campos de más se siguen leyendo\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-13",
    "at": "2026-11-14T03:09:22.631Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-13",
    "at": "2026-11-14T03:13:34.841Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO)\",\"source\":\"revisor\",\"quote\":\"El plan respalda las cinco proposiciones. Cada criterio tiene paso y prueba asignados, el diseño sigue el diagnóstico y los cambios en los lectores existentes están acotados.\",\"planHash\":\"sha256:7d6aa9d40a7831adc1ce923c63f791824cb3c2c022c2b94913a589518c2b8302\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"reviewerModel\":\"claude-sonnet-5-5\",\"stage\":\"plan\",\"receiptId\":\"GR-20261113-FEATURE-ENGINE-FASES-DURACION-REAL-20261113-plan-1\",\"receiptStateHash\":\"sha256:edf4f52bc05072abdec3de506b02a286aca6788b7deb2fbf9217d079ce3ff660\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-13",
    "at": "2026-11-14T03:13:43.715Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: revisor claude-code/claude-sonnet-5-5 (autorización POLITICA-POR-DEFECTO) (fuente revisor, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:7d6aa9d40a7831adc1ce923c63f791824cb3c2c022c2b94913a589518c2b8302."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-13",
    "at": "2026-11-14T03:13:43.715Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-13",
    "at": "2026-11-14T03:20:52.004Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-13",
    "at": "2026-11-14T03:21:25.011Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-13",
    "at": "2026-11-14T03:21:25.735Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-13",
    "at": "2026-11-14T03:21:49.841Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":845,\"borradas\":7,\"total\":852,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/cli/src/command-table.ts\",\"packages/cli/src/delegation.ts\",\"packages/cli/src/hermes.ts\",\"packages/cli/src/main.ts\",\"packages/engine/src/journey-brief.ts\",\"packages/engine/src/journey-phases.ts\",\"packages/mcp/src/tools.ts\",\"packages/server/src/server.ts\",\"tests/fases-duracion-real.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-13",
    "at": "2026-11-14T04:02:07.584Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-13",
    "at": "2026-11-14T04:43:57.806Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:15.876Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"juan andrade\",\"quote\":\"Si ya hiciste las pruebas y pasaron ratifica y cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:16.362Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:16.575Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:16.771Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:16.981Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:17.244Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:17.425Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:17.611Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:17.794Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-13",
    "at": "2026-11-14T04:49:17.996Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
