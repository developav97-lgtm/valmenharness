# Informe de cierre de la feature rendimiento-del-cierre

## Tickets (6)

- IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210 — closed
- IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210 — closed
- IMPROVEMENT-SERVER-VIGILANTE-LECTURAS-EN-CACHE-20261210 — closed
- IMPROVEMENT-SERVER-GATE-FUERA-DEL-HILO-20261210 — closed
- IMPROVEMENT-WEB-REFRESCOS-AGRUPADOS-20261210 — closed
- FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210 — closed

## REVIEW aprobados por el agente

- IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210 · 2026-12-10 · etapa plan · recibo GR-20261210-IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210-plan-2 · aprobó una persona: PO (canal cli)
  - motivo: PO por AskUserQuestion: «Apruebo el plan (Recomendado)». Se le presentó que criterio_03=0.86, criterio_04=0.79, criterio_05=0.85, cubre_todos_los_criterios=0.76, corresponde_a_la_investigacion=0.85 y compatibilidad_hacia_atras=0.83 quedaron en banda de revisión, ninguna bajo 0.5, tras dos REVIEW sobre el mismo estado; lo aprueba porque la prueba en rojo tests/mutacion-lectura-unica.test.ts fija esos criterios y la implementación se verifica contra ella.
  - en duda: criterio_03 (0,86), criterio_04 (0,79), criterio_05 (0,85), cubre_todos_los_criterios (0,76), corresponde_a_la_investigacion (0,85), compatibilidad_hacia_atras (0,83)
- IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210: sin dato (el ticket no tiene «Aprobaciones del agente»)
- IMPROVEMENT-SERVER-VIGILANTE-LECTURAS-EN-CACHE-20261210: sin dato (el ticket no tiene «Aprobaciones del agente»)
- IMPROVEMENT-SERVER-GATE-FUERA-DEL-HILO-20261210: sin dato (el ticket no tiene «Aprobaciones del agente»)
- IMPROVEMENT-WEB-REFRESCOS-AGRUPADOS-20261210: sin dato (el ticket no tiene «Aprobaciones del agente»)
- FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210 · 2026-12-10 · etapa analysis · recibo GR-20261210-FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210-analysis-2 · aprobó una persona: PO (canal cli)
  - motivo: PO por AskUserQuestion: «Apruebo el análisis (Recomendado)». Se le presentó que diagnostico_ubica_el_cambio=0.86 y causa_especifica=0.89 quedaron en banda de revisión, ninguna bajo 0.5, tras dos REVIEW sobre el mismo estado; lo aprueba porque el diagnóstico nombra closeDelegated (packages/cli/src/delegation.ts:464) como el punto del cambio.
  - en duda: diagnostico_ubica_el_cambio (0,86), causa_especifica (0,89), nombra_archivos_reales (0,61)

## QA cerrada por comando

- IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210 · ciclo QA-002 · 2026-12-10 · confirmó: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud
  - marcado · test: C1: una mutación sobre un ticket con `related_ticket` lee cada `ticket.md` del registro a lo sumo una vez, más la lectura del propio ticket (R-MUT-001)
  - marcado · test: C2: tras la mutación el evento queda escrito y el índice es idéntico al que produce `refreshIndex` (R-MUT-001)
  - marcado · test: C3: un `related_ticket` inexistente se rechaza y el archivo no cambia (R-MUT-002)
  - marcado · test: C4: un ticket hermano inválido impide la mutación y el archivo no cambia (R-MUT-002)
  - marcado · test: C5: los informes siguen leyendo cada ticket una sola vez
  - marcado · test: C6: las transiciones y la creación de tickets conservan su comportamiento
- IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210 · ciclo QA-002 · 2026-12-10 · confirmó: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud
  - marcado · test: C1 (R-REC-001): la cola de salida del recibo no contiene secuencias de escape de terminal
  - marcado · test: C2 (R-REC-001): una línea de progreso sobrescrita con retorno de carro queda reducida a su último estado y el resumen del runner sigue al final
  - marcado · test: C3 (R-REC-001): un fin de línea `\r\n` se guarda como salto de línea sin borrar texto
  - marcado · test: C4: la cola sigue acotada a `MAX_CAPTURED_OUTPUT` y el hash y los bytes siguen siendo los de la salida completa
- IMPROVEMENT-SERVER-VIGILANTE-LECTURAS-EN-CACHE-20261210 · ciclo QA-002 · 2026-12-10 · confirmó: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud
  - marcado · test: C1. Un evento sobre `.valmen.lock` no produce ningún aviso
  - marcado · test: C2. Un evento sobre un temporal `.<archivo>.<pid>.tmp` no produce ningún aviso
  - marcado · test: C3. Un evento sobre `ticket.md` sí produce un aviso con su ruta
  - marcado · test: C4. Una ráfaga de eventos durante 3 s emite a lo sumo un aviso por segundo
  - marcado · test: C5. El último cambio de una ráfaga se avisa al cerrarse el intervalo, con todas las rutas juntas
  - marcado · test: C6. Una lectura repetida de un ticket sin cambios en disco no vuelve a leer el archivo
  - marcado · test: C7. Un ticket modificado en disco devuelve el texto nuevo en la lectura siguiente
  - marcado · test: C8. Un ticket reescrito con el mismo tamaño y dentro de los 2 s del anterior devuelve el texto nuevo
  - marcado · test: C9. `listTickets` devuelve las mismas filas con la copia que sin ella
  - marcado · test: C10. El monorepo compila sin errores de tipos
- IMPROVEMENT-SERVER-GATE-FUERA-DEL-HILO-20261210 · ciclo QA-002 · 2026-12-10 · confirmó: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud
  - marcado · test: C1: R-MC-004: mientras un gate `qa-mechanical` con un criterio de 2 s corre desde `POST /api/tickets/:id/gates/qa-mechanical/run`, un `GET /api/tickets` concurrente responde 200 en menos de 1 s
  - marcado · test: C2: el gate corrido fuera del hilo devuelve el mismo `outcome` y deja el mismo recibo (id, gate, outcome) que el gate corrido en proceso
  - marcado · test: C3: una segunda petición del mismo ticket y gate mientras la primera corre responde 409 y no anexa un segundo recibo
  - marcado · test: C4: con evaluador inyectado (`jev`) la ruta `gates/plan/run` sigue ejecutándose en proceso y devuelve el recibo y el informe de antes
- IMPROVEMENT-WEB-REFRESCOS-AGRUPADOS-20261210 · ciclo QA-002 · 2026-12-10 · confirmó: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud
  - marcado · test: C1: diez avisos de cambio en un segundo con la pestaña visible producen una sola ronda de consultas de contadores
  - marcado · test: C2: diez avisos de cambio en un segundo con la pestaña visible producen un solo repintado de la vista
  - marcado · test: C3: con la pestaña oculta un aviso de cambio no dispara ninguna consulta
  - marcado · test: C4: al volver a ser visible una pestaña con avisos acumulados se hace una sola ronda de consultas
  - marcado · test: C5: al volver a ser visible una pestaña sin avisos acumulados no se hace ninguna consulta
  - marcado · test: C6: con la pestaña visible el repintado por aviso sigue esperando el margen de 300 ms (regresión)
- FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210 · ciclo QA-002 · 2026-12-10 · confirmó: necesito que corras rendimiento-del-cierre con toda la delegacion para aprobacion, y cierre de los tickets me dices cuando este listo e integrado tambien en el proyecto saiopencloud
  - marcado · test: C1: `valmen delegation close --feature <slug> --po-confirmation "<frase>"` deja `closed` los tickets de la feature en `awaiting_user_tests` o `qa_approved`, la dependencia antes que su dependiente
  - marcado · test: C2: el ciclo de QA de cada ticket cerrado por el lote lleva la frase literal del PO
  - marcado · test: C3: un ticket SECURITY o con gate humano duro queda en su estado, sin evento `stop` en la delegación, y la salida dice por qué
  - marcado · test: C4: un ticket con ratificación pendiente se omite con su motivo y el lote sigue con los demás
  - marcado · test: C5: un ticket sin `## Implementación` o `## Pruebas` escritas se omite con su motivo y el lote sigue
  - marcado · test: C6: la salida lista cerrados y omitidos y el código de salida es distinto de cero si hubo omitidos
  - marcado · test: C7: `delegation close --id` conserva su comportamiento anterior

## Validación del PO en pantalla

- ninguno
