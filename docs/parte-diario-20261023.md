# Parte diario del harness — 2026-10-23 (viernes)

Fecha real tomada con `date` al arrancar la corrida: 2026-10-23 21:30 -05.

## Qué corrió

**Jobs agendados.** Ninguno de los dos perfiles tenía agendado trabajo de tickets para hoy.

- Perfil `valmen-harness`: `parte-diario-del-harness` (21:30, esta corrida, despachada a las
  21:30:47) y `aviso-telegram-awaiting-jornada` (cada 3 min, **308 corridas** en el día, todas
  en `silent`).
- Perfil `saiopencloud`: `vigilante-de-jornada` (cada 30 min, **41 corridas**, todas en
  `silent`, con **tres huecos de 38, 46 y 44 min** entre las 02:28 y las 05:40 — la corrida
  anterior se estira más que su intervalo y el tick se saltea), `aviso-telegram-awaiting-jornada`
  (cada 3 min, **308 corridas**, todas en `silent`) y `jornada-arranque 2026-09-29`, que sigue
  pausado: es un one-shot del 29-sep, no estaba agendado para hoy.

**Lo que estaba agendado y no corrió:** nada. Los dos vigilantes corrieron completos y no
tuvieron nada que avisar.

**El trabajo del día lo hicieron sesiones, no jobs, y fue el día más cargado del mes.**

- **Registro del harness** (rama `dev`): **44 commits**, **9 tickets cerrados con QA aprobada**
  —8 `FEATURE`/`IMPROVEMENT` de motor y adaptador, 3 `BUGFIX` de compuerta y servidor—, todos
  de riesgo `normal`. `valmen active` no devuelve tickets y el árbol queda limpio, salvo los
  partes diarios sin versionar. La jornada `JOR-20261023` y su feature de corrida autónoma
  cierran completas (`575e842b`, 20:16); es el **primer día con trabajo sobre el arnés desde el
  14 de octubre**.
- **Registro `SaiOpenCloud`** (rama `dev`): **37 commits**, **7 tickets cerrados con QA
  aprobada** y árbol limpio. Dos son de riesgo **alto**: `FEATURE-LLAVES-MODELO-20261023`
  (migración de dos tablas nuevas en `public`) e `INTEGRATION-LLAVES-DESPLIEGUE-AMBIENTES-20261023`
  (despliegue a los ambientes). La feature de llaves de acceso queda completa.
- **Compuertas: 65 corridas distintas sobre los 16 tickets**, 39 en el harness y 26 en
  SaiOpenCloud, contadas tras colapsar las líneas que el motor repite para la firma:

  | registro | `analysis` | `plan` | `qa-mechanical` | costo |
  |---|---|---|---|---|
  | harness | 9 `approve` | 2 `approve` · 13 `review` · **3 `block`** | 12 `approve` | US$ 0,0149 |
  | SaiOpenCloud | 7 `review` | 3 `approve` · 4 `review` | 11 `approve` · **1 `block`** | US$ 0,0088 |

  Evaluador: `cascade` con `claude-sonnet-5-5` en el harness (27 corridas) y con
  `claude-opus-5-5` en SaiOpenCloud (13); una corrida de `plan` resolvió con
  `typesafe/jev-1.13-20260917`; las 24 `qa-mechanical` corrieron con el evaluador de comando.
- **Firmas del día:** 2 por `humanDecision` y 8 por `reviewerDecision` en el harness; 11 por
  `humanDecision` en SaiOpenCloud (la delegación al orquestador que el PO dio hoy). Ninguna
  compuerta del día quedó esperando decisión sin que alguien la haya tomado.

## ¿Los artefactos eran para pasar?

El juicio se hizo leyendo el artefacto y el campo `verdict` de cada proposición, no el
veredicto de la compuerta. Respuesta corta: **sí, los 16 eran para pasar.** Ninguno de los 24
`REVIEW` y 4 `BLOCK` del día dejó una brecha de fondo: dos salieron de un criterio que el
evaluador puntúa de forma no determinista, uno de un navegador que no arrancó y el resto del
filo del umbral.

**`analysis` — 9 `approve` en el harness y 7 `REVIEW` en SaiOpenCloud, y el fondo estaba bien
en los 16.** En el harness el mínimo del día fue `clasificacion` 0,88, descriptiva. En
SaiOpenCloud los siete análisis quedaron entre 0,815 y 0,893 de promedio, con las proposiciones
que deciden así: `nombra_archivos_reales` **0,825–0,895**, `diagnostico_ubica_el_cambio` u
`diagnostico_explica_el_sintoma` **0,79–0,895**, `causa_especifica` **0,825–0,895**,
`clasificacion` **0,75–0,87** (descriptiva). Contraste contra el artefacto, medido en
`FEATURE-LLAVES-MODELO-20261023` (0,893): el diagnóstico ancla `SHARED_APPS` en
`BackEnd/SaiOpenCloud/settings.py:48-65`, el modelo del cliente en `BackEnd/AdminClient/models.py:6-49`,
el patrón `SuperAdminPasskey` en `BackEnd/SuperAdmin/models.py:273-307`, el consumo del desafío
en `BackEnd/SuperAdmin/auth/webauthn_service.py:45-66` y la migración que deja la `0010`; en el
mismo recibo el check mecánico de archivos salió en `pass`. Un diagnóstico con veinte anclas
`ruta:línea` que existen no está flojo porque el número diga 0,825.

**`plan` — 17 `REVIEW` y 3 `BLOCK`, y los tres `BLOCK` son el hallazgo del día.** Los tres
salieron de criterios puntuados **0,00**, no de un plan irrealizable:

- `BUGFIX-ENGINE-CIERRE-SIN-VERIFIED-NI-DIFERIDOS-20261023`: seis criterios de guarda
  (`tests/delegation.test.ts`, `delegation-mcp.test.ts`, `transitions.test.ts`,
  `qa-commit-referencia.test.ts`, `manuales-pendientes.test.ts`,
  `autonomous-collisions.test.ts`) en 0,00. **Dos minutos después, el mismo criterio con el
  mismo texto —`C10: Las pruebas existentes de valmen delegation close por CLI en
  tests/delegation.test.ts pasan en verde`— salió 0,99.** Los siete archivos existen en el
  árbol; se comprobó uno por uno.
- `BUGFIX-SERVER-VISTA-CORRIDA-JORNADA-VIGENTE-20261023`: un solo criterio en 0,00, el C16, que
  es la verificación en el navegador con el registro real —`verify: manual`—.
- `BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023`: un solo criterio en 0,00, el C20, que
  es compuesto («las pruebas de regresión de la decisión, del evaluador por comando, del
  análisis por tipo, de las citas y del marcado de criterios pasan sin cambios»).

Los 17 `REVIEW` de `plan`, en los dos registros, los decidió un `criterio_NN` entre **0,72 y
0,895** con el resto por encima de 0,91 y el promedio entre 0,927 y 0,971. El valor **0,895**
—exactamente 0,005 debajo del umbral— apareció **119 veces** en proposiciones que deciden, en
los dos registros: es la firma del roce de umbral, no de un plan flojo.

**`qa-mechanical` — 23 `approve` y 1 `BLOCK` de entorno.** El `BLOCK` es
`FEATURE-LLAVES-GESTION-PANTALLA-20261023`, criterio C2: `ChromeHeadless has not captured in
60000 ms`, tres intentos, **584 s sin ejecutar una sola prueba**. El mismo comando, corrido
solo, dio 69 `SUCCESS`; el segundo intento de la compuerta aprobó los 17 criterios. La suite de
karma de ese criterio son 143 pruebas y tarda cerca de diez minutos: vive justo contra el tope.

## Hallazgos del flujo

1. **El evaluador de `plan` puntúa los criterios de guarda de forma no determinista, y eso
   bloquea.** El mismo texto, sobre el mismo archivo que existe, dio **0,00** a las 18:57 y
   **0,99** a las 18:59 (hora local) en el mismo ticket y el mismo gate. Nueve criterios del día
   quedaron en 0,00 —seis de guarda, uno manual de navegador y uno compuesto en `plan`, y el C2
   de karma en `qa-mechanical`—, y tres de los del plan costaron un `BLOCK`, que obliga a
   reescribir el plan. El artefacto no tenía el defecto: el
   motor ya tiene el mecanismo que lo resuelve (`respaldoMecanico`, que saca de la banda una
   proposición respaldada por un check en `pass`) y hoy se usa **sólo** en `analysis`.
2. **La corrección del falso negativo de `nombra_archivos_reales` entró hoy y todavía no se
   ejercitó en SaiOpenCloud.** `BUGFIX-GATE-ANALYSIS-QA-SIN-REVIEW-ESPURIO-20261023` cerró a las
   19:04 con `ANALYSIS_GATE` declarando esa proposición respaldada por `archivos_existen`, y el
   `qa-mechanical` sin proposiciones resolviendo `NO APLICA` en vez de `REVIEW`. Los siete
   análisis de SaiOpenCloud corrieron entre las 12:08 y las 13:40, cuatro horas antes, con el
   evaluador anterior: siguen en `REVIEW` con la proposición en 0,825–0,895 y el check mecánico
   en `pass`. Es la recomendación 2 de ayer, ya atendida en código, **sin una sola corrida que
   la verifique sobre un artefacto real**.
3. **Las cinco compuertas nuevas sin `humanDecision` son del camino del revisor.** El harness
   pasó de 10 a 15 y SaiOpenCloud sigue en 68: las cinco nuevas están firmadas con
   `reviewerDecision` (`valmen review-agent --record`) y el campo `humanDecision` queda en
   `null`. La decisión existe —`next-step` y `transition` la leen y por eso el ticket avanzó—,
   pero el recibo sigue contando como «esperando decisión» para cualquier auditoría que mire el
   campo que la skill nombra.
4. **Un `qa-mechanical` puede morir por el tope de tiempo sin que el ticket tenga nada roto.**
   584 s, tres intentos de `ChromeHeadless` y cero pruebas ejecutadas: el `BLOCK` se lee como
   criterio falso (`criterio_02=0.00`) y no lo es. El ticket lo dejó escrito y el reintento
   aprobó, pero el costo fue de 43 minutos.
5. **La entrega de este parte sigue rota: tercer día.** El job entrega a `origin` (el DM de
   Slack) y Slack está apagado en los dos perfiles desde el 30-sep por la decisión de pasar a
   Telegram; `last_status` del job es `delivery_failed`. Ayer quedó como recomendación 1 y no se
   tocó.
- **El vigilante de jornada se saltea ticks de madrugada.** 41 corridas donde caben 43, con
   tres huecos de 38, 46 y 44 minutos entre las 02:28 y las 05:40.
   ninguno de esos huecos, así que hoy no costó; pero un aviso que llega 16 minutos tarde es un
   aviso que no existe.
7. **La serie de partes sigue sin versionar:** los del 14, 15, 19, 20, 21, 22 y éste viven sólo
   en este árbol. Es la recomendación 3 de ayer, tampoco tocada.

## Lo que se hizo con eso

- **Nada automático.** No se aprobó ni se rechazó ninguna compuerta —las 21 decisiones del día
  las tomaron el PO y su revisor, antes de esta corrida—, no se movió ningún ticket, no se
  escribió código y no se commiteó nada.
- Este archivo queda **escrito y sin commitear**, junto con los del 14, 15, 19, 20, 21 y 22.
- Las mejoras de abajo quedan **propuestas**, no aplicadas: tocar un umbral, una proposición, un
  respaldo mecánico o la entrega del job es una orden de la persona.

## Pendientes con recomendación

1. **Pasar la entrega del parte al bot de Telegram del perfil.** Tercer día con
   `delivery_failed` y es una línea de configuración del job. Recomiendo hacerlo antes que nada
   de esta lista: mientras siga así, este informe se escribe y no llega.
2. **Extender `respaldoMecanico` a los criterios de guarda de `plan`.** Un criterio del tipo «las
   pruebas existentes de X en `tests/y.test.ts` pasan en verde» ya declara el comando que lo
   verifica, así que el resultado de ese comando puede respaldarlo igual que `archivos_existen`
   respalda hoy a `nombra_archivos_reales`. Hoy costó 3 `BLOCK` y 8 criterios en 0,00, con la
   prueba de que el mismo texto puntúa 0,00 y 0,99 en dos minutos. Es el arreglo más barato con
   el número más grande del día.
3. **Verificar la corrección de `nombra_archivos_reales` en el primer `analysis` de SaiOpenCloud
   posterior a las 19:04 de hoy**, y si vuelve a dar `REVIEW` con `archivos_existen` en `pass`,
   no reescribir el artefacto: el problema es el evaluador. Mientras no haya esa corrida, la
   mejora está sin verificar sobre trabajo real.
4. **Subir el tope del comando de karma de SaiOpenCloud o enfocar esa suite.** 143 pruebas,
   cerca de diez minutos, contra un tope que ya produjo un `BLOCK` de entorno hoy. Recomiendo
   declarar en el criterio los archivos enfocados —como pide la skill— y dejar la suite completa
   como `verify: manual` con la corrida en `## Pruebas`.
5. **Decidir si `review-agent --record` debe escribir también `humanDecision`.** Es la
   diferencia entre 15 y 10 compuertas sin firma en el harness, y la razón por la que el
   acumulado sube aunque cada ticket se haya decidido. Si la respuesta es que el revisor es una
   firma válida, el campo lo tiene que decir; si no, el camino del revisor es una aprobación sin
   registrar.
6. **Firmar por lote las 83 compuertas escaladas** (15 del harness, 68 de SaiOpenCloud), cada una
   citando la autorización escrita en su propio ticket y declarando en el `reason` las que no
   dejaron veredicto que aprobar. Requiere la orden del PO; la lista no cambió en SaiOpenCloud y
   creció en 5 en el harness por el hallazgo 3.
7. **Versionar la serie de partes** en un commit propio, o dejar asentado que viven fuera del
   registro. Recomiendo versionarlos: son la materia prima de las mejoras del arnés y hoy
   existen sólo en este árbol.

## Cómo se arma este parte

1. La fecha sale de `date`, no de la conversación.
2. Se leen los `cron/jobs.json` de los dos perfiles y las entregas de `cron/output/<job_id>/` del
   día, para separar lo que corrió de lo que estaba agendado y no corrió. El conteo de corridas
   y el estado de cada una salen de `cron/executions.db`, no del mensaje del job ni de los
   archivos de salida: el directorio `output/` conserva menos corridas que las que hubo, y hoy
   ahí figuran 50 avisos donde la base cuenta 308.
3. Sin jobs que toquen tickets, la lista sale del registro: los `.valmen/receipts/*.jsonl` con
   `decidedAt` dentro del día **en hora local (UTC−5)** —no en UTC, que corre el corte cinco
   horas y manda al día siguiente las corridas de la tarde— y el `git log --since` de cada
   repositorio.
4. Antes de contar se colapsa cada corrida por `(id, decidedAt)` quedándose con la línea que trae
   `humanDecision` o `reviewerDecision`: la firma es una línea nueva con el mismo `id`, no un
   campo editado. Hoy son 65 corridas sobre 86 líneas.
5. Cada proposición trae `verdict`: `true` emite veredicto, `false` es descriptiva
   —`cubre_todos_los_criterios`, `corresponde_a_la_investigacion`, `compatibilidad_hacia_atras`,
   `clasificacion`— y su valor es contexto, no banda pendiente.
6. Se lee el `ticket.md` de cada ticket tocado —diagnóstico, criterios, plan— y se contrastan a
   mano los anclas `ruta:línea` y la existencia de los archivos que un criterio en 0,00 nombra:
   eso es lo que separa «el número está bajo» de «el artefacto está flojo». Los checks mecánicos
   del mismo recibo son la otra mitad del contraste, y comparar dos corridas del mismo ticket
   (`stateHash` distinto, texto de criterio idéntico) es lo que convierte «parece ruido» en una
   medición.
7. El chequeo que no se saltea: la **última** línea por `(ticket, compuerta)` con
   `escalatedTo: human` y `humanDecision: null`, en los dos registros. Los recibos son
   append-only y la firma llega como línea nueva con el mismo `id`: al desempatar hay que
   preferir la línea con `humanDecision` o `reviewerDecision`, o el chequeo informa como sin
   firma todo lo que sí se firmó.
8. El archivo queda escrito y **sin commitear**; el commit de un parte es una orden de la
   persona, como cualquier otro.
