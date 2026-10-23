# Revisión de las corridas orquestadas de SaiOpenCloud — semana del 19 al 23 de octubre de 2026

Revisión de solo lectura hecha el 2026-10-23 sobre el registro `docs/tickets/` de SaiOpenCloud,
`.valmen/receipts/`, `.valmen/journeys/`, las transcripciones de las sesiones de la semana y el
código del harness. No se modificó nada en ninguno de los dos repositorios.

## En cinco líneas

1. La semana entregó 82 tickets (79 cerrados, 3 en `intake`), y en ningún día hubo un `BLOCK`
   falso que frenara la corrida. El agente pesa el 3,5 % de las horas de reloj. El 95 % es cola en
   `intake` y espera de pruebas de la persona.
2. Lo que más empuja al PO no es el trabajo, sino las **preguntas que el agente podía decidir
   solo**: unas 60 AskUserQuestion en sincronizador-mejoras antes de delegar, 29 en
   sync-saiopen-v2, y turnos que cierran con «¿hago el commit?».
3. Los «tickets de antes» que no se limpian **no están en la jornada**, sino en la **vista
   Corrida** de Mission Control. Esa vista suma los tickets de las 9 jornadas y los subagentes de
   la última sesión que se tocó.
4. Llaves-de-acceso salió como querías porque **lo pediste en el prompt** y el agente improvisó lo
   demás. La skill `corrida-orquestada` no tiene, como paso por defecto, ni el E2E, ni el cierre de
   la feature, ni el reporte de decisiones.
5. La compuerta `analysis` casi nunca aprueba (1 approve en 72 corridas del 21 al 23) por una sola
   proposición ruidosa. Eso fabrica REVIEW que alguien tiene que firmar.

## Lo bueno

- **E2E reales que encontraron defectos reales.** EC2 contra dev (Cajas 503, Impuestos), Windows
  Server en EC2 (gbak, `uninstall.bat`) y Chrome por CDP con autenticador virtual en llaves (ícono
  invisible en tema claro). Los AWS temporales se limpiaron, con informe de costo (≈ US$ 0,74).
- **Llaves-de-acceso:** 4 h 31 min desde el pedido hasta la feature `complete`, 7 tickets, un solo
  empujón innecesario («Si dale correla», 15:52). Hizo dos AskUserQuestion justificadas: la base
  compartida con producción y desplegar en dev, y la ratificación de 29 decisiones. Los 11 REVIEW
  quedaron decididos con motivo en el recibo.
- **La corrida de 8 tickets de la devolución de QA (20-oct)** cerró los 8 en unas 3 h, con E2E y
  POINT corregidos y re-probados.
- **Ratificación en lote al final**, en vez de detenerse en cada decisión.
- **Subagentes con tope de 3 y worktree propio**, y los hallazgos fuera de alcance registrados como
  ticket, sin arreglarlos en caliente.
- **Compuertas baratas:** US$ 0,148 en toda la semana por 314 corridas.

## Lo malo: dónde se pierde tiempo y dónde hay retrocesos

**Esperas al PO que el agente podía evitar**
- **sincronizador-mejoras:** unas 60 AskUserQuestion del tipo «¿apruebas análisis (REVIEW) y
  plan?» o «¿parto el ticket?», hasta que el PO delegó a las 00:13 del 22 («Ya me voy a
  acostar…»). Hay tres causas:
  - el brief de la sesión exigía «plan aprobado por una persona»;
  - una memoria del proyecto decía que «todo SYNC sale en REVIEW y lo decide el PO»;
  - `skills/corrida-orquestada/SKILL.md:39` manda «lo demás, en lote al PO».
- **sync-saiopen-v2:** 29 AskUserQuestion, unos 440 min de espera, el peor caso de 308 min de
  madrugada. Hubo 7 de 15 mensajes del PO que fueron empujones: «sube los 2 commits», «Haz commit»,
  «Integra la rama», «Si realiza commit».
- **Patrón repetido:** el turno cierra con «¿hago el commit?», «dime si lo limpio» o «si prefieres
  subir…». Cada cierre así cuesta un empujón.
- **La sesión madre repitió 98 avisos de las hijas** («La corrida… sigue…»). Es ruido.

**Compuertas que fabrican REVIEW**
- `analysis` dio 13 approve en 103 corridas, y 0 approve el 22 y el 23, aun con `cascade`.
  `nombra_archivos_reales` queda en banda en 83 de los 90 REVIEW, mientras el chequeo de código
  `archivos_existen` dio `pass` en las 103.
- La proposición castiga el tipo de ticket, no la calidad: mediana de 0,46 en AGENT y 0,61 en
  FEATURE, contra 0,91 en BUGFIX. Hay recibos con «0.90 en banda».
- **Re-trabajo:** 99 corridas extra (32 %). 25 de ellas repiten el mismo `stateHash` que la anterior,
  es decir, se volvió a preguntar lo mismo sin que nada cambiara.
- **`qa-mechanical`:** 2 de sus REVIEW son fallas del entorno y 2 son compuertas sin proposiciones.
  Dos quedaron sin firma para siempre.

**Retrocesos**
- **12 puntos con defecto en 11 tickets:**
  - 5 son de implementación y los destapó el E2E. Detrás había una prueba que faltaba.
  - 1 es un contrato mal coordinado entre tickets: la pantalla de llaves no enviaba `ip` ni
    `device` a `verify`. Cada lado tenía sus pruebas en verde, y lo encontró el PO, no la prueba.
  - 2 son de ambiente: JWT firmado con la llave de dev contra producción, y el WAF.
  - 1 es de interfaz.
- **Partición en caliente:** `sincronizador-mejoras` nació con 19 tickets y terminó con 40.
  12 salieron de partir tickets por tamaño durante el análisis y 9 son alcance agregado. 65 de 78
  entregas pasan el tope de 600 líneas.
- **Coordinación:** TOKEN-AUTH le pasó a GESTION una salvaguarda que nadie construyó.
  13 conflictos en `aprendizajes.md` y `decisions.md` por ids duplicados. El checkout principal
  quedó sucio y el integrador se negó a integrar dos veces.
- **Fricción del CLI:** 32 errores en una sesión, entre ellos la sintaxis de `journey`, un cupo de
  máquina tomado por procesos muertos y `gate-decide` que no acepta `--quote`.

**Cierres flojos**
- 47 cierres no tienen E2E ni prueba del PO, solo una frase en lote.
- 19 de los 40 tickets del sincronizador cerraron antes de que corriera la prueba de punta a punta
  de la feature. El CHORE de esa prueba se abrió después, como registro de algo ya hecho.
- 14 puntos quedaron en `verified` y no en `closed`, 3 criterios se difirieron sin ticket de
  seguimiento, y dos hallazgos propuestos como ticket aparte (TERMS decimal, unificación de
  órdenes) no se crearon.
- 60 puntos sintéticos de «Verificación delegada» recorren cinco estados en unos 13 s: son trámite.

## Por qué «quedan los tickets de las corridas anteriores»

La jornada se arma bien: `JOR-20261023` trae exactamente los 7 tickets de llaves
(`.valmen/journeys/events.jsonl:26`). El arrastre está en la lectura:

- `packages/server/web/index.html:10948` hace
  `(jornadas?.journeys ?? []).flatMap((j) => j.tickets ?? [])`. Junta los tickets de las 9
  jornadas, y de ahí salen los indicadores, el panel «Entregados» y los tickets de la escena. Como
  «entregado» incluye `closed`, todo lo de semanas pasadas sigue pintado.
- `/api/journeys` llama a `readJourneyRoadmap`, que devuelve todas las jornadas
  (`packages/engine/src/journey-roadmap.ts:89`). El motor ya sabe cuál es la vigente
  (`jornadaVigente()`, `packages/engine/src/journey-advance.ts:111`), pero ni la API ni la vista la
  usan.
- La lista de agentes toma la sesión con subagentes modificada más recientemente dentro de 24 h
  (`packages/server/src/agentes.ts:53` y `:476`) y muestra todos sus subagentes. La sesión
  `ebc5f448…` tiene 42 subagentes del 21 y el 22, y se tocó hoy a las 15:40.
- **No existe un cierre de jornada:** no hay ni evento ni comando. El paso «Cerrar» de la skill solo
  manda `journey handoff`, y no se corrió en 5 de las 9 jornadas.
- **Arrastre real, pero intencional:** `armarJornada` hereda los tickets sin cerrar de la jornada
  anterior (`packages/engine/src/journey-plan.ts:149-182`). `JOR-20261022-alta` nació con los 32
  de la del 21. Además, la jornada se nombra por fecha UTC: una corrida de las 21:55 hora Colombia
  cae en la del día siguiente.
- **Sobrantes de hoy:**
  - 1 worktree huérfano en cada repositorio (`mystifying-shaw-56d319`, 148 MB, y
    `practical-swartz-4e17c7`, 101 MB), los dos ya integrados.
  - 2 ramas `valmen/jornada-2026100{7,8}` en el harness.
  - 4 delegaciones que terminaron en `stop`, no en `close`.

## Por qué llaves salió bien y por qué todavía no es el comportamiento por defecto

**Lo que pidió el PO y lo que hizo el agente**
- El PO pidió (12:02): «vamos a usar la corrida orquestada… apruebas los planes después de
  revisarlos, igual que los análisis… prueba todo lo que puedas para cerrar los tickets… me indicas
  cuando termine».
- Lo que puso el agente por su cuenta: el E2E con CDP, decidir los REVIEW con motivo y cerrar la
  feature.

**Lo que hizo llaves y la skill no tiene por defecto**
- **E2E obligatorio antes de cerrar:** no existe. `skills/corrida-orquestada/SKILL.md:67` deja lo
  de pantalla en `awaiting_user_tests`, y `:51` solo pide la suite completa.
- **Cerrar la feature:** no está en la orquestada. Termina en `journey handoff` (`:69-71`). El paso
  sí está en `skills/corrida-delegada/SKILL.md:46-50`.
- **Reporte final de decisiones:** no existe. Llaves entregó «Cómo lo probé / Errores encontrados /
  Cambios de diseño / Base y despliegue», pero:
  - las 29 decisiones del agente aparecieron solo como un número en la AskUserQuestion;
  - el motivo de los 11 REVIEW aprobados quedó en los recibos y no llegó al reporte;
  - no hubo una guía de «cómo revisarlo tú».
- **REVIEW decidido por el orquestador:** la skill manda `review-agent --record` (`:38`) y el resto
  al PO (`:39`). Llaves usó `gate-decide` con la frase del PO, un camino que no está escrito.
- **Choques con reglas duras:** llaves aprobó planes SECURITY con la frase del pedido
  (`:40` dice «nunca se aprueban solos») e hizo `git push` a dev (`:60` dice «nunca `git push`»),
  en ambos casos con autorización del PO dentro de la sesión. Funcionó, pero no es reproducible:
  depende de lo que el PO escriba ese día.

**La causa de fondo:** la política por defecto del 13-oct existe en el motor
(`packages/engine/src/approval-authorization.ts:363-400`), pero la skill sigue redactada para
preguntar. A eso se sumaron el brief y las memorias del proyecto, que pedían aprobación humana, y
la compuerta `analysis`, que manda casi todo a REVIEW.

## Propuestas, en orden de impacto

**1. Corrida de feature completa por defecto (skill `corrida-orquestada` y motor)**

Al pedir «ejecuta el feature X» o «los tickets A, B, C», el orquestador hace, sin que nadie lo
pida:

- **Registrar la delegación.** La frase del pedido queda como delegación con alcance
  (`valmen delegation grant --feature`) y se cita en cada aprobación, en vez de pegarla en cada
  `--quote`.
- **Decidir lo validable.** Los REVIEW se resuelven con `--reason` y la proposición que quedó baja.
  Partir un ticket por tope, renovar un plan corregido y correr una prueba no se preguntan: se
  registran con `agent-decision`.
- **Detenerse solo ante lo que es de una persona:** un BLOCK que persiste, producción, una
  migración sobre la base compartida, o SECURITY sin frase explícita en el pedido.
- **E2E de la feature antes de cerrar a sus hijos,** en dev y con evidencia en el ticket. Debe
  probar el contrato entre la pantalla y la API, que es lo que se escapó en llaves. El guion de CDP
  de llaves queda como receta reutilizable.
- **Cerrar la feature:** `feature verify` y `advance --to complete`.
- **Reporte final con plantilla fija, armado por el motor** desde los recibos y `agent-decision`
  (por ejemplo, `valmen journey report`):
  - qué quedó implementado;
  - cómo funciona;
  - cómo revisarlo tú, con pasos;
  - las decisiones, una por una con su motivo;
  - cada REVIEW aprobado y por qué;
  - lo pendiente para ti o para el release.
- **No cerrar un turno con una pregunta de commit o integración.** Commitear e integrar la ola es
  parte de la corrida.

Hay que conciliar `:38`, `:39`, `:40`, `:60` y `:62` con eso. Queda por decidir qué hace la frase
del pedido con SECURITY y con el push a dev.

**2. La vista Corrida muestra solo la corrida vigente (motor, servidor y web)**
- `readJourneyRoadmap` acepta `journeyId`, y `/api/journeys` devuelve la vigente por defecto y el
  histórico con `?todas=1`.
- `index.html:10948` toma solo la vigente.
- `leerAgentesDeCorrida` filtra los subagentes por los tickets de la jornada, o por los que
  arrancaron después de su alta.
- Un evento `journey-closed` al generar el parte.
- Pruebas en rojo: dos jornadas en `events.jsonl` que cuentan solo la última, y una sesión con
  subagentes viejos que no aparecen.

**3. La compuerta `analysis` deja de fabricar REVIEW (gate)**
- `nombra_archivos_reales` recibe el resultado de `archivos_existen`, o pasa a ser decidible en
  código.
- Revisar el umbral, porque hoy 0,90 queda en banda.
- No volver a correr con el mismo `stateHash`.
- En `qa-mechanical`, una falla de entorno o una compuerta sin proposiciones vale «no aplica», no
  REVIEW.

**4. Cierre honesto (motor)**
- No cerrar con puntos en `verified` ni con criterios diferidos sin un ticket de seguimiento.
- Separar «frase en lote» de «resultado de prueba».
- Quitar los puntos sintéticos de «Verificación delegada».

**5. Limpieza al terminar (skill y motor)**
- `journey handoff` siempre, aunque no quede nada en espera.
- `valmen cleanup` en vista previa, con el `--confirm` para el PO.
- Una sesión nueva de orquestador por corrida, sin reutilizar la anterior.
- Nombrar la jornada por la feature y la hora local, no por la fecha UTC.
- Decir en voz alta los tickets heredados.

**6. Dimensionar antes de materializar (skill `descomposicion`)**
- Medir el tope de tamaño al descomponer, no al analizar: hubo 12 particiones a mitad de corrida.
- Asignar ids de `AP` y `ADR` en el orquestador para evitar los conflictos.

## Fuentes

- **Transcripciones:** `~/.claude/projects/-Users-juanandrade-Desktop-ValMenTech-10-Proyectos-SaiOpenCloud/`:
  - `633b9691…` (llaves);
  - `ebc5f448…` (sincronizador-mejoras);
  - `2488947a…` (sync-saiopen-v2);
  - `b300c93e…` y `0563d1f5…` (devolución de QA y hallazgos E2E);
  - `ceb6be60…` (sesión madre).
- **Registro:** `docs/tickets/2026/*`, `.valmen/receipts/`, `.valmen/journeys/events.jsonl` y
  `handoffs.jsonl` de SaiOpenCloud.
- **Partes diarios:** `docs/parte-diario-202610{19,20,21,22}.md` de este repositorio.
- **Scripts de medición:**
  `/private/tmp/claude-501/-Users-juanandrade--claude-spares-spare-wMAxMf/4ded9408-c2af-4689-b69a-d5d649c8b21b/scratchpad/semana/`.
- **Advertencia:** las horas «de agente» son aproximadas, porque las transiciones se registran en
  lote.
