# Informe de cierre de la feature limpieza-al-integrar

## Tickets (4)

- FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223 — closed
- FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223 — closed
- FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223 — closed
- FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223 — closed

## REVIEW aprobados por el agente

- FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223 · 2026-12-23 · etapa plan · recibo GR-20261223-FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223-plan-1 · aprobó el agente: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_01 (0,9), criterio_04 (0,78), criterio_07 (0,87), criterio_08 (0,8), criterio_09 (0,8), cubre_todos_los_criterios (0,83), corresponde_a_la_investigacion (0,85), compatibilidad_hacia_atras (0,86); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_01 (0,9), criterio_04 (0,78), criterio_07 (0,87), criterio_08 (0,8), criterio_09 (0,8), cubre_todos_los_criterios (0,83), corresponde_a_la_investigacion (0,85), compatibilidad_hacia_atras (0,86)
- FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223: sin dato (el ticket no tiene «Aprobaciones del agente»)
- FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223 · 2026-12-23 · etapa plan · recibo GR-20261223-FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223-plan-1 · aprobó el agente: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_09 (0,75), cubre_todos_los_criterios (0,79), corresponde_a_la_investigacion (0,65), compatibilidad_hacia_atras (0,86); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_09 (0,75), cubre_todos_los_criterios (0,79), corresponde_a_la_investigacion (0,65), compatibilidad_hacia_atras (0,86)

## QA cerrada por comando

- FEATURE-ENGINE-PODA-AL-INTEGRAR-20261223 · ciclo QA-002 · 2026-12-23 · delegación DEL-20261223-001
  - marcado · test: C1: `integrate` sin opciones sigue quitando el worktree `ticket-<slug>` del ticket integrado.
  - marcado · test: C2: la salida de `integrate` informa los bytes liberados al quitar el worktree del ticket.
  - marcado · test: C3: un retiro fallido después de una integración exitosa sale con código 0.
  - marcado · test: C4: un retiro conservado por sesión viva sale con código 0 y avisa «sesión viva» en stderr.
  - marcado · test: C5: un `agent-*` limpio, integrado y sin actividad git en 72 h se quita al integrar.
  - marcado · test: C6: un `agent-*` con actividad git en la última hora se conserva con «actividad reciente».
  - marcado · test: C7: un `agent-*` con cambios sin commitear se conserva.
  - marcado · test: C8: un `agent-*` con commits sin integrar se conserva.
  - marcado · test: C9: el worktree `ticket-<slug>` de otro ticket no se quita al integrar.
  - marcado · test: C10: `integrate --conservar` no poda ningún `agent-*`.
  - marcado · test: C11: un fallo de la poda de `agent-*` deja la salida en 0 con el aviso en stderr.
  - marcado · test: C12: la salida de `integrate` lista cada `agent-*` quitado con sus bytes y el recibo de recuperación.
  - marcado · test: C13: `valmen worktree prune` mantiene su comportamiento anterior.
  - marcado · test: C14: el retiro de worktrees de la jornada mantiene su comportamiento anterior.
  - marcado · test: C15: el proyecto compila sin errores de tipos.
- FEATURE-ENGINE-RECIBO-LIMPIEZA-DOCKER-20261223 · ciclo QA-002 · 2026-12-23 · delegación DEL-20261223-001
  - marcado · test: C1: leer un recibo viejo sin `docker` devuelve sus worktrees y respaldos con `docker: null`.
  - marcado · test: C2: leer un recibo con `docker` devuelve sus contenedores, imágenes, volúmenes reportados y bytes.
  - marcado · test: C3: registrar Docker en un recibo existente conserva sus worktrees y respaldos.
  - marcado · test: C4: registrar Docker sin recibo previo crea uno nuevo en `.valmen/backups/cleanup/`.
  - marcado · test: C5: leer un recibo con JSON inválido falla con un mensaje que nombra su ruta.
  - marcado · test: C6: la poda sigue escribiendo el recibo con el mismo contenido de antes.
  - marcado · test: C7: el proyecto compila sin errores de tipos.
- FEATURE-ENGINE-BARRIDO-DOCKER-AL-INTEGRAR-20261223 · ciclo QA-002 · 2026-12-23 · delegación DEL-20261223-001
  - marcado · test: C1: `integrate` quita los contenedores detenidos del proyecto compose del worktree quitado.
  - marcado · test: C2: el barrido quita las imágenes colgantes.
  - marcado · test: C3: el barrido limpia la caché de compilación de más de 24 horas.
  - marcado · test: C4: el barrido reporta los volúmenes huérfanos sin borrar ninguno.
  - marcado · test: C5: el barrido no quita contenedores de otro proyecto compose ni contenedores en marcha.
  - marcado · test: C6: sin Docker, `integrate` sale con 0 y dice «Docker no disponible: barrido omitido».
  - marcado · test: C7: un error de Docker deja la salida de `integrate` en 0 con el error en stderr.
  - marcado · test: C8: el recibo de la limpieza lleva los ids quitados y los volúmenes reportados.
  - marcado · test: C9: un comando de Docker fuera de la lista cerrada se rechaza sin ejecutarse.
  - marcado · test: C10: la salida de `integrate` informa los bytes que liberó el barrido.
  - marcado · test: C11: el retiro y la poda al integrar mantienen su comportamiento anterior.
  - marcado · test: C12: el proyecto compila sin errores de tipos.
  - marcado · test: C13: con `VALMEN_BARRIDO_DOCKER=0`, `integrate` no llama a Docker y dice que el barrido está apagado.
  - marcado · test: C14: la suite de pruebas no llama al Docker real de la máquina.
- FEATURE-ENGINE-CODEGRAPH-CIERRE-AL-INTEGRAR-20261223 · ciclo QA-002 · 2026-12-23 · delegación DEL-20261223-001
  - marcado · test: C1: un codegraph cuya sesión tiene como directorio un worktree quitado recibe SIGTERM.
  - marcado · test: C2: un codegraph cuyo padre ya no vive recibe SIGTERM.
  - marcado · test: C3: un codegraph que sigue vivo después de la espera recibe SIGKILL.
  - marcado · test: C4: un codegraph cuya sesión trabaja en otro directorio no recibe ninguna señal.
  - marcado · test: C5: un proceso que no es `codegraph serve --mcp` no recibe ninguna señal.
  - marcado · test: C6: un codegraph cuyo directorio de sesión no se puede leer no recibe ninguna señal.
  - marcado · test: C7: la salida de `integrate` lista cada codegraph cerrado con su pid y cada uno en uso con su antigüedad.
  - marcado · test: C8: un fallo al cerrar un codegraph deja la salida de `integrate` en 0 con el error en stderr.
  - marcado · test: C9: con `VALMEN_CIERRE_CODEGRAPH=0`, `integrate` no mira procesos y dice que el cierre está apagado.
  - marcado · test: C10: el retiro, la poda y el barrido al integrar mantienen su comportamiento anterior.
  - marcado · test: C11: el proyecto compila sin errores de tipos.

## Validación del PO en pantalla

- ninguno
