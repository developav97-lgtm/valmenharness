---
schema_version: 2
id: pruebas-por-equipo
title: Pruebas por equipo: cada máquina declara dónde corre las pruebas y con cuántos cupos
state: decomposed
created: 2026-12-15
updated: 2026-12-15
owner: develop.av97
---

# Pruebas por equipo: cada máquina declara dónde corre las pruebas y con cuántos cupos

## Problema

Con la unificación de repositorios en SaiopenERP y el trabajo multi-desarrollador, el PO pidió
revisar cada cuánto, cuáles y cómo se corren las pruebas, porque «yo tengo la torre y ahí corro
las pruebas». Al revisar la solución aclaró: él corre las pruebas en TORRE-LAB; sus compañeros
tienen «computadores muy similares» a su Mac y «sí correrían las pruebas entonces en su equipo»;
la torre debería tener «holgura o ser libre con n cupos», y el carril y los cupos existen «para
mantener la eficiencia» de cada computador. Pidió «la solución que nos sirva tanto a mí para
SaiOpenCloud y para el ERP, como a mis compañeros para el ERP también».

Medido en SaiOpenCloud del 2026-11-15 al 2026-12-15
(`docs/revision-pruebas-multidesarrollador-20261215.md`):

- **13,3 h esperando el carril**, frente a 16,7 h corriendo comandos de `qa-mechanical`. Las
  repeticiones reales fueron 0,8 h.
- **El candado está en el equipo que no corre las pruebas.** Vive en
  `<home>/.valmen/test-lane.lock` del Mac, con un solo cupo (`packages/engine/src/test-lane.ts:4-8`).
  Las pruebas pesadas corren en TORRE-LAB (`PRUEBAS_PARALELO=6`, una base por corrida). Así, los
  subagentes del PO hacen fila aunque la torre tenga cupo, y la torre no ordena a quienes llegan
  de varias máquinas: solo serializa la construcción de imágenes y de `node_modules`
  (`.valmen/scripts/pruebas-torre-remoto.sh:36-69` de SaiOpenCloud).
- **El destino se decide por sistema operativo.** `pruebas-backend.sh:22-25` de SaiOpenCloud manda
  a la torre todo lo que corre en un Mac salvo `SAIOPEN_PRUEBAS_EN_MAC=1`. En el ERP, un compañero
  con Mac terminaría en la torre sin quererlo.
- **El cupo es uno y es del proyecto.** `test-lane` en `.valmen/config.yaml` dice qué comandos son
  pesados, pero no cuántos caben a la vez ni dónde: eso depende de cada máquina, y el config se
  versiona y lo comparten todos.

## Objetivo

Que cada desarrollador declare, en su máquina y sin versionarlo, dónde corren sus pruebas pesadas
(la torre o su equipo), con cuántos cupos y con qué paralelo. Que la fila se haga donde corren las
pruebas:

- en local, en el equipo y con los cupos que ese equipo aguanta;
- en la torre, en la torre, con N cupos compartidos por todos los que la usan y sin frenar al Mac.

La misma solución sirve al PO en SaiOpenCloud y en el ERP, y a sus compañeros en el ERP.

## Alcance

- Dentro:
  - Destino (`torre` o `local`), cupos y paralelo de las pruebas por proyecto en
    `~/.valmen/bindings.local.yaml`. Sin declaración: local, 1 cupo.
  - Carril con N cupos en vez de uno. En local, el candado sigue en la máquina, con los cupos del
    binding. Con destino torre, el motor no toma el candado local: la fila la hace la torre.
  - Contrato con los scripts del proyecto: el motor les pasa el destino, los cupos y el paralelo,
    y los scripts eligen el destino por eso y no por el sistema operativo.
  - Candado de N cupos en la torre, compartido por todas las máquinas que le envían pruebas.
  - El recibo guarda el destino, el cupo usado y la espera, para medir.
  - Plantilla de la configuración de pruebas para SaiopenERP.
- Fuera:
  - Que `qa-agent` reutilice el `qa-mechanical` aprobado del mismo árbol.
  - Un solo envío del árbol a la torre por corrida del gate.
  - La adopción completa del harness en SaiopenERP.

## Restricciones

- `@valmen/core` no toca la red: el candado de la torre vive en los scripts que corren allá, no
  en el motor.
- Un proyecto sin binding nuevo se comporta como hoy en local: un cupo, el mismo archivo de candado.
- El binding guarda nombres y números de la máquina, nunca un secreto; la dirección de la torre
  sigue en las variables que ya nombra `qa-agent.env-passthrough`.
- Ninguna prueba existente se edita para que pase; los registros append-only se leen igual.

## Supuestos y decisiones pendientes

- **¿Dónde viven los tickets de los scripts de SaiOpenCloud?** Decidido por el agente, lo
  conservador: el harness entrega el contrato y un script de referencia del candado de N cupos;
  la adaptación de `pruebas-torre*.sh` y `pruebas-backend.sh` va como ticket en el registro de
  SaiOpenCloud, como se hizo con `pruebas-livianas`. Se revierte moviendo ese requisito a un
  ticket de esta feature.
- **¿Cuántos cupos en la torre por defecto?** Lo conservador: 2. Lo declara la torre, no el Mac,
  y se ajusta con la medición del recibo.
- **¿Qué cuenta como un cupo?** Un comando del carril, sea un criterio o la suite. El paralelo
  interno de ese comando (`PRUEBAS_PARALELO`) es aparte y también sale del binding.

## Artefactos

- `spec/<dominio>/spec.md` — requisitos RFC 2119 y escenarios.
- `design.md` — alternativas y decisión técnica.
- `tickets.yaml` — el grafo: sprints, cobertura y huecos.
- `verify.md` — la evidencia, al completar.
