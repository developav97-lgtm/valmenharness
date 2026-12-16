# Informe de cierre de la feature pruebas-por-equipo

## Tickets (4)

- FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215 — closed
- FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215 — closed
- FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 — closed
- FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 — closed

## REVIEW aprobados por el agente

- FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 · 2026-12-15 · etapa analysis · recibo GR-20261215-FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215-analysis-1 · aprobó el agente: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,9), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: causa_especifica (0,9), nombra_archivos_reales (0,9)
- FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 · 2026-12-16 · etapa analysis · recibo GR-20261215-FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215-analysis-1 · aprobó una persona: develop.av97 (canal cli)
  - motivo: Aprobado por el PO con AskUserQuestion: «Aprobar el análisis (Recomendado)». Proposición en banda: diagnostico_ubica_el_cambio=0,895; ninguna bajo 0,5. La regla de la delegación no aplicó porque un stop de otro ticket da por terminada DEL-20261215-001 (packages/engine/src/delegation.ts:271).
  - en duda: diagnostico_ubica_el_cambio (0,895)

## QA cerrada por comando

- FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan
  - marcado · test: C1: El parser expone el destino declarado en `pruebas`
  - marcado · test: C2: El parser expone los cupos declarados en `pruebas`
  - marcado · test: C3: El parser expone el paralelo declarado en `pruebas`
  - marcado · test: C4: El render del binding conserva el bloque `pruebas`
  - marcado · test: C5: Un destino fuera de `local` o `torre` falla nombrando `pruebas.destino`
  - marcado · test: C6: Un cupo de 0 falla nombrando `pruebas.cupos`
  - marcado · test: C7: Un paralelo no entero falla nombrando `pruebas.paralelo`
  - marcado · test: C8: Una clave desconocida dentro de `pruebas` falla
  - marcado · test: C9: Un binding sin `pruebas` parsea como antes
  - marcado · test: C10: Sin bloque, `resolveMachineTests` da destino `local` con 1 cupo
  - marcado · test: C11: Sin binding, `resolveMachineTests` da los valores por defecto
  - marcado · test: C12: El monorepo compila con `npx tsc`
- FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan
  - marcado · test: C1: Con `cupos: 2` y tres comandos del carril a la vez, dos corren simultáneos y el tercero espera a que se libere un cupo.
  - marcado · test: C2: Con destino `torre`, ningún comando del carril crea ni espera el candado local y `laneWaitMs` es 0.
  - marcado · test: C3: Sin bloque `pruebas` en el binding, el carril admite un solo comando a la vez con el archivo `test-lane.lock`.
  - marcado · test: C4: Un candado huérfano de cualquier cupo se toma sin esperar.
  - marcado · test: C5: El comando del carril recibe `VALMEN_PRUEBAS_DESTINO` y `VALMEN_PRUEBAS_CUPOS` con los valores del binding.
  - marcado · test: C6: `VALMEN_PRUEBAS_PARALELO` llega al comando del carril cuando el binding fija paralelo.
  - marcado · test: C7: Un comando fuera del carril no recibe ninguna variable `VALMEN_PRUEBAS`.
  - marcado · test: C8: `qa-agent` entrega `VALMEN_PRUEBAS_DESTINO` y `VALMEN_PRUEBAS_PARALELO` a un criterio del carril.
  - marcado · test: C9: Con un binding ilegible el carril cae al defecto de un cupo local sin fallar.
  - marcado · test: C10: Las pruebas existentes del carril de un cupo siguen en verde sin editarse.
  - marcado · test: C11: El código compila sin errores de tipos.
- FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan
  - marcado · test: R-TOR-001 (C1): el script de referencia toma un cupo libre con `flock` sobre `$BASE/carril.<n>.lock` y corre el comando
  - marcado · test: R-TOR-001 (C2): con todos los cupos ocupados el script espera e informa «esperó» con los segundos
  - marcado · test: R-TOR-001 (C3): el script usa 2 cupos sin `$BASE/cupos` y los N que declara el archivo cuando existe
  - marcado · test: R-TOR-001 (C4): el cupo queda libre cuando el proceso del comando muere
  - marcado · test: R-TOR-002 (C5): la skill `pruebas-unitarias` documenta que un script con destino remoto lee `VALMEN_PRUEBAS_DESTINO` y que sin ella corre en local
  - marcado · test: R-ERP-001 (C6): la plantilla de configuración carga con el lector de configuración y cada prefijo de `full-suite-commands` está en `test-commands`
  - marcado · test: R-ERP-001 (C7): `qa-agent.env-passthrough` de la plantilla no contiene nombres con forma de secreto
  - marcado · test: R-ERP-001 (C8): los ejemplos de binding por perfil usan las claves `destino`, `cupos` y `paralelo` del bloque `pruebas`
  - marcado · test: R-ERP-001 (C9): `docs/08-ADOPCION.md` trae la sección de pruebas por equipo con los perfiles torre y local
- FEATURE-ENGINE-RECIBO-DESTINO-CUPO-ESPERA-20261215 · ciclo QA-002 · 2026-12-15 · confirmó: corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan
  - marcado · test: C1: con destino local y un cupo tomado, el resultado del comando en el recibo lleva `laneDestination: "local"` y `laneSlot` igual al cupo cuyo candado tomó
  - marcado · test: C2: con destino torre, el resultado lleva `laneDestination: "torre"` y `laneWaitMs: 0`, sin `laneSlot`
  - marcado · test: C3: con la espera agotada, el resultado lleva `laneDestination: "local"` y su `laneWaitMs`, sin `laneSlot`
  - marcado · test: C4: un comando que no es del carril no recibe ninguno de los campos nuevos
  - marcado · test: C5: un recibo anterior sin los campos nuevos se sigue leyendo con `readReceipts`
  - marcado · test: C6: con dos cupos y el primero ocupado, el segundo comando queda con `laneSlot: 2`
  - marcado · test: C7: `valmen test-lane run` mantiene su comportamiento anterior en torre y en local
  - marcado · test: C8: el comportamiento anterior del carril único (espera, huérfano y espera agotada) se mantiene

## Validación del PO en pantalla

- ninguno
