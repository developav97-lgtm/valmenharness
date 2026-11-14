---
schema_version: 2
id: corrida-liviana
title: Corrida liviana: carril único de pruebas, menos espera, modelo por tipo de ticket y contexto contenido
state: decomposed
created: 2026-11-13
updated: 2026-11-13
---

# Corrida liviana: carril único de pruebas, menos espera, modelo por tipo de ticket y contexto contenido

## Problema

El PO pidió el 2026-11-13 una revisión del harness «para impulsar la calidad, velocidad,
confiabilidad, seguridad y economia de tokens», porque «hay momentos en lo que mi computador que al
limite, o se demora casi una hora corriendo una regresión», y preguntó si convenía usar subagentes
«no paralelos si no individual o como distribuir el trabajo y no gastemos tiempo ni tokens». Medido
en las corridas de SaiOpenCloud del 2 al 13 de noviembre de 2026 (transcripciones, recibos y
eventos de los tickets):

- **Espera.** De 2.185 h de reloj en 94 tickets cerrados, el 89,5 % es `awaiting_user_tests` y
  ratificación. La máquina tarda 32 min de mediana por ticket y la prueba del PO 4,3 h. 13 de los
  17 altos de delegación fueron por «dependencias no cerradas».
- **Tokens.** 9.042 M, el 98 % lectura de caché y el 87 % en Opus. Cada subagente arranca en unos
  86 k y crece hasta 270–550 k sin compactar; el orquestador llegó a 990 k y 17 de 21 sesiones
  principales corrieron en Opus aunque el routing pide Sonnet. Las pantallas son lo más caro: 2 a 4
  subagentes extra de «Corregir / Rehacer» por ticket.
- **Máquina.** 8 núcleos y 8 GB. 104 comandos de `qa-mechanical` fallaron por el ambiente (49 por
  red de Docker, 37 por «could not translate host name db»). El candado de Docker que serializa
  las pruebas es una convención de la skill, no del motor. Quedaron 6 worktrees huérfanos (6,9 GB).
- **Ceremonia.** Al menos 705 `valmen … --help`; 12 corridas de `analysis` y 15 de `plan` sobre el
  mismo `stateHash`.
- **Medición.** `fases.jsonl` tiene 46 filas del período, todas `analysis` o `plan`, con
  `duracionMs: 0` (`packages/cli/src/commands.ts:3921`) y ninguna de implementación; 109 entradas
  de consumo siguen en `manual:` aunque existe `add-ai-usage --transcript`.

## Objetivo

Que una corrida orquestada escriba en paralelo y pruebe por un solo carril, no espere al PO más de
lo necesario, gaste Opus solo donde el tipo de ticket lo pide, contenga el contexto de cada sesión
y deje medido lo que hizo.

## Alcance

- Dentro:
  - Carril único de pruebas impuesto por el motor, y tope de subagentes simultáneos del proyecto.
  - Un fallo de ambiente se reintenta una vez antes de dejar el gate en REVIEW.
  - La delegación no se detiene por una dependencia entregada e integrada.
  - Un guion único de pruebas del PO por sprint.
  - Modelo por tipo de ticket, implementación en subagente nuevo y aviso del modelo del
    orquestador.
  - Brief con presupuesto de contexto, tabla de comandos y relevo.
  - Verificador de pantallas antes de entregar.
  - `analysis` y `plan` no repiten una corrida sobre el mismo estado.
  - Duración real por fase, consumo leído de la transcripción y limpieza reportada al cerrar la
    delegación.
- Fuera:
  - Lo que vive en SaiOpenCloud: CI en GitHub Actions, postgres y redis compartidos con plantilla
    migrada, las 35 fallas de la línea base y el cambio de su `routing.yaml`. Va en una feature de
    su registro, después de esta (decisión del PO del 2026-11-13: «Harness y luego SaiOpenCloud»).
  - Los umbrales y la banda de las compuertas: FEATURE-GATE-POLITICA-BANDA-REVIEW-20261010 sigue
    aplazada y la decide una persona.
  - Las 4 aprobaciones falsas críticas de `qa-mechanical`: necesitan su propio diagnóstico.

## Restricciones

- `@valmen/core` no toca la red y solo `fs.ts` toca el disco.
- Ningún cambio amplía la autoridad de una compuerta ni de una autorización.
- Los registros append-only se leen igual; ninguna prueba existente se edita para que pase.
- Lo que hoy es convención de la skill y pasa al motor conserva el comportamiento por defecto de
  un proyecto que no lo configura.

## Supuestos y decisiones pendientes

- ¿Cuál es el tope de subagentes por defecto? Conservador: el que ya declara el proyecto; sin
  declaración, 2 cuando la máquina tiene menos de 16 GB y 3 en adelante.
- ¿Qué tipos piden Opus en implementación? Conservador: SYNC y SECURITY; el resto, el modelo del
  rol `agent-implementation` del perfil vigente. El proyecto lo sobrescribe en su routing.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.