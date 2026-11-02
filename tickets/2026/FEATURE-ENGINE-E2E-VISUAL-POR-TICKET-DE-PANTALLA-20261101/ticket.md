---
schema_version: 2
id: FEATURE-ENGINE-E2E-VISUAL-POR-TICKET-DE-PANTALLA-20261101
title: E2E visual en claro, oscuro y 390 px antes de pedir la ratificación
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
created: 2026-11-01
updated: 2026-11-01
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-ENGINE-E2E-VISUAL-POR-TICKET-DE-PANTALLA-20261101

## Solicitud original

Parte del sprint: Lo que se apoya en las bases: el paso compuesto que cierra la fase con WIP, el cierre de la delegación al terminar, el E2E visual por ticket de pantalla y la calibración de plan contra los recibos reales.
- R-E2V-001: El siguiente paso DEBE pedir E2E visual para los tickets que tocan la interfaz
- R-E2V-002: La evidencia visual DEBE cubrir tema claro, tema oscuro y 390 px
- R-E2V-003: La ratificación DEBE pedirse después del E2E visual
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El siguiente paso DEBE pedir E2E visual para los tickets que tocan la interfaz La evidencia visual DEBE cubrir tema claro, tema oscuro y 390 px La ratificación DEBE pedirse después del E2E visual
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

- Alcance: el siguiente paso de la jornada (`valmen journey next --wave`), la medición de la entrega que registra el evento `delivery-size` y la receta de cierre de la skill `corrida-orquestada` (`referencias/cierre.md`, sin tocar `SKILL.md`). Spec `.valmen/features/corrida-eficiente/spec/s6-e2e-visual/spec.md` y diseño D4 (`.valmen/features/corrida-eficiente/design.md:29-32`).
- Usuario o rol afectado: el orquestador de una corrida orquestada y el PO que ratifica en lote al cierre; en SaiOpenCloud, los tickets que tocan `FrontEnd/src/**`.
- Comportamiento actual: el motor solo pide un E2E por feature (`x-e2e`) y lo da por hecho con cualquier evidencia de ese tipo; no sabe qué ticket tocó la interfaz ni exige capturas en claro, oscuro y 390 px, y la skill pide la ratificación tras el reporte sin condicionarla a un E2E visual. En la revisión que origina la feature, la evidencia visual se copió igual en todos los tickets.
- Comportamiento esperado: con `e2e-visual-paths` declarado (globs de interfaz del proyecto), cada ticket entregado de una feature cuya entrega toca esos archivos y no tiene una evidencia `x-e2e-visual` propia con sus capturas de claro, oscuro y 390 px recibe en `journey next --wave` un paso que lo nombra y pide su E2E visual (R-E2V-001, R-E2V-002); sin la clave, el paso es el de hoy; mientras ese paso esté pendiente no aparece el paso del reporte con la ratificación en lote, y la skill manda correr el E2E visual antes de la pregunta de ratificación (R-E2V-003).

## Diagnóstico

- Causa comprobada (con `ruta:línea`): `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts:56-154`) conoce cuatro tipos de paso (`:23`, orden en `:45-50`) y ninguno es visual: el paso `e2e` (`:88-104`) se arma por feature, solo cuando todos sus tickets están entregados, y `tieneEvidenciaE2E` (`:166-182`) acepta cualquier entrada `kind: "x-e2e"` (`KIND_E2E`, `packages/engine/src/journey-report.ts:40`) sin mirar qué dice ni qué archivos tocó el ticket. El motor no tiene de dónde saber qué archivos tocó una entrega ya integrada: `medirEntrega` (`packages/engine/src/tamano-entrega.ts:35-55`) recorre las rutas del `git diff --numstat -z` pero solo devuelve totales (`EntregaMedida`, `:17-21`), y `textoDelEvento` (`:120-133`) escribe en `delivery-size` añadidas, borradas, total, tope y vía, sin rutas. Ningún lector de `.valmen/config.yaml` conoce `e2e-visual-paths` (búsqueda `git grep e2e-visual -- packages` sin resultados); el lector genérico de listas es `configList` (`packages/engine/src/discovery.ts:111-130`). El único comparador de pantallas del motor, `esPantalla` (`packages/engine/src/manuales.ts:255-268`), solo admite el prefijo `**/` y la igualdad exacta: `FrontEnd/src/**`, el ejemplo de la spec, no coincide con nada. La ratificación en lote solo la nombra el paso `reporte` (`journey-next-step.ts:141-151`), que aparece cuando no queda ningún otro paso (`:141`); y la receta de cierre (`skills/corrida-orquestada/referencias/cierre.md:5-10` y `:16-18`) pide el E2E `x-e2e` y luego «una sola pregunta de ratificación», sin E2E visual.
- Hipótesis pendientes: ninguna bloquea el plan; tres se resuelven con `valmen agent-decision` a ratificar. H-1 (de dónde salen las rutas tocadas): la entrega integrada se mide en los dos caminos de integración, `integrarWorktree` (`packages/engine/src/worktree-integrar.ts:146-150`, evento en `:196-201`) y el commit por ticket de la jornada (`packages/engine/src/integration-commit.ts:340-353`), los dos con `registrarEntrega`; registrar ahí las rutas contadas cubre ambos sin tocar git en el siguiente paso, que sigue siendo de solo lectura. Un ticket sin evento con rutas (entregado sin integrar, o integrado antes de este cambio) usa las rutas citadas entre backticks en su `## Plan`, con el mismo patrón de cita que `interfazDelTicket` (`packages/engine/src/interfaz.ts:62-69`): pide de más antes que de menos. H-2 (qué evidencia cuenta): una `x-e2e-visual` cuenta si su descripción nombra «claro», «oscuro» y «390» y no es idéntica a la de otro ticket de la misma jornada (escenario «Dos tickets de pantalla» de R-E2V-002); la que no cumple deja un aviso con el ticket y lo que falta. H-3 (dónde va la receta): `SKILL.md` pesa 6324 B (`wc -c`) contra `skill-budget: 6500` (`.valmen/config.yaml:41`) y la edita después DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101; un archivo nuevo en `referencias/` quedaría huérfano, porque `tests/skills-catalogo-tope.test.ts:94-101` y `:162` exigen que cada referencia esté citada desde el cuerpo; la receta va en `referencias/cierre.md`, que el cuerpo ya cita, en el catálogo y en `.valmen/skills/`.
- Consumidores afectados: `journeyNextCommand` (`packages/cli/src/commands.ts:4344-4391`, llamada en `:4380-4381`), único consumidor de `siguientePasoDeJornada` y `renderSiguientePasoDeJornada`; `TipoDePasoDeJornada` no se usa fuera del módulo (`git grep TipoDePasoDeJornada -- packages`). `registrarEntrega` y `textoDelEvento` los usan `worktree-integrar.ts:150` y `:200` e `integration-commit.ts:347` y `:352`; `entregaDeLosEventos` lo usa `packages/engine/src/journey-handoff.ts:171-192`, que copia campo por campo y no ve un campo nuevo. Pruebas existentes que fijan lo tocado: `tests/jornada-siguiente-paso.test.ts:128-305` (pasos E2E, cierre, reporte; `:261` exige `["e2e"]` exacto, sin la clave nueva), `tests/journey-ola-cli.test.ts:40-90` y `tests/retiro-disparador.test.ts:360-375` (salida de `journey next --wave`), `tests/entrega-tope.test.ts:56-92`, `:180-195`, `:299-310` y `:358-359` (medición y evento, con `toMatchObject`), `tests/worktree-integrar.test.ts:226` y `:383`, `tests/skill-corrida-orquestada.test.ts:34-43` y `:226-252` (recorrido con `referencias/*.md`: `x-e2e`, ratificación con `valmen ratify`), `tests/contexto-orquestador.test.ts:163-185` y `tests/skills-catalogo-tope.test.ts:153-162` (citas y huérfanas).
- Archivos y flujo investigados: `journey next --wave` → `journeyNextCommand` (`packages/cli/src/commands.ts:4344`) → `calcularOlaDeJornada` (`packages/engine/src/journey-wave.ts:234-276`, entregados según `ESTADOS_ENTREGADOS`) → `siguientePasoDeJornada` (`packages/engine/src/journey-next-step.ts:56`) → por feature (`procedenciaDeTicket`, `:63-71`) el paso `e2e` y el de cierre → `renderSiguientePasoDeJornada` (`:185-194`). Integración: `packages/engine/src/worktree-integrar.ts:136-150` (`rutasQueCuentan` y `--numstat -z`), `packages/engine/src/integration-commit.ts:338-353` (`--cached --numstat -z`), `packages/engine/src/tamano-entrega.ts:28-29` (`noCuenta`: registro del harness y generados). Evidencia: `packages/core/src/contract.ts:253` (`CUSTOM_EVIDENCE_KIND_RE`: `x-e2e-visual` ya es un tipo válido) y `packages/engine/src/append.ts:237-273`. Skill: `skills/corrida-orquestada/SKILL.md:64` y `:68` (citan `referencias/cierre.md`), `skills/corrida-orquestada/referencias/cierre.md` y su copia `.valmen/skills/corrida-orquestada/referencias/cierre.md` (hoy idénticas, `diff -r`). Memoria: `valmen memory search` devolvió AP-014 y AP-009, sin relación con el E2E visual.
- Riesgos y compatibilidad: sin `e2e-visual-paths` el resultado de `siguientePasoDeJornada` es el de hoy (escenario «Proyecto sin la clave»), y la clave es opcional: este ticket no modifica `.valmen/config.yaml`; si el harness la quiere, la pone el orquestador. El campo `rutas` nuevo en `delivery-size` es aditivo: los lectores existentes leen campos con nombre y las pruebas usan `toMatchObject`; los eventos ya escritos no se reescriben (append-only) y caen en la lectura de `## Plan`. Un ticket que toca muchas rutas engorda el evento; el tope de 900 líneas por entrega (`delivery-budget`) lo acota. Un glob mal escrito en la clave no lanza: no coincide y no pide nada. El paso nuevo va antes del `e2e` en el orden y, como cualquier paso, impide el del reporte: es el efecto buscado por R-E2V-003.
- Impactos de sync, migración, Docker o despliegue: ninguno; cambia el motor del propio harness, una referencia de su skill y su copia, sin datos sincronizados, migraciones, imágenes ni despliegue.

## Plan

- Gate de plan y aprobación: pendiente de la compuerta `plan` (evaluador `cascade`); con APPROVE la aprueba la política por defecto del PO con `valmen approve-by-authorization`, y con REVIEW decide el revisor con `valmen review-agent --record`. No es SECURITY, ni de riesgo alto, ni tiene migración.
- Modo: harness completo (FEATURE que toca motor, CLI por salida y skill; varios módulos).
- Alcance: `packages/engine/src/tamano-entrega.ts`, un módulo nuevo `packages/engine/src/e2e-visual.ts`, `packages/engine/src/journey-next-step.ts`, la exportación en `packages/engine/src/index.ts`, `skills/corrida-orquestada/referencias/cierre.md` y su copia `.valmen/skills/corrida-orquestada/referencias/cierre.md`, y dos archivos de prueba nuevos. Exclusiones: `skills/corrida-orquestada/SKILL.md` y su copia (los toca DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101, D-003), `.valmen/config.yaml` (la clave `e2e-visual-paths` es opcional y la pone el orquestador, D-004), `add-evidence` y el contrato de evidencia (`x-e2e-visual` ya es válido por `packages/core/src/contract.ts:253`), `packages/cli/src/commands.ts` (`journeyNextCommand`, `:4344-4391`, imprime los pasos sin cambio) y los eventos ya escritos (append-only).
- Pasos ordenados:
  1. Prueba primero, motor y CLI: crear `tests/e2e-visual-por-ticket.test.ts` con el entorno de `tests/helpers/ola.js` (`crearEntornoOla`, `crearJornada`, `enJornada`, `ticketEn`), la feature `kardex` y el escritor de evidencia copiados del patrón de `tests/jornada-siguiente-paso.test.ts:46-126`, `appendEvent` para un `delivery-size` con `rutas`, y `.valmen/config.yaml` del entorno con `e2e-visual-paths: ["FrontEnd/src/**"]`. Pruebas con nombre: «C1 pide el E2E visual del ticket que tocó FrontEnd/src», «C2 el paso pide x-e2e-visual con capturas en claro, oscuro y 390 px», «C3 un ticket sin rutas de interfaz no recibe el paso», «C4 sin delivery-size con rutas usa las rutas citadas en el Plan», «C5 sin e2e-visual-paths los pasos son los de hoy», «C6 una evidencia con claro, oscuro y 390 quita el paso», «C7 una evidencia sin oscuro no quita el paso», «C8 el aviso nombra la captura que falta», «C9 dos tickets con la misma descripción siguen pidiendo su E2E visual», «C10 un ticket cerrado no recibe el paso», «C11 con el E2E visual pendiente no hay paso de reporte», «C12 journey next --wave imprime el E2E visual antes que el E2E de la feature» (por `journeyNextCommand`, como `tests/journey-ola-cli.test.ts:40`), «C13 coincideConGlob: ** cruza segmentos, * no cruza una barra», «C14 medirEntrega devuelve las rutas contadas sin registro ni generados» (con el ayudante `numstat` de `tests/entrega-tope.test.ts:47`), y «C15 integrar un worktree deja las rutas de la rama en delivery-size» (con `crearLaboratorio` y la integración de `tests/entrega-tope.test.ts:120-195`). Correr `npx vitest run tests/e2e-visual-por-ticket.test.ts` y observar en rojo C1-C4 y C6-C15; C5 pasa ya: es la regresión del comportamiento de hoy. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12, C13, C14, C15)
  2. Prueba primero, skill: crear `tests/skill-corrida-e2e-visual.test.ts`, que lee `skills/corrida-orquestada/referencias/cierre.md` y `.valmen/skills/corrida-orquestada/referencias/cierre.md`. Pruebas con nombre: «C16 la receta manda por ticket capturas en claro, oscuro y 390 px con rutas propias en x-e2e-visual», «C17 la pregunta de ratificación va después del E2E visual» (el índice de `x-e2e-visual` en el texto es menor que el de «una sola pregunta de ratificación», y la frase de la ratificación la condiciona a la evidencia anexada), «C18 la copia de .valmen/skills es idéntica a la del catálogo». Correr `npx vitest run tests/skill-corrida-e2e-visual.test.ts` y observar en rojo C16-C17; C18 pasa ya. (C16, C17, C18)
  3. `packages/engine/src/tamano-entrega.ts`: `EntregaMedida` (`:17-21`) suma `rutas: readonly string[]`; `medirEntrega` (`:35-55`) junta la ruta de cada fila que cuenta (el destino en un renombre; las de `noCuenta`, `:28-29`, no entran), ordenadas y sin repetir; `textoDelEvento` (`:120-133`) escribe `rutas` en el JSON; función nueva `rutasDeLaEntrega(eventos)` que devuelve las `rutas` del `delivery-size` más reciente que las trae, o `null`. `registrarEntrega` (`:80-84`) las lleva por el `...medida`, así `packages/engine/src/worktree-integrar.ts:150` y `:200` y `packages/engine/src/integration-commit.ts:347` y `:352` las registran sin cambio; `entregaDeLosEventos` (`:90-117`) y `packages/engine/src/journey-handoff.ts:171-192` no cambian. Verde de C14 y C15. (C14, C15)
  4. `packages/engine/src/e2e-visual.ts` (nuevo) y su `export *` en `packages/engine/src/index.ts`: `KIND_E2E_VISUAL = "x-e2e-visual"`; `patronesDeE2EVisual(root)` con `configList(root, "e2e-visual-paths")` (`packages/engine/src/discovery.ts:111-130`); `coincideConGlob(ruta, patron)` sin dependencias, donde `**` cruza segmentos y `*` no cruza `/` (D-004); `rutasDeInterfaz(doc, patrones)` con las rutas de `rutasDeLaEntrega` y, si es `null`, las citadas entre backticks en `## Plan` sin el sufijo `:línea` (patrón de `packages/engine/src/interfaz.ts:62-69`, D-001); `evidenciaVisual(doc)` que devuelve la última descripción `x-e2e-visual` y las capturas que le faltan de «claro», «oscuro» y «390» (D-002). Verde de C13. (C13)
  5. `packages/engine/src/journey-next-step.ts`: `TipoDePasoDeJornada` (`:23`) suma `"e2e-visual"` y `ORDEN` (`:45-50`) lo pone primero; en `siguientePasoDeJornada`, con `patronesDeE2EVisual(project.root)` no vacío, para cada ticket de una feature (`:63-71`) que está entregado (`estados`, `:61`) y no `closed`, con rutas de interfaz: si su evidencia visual está completa y su descripción no se repite en otro ticket de la jornada, no hay paso; si no, un paso `e2e-visual` con `tickets: [<ID>]`, las rutas de interfaz (hasta tres y «N más») y el texto «Corre el E2E visual de <ID> con capturas en tema claro, tema oscuro y 390 px de cada pantalla y anéxalo con `valmen add-evidence --id <ID> --kind x-e2e-visual --description "claro: <ruta>; oscuro: <ruta>; 390 px: <ruta>" --reference <commit:…>`.»; una evidencia incompleta deja el aviso «La evidencia x-e2e-visual de <ID> no cita la captura de <faltan>.» y una repetida, «La evidencia x-e2e-visual de <ID> repite la de <OTRO>: cada ticket cita sus propias capturas.». Sin la clave no se lee nada nuevo y el resultado es el de hoy. El paso `reporte` (`:141-151`) no cambia: aparece solo sin otros pasos, así que el E2E visual pendiente lo retrasa. Un ticket ilegible deja un aviso, como `tieneEvidenciaE2E` (`:166-182`). Verde de C1-C12. (C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12)
  6. `skills/corrida-orquestada/referencias/cierre.md`: sección nueva «## 2. El E2E visual de cada ticket de pantalla» entre «## 1. El E2E de la feature» y «Cerrar la feature» (las siguientes pasan a 3, 4 y 5), con la receta: con `e2e-visual-paths` declarado, por cada ticket que el «Siguiente paso de la jornada» nombra, una captura por pantalla del ticket en tema claro, otra en tema oscuro y otra a 390 px de ancho, guardadas con rutas propias del ticket, anexadas con `valmen add-evidence --id <ID> --kind x-e2e-visual --description "claro: <ruta>; oscuro: <ruta>; 390 px: <ruta>" --reference <commit:…>`, sin copiar la descripción de otro ticket; la navegación la hace un subagente Sonnet, o la persona si no hay ambiente. En «El reporte» (hoy `:16-18`) la frase de ratificación pasa a «Después, y solo con la evidencia `x-e2e-visual` de cada ticket de pantalla anexada, una sola pregunta de ratificación (AskUserQuestion)…», conservando lo que fijan `tests/skill-corrida-orquestada.test.ts:226-252` (`--kind x-e2e`, sin ambiente para la persona, `journey report` tal cual, «una sola pregunta de ratificación», `valmen ratify --id <ID>`, `journey handoff` aunque nada quede en espera, `cleanup` en vista previa con `--confirm` de la persona). Copiar el archivo idéntico a `.valmen/skills/corrida-orquestada/referencias/cierre.md` con `cp` (invariante 2). Verde de C16-C18. (C16, C17, C18)
  7. Regresiones sin cambio, en una sola corrida: `npx vitest run tests/jornada-siguiente-paso.test.ts tests/journey-ola-cli.test.ts tests/retiro-disparador.test.ts tests/entrega-tope.test.ts tests/worktree-integrar.test.ts tests/skill-corrida-orquestada.test.ts tests/contexto-orquestador.test.ts tests/skills-catalogo-tope.test.ts`: paso de jornada y `journey next --wave` (`tests/jornada-siguiente-paso.test.ts:261` sigue en `["e2e"]` porque su entorno no declara la clave), medición y `journey worktree integrate`, recorrido de la skill, copias, citas y huérfanas (no se agrega ninguna referencia nueva). Ninguna prueba existente se edita. (C19)
  8. Compilar con `npx tsc --build tsconfig.build.json` (tipo de paso ampliado y `EntregaMedida` con un campo nuevo). (C20)
  9. Escribir en `## Pruebas` el contrato de entrega: comandos de los pasos 1, 2, 7 y 8, directorio del worktree, resultado esperado; sin validación manual: el ticket no tiene pantalla propia, y la primera corrida real con `e2e-visual-paths` la observa el orquestador.
- Impactos declarados: ninguno: sin sincronización, sin migración, sin contenedores ni despliegue.
- Tamaño previsto: unas 600 líneas (150 de producción, 410 de pruebas, 40 de la referencia y su copia), 20 criterios.
- Si excede el tope: no excede el tope (900 líneas de `delivery-budget`, 20 afirmaciones).
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert <hash>`). Los eventos `delivery-size` ya escritos con `rutas` quedan como historial y los lectores ignoran el campo; sin `e2e-visual-paths` el comportamiento ya es el de hoy, así que quitar la clave desactiva el paso sin revertir código.

## Criterios de aceptación

- [x] C1 (R-E2V-001): con `e2e-visual-paths` declarado, un ticket entregado de la feature cuyo `delivery-size` trae una ruta de `FrontEnd/src/**` sin evidencia `x-e2e-visual` recibe un paso `e2e-visual` que lo nombra
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C2 (R-E2V-002): el texto del paso `e2e-visual` pide `--kind x-e2e-visual` con las capturas «tema claro», «tema oscuro», «390 px»
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C3 (R-E2V-001): un ticket entregado cuyas rutas no coinciden con `e2e-visual-paths` no recibe paso `e2e-visual`
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C4 (R-E2V-001): sin `delivery-size` con rutas, una ruta de interfaz citada en el `## Plan` del ticket produce su paso `e2e-visual`
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C5 (R-E2V-001): sin la clave `e2e-visual-paths`, un ticket que tocó `FrontEnd/src/**` no recibe paso `e2e-visual`
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C6 (R-E2V-002): una evidencia `x-e2e-visual` que cita «claro», «oscuro», «390» quita el paso de su ticket
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C7 (R-E2V-002): una evidencia `x-e2e-visual` sin la captura «oscuro» deja el paso de su ticket
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C8 (R-E2V-002): el aviso de una evidencia visual incompleta nombra la captura que falta
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C9 (R-E2V-002): dos tickets de pantalla con la misma descripción `x-e2e-visual` reciben cada uno su paso `e2e-visual`
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C10 (R-E2V-001): un ticket `closed` que tocó la interfaz no recibe paso `e2e-visual`
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C11 (R-E2V-003): un paso `e2e-visual` pendiente con la ola agotada deja fuera el paso `reporte` de la ratificación en lote
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C12 (R-E2V-001): en la salida de `journey next --wave`, el paso del E2E visual va antes que el del E2E de la feature
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C13: `coincideConGlob` hace coincidir `FrontEnd/src/**` con `FrontEnd/src/app/caja/caja.component.html` sin dejar que `*` cruce una barra
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C14: `medirEntrega` devuelve en `rutas` solo las rutas que cuenta para el tamaño
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C15: integrar un worktree deja en el `delivery-size` del ticket las rutas que cambió su rama
      <!-- test: npx vitest run tests/e2e-visual-por-ticket.test.ts -->
- [x] C16 (R-E2V-002): `referencias/cierre.md` de `corrida-orquestada` manda por ticket capturas «tema claro», «tema oscuro», «390 px» con rutas propias en la descripción de `x-e2e-visual`
      <!-- test: npx vitest run tests/skill-corrida-e2e-visual.test.ts -->
- [x] C17 (R-E2V-003): `referencias/cierre.md` pide la pregunta de ratificación después de anexar el E2E visual de los tickets de pantalla
      <!-- test: npx vitest run tests/skill-corrida-e2e-visual.test.ts -->
- [x] C18: `.valmen/skills/corrida-orquestada/referencias/cierre.md` es idéntica a la del catálogo
      <!-- test: npx vitest run tests/skill-corrida-e2e-visual.test.ts -->
- [x] C19: las pruebas existentes de la jornada, de la entrega medida, de la skill `corrida-orquestada` siguen en verde
      <!-- test: npx vitest run tests/jornada-siguiente-paso.test.ts tests/journey-ola-cli.test.ts tests/retiro-disparador.test.ts tests/entrega-tope.test.ts tests/worktree-integrar.test.ts tests/skill-corrida-orquestada.test.ts tests/contexto-orquestador.test.ts tests/skills-catalogo-tope.test.ts -->
- [x] C20: el monorepo compila sin errores de tipos
      <!-- test: npx tsc --build tsconfig.build.json -->

## Puntos

```json
[]
```

## Implementación

- `packages/engine/src/tamano-entrega.ts`: `EntregaMedida.rutas`, `medirEntrega` las junta (ordenadas, sin repetir, sin registro ni generados), `textoDelEvento` las escribe en `delivery-size` y `rutasDeLaEntrega(eventos)` lee las del evento más reciente que las trae. Desviación mínima del plan: `entregaDeLosEventos` también devuelve `rutas` (vacío si el evento es anterior), porque su tipo de retorno extiende `EntregaRegistrada` y el campo nuevo es obligatorio; `journey-handoff.ts`, `worktree-integrar.ts` e `integration-commit.ts` no cambian.
- `packages/engine/src/e2e-visual.ts` (nuevo, exportado en `index.ts`): `KIND_E2E_VISUAL`, `patronesDeE2EVisual`, `coincideConGlob`, `rutasDeInterfaz` y `evidenciaVisual`.
- `packages/engine/src/journey-next-step.ts`: tipo de paso `e2e-visual`, primero en el orden; con `e2e-visual-paths` declarado, un paso por ticket de pantalla entregado y no cerrado, con avisos de evidencia incompleta o repetida. Sin la clave no lee nada nuevo.
- `skills/corrida-orquestada/referencias/cierre.md` y su copia en `.valmen/skills/` (con `cp`): sección «2. El E2E visual de cada ticket de pantalla»; la ratificación pasa a ir solo con esa evidencia anexada. `SKILL.md`, `config.yaml` y `journeyNextCommand` sin tocar.
- Pruebas nuevas: `tests/e2e-visual-por-ticket.test.ts` (C1–C15) y `tests/skill-corrida-e2e-visual.test.ts` (C16–C18). Observadas en rojo antes de implementar (C5 y C18 pasaban ya, por ser regresión); ninguna prueba existente se editó.

## Pruebas

Directorio: la raíz del worktree (`/Users/juanandrade/Desktop/ValmenHarness/.claude/worktrees/ticket-e2e-visual-por-ticket-de-pantalla`). Sin requisitos de ambiente (registros y repositorios git temporales; sin red).

1. `npx vitest run tests/e2e-visual-por-ticket.test.ts` — esperado: 21 pruebas en verde (C1–C15).
2. `npx vitest run tests/skill-corrida-e2e-visual.test.ts` — esperado: 3 pruebas en verde (C16–C18).
3. `npx vitest run tests/jornada-siguiente-paso.test.ts tests/journey-ola-cli.test.ts tests/retiro-disparador.test.ts tests/entrega-tope.test.ts tests/worktree-integrar.test.ts tests/skill-corrida-orquestada.test.ts tests/contexto-orquestador.test.ts tests/skills-catalogo-tope.test.ts` — esperado: 8 archivos, 295 pruebas en verde (C19).
4. `npx tsc --build tsconfig.build.json` — esperado: sin salida y código 0 (C20).

Validación manual: ninguna; el ticket no tiene pantalla propia. La primera corrida real con `e2e-visual-paths` declarado la observa el orquestador.

- Resultado del PO: necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: Pruebas del ticket sobre main integrado: npx vitest run tests/contexto-orquestador.test.ts tests/e2e-visual-por-ticket.test.ts tests/entrega-tope.test.ts tests/jornada-siguiente-paso.test.ts tests/journey-ola-cli.test.ts tests/retiro-disparador.test.ts tests/skill-corrida-e2e-visual.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-catalogo-tope.test.ts tests/worktree-integrar.test.ts -> 10 archivos -> Test Files 10 passed (10)  Tests 319 passed (319) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-02",
    "build_reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "environment": "local, main a075685f, Node 24",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-02",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "necesito que te encargues de probar todo y cerrarlo comentando las pruebas ejecutadas"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-02",
    "kind": "x-e2e",
    "description": "E2E de la feature corrida-eficiente sobre una copia del repositorio con el CLI de main: show --section, tope 900, CLAUDE.md sin @AGENTS.md duplicado, cleanup --confirm negado con CLAUDECODE=1 y permitido a la persona, consumo leído de la transcripción de un subagente y siguiente paso de la jornada; suite completa 5866 en verde; salida en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "commit:a075685fb56524c9b09173915e8260dc881e438d",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-02",
    "kind": "automated-test",
    "description": "Pruebas del ticket sobre main integrado: npx vitest run tests/contexto-orquestador.test.ts tests/e2e-visual-por-ticket.test.ts tests/entrega-tope.test.ts tests/jornada-siguiente-paso.test.ts tests/journey-ola-cli.test.ts tests/retiro-disparador.test.ts tests/skill-corrida-e2e-visual.test.ts tests/skill-corrida-orquestada.test.ts tests/skills-catalogo-tope.test.ts tests/worktree-integrar.test.ts -> 10 archivos -> Test Files 10 passed (10)  Tests 319 passed (319) . Suite completa npx vitest run: 322 archivos, 5866 pruebas en verde. tsc --build limpio. E2E de la feature en .valmen/features/corrida-eficiente/e2e/e2e-20261101.txt",
    "reference": "worktree:sha256:90b5e9cc2d779b2deb277a7cfb2eafd32d9a912e1bac234c39990515cd435c2d",
    "point_id": null,
    "affected_files": [
      ".valmen/skills/corrida-orquestada/referencias/cierre.md",
      "packages/engine/src/e2e-visual.ts",
      "packages/engine/src/index.ts",
      "packages/engine/src/journey-next-step.ts",
      "packages/engine/src/tamano-entrega.ts",
      "skills/corrida-orquestada/referencias/cierre.md",
      "tests/e2e-visual-por-ticket.test.ts",
      "tests/skill-corrida-e2e-visual.test.ts"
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
    "date": "2026-11-02",
    "technical_summary": "Con e2e-visual-paths, journey next pide un x-e2e-visual por ticket que tocó la interfaz; la receta de claro, oscuro y 390 px y la ratificación después del E2E van en referencias/cierre.md.",
    "functional_summary": "Lo visual se prueba antes de que lo encuentre el PO.",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "Clave opcional e2e-visual-paths por proyecto."
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual:subagente sonnet de implementación, sin números expuestos",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a56394a54de3d9c10",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a56394a54de3d9c10, leído de su transcripción. claude-opus-5-5: entrada 146, escritura de caché 161067, lectura de caché 9272781, salida 56607. El total incluye la caché leída.",
    "input_tokens": 161213,
    "output_tokens": 56607,
    "total_tokens": 9490601,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-a56394a54de3d9c10",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-02",
    "session_reference": "4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ad5ba575b74aa38ab",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ad5ba575b74aa38ab, leído de su transcripción. claude-sonnet-5-5: entrada 70, escritura de caché 124686, lectura de caché 4297017, salida 31475. El total incluye la caché leída.",
    "input_tokens": 124756,
    "output_tokens": 31475,
    "total_tokens": 4453248,
    "estimated_cost_usd": null,
    "source": "claude:4ded9408-c2af-4689-b69a-d5d649c8b21b/agent-ad5ba575b74aa38ab",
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
    "date": "2026-11-01",
    "at": "2026-11-01T22:53:56.509Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-01",
    "at": "2026-11-02T00:18:10.447Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-01",
    "at": "2026-11-02T00:19:41.350Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde salen las rutas que tocó la entrega de un ticket para decidir si pide E2E visual?\",\"eleccion\":\"El evento delivery-size registra las rutas contadas en los dos caminos de integración; sin evento con rutas, se usan las rutas citadas en el ## Plan del ticket\",\"alternativas\":[\"git log --grep=<ID> en el siguiente paso\",\"solo las rutas citadas en el ticket\"],\"criterio\":\"Un solo punto de medición (registrarEntrega) cubre worktree y jornada, el siguiente paso sigue sin tocar git y el respaldo pide de más antes que de menos\",\"fuente\":\"DEL-20261101-001; packages/engine/src/tamano-entrega.ts:35-55; packages/engine/src/worktree-integrar.ts:146-150; packages/engine/src/integration-commit.ts:340-353; packages/engine/src/interfaz.ts:62-69\",\"reversion\":\"Revertir el commit del ticket: el campo rutas es aditivo y los lectores lo ignoran\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-01",
    "at": "2026-11-02T00:19:41.791Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿Qué evidencia x-e2e-visual cuenta como propia del ticket?\",\"eleccion\":\"La que nombra claro, oscuro y 390 en su descripción y no repite la descripción de otro ticket de la jornada; la que no cumple deja un aviso\",\"alternativas\":[\"cualquier x-e2e-visual\",\"validar al anexar en add-evidence\"],\"criterio\":\"Codifica en el siguiente paso, de solo lectura, el escenario Dos tickets de pantalla de R-E2V-002 sin cambiar add-evidence ni el contrato de evidencia\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/spec/s6-e2e-visual/spec.md:22-31; packages/engine/src/journey-next-step.ts:166-182\",\"reversion\":\"Revertir el commit del ticket; la evidencia anexada no se reescribe\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-01",
    "at": "2026-11-02T00:19:42.199Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Dónde va la receta de capturas y la ratificación después del E2E visual en la skill?\",\"eleccion\":\"En referencias/cierre.md de skills/corrida-orquestada y su copia idéntica en .valmen/skills, sin tocar SKILL.md\",\"alternativas\":[\"una referencia nueva en referencias/\",\"editar SKILL.md\"],\"criterio\":\"Una referencia nueva quedaría huérfana sin citarla desde SKILL.md, que pesa 6324 B contra 6500 y lo edita después DOCS-ADAPTER-SKILL-CORRIDA-SUBAGENTES-RELEVO-RETOMAR-20261101; cierre.md ya está citada\",\"fuente\":\"DEL-20261101-001; tests/skills-catalogo-tope.test.ts:94-101; .valmen/config.yaml:41; skills/corrida-orquestada/SKILL.md:68\",\"reversion\":\"Revertir el commit del ticket en las dos copias de cierre.md\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-01",
    "at": "2026-11-02T00:19:42.555Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Qué tickets de la jornada entran en el paso de E2E visual y con qué comparador de rutas?\",\"eleccion\":\"Los tickets de una feature, entregados y no cerrados, comparados con un glob propio que admite ** entre segmentos y * dentro de uno; e2e-visual-paths queda como clave opcional que pone el orquestador\",\"alternativas\":[\"también los tickets sueltos\",\"reusar esPantalla de manuales.ts\"],\"criterio\":\"La spec habla de cada ticket de la feature (igual que D-002 del E2E) y esPantalla no admite FrontEnd/src/**, el ejemplo de la spec; el brief prohíbe tocar .valmen/config.yaml\",\"fuente\":\"DEL-20261101-001; .valmen/features/corrida-eficiente/spec/s6-e2e-visual/spec.md:8-12; packages/engine/src/manuales.ts:255-268; packages/engine/src/journey-next-step.ts:63-71\",\"reversion\":\"Revertir el commit del ticket; sin la clave el paso es el de hoy\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-01",
    "at": "2026-11-02T00:21:52.497Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-01",
    "at": "2026-11-02T00:26:13.786Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"si es necesario que un agente verifique y tome la decision de los analisis, review o planes para que yo no los tenga que tomar en cada punto esta bien y ya al final si hay decisiones tomadas por el agente antes de poder cerrar el ticket yo los apruebo\",\"planHash\":\"sha256:7f9136e340fe55417337140749e347cd3effa3bc8e7191eb03cfc15b9c9cb273\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a\",\"stage\":\"plan\",\"receiptId\":\"GR-20261102-FEATURE-ENGINE-E2E-VISUAL-POR-TICKET-DE-PANTALLA-20261101-plan-1\",\"receiptStateHash\":\"sha256:e5aec57ed2261cacd2de161f93f5ea4e2d3292e6d9568681e4e9e7e4a4015b22\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-01",
    "at": "2026-11-02T00:26:14.323Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:c1bb46dd45f48a215d91a242f445eab06b4ac6f78aa546bf15d8b85902a01a0a), plan sha256:7f9136e340fe55417337140749e347cd3effa3bc8e7191eb03cfc15b9c9cb273."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-01",
    "at": "2026-11-02T00:26:14.323Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-01",
    "at": "2026-11-02T00:26:30.218Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-01",
    "at": "2026-11-02T00:30:28.317Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-01",
    "at": "2026-11-02T00:31:56.683Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-01",
    "at": "2026-11-02T00:32:22.514Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":669,\"borradas\":9,\"total\":678,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-01",
    "at": "2026-11-02T01:08:16.126Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:09.081Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-01",
    "at": "2026-11-02T01:10:09.665Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-01",
    "at": "2026-11-02T01:11:49.566Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan Andrade\",\"quote\":\"Ratificar y cerrar todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"EVENT-008\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:44.828Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:45.561Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:46.031Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:46.338Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:46.614Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:46.869Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-01",
    "at": "2026-11-02T01:15:47.074Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
