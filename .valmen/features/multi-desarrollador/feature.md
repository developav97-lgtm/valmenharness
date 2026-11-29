---
schema_version: 2
id: multi-desarrollador
title: Varias personas en un monorepo: dueño por feature y ticket, whoami, rama por feature con PR a dev e IDs que no chocan
state: decomposed
created: 2026-11-29
updated: 2026-11-29
---

# Varias personas en un monorepo: dueño por feature y ticket, whoami, rama por feature con PR a dev e IDs que no chocan

## Problema

El harness supone una sola persona. No hay dueño en tickets ni en features, ni un mapa de módulo a
persona; las autorizaciones y ratificaciones se atribuyen a «PO» (`packages/engine/src/delegation.ts:140`).
Los contadores se numeran en cada máquina: `AP-NNN` (`packages/engine/src/memory.ts:417`) y
`JOR-AAAAMMDD` (`packages/engine/src/journey-advance.ts:88-106`), así que dos personas generan el
mismo id. El índice de tickets (`<registro>/index.md`, `packages/engine/src/discovery.ts:389`) se
regenera entero y choca en cada merge. La integración hace merge a la rama base local
(`packages/engine/src/worktree-integrar.ts`, `rama-base.ts`), una sola para todo el proyecto. Tres
personas van a trabajar en SaiopenERP, que el PO decidió el 2026-11-29 unificar en un monorepo en
GitHub (`BackEnd/`, `FrontEnd/`, `WebSocket/`, igual que SaiOpenCloud), así que no hace falta
soporte para varios repositorios. Fuente: `docs/propuesta-orquestacion-tramos-20261129.md`, sección C.

## Objetivo

Que tres personas trabajen el mismo monorepo con el harness sin pisarse: cada feature y ticket
tiene dueño, cada persona trabaja en la rama de su feature y llega a `dev` por PR en GitHub, los
ids no chocan entre máquinas y los registros se unen solos en el merge.

## Alcance

- Dentro:
  - Campo `owner` en features y tickets; mapa `modules: {<módulo>: <persona>}` en `config.yaml`.
  - `valmen whoami` desde la configuración de git; autorizaciones, decisiones y ratificaciones
    atribuidas a esa persona.
  - Rama de integración por feature `feature/<persona>/<feature>`: los worktrees de ticket se
    integran a ella, y `base-branch` pasa a ser por feature.
  - Preparar el PR de la rama de la feature a `dev` en GitHub (comando y descripción listos).
  - IDs con la persona: `AP-<persona>-NNN` y `JOR-AAAAMMDD-<persona>` (decisión del PO del
    2026-11-29); los existentes no se renumeran.
  - `index.md` deja de versionarse: se genera y va a `.gitignore` (decisión del PO del 2026-11-29).
  - `merge=union` en `.gitattributes` para los JSONL append-only sin cursor que falten.
- Fuera:
  - Unificar los tres repositorios de Bitbucket en el monorepo conservando el historial: paso
    previo fuera del harness.
  - Soporte para varios repositorios y un lock remoto: con dueño por módulo no hace falta; el cupo
    sigue siendo por máquina.
  - Crear o hacer push del PR solo: lo hace la persona.

## Restricciones

- Un proyecto sin `owner` ni `modules` sigue igual que hoy: dueño vacío, rama base de
  `config.yaml`, ids sin persona solo si no hay identidad.
- Los registros append-only no se reescriben: los ids y actores ya escritos se leen igual.
- Nunca `git push` ni creación de PR sin la persona; nunca force-push.

## Supuestos y decisiones pendientes

- ¿Qué slug de persona? Conservador: la parte local del `user.email` de git en minúsculas, o
  `user.name` normalizado si no hay correo; `config.yaml` puede fijarlo en `people:`.
- ¿Un registro con cursor (`events.jsonl`) se une con `merge=union`? No: lo sigue uniendo el
  integrador con `unirRegistro` (`packages/engine/src/worktree-registros.ts`), como dice el
  comentario de `.gitattributes`.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.