# Parte diario del harness — 2026-10-27 (martes)

Fecha real tomada con `date` al arrancar la corrida: **2026-10-27 21:30 -05**.

Registro del arnés: `/Users/juanandrade/Desktop/ValmenHarness` (rama `dev`).
Registro del proyecto: `SaiOpenCloud` (rama `dev`).

## Qué corrió

**Jobs agendados: ninguno corrió trabajo de tickets.** Todo lo que disparó hoy son vigilantes de
script (`no_agent`), y todos salieron vacíos.

- Perfil `valmen-harness`: `parte-diario-del-harness` (esta corrida, 21:30) y
  `aviso-telegram-awaiting-jornada` (cada 3 min, **50 corridas** desde las 18:19, todas en
  `silent`).
- Perfil `saiopencloud`: `vigilante-de-jornada` (cada 30 min, **38 corridas**, todas en `silent`),
  `aviso-telegram-awaiting-jornada` (cada 3 min, **50 corridas**, todas en `silent`) y
  `jornada-arranque 2026-09-29`, que sigue pausado desde el 29-sep (one-shot viejo, no estaba
  agendado para hoy).
- **138 disparos en el día, cero avisos.** Ese cero es un hallazgo, no una tranquilidad: ver
  hallazgo 5.

**Lo que estaba agendado para hoy y no corrió: nada.** El único job con trabajo real es este parte.

**El trabajo del día lo hicieron sesiones, no jobs**, y fue el lote grande de la jornada
`DEL-20261027-001`:

- **Registro del arnés:** **0 commits, 0 tickets tocados, 0 recibos nuevos.** Tercer día sin
  trabajo sobre el arnés; el árbol solo trae sin commitear el parte de ayer.
- **Registro `SaiOpenCloud`:** **54 commits** y **69 `ticket.md` modificados** (42 creados hoy):
  - **27 cerrados**, todos con `qa_status: approved`: el lote completo de inventario
    `*-20261015` —17 `FEATURE` (API, pantalla, servicio, señal, modelos), 8 `SYNC`
    (agente/endpoint/mapping), 2 `SECURITY` (permisos API y pantalla) y el
    `INTEGRATION-INVENTARIO-CANARIO-PILOTO-20261015`;
  - **5 entregados a `awaiting_user_tests`**: `BUGFIX-INVENTARIO-BODEGAS-SELECTOR-20261027`,
    `CHORE-INVENTARIO-LOTES-PRUEBA-20261027`, `FEATURE-COMUN-TOKENS-BARRA-SUPERIOR-20261027`,
    `FEATURE-INVENTARIO-CONSULTA-API-20261027` e
    `IMPROVEMENT-INVENTARIO-SINCRONIZACION-API-20261027`;
  - **37 en `intake`**: la feature de Angular 22 y el rediseño de Inventario materializados hoy
    (escalones, estilo 22 por módulo, Node 20/22, release 6.4.0). Registro, no ejecución: sin
    compuerta y sin recibo.
- **Compuertas: 45 corridas únicas sobre 11 tickets** (colapsando la línea que el motor escribe
  para la firma; el intento cuenta como corrida separada):

  | compuerta | `approve` | `review` | `block` | corridas |
  |---|---|---|---|---|
  | `analysis` | 5 | 8 | 0 | 13 |
  | `plan` | 3 | 7 | 6 | 16 |
  | `qa-mechanical` | 16 | 0 | 0 | 16 |

  Costo total de las compuertas semánticas: **US$ 0,0148**. Las 29 semánticas las resolvió el
  mismo evaluador, `typesafe/jev-1.13-20260917`; `qa-mechanical` corrió con el evaluador de
  comando y no costó nada.
- **Decisiones: 12 firmas sobre las 15 corridas que escalaron.** 6 humanas (`actor: Claude
  (orquestador, por delegación del PO)`, citando la autorización `POLITICA-POR-DEFECTO` y su
  frase literal en el evento `plan-approved`) y 6 del revisor (`review-agent --record`: 4
  `approve`, 2 `reject`). Las 3 restantes fueron superadas por una corrida posterior de la misma
  compuerta que salió `approve`. **Ninguna compuerta de hoy quedó esperando decisión.**

## ¿Los artefactos eran para pasar?

**Sí, en el fondo: lo que quedó en banda es la numeración de las proposiciones, no el trabajo.**
Y hay un dato que ordena todo el día: **los chequeos mecánicos no fallaron ni una vez** —0
`mechanicalChecks` en rojo en las 45 corridas, 215 comandos con salida 0— así que los 6 `BLOCK` y
los 15 `REVIEW` salieron todos del evaluador semántico.

Leído el artefacto de las 5 entregas:

- `BUGFIX-INVENTARIO-BODEGAS-SELECTOR-20261027` (15 criterios, impactos declarados en falso con el
  motivo, hipótesis H1 refutada con prueba real): `analysis` dio 0,84 y 0,85 en
  `diagnostico_explica_el_sintoma` y `causa_especifica` y **la pasada siguiente 0,91 y 0,95**;
  `plan` dio `REVIEW` por `criterio_03=0,89` con los otros 14 criterios entre 0,92 y 0,99, y la
  pasada siguiente pasó con 0,90. **Era para pasar.**
- `CHORE-INVENTARIO-LOTES-PRUEBA-20261027` (553 líneas, cada afirmación con `ruta:línea` y su
  fragmento): dos `REVIEW` de `analysis` en **0,23 y 0,26** en `diagnostico_ubica_el_cambio`, que
  es una proposición sin objeto en un ticket que **agrega un script** y no cambia código; `plan`
  dio `BLOCK` por `criterio_08=0,00` y `criterio_16=0,00` y la pasada siguiente los puso en 0,99.
  **Era para pasar**, y es uno de los diagnósticos más sólidos del día.
- `FEATURE-COMUN-TOKENS-BARRA-SUPERIOR-20261027` (20 criterios): `analysis` en `REVIEW` por
  `causa_especifica=0,89/0,88` y `nombra_archivos_reales=0,53/0,57` —los archivos están, lo que no
  hay es backend que nombrar en un ticket de tokens y barra—; **`plan` pasó a la primera con los
  20 criterios en 0,91 o más**. **Era para pasar.**
- `FEATURE-INVENTARIO-CONSULTA-API-20261027` (10 criterios): `analysis` en `approve`; `plan` dio
  `BLOCK` por `criterio_10=0,00` y después `REVIEW` por `criterio_01=0,88` **con los otros 19
  criterios entre 0,90 y 0,99**. **Era para pasar.**
- `IMPROVEMENT-INVENTARIO-SINCRONIZACION-API-20261027`: `analysis` y `plan` en `approve` a la
  primera.

**El caso que sí es de fondo, y se resolvió reescribiendo:** `INTEGRATION-INVENTARIO-CANARIO-PILOTO-20261015`
tuvo `analysis` en 0,11 en `diagnostico_ubica_el_cambio` (ticket de canario, no de código) y
**cuatro `BLOCK` seguidos en dos minutos** con `criterio_07=0,00` en tres de ellos
(`plan-1` a `plan-4`, revisiones del ticket 14979 → 15955, o sea con ediciones en el medio). La
quinta corrida salió `REVIEW` con `criterio_06=0,44` y el revisor aprobó. El criterio inverificable
no se arregla re-corriendo la compuerta: se arregla reescribiéndolo.

## Hallazgos del flujo

1. **Un solo criterio en 0,87–0,89 hunde el plan completo.** En 3 de las 5 entregas el `REVIEW`
   de `plan` lo produjo **un** criterio en banda mientras los otros 14 a 19 iban entre 0,90 y 0,99
   (`CONSULTA-API` 0,88 sobre 19 en verde; `BODEGAS` 0,89 sobre 14 en verde; `LOTES` 0,87 sobre 17
   en verde). Las tres necesitaron una segunda corrida para cruzar 0,90, y ninguna cambió el
   alcance entre una y otra. Es el pendiente 4 de ayer y el del 23, sin aplicar: el umbral de los
   `criterio_NN` sigue pegado al umbral general.
2. **`diagnostico_ubica_el_cambio` se queda sin nada de qué agarrarse cuando el ticket no cambia
   código.** Hoy: 0,23 y 0,26 en un `CHORE` de datos y 0,11 en un `INTEGRATION` de canario, contra
   0,87–0,96 en los tickets con código. Es la misma familia del `riesgos_cubren_impactos` cuando
   los impactos no existen: se reporta con el valor y decide la persona, no se reescribe hasta
   raspar el umbral.
3. **Cuatro `BLOCK` seguidos sobre el mismo criterio en 0,00, en dos minutos**
   (`CANARIO-PILOTO`, `plan-1` a `plan-4`). El artefacto se editó entre corridas, así que no fue
   un reintento ciego; pero el criterio que bloqueaba no se movió hasta que se reestructuró el
   bloque. Cada `BLOCK` es una corrida pagada.
4. **El contrato mecánico del día salió limpio: 0 de 45.** Vale decirlo porque acota el
   diagnóstico de los `REVIEW`: no hay un problema de contrato ni de criterios mal anotados hoy,
   hay un problema de calibración del evaluador semántico.
5. **El aviso al PO no salió aunque había 5 entregas.** Las 50 corridas del vigilante de avisos
   salieron vacías porque el script lee el **tablero kanban** (`tasks.status='review'`) y hoy el
   tablero no se movió: 22 tarjetas en `done`, ninguna en `review`, ninguna en `blocked`. La tanda
   la corrió el orquestador directa, sin dispatcher, así que el tablero quedó atrás del registro.
   Consecuencia: cinco tickets entraron a `awaiting_user_tests` entre las 20:03 y las 20:59 y no
   hubo un solo aviso.
6. **La aprobación por autorización no queda en el recibo.** Los 5 entregados tienen el plan con
   `- Gate de plan y aprobación: pendiente.`, el recibo con `escalatedTo: human` y
   `humanDecision: null`, y la aprobación real solo en el evento `plan-approved` del ticket,
   citando `POLITICA-POR-DEFECTO` y la frase del PO («si es necesario que un agente verifique y
   tome la decision de los analisis, review o planes … yo los apruebo»). El registro afirma a la
   vez que la compuerta espera a una persona y que el ticket ya está entregado.
7. **La cola de compuertas sin firma bajó de 84 a 80, y no por lo de hoy.** Medida con el colapso
   correcto (última corrida de cada compuerta por ticket, juntando la línea de la firma): **10 en
   el harness y 70 en SaiOpenCloud**, todas en tickets ya cerrados; **0 de hoy**. De las 70 del
   proyecto, **34 son `qa-mechanical`** en `review` sin proposiciones que aprobar —los criterios se
   verifican a mano—: se registran igual, declarando en el `reason` que el ticket cerró con la
   prueba del PO y no había nada más que aprobar.
8. **42 tickets creados y 37 en `intake` inflan el conteo de «tickets tocados».** 69 `ticket.md`
   modificados contra 11 con recibo: materializar una feature de 42 eslabones el mismo día es
   registro legítimo, pero ningún tablero distingue eso de trabajo ejecutado.
9. **El parte de ayer no llegó al PO.** El job `489da7b8e9b2` sigue con `deliver: origin` (el DM de
   Slack, apagado por la decisión del 2026-09-30) y `last_status: delivery_failed`,
   `last_delivery_error: platform 'slack' not configured/enabled`. Es el pendiente 1 de ayer, sin
   tocar.

## Lo que se hizo con eso

**Nada, y es deliberado.** Este parte no aprueba, no rechaza, no firma compuertas y no commitea. No
se tocó ningún `ticket.md`, ningún recibo, ningún archivo de código ni de configuración de los dos
repositorios; el único archivo escrito es este.

La verificación que sí se corrió:

- El chequeo de compuertas huérfanas se hizo **sobre los dos registros** (727 compuertas por
  ticket en el harness, 816 en SaiOpenCloud), colapsando primero las líneas de firma y tomando
  después la última corrida de cada compuerta: **80 pendientes, 0 de hoy**. No se informa «sin
  pendientes» porque no se miró.
- Se verificó que las 12 firmas de hoy **existen en el recibo** y no solo en la prosa del ticket:
  las 6 de delegación traen `humanDecision.actor` con el orquestador y la cita de la autorización
  en el `reason`; las 6 del revisor traen `reviewerDecision` con su veredicto.
- Se leyó el artefacto de las 5 entregas (diagnóstico, plan, criterios y anotaciones) y no solo el
  recibo, y se comprobó que los 27 cierres del día tienen `qa_status: approved`.

## Pendientes con recomendación

1. **Repuntar la entrega del parte a Telegram.** El `deliver` del job sigue en `origin`, que es el
   Slack apagado: el parte de ayer se escribió y no llegó. Es una línea de configuración y sin ella
   tampoco llega este. **Recomiendo hacerlo antes que nada de esta lista**; tocar el job requiere
   tu orden.
2. **Firmar por lote las 80 compuertas escaladas** (10 del harness, 70 de SaiOpenCloud), cada una
   citando la autorización escrita en su propio ticket y declarando en el `reason` las 34
   `qa-mechanical` que no dejaban veredicto que aprobar. Requiere tu orden expresa; no se firma por
   iniciativa propia, y conviene hacerlo antes de que un cierre nuevo arrastre otra.
3. **Separar el umbral de los `criterio_NN` del umbral general en `plan`** (pendiente 4 de ayer y
   del 23). Hoy costó **3 segundas corridas** por un criterio en 0,87–0,89 con el resto del plan en
   verde. Es la mejora con el número más grande y la más barata de las de esta lista.
4. **Extender el respaldo mecánico a los criterios de guarda de `plan`.** Hoy hubo **6 `BLOCK`**, y
   todos fueron un criterio en 0,00 que la pasada siguiente puso en verde sin cambiar el código.
5. **Que el aviso al PO no dependa del tablero.** Hoy 5 entregas no avisaron porque el tablero no
   tenía tarjeta en `review`. Recomiendo que el vigilante lea también `workflow_status` del
   registro (`awaiting_user_tests` sin aviso previo) y no solo `tasks.status`.
6. **Revisar `diagnostico_ubica_el_cambio` para tickets que no cambian código** (`CHORE`,
   `INTEGRATION`, canarios): 3 corridas de hoy en banda por esa proposición sola, con el
   diagnóstico leído y correcto.
7. **Declarar faltante el parte del 24 y del 25** en la serie, en vez de reconstruirlos: del 24 al
   25 los dos registros tienen 0 commits, así que no hay trabajo sin auditar.

## Cómo se arma este parte

1. `date` primero: la fecha del archivo es la real, no la del contexto (`20261027`).
2. Los jobs de los dos perfiles, de `~/.hermes/profiles/<perfil>/cron/jobs.json`: `enabled`,
   `schedule`, `deliver`, `last_status`, `last_delivery_error`. Los contadores del día salen de
   `cron/output/<job_id>/<fecha>_*.md`, y `silent` se lee en la primera línea de cada entrega.
3. Los tickets, del registro: `workflow_status` del frontmatter para el estado y `git log
   --since=…` para el trabajo de cada repositorio. Los `mtime` no identifican la tanda: los recibos
   sí (`find .valmen/receipts -newermt`).
4. Los recibos, con `json.loads` por línea, y **dos colapsos distintos**: para saber si una
   compuerta quedó firmada, se juntan las líneas de la misma corrida (`id` + `decidedAt`) y se toma
   la última corrida de cada compuerta por ticket; para contar corridas y costo se cuentan las
   líneas agrupadas por `(gate, decidedAt)`. El `id` solo no sirve: conviven `GR-<fecha>-<gate>` y
   `GR-<fecha>-<ticket>-<gate>-<intento>`.
5. Los campos que deciden: `outcome`, `reason`, `propositions[].value`/`.verdict` (las
   `verdict: false` son descriptivas: su valor bajo no es banda pendiente), `mechanicalChecks`,
   `commandResults`, `escalatedTo`, `humanDecision`, `reviewerDecision`, `model.resolvedVersion`,
   `usage.costUsd`.
6. El juicio sobre el artefacto se hace leyendo el `ticket.md`, no el recibo: la línea de impactos,
   las decisiones con `ruta:línea`, los criterios con su anotación. Un `REVIEW` con el fondo en
   verde se informa como «era para pasar», con los valores.
7. El chequeo que no se saltea, en los **dos** registros: última corrida de cada compuerta con
   `escalatedTo: human` sin `humanDecision` ni `reviewerDecision`. Hoy: 10 + 70.
8. Este archivo se deja escrito y **sin commitear**. El commit del parte es una orden de la
   persona, como cualquier otro.
