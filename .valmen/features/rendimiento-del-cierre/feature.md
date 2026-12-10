---
schema_version: 2
id: rendimiento-del-cierre
title: Rendimiento del cierre: una lectura por mutación, cierre en lote y Mission Control que no se cuelga
state: decomposed
created: 2026-12-10
updated: 2026-12-10
---

# Rendimiento del cierre: una lectura por mutación, cierre en lote y Mission Control que no se cuelga

## Problema

El PO lo dijo el 2026-12-10: «siento que se demora muchisimo cerrando […] cuando le digo que listo que
puede cerrar se demora una eternidad pasando QA y de estados hasta que cierra», y «mientras se esta como
editando tickets o cosas el servidor del mision control como que se queda en no responde».

Medido en SaiOpenCloud (1.030 tickets): el cierre del 2026-12-10 tomó unos 60 minutos para 32 tickets,
370 eventos en serie, sin un solo recibo de compuerta en esa ventana —no se repiten pruebas—. Cada
escritura del motor tarda unos 4 s contra 0,2 s de una lectura: `finalizeMutation` valida el registro
entero, y `findTicketSilently` (`packages/engine/src/mutate.ts:117`) vuelve a listar y leer todos los
tickets por cada referencia a otro ticket; `refreshIndex` lo relee otra vez. El cierre de un ticket son
unas 11 escrituras y no hay un comando que cierre una feature completa.

Mission Control: cada escritura crea y borra `.valmen.lock` dentro del directorio vigilado y reescribe
el índice; por cada aviso, cada pestaña lanza cuatro consultas que releen de forma síncrona todos los
tickets y recibos (`packages/server/src/server.ts:514`), y un gate lanzado desde la interfaz corre con
`spawnSync` en el hilo del servidor.

## Objetivo

Que una escritura del motor cueste lo que una lectura del registro, que el PO cierre una feature
entera con una frase y un comando, y que Mission Control siga respondiendo mientras un agente escribe.
Sin piezas nuevas: se reutiliza la cadena de cierre y la validación que ya existen.

## Alcance

- Dentro:
  - Una sola lectura del registro por mutación, compartida por la validación y el índice.
  - Cierre en lote de los tickets de una feature que esperan al PO, con su frase literal.
  - El vigilante del servidor ignora el lock y los temporales; las lecturas se guardan hasta que algo
    cambie en disco; el front agrupa los refrescos.
  - Los gates lanzados desde la interfaz corren fuera del hilo del servidor.
  - La cola de salida que guardan los recibos va sin secuencias de terminal ni barras de progreso.
- Fuera:
  - Instalar el harness en sesiones de nube y la verificación de pantalla con Playwright: el PO los
    dejó para después.
  - Cambiar qué exige cada transición o qué decide una persona.

## Restricciones

- Sin dependencias nuevas; `@valmen/core` no toca la red y solo `fs.ts` toca el disco.
- La validación no se relaja: los mismos registros inválidos se siguen rechazando.
- SECURITY, despliegue y un BLOCK siguen siendo de una persona; el lote no los cierra.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
