# Revisión de las corridas orquestadas de SaiOpenCloud — semana del 26 de octubre al 1 de noviembre de 2026

Revisión de solo lectura hecha el 2026-11-01. Fuentes: el registro de SaiOpenCloud (`docs/tickets/`,
`.valmen/receipts/`, `.valmen/journeys/`, `.valmen/delegations/`), las transcripciones de la semana
con sus subagentes, y el código del harness. Es la segunda revisión; la primera está en
`docs/revision-corridas-saiopencloud-20261019-23.md`. No se modificó nada.

## En cinco líneas

1. **Fue más rápido y con menos fricción.** `analysis` pasó de aprobar el 13 % al 55 %, las
   preguntas al PO bajaron de unas 89 a unas 34, no hubo particiones a mitad de corrida (antes 12) y
   ningún punto quedó en `verified` (antes 14).
2. **Se gastó demasiado.** Fueron unos 4.346 M tokens en solo tres días, unos 7.600 USD a precio de
   API (estimación). El límite semanal llegó el miércoles 28 a las 19:44.
3. **La mitad del gasto de los subagentes es la implementación en Opus.** Pasa porque el
   orquestador reutiliza al subagente del análisis con `SendMessage`, cuando la regla pide un
   subagente Sonnet nuevo. Ese solo cambio ahorraría cerca de un tercio.
4. **El cuello de botella se movió.** `plan` es ahora la que más REVIEW produce (66 de 101), y el
   orquestador firmó 54 de 55 con el mismo texto fijo. La aprobación quedó en trámite.
5. **El cierre no aguanta un corte.** La corrida del 28 se cortó por el límite semanal y dejó
   trabajo sin commitear en dos worktrees, el registro desalineado, la jornada sin parte, dos
   delegaciones abiertas y dos reservas de cupo huérfanas.

## Las cuatro corridas

| Corrida | Alcance | Reloj / activo | Skill 1.5.0 | Resultado |
|---|---|---|---|---|
| JOR-20261026 alta (`01f88aca`) | 3 tickets, más 2 nacidos en la corrida | 2 h 30 / 128 min | sin E2E, 8 preguntas sueltas, `cleanup --confirm` corrido por el orquestador | 8 cerrados |
| inventario (`97c3f030`) | 27 tickets | 16 h 40 / 523 min | E2E en Mac y en Windows/EC2, feature cerrada; **sin `journey report` ni `cleanup`** | 27 cerrados, feature `complete` |
| inventario-estilo-nuevo (`7e640f24`) | 16 tickets | 16 h 15 / 518 min | completo, pero cerró la feature **después** del parte | 16 cerrados, feature `complete` |
| inventario-documentos-saiopen y plan-de-cuentas (`abdc38d4`) | 47 tickets | cortada / 418 min | solo las delegaciones | 19 en `awaiting_user_tests`, 28 en `intake` |

Por ticket, el agente tarda unas 0,5 h y la persona unas 12–13 h. El agente es el 4–5 % del tiempo
de reloj, igual que la semana anterior.

## Lo que mejoró con los arreglos del 23-oct

- **`analysis`:** 52 approve de 94; 48 citan «respaldada por `archivos_existen`». El REVIEW lo
  disparan ahora `diagnostico_ubica_el_cambio`, `causa_especifica` y `diagnostico_explica_el_sintoma`.
- **Preguntas al PO:** unas 34 en la semana. Los orquestadores de feature preguntaron en lote; la
  corrida chica no.
- **Corridas repetidas con el mismo `stateHash`:** de 25 a 9.
- **Cierre:** 0 puntos en `verified`, 0 criterios diferidos sin ticket y 0 particiones a mitad de
  corrida.
- **Ratificación en lote:** 48 de 51 cerrados.

## Dónde se pierde el tiempo

1. **Esperas al PO de noche o fuera de lote: unos 740 min de reloj.** La publicación en dev esperó
   342 min y la ratificación de inventario 369. Además, una dependencia solo cuenta si está
   `closed`: en documentos, los 19 tickets que esperan tu prueba frenan a otros 18.
2. **Suites con concurrencia 2 por falta de RAM:** unos 516 min de Bash en paralelo (Karma y Django
   se turnan la memoria con Docker), entre 150 y 200 min de reloj.
3. **Compuertas y revisor:** unos 243 min. `plan` dio 66 REVIEW y 10 BLOCK en 101 corridas (4 BLOCK
   seguidos en CANARIO-PILOTO), y el revisor rechazó 2 veces en la alta y 4 en estilo nuevo.
4. **Límites de uso:** 194 min parados, más la corrida del 28 cortada hasta el reset del 31.
5. **Re-trabajo por lo visual:** unos 135 min. De los 23 puntos de la semana, el PO encontró 8 en
   pantallas de estilo, en tema claro y a 390 px, **después** del E2E del agente. Es el mismo patrón
   que en llaves.

## En qué se gastan los tokens

| Concepto | Volumen | Costo estimado |
|---|---|---|
| Total de la semana (solo lun a mié) | 4.346 M tokens | ≈ 7.600 USD |
| Opus | 97 % del costo | ≈ 7.340 USD |
| Lectura de caché | 72 % del costo | — |
| Subagentes de ticket (66) | mediana de 39,5 M tokens y 140 turnos por ticket | mediana de 85 USD |
| Implementación, que corrió en Opus | la mitad del gasto de los subagentes | ≈ 2.840 USD |
| Sesión madre `ceb6be60` (Opus, contexto medio 545 k) | 536 turnos | ≈ 750 USD |

- **La causa principal:** el orquestador retoma con `SendMessage` al subagente Opus del análisis
  («quedó `approved`… e implementa»). La implementación hereda todo ese contexto (arranca con unos
  328 k) y nunca pasa a Sonnet. La skill 1.5.0 sacó el «modelo por fase» del cuerpo y lo dejó en
  una referencia (`.valmen/skills/corrida-orquestada/SKILL.md:14`).
- **La base fija de cada subagente:** unos 80 k tokens antes de hacer nada. `SaiOpenCloud/CLAUDE.md`
  importa `@AGENTS.md` dos veces (líneas 8 y 29), y `AGENTS.md` pesa 50 KB.
- **La ceremonia del CLI:** unos 1.100 USD. Hubo 426 `valmen --help` (unos 214 USD) y cadenas de
  validate, gate y transition una por una.
- **Re-lecturas:** `ticket.md` se leyó 1.305 veces, con mediana de 18 por subagente. Las búsquedas
  `grep`/`sed` sumaron un 22 %.
- **Lo que no es problema:** los archivos enormes, gracias al tope de salida, y las esperas activas.
- **El registro no cuadra:** `## Consumo de IA` suma unos 380 M tokens, el 9 % de lo medido. Hay 57
  entradas `manual:` sin números, y cada corrida contó la caché con un criterio distinto.

## Reglas que se saltaron

- **`valmen cleanup --confirm`:** lo corrió el orquestador en la alta (19:20), y el `--confirm` es de
  la persona (`referencias/cierre.md:22`).
- **REVIEW de `plan`:** 54 de 55 se firmaron con `gate-decide` y el texto fijo «revisado por el
  orquestador. Delegación del PO…», sin motivo por proposición. La skill manda `review-agent`
  (`SKILL.md:35`).
- **D-011 de documentos:** autorizó editar una prueba existente que se puso en rojo, cuando el
  estándar exige que lo declare el plan aprobado.
- **Escritores en el checkout principal:** la sesión madre dejó documentos sin commitear y frenó una
  integración de estilo nuevo.
- **Delegaciones:** ninguna de las 6 se cerró.

## La corrida que quedó a medias (JOR-20261028)

Sesión `abdc38d4`, cortada el 2026-10-29 a las 00:44 UTC por el límite semanal. Estado de hoy:

- **Worktree `ticket-conceptos-endpoint`:** SYNC-INVENTARIO-CONCEPTOS-ENDPOINT en `in_progress`,
  con 14 archivos sin commitear (entre ellos la migración 0005) y la D-011 por decidir.
- **Worktree `ticket-ajuste-publicacion`:** SYNC-INVENTARIO-AJUSTE-PUBLICACION en `analyzed`, sin
  commitear.
- **Registro desalineado:** en `dev`, los dos tickets anteriores figuran en `intake`.
- **Tickets:** 19 en `awaiting_user_tests` y 18 detenidos por dependencias sin cerrar.
  plan-de-cuentas no está en ninguna jornada.
- **Abiertos:** JOR-20261028 sin parte ni reporte, y DEL-20261028-001 y -002 sin cerrar.
- **Reservas de cupo huérfanas** en `~/.valmen/machine-capacity.json` (pids 85892 y 92308).
- **Ramas:** `publicar/ficha-ver-inventario` tiene 1 commit sin integrar y una pregunta de publicar
  sin responder. `fervent-shamir-c17069` y `publicar/tablero-menu` sobran.
- **Lo que no se perdió:** código integrado (`dev` coincide con `origin/dev`). Solo se perdió el
  contexto de las sesiones.

Para retomarla limpia, después de optimizar:

1. Abrir una sesión nueva y correr `valmen delegation status` sobre las dos delegaciones.
2. Decidir la D-011.
3. Commitear e integrar los dos worktrees.
4. Liberar las reservas huérfanas.
5. Meter plan-de-cuentas en la jornada.
6. Seguir con las olas y cerrar con el recorrido de la skill.

## Propuestas, en orden de ahorro

1. **Implementación en un subagente Sonnet nuevo, con el plan aprobado como único traspaso.**
   - Va en la skill, en el brief, y en el motor si hace falta: que `journey brief` de la fase
     implementación sea obligatorio y no se reutilice al subagente del análisis.
   - Devolver el modelo por fase al cuerpo de la skill.
   - Ahorro estimado: unos 2.400 USD (32 %).
2. **Contexto base liviano para subagentes.**
   - Quitar el doble `@AGENTS.md` de SaiOpenCloud.
   - Un perfil de subagente sin herramientas de navegador, `computer-use` ni `ccd_*`, y un AGENTS
     corto para subagentes.
   - Ahorro estimado: unos 460 USD (6 %).
3. **Menos ceremonia en el CLI.**
   - Una tabla de comandos exactos en el brief, para no pedir `--help`.
   - Un paso compuesto que junte validate, gate y transition con salida corta.
   - `valmen ticket show --section <Sección>` para no releer el ticket entero.
   - Ahorro estimado: unos 850 USD (11 %).
4. **Contener las sesiones largas.**
   - Relevo del orquestador al llegar a unos 300 k, con su archivo de estado.
   - Sesión madre en Sonnet o una nueva por feature.
   - Verificación en el navegador con un subagente Sonnet.
   - Ahorro estimado: unos 380 USD (5 %).
5. **Calibrar `plan` y cerrar el atajo de `gate-decide`.**
   - Revisar `corresponde_a_la_investigacion` (mediana 0,62) y la banda 0,80–0,90 de `criterio_NN`.
   - Un REVIEW se decide con `review-agent` o con un motivo por proposición, nunca con un texto fijo.
6. **Que una dependencia se cumpla con «entregado e integrado».** Que un ticket pueda empezar cuando
   su dependencia está en `awaiting_user_tests` e integrada en la rama base, y que el cierre siga
   esperando a la persona. Así los 19 que esperan tu prueba no frenan a 18.
7. **E2E visual obligatorio para pantallas.** Capturas en tema claro, tema oscuro y 390 px por cada
   ticket de pantalla, con evidencia propia y no la misma copiada en todos. La ratificación va
   después de esas capturas.
8. **Resistir el corte.**
   - Commit WIP del worktree en cada fase y registro alineado con el worktree.
   - Cerrar las delegaciones al terminar.
   - Que `journey-closed` no se reabra solo por una revisión.
   - Liberar automáticamente las reservas de cupo cuyo pid ya no existe.
   - Que `valmen cleanup --confirm` se niegue en una sesión de agente.
9. **Consumo medido de verdad.** Que `add-ai-usage` lea la transcripción del subagente, con la
   caché, para que el registro deje de ser `manual:`.
10. **Decidir el tope de tamaño.** 61 de 67 entregas pasan las 600 líneas (mediana 1.300). O se
    sube el tope a lo real, o se exige; hoy solo genera decisiones de «sigue entero».

Juntas, las propuestas 1 a 4 se solapan y rondan entre un 50 y un 55 % menos de consumo.

## Fuentes

- **Transcripciones:** `~/.claude/projects/-Users-juanandrade-Desktop-ValMenTech-10-Proyectos-SaiOpenCloud/`:
  - `01f88aca…`;
  - `97c3f030…`;
  - `7e640f24…`;
  - `abdc38d4…`;
  - `ceb6be60…` (sesión madre);
  - y sus `subagents/`.
- **Registro:** `docs/tickets/2026/*`, `.valmen/receipts/`, `.valmen/journeys/events.jsonl:28-34`,
  `.valmen/delegations/DEL-202610{26,27,28}-*`.
- **Scripts de medición:**
  - `/private/tmp/claude-501/-Users-juanandrade-Desktop-ValmenHarness/4ded9408-c2af-4689-b69a-d5d649c8b21b/scratchpad/semana2/`;
  - `/private/tmp/claude-501/-Users-juanandrade-Desktop-ValmenHarness/4ded9408-c2af-4689-b69a-d5d649c8b21b/scratchpad/tokens/`;
  - `/private/tmp/claude-501/-Users-juanandrade-Desktop-ValmenHarness/4ded9408-c2af-4689-b69a-d5d649c8b21b/scratchpad/registro2/`.
- **Advertencias:**
  - Los costos son estimaciones a precio público de API; con suscripción, el costo real es el límite
    de uso.
  - Las horas de agente son aproximadas, porque las transiciones se registran en lote.
