# Parte diario del harness — 2026-10-14 (miércoles)

Fecha real: `2026-10-14` (America/Bogota). Registros leídos: ValmenHarness
(`/Users/juanandrade/Desktop/ValmenHarness`) y SaiOpenCloud
(`/Users/juanandrade/Desktop/ValmenTech/10-Proyectos/SaiOpenCloud`).

## Qué corrió

**Jobs agendados.** En `valmen-harness`: `parte-diario-del-harness` (cron 21:30, este parte) y
`aviso-telegram-awaiting-jornada` (cada 3 min, ok). En `saiopencloud`:
`vigilante-de-jornada` (cada 30 min, ok), `aviso-telegram-awaiting-jornada` (cada 3 min, ok) y
`jornada-arranque 2026-09-29` (one-shot vencido, deshabilitado). **Ningún job de trabajo estaba
agendado para hoy, y nada agendado quedó sin correr**; los dos vigilantes corrieron en silencio
toda la jornada (todas sus entregas del día son `silent`), así que tampoco dispararon avisos de
compuertas en REVIEW.

**El trabajo lo movieron sesiones directas, no los jobs.** Dos frentes:

- **ValmenHarness — el rediseño de la web, 16 tickets, todos `closed` con QA aprobada y el árbol
  limpio (59 commits del día, rama `main`/worktrees ya integrados).** Trece `FEATURE-WEB-*` del
  rediseño (`AJUSTES-CAMBIAR-PERFIL`, `AJUSTES-MODELOS`, `AJUSTES-PROVEEDORES`, `AJUSTES-PROYECTO`,
  `INICIO-DECISIONES`, `MENU-GRUPOS`, `REGLAS-ESTANDARES`, `TEMA-TOKENS`, `TRABAJO-FEATURES`,
  `TRABAJO-PORTAFOLIO`, `TRABAJO-TICKETS`, `VIVO-AGENTES`, `VIVO-PROCESOS`) y tres bugfixes del motor
  (`BUGFIX-ENGINE-WORKTREE-RAMA-BASE`, `BUGFIX-ENGINE-RAMA-BASE-RESTOS`,
  `BUGFIX-ENGINE-AVISOS-WORKTREE-ENGANOSOS`). El PO ratificó y cerró en lote con su frase
  («ya he estado verificando y yo veo casi todo bien; podrias correr las ratificaciones y cerrar»).
- **SaiOpenCloud — 12 tickets, todos `closed`** (43 commits del día): ocho de sincronización y POS
  (`SYNC-CAJAS-SUCURSALES-INSTALACION`, `SYNC-CERTIFICADO-LOCAL`, `SYNC-AUDITORIA-DOCUMENTO-ID`,
  `SYNC-AUDITORIA-SIN-LLEGAR` —del 07, retomado—, `SINCRONIZADOR-FEV-CARTERA`,
  `PRODUCTOS-REFRESCAR-VALORES`, `POS-EDICION-PROPINA-TOTAL`, `POS-DEVOLUCION-SUCURSAL-ARQUEO` —del
  09, retomado—), dos SECURITY (`FACTURACION-ENVIO-ELECTRONICO-PERMISOS` y el retiro de la llave DIAN
  del código) y `FEATURE-SUPERADMIN-MANUAL-INTEGRADO`.

**Compuertas corridas hoy (125 líneas de recibo; 55 corridas distintas en el harness y 42 en
SaiOpenCloud):** 31 `analysis`, 36 `plan` y 30 `qa-mechanical`, con **60 `approve`, 60 `review` y 5
`block`**. Evaluadores: 78 `cascade`, 30 `command` y 17 `jev`. En el harness todas las semánticas
las resolvió `cascade` con `claude-sonnet-5-5`; en SaiOpenCloud el `analysis` fue `cascade` con
`claude-opus-5-5` y **los 16 `plan` los resolvió `jev` (`TypeSafe/typesafe/jev-1.13`)**. Costo de las
corridas del día: US$0,0437 (95 corridas con costo; 3,66 M tokens de entrada y 0,66 M de salida).

## ¿Los artefactos eran para pasar?

Juicio leído del artefacto, con los valores del recibo y el campo `verdict` de cada proposición (las
que emiten veredicto en `analysis` son `diagnostico_explica_el_sintoma` —peso 3—, `causa_especifica`,
`nombra_archivos_reales` y `clasificacion`; en `plan`, las `criterio_NN`, `pasos_ejecutables`,
`criterios_verificables`, `rollback_suficiente` y `hay_archivos_afectados`, más las
`sync_impact_*`/`docker_impact_*`/`migration_impact_*` cuando el ticket declara ese impacto.
`riesgos_cubren_impactos`, `cubre_todos_los_criterios` y `corresponde_a_la_investigacion` vienen con
`verdict=false`: son contexto, no banda).

- **Harness, `analysis` (17 corridas): 16 `approve`, uno `review`.** El `review`
  (`FEATURE-WEB-TRABAJO-FEATURES`, dos corridas) tiene `causa_especifica=0,90` en el borde y
  `clasificacion` en 0,85–0,88 (descriptiva), con `diagnostico_explica_el_sintoma` y
  `nombra_archivos_reales` en 0,95–0,98 y las comprobaciones mecánicas en verde. **Era artefacto
  para pasar**: el revisor lo aprobó leyéndolo, con el motivo escrito en su evento.
- **Harness, `plan`: 8 `approve`, 8 `review`, un `block` seguido de `review`.** En los ocho `REVIEW`
  la banda son **criterios** (`criterio_NN`, peso 1) entre **0,82 y 0,90** —el peor,
  `criterio_14=0,86` de `BUGFIX-ENGINE-AVISOS-WORKTREE-ENGANOSOS`—, con `pasos_ejecutables`,
  `criterios_verificables`, `rollback_suficiente` y `hay_archivos_afectados` en **0,99**. **Los ocho
  eran artefactos para pasar**: son los criterios de pantalla y compuestos que la compuerta puntúa
  por redacción (es el patrón del 10-12 y del 10-13, trece y nueve `REVIEW`), y el revisor aprobó los
  planes citando contenido real de cada uno. El único `block` es `criterio_16=0,00` de
  `BUGFIX-ENGINE-RAMA-BASE-RESTOS`, una regresión que declara **doce archivos de prueba en un solo
  comando** (`npx vitest run tests/worktree-*.test.ts …`, la compuerta tardó 240 s): en la corrida
  siguiente el mismo criterio dio 0,99.
- **Harness, `qa-mechanical` (18 corridas): todas `approve`**, sin una iteración fallida.
- **SaiOpenCloud, `analysis` (14 corridas): 5 `approve`, 9 `review`.** Las bandas son
  `diagnostico_explica_el_sintoma` entre **0,13 y 0,90** —el 0,13 es la primera corrida de
  `PRODUCTOS-REFRESCAR-VALORES`, que se rehízo a 0,82— con `nombra_archivos_reales` en 0,72–0,90 y las
  mecánicas en verde. Salvo esa primera corrida, **los artefactos estaban para pasar** y el revisor los
  aprobó.
- **SaiOpenCloud, `plan`: 4 `block` (uno por ticket), 9 `review`, el resto `approve`.** Los cuatro
  `block` son **un solo criterio en 0,00**: `criterio_06` de `PRODUCTOS-REFRESCAR-VALORES` (0,5 s),
  `criterio_07` de `SUPERADMIN-MANUAL-INTEGRADO` (1,0 s) y `criterio_07` de `SYNC-CERTIFICADO-LOCAL`
  (0,6 s) —los tres con `jev`, y los tres sobre criterios que el ticket declara
  `<!-- verify: manual -->`, así que el 0,00 **no pudo salir de un comando**— y `criterio_11` de
  `SECURITY-SEGURIDAD-CLAVE-DIAN-DEV` (95 s, `cascade`, también manual). En las cuatro, la corrida
  siguiente del mismo plan aprobó o quedó en banda de criterios. **Los cuatro bloqueos fueron del
  evaluador sobre un criterio manual, no un defecto del plan.**
- **La banda de fondo de SaiOpenCloud son las proposiciones de impacto.** Cinco planes quedaron en
  `REVIEW` con `sync_impact_datos_sincronizados` entre **0,22 y 0,89** y
  `sync_impact_clientes_desactualizados` entre 0,47 y 0,88, más `docker_impact_publicacion` entre 0,31
  y 0,56. Ahí el fondo **sí** es flojo en los casos bajos: los planes no dicen qué pasa con los datos
  ya sincronizados ni con los clientes que no se actualizaron. Los cinco fueron aprobados por el
  revisor bajo la autorización.

## Hallazgos del flujo

1. **La banda de criterios del plan volvió a decidir la compuerta.** Ocho de los veinte `plan` del
   harness quedaron en `REVIEW` con un `criterio_NN` entre 0,82 y 0,90 y todo lo demás en 0,99. Es el
   mismo patrón del 10-12 (trece) y del 10-13 (nueve), y hoy los ocho se aprobaron sin tocar el
   alcance. Ninguna de esas ocho corridas trajo un punto de sustancia.
2. **Cuatro `plan` bloqueados por un `criterio_NN=0,00` sobre un criterio manual.** En los tres de
   SaiOpenCloud el 0,00 llegó en medio segundo con `jev`: no hubo comando que correr (el criterio es
   `verify: manual`), así que el valor lo emitió el evaluador. El cuarto (harness, `cascade`, 240 s) sí
   tenía comando y declara doce archivos de prueba a la vez. En los cuatro casos la corrida siguiente
   del mismo plan pasó: el bloqueo costó una vuelta de reloj, no un cambio de contenido.
3. **El frontmatter de un ticket declara un impacto que su propio diagnóstico niega.**
   `BUGFIX-PRODUCTOS-REFRESCAR-VALORES` trae `sync_impact: true` y su diagnóstico dice «sin
   sincronización, migración ni contenedores». La compuerta genera las
   `sync_impact_*`/`docker_impact_*` desde la bandera —no desde el diagnóstico—, le pregunta al plan
   por un impacto que no existe y obtiene **0,23 y 0,47**: banda sin nada que responder. Las banderas
   del mismo archivo y la línea de impactos del contrato salen de fuentes distintas y hoy no coinciden
   en un ticket de cada tanda.
4. **Los ocho `REVIEW` de plan del harness están aprobados, pero su recibo sigue sin firma.** En los
   ocho hay evento `plan-approved`/`analysis-approved` del ticket con `source: revisor` y
   `authorizationId: POLITICA-POR-DEFECTO` (la aprobación es de la autorización del PO y el motivo
   está escrito en el evento), y a la vez el recibo quedó con `escalatedTo: human` y
   `humanDecision: null`. **No son compuertas esperando a una persona**: son el camino del revisor bajo
   autorización, que registra la decisión en el evento del ticket y no en el recibo. El registro las
   sigue contando como «esperando decisión» y el relé de avisos también —hoy el vigilante no avisó
   nada, así que el conteo no se ve hasta que alguien audita—.
5. **El backlog de recibos escalados sin decisión ni aprobación registrada sigue igual: 60 recibos**
   (58 en SaiOpenCloud y 2 en el harness), todos sobre tickets ya `closed`, sin evento de aprobación
   que los cubra. Es la cifra del 10-13, sin movimiento: la recomendación de ayer no se aplicó.
6. **El parte de ayer no se entregó y este tampoco va a entregarse.** El perfil tiene
   `platforms.slack.enabled: false` y `telegram.enabled: true`, pero el job
   `parte-diario-del-harness` sigue con `deliver: origin` (el DM de Slack): su última corrida terminó
   `delivery_failed` con «platform 'slack' not configured/enabled», y hoy la entrega vuelve a apuntar
   al mismo canal.
7. **Los árboles de los dos repositorios quedaron limpios.** `git status --short` vacío en
   ValmenHarness y en SaiOpenCloud: los 16 y 12 tickets del día están commiteados con su registro, y
   no hay artefactos sueltos fuera de su ticket (el parte de ayer y de hoy quedan sin commitear por
   diseño).

## Lo que se hizo con eso

Nada automático: este parte es de lectura, no aprueba ni rechaza compuertas y no commitea. La jornada
corrió por sesiones directas —por fuera del dispatcher—, así que el tablero kanban no refleja nada de
hoy y no hay movimiento de columna que reportar. Las decisiones del día están registradas en los
eventos de los tickets y en las ratificaciones del PO; lo que falta es el registro de la decisión en
los recibos de compuerta (hallazgos 4 y 5).

## Pendientes con recomendación

1. **Que el camino del revisor cierre el recibo.** Recomiendo que la aprobación por autorización
   (`review-agent --record` / `approve-by-authorization`) deje su decisión en el recibo de la
   compuerta y no solo en el evento del ticket: hoy ocho corridas de hoy y ocho previas quedan
   contadas como «esperando decisión» sin que nadie espere nada, y cualquier auditoría del registro
   —o el relé de avisos— las lee mal. Es un cambio de código en el motor, pide ticket y tu orden.
2. **Registrar el backlog de 60 recibos escalados sin firma**, con `gate-decide` y cada `reason`
   citando la frase o la autorización de **ese** ticket, no una genérica del día; donde no haya frase,
   pedírtela. Requiere tu orden explícita y no se hace por iniciativa propia. Sin cambio respecto de
   ayer.
3. **Separar el umbral de los criterios del plan.** Recomiendo subir el umbral de los `criterio_NN`
   —o sacarlos del veredicto cuando caen ≥0,85—: hoy ocho `REVIEW`, ayer nueve, anteayer trece, y en
   ninguno hubo un punto de fondo. Es la mejora con más rinde de los cuatro días.
4. **Revisar el evaluador de `plan` del routing de SaiOpenCloud antes de tratar un `block` como
   defecto.** Hoy los 16 `plan` de ese proyecto los resolvió `jev-1.13` y produjo tres `0,00` en medio
   segundo sobre criterios `verify: manual`; el harness, con `cascade`, no produjo ninguno de ese
   tipo. Es una señal medida hoy, no una conclusión: la comparación es de la misma jornada y de
   tickets distintos.
5. **Alinear la bandera de impacto del frontmatter con la línea de impactos del diagnóstico.** En
   `BUGFIX-PRODUCTOS-REFRESCAR-VALORES` la bandera `sync_impact: true` y el «sin sincronización» del
   diagnóstico conviven, y la compuerta pregunta por el impacto de la bandera: 0,23 y 0,47 en banda
   por una pregunta sin respuesta posible. Recomiendo que el registro lo exija coincidente al pasar a
   `planned`, o que la compuerta derive las preguntas del diagnóstico.
6. **Redirigir la entrega de este parte a Telegram.** `deliver: origin` apunta al DM de Slack, que
   está apagado: el resumen de ayer no llegó y el de hoy tampoco. Recomiendo apuntarlo al bot de
   Telegram del perfil, como el resto de los avisos de la jornada.

## Cómo se arma este parte

Lo corre el job `parte-diario-del-harness` del perfil `valmen-harness` todos los días a las 21:30.
Lee: la fecha real; los jobs de los dos perfiles y sus entregas; los recibos de los tickets del día
(`.valmen/receipts/<ID>.jsonl`) colapsados a la última línea por recibo y a la última corrida por
ticket y compuerta —el estado real de un recibo es su última línea con ese id—; el ticket para el
juicio de sustancia; y la última corrida de cada compuerta con `escalatedTo=human` y
`humanDecision=null` **en los dos registros**, contrastada contra los eventos del ticket que puedan
cubrirla. Hoy: 76 corridas en ese estado (harness 10, SaiOpenCloud 66), de las cuales 8 son de hoy
—las ocho del hallazgo 4, con aprobación registrada en el evento— y 60 son el backlog del hallazgo 5.
El archivo se deja escrito y **sin commitear**.
