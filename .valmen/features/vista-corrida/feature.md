---
schema_version: 2
id: vista-corrida
title: Vista de la corrida: resumen por feature, vista para el celular y acceso remoto por Tailscale
state: decomposed
created: 2026-11-29
updated: 2026-11-29
---

# Vista de la corrida: resumen por feature, vista para el celular y acceso remoto por Tailscale

## Problema

Mission Control no responde a «cómo va la corrida». Agentes (`packages/server/web/index.html`,
`/api/corrida/agentes`) muestra la escena, los agentes vivos, la cola y los entregados; Features
muestra el avance por feature; Inicio (`packages/server/src/inicio.ts`) muestra lo que espera al
PO. Nada junta las tres cosas, y en el celular el menú lateral se apila encima del contenido
(`index.html:499-522`). Además, ValmenServices arranca `valmen serve` solo en `127.0.0.1`
(`app/Sources/Models.swift:47-48`) y su panel dice «SOLO LOCAL» (`app/Sources/WebPanel.swift:68`),
así que el PO no puede mirar la corrida desde el iPad o el celular. El PO eligió el 2026-11-29
Mission Control con Tailscale, no un artefacto de Claude: un artefacto no lee el servidor local en
vivo. Fuente: `docs/propuesta-orquestacion-tramos-20261129.md`, sección B.

## Objetivo

Que el PO vea desde el celular o el iPad, por Tailscale, en una sola pantalla, cada feature en
curso con su tramo, sus sesiones vivas, sus contadores de tickets, lo que espera su decisión y el
consumo, sin tocar nada desde allí sin token.

## Alcance

- Dentro:
  - `GET /api/corrida/resumen`: junta jornadas, delegaciones, agentes, features, el plan de tramos
    (`.valmen/journeys/<JOR>/tramos.json`) y el consumo del tramo.
  - Vista «Corrida» pensada primero para el celular: tarjeta por feature, contadores, barra de
    tramos, «Espera tu decisión», barra de navegación inferior en pantallas angostas.
  - Opción «Acceso remoto» en ValmenServices que arranca `valmen serve --host <IP de Tailscale>`.
- Fuera:
  - Cambiar la escena de Agentes (queda como vista secundaria) o el detalle por ticket de Features.
  - Un artefacto de Claude para operar (sirve para el informe a gerencia, no para esto).
  - Abrir el servidor a otra red que no sea la IP de Tailscale.

## Restricciones

- Depende de `orquestacion-tramos` (plan de tramos y consumo del tramo); sin plan de tramos, el
  resumen trata la jornada como un solo tramo.
- El servidor abierto a la red sigue con lectura sin token y escritura con token
  (`packages/server/src/server.ts`, R-CTRL-003). Nada amplía eso.
- Colores con tokens del tema (`revisar_presentacion`); validación en tema claro, oscuro y 390 px.
- ValmenServices (`/Users/juanandrade/Desktop/ValMenTech/00-Operacion/valmen-services/app`) no es
  un repositorio git: su cambio se hace en esa carpeta, se verifica con `xcodebuild build` y no se
  integra por worktree.

## Supuestos y decisiones pendientes

- ¿De dónde sale el token en acceso remoto? Conservador: de `VALMEN_TOKEN` si la persona lo
  configuró; si no, el servidor genera uno y ValmenServices lo muestra una vez en su panel. Ni la
  app ni el harness lo guardan en disco.
- ¿Qué pasa si Tailscale no está conectado? La opción queda deshabilitada con el motivo y el
  servicio sigue en `127.0.0.1`.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.