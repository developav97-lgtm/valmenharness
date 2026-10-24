# Parte diario del harness — 2026-10-21 (miércoles)

Fecha real tomada con `date` al arrancar la corrida: 2026-10-21 21:31 -05.

## Qué corrió

**Jobs agendados.** Ninguno de los dos perfiles tenía agendado trabajo de tickets para hoy.

- Perfil `valmen-harness`: `parte-diario-del-harness` (21:30, esta corrida) y
  `aviso-telegram-awaiting-jornada` (cada 3 min, guion, 50 corridas hoy, todas `silent`).
  La corrida anterior del parte (20-oct 21:34) terminó en `delivery_failed`:
  «platform 'slack' not configured/enabled».
- Perfil `saiopencloud`: `vigilante-de-jornada` (cada 30 min, todas `silent`),
  `aviso-telegram-awaiting-jornada` (cada 3 min, todas `silent`) y `jornada-arranque
  2026-09-29` (one-shot pausado desde el 29-sep: no estaba agendado para hoy). Ninguno
  tocó tickets.

**El trabajo del día** (`SaiOpenCloud`, rama `dev`) lo corrieron sesiones interactivas, no
jobs: la jornada **JOR-20261021**, dada de alta a las 10:52 con **19 tickets** y 9 eventos de
jornada (alta + 8 revisiones).

- **134 corridas de compuerta sobre 22 tickets**: `analysis` 56 (1 approve / 55 review),
  `plan` 50 (13 approve / 32 review / 5 block), `qa-mechanical` 28 (27 approve / 1 review).
  15 de los 22 tickets son de la jornada; los otros 7 se trabajaron fuera de ella
  (`SYNC-SINCRONIZADOR-LOTES-TERCEROS`, `SYNC-SINCRONIZADOR-LOTES-CARTERA`,
  `FEATURE-AGENTES-ESTADO-RESUMEN`, `FEATURE-ACTUALIZACION-OLEADA-PANEL-API`,
  `AGENT-SINCRONIZADOR-ACTUALIZACION-CICLO`, `AGENT-SINCRONIZADOR-ACTUALIZACION-PAQUETE`,
  `SECURITY-BACKEND-SECRET-KEY-PRODUCCION`).
- Estado al cierre: **20 en `awaiting_user_tests`** y **2 cerrados** con QA aprobada
  (`CHORE-SINCRONIZADOR-VERSION-UNICA-20261020`,
  `SECURITY-BACKEND-SECRET-KEY-PRODUCCION-20261021`). Ningún punto abierto.
- **127 commits** en el día; el árbol de `dev` queda limpio (0 pendientes).
- Registro del **harness**: 0 recibos, 0 tickets tocados. Hoy no hubo trabajo sobre el arnés.
- Tablero kanban de `saiopencloud`: **0 eventos hoy**. La jornada la corrió el orquestador por
  fuera del dispatcher; el tablero está atrás, no detenido.

**Lo que estaba agendado y no corrió.** Cuatro tickets de la jornada siguen en `intake`, sin
una sola corrida de compuerta:
`AGENT-SINCRONIZADOR-ACTUALIZACION-REEMPLAZO-20261020`,
`INTEGRATION-SINCRONIZADOR-RELEASE-140-20261020`,
`CHORE-SINCRONIZADOR-PRUEBA-WINDOWS-AWS-20261020`,
`DOCS-SINCRONIZADOR-INSTALACION-140-20261020`.

## ¿Los artefactos eran para pasar?

El juicio se hizo leyendo el artefacto y el `verdict` de cada proposición, no el veredicto de
la compuerta. Todo el día lo evaluó `typesafe/jev-1.13-2026`.

**`analysis` — 21 `REVIEW` de 22, todas por la misma proposición y ninguna por un defecto de
fondo.** En las 22 corridas el check mecánico `archivos_existen` salió en `pass` (entre 21 y 34
rutas citadas, todas existentes) y `causa_especifica` / `diagnostico_ubica_el_cambio` quedaron
altas en la mayoría. Lo que quedó en banda fue siempre `nombra_archivos_reales` (peso 1,
`verdict: true`), con esta distribución: 0,27 · 0,45 · 0,47 ×3 · 0,50 · 0,52 · 0,55 · 0,58 ·
0,59 · 0,61 · 0,68 · 0,69 · 0,76 · 0,77 · 0,80 ×2 · 0,81 · 0,82 · 0,85 · 0,87. El único
`approve` fue `SECURITY-BACKEND-SECRET-KEY-PRODUCCION-20261021` (0,92).

Contrastado contra el artefacto, el número no distingue calidad:

- `AGENT-SINCRONIZADOR-ACTUALIZACION-CICLO-20261021` (**0,45**): el diagnóstico tiene 11,6k
  caracteres, anclas `ruta:línea` y describe el código real —`GetAgentConfig()` en
  `LocalAgents/saiopensync/internal/cloud/agentconfig.go:126`, `Stage` en
  `internal/update/stage.go:106`, `GetStatus` en `internal/worker/worker.go:512`—; lo que no
  tiene es *cantidad* de rutas: 3 únicas.
- `SYNC-SINCRONIZADOR-LOTES-TERCEROS-20261021` (**0,77**): 27 rutas únicas, 23 existentes,
  anclas verificadas a mano (`connection.disable_sync_signals = True` en
  `BackEnd/ModAdmin/views/functions.py:2201`, `audit_model_changes` en
  `BackEnd/ModAdmin/signals.py:383`).
- `FEATURE-AGENTES-ESTADO-RESUMEN-20261021` (**0,58**): 34 rutas citadas, 23 existentes.

La proposición premia el conteo de citas y castiga el diagnóstico que cita poco y bien. Es el
mismo patrón de falso negativo que la serie ya documentó para `diagnostico_explica_el_sintoma`,
con otra proposición.

**`plan` — 5 `BLOCK` que eran verdad, y 10 `REVIEW` sin ningún punto de fondo.**

- Los `BLOCK` salieron todos de criterios en **0,00**, y todos eran criterios que no se podían
  verificar como estaban escritos: `criterio_16` de `FEATURE-ACTUALIZACION-OLEADA-MODELO` (dos
  intentos, 17:10:27 y 17:10:45), `criterio_07` y `criterio_12` de
  `SECURITY-BACKEND-SECRET-KEY-PRODUCCION`, `criterio_17` de
  `SYNC-SINCRONIZADOR-LOTES-CARTERA` (dos intentos, 23:32:13 y 23:32:44). Los tres tickets los
  reescribieron el mismo día: el plan siguiente de `SECRET-KEY` salió `approve` y los de
  `MODELO` y `CARTERA`, `REVIEW` arriba del umbral. Bloqueo real, corregido.
- Los 10 `REVIEW` restantes no tuvieron un punto de fondo. Cuatro los decidió
  `sync_impact_clientes_desactualizados` (`verdict: true`, peso 1): 0,71 (`TERCEROS`), 0,79
  (`OLEADA-PANEL-API`), 0,80 (`LOTES-ENDPOINT`), 0,81 (`LOTES-CARTERA`), 0,88 (`LOTES-ENVIO`,
  `LOTES-SELECT`). El resto fueron criterios a media banda (0,77–0,89) y una descriptiva:
  `migration_impact_orden` 0,87 en `SYNC-SINCRONIZADOR-CARTERA-MODULOS`. Con todo lo demás en
  verde (`pasos_ejecutables` y `criterios_verificables` en 0,99), esos planes eran para pasar.

**`qa-mechanical` — 28 corridas, 27 en verde.** El único `REVIEW` es un caso de forma:
`FEATURE-ACTUALIZACION-OLEADA-MODELO` dejó `criterio_15` y `criterio_16` en **0,50** con el
motivo escrito en el propio recibo: «falla del entorno, el comando no llegó a probar, no es una
prueba fallida». El gate sabe que no hubo prueba y la cuenta igual como criterio en banda.

## Hallazgos del flujo

1. **`nombra_archivos_reales` es el cuello de botella del `analysis`**: 21 de 22 tickets y 55
   de 56 corridas, con el check de código en verde en las 22 y valores de 0,27 a 0,87 sobre
   artefactos equivalentes. Antes de reescribir diagnósticos hay que mirar al evaluador.
2. **Los criterios de medición vuelven a producir `BLOCK` en 0,00** —rendimiento en
   `LOTES-CARTERA`, entorno en `MODELO`, dos criterios de `SECRET-KEY`—. Los cinco se
   resolvieron reescribiéndolos, que es lo correcto pero cuesta una vuelta por ticket.
3. **`qa-mechanical` escala una falla del entorno como si fuera un criterio flojo.** Un caso
   hoy; el recibo mismo dice que el comando no llegó a probar.
4. **De las 88 escaladas del día, sólo 31 tienen decisión registrada** —todas del PO, por su
   frase, y ninguna huérfana—. Las otras 57 las superó una corrida posterior de la misma
   compuerta, que es el camino normal; no son deuda.
5. **Compuertas escaladas sin firma: 77** (67 en `SaiOpenCloud`, 10 en el harness), sin cambio
   respecto de ayer y ninguna nueva. 66 de las 67 de `SaiOpenCloud` están en tickets ya
   cerrados.
6. **La entrega de este parte lleva nueve días rota.** El job entrega a `origin` (su DM de
   Slack, canal apagado en los dos perfiles desde el 30-sep) y la corrida del 20 terminó en
   `delivery_failed`. La recomendación está escrita desde el 12 y sigue sin aplicarse.
7. **La jornada de 19 tickets entregó 15**: cuatro quedaron en `intake` sin corrida de
   compuerta, y siete de los tickets trabajados entraron por fuera de la jornada.
8. **El tablero kanban no se enteró** (0 eventos): el trabajo lo corrió el orquestador con
   sesiones directas. Sin tarjeta atrasada que arreglar; el tablero no es fuente para leer este
   día.

## Lo que se hizo con eso

- **Nada automático.** No se aprobó ni se rechazó ninguna compuerta —las 31 decisiones de hoy
  las tomó el PO, cada una con su frase en el recibo—, no se movió ningún ticket y no se
  commiteó nada.
- Este archivo queda **escrito y sin commitear**, junto con los del 14, 15, 19 y 20, que siguen
  sin versionar en el árbol del harness.
- Las mejoras de abajo quedan **propuestas**, no aplicadas: tocar un umbral, un evaluador o los
  prompts de una jornada es una orden de la persona.

## Pendientes con recomendación

1. **Pasar la entrega del parte al bot de Telegram del perfil.** Es la razón por la que este
   resumen no llega desde el 12; es una línea de configuración del job. Recomiendo hacerlo antes
   que cualquier otra cosa de esta lista.
2. **Mirar el evaluador que resuelve `nombra_archivos_reales` antes de dar el `analysis` por
   crónico.** Recomiendo una corrida de control con otro evaluador sobre un diagnóstico ya
   aprobado: hoy 21 de 22 análisis pagaron una aprobación manual por un número que el check de
   archivos contradice.
3. **Firmar por lote las 77 compuertas escaladas**, cada una citando la autorización que su
   propio ticket ya tiene escrita, y las que no dejaron veredicto declarando en el `reason` por
   qué no había nada que aprobar. Recomiendo una pasada; requiere la orden del PO.
4. **Separar el umbral de las proposiciones de impacto** (`sync_impact_*`, `migration_impact_*`)
   del de los criterios, o bajarlo para ellas: hoy decidieron 5 de los 10 `REVIEW` de `plan` sin
   ningún punto de fondo. Medido en un día; conviene confirmarlo con la serie de la semana.
5. **Tratar la falla del entorno de un comando como error del gate, no como criterio en banda.**
   Recomiendo que el recibo lo declare como `error` del gate y no espere decisión humana: hoy
   escaló un `qa-mechanical` que no tenía nada que decidir.
6. **Decidir qué pasa con los cuatro tickets de la jornada que quedaron en `intake`**
   (`REEMPLAZO`, `INTEGRATION-RELEASE-140`, `PRUEBA-WINDOWS-AWS`, `DOCS-INSTALACION-140`):
   retomarlos o sacarlos de la jornada. Recomiendo retomar `INTEGRATION-RELEASE-140` primero, que
   es el que condiciona la entrega de la versión.

## Cómo se arma este parte

1. La fecha sale de `date`, no de la conversación.
2. Se leen los `cron/jobs.json` de los dos perfiles y las entregas de `cron/output/<job_id>/` del
   día, para separar lo que corrió de lo que estaba agendado y no corrió.
3. Sin jobs que toquen tickets, la lista sale del registro: los `.valmen/receipts/*.jsonl` con
   `decidedAt` dentro del día en hora local (UTC−5) y el `git log --since` del repositorio.
4. Cada proposición trae `verdict`: `true` emite veredicto, `false` es descriptiva
   —`cubre_todos_los_criterios`, `corresponde_a_la_investigacion`, `compatibilidad_hacia_atras`,
   `clasificacion`— y su valor es contexto, no banda pendiente.
5. Se lee el `ticket.md` de cada ticket tocado —diagnóstico, criterios, plan— y se contrastan a
   mano dos o tres anclas `ruta:línea` contra el archivo, que es lo que separa «el número está
   bajo» de «el artefacto está flojo».
6. El chequeo que no se saltea: la **última** línea por `(ticket, compuerta)` con
   `escalatedTo: human` y `humanDecision: null`, en los dos registros. Los recibos son
   append-only, así que contar líneas sueltas da falsos positivos.
7. El archivo queda escrito y **sin commitear**; el commit de un parte es una orden de la
   persona, como cualquier otro.
