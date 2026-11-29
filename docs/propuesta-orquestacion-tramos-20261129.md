# Propuesta: orquestación por tramos, vista de corrida y trabajo de varias personas

Fecha: 2026-11-29. Origen: revisión de las corridas de Pedidos (JOR-20261124, 53 tickets, tres
sesiones de relevo) y de implementacion-asistida (cuatro relevos), pedida por el PO. Complementa
`revision-corridas-saiopencloud-20261026-1101.md`. De esa revisión siguen abiertas las propuestas
2, 4, 6, 8 y 9, y esta las retoma.

## Lo que se vio

- **El relevo es manual y en cadena.** La regla de la skill es «tras dos olas o con ~300 k de
  contexto» (`SaiOpenCloud/.valmen/skills/corrida-orquestada/SKILL.md:57`). El estado vive en
  `~/.valmen/corridas/<proyecto>-<JOR>.md`, un texto que el orquestador va alargando con apéndices
  por fecha en lugar de reescribirlo (`saiopencloud-JOR-20261124.md:1-78`).
  - Cada relevo lanza al siguiente: Hoja de ruta → pedidos-corrida → relevo 1 → relevo 2 →
    facturar-pedidos. La sesión de la hoja de ruta pierde el hilo, porque la corrida de
    facturar-pedidos la lanzó el relevo 2 y no ella.
  - Las lecciones se vuelven a descubrir y a anotar en cada relevo.
- **El PO vio la sesión larga perder el idioma y el hilo.** Es el síntoma de un contexto saturado,
  no de una regla que falte.
- **No hay planificación previa.** `armarJornada` (`packages/engine/src/journey-plan.ts:114`)
  ordena por grafo, y la ola se calcula en el momento (`journey-wave.ts:268`, tope 2 en
  SaiOpenCloud). Nadie dice de antemano «esta feature son 4 sesiones de 13 tickets».
  - Los datos para hacerlo ya existen: `estimated_lines` y `estimated_criteria` por ticket
    (`decompose.ts:472-520`), `depends_on`, los sprints, `affected_files` (`core/src/blocks.ts:104`)
    y la duración y el costo reales por fase en `.valmen/journeys/fases.jsonl`.
- **El contexto base es caro.** Cada sesión de SaiOpenCloud arranca con unos 60 k tokens fijos. De
  ellos, 29 k son archivos de memoria (CLAUDE.md de ValMenTech, el AGENTS.md generado y
  MEMORY.md con más de 100 entradas largas), y unos 36 k son herramientas MCP y del sistema. Los
  subagentes cargan casi lo mismo.
- **Falta el consumo de la sesión orquestadora.** Se registra por ticket (`append.ts:465`). El
  orquestador, que es la sesión más larga, queda como `manual:` o no aparece.
- **La vista no responde a «cómo va la corrida».**
  - Agentes (`packages/server/web/index.html:~11100`) muestra la escena, los agentes vivos, la cola
    y los entregados.
  - Features (`index.html:6747`) muestra el avance por feature.
  - Inicio (`src/inicio.ts`) muestra lo que espera al PO.
  - Nada junta las tres cosas, y en el celular el menú lateral se apila encima del contenido
    (`index.html:501-522`).
- **El acceso desde el iPad no está resuelto.**
  - ValmenServices arranca `valmen serve` solo en `127.0.0.1` (`app/Sources/Models.swift:47-48`) y
    su panel dice «SOLO LOCAL».
  - El harness ya admite `--host` (`packages/cli/src/main.ts:1814`), con lectura sin token y
    escritura con token.
- **El harness supone una sola persona y un solo repositorio.**
  - No hay dueño en tickets ni en features, ni un mapa de módulo a persona.
  - Los contadores `AP-NNN` (`memory.ts:417`) y `JOR-AAAAMMDD` (`journey-advance.ts:90-105`) se
    numeran en cada máquina.
  - `docs/tickets/index.md` se regenera entero y choca en cada merge.
  - `.valmen.lock` y `machine-capacity.json` son locales.
  - La integración hace merge a `dev` local (`worktree-integrar.ts`).
  - SaiopenERP son tres repositorios de Bitbucket (`Backend`, `FrontEnd`, `WebSocket`), no uno.

## A. Orquestación por tramos

1. **Planificar los tramos antes de correr.** `valmen journey plan --tramos` parte la feature en
   tramos, y cada tramo es una sesión orquestadora.
   - **Tope:** cada tramo cabe en un presupuesto: un número de tickets, de olas o de tokens
     estimados, con valores por defecto de 12 tickets, 3 olas o 350 k.
   - **Cortes:** respeta `depends_on`, no corta un sprint por la mitad salvo que pase el tope, y
     junta en el mismo tramo los tickets que comparten `affected_files`. Así no chocan dos ramas
     en paralelo.
   - **Calibración:** la estimación se calibra con `fases.jsonl` (tokens por línea y por criterio,
     por tipo de ticket).
   - **Salida:** «Pedidos: 53 tickets → 5 tramos», con la lista de tickets, la duración y el costo
     estimado de cada tramo.
2. **Relevo como comando, no como texto.**
   - `valmen journey relevo --escribir` genera desde el registro el estado del tramo: cerrados, en
     pruebas, bloqueados, worktrees vivos, decisiones del PO con su frase y lecciones nuevas. Lo
     guarda en `.valmen/journeys/<JOR>/tramo-N.json` más un resumen en md, y **reescribe** el
     resumen en vez de anexarlo.
   - `valmen journey relevo --leer` devuelve el brief del tramo siguiente.
3. **Los tramos son hermanos, no una cadena.**
   - La sesión administradora (la hoja de ruta) lanza cada tramo con `start_session` y contexto
     «fresh». Cuando un tramo termina, lanza el siguiente con el brief de `relevo --leer`.
   - Un tramo nunca lanza a otro, y la administradora solo recibe el resumen corto de cada uno. Es
     lo que el PO ya hace a mano, pero con el corte decidido de antemano.
   - Si el entorno no permite que la administradora lance sesiones solas, el tramo termina con la
     tarjeta lista y el PO la acepta con un clic.
4. **Contexto base liviano.** Es la propuesta 2 de octubre, aún pendiente.
   - Un `AGENTS.md` corto para subagentes, con el contrato, las reglas del área del ticket y los
     comandos exactos. El brief ya trae el resto.
   - Consolidar MEMORY.md de SaiOpenCloud: dejar el índice en una línea corta por entrada y archivar
     las memorias de corridas cerradas.
   - Un perfil de subagente sin herramientas de navegador, computer-use ni ccd_*.
   - Meta: bajar de 60 k a unos 25 k fijos.
5. **Caché.**
   - El brief del subagente arranca con un prefijo estable (contrato, comandos y reglas) y deja al
     final lo propio del ticket, para que la caché se reutilice entre subagentes del mismo tramo.
   - El orquestador no consulta en bucle: espera las notificaciones.
6. **Modelo por rol.**
   - El tramo orquestador va en Sonnet 5.5.
   - Opus 5.5 solo para el análisis de tickets SYNC o SECURITY y para la revisión final.
   - La implementación va en Sonnet 5.5.
   - Se decide en `routing.yaml` y lo cita el brief.
7. **Consumo de la sesión orquestadora medido.** Al cerrar un tramo, leer su transcripción y
   registrar el consumo del tramo en la jornada. Es la propuesta 9: sin eso no hay calibración.
8. **Dependencia cumplida con «entregado e integrado»** (propuesta 6). Así, los tickets que esperan
   las pruebas del PO no frenan al tramo siguiente.
9. **Cupo que se libera solo:** reservas cuyo pid ya no existe (propuesta 8).
10. **Worktrees que se limpian solos.** El 2026-11-29, SaiOpenCloud tenía 15 worktrees en
    `.claude/worktrees` que ocupaban 4,8 GB, y el PO los borra a mano. Pedido del PO: que sea
    automático.
    - `journey worktree integrate` ya acepta `--retirar`. Pasa a ser el comportamiento por defecto
      una vez que la rama queda integrada.
    - `relevo --escribir` y el cierre de jornada retiran los worktrees cuya rama ya está en la base,
      o cuyo ticket está cerrado, y reportan cuánto espacio liberaron.
    - Nunca se borra un worktree con cambios sin commit ni uno de una sesión viva: se lista y se
      deja.
    - `valmen worktree prune` hace lo mismo a pedido, primero en dry-run.

## B. Vista de la corrida

1. **Endpoint `GET /api/corrida/resumen`.** Junta jornadas, delegaciones, agentes y features en una
   respuesta. Por cada feature en curso devuelve:
   - el tramo actual de N y las sesiones vivas (orquestador más subagentes, con su modelo);
   - los tickets pendientes, en curso, en pruebas del PO y cerrados;
   - lo que espera al PO;
   - el consumo del tramo y el estimado restante.
2. **Vista «Corrida» pensada primero para el celular.**
   - Una tarjeta por feature con los cuatro contadores y la barra de tramos, y debajo «Espera tu
     decisión».
   - En pantallas angostas: barra de navegación inferior, la escena de Agentes oculta y ninguna
     tabla.
   - El detalle por ticket sigue en Features.
   - La escena de Agentes queda como vista secundaria. Del mapa de agentes del video conviene
     tomar el orquestador arriba, los subagentes vivos con su modelo y el conteo de herramientas.
3. **Acceso desde el iPad y el celular.**
   - ValmenServices suma a cada servicio la opción «Acceso remoto», que arranca
     `valmen serve --host <IP de Tailscale>`.
   - Mission Control ya es de solo lectura sin token, y la escritura exige token.
   - **No como artefacto de Claude.** Un artefacto no lee el servidor local en vivo: sería una
     foto que hay que republicar. Sirve para el informe a gerencia, no para operar.

## C. Varias personas en SaiopenERP

1. **Identidad y dueño.**
   - Un campo `owner` en features y tickets.
   - Un mapa `modules: {<módulo>: <persona>}` en `config.yaml`.
   - `valmen whoami`, tomado de la configuración de git.
   - Las autorizaciones y ratificaciones se atribuyen a esa persona y no a «PO».
2. **Ramas.**
   - Cada feature tiene su rama de integración, `feature/<persona>/<feature>`, y los worktrees de
     ticket se integran a esa rama, no a `dev`.
   - La rama de la feature llega a `dev` por PR en Bitbucket, que es donde se resuelven los
     conflictos entre personas.
   - `base-branch` pasa a ser por feature.
3. **Registro sin choques.**
   - `index.md` se genera y no se versiona, o se versiona con un driver `merge=union`.
   - IDs que no se numeran por máquina: `AP-<persona>-NNN` o un hash corto, y `JOR-AAAAMMDD-<persona>`.
   - Los JSONL append-only llevan `merge=union` en `.gitattributes`.
4. **Un solo repositorio.** Decisión del PO del 2026-11-29: SaiopenERP se unifica en un monorepo
   (`BackEnd/`, `FrontEnd/` y `WebSocket/`, igual que SaiOpenCloud) y pasa a GitHub. Con eso el
   harness no necesita soporte para varios repositorios. La unificación, conservando el historial
   de los tres repositorios de Bitbucket, es un paso previo fuera del harness.
5. **Cupo y locks.** Con dueño por módulo no hace falta un lock remoto. El cupo sigue siendo por
   máquina.

## Orden sugerido

1. **A1–A3, A7 y A10:** tramos, relevo, consumo del orquestador y limpieza de worktrees. Es lo que
   más alivia hoy.
2. **B:** resumen, vista móvil y acceso remoto por Tailscale. El PO eligió Mission Control.
3. **A4–A6, A8 y A9:** costos y caché.
4. **C:** antes de que entren las tres personas a SaiopenERP, que ya es un monorepo en GitHub.
