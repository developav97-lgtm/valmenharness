# Parte diario del harness — 2026-10-20 (martes)

Fecha real tomada con `date` al arrancar la corrida: 2026-10-20 21:30 -05.

## Qué corrió

**Jobs agendados.** Ninguno de los dos perfiles tenía agendado trabajo de tickets para hoy.

- Perfil `valmen-harness`: `parte-diario-del-harness` (21:30, esta corrida) y
  `aviso-telegram-awaiting-jornada` (cada 3 min, guion, 50 corridas hoy, todas
  `silent`). El parte del 19 terminó en `delivery_failed` y su aviso no salió del job.
- Perfil `saiopencloud`: `vigilante-de-jornada` (cada 30 min, 41 corridas hoy, todas
  `silent`), `aviso-telegram-awaiting-jornada` (cada 3 min, 50 corridas, todas
  `silent`) y `jornada-arranque 2026-09-29` (one-shot pausado desde el 29-sep: no
  estaba agendado para hoy). Ninguno tocó tickets: la jornada de hoy no la disparó un
  job, la corrieron sesiones interactivas.

**Lo que estaba agendado y no corrió.** Nada de trabajo de tickets. Sí arrastra un
hueco de la serie: el parte del 16 no existe —su corrida murió por espera del modelo a
los 1 106 s— y la jornada JOR-20261016 quedó sin parte. El 12, el 17 y el 18 no tienen
archivo porque su corrida declaró que no hubo trabajo, que es lo previsto.

**El trabajo del día** (`SaiOpenCloud`, rama `dev`): la jornada **JOR-20261020**, creada a
las 02:33 (dos eventos de jornada en `.valmen/journeys/events.jsonl`), más cuatro altas
en `intake` con los hallazgos fuera de alcance de su E2E.

- 75 corridas de compuerta sobre **16 tickets**: `analysis` 24 (9 approve / 15 review),
  `plan` 34 (10 approve / 18 review / 6 block), `qa-mechanical` 17 (15 approve / 2 review).
- Estado al cierre: **12 cerrados** con QA aprobada, **4 en `in_progress`**
  (`BUGFIX-SYNC-SECUENCIAS-NUBE-ATRASADAS`, `BUGFIX-SYNC-BOOTSTRAP-TERCEROS-REMAPEO-IMPUESTO`,
  `SECURITY-BACKEND-DEBUG-Y-CREDENCIALES-DOCKERHUB`, `SYNC-OFFLINESYNC-COLA-BAJADA-POR-SERVIDOR`).
  No queda ningún ticket en `awaiting_user_tests`: el PO probó lo que estaba esperando.
- 70 commits en el día (43 el día anterior).
- Registro del **harness**: 0 recibos, 0 tickets tocados. Hoy no hubo trabajo sobre el arnés.
- Tablero kanban de `saiopencloud`: **0 eventos hoy**. La jornada la corrió el
  orquestador por fuera del dispatcher, así que el tablero no refleja el día; no está
  detenido, está atrás.

## ¿Los artefactos eran para pasar?

El juicio se hizo leyendo el artefacto y el `verdict` de cada proposición, no el veredicto
de la compuerta.

**`analysis` — 6 tickets con `REVIEW`, ninguno con un defecto de fondo.**
Las comprobaciones mecánicas salieron todas en verde (criterios presentes, impactos
declarados, archivos citados existentes, sin secretos) y `clasificacion` quedó en
`completa` con 0,99–1,00 en los seis. Lo que quedó en banda fue siempre la misma
proposición, `diagnostico_explica_el_sintoma` (peso 3, `verdict: true`), con el resto por
encima del umbral:

- `SECURITY-AGENTE-PANTALLA-LOCAL-CORS-20261016`: 0,89 contra un umbral de 0,90. Ruido de
  umbral; el artefacto era para pasar.
- `SECURITY-BACKEND-DEBUG-Y-CREDENCIALES-DOCKERHUB-20261020`: 0,89. Igual, 0,01 por debajo.
- `BUGFIX-ADMIN-CONSECUTIVOS-ELIMINAR-REFRESCO-20261020`: 0,67 y después 0,84; el artefacto
  mejoró entre las dos pasadas y siguió en banda la misma proposición, con causa 0,93,
  archivos 0,91 y riesgos 0,93.
- `BUGFIX-ADMIN-IMPUESTOS-EDITAR-DUPLICA-20261020`: 0,82, con el resto en 0,91–0,95.
- `BUGFIX-ADMIN-TABLERO-CONTEO-INTERMITENTE-20261020`: 0,94 en la proposición de síntoma; lo
  que quedó en banda fue `nombra_archivos_reales` en 0,89 cuando el check de código
  confirmaba que las 7 rutas existen. Falso negativo.
- `BUGFIX-POS-CHANGE-SYNC-SAI-CSRF-20261016`: **0,22**, y acá el número no mide el
  artefacto: el diagnóstico concluye que el 403 no ocurre (EVIDENCE-001), y la proposición
  premia explicar un síntoma que el propio ticket refuta. Es el falso negativo que la skill
  de compuertas ya documenta; el PO aprobó con ese argumento escrito en el recibo.

**`plan` — 6 `BLOCK` que eran verdad, y `REVIEW` de dos clases muy distintas.**

- Los 6 `BLOCK` salieron todos de criterios en **0,00** —el criterio no se podía verificar
  como estaba escrito— y los seis se resolvieron el mismo día reescribiéndolos: 5 pasaron a
  `approve` en uno o dos minutos (`FIREBIRD-20261016`, `SECUENCIAS-NUBE`,
  `SECURITY-BACKEND`, `SYNC-OFFLINESYNC`, `LOCAL-INICIO-AUTOMATICO`). El único que necesitó
  dos intentos fue `SECURITY-BACKEND`: `criterio_06`, `_09` y `_14` volvieron a 0,00 en el
  plan-2 y recién el plan-3 dio 0,99.
- **3 `REVIEW` sin ningún punto de fondo**, decididos sólo por una proposición descriptiva
  de impacto con todos los criterios en verde:
  `FEATURE-SYNC-COMANDA-TIEMPO-REAL` (20 criterios ≥0,92, `docker_impact_publicacion` 0,78),
  `IMPROVEMENT-LOCAL-INICIO-AUTOMATICO-DOCKER-DESKTOP` (12 criterios en 0,99,
  `docker_impact_imagen` **0,33** y `docker_impact_publicacion` 0,67) y
  `BUGFIX-SYNC-CAJAS-SUCURSALES` en su primera pasada (`docker_impact_publicacion` 0,41, que
  subió a 0,95 sin cambiar el alcance). El 0,33 del arranque automático es comprobablemente
  falso: el plan dice, en la línea de impactos, que **no cambia imágenes**.
- **4 `REVIEW` con criterios a media banda** —el problema es de redacción, no de fondo—:
  `BUGFIX-ADMIN-IMPUESTOS` (`criterio_12` 0,70), `BUGFIX-SYNC-AUDITORIA-TERCEROS`
  (`criterio_10` 0,63), `BUGFIX-ADMIN-TABLERO` (cinco criterios entre 0,84 y 0,89),
  `BUGFIX-SYNC-BOOTSTRAP-TERCEROS` (`criterio_01` 0,85 y `criterio_12–15` 0,86–0,89, dos
  pasadas). `BUGFIX-ADMIN-CONSECUTIVOS` y `SECURITY-AGENTE-PANTALLA-LOCAL` cayeron por un
  solo criterio en 0,86 y 0,88: banda de umbral pura.

**`qa-mechanical` — 17 corridas, 15 en verde.** Los dos `REVIEW`:

- `FEATURE-SYNC-COMANDA`: la primera pasada dejó los 15 criterios en 0,50 (verificación
  manual); la segunda dio `approve`.
- `IMPROVEMENT-LOCAL-INICIO-AUTOMATICO`: `REVIEW` **sin proposiciones** —«los 12 criterios se
  verifican a mano»—, escalado a una persona que no tenía nada que decidir. El ticket se
  cerró igual y ese recibo quedó sin firma (ver hallazgos).

## Hallazgos del flujo

1. **Tres planes hoy pagaron una aprobación manual por una proposición descriptiva.** Con
   todos los criterios en verde, un `docker_impact_*` en banda bastó para devolver `REVIEW`.
   El caso extremo es el 0,33 de `IMPROVEMENT-LOCAL`, contra un plan que declara que no toca
   imágenes. Es la mejora que pide separar el umbral de lo descriptivo del de los criterios.
2. **`diagnostico_explica_el_sintoma` es el cuello de botella del `analysis`**: las 6
   `REVIEW` de hoy son esa proposición, con valores de 0,22 a 0,94, y una de ellas mide algo
   que el ticket refuta. El artefacto no cambia entre 0,84 y 0,90; el que decide es el
   evaluador y su lectura del síntoma.
3. **Compuertas escaladas sin firma: 77**, contando la última corrida por ticket y compuerta
   (67 en `SaiOpenCloud`, 10 en el harness); 66 de las 67 de `SaiOpenCloud` están en tickets
   ya cerrados. El conteo por id da 180 (132 + 48) porque suma los intentos superados; la
   serie venía citando 76, y el número de hoy se midió por el colapso correcto. Creció con
   una nueva: el `qa-mechanical` sin proposiciones de `IMPROVEMENT-LOCAL`, cerrado hoy.
4. **Un `qa-mechanical` en `REVIEW` sin proposiciones no tiene nada que una persona pueda
   aprobar**, y aun así queda contado como «esperando decisión». Se repite y hoy sumó un
   caso más; la salida es firmarlo diciendo en el `reason` por qué no había veredicto.
5. **La entrega de este parte lleva ocho días rota.** El job entrega a `origin` —su DM de
   Slack, canal apagado en los dos perfiles desde el 30-sep— y la corrida del 19 terminó en
   `delivery_failed`. La recomendación está escrita desde el 12 y sigue sin aplicarse.
6. **El tablero kanban no se enteró de la jornada** (0 eventos hoy): el trabajo lo corrió el
   orquestador con sesiones directas, sin pasar por el dispatcher. No hay tarjeta atrasada
   que arreglar; lo que hay es que el tablero no es fuente para leer este día.

## Lo que se hizo con eso

- **Nada automático.** No se aprobó ni se rechazó ninguna compuerta —las 14 decisiones
  humanas de hoy las tomó el PO por `AskUserQuestion`, cada una con su frase en el recibo—,
  no se movió ningún ticket y no se commiteó nada.
- Este archivo queda **escrito y sin commitear**, como los del 14, 15 y 19, que siguen sin
  versionar en el árbol del harness.
- Las mejoras de arriba quedan **propuestas**, no aplicadas: tocar el umbral o el evaluador
  es una orden de la persona.

## Pendientes con recomendación

1. **Pasar la entrega del parte al bot de Telegram del perfil.** Es la razón por la que este
   resumen no llegó en ocho días; es una línea de configuración del job. Recomiendo hacerlo
   antes que cualquier otra cosa de esta lista, porque sin eso el cierre diario no se lee.
2. **Firmar por lote las 77 compuertas escaladas**, cada una citando la autorización que su
   propio ticket ya tiene escrita, y las que no dejaron veredicto (`qa-mechanical` sin
   proposiciones) declarando en el `reason` por qué no había nada que aprobar. Recomiendo
   hacerlo en una pasada: el registro hoy afirma que hay 77 decisiones esperando a alguien
   que ya decidió. Requiere la orden del PO.
3. **Separar el umbral de las proposiciones descriptivas de impacto** (`docker_impact_*`,
   `sync_impact_*`, `migration_impact_*`) del de los criterios, o bajarlo para ellas.
   Recomiendo hacerlo: hoy costó tres `REVIEW` y tres aprobaciones manuales por un número
   que no describe un problema del plan. Medido en un solo día; conviene confirmarlo con la
   serie de la semana antes de tocar la tabla.
4. **Mirar el evaluador que resuelve el `analysis`** antes de dar por crónico el `REVIEW` de
   `diagnostico_explica_el_sintoma`: hoy el 100 % de los `REVIEW` de `analysis` fue esa
   proposición, y una de ellas midió contra un síntoma que el ticket refuta. Recomiendo una
   corrida de control sobre un diagnóstico ya aprobado antes de reescribir nada.
5. **Reescribir a mano el parte del 16** desde la transcripción guardada, o dejarlo
   declarado como hueco de la serie. Recomiendo declararlo hueco: la jornada del 16 tiene sus
   tickets y sus recibos, y un parte escrito a posteriori desde la transcripción no audita
   lo que pasó ese día, lo reconstruye.

## Cómo se arma este parte

1. La fecha sale de `date`, no de la conversación.
2. Se leen los `cron/jobs.json` de los dos perfiles y las entregas de `cron/output/<job_id>/`
   del día, para separar lo que corrió de lo que estaba agendado y no corrió.
3. Se leen los `.valmen/receipts/*.jsonl` de los dos registros y se filtran por `decidedAt`
   del día en hora local. Cada proposición trae `verdict`: `true` emite veredicto, `false` es
   descriptiva —`cubre_todos_los_criterios`, `corresponde_a_la_investigacion`,
   `compatibilidad_hacia_atras`, `clasificacion`— y su valor es contexto, no banda pendiente.
4. Se lee el `ticket.md` de cada ticket tocado: estado, criterios y plan, para juzgar el
   artefacto y no el número.
5. El chequeo que no se saltea: la **última** línea por `(ticket, compuerta)` con
   `escalatedTo: human` y `humanDecision: null`, en los dos registros. Los recibos son
   append-only, así que contar líneas sueltas da falsos positivos.
6. El archivo queda escrito y **sin commitear**; el commit de un parte es una orden de la
   persona, como cualquier otro.
