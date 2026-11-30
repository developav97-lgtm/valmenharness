# Un subagente por fase

Detalle de «Lanzar los subagentes» y «Cerrar» en `SKILL.md`. Cada fase corre en un subagente con el modelo que su brief declara; el orquestador no hereda la conversación de ninguno.

## La implementación, en un subagente nuevo

Con el plan aprobado, el orquestador escribe el brief de la fase de implementación con `valmen journey brief --id <ID> --cliente <c> --out <ruta>`, para que el brief declare el alias de subagente de esa fase. El brief dice que es un subagente **nuevo**, sin la conversación del análisis ni del plan, y su texto es el único traspaso: dale la ruta y la orden de leerlo entero.

- Nunca retomes con `SendMessage` al subagente del análisis o del plan para implementar: arrastra su contexto y el modelo de su fase, y el costo se paga dos veces.
- Si el brief nombra «Tipo de subagente: valmen-subagente», lanza el subagente con ese `subagent_type` y el alias de la fase: el tipo lo deja sin navegador, control del escritorio, herramientas `ccd_*`, `Agent` ni conectores. No es un sandbox: `Bash` y `Write`/`Edit` conservan su alcance. `subagent-profile: off` en `config.yaml` lo desactiva.
- Si el brief no declara alias, la fase usa el modelo de la sesión; se dice en el parte.

## El cierre de análisis y plan

El subagente cierra cada fase con `valmen delegation advance --id <ID> --phase analysis` o `--phase plan`. Los comandos de la fase, con el ticket puesto, ya vienen en su brief: no los copies a otro lugar.

## Leer el plan sin leer el ticket

Para revisar un plan o armar el brief de la implementación, el orquestador lee `valmen show <ID> --section Plan` y no el ticket entero.

## La verificación en el navegador

El E2E de la feature (`referencias/cierre.md` §1) y el E2E visual (§2) los navega un subagente Sonnet **sin tipo** (necesita el navegador, que `valmen-subagente` no tiene), con un brief de verificación escrito por el orquestador en un archivo. El brief lleva:

- el ambiente de pruebas y su dirección;
- los tickets y las pantallas, con la ruta de captura de cada una;
- lo prohibido: sin código, sin commit, sin aprobar;
- un informe de 8 líneas: qué se probó, qué falló y dónde quedó cada captura.

Sin ambiente de pruebas declarado no se lanza: queda para la persona. Al terminar, el orquestador lee solo su informe y la ruta de la evidencia, no las capturas ni el recorrido. El `valmen add-evidence` de esa verificación lo corre el orquestador, en el checkout principal, citando las rutas del informe; el subagente no anexa evidencia.

Un ticket de pantalla (con `e2e-visual-paths` y rutas de interfaz en su plan) se verifica antes de `awaiting_user_tests`, y no después: cuando el subagente de implementación se detiene en el alto «verificación de pantalla», el orquestador lanza un subagente nuevo del rol `agent-verification` con ese brief. La evidencia `x-e2e-visual` de esa verificación se anexa en el worktree del ticket, para que viaje en su commit y `transition` la vea. Un defecto vuelve como punto al subagente de implementación y, corregido, las capturas se repiten; una evidencia anterior al punto no vale. Sin ambiente de pruebas el ticket queda en `in_progress` para una persona.

## Registrar la transcripción de cada subagente

Al recibir el `agentId` de un subagente, el orquestador registra su transcripción en la fase que hizo: `valmen delegation transcript --id <ID> --phase analysis|plan|implementation --subagent-id <agentId>`. Solo guarda la referencia `<madre>/agent-<id>` en `fases.jsonl`; con ella el cierre (`valmen close`, `delegation close`) escribe una entrada con números por subagente en `## Consumo de IA` y no un `manual:`. El subagente no registra su propio consumo: no ve su transcripción mientras corre. Sin transcripción utilizable el comando sale con error y el cierre cae al `manual:`.
