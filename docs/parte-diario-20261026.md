# Parte diario del harness — 2026-10-26 (lunes)

Fecha real tomada con `date` al arrancar la corrida: **2026-10-26 21:31 -05**.

Registro del arnés: `/Users/juanandrade/Desktop/ValmenHarness` (rama `dev`).
Registro del proyecto: `SaiOpenCloud` (rama `dev`).

## Qué corrió

**Jobs agendados.** Ninguno de los dos perfiles tenía agendado trabajo de tickets para hoy, y
ningún job corrió un ticket.

- Perfil `valmen-harness`: `parte-diario-del-harness` (21:30, esta corrida, despachada a las
  21:30:09, +9,4 s) y `aviso-telegram-awaiting-jornada` (cada 3 min, **50 corridas**, todas en
  `silent`).
- Perfil `saiopencloud`: `vigilante-de-jornada` (cada 30 min, **38 corridas**, todas en
  `silent`), `aviso-telegram-awaiting-jornada` (cada 3 min, **50 corridas**, todas en `silent`)
  y `jornada-arranque 2026-09-29`, que sigue pausado desde el 29-sep (one-shot viejo, no estaba
  agendado para hoy).
- **138 disparos en el día, cero avisos**: los dos vigilantes no tuvieron nada que avisar.

**Lo que estaba agendado y no corrió:** nada de hoy. Pero **el parte del 25 no existe**: la
corrida del 2026-10-25 21:41 terminó en `error` con
`RuntimeError: Operation interrupted: waiting for model response (606.4 s elapsed)` y no escribió
archivo. Tampoco hay parte del 24. Del 24 al 25 los dos registros tienen **0 commits**, así que
lo que falta es el documento, no la auditoría de un día trabajado.

**El trabajo del día lo hicieron sesiones, no jobs.** No hay `task_runs` en los tableros kanban
(`~/.hermes/kanban/boards/*/kanban.db`), no hay `opencode run` vivo, y el árbol está limpio en
los dos repositorios: la tanda la corrió un orquestador a mano, con un worktree y una rama por
ticket, integrando por merges en `dev`.

- **Registro del arnés:** **0 commits, 0 tickets tocados, 0 recibos nuevos**. El último commit es
  `4633d81e` («partes diarios», 2026-10-23 21:44). Es el tercer día sin trabajo sobre el arnés.
- **Registro `SaiOpenCloud`:** **125 commits** y **43 tickets con el `ticket.md` modificado**:
  - **7 cerrados** con `qa_status: approved` —`BUGFIX-DOCTORFACTURAS-ARREGLO-BONIFICADAS-OFFLINESYNC-20261026`,
    `BUGFIX-SYNC-FACTURA-EDITADA-NUBE-20261023`, `BUGFIX-TERCEROS-EXPORTAR-EXCEL-20261026`,
    `FEATURE-FACTURACION-LIRIUM-TOKEN-20261026`, `IMPROVEMENT-TERCEROS-EXPORTAR-EXCEL-FRONT-20261026`,
    `SECURITY-SYNC-SETTINGS-SMTP-20261026`, `SYNC-POS-CREACION-MANUAL-LOCAL-NUBE-20261026`—;
  - **17 entregados a `awaiting_user_tests`**: el lote de la feature de inventario (8 `FEATURE`
    de API/pantalla/servicio/señal, 8 `SYNC` de agente/endpoint/mapping y 1 `SECURITY`), todos con
    `qa-mechanical` en `approve`;
  - **19 en `intake`**: la feature `ASISTENTE` materializada hoy —17 `FEATURE` y 2 `INTEGRATION`,
    plantilla vacía, sin compuerta y sin trabajo—. Es registro, no ejecución.
- **Compuertas: 99 evaluaciones sobre 24 tickets** (contadas colapsando las líneas que el motor
  repite para la firma y contando cada intento como corrida):

  | compuerta | `approve` | `review` | `block` | costo |
  |---|---|---|---|---|
  | `analysis` | 15 | 11 | 1 | US$ 0,0087 |
  | `plan` | 7 | 22 | 2 | US$ 0,0276 |
  | `qa-mechanical` | 37 | 2 | 2 | US$ 0 |

  Total **US$ 0,0364**. `qa-mechanical` se llevó la mitad de las corridas y no costó nada: es el
  evaluador determinista y funcionó como tal (37 verdes sobre 41).
- **Decisiones humanas: 25.** 22 las firmó el orquestador (`actor: Claude (orquestador, por
  delegación del PO)`), 2 el PO directo por `AskUserQuestion` (`SECURITY-SYNC-SETTINGS-SMTP-20261026`,
  «Aprobar (Recomendado)») y 1 por `valmen approve` (`SYNC-POS-CREACION-MANUAL-LOCAL-NUBE-20261026`).
  La tanda va de las 11:12 a las 19:36 de Bogotá.

## ¿Los artefactos eran para pasar?

**Sí, en el fondo. Lo que quedó en banda es la redacción medible, no el trabajo.**

**El evaluador explica la mayoría de los `REVIEW`.** Mismo día, misma tanda, dos evaluadores
resolvieron el routing y dieron números distintos sobre artefactos del mismo tipo:

- `typesafe/jev-1.13-20260917`: `analysis` **20 corridas → 12 `approve` · 8 `review`**; `plan`
  **24 corridas → 3 `approve` · 21 `review`**.
- `claude-opus-5-5`: `analysis` **7 corridas → 3 `approve` · 3 `review` · 1 `block`**; `plan`
  **7 corridas → 4 `approve` · 1 `review` · 2 `block`**.

Los 21 `REVIEW` de `plan` con `jev-1.13` tienen la misma forma: **casi todos los `criterio_NN`
entre 0,71 y 0,89**, con una media que se mueve entre 0,82 y 0,87 y ningún punto de fondo. Es la
banda conocida de los criterios convertidos en proposiciones —un plan de pantalla con 20
criterios arrastra los 20— y ya está medida: partir los criterios en atómicos no la mueve y la
segunda corrida tampoco.

**La sustancia se miró en el artefacto, no en el recibo.** En las 17 corridas de `analysis` del
lote de inventario el chequeo mecánico `archivos_existen` salió **`pass`** con entre 14 y 63 rutas
citadas por ticket, la línea
`- Impactos de sync, migración, Docker o despliegue: …` está presente y con el valor real
(`sync_impact` verdadero en los 8 `SYNC`, falso y justificado en `CONSULTA-API` y
`SECURITY-INVENTARIO-PERMISOS-API`), y los planes traen sus decisiones con `ruta:línea`.
Ejemplo leído completo: `FEATURE-INVENTARIO-CONSULTA-API-20261015/ticket.md:90` declara los tres
impactos en falso con su motivo, y el plan tiene 20 criterios, cada uno con su anotación.

**Los 3 `block` fueron de forma, y se corrigieron en el pase siguiente.**

- `BUGFIX-DOCTORFACTURAS-…-20261026` `plan-1` → `criterio_05=0,00` (C5: botón Arreglar habilitado
  en la pantalla del Doctor). `plan-2` y `plan-3`, `approve`.
- `BUGFIX-TERCEROS-EXPORTAR-EXCEL-20261026` `plan-1` → `criterio_12=0,00` (C12: volumen del
  cliente sin superar el tiempo del balanceador). `plan-2`, `approve`.
- `BUGFIX-TERCEROS-EXPORTAR-EXCEL-20261026` `analysis-1` → `block`, «no hay causa identificada»
  (`diagnostico_explica_el_sintoma=0,12`). El diagnóstico se reescribió y las dos corridas
  siguientes dieron 0,79 y 0,846.

**Un `REVIEW` que sí era de fondo, y que nadie firmó.** El último `analysis` de
`BUGFIX-TERCEROS-EXPORTAR-EXCEL-20261026` (`GR-20261026-BUGFIX-TERCEROS-EXPORTAR-EXCEL-20261026-analysis-3`)
quedó en **0,846 en `diagnostico_explica_el_sintoma` (peso 3)** y escalado a una persona. Leído el
artefacto, el fondo está bien y es de los mejores diagnósticos del día: causa 1 comprobada con
fragmento del front sin `error` ni `finalize`
(`FrontEnd/src/app/administration/partners/partners/adm-partners.component.ts:149-163`), causa 2
reproducida en el contenedor real con `IllegalCharacterError` de openpyxl
(`BackEnd/ModAdmin/views/functions.py:1271-1275`), H1/H2/H3 medidas y descartadas con números
(20.000 terceros → HTTP 200, 14,5 s, 14 consultas), y la deuda de seguridad del endpoint anotada
sin tocarla. **Era para pasar**, y sin embargo el ticket se cerró con la compuerta escalada y sin
decisión (ver hallazgo 2).

## Hallazgos del flujo

1. **El evaluador decide más que el artefacto.** Con `jev-1.13`, 21 de 24 planes quedaron en
   `REVIEW`; con `opus-5-5`, 4 de 7 en `approve`, el mismo día y sobre tickets del mismo tipo.
   Antes de tratar un `REVIEW` crónico como problema del artefacto hay que mirar quién evaluó. Es
   el segundo día con este patrón (el parte del 23 ya lo reportó como pendiente 3).
2. **Un ticket cerrado con la compuerta de análisis escalada y sin firma.** Es la única nueva del
   día: `BUGFIX-TERCEROS-EXPORTAR-EXCEL-20261026`, `analysis-3`, `escalatedTo: human`,
   `humanDecision: null`, ticket `closed` con QA aprobada. El registro afirma a la vez que el
   ticket está aprobado y que nadie decidió, y el relé de Hermes lo sigue contando como «esperando
   decisión».
3. **22 de 25 firmas las escribió el orquestador.** `actor: Claude (orquestador, por delegación del
   PO)` citando la opción que el PO eligió por `AskUserQuestion` («La corrida, tras revisarlos
   (Recomendado)»), y la delegación está escrita en el plan de cada ticket **con su alcance**
   —incluye SYNC, SECURITY y migraciones, con la salvedad de que aplicar migraciones en la base
   compartida sigue siendo de una persona—: el patrón es correcto y auditable, pero el `gate-decide`
   se volvió rutina y la firma que importa —3 del PO en todo el día— queda diluida en el conteo.
4. **Ningún job corrió trabajo, y el parte no puede atribuirle nada a un job.** Los 138 disparos
   salieron vacíos, no hubo kanban ni ejecutor vivo, y los 125 commits entraron por merges de
   worktrees. La trazabilidad del día depende del historial de git y de los recibos: el mapa
   commit→ticket está en los mensajes `registro(<ID>): …`, que esta vez sí nombran el ticket.
5. **El parte del 25 no se escribió y la entrega sigue rota.** El job murió esperando al modelo
   (606 s) y su `last_delivery_error` dice `platform 'slack' not configured/enabled`: el informe se
   escribe y no llega. Era el pendiente 1 del parte del 23 y sigue igual.
6. **19 tickets de `ASISTENTE` en `intake` sin una sola compuerta.** Materializar una feature de 19
   eslabones el mismo día es trabajo de registro legítimo, pero ningún tablero ni conteo de
   «tickets tocados» distingue eso de trabajo ejecutado: de los 43 `ticket.md` modificados, 19 no
   tienen recibo.
7. **La cola de compuertas sin firma no se mueve.** Medida con el colapso correcto —última corrida
   de cada compuerta por ticket—: **15 en el harness y 69 en SaiOpenCloud** (el 23 eran 15 y 68).
   Los dos registros suman **84**, y el acumulado ya contaminó un cierre de hoy.

## Lo que se hizo con eso

**Nada, y es deliberado**: este parte no aprueba, no rechaza, no firma compuertas y no commitea.
No se tocó ningún `ticket.md`, ningún recibo y ningún archivo de los dos repositorios; el único
archivo escrito es este.

Lo que sí se hizo fue la verificación que el parte exige, con estos resultados:

- El chequeo de compuertas huérfanas se corrió **sobre los dos registros** (978 corridas en
  SaiOpenCloud, 850 en el harness, colapsadas primero por `(id, gate)` y después por la última
  corrida de cada compuerta por ticket). No se informa «sin pendientes»: hay 84.
- Se verificó que las 25 decisiones humanas del día **existen en el recibo** y no sólo en la prosa
  del ticket: las 22 de delegación traen `humanDecision.actor` con el orquestador y `reason` con la
  cita de la opción elegida, sin `humanDecision: null` colgado detrás.
- Se leyó el `## Consumo de IA` de los 7 cierres: **17 entradas**, con números las de `claude-code`
  y declaradas `manual` sin números las sesiones compartidas entre tickets, como manda la regla.
  No hay cierre con el consumo vacío.

## Pendientes con recomendación

1. **Repuntar la entrega del parte a Telegram.** El `deliver` del job sigue en `origin` (= el DM de
   Slack, apagado por la decisión del 2026-09-30) y ya son tres días de `delivery_failed`. Es una
   línea de configuración y sin ella este informe tampoco llega. **Recomiendo hacerlo antes que
   nada de esta lista.** Requiere tu orden: tocar el job no es de este parte.
2. **Firmar por lote las 84 compuertas escaladas** (15 del harness, 69 de SaiOpenCloud), cada una
   citando la autorización escrita en su propio ticket y declarando en el `reason` las que no
   dejaron veredicto que aprobar. La de hoy —
   `GR-20261026-BUGFIX-TERCEROS-EXPORTAR-EXCEL-20261026-analysis-3`— va con la frase de la
   delegación del día. Requiere tu orden expresa; no se firma por iniciativa propia.
3. **Acotar la delegación al orquestador.** Funcionó y quedó documentada, pero 22 de 25 firmas del
   día salieron del agente. Recomiendo limitarla a `analysis`/`plan` de tickets que no sean
   `SECURITY` y dejar `SECURITY`, migraciones y despliegue con tu frase directa: hoy esos dos
   pasaron por delegación.
4. **Extender `respaldoMecanico` a los criterios de guarda de `plan`.** Es el pendiente 2 del parte
   del 23, sin aplicar. Hoy costó **2 `BLOCK`** por un `criterio_NN` en 0,00 que el pase siguiente
   puso en verde sin cambiar el código: el criterio declaraba un comando que el respaldo mecánico no
   mira. Es el arreglo más barato con el número más grande de la semana.
5. **Declarar faltante el parte del 25** en lugar de reconstruirlo: del 24 al 25 hay 0 commits en
   los dos registros, así que no hay trabajo sin auditar. Recomiendo una línea en el índice de la
   serie y seguir.
6. **Versionar la serie de partes** (pendiente 7 del 23): siguen sin commitear, incluido éste.
   Recomiendo un commit propio para la serie, aparte de cualquier ticket.

## Cómo se arma este parte

1. `date` primero: la fecha del archivo es la real, no la del contexto (`20261026`).
2. Los jobs de los dos perfiles, de `~/.hermes/profiles/<perfil>/cron/jobs.json`: `enabled`,
   `schedule`, `state`, `last_run_at`, `last_status`, `last_error`, `last_delivery_error`. Los
   contadores del día salen de `cron/output/<job_id>/<fecha>_*.md` de cada perfil, y `silent` se lee
   de la primera línea de cada entrega.
3. La lista de tickets, del registro: `find docs/tickets/2026 -name ticket.md -newermt '<fecha>'`
   para los tocados, `workflow_status` del frontmatter para el estado, y `git log --since=…` para
   el trabajo de cada repositorio. Los `mtime` no identifican la tanda: los recibos sí
   (`find .valmen/receipts -newermt`).
4. Los recibos, con `json.loads` por línea: se colapsan primero por `(id, gate)` —el motor escribe
   una segunda línea para la firma, con el mismo `id`— y después se toma **la última corrida de cada
   compuerta por ticket**, que es el estado real. El conteo de corridas y el costo se hacen sobre
   las líneas, no sobre los ids: en un registro con historia conviven `GR-<fecha>-<gate>` y
   `GR-<fecha>-<ticket>-<gate>-<intento>`.
5. Los campos que deciden: `outcome`, `reason`, `propositions[].value`/`.weight`/`.verdict` (las
   `verdict: false` son descriptivas y su valor bajo no es banda pendiente), `mechanicalChecks`,
   `escalatedTo`, `humanDecision`, `model.resolvedVersion`, `usage.costUsd`.
6. El juicio sobre el artefacto se hace leyendo el `ticket.md`, no el recibo: diagnóstico con
   `ruta:línea`, decisiones con su alternativa, criterios con su anotación, pruebas con su línea
   base. Un `REVIEW` con el fondo en verde se informa como «era para pasar», con los valores.
7. El chequeo que no se saltea, en los **dos** registros: última corrida de cada compuerta con
   `escalatedTo: human` y `humanDecision` nulo. Hoy: 15 + 69.
8. Este archivo se deja escrito y **sin commitear**. El commit del parte es una orden de la persona,
   como cualquier otro.
