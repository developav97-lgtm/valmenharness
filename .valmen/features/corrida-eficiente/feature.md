---
schema_version: 2
id: corrida-eficiente
title: Corridas orquestadas más baratas, sin trámite y que aguantan un corte
state: decomposed
created: 2026-11-01
updated: 2026-11-01
---

# Corridas orquestadas más baratas, sin trámite y que aguantan un corte

## Problema

La segunda revisión semanal (`assets/revision-corridas-saiopencloud-20261026-1101.md`) midió las
cuatro corridas orquestadas de SaiOpenCloud del 26 de octubre al 1 de noviembre de 2026. El PO pidió
revisar «tiempos, rendimiento, si estamos perdiendo tiempos o que optimizar, también el tema de
consumo si estamos gastando demasiados tokens y en qué», porque «hay una corrida que quedó pendiente
porque se acabó la sesión de la semana», y recordó que «la idea es ir evolucionando el harness».

- **Consumo.** Unos 4.346 M tokens en tres días (unos 7.600 USD a precio de API, estimación), el 97 %
  en Opus. El límite semanal llegó el miércoles a las 19:44. La mitad del gasto de los subagentes es
  la implementación en Opus: el orquestador retoma con `SendMessage` al subagente del análisis en vez
  de abrir uno Sonnet nuevo, y la skill 1.5.0 llevó el modelo por fase a una referencia
  (`skills/corrida-orquestada/SKILL.md:14`). Cada subagente arranca con unos 80 k tokens:
  `CLAUDE.md` de SaiOpenCloud importa `@AGENTS.md` dos veces (líneas 8 y 29; el bloque gestionado
  lo agrega `packages/adapter/src/claude-code.ts:297`). Hubo 426 `valmen --help` y el ticket se
  releyó unas 18 veces por subagente.
- **Trámite.** `plan` dio 66 REVIEW en 101 corridas, y el orquestador firmó 54 de 55 con
  `gate-decide` y un texto fijo, sin motivo por proposición.
- **Esperas.** Una dependencia se cuenta distinto según el módulo: la ola acepta un ticket entregado
  (`packages/engine/src/journey-wave.ts:30`) y la selección exige `closed`
  (`packages/engine/src/journey-selection.ts:186`). En documentos, 19 tickets que esperan al PO
  frenan a 18.
- **Re-trabajo visual.** El PO encontró 8 de 23 puntos en tema claro y a 390 px después del E2E del
  agente, y la evidencia `x-e2e` de estilo era la misma copiada en los 16 tickets.
- **Corte.** JOR-20261028 se cortó y dejó trabajo sin commitear en dos worktrees, el registro
  desalineado, la jornada sin parte y dos delegaciones abiertas. Ninguna de las 6 delegaciones de la
  semana se cerró, y el orquestador corrió `valmen cleanup --confirm`, que es de la persona.
- **Medición.** `## Consumo de IA` registra el 9 % de lo medido, con 57 entradas `manual:`.
- **Tamaño.** 61 de 67 entregas pasan las 600 líneas (mediana 1.300), contra un techo de 900 al
  descomponer (`packages/engine/src/tope-descomposicion.ts:18`).

## Objetivo

Que una corrida orquestada gaste cerca de la mitad de tokens con el mismo resultado; que no convierta
una aprobación en trámite; que los tickets no esperen a la persona sin necesidad; que el E2E vea lo
visual antes que el PO; que un corte no deje limbo y se retome con un paso; y que el consumo
registrado sea el medido.

## Alcance

- Dentro:
  - Subagentes por fase con el modelo del brief, implementación en un subagente nuevo, base de
    contexto sin duplicados y verificación en navegador delegada.
  - Menos ceremonia del CLI: lectura de una sección del ticket, comandos exactos en el brief y un
    paso compuesto por fase.
  - Relevo del orquestador antes de que su contexto crezca sin control.
  - `gate-decide` con motivo por proposición y calibración de `plan` contra recibos reales.
  - Una sola regla de dependencia cumplida en ola, selección y delegación.
  - E2E visual por ticket de pantalla.
  - Resistencia al corte: WIP por fase, cierre de delegaciones, sección de retomar y `cleanup
    --confirm` negado a un agente.
  - Consumo medido desde las transcripciones de los subagentes.
  - Un solo tope de tamaño leído de la configuración.
- Fuera:
  - Retomar JOR-20261028: se hace con el harness ya optimizado, en su propia corrida.
  - Cambiar la autoridad de aprobación: SECURITY, despliegue, migraciones y BLOCK siguen siendo de
    una persona.
  - Push, despliegues o cambios de credenciales.

## Restricciones

- Los registros append-only se siguen leyendo igual; lo nuevo se añade.
- Ninguna prueba existente se edita para que pase.
- Las estimaciones de ahorro se verifican midiendo la primera corrida después de la feature.

## Supuestos y decisiones pendientes

- ¿Cuál es el tope de tamaño único (R-TAM-001)? Hoy conviven 600 al entregar y 900 al descomponer, y
  la mediana real es 1.300. Bajarlo multiplica tickets (cada uno cuesta unos 300 k tokens fijos) y
  subirlo agranda la revisión. Conservador mientras no se decida: 900 en los dos, el techo vigente al
  descomponer.
- ¿Basta «entregado e integrado en la rama base» para que un dependiente empiece (R-DEP-001), aunque
  la persona aún no haya probado la dependencia? Conservador: sí para empezar, pero un dependiente no
  se cierra antes que su dependencia (R-DEP-002), así un defecto encontrado por la persona se
  corrige antes de cerrar la cadena.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
- `assets/revision-corridas-saiopencloud-20261026-1101.md` — la revisión que origina la feature.
