# Verificación — Rendimiento del cierre: una lectura por mutación, cierre en lote y Mission Control que no se cuelga

Feature: `rendimiento-del-cierre` · generado el 2026-12-10 desde el registro de tickets.

Tickets del grafo: 6 · cerrados: 6 · pendientes: 0.

## Tickets

### IMPROVEMENT-ENGINE-LECTURA-UNICA-MUTACION-20261210 — Una mutación lee el registro una vez para validar y reescribir el índice

- Estado: closed · QA: approved
- Cierre técnico: findTicketSilently usa statSync; finalizeMutation reutiliza la lista de allDocuments para validar y escribir el índice; refreshIndex recibe el conjunto de ids
- Cierre funcional: Una escritura del motor lee el registro una sola vez: cerrar y mover tickets deja de tardar segundos por paso
- Evidencia:
  - automated-test: npx vitest run tests/mutacion-lectura-unica.test.ts tests/registro-lectura-unica.test.ts tests/transitions.test.ts tests/referencia-registro.test.ts tests/cierre-honesto.test.ts

### IMPROVEMENT-GATE-RECIBO-COLA-SALIDA-LIMPIA-20261210 — El recibo guarda la cola de salida sin secuencias de terminal ni progreso

- Estado: closed · QA: approved
- Cierre técnico: limpiarSalida quita CSI/OSC, normaliza CRLF y reduce cada línea a su último CR; tailOf limpia y luego recorta; hash y bytes siguen sobre la salida original
- Cierre funcional: La cola de salida del recibo se lee sin secuencias de terminal ni barras de progreso
- Evidencia:
  - automated-test: npx vitest run tests/recibo-cola-limpia.test.ts tests/comando-fallo-entorno.test.ts

### IMPROVEMENT-SERVER-VIGILANTE-LECTURAS-EN-CACHE-20261210 — El vigilante ignora lock y temporales, agrupa avisos y sirve lecturas en caché

- Estado: closed · QA: approved
- Cierre técnico: El vigilante ignora .valmen.lock y temporales y agrupa avisos; las lecturas del registro se sirven de una copia que se invalida por mtime
- Cierre funcional: Mission Control sigue respondiendo mientras un agente escribe en el registro
- Evidencia:
  - automated-test: npx vitest run tests/vigilante-avisos.test.ts tests/lectura-registro-en-cache.test.ts tests/tickets-parseo-memo.test.ts; npx tsc --noEmit -p tsconfig.json

### IMPROVEMENT-SERVER-GATE-FUERA-DEL-HILO-20261210 — Los gates lanzados desde la interfaz corren sin bloquear las consultas

- Estado: closed · QA: approved
- Cierre técnico: runTicketGate corre en un worker_threads (gate-worker.ts) con guarda 409 por ticket y gate; con dependencias inyectadas sigue en proceso
- Cierre funcional: Un gate lanzado desde la interfaz ya no congela las demás consultas de Mission Control
- Evidencia:
  - automated-test: npx vitest run tests/gate-fuera-del-hilo.test.ts tests/gate-view.test.ts

### IMPROVEMENT-WEB-REFRESCOS-AGRUPADOS-20261210 — La interfaz agrupa los refrescos y no refresca una pestaña oculta

- Estado: closed · QA: approved
- Cierre técnico: programarRefrescoPorEvento agrupa los avisos en una ventana de 300 ms por ronda y difiere el refresco mientras la pestaña está oculta, con un oyente visibilitychange
- Cierre funcional: Mission Control lanza una sola ronda de consultas por ráfaga de avisos y no consulta desde una pestaña oculta
- Evidencia:
  - automated-test: npx vitest run tests/refrescos-agrupados.test.ts tests/interfaz-ejecutable.test.ts tests/reconexion-mc.test.ts

### FEATURE-CLI-CIERRE-LOTE-FEATURE-20261210 — valmen delegation close cierra en lote los tickets de una feature

- Estado: closed · QA: approved
- Cierre técnico: delegation close --feature recorre en orden del grafo los tickets que esperan al PO con closeFeatureBatch, omite gates humanos duros antes de llamar a closeDelegated y deriva los resúmenes de Implementación y Pruebas
- Cierre funcional: El PO cierra con un comando y su frase los tickets de una feature que esperan su decisión; SECURITY, despliegue y BLOCK quedan fuera
- Evidencia:
  - automated-test: npx vitest run tests/delegation-cierre-lote.test.ts tests/delegation.test.ts

## Pendiente del PO

Nada: todos los tickets están cerrados.
