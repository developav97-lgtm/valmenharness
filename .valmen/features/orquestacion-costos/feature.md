---
schema_version: 2
id: orquestacion-costos
title: Costos de la corrida: contexto base liviano, caché, modelo por rol, dependencia integrada y cupo que se libera solo
state: decomposed
created: 2026-11-29
updated: 2026-11-29
---

# Costos de la corrida: contexto base liviano, caché, modelo por rol, dependencia integrada y cupo que se libera solo

## Problema

Cada sesión de SaiOpenCloud arranca con unos 60 k tokens fijos: 29 k de archivos de memoria
(CLAUDE.md de ValMenTech, el AGENTS.md generado y un MEMORY.md con más de 100 entradas largas) y
unos 36 k de herramientas MCP y del sistema; los subagentes cargan casi lo mismo. El brief del
subagente no tiene un prefijo estable que la caché reutilice entre subagentes del mismo tramo, y el
modelo del orquestador no está fijado por rol. De la revisión de octubre siguen abiertas la
propuesta 2 (contexto base liviano), la 6 (dependencia cumplida con «entregado e integrado») y la 8
(cupo que se libera solo). Fuente: `docs/propuesta-orquestacion-tramos-20261129.md` A4–A6, A8 y A9,
y `docs/revision-corridas-saiopencloud-20261026-1101.md`, propuestas 2, 6 y 8.

Base que ya existe y no se rehace: la dependencia entregada e integrada en la delegación y la ola
(`packages/engine/src/dependencias.ts`, FEATURE-ENGINE-DELEGACION-DEPENDENCIA-INTEGRADA-20261113),
el modelo por tipo de ticket en el routing (FEATURE-CORE-ROUTING-MODELO-POR-TIPO-20261113) y la
recuperación de reservas huérfanas por actividad (`reconcileMachineCapacity`,
`packages/engine/src/machine-capacity.ts:164`). El hueco visto el 2026-11-29: las reservas de
worktree (`attemptId: "worktree"`) guardan el pid del comando que las creó, que muere enseguida, y
no tienen actividad; nunca se recuperan y tampoco se pueden recuperar por pid.

## Objetivo

Bajar el contexto fijo de un subagente de unos 60 k a unos 25 k tokens, que los subagentes del
mismo tramo reutilicen la caché del brief, que cada rol corra en el modelo que le toca, que el
tramo siguiente no espere a las pruebas del PO, y que el cupo de la máquina no quede tomado por
reservas muertas.

## Alcance

- Dentro:
  - `valmen sync` genera un AGENTS corto para subagentes y un perfil de subagente sin
    herramientas de navegador, computer-use ni `ccd_*`.
  - `valmen contexto` mide el contexto fijo por archivo y revisa el índice de memoria; con
    `--aplicar` acorta el índice y archiva (mueve, no borra) las memorias de corridas cerradas.
  - El brief arranca con un prefijo estable y deja al final lo propio del ticket; la skill manda
    esperar notificaciones en lugar de consultar en bucle.
  - Rol `orchestrator` en Sonnet 5.5 y Opus 5.5 solo para análisis de SYNC o SECURITY y revisión
    final, decidido en `routing.yaml` y citado en el brief.
  - Dependencia «entregada e integrada» también en el plan de tramos y el brief del tramo.
  - Reservas de worktree que se liberan cuando su worktree ya no existe o su rama quedó integrada.
- Fuera:
  - Aplicar la consolidación al MEMORY.md de SaiOpenCloud: la corre el PO o una sesión de ese
    proyecto con `valmen contexto --aplicar`, después de esta feature.
  - Cambiar `routing.yaml` de SaiOpenCloud: va en su registro.
  - Plan de tramos, relevo y vista (features `orquestacion-tramos` y `vista-corrida`).

## Restricciones

- Depende de `orquestacion-tramos` (plan de tramos y brief del tramo).
- `valmen contexto --aplicar` nunca borra una memoria: la mueve a un archivo con su ruta original
  anotada, y antes muestra la vista previa.
- Una reserva con proceso vivo o con worktree existente y sin integrar nunca se libera.
- `@valmen/core` no toca la red y solo `fs.ts` toca el disco.

## Supuestos y decisiones pendientes

- ¿Cuándo se considera «cerrada» la corrida de una memoria? Conservador: cuando la memoria nombra
  una feature en `complete` o una jornada cerrada del registro; ante la duda, se conserva.
- ¿El perfil de subagente se usa por defecto? Sí en los briefs que genera el harness; el proyecto
  puede desactivarlo en `config.yaml`.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.