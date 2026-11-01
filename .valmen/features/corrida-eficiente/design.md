# Diseño — corrida-eficiente

## D1. Cómo se asegura el modelo por fase

- **A) Solo la skill.** Es lo que hay hoy (en una referencia), y no se cumplió: todos los subagentes
  fueron Opus.
- **B) Skill en el cuerpo y brief que lo declara como subagente nuevo.** El brief de implementación es
  el traspaso explícito; el orquestador no tiene motivo para retomar al del análisis.
- **C) Que el motor detecte la reutilización.** No ve las sesiones del cliente; costaría leer
  transcripciones en cada transición.
- **Elegida: B.** La primera corrida después de la feature se mide (tokens por fase y modelo) para
  confirmar el ahorro; si no baja, se vuelve sobre C.

## D2. El paso compuesto del CLI

- **A) Un comando nuevo por fase.**
- **B) Reutilizar `delegation advance`**, que ya corre `analysis` y `plan` y aprueba citando la
  delegación, y ampliarlo o documentarlo en el brief.
- **Elegida: la decide el análisis de su ticket** con el código a la vista; la spec pide el
  comportamiento y que no haya dos comandos para lo mismo.

## D3. La regla de dependencia

- Una sola función en el motor, usada por la ola, la selección y la delegación. «Integrada en la rama
  base» se comprueba con git (la rama del ticket es ancestro de la base, o el ticket no tiene rama
  viva). El cierre exige la dependencia `closed`, así la persona sigue teniendo la última palabra
  sobre la cadena.

## D4. E2E visual configurable

- La lista de rutas de interfaz es del proyecto (`e2e-visual-paths`), no del motor: el harness no
  sabe dónde está el front de cada proyecto. Sin la clave, nada cambia.

## D5. Lo que se mide después

La feature se da por buena cuando la primera corrida orquestada posterior, medida con los mismos
scripts de la revisión, gasta al menos un 35 % menos de tokens por ticket y no tiene REVIEW de `plan`
firmados con texto fijo.
