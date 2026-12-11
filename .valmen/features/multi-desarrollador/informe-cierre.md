# Informe de cierre de la feature multi-desarrollador

## Tickets (6)

- FEATURE-CLI-WHOAMI-ATRIBUCION-20261129 — closed
- CHORE-ENGINE-INDICE-GITIGNORE-UNION-20261129 — closed
- FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129 — closed
- FEATURE-ENGINE-IDS-CON-PERSONA-20261129 — closed
- FEATURE-ENGINE-RAMA-POR-FEATURE-20261129 — closed
- FEATURE-CLI-PREPARAR-PR-DEV-20261129 — closed

## REVIEW aprobados por el agente

- FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129 · 2026-12-10 · etapa plan · recibo GR-20261210-FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129-plan-1 · aprobó el agente: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_03 (0,86), criterio_05 (0,86), criterio_06 (0,65), criterio_08 (0,83), criterio_09 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,83); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_03 (0,86), criterio_05 (0,86), criterio_06 (0,65), criterio_08 (0,83), criterio_09 (0,9), cubre_todos_los_criterios (0,9), corresponde_a_la_investigacion (0,83)
- FEATURE-CLI-PREPARAR-PR-DEV-20261129 · 2026-12-10 · etapa analysis · recibo GR-20261210-FEATURE-CLI-PREPARAR-PR-DEV-20261129-analysis-1 · aprobó el agente: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,86), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: causa_especifica (0,86), nombra_archivos_reales (0,9)

## QA cerrada por comando

- FEATURE-CLI-WHOAMI-ATRIBUCION-20261129 · ciclo QA-002 · 2026-12-10 · confirmó: Ratifico todo y cierra (Recomendado)
  - marcado · test: C1: R-OWN-001: `valmen whoami` imprime la parte local de `user.email` en minúsculas cuando no hay `people:`
  - marcado · test: C2: R-OWN-001: `valmen whoami` imprime el slug de `people:` cuando el correo de git está en el mapa
  - marcado · test: C3: R-OWN-001: `valmen whoami` imprime `user.name` normalizado cuando no hay correo
  - marcado · test: C4: R-OWN-001: `valmen whoami` sale con código distinto de 0 e indica cómo configurar git cuando no hay identidad
  - marcado · test: C5: Un `people:` que no es un mapa de textos hace fallar la lectura de la configuración con un mensaje claro
  - marcado · test: C6: R-OWN-003: `valmen ratify` con `--quote` y sin `--actor` atribuye la ratificación a la persona de `whoami`
  - marcado · test: C7: R-OWN-003: `valmen delegation grant` sin `--actor` atribuye la delegación a la persona de `whoami`
  - marcado · test: C8: R-OWN-003: `valmen qa-authorize create` sin `--actor` atribuye la autorización a la persona de `whoami`
  - marcado · test: C9: R-OWN-003: `valmen approval-authorize create` sin `--actor` atribuye la autorización a la persona de `whoami`
  - marcado · test: C10: Un `--actor` explícito gana sobre `whoami` en `ratify`
  - marcado · test: C11: Sin identidad, `valmen delegation grant` sigue atribuyendo a «PO» como antes
  - marcado · test: C12: `valmen ratify` sin `--actor` ni `--quote` sigue listando lo pendiente de ratificar
  - marcado · test: C13: La tabla de comandos, `USAGE` y los mensajes del CLI siguen coherentes con `whoami` declarado
  - marcado · test: C14: El monorepo compila sin errores de tipos con el comando y el lector de `people:` nuevos
- CHORE-ENGINE-INDICE-GITIGNORE-UNION-20261129 · ciclo QA-004 · 2026-12-10 · confirmó: Ratifico todo y cierra (Recomendado)
  - marcado · test: C1: tras `valmen sync`, `.gitignore` contiene la ruta de `index.md` del registro (R-REG-003)
  - marcado · test: C2: tras `valmen sync`, un `index.md` que estaba rastreado queda fuera del índice de git y sigue en disco (R-REG-003)
  - marcado · test: C3: tras `valmen sync`, un JSONL append-only sin cursor ausente de `.gitattributes` queda con `merge=union` (R-REG-004)
  - marcado · test: C4: `valmen sync` no agrega a `.gitattributes` un JSONL que trae `cursor`, como `.valmen/journeys/events.jsonl` (R-REG-004)
  - marcado · test: C5: repetir `valmen sync` deja `.gitignore` y `.gitattributes` byte a byte iguales
  - marcado · test: C6: `valmen sync --check` no escribe `.gitignore`, `.gitattributes` ni toca el índice de git
  - marcado · test: C7: `valmen sync` en un directorio que no es repo git no avisa y termina sin error
  - marcado · test: C8: las pruebas existentes de `sync` siguen en verde
  - marcado · test: C9: `valmen index --check` sin `index.md` falla indicando `valmen index` y con el índice presente sigue pasando
- FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129 · ciclo QA-002 · 2026-12-10 · confirmó: Ratifico todo y cierra (Recomendado)
  - marcado · test: C1: un ticket sin `owner` (18 claves) se lee y valida igual que antes y su dueño figura vacío
  - marcado · test: C2: un ticket con `owner: luis` como 19.ª clave se lee y expone `owner` igual a `luis`
  - marcado · test: C3: un ticket con `owner` fuera del final del frontmatter se rechaza
  - marcado · test: C4: un `owner` que no es un slug seguro se rechaza al validar
  - marcado · test: C5: crear un ticket de un módulo con dueño en `modules:` escribe ese `owner`, aunque `whoami` sea otra persona
  - marcado · test: C6: crear un ticket de un módulo sin dueño escribe como `owner` la persona de `whoami`, y sin identidad no escribe la línea
  - marcado · test: C7: una feature acepta `owner`, lo expone al leerla y lo escribe al crearla con `feature new`
  - marcado · test: C8: un `modules:` cuyo valor no es texto o está vacío falla con un mensaje que nombra el módulo
  - marcado · test: C9: los tickets y features ya registrados siguen validando y los comandos `create`, `feature new` y `materialize` sin dueño producen el mismo texto que antes
  - marcado · test: C10: la compilación de tipos del monorepo pasa sin errores
- FEATURE-ENGINE-IDS-CON-PERSONA-20261129 · ciclo QA-002 · 2026-12-10 · confirmó: Ratifico todo y cierra (Recomendado)
  - marcado · test: C1: R-REG-001: `saveLearning` con la persona `ana` sobre un archivo vacío guarda `AP-ana-001`
  - marcado · test: C2: R-REG-001: la primera lección de `luis` es `AP-luis-001` aunque ya exista `AP-ana-001`
  - marcado · test: C3: R-REG-001: la segunda lección de `ana` es `AP-ana-002`
  - marcado · test: C4: R-REG-001: sin persona la lección se numera `AP-NNN` como antes
  - marcado · test: C5: Una `AP-001` ya escrita se lista junto a una `AP-ana-001`
  - marcado · test: C6: La persona `ana.perez` guarda una lección legible con id `AP-ana-perez-001`
  - marcado · test: C7: R-REG-002: `jornadaDelDia` con la persona `ana` el 2026-12-01 devuelve `JOR-20261201-ana`
  - marcado · test: C8: R-REG-002: `jornadaDelDia` sin persona devuelve `JOR-20261201`
  - marcado · test: C9: R-REG-002: armar la jornada de `ana` el mismo día con la anterior cerrada crea `JOR-20261201-ana-2`
  - marcado · test: C10: `jornadaVigente` con persona devuelve la jornada de esa persona del día
  - marcado · test: C11: `jornadaVigente` con persona sigue una `JOR-20261201` abierta cuando la persona no tiene jornada ese día
  - marcado · test: C12: `jornadaVigente` sin persona encuentra una `JOR-20261201-ana` del día
  - marcado · test: C13: `valmen memory save` con identidad de git `ana` guarda `AP-ana-001`
  - marcado · test: C14: `valmen journey plan` con identidad de git `ana` arma `JOR-AAAAMMDD-ana`
  - marcado · test: C15: Las pruebas existentes de memoria siguen en verde sin editarlas
  - marcado · test: C16: Las pruebas existentes de jornadas siguen en verde sin editarlas
  - marcado · test: C17: El monorepo compila sin errores de tipos
- FEATURE-ENGINE-RAMA-POR-FEATURE-20261129 · ciclo QA-002 · 2026-12-10 · confirmó: Ratifico todo y cierra (Recomendado)
  - marcado · test: C1: una feature con `branch: feature/ana/ventas-pos` en su frontmatter se lee con esa rama
  - marcado · test: C2: una feature con una rama inválida (prefijo `valmen/ticket-`, `..` o espacios) se rechaza al leerla
  - marcado · test: C3: el worktree de un ticket de una feature con rama nace de la rama de la feature
  - marcado · test: C4: integrar el worktree de ese ticket avanza la rama de la feature y no la base del proyecto
  - marcado · test: C5: quitar el worktree de ese ticket comprueba la integración contra la rama de la feature
  - marcado · test: C6: un ticket de una feature sin rama o sin feature sigue usando la rama base del proyecto
  - marcado · test: C7: `valmen feature branch <slug>` crea `feature/<persona>/<slug>` desde la base del proyecto y la anota en la feature
  - marcado · test: C8: las pruebas existentes de worktree y de rama base siguen en verde
- FEATURE-CLI-PREPARAR-PR-DEV-20261129 · ciclo QA-002 · 2026-12-10 · confirmó: Ratifico todo y cierra (Recomendado)
  - marcado · test: C1: `valmen feature pr <slug>` imprime `git push -u origin <rama>` con la rama de la feature (R-RAMA-002)
  - marcado · test: C2: El comando imprime `gh pr create --base dev --head <rama>` con `--title` y `--body`
  - marcado · test: C3: La base del PR es el literal `dev` aunque `execution.base-branch` declare otra
  - marcado · test: C4: La descripción lista cada ticket del grafo con su id, título y estado
  - marcado · test: C5: La descripción ordena los tickets por dependencias
  - marcado · test: C6: Un ticket del grafo aún sin materializar se lista con «sin dato»
  - marcado · test: C7: Una feature sin rama declarada termina con código de salida distinto de cero
  - marcado · test: C8: El mensaje de una feature sin rama nombra `valmen feature branch <slug>`
  - marcado · test: C9: Un slug sin feature termina con código de salida distinto de cero
  - marcado · test: C10: El mensaje de un slug sin feature dice que la feature no existe
  - marcado · test: C11: El comando no hace push ni crea el PR: el remoto simulado queda sin la rama y no se lanza ningún proceso `gh`
  - marcado · test: C12: Un título de ticket con comillas simples y `$()` queda citado sin poder inyectar un comando al copiarlo
  - marcado · test: C13: `valmen feature branch` y el informe de cierre conservan su comportamiento anterior
  - marcado · test: C14: El mensaje de subcomando desconocido de `valmen feature` incluye `pr`
  - marcado · test: C15: El módulo compila sin errores de tipos

## Validación del PO en pantalla

- ninguno
