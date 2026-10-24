# Parte diario del harness — 2026-10-22 (jueves)

Fecha real tomada con `date` al arrancar la corrida: 2026-10-22 21:31 -05.

## Qué corrió

**Jobs agendados.** Ninguno de los dos perfiles tenía agendado trabajo de tickets para hoy.

- Perfil `valmen-harness`: `parte-diario-del-harness` (21:30, esta corrida, despachada a las
  21:30:55) y `aviso-telegram-awaiting-jornada` (cada 3 min, guion, todas las entregas de hoy
  en `silent`). Las corridas del parte del 20 y del 21 de octubre terminaron en
  `delivery_failed`: «platform 'slack' not configured/enabled» — dos días seguidos, y el canal
  sigue apagado por la decisión del 30-sep de pasar a Telegram.
- Perfil `saiopencloud`: `vigilante-de-jornada` (cada 30 min, 42 corridas hoy, todas `silent`)
  y `aviso-telegram-awaiting-jornada` (cada 3 min, todas `silent`).
  `jornada-arranque 2026-09-29` sigue pausado: es un one-shot del 29-sep, no estaba agendado
  para hoy.

**Lo que estaba agendado y no corrió:** nada. Los dos vigilantes corrieron completos y no
tuvieron nada que avisar; ningún aviso de `awaiting_user_tests` ni de compuerta en REVIEW
salió hoy.

**El trabajo del día lo hicieron sesiones interactivas, no jobs.** Registro `SaiOpenCloud`,
rama `dev`:

- **113 commits** en el día y el árbol queda limpio (0 pendientes en `git status`).
- **39 tickets actualizados y los 39 cerrados** con QA aprobada: 12 `AGENT`, 12 `FEATURE`,
  6 `SYNC`, 4 `SECURITY`, 2 `INTEGRATION`, 1 `DOCS`, 1 `IMPROVEMENT`, 1 `CHORE`.
- La feature `sincronizador-mejoras` **cierra completa: 40 de 40 tickets, con `verify.md`**
  (`8c9d202d`). El último eslabón abierto fue
  `SECURITY-BACKEND-SNS-ROL-TAREA-20261022`, abierto, implementado, desplegado a `dev` y
  cerrado en el mismo día (`f56f3aa8` → `9b607003` → `5d6e5f1f`).
- **47 corridas de compuerta distintas sobre 13 tickets** —61 líneas de recibo: las 47 corridas
  y 14 líneas más con la decisión del PO, que el motor escribe con el mismo `id`—, 34 compuertas
  `(ticket, compuerta)` distintas:
  `analysis` 16 corridas (0 approve / 16 review), `plan` 13 (7 approve / 6 review),
  `qa-mechanical` 18 (17 approve / 1 review). **Ningún `BLOCK` en todo el día.**
  Evaluador de todas las corridas con modelo: `typesafe/jev-1.13-20260917`.
  Costo de las corridas, contadas por corrida y no por línea: **US$ 0,0214** (por línea
  daría 0,0301).
- De las **15 compuertas en `REVIEW`**, **14 se firmaron el mismo día** por la facultad que el
  PO delegó el 2026-10-22 («te doy la facultad para que los lleves hasta pruebas» y «Apruebo
  todos con tu frase»), con `humanDecision` de Juan David Andrade en el recibo. Una quedó sin
  firma: la `qa-mechanical` de `CHORE-SINCRONIZADOR-PRUEBA-WINDOWS-AWS-20261020`.
- **26 de los 39 tickets cerrados hoy no corrieron compuerta hoy**: cerraron desde
  `awaiting_user_tests` con la frase del PO sobre la prueba de ayer. Es el camino normal, no
  una deuda.
- Registro del **harness**: **0 recibos, 0 tickets tocados**. Octavo día sin trabajo sobre el
  arnés; `valmen active` no devuelve tickets.
- Tablero kanban: **0 eventos hoy en los dos tableros**. El trabajo lo corrió el orquestador
  por fuera del dispatcher; el tablero está atrás, no detenido.

## ¿Los artefactos eran para pasar?

El juicio se hizo leyendo el artefacto y el campo `verdict` de cada proposición, no el
veredicto de la compuerta. Respuesta corta: **sí, los 15 artefactos que dieron `REVIEW` eran
para pasar.** Ninguno tuvo una brecha de fondo que se arreglara reescribiendo: los `REVIEW`
salieron de dos firmas estructurales y de un roce de umbral.

**`analysis` — 10 compuertas distintas, cero `approve`, y las 16 corridas del día con la misma
proposición en banda.** `nombra_archivos_reales` (`verdict: true`, peso 1) quedó en banda en
**16 de 16** corridas, con esta distribución: 0,33 · 0,43 · 0,49 ×3 · 0,58 · 0,62 · 0,65 ·
0,73 · 0,78 · 0,79 · 0,82 ×2 · 0,86 · 0,88 ×2. En las mismas corridas el check mecánico
`archivos_existen` salió **`pass` en las 16**, con entre **12 y 56 rutas citadas que existen**,
y `diagnostico_ubica_el_cambio` y `causa_especifica` salieron entre 0,91 y 0,94 en casi todas.

El contraste contra el artefacto, medido:

- `AGENT-SINCRONIZADOR-ACTUALIZACION-CAMBIO-20261021` (**0,33** en el primer intento y **0,43**
  en el segundo): el diagnóstico ancla `Prepare` en `install.go:181-235` y el candado en
  `:193-198`, el lanzamiento en `worker/update.go:124` y `:389`, el diario en
  `markers.go:33-60` y `:93-140`, el reinicio del servicio en `service_windows.go:22-26` y el
  reporte en `server.go:94-108` y `statusreport.go:79-84`; `diagnostico_ubica_el_cambio` 0,94
  y `causa_especifica` 0,91 en el mismo recibo. El número bajo convive con un diagnóstico que
  nombra el código real con línea.
- `CHORE-SINCRONIZADOR-PRUEBA-WINDOWS-AWS-20261020` (**`diagnostico_ubica_el_cambio` 0,18**):
  es un ticket de **registro** de una verificación ya hecha —no hay cambio de código que
  ubicar, y el diagnóstico lo dice con `ruta:línea` de lo que la prueba ejercitó—.
  `nombra_archivos_reales` 0,82, `causa_especifica` 0,80, `archivos_existen` `pass` con 12 rutas.
- `INTEGRATION-SINCRONIZADOR-RELEASE-140-20261020` (**`diagnostico_ubica_el_cambio` 0,25**): el
  mismo caso, un registro a posteriori de lo publicado en `dev`; `causa_especifica` 0,90,
  `nombra_archivos_reales` 0,86, `archivos_existen` `pass` con 15 rutas.

**`plan` — 4 `REVIEW`, los cuatro por el filo del umbral.** Tres los decidió `criterio_01`, que
quedó en banda en **5 de las 13 corridas** con **0,79 · 0,86 · 0,87 · 0,89 ×2** contra un umbral
de 0,90, y en esas mismas corridas **todos los demás criterios superaron 0,91**. El cuarto
(`INTEGRATION-RELEASE-140`) lo decidieron las dos proposiciones de impacto
—`sync_impact_clientes_desactualizados` 0,83 y `sync_impact_datos_sincronizados` 0,89— con el
resto del plan en verde. Ningún plan del día tuvo un punto de fondo flojo.

**`qa-mechanical` — 12 `approve` y 1 `REVIEW` de forma.** El único `REVIEW` es
`CHORE-SINCRONIZADOR-PRUEBA-WINDOWS-AWS-20261020`: **0 proposiciones**, con el motivo escrito
en el recibo —«los 20 criterio(s) se verifican a mano: los prueba el responsable en el estado
siguiente»—. No había nada que aprobar y quedó escalado igual.

## Hallazgos del flujo

1. **`nombra_archivos_reales` volvió a ser el cuello de botella del `analysis`: 16 de 16
   corridas, 10 de 10 tickets, cero `approve` en el día.** Ayer fue 48 de 49 y hoy 16 de 16, y
   hoy la contradicción viene servida en el mismo recibo: el check de código dice que 12 a 56
   rutas citadas existen y el modelo puntúa 0,33 a 0,88 «nombra archivos reales». Un artefacto
   que ancla `install.go:199` y `markers.go:126-130` saca 0,43. Es falso negativo, no deuda del
   artefacto.
2. **`diagnostico_ubica_el_cambio` no tiene respuesta válida para un ticket de registro.**
   0,18 y 0,25 en los dos tickets del día que no cambian código (el `CHORE` de la prueba en
   Windows y el `INTEGRATION` del release): la proposición pregunta por un cambio que el
   ticket declara que no hay, y hunde el `analysis` completo. Los dos los firmó el PO a mano.
3. **Los criterios de `plan` siguen rozando el umbral sin fondo.** `criterio_01` entre 0,79 y
   0,89 en 5 de 13 corridas, con todo el resto por encima de 0,91. Es la recomendación 4 del
   parte de ayer, hoy con más casos.
4. **Cada firma del PO es una línea nueva del recibo, no un campo editado: 14 de las 61 líneas
   del día son eso.** El motor la escribe con el mismo `id` y el mismo `decidedAt` que la
   corrida, y ahí aparece `humanDecision`. No es un defecto —es cómo se registra la decisión en
   un archivo append-only—, pero cualquier agregado que cuente líneas cuenta corridas y costo de
   más: el día pasa de 47 corridas a 61 y de US$ 0,0214 a 0,0301. La serie anterior está
   calculada así, y hay que leerla con esa corrección.
5. **La `qa-mechanical` sin proposiciones vuelve a quedar escalada y sin firma.** Es el caso
   que la skill describe: un ticket cuyos criterios se prueban a mano deja un `REVIEW` con 0
   proposiciones que no tiene nada que decidir, y el ticket cierra igual. Hoy pasó con el
   `CHORE` de la prueba en Windows, que se cerró hoy con la decisión en `null`.
6. **Compuertas escaladas sin firma: 78** (68 en `SaiOpenCloud`, 10 en el harness), una más
   que ayer y la nueva es la del hallazgo 5. Composición de las 68 de `SaiOpenCloud`:
   **33 `qa-mechanical`** (25 con todos los criterios en **0,50** exacto y 5 sin proposiciones),
   18 `plan` y 17 `analysis`; 51 de octubre y 17 de septiembre. Las 10 del harness son 7 `plan`
   y 3 `analysis`, todas de tickets de la primera mitad de octubre.
7. **La entrega de este parte sigue rota, y es el segundo día que lo dejo escrito con el error
   en la mano.** El job entrega a `origin` (el DM de Slack) y Slack está apagado en los dos
   perfiles desde el 30-sep: el archivo se escribe y no llega. Los partes del 14, 15, 19, 20 y
   21 siguen además sin versionar en el árbol.
8. **El arnés no se tocó desde el 14 de octubre.** Último recibo del registro:
   `2026-10-14T20:40Z`, y el último commit del harness es del mismo día; lo único que corrió ahí
   es este parte.

## Lo que se hizo con eso

- **Nada automático.** No se aprobó ni se rechazó ninguna compuerta —las 14 decisiones del día
  las tomó el PO con su frase, antes de esta corrida—, no se movió ningún ticket, no se escribió
  código y no se commiteó nada.
- Este archivo queda **escrito y sin commitear**, junto con los del 14, 15, 19, 20 y 21.
- Las mejoras de abajo quedan **propuestas**, no aplicadas: tocar un umbral, una proposición o
  el evaluador del routing es una orden de la persona.

## Pendientes con recomendación

1. **Pasar la entrega del parte al bot de Telegram del perfil.** Es una línea de configuración
   del job y es la razón por la que este resumen no llega desde hace diez días; hoy se sumó el
   segundo `delivery_failed` consecutivo. Recomiendo hacerlo antes que nada de esta lista.
2. **Mirar el evaluador que resuelve `nombra_archivos_reales` antes de tratarlo como crónico.**
   Recomiendo una corrida de control con otro evaluador sobre un diagnóstico ya aprobado y con
   `archivos_existen` en `pass`: hoy 10 de 10 análisis pagaron una aprobación manual por un
   número que el check mecánico contradice: ayer 48 de 49 corridas y hoy 16 de 16.
3. **Decidir qué se hace con la serie de partes que no está versionada** —los de 14, 15, 19,
   20, 21 y éste—: versionarlos en un commit propio (son la materia prima de las mejoras del
   arnés) o dejar asentado que viven fuera del registro. Recomiendo versionarlos: hoy la serie
   existe sólo en este árbol.
4. **Firmar por lote las 78 compuertas escaladas**, cada una citando la autorización que su
   propio ticket ya tiene escrita, y las que no dejaron veredicto declarando en el `reason` por
   qué no había nada que aprobar. Empezaría por las 5 `qa-mechanical` sin proposiciones y las
   25 con todo en 0,50 —esa coincidencia exacta pide mirar el mecanismo antes de firmar—.
   Requiere la orden del PO.
5. **Aceptar «no hay cambio que ubicar» como respuesta válida de `diagnostico_ubica_el_cambio`**
   en tickets de registro (`CHORE`, `INTEGRATION` de verificación o despliegue a posteriori).
   Hoy costó dos aprobaciones manuales y el artefacto estaba bien.
6. **Separar el umbral de los criterios del resto.** `criterio_01` decidió 5 de las 13 corridas
   de `plan` entre 0,79 y 0,89 con todo lo demás en verde; es la misma medición de ayer, ahora
   con más casos. Recomiendo subirlo con la serie de la semana a la vista, no con un día.

## Cómo se arma este parte

1. La fecha sale de `date`, no de la conversación.
2. Se leen los `cron/jobs.json` de los dos perfiles y las entregas de `cron/output/<job_id>/`
   del día, para separar lo que corrió de lo que estaba agendado y no corrió. El estado de
   entrega de cada corrida sale de `cron/executions.db`, no del mensaje del job.
3. Sin jobs que toquen tickets, la lista sale del registro: los `.valmen/receipts/*.jsonl` con
   `decidedAt` dentro del día **en hora local (UTC−5)** —no en UTC, que corre el corte cinco
   horas— y el `git log --since` del repositorio.
4. Antes de contar se colapsa cada corrida por `(id, decidedAt)`, quedándose con la línea que
   trae `humanDecision` si hay dos: la firma del PO es una línea nueva con el mismo `id`, no un
   campo editado. Hoy eso separa 47 corridas de 61 líneas, y US$ 0,0214 de 0,0301.
5. Cada proposición trae `verdict`: `true` emite veredicto, `false` es descriptiva
   —`cubre_todos_los_criterios`, `corresponde_a_la_investigacion`, `compatibilidad_hacia_atras`,
   `clasificacion`— y su valor es contexto, no banda pendiente.
6. Se lee el `ticket.md` de cada ticket tocado —diagnóstico, criterios, plan— y se contrastan a
   mano dos o tres anclas `ruta:línea` contra el archivo, que es lo que separa «el número está
   bajo» de «el artefacto está flojo». Los checks mecánicos del mismo recibo
   —`archivos_existen`, `criterios_presentes`— son la otra mitad del contraste.
7. El chequeo que no se saltea: la **última** línea por `(ticket, compuerta)` con
   `escalatedTo: human` y `humanDecision: null`, en los dos registros. Los recibos son
   append-only y la firma llega como línea nueva con el mismo `id` y el mismo `decidedAt`: al
   desempatar hay que preferir la línea con `humanDecision`, o el chequeo informa como sin firma
   todo lo que sí se firmó —hoy marcaba 15 sin firma cuando eran 14 firmadas y una sola
   pendiente—.
8. El archivo queda escrito y **sin commitear**; el commit de un parte es una orden de la
   persona, como cualquier otro.
