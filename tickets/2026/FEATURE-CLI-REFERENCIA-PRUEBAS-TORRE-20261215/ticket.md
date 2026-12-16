---
schema_version: 2
id: FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215
title: Script de referencia del candado de la torre y plantilla de pruebas del ERP
type: FEATURE
module: CLI
workflow_status: planned
qa_status: pending
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-12-15
updated: 2026-12-15
related_ticket: null
target_release: null
released_in: null
owner: develop.av97
---

# FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215

## Solicitud original

Parte del sprint: El carril local tiene N cupos, el destino torre no toma el candado local, el motor pasa las variables a los scripts y el harness entrega la referencia de la torre y la plantilla del ERP.
- R-TOR-001: El harness DEBE ofrecer un script de referencia del candado de N cupos para la máquina remota
- R-TOR-002: Los scripts de prueba DEBERÍAN elegir el destino por `VALMEN_PRUEBAS_DESTINO` y no por el sistema operativo
- R-ERP-001: El harness DEBE entregar una plantilla de configuración de pruebas para un proyecto multi-desarrollador
Depende de: FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215.
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: El harness DEBE ofrecer un script de referencia del candado de N cupos para la máquina remota Los scripts de prueba DEBERÍAN elegir el destino por `VALMEN_PRUEBAS_DESTINO` y no por el sistema operativo El harness DEBE entregar una plantilla de configuración de pruebas para un proyecto multi-desarrollador
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: tres entregables de contenido, sin tocar el motor: (1) un script de referencia del candado de N cupos para la máquina remota, versionado en `templates/pruebas-torre/` y copiable a un proyecto (R-TOR-001); (2) la documentación del contrato `VALMEN_PRUEBAS_DESTINO` en la skill `pruebas-unitarias` y en la referencia, para que un script con destino remoto lo lea y sin la variable corra en local (R-TOR-002); (3) una plantilla de configuración de pruebas para un proyecto multi-desarrollador con backend Django y frontend Angular: `test-commands`, `full-suite-commands`, `qa-agent.env-passthrough`, y un ejemplo de bloque `pruebas` del binding para quien prueba en la torre y para quien prueba en su equipo, más una sección en `docs/08-ADOPCION.md` (R-ERP-001).
- Usuario o rol afectado: el PO y los compañeros que prueban en TORRE-LAB, y el desarrollador que adopta SaiopenERP en su Mac; el mantenedor de un proyecto que quiera copiar el script de la torre.
- Comportamiento actual: la torre solo serializa la construcción de imágenes y de `node_modules` con `flock` (el script remoto de SaiOpenCloud (pruebas-torre-remoto.sh, líneas 36-69)); la ejecución de las pruebas no tiene candado, así que dos desarrolladores la superponen. El harness no entrega ninguna referencia: el script vive solo en SaiOpenCloud. Los scripts eligen entre torre y Mac con `SAIOPEN_PRUEBAS_EN_MAC=1` (pruebas-torre.sh línea 12), una variable propia del proyecto que el motor no conoce. SaiopenERP no tiene `.valmen/` (su raíz trae BackEnd, FrontEnd, WebSocket, docker-compose.yml, scripts; sin `.valmen`).
- Comportamiento esperado: (R-TOR-001) un script que toma uno de N cupos con `flock` sobre `$BASE/carril.<n>.lock`, corre el comando, informa la espera y libera el cupo al terminar o al morir el proceso; N sale de un archivo de la torre (`$BASE/cupos`) y sin él es 2. (R-TOR-002) la documentación dice que un script con destino remoto lee `VALMEN_PRUEBAS_DESTINO` y sin ella corre en local. (R-ERP-001) la plantilla y el ejemplo de binding por perfil, con la guía de adopción: el compañero declara `destino: local` con sus cupos y paralelo; el PO, `destino: torre`.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino una capacidad que falta. (a) El único candado de la torre es de imágenes: el script remoto de SaiOpenCloud (pruebas-torre-remoto.sh, líneas 36-47) (`flock 9` sobre `imagen-backend.lock`) y `:49-60`, `:63-69` (`imagen-ng.lock`, `modulos-ng.lock`); la ejecución de `backend|go|ng` (`:72-95`) corre sin candado. (b) El motor no toca la red (`@valmen/core`), así que el candado de la torre solo puede tomarlo un script que corra allá (`.valmen/features/pruebas-por-equipo/design.md`, D4). (c) El harness no tiene dónde ofrecer una referencia: `templates/` tiene `django-angular-multitenant` (con `blueprint.yaml`) y `programar` (sin él); `listBlueprints` ignora una carpeta sin `blueprint.yaml` (`packages/adapter/src/blueprints.ts:76`), así que una carpeta nueva `templates/pruebas-torre/` no se confunde con un blueprint de adopción, igual que `templates/programar/`. (d) `qa-agent.env-passthrough` y `full-suite-commands` ya existen y se validan (`packages/adapter/src/config.ts:1255-1296`; secretos rechazados por `ENV_SECRETO_RE`, `:1245`); la plantilla solo los usa. (e) El bloque `pruebas` del binding lo entrega el ticket dependiente (`tickets/2026/FEATURE-CORE-BINDING-BLOQUE-PRUEBAS-20261215`, `packages/adapter/src/machine-bindings.ts`): claves `destino` (`local|torre`), `cupos`, `paralelo`; el ejemplo de la plantilla debe usar exactamente esas claves. (f) Las variables `VALMEN_PRUEBAS_DESTINO|CUPOS|PARALELO` las pasa el motor según la spec e2 (`.valmen/features/pruebas-por-equipo/spec/e2-carril/spec.md:35`), ticket hermano `FEATURE-ENGINE-CARRIL-CUPOS-DESTINO-20261215`; este ticket solo las documenta y no depende de que ese código exista para entregarse.
- Hipótesis pendientes: (1) `flock` no existe en macOS (`which flock` no lo encuentra aquí): una prueba del script en el Mac necesita un sustituto en el PATH de la prueba (un `flock` mínimo con `perl -e flock`) o saltarse si falta; se decide en el plan, reversible. (2) El orden de elección del cupo: probar los N cupos sin esperar (`flock -n`) y, si todos están ocupados, esperar en un cupo rotando; hay que fijarlo con una prueba que ocupe un cupo y compruebe que el segundo corrida toma el otro. (3) Cómo informa la espera: una línea a stderr con segundos esperados, en el estilo `[pruebas-torre]` del script actual; formato exacto libre, la prueba busca «esperó». (4) Dónde enchufa el proyecto la referencia: el script envuelve el comando que pruebas-torre-remoto.sh ya ejecuta en el `case` (`:72-95`); la referencia lo entrega como función `con_cupo -- <comando>` y un ejemplo de uso comentado. (5) Si el skill `pruebas-unitarias` (68 líneas) admite el párrafo nuevo sin pasar el tope por skill (`tests/skills-catalogo-tope.test.ts`); la fuente es `.valmen/skills/` y la proyección se regenera con `valmen sync`. Se comprueba al implementar; si no cabe, el contrato va en `docs/08-ADOPCION.md` y una referencia de la skill.
- Consumidores afectados: ninguno del motor ni del CLI: son archivos de contenido. Los proyectos que copien el script (SaiOpenCloud, SaiopenERP) lo adaptan en tickets propios; la spec lo deja fuera (spec e3-torre, R-TOR-002). `valmen sync` regenera `skills/` y `AGENTS.md` si cambia la skill. `tests/skills-catalogo-tope.test.ts` y `tests/skill-referencias.test.ts` leen las skills; se corren esos dos archivos.
- Archivos y flujo investigados: pruebas-torre.sh de SaiOpenCloud (envío por SSH, `RUN`, `PARALELO`) y pruebas-torre-remoto.sh (candados de imagen, `case $TIPO`), solo lectura; estructura de SaiopenERP (BackEnd con manage.py y scripts/verify-change.sh, FrontEnd con angular.json y karma.conf.js, WebSocket); `templates/django-angular-multitenant/config.fragment.yaml` (patrón de fragmento de configuración, `test-commands: python BackEnd/manage.py test`); `packages/adapter/src/config.ts:1225-1296`; `docs/08-ADOPCION.md` (secciones 1 a 7, sin tema de pruebas); `docs/revision-pruebas-multidesarrollador-20261215.md:55` (la plantilla del ERP estaba prevista, hallazgo 5); `.valmen/features/pruebas-por-equipo/{design.md,spec/e3-torre,spec/e4-erp}`. Memoria: `buscar_memoria` («candado torre flock cupos pruebas script de referencia plantilla ERP») no devolvió precedente de candado ni de plantilla de pruebas; solo aprendizajes sobre criterios con « y » (AP-013, `.valmen/memory/aprendizajes.md:107`), que se aplica: un comportamiento por criterio.
- Riesgos y compatibilidad: aditivo; un proyecto que no copie el script no cambia. Riesgo de que la plantilla declare un comando que `test-commands` no autorice: el prefijo de cada `full-suite-commands` debe estar en `test-commands` (se prueba cargando la plantilla con el lector de configuración). Riesgo de colisión de nombre entre `carril.<n>.lock` y los candados de imagen: distintos nombres, distinto archivo. Riesgo de secretos: la plantilla no pasa por `env-passthrough` ningún nombre con forma de secreto; se valida con `readQaAgentConfig`. `valmen:allow-secret` no hace falta. No se escribe en SaiOpenCloud ni en SaiopenERP.
- Impactos de sync, migración, Docker o despliegue: ninguno; son plantillas y documentación del harness, sin datos sincronizados, migraciones, contenedores ni despliegue (el script usa Docker en la torre solo en el proyecto que lo adapte).

## Plan

- Gate de plan y aprobación:
- Pasos ordenados:
  <!-- Cada paso nombra archivo, símbolo o comando, y los criterios que cubre, por ejemplo
       «(C1, C2)». Un paso que no dice dónde ni con qué se toca no se puede ejecutar ni
       revisar, y la compuerta lo lee así. -->
  1.
  2.
- Impactos declarados:
  <!-- Una línea por cada impacto que el ticket declara, con las palabras de su proposición:
       sincronización (datos ya sincronizados y clientes que todavía no se actualizaron),
       migración (orden de aplicación y reversión) o contenedores (imagen y publicación). -->
- Tamaño previsto:
  <!-- «N líneas» de producción y pruebas, más el número de criterios, por ejemplo
       «unas 360 líneas (90 de producción, 270 de pruebas), 19 criterios». Se estima contra
       `delivery-budget` de `.valmen/config.yaml`. -->
- Si excede el tope:
  <!-- Con más líneas que `delivery-budget`: «se parte en <tickets dependientes>» o
       «sigue: <motivo>». Sin exceder, «no excede el tope». Lo decide quien planifica, sin
       esperar a una persona. Se parte solo en tickets que lleven cada uno su código y sus
       pruebas; si no hay un corte así, sigue. -->
- Rollback (obligatorio):

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [ ] R-TOR-001: El harness DEBE ofrecer un script de referencia del candado de N cupos para la máquina remota
- [ ] R-TOR-002: Los scripts de prueba DEBERÍAN elegir el destino por `VALMEN_PRUEBAS_DESTINO` y no por el sistema operativo
- [ ] R-ERP-001: El harness DEBE entregar una plantilla de configuración de pruebas para un proyecto multi-desarrollador

## Puntos

```json
[]
```

## Implementación

Pendiente.

## Pruebas

Pendiente de ejecución.

## QA

```json
[]
```

## Evidencia

```json
[]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta analysis · etapa análisis · recibo GR-20261215-FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215-analysis-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,9), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: causa_especifica (0,9), nombra_archivos_reales (0,9)
  - autorización: POLITICA-POR-DEFECTO

## Retests

```json
[]
```

## Cierre

```json
[]
```

## Consumo de IA

```json
[]
```

## Release

Sin publicar todavía.

## Eventos

```json
[
  {
    "kind": "ticket-event",
    "id": "EVENT-001",
    "date": "2026-12-15",
    "at": "2026-12-16T00:51:38.265Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-12-15",
    "at": "2026-12-16T01:00:07.397Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-12-15",
    "at": "2026-12-16T01:01:53.168Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Claude Code por delegación del PO (recibo GR-20261215-FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215-analysis-1, canal delegation, decidida 2026-12-16T01:01:53.166Z): por delegación DEL-20261215-001 del PO develop.av97: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,9), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición) — palabras del PO: «Crear y ejecutar la feature»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-12-15",
    "at": "2026-12-16T01:01:53.392Z",
    "action": "review-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"politica\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261215-FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215-analysis-1\",\"receiptStateHash\":\"sha256:3f889d52c96941b63ab95ae3c2f8c7e8bf85f974ad1d897bec6de142940467c3\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-12-15",
    "at": "2026-12-16T01:01:53.576Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  }
]
```
