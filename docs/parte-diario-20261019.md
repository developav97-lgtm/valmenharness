# Parte diario del harness — 2026-10-19 (lunes)

Fecha real: `2026-10-19` (America/Bogota, tomada con `date` a las 21:30). Registros leídos:
ValmenHarness (`/Users/juanandrade/Desktop/ValmenHarness`) y SaiOpenCloud
(`/Users/juanandrade/Desktop/ValmenTech/10-Proyectos/SaiOpenCloud`).

## Qué corrió

**Jobs agendados.** En `valmen-harness`: `parte-diario-del-harness` (cron 21:30, **este parte**,
corrida de las 21:30:17) y `aviso-telegram-awaiting-jornada` (cada 3 min, ok, **50 entregas del
día, las 50 `silent`**). En `saiopencloud`: `vigilante-de-jornada` (cada 30 min, ok, **37
entregas, todas `silent`**), `aviso-telegram-awaiting-jornada` (cada 3 min, ok, **50 entregas,
todas `silent`**) y `jornada-arranque 2026-09-29` (one-shot vencido, deshabilitado desde el
09-29). Ningún job de trabajo estaba agendado para hoy y **nada agendado quedó sin correr**: los
137 avisos de los dos vigilantes salieron vacíos, así que no había compuerta esperando disparo.

**El trabajo lo movió una sesión, no los jobs.** En SaiOpenCloud, de 12:33 a 17:08 local, con 41
commits en `dev` y la evidencia de Windows anotada después, a las 20:32, sin commitear:

- **Cierre de la prueba del PO en dev: 6 tickets de `sync-saiopen-v2` cerrados** —
  `SYNC-AGENTE-CONFIG-LECTURA-20261015`, `SYNC-AGENTE-INSTALACION-DUENA-20261015`,
  `SYNC-FIREBIRD-TRIGGERS-ACTIVACION-20261015`, `SYNC-AGENTE-INSTALACION-GESTION-PANTALLA-20261016`,
  `SYNC-AGENTE-TOKEN-ENVIO-20261016` y `SYNC-AGENTE-ESQUEMA-INFORME-AGENTE-20261016`— (commit
  `1e9bdd6e`, 12:41).
- **Sprint S6 materializado** (`c0881cdb`, 13:30) y **corrida integrada nº 2** de sus tres cortes
  (A nube, B agente, C panel), que dejó **4 tickets cerrados** —`SC-AUTO-NUBE`, `TOKEN-NO-BLOQUEANTE`,
  `TOKEN-NO-FRENA-CICLOS`, `RENOMBRAR-PRINCIPAL`— y **3 entregados** en `awaiting_user_tests`
  (`SC-INSTALACION-AUTOMATICA`, `SC-AUTO-PANEL`, `BUGFIX-AGENTE-SC-AUTO-GBAK-VALIDACION`); el cuarto
  de la cola, `SYNC-AGENTE-ESQUEMA-INFORME-PANEL-20261016`, se integró y entregó en la misma jornada.
  Cierre de los cuatro en `cb12cb79`.
- **Verificación en Windows por delegación** (el PO no tiene equipo Windows): una EC2 temporal
  Windows Server 2022 con Firebird 2.5.9.27139, ya borrada, verificó C13/C14 del BUGFIX de `gbak`
  y C17/C20 del corte B (agente). Los dos `ticket.md` llevan la evidencia `EVIDENCE-004` y
  `EVIDENCE-005`, con fecha 2026-10-20 en el campo `date` porque el evento se registró a las
  01:32Z (20:32 local) y **quedaron sin commitear** (ver pendiente 4).
- **Aprendizajes guardados:** AP-047 (`ng build superadmin` compila `production`, que apunta a la
  nube real de dev), AP-048 (renombrar la etiqueta de una acción de auditoría exige migración de
  solo estado) y AP-049 (un doble de `gbak` que sale con 0 y una ubicación inyectada escondieron
  que el `gbak` real de Firebird 2.5 sale con 1).
- **El harness no tuvo trabajo:** 0 commits, 0 líneas de recibo, 0 tickets tocados.

**Compuertas corridas hoy (37 corridas distintas, todas en SaiOpenCloud; 0 en el harness):**
13 de `analysis` (3 `approve`, 10 `review`), 14 de `plan` (5 `approve`, 8 `review`, **1 `block`**)
y 10 de `qa-mechanical` (las 10 `approve`). Evaluador: **`typesafe/jev-1.13` en las 27 corridas de
modelo** y el de comando en las 10 mecánicas. Costo del día: **US$0,0221** (525.500 tokens de
entrada y 9.167 de salida). Latencia: `analysis` 0,6–0,9 s, `plan` 0,8–1,4 s, `qa-mechanical`
7,1–329,5 s (el tope por comando del proyecto es 900 s, así que la corrida más larga no lo roza).

## ¿Los artefactos eran para pasar?

Juicio leído del artefacto y del campo `verdict` de cada proposición, no del veredicto de la
compuerta. En `analysis` deciden `diagnostico_ubica_el_cambio`, `causa_especifica`,
`nombra_archivos_reales` y `clasificacion` (`diagnostico_explica_el_sintoma` no aplica a `SYNC` ni
a `IMPROVEMENT`: el recibo lo marca `no_aplica`); en `plan` deciden las `criterio_NN`, los
`sync_impact_*`, `pasos_ejecutables`, `criterios_verificables` y `rollback_suficiente`;
`cubre_todos_los_criterios` (peso 3), `corresponde_a_la_investigacion` (peso 2) y
`compatibilidad_hacia_atras` vienen con `verdict=false` y son contexto.

- **`analysis`: los ocho artefactos eran para pasar.** Diez de las trece corridas quedaron en
  `REVIEW` **por una sola proposición de peso 1**, `nombra_archivos_reales`, entre **0,45 y 0,88**,
  mientras `diagnostico_ubica_el_cambio` dio 0,91–0,95, `causa_especifica` 0,89–0,96, `clasificacion`
  0,99–1,00 en las corridas que traen la elección y la comprobación mecánica `archivos_existen`
  salió **`pass` en las 13** (entre 19 y 60 rutas citadas verificadas en disco en cada una). El
  caso más visible es `SYNC-AGENTE-SC-AUTO-PANEL-20261019`: `nombra_archivos_reales` **0,45** con
  `clasificacion=completa` en **0,99** y 19 rutas que la comprobación de código encontró en disco.
- **Dos `analysis` traían una banda de fondo, y se corrigieron antes de aprobar.**
  `IMPROVEMENT-AGENTE-DUENA-RENOMBRAR-PRINCIPAL-20261019` dio `diagnostico_ubica_el_cambio=0,64`
  (peso 3) y `causa_especifica=0,83` en la primera corrida —el diagnóstico no decía dónde está lo
  que hay que cambiar— y la segunda, ya reescrito, dio 0,93 y 0,90 con `approve`.
  `SYNC-AGENTE-TOKEN-NO-FRENA-CICLOS-20261019` dio lo mismo al revés: `diagnostico=0,46` en la
  primera y 0,95 en la segunda. Las otras seis bandas eran de forma.
- **`plan`: cinco aprobados y ocho `REVIEW` que también eran artefactos para pasar.** Las ocho
  `REVIEW` se deciden por **una o tres `criterio_NN` entre 0,82 y 0,89** —o por
  `sync_impact_clientes_desactualizados` en 0,66, 0,83 y 0,89— con el resto de las proposiciones
  decisorias en 0,90–0,99: `SC-AUTO-PANEL` (0,66 con el resto ≥0,94), `TOKEN-NO-BLOQUEANTE` plan-2
  (un criterio en 0,89 sobre un plan que en la corrida anterior había dado `approve`),
  `TOKEN-NO-FRENA-CICLOS` (0,82–0,89), `SC-AUTO-NUBE` (0,89 y 0,83), `SC-INSTALACION-AUTOMATICA`
  (cuatro criterios entre 0,83 y 0,89) y los tres de `GBAK` (0,87, 0,88 y 0,89).
- **El único `BLOCK` del día era de fondo, y se arregló.** `GBAK` plan-1 falló con
  `criterio_17=0,00` y `criterio_18=0,00`: dos criterios que no se podían verificar, no un problema
  del plan entero. Después de corregirlos, el plan necesitó **tres corridas más** —0,87, 0,88 y
  0,89 en el mismo criterio— antes del `approve` en la quinta, con las 20 proposiciones decisorias
  en 0,92 o más.
- **`qa-mechanical`: las diez corridas `approve`, con el evaluador de comando y costo 0.** Dos
  tickets corrieron la compuerta dos veces (`SC-AUTO-NUBE`, `SC-INSTALACION-AUTOMATICA`) porque el
  ticket cambió entre una y otra; el segundo recibo es el que vale.

Las diez `REVIEW` y el `BLOCK` terminaron aprobados por el PO en dos respuestas de
`AskUserQuestion`: «Aprobar análisis y plan» por ticket durante la corrida, y al final «Ratificar
las 14 y cerrar los 4».

## Hallazgos del flujo

1. **`nombra_archivos_reales` decidió la compuerta de `analysis` sola, 10 de 13 corridas, y la
   comprobación mecánica de código dice lo contrario.** `archivos_existen` salió `pass` en las 13
   corridas, con 19 a 60 rutas verificadas en disco, mientras la proposición semántica puso 0,45 en el
   caso extremo. Es la contradicción interna del estándar (AP-004) pero sobre la proposición de
   rutas: el código ya contestó esa pregunta y el modelo la contradice. Dos caminos: alimentar la
   proposición con el resultado mecánico, o bajarla a `verdict=false` y dejar el chequeo de rutas
   donde ya vive.
2. **La banda de criterios del plan vuelve a decidir la compuerta: 8 de 14 `plan` en `REVIEW`, con
   una `criterio_NN` entre 0,82 y 0,89 y todo lo estructural arriba de 0,90.** Es el patrón que ya
   se midió el 10-12, 10-13, 10-14 y 10-15; hoy además aparece con el mismo plan dando `approve`
   (0,91) y `review` (0,89) en corridas consecutivas del mismo ticket. Separar el umbral de los
   criterios del resto del plan sigue sin aplicarse.
3. **Cuatro reescrituras del mismo plan para cruzar 0,90.** `GBAK` plan-1 `BLOCK`, y después
   `REVIEW` en 0,87, 0,88 y 0,89 hasta el `approve` de la quinta corrida: cuatro versiones del plan
   con `stateHash` distinto y el mismo criterio moviéndose una centésima por vuelta. Lo que había
   que arreglar era el 0,00 de las dos primeras; lo demás fue perseguir el número, que es lo que el
   estándar dice que no se haga.
4. **El mismo evaluador para las 27 corridas de modelo, y el más barato.** Todas con
   `typesafe/jev-1.13` (0,6–1,4 s por corrida, US$0,0004–0,0014 cada una). Los valores en banda de
   los puntos 1 y 2 son de ese evaluador: antes de tratarlos como defecto del artefacto hay que
   contrastarlos con otro, como ya se hizo el 10-15 con `cascade` (0,825 y 0,895 en la misma
   proposición que acá dio 0,45 y 0,61).
5. **El conteo de compuertas sin firma depende de cómo se colapse, y el número grande miente.** Por
   id de recibo salen **169** hoy (4 más que ayer, de las corridas de `GBAK` que una corrida
   posterior resolvió); por `(ticket, gate)`, tomando la última corrida, salen **76** —66 en
   SaiOpenCloud sobre 53 tickets y 10 en el harness sobre 10 tickets—, **todas sobre tickets ya
   `closed`, ninguna de hoy, y el mismo número que ayer**. El primer número haría firmar 93 recibos
   que una corrida posterior ya resolvió.
6. **Evidencia agregada después de la compuerta mecánica.** Los dos tickets que recibieron la
   verificación de Windows tienen su `qa-mechanical` de las 17:07 y las 14:05, y la evidencia se
   anotó a las 20:32: el recibo mecánico quedó atado a un `stateHash` anterior y los dos `ticket.md`
   están modificados y sin commitear. La evidencia es legítima y los criterios son `verify: manual`,
   pero el registro ya no describe el artefacto que evaluó la compuerta.
7. **El parte diario sigue sin llegar al PO.** El job tiene `last_delivery_error: platform 'slack'
   not configured/enabled` y `deliver: origin` apuntando al DM de Slack `D0C4XEELSRJ`, con Slack
   apagado en los dos perfiles desde el 09-30. Ayer se recomendó pasarlo al bot de Telegram y no se
   hizo; el resumen de hoy viaja por el mismo camino. Además la corrida del 16 murió a los 1.106 s
   esperando al modelo (`last_failure`), y la serie tiene hueco en 16, 17 y 18 (17 y 18 sin trabajo,
   como manda la regla).

## Lo que se hizo con eso

- **El `BLOCK` de `GBAK` se corrigió en el plan** (los dos criterios que daban 0,00 pasaron a
  verificables), y el ticket se implementó, corrió su compuerta mecánica con las 10 proposiciones en
  1,00 y quedó entregado.
- **Las dos bandas de fondo de `analysis` se reescribieron antes de aprobar**: `RENOMBRAR`
  (0,64→0,93) y `FRENA-CICLOS` (0,46→0,95). Las otras bandas se llevaron al PO con sus valores y su
  peso, y se aprobaron con la frase registrada por `gate-decide` / `AskUserQuestion`.
- **El hallazgo de la corrida integrada se registró como ticket propio** en vez de arreglarse
  dentro del corte B: el `gbak` real sale con 1 al validarlo y el agente se quedaba siempre sin
  respaldo (`BUGFIX-AGENTE-SC-AUTO-GBAK-VALIDACION-20261019`), con AP-049.
- **El renombrado de «dueña» a «Principal» se hizo como `IMPROVEMENT` con su migración de solo
  estado y su ADR**, no como un barrido de textos suelto.
- **La verificación que el PO no podía hacer la hizo un equipo prestado y quedó en la evidencia con
  su alcance:** EC2 temporal con Windows y Firebird 2.5.9, instancia y bucket borrados, y el
  defecto de la instrucción (`dir` con comodín en `cmd.exe`) anotado como defecto de la guía, no del
  código.
- **Con el backlog de compuertas sin firma no se hizo nada:** sigue en 76 y espera la orden del PO,
  porque registrar una decisión es de una persona.

## Pendientes con recomendación

1. **Pasar la entrega de este parte al bot de Telegram.** Hoy el job entrega a un Slack apagado y
   el resumen no llega; el tercer día seguido. Recomiendo cambiar el `deliver` del job al bot del
   perfil, que ya funciona en los dos. Necesita orden del PO (es una autorización de entrega).
2. **Probar los cuatro tickets que esperan al PO, como un solo recorrido.** `SC-INSTALACION-AUTOMATICA`,
   `SC-AUTO-PANEL` y `BUGFIX-GBAK` son el mismo camino de instalación automática de SC_, y
   `ESQUEMA-INFORME-PANEL-20261016` cae en el mismo bloque de instalaciones del detalle del cliente.
   Los cuatro tienen el contrato de pruebas escrito y la verificación de Windows ya hecha por
   delegación, así que una sola pasada los cubre.
3. **Registrar en lote las 76 compuertas sin firma**, cada una citando la frase de autorización de
   su ticket, como pide el estándar. Es trabajo de una sesión y necesita la orden del PO; mientras
   tanto el registro sigue mostrando como «esperando decisión» compuertas de tickets cerrados hace
   semanas.
4. **Commitear los dos `ticket.md`** que llevan la evidencia de Windows (`GBAK` y
   `SC-INSTALACION-AUTOMATICA`), en un commit de registro propio. No lo hice: el parte no commitea
   y el commit es una orden de la persona.
5. **Decidir qué hacer con el hueco de la serie (16, 17 y 18).** El 17 y el 18 no tuvieron trabajo y
   la regla no pide archivo; el 16 existió (hay transcripción en `cron/output`) y su job murió por
   tiempo. Recomiendo escribirlo a mano desde esa transcripción antes de que se enfríe, o aceptar el
   hueco por escrito.

## Cómo se arma este parte

1. `date` para la fecha real (no la del contexto) y `jobs.json` de los dos perfiles para lo agendado,
   con `cron/output/<job_id>/<fecha>.md` para las entregas y su estado (`silent`, `ok`,
   `delivery_failed`).
2. `.valmen/receipts/<ID>.jsonl` de los dos registros: las líneas con `decidedAt` del día, agrupadas
   por id de recibo, con `outcome`, `reason`, `evaluator`, `usage` y las proposiciones con su
   `value`, su `weight` y su `verdict`.
3. El juicio sobre la sustancia se hace sobre el artefacto y el `verdict`, no sobre el resultado: un
   `REVIEW` con las proposiciones decisorias en 0,90 y una descriptiva baja es un artefacto que
   debía pasar, y se escribe con sus valores.
4. **El chequeo que no se saltea, sobre los dos registros:** la última corrida de cada compuerta por
   `(ticket, gate)` con `escalatedTo: "human"` y `humanDecision: null`, cruzada contra el estado del
   ticket en `index.md`. Los recibos son append-only: contar todas las líneas con `escalatedTo`
   infla el número (hoy 169 contra 76 reales).
5. Estado del árbol en los dos repos (`git status --short`, `git log --since`) para separar lo
   commiteado de lo que quedó en el árbol y para no atribuirle a un ticket lo de otro.
6. El archivo se escribe en `docs/parte-diario-<YYYYMMDD>.md` y **se deja sin commitear**: el commit
   del parte es una orden de la persona, como cualquier otro.
