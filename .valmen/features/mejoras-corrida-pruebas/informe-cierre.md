# Informe de cierre de la feature mejoras-corrida-pruebas

## Tickets (7)

- IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 — closed
- FEATURE-ADAPTER-REVISOR-ALTERNO-20261215 — closed
- BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215 — closed
- SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 — closed
- IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215 — closed
- FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 — closed
- FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215 — closed

## REVIEW aprobados por el agente

- SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 · 2026-12-16 · etapa analysis · recibo GR-20261215-SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215-analysis-1 · aprobó una persona: develop.av97 (canal cli)
  - motivo: Aprobado con la delegación explícita del PO para todas las compuertas de esta feature, SECURITY incluido: «te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado». Proposición en banda: diagnostico_explica_el_sintoma=0,895; las demás entre 0,93 y 0,94; ninguna bajo 0,5.
  - en duda: diagnostico_explica_el_sintoma (0,895)
- SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 · 2026-12-16 · etapa plan · recibo GR-20261215-SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215-plan-3 · aprobó una persona: develop.av97 (canal cli)
  - motivo: Delegación explícita del PO para todas las compuertas de la feature, SECURITY incluido: «te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado». En banda: criterio_16 0,82; criterio_17 0,89; criterio_19 0,73; cubre_todos_los_criterios 0,83; corresponde_a_la_investigacion 0,50; compatibilidad_hacia_atras 0,85. El revisor alterno (Sonnet, distinto del productor Opus) las respaldó todas y aprobó.
  - en duda: criterio_16 (0,82), criterio_17 (0,89), criterio_19 (0,73), cubre_todos_los_criterios (0,83), corresponde_a_la_investigacion (0,5), compatibilidad_hacia_atras (0,85)
- FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 · 2026-12-15 · etapa plan · recibo GR-20261215-FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215-plan-1 · aprobó el agente: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: criterio_10 (0,79); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: criterio_10 (0,79)

## QA cerrada por comando

- IMPROVEMENT-ENGINE-RECIBO-FILA-RECHECK-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado
  - marcado · test: El resultado de un comando del carril ejecutado en esta máquina lleva `laneRow: "heavy"` en `commandResults` del recibo
  - marcado · test: El resultado de un comando del carril ejecutado en la torre, o con la espera agotada, lleva `laneRow: "heavy"`
  - marcado · test: Un comando fuera del carril no lleva `laneRow`
  - marcado · test: Un recibo emitido con la marca de recheck guarda `recheckAfterDelivery: true`
  - marcado · test: Un recibo emitido sin la marca queda idéntico al de hoy: sin `recheckAfterDelivery` y con el mismo `receiptVersion`
  - marcado · test: Las pruebas existentes del carril y del recibo siguen en verde
- FEATURE-ADAPTER-REVISOR-ALTERNO-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado
  - marcado · test: C1: con `reviewer` igual al productor, `modeloDelRevisor` elige `reviewer-alterno` si existe y es distinto (R-RVD-001)
  - marcado · test: C2: sin `reviewer-alterno` válido, elige `agent-plan` y luego `agent-analysis`, en ese orden, el primero distinto del productor
  - marcado · test: C3: nunca devuelve un modelo que coincida con un productor, aun con otro prefijo de proveedor (R-RVD-002)
  - marcado · test: C4: si ningún rol sirve, `review-agent` imprime NO PROCEDE con los roles probados y no llama a ningún modelo
  - marcado · test: C5: el perfil `claude-code-completo` declara `reviewer-alterno` con `claude-opus-5-5`
  - marcado · test: C6: un perfil que no declara `reviewer-alterno` sigue siendo completo y su routing resuelve el rol como `sin-asignar`
  - marcado · test: C7: `readRouting` acepta la clave `reviewer-alterno` y sigue rechazando una clave desconocida
  - marcado · test: C8: con reemplazo, la salida de `review-agent` y el recibo nombran el modelo, el rol y el motivo; un recibo sin ese campo se lee igual
- BUGFIX-ENGINE-DELEGACION-PLAN-SIN-ESCRIBIR-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado
  - marcado · test: C1: con el ticket en `analyzed` y el plan sin escribir, `delegation advance` aprueba el análisis, deja el ticket en `planned` y no corre la compuerta plan (no hay recibo `plan`), como en DEL-20261215-001
  - marcado · test: C2: esa llamada no anexa ningún `stop` a la delegación y su salida indica «escribir el plan» como siguiente paso
  - marcado · test: C3: en una llamada posterior con el ticket en `planned`, una compuerta plan que falla sigue anotando `stop`
  - marcado · test: C4: en una llamada posterior con el plan escrito y la compuerta aprobada, el ticket llega a `in_progress` como antes
  - marcado · test: C5: las pruebas vecinas de la delegación siguen en verde
- SECURITY-ENGINE-INTEGRAR-CONFIG-APROBADA-20261215 · ciclo QA-002 · 2026-12-16 · confirmó: comfirmo
  - marcado · test: C1: Con la opción completa en sesión atendida, `integrarWorktree` integra una rama que cambia `.valmen/config.yaml`.
  - marcado · test: C2: Con la opción, `integrarWorktree` integra una rama que cambia `.valmen/routing.yaml`.
  - marcado · test: C3: Sin `--aprueba-config`, una rama que cambia `.valmen/config.yaml` se sigue rechazando con salida 3.
  - marcado · test: C4: Con la opción, una rama con `.valmen/config.yaml` más un `.env` se rechaza sin mover la rama base.
  - marcado · test: C5: Con la opción, una rama con `.valmen/config.yaml` más un archivo de `.valmen/delegations/` se rechaza sin mover la rama base.
  - marcado · test: C6: Con la opción, una rama con `.valmen/config.yaml` más un archivo `.pem` se rechaza sin mover la rama base.
  - marcado · test: C7: Con `VALMEN_UNATTENDED` no vacío, la opción falla con salida 3 antes de leer la rama.
  - marcado · test: C8: Tras integrar con la opción, el ticket tiene un evento `config-approved` que cita al actor con su frase.
  - marcado · test: C9: Tras un merge, el mensaje del commit de integración cita al actor con su frase.
  - marcado · test: C10: Tras un avance directo, el commit que sigue al avance cita al actor con su frase.
  - marcado · test: C11: Con la opción, un secreto en la versión de la rama de `.valmen/config.yaml` rechaza la integración sin mover la rama base.
  - marcado · test: C12: Con la opción sobre una rama sin cambios en los dos archivos exentos, se integra sin evento `config-approved` con el aviso «--aprueba-config no se usó».
  - marcado · test: C13: Con `--actor` sin `--aprueba-config`, `journey worktree integrate` sale con 2.
  - marcado · test: C14: Con `--aprueba-config` sin `--quote`, `journey worktree integrate` sale con 2.
  - marcado · test: C15: La ayuda de `journey worktree` cuadra con la tabla de comandos.
  - marcado · test: C16: La validación previa de `journey worktree` se mantiene.
  - marcado · test: C17: `motivoDeArchivoProhibido` sigue rechazando `.valmen/config.yaml` para el commit de la jornada.
  - marcado · test: C18: El monorepo compila sin errores de tipos.
  - marcado · test: C19: La skill `corrida-orquestada` sigue dentro de `skill-budget`.
  - marcado · test: C20: La referencia `decisiones-e-ids.md` de `corrida-orquestada` pide mostrar al PO el diff de la configuración antes de pedirle la frase.
- IMPROVEMENT-GATE-QA-AGENT-REUSO-ARBOL-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado
  - marcado · test: C1 (R-QRU-001): con el mismo árbol que un `qa-mechanical` aprobado del ticket, `qa-agent` no corre los comandos de los criterios y cita el recibo
  - marcado · test: C2 (R-QRU-002): con un árbol distinto, `qa-agent` corre todo como hoy
  - marcado · test: C3: en un BUGFIX con reutilización, su prueba nueva corre contra la base
  - marcado · test: C4 (D-002): el recibo de otro ticket con el mismo árbol no se reutiliza
  - marcado · test: C5 (D-001 y D-003): con `reuseKey` y comandos distintos, o si falla el cálculo del árbol, se corre todo
  - marcado · test: C6: la regresión de `qa-agent.regression-commands` corre aunque se reutilice el árbol
  - marcado · test: C7: el comportamiento anterior de `qa-agent` se mantiene sin recibo de `qa-mechanical`
- FEATURE-GATE-RECHECK-TRAS-ENTREGA-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado
  - marcado · test: C1: `valmen gate qa-mechanical --id <ID> --recheck` sobre un ticket en `awaiting_user_tests` escribe un recibo nuevo con `recheckAfterDelivery` y el ticket sigue en `awaiting_user_tests` (R-CTE-001)
  - marcado · test: C2: un recheck en rojo abre un `POINT` con estado `open`, severidad `high` y la salida del comando que falló, y la compuerta sale con 3 (R-CTE-002)
  - marcado · test: C3: un segundo recheck en rojo sobre el mismo árbol escribe su recibo pero no abre un punto doble
  - marcado · test: C4: un recheck en verde no abre ningún punto
  - marcado · test: C5: sin `--recheck`, `qa-mechanical` sobre un ticket en `awaiting_user_tests` se rechaza con el mensaje de hoy y el comportamiento en `in_progress` no cambia (regresión de `valmen gate`)
  - marcado · test: C6: `--recheck` con otra compuerta o con un ticket fuera de `awaiting_user_tests` se rechaza con un mensaje que nombra el estado y la compuerta válidos
  - marcado · test: C7: `valmen resume` de un ticket en `awaiting_user_tests` con un punto abierto de recheck lo nombra y manda repetir `--recheck` (R-CTE-002)
  - marcado · test: C8: `valmen resume` de un ticket en `awaiting_user_tests` sin puntos abiertos devuelve el mismo paso de hoy (regresión de `valmen resume`)
  - marcado · test: C9: la tabla de comandos declara `--recheck` solo en `gate`, `approve` la sigue rechazando con código 2 y la ayuda de `gate` la lista

## Validación del PO en pantalla

- FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: te doy permiso para aprobar el grafo, empezar la feature con delegacion para todo gate, delegacion qa y que cierres todo probado
- FEATURE-ENGINE-FILA-PRUEBAS-LIVIANAS-20261215 · criterio manual · marcado · C11: `docs/08-ADOPCION.md` §8 documenta las claves nuevas
