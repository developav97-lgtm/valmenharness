---
schema_version: 2
id: FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215
title: Script de referencia del candado de la torre y plantilla de pruebas del ERP
type: FEATURE
module: CLI
workflow_status: closed
qa_status: approved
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
  1. Prueba en rojo `tests/pruebas-torre-referencia.test.ts`: ejecuta `templates/pruebas-torre/candado-cupos.sh` con `$BASE` temporal y un `flock` de sustituto en el PATH de la prueba (shim `perl -e 'use Fcntl ":flock"; ...'`, generado en un directorio temporal) cuando `which flock` no lo encuentra; si tampoco hay `perl`, `describe.skipIf` con motivo explícito. Casos: cupo libre, todos ocupados, sin y con `$BASE/cupos`, liberación al morir (C1, C2, C3, C4).
  2. Crear `templates/pruebas-torre/candado-cupos.sh` (función `con_cupo -- <comando>`: lee N de `$BASE/cupos`, 2 por defecto; prueba `flock -n` sobre `$BASE/carril.<n>.lock` en orden y, si todos están ocupados, espera rotando e imprime a stderr `[pruebas-torre] esperó <s>s por un cupo`; el descriptor se cierra al terminar o morir el proceso) y `templates/pruebas-torre/README.md` con el ejemplo de enchufe en el `case` de pruebas-torre-remoto.sh (C1, C2, C3, C4).
  3. Prueba en rojo `tests/pruebas-torre-contrato.test.ts`: lee `.valmen/skills/pruebas-unitarias/SKILL.md` y `docs/08-ADOPCION.md` y busca `VALMEN_PRUEBAS_DESTINO`, la regla «sin la variable corre en local» y la sección de pruebas por equipo (C5, C9).
  4. Editar `.valmen/skills/pruebas-unitarias/SKILL.md` con un párrafo del contrato de `VALMEN_PRUEBAS_DESTINO` (si pasa `skill-budget`, el contrato va en `docs/08-ADOPCION.md` y la skill solo lo referencia) y correr `valmen sync` para regenerar `skills/` y `AGENTS.md`; editar `docs/08-ADOPCION.md` con la sección «Pruebas por equipo» (C5, C9).
  5. Prueba en rojo `tests/plantilla-pruebas-erp.test.ts`: carga `templates/pruebas-erp/config.fragment.yaml` con `readQaAgentConfig` y el lector de `config.ts`, comprueba que cada prefijo de `full-suite-commands` está en `test-commands`, que `env-passthrough` no tiene nombres con forma de secreto, y que `binding-torre.yaml` y `binding-local.yaml` usan las claves `destino`, `cupos`, `paralelo` del binding (C6, C7, C8).
  6. Crear `templates/pruebas-erp/{config.fragment.yaml,binding-torre.yaml,binding-local.yaml}` (backend Django y frontend Angular de SaiopenERP) y verificar que `listBlueprints` sigue ignorando las carpetas nuevas por no tener `blueprint.yaml` (C6, C7, C8).
  7. Correr solo los tres archivos de prueba del ticket más `tests/skills-catalogo-tope.test.ts` y `tests/skill-referencias.test.ts`, y `valmen secrets`.
- Impactos declarados: sincronización: ninguno, no hay datos ya sincronizados ni clientes sin actualizar, son plantillas y documentación; migración: ninguno, sin orden de aplicación ni reversión de datos; contenedores: ninguno, sin imagen ni publicación.
- Tamaño previsto: unas 480 líneas (130 de producción entre script, plantillas, skill y docs; 350 de pruebas), 9 criterios.
- Si excede el tope: no excede el tope.
- Rollback (obligatorio): revertir el commit del ticket; son archivos nuevos en `templates/`, tres archivos de prueba y párrafos añadidos a la skill y a `docs/08-ADOPCION.md`; sin datos ni motor tocados, y `valmen sync` regenera la proyección.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] R-TOR-001 (C1): el script de referencia toma un cupo libre con `flock` sobre `$BASE/carril.<n>.lock` y corre el comando
      <!-- test: npx vitest run tests/pruebas-torre-referencia.test.ts -->
- [x] R-TOR-001 (C2): con todos los cupos ocupados el script espera e informa «esperó» con los segundos
      <!-- test: npx vitest run tests/pruebas-torre-referencia.test.ts -->
- [x] R-TOR-001 (C3): el script usa 2 cupos sin `$BASE/cupos` y los N que declara el archivo cuando existe
      <!-- test: npx vitest run tests/pruebas-torre-referencia.test.ts -->
- [x] R-TOR-001 (C4): el cupo queda libre cuando el proceso del comando muere
      <!-- test: npx vitest run tests/pruebas-torre-referencia.test.ts -->
- [x] R-TOR-002 (C5): la skill `pruebas-unitarias` documenta que un script con destino remoto lee `VALMEN_PRUEBAS_DESTINO` y que sin ella corre en local
      <!-- test: npx vitest run tests/pruebas-torre-contrato.test.ts -->
- [x] R-ERP-001 (C6): la plantilla de configuración carga con el lector de configuración y cada prefijo de `full-suite-commands` está en `test-commands`
      <!-- test: npx vitest run tests/plantilla-pruebas-erp.test.ts -->
- [x] R-ERP-001 (C7): `qa-agent.env-passthrough` de la plantilla no contiene nombres con forma de secreto
      <!-- test: npx vitest run tests/plantilla-pruebas-erp.test.ts -->
- [x] R-ERP-001 (C8): los ejemplos de binding por perfil usan las claves `destino`, `cupos` y `paralelo` del bloque `pruebas`
      <!-- test: npx vitest run tests/plantilla-pruebas-erp.test.ts -->
- [x] R-ERP-001 (C9): `docs/08-ADOPCION.md` trae la sección de pruebas por equipo con los perfiles torre y local
      <!-- test: npx vitest run tests/pruebas-torre-contrato.test.ts -->

## Puntos

```json
[]
```

## Implementación

Hecho según el plan aprobado, con las pruebas en rojo primero (referencia: 5 de 6 en rojo sin el script; el resto se escribió junto con su contenido).

- `templates/pruebas-torre/candado-cupos.sh`: `con_cupo -- <comando>`; N de `$BASE/cupos` (2 por defecto); `flock -n` sobre `$BASE/carril.<n>.lock` con el descriptor 9 (portable a bash 3.2); espera rotando cada segundo e imprime `[pruebas-torre] esperó <s>s por un cupo`; el descriptor lo cierra el kernel al morir el proceso. `templates/pruebas-torre/README.md` con el enchufe en el `case` de `pruebas-torre-remoto.sh`.
- `skills/pruebas-unitarias/SKILL.md` (fuente del catálogo, versión 1.3.0 a 1.4.0, 5,6 KB bajo el tope de 6500): párrafo «Dónde corren las pruebas»; la copia `.valmen/skills/` se propagó con `sync` (el contrato completo está en `docs/08-ADOPCION.md` sección 8, «Pruebas por equipo»).
- `templates/pruebas-erp/{config.fragment.yaml,binding-torre.yaml,binding-local.yaml}`.
- Corrección: antes anoté que `test-lane` no era clave de `config.yaml`; sí lo es (`packages/engine/src/test-lane.ts:178`) y R-ERP-001 la exige. La plantilla la declara con los prefijos pesados del ERP y la prueba C6 lo comprueba.
- Nota de entorno: esta máquina no trae `flock`; las pruebas usan el sustituto con `perl` que el plan prevé. `valmen sync` desde un worktree usa el catálogo del checkout principal; se corrió con `node packages/cli/dist/main.js sync` desde el worktree para que tomara su `skills/`. `sync` también reescribe `.gitignore`, `.gitattributes` y `tickets/index.md`: se revirtieron, no son del ticket.

## Pruebas

Directorio: raíz del worktree. Sin requisitos de ambiente más que `bash` y `flock` o `perl`.

- `npx vitest run tests/pruebas-torre-referencia.test.ts` (C1 a C4): 6 pruebas verdes.
- `npx vitest run tests/pruebas-torre-contrato.test.ts` (C5, C9): 2 verdes.
- `npx vitest run tests/plantilla-pruebas-erp.test.ts` (C6 a C8 y listBlueprints): 5 verdes.
- `npx vitest run tests/skills-catalogo-tope.test.ts tests/skill-referencias.test.ts`: 164 verdes.
- Validación manual: ninguna; en la torre real conviene probar `con_cupo` con `flock` de util-linux (el sustituto de las pruebas es de `perl`).

- Resultado del PO: corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan. Las pruebas del ticket las ejecutó el agente y dieron el resultado esperado: npx vitest run de pruebas-torre-referencia (6/6), pruebas-torre-contrato (2/2) y plantilla-pruebas-erp (6/6); npx tsc (0); candado con flock real en TORRE-LAB (4 casos)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-12-15",
    "build_reference": "commit:725ea7c25671e029d346b406bf7a8611f63bc29b",
    "environment": "Mac del PO (Node 24) y TORRE-LAB WSL Ubuntu para el E2E de la feature",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-12-15",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "corre tú los comandos de prueba de cada ticket que puedas correr, incluido el candado de la torre con el flock real en TORRE-LAB, y ciérralos si pasan"
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-12-15",
    "kind": "x-test",
    "description": "Corrección del orquestador tras qa-mechanical: test-lane en templates/pruebas-erp/config.fragment.yaml (R-ERP-001). npx vitest run tests/plantilla-pruebas-erp.test.ts: rojo sin la clave (1 falla de 6, C6) y verde con ella (6/6). El recibo qa-mechanical-1 es del árbol anterior.",
    "reference": "commit:b8f197228c9de96063876398b3999ecc8507b1c5",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-12-15",
    "kind": "x-e2e-sprint",
    "description": "E2E S2 por CLI con HOME temporal y bindings.local.yaml real, 3 'valmen test-lane run -- sleep 3' a la vez: sin bloque pruebas 10 s (en serie, VALMEN_PRUEBAS_DESTINO=local, CUPOS=1); destino local cupos 2 → 6 s (local/2/2); destino torre → 4 s, sin candado local (torre/2/6). El candado de la torre (templates/pruebas-torre/candado-cupos.sh) no se probó con flock real: el Mac no lo trae; queda para la prueba del PO en TORRE-LAB.",
    "reference": "commit:eb8825dffdc40b00134bd861255b91c3f2f84d7a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-12-15",
    "kind": "x-suite",
    "description": "Suite del sprint S2 de pruebas-por-equipo en verde: `npx vitest run`",
    "reference": "commit:9da8641ad9eb2d770a6a7818fb0b670406c6a05b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-12-15",
    "kind": "x-test",
    "description": "Suite del sprint S2 en eb8825df: 1 rojo nuevo, C1 de tests/pruebas-torre-referencia.test.ts (el candado avisaba 'esperó 1s' sin esperar: $SECONDS es entero). Corregido en 8383bb4a; la prueba sola pasa 3 de 3 y la suite repetida en 9da8641a queda verde.",
    "reference": "commit:8383bb4a228d34788509bfb903a5032f6e8ea79e",
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-12-15",
    "kind": "x-test",
    "description": "Al revisar para cerrar: npx tsc fallaba en main por tests/plantilla-pruebas-erp.test.ts:64 (Blueprint no tiene id) y esa aserción no podía fallar. Corregido a name: rojo con un blueprint.yaml válido en templates/pruebas-erp, verde sin él; npx tsc sale 0.",
    "reference": "commit:7da38117ddc118580a4e0402b352f9036d4d979f",
    "point_id": null
  },
  {
    "id": "EVIDENCE-006",
    "date": "2026-12-15",
    "kind": "x-e2e",
    "description": "E2E de la feature (2026-12-15): (1) CLI con HOME temporal y bindings.local.yaml real: sin bloque pruebas en serie, destino local con 2 cupos y destino torre sin candado local, con VALMEN_PRUEBAS_* en el comando; (2) TORRE-LAB, WSL Ubuntu, flock de util-linux 2.41.3, templates/pruebas-torre/candado-cupos.sh en /tmp: 3 corridas de 3 s con 2 cupos en 6 s con aviso 'esperó 3s'; sin archivo cupos, N=2 (2 corridas en 2 s); con kill -9 del dueño, el cupo se libera en 0 s; rc del comando conservado (7). npx tsc sale 0 y las 7 pruebas de los tickets 59/59 en main.",
    "reference": "commit:725ea7c25671e029d346b406bf7a8611f63bc29b",
    "point_id": null
  },
  {
    "id": "EVIDENCE-007",
    "date": "2026-12-15",
    "kind": "automated-test",
    "description": "npx vitest run de pruebas-torre-referencia (6/6), pruebas-torre-contrato (2/2) y plantilla-pruebas-erp (6/6); npx tsc (0); candado con flock real en TORRE-LAB (4 casos)",
    "reference": "worktree:sha256:3958881bc3f943b3a5d879910d859754dc2641fdda4e555de6c5661ccccf3696",
    "point_id": null,
    "affected_files": [
      "templates/pruebas-torre/candado-cupos.sh",
      "templates/pruebas-torre/README.md",
      "templates/pruebas-erp/config.fragment.yaml",
      "templates/pruebas-erp/binding-torre.yaml",
      "templates/pruebas-erp/binding-local.yaml",
      "tests/pruebas-torre-referencia.test.ts",
      "tests/pruebas-torre-contrato.test.ts",
      "tests/plantilla-pruebas-erp.test.ts",
      "skills/pruebas-unitarias/SKILL.md",
      "docs/08-ADOPCION.md"
    ]
  }
]
```

### Aprobaciones del agente

- 2026-12-15 · compuerta analysis · etapa análisis · recibo GR-20261215-FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215-analysis-1 · veredicto review
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: REVIEW aprobado por la política POLITICA-POR-DEFECTO: proposiciones en la banda de revisión: causa_especifica (0,9), nombra_archivos_reales (0,9); ninguna con veredicto bajo 0,5, sin supuestos pendientes ni REVIEW repetido (todas las proposiciones con veredicto están en 0.5 o más, sin supuestos pendientes ni repetición)
  - en duda: causa_especifica (0,9), nombra_archivos_reales (0,9)
  - autorización: POLITICA-POR-DEFECTO
- 2026-12-15 · compuerta plan · etapa plan · recibo GR-20261215-FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215-plan-1 · veredicto approve
  - aprobó: autorización POLITICA-POR-DEFECTO
  - motivo: compuerta APPROVE con proposiciones en banda media toleradas
  - en duda: corresponde_a_la_investigacion (0,8)
  - autorización: POLITICA-POR-DEFECTO

## Retests

```json
[]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-12-15",
    "technical_summary": "Script de referencia con N cupos por flock en la torre, contrato VALMEN_PRUEBAS_DESTINO en la skill y la adopción, y plantilla de pruebas del ERP con test-lane",
    "functional_summary": "La torre ordena las corridas de todos con N cupos y se libera sola si una corrida muere; el ERP trae su configuración de pruebas lista",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: sin push; harness local"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a44be5fec767dc560",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a44be5fec767dc560, leído de su transcripción. claude-sonnet-5-5: entrada 40, escritura de caché 81820, lectura de caché 1178875, salida 10809. El total incluye la caché leída.",
    "input_tokens": 81860,
    "output_tokens": 10809,
    "total_tokens": 1271544,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a44be5fec767dc560",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a10a808368b900bdb",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a10a808368b900bdb, leído de su transcripción. claude-sonnet-5-5: entrada 20, escritura de caché 55583, lectura de caché 413659, salida 5663. El total incluye la caché leída.",
    "input_tokens": 55603,
    "output_tokens": 5663,
    "total_tokens": 474925,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-a10a808368b900bdb",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-12-15",
    "session_reference": "9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ac684672afb7c5973",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ac684672afb7c5973, leído de su transcripción. claude-sonnet-5-5: entrada 62, escritura de caché 90918, lectura de caché 2319973, salida 21805. El total incluye la caché leída.",
    "input_tokens": 90980,
    "output_tokens": 21805,
    "total_tokens": 2432758,
    "estimated_cost_usd": null,
    "source": "claude:9f4e5244-19e1-4cab-a735-96870b1b5949/agent-ac684672afb7c5973",
    "confidence": "high",
    "id": "CONSUMO-003"
  }
]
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
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-12-15",
    "at": "2026-12-16T01:03:41.412Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion\",\"planHash\":\"sha256:dc7fb533fcd785cbdb2e47ea6a2ef3f8ed503f4a515df38345fad007b3d55277\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f\",\"stage\":\"plan\",\"receiptId\":\"GR-20261215-FEATURE-CLI-REFERENCIA-PRUEBAS-TORRE-20261215-plan-1\",\"receiptStateHash\":\"sha256:5fa1dcb5fe7546d7a05a843950cc452e114cdfd32574b77a5edd38c4796e8c6d\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-12-15",
    "at": "2026-12-16T01:03:41.412Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:e02bad87d6d4d7b72d383ce68de7d844ec6de32fef0a18e9ca0b141a0e14b91f), plan sha256:dc7fb533fcd785cbdb2e47ea6a2ef3f8ed503f4a515df38345fad007b3d55277."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-12-15",
    "at": "2026-12-16T01:03:41.412Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-12-15",
    "at": "2026-12-16T01:03:56.220Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-12-15",
    "at": "2026-12-16T01:07:03.452Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-12-15",
    "at": "2026-12-16T01:08:27.504Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-12-15",
    "at": "2026-12-16T01:08:36.763Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿Cómo se valida la corrección de test-lane hecha después de qa-mechanical, con el ticket ya en awaiting_user_tests?\",\"eleccion\":\"Evidencia x-test con la prueba en rojo y en verde sobre el commit corregido, sin mover el estado; la QA del PO prueba el árbol final\",\"alternativas\":[\"Abrir ciclo de QA con un punto y retest\",\"Dejar la plantilla sin test-lane\"],\"criterio\":\"awaiting_user_tests solo avanza con el resultado del responsable; abrir un ciclo de QA sería decidir por él. Lo conservador es no mover el estado y dejar la diferencia a la vista\",\"fuente\":\"tests/plantilla-pruebas-erp.test.ts; packages/engine/src/test-lane.ts:223; spec/e4-erp/spec.md R-ERP-001\",\"reversion\":\"revertir b8f19722 y la evidencia queda como historial\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-12-15",
    "at": "2026-12-16T01:08:42.711Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":394,\"borradas\":1,\"total\":395,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"docs/08-ADOPCION.md\",\"skills/pruebas-unitarias/SKILL.md\",\"templates/pruebas-erp/binding-local.yaml\",\"templates/pruebas-erp/binding-torre.yaml\",\"templates/pruebas-erp/config.fragment.yaml\",\"templates/pruebas-torre/README.md\",\"templates/pruebas-torre/candado-cupos.sh\",\"tests/plantilla-pruebas-erp.test.ts\",\"tests/pruebas-torre-contrato.test.ts\",\"tests/pruebas-torre-referencia.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-12-15",
    "at": "2026-12-16T01:10:10.905Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-12-15",
    "at": "2026-12-16T01:26:19.449Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-12-15",
    "at": "2026-12-16T01:26:23.653Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-12-15",
    "at": "2026-12-16T01:37:51.507Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"develop.av97\",\"quote\":\"Ratifico todo (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"EVENT-004\",\"EVENT-006\",\"D-001\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-12-15",
    "at": "2026-12-16T01:40:27.548Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-12-15",
    "at": "2026-12-16T01:41:40.110Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:01.395Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:01.541Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:01.677Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:01.799Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:02.087Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-007."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:02.582Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:02.697Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:02.820Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:02.945Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-12-15",
    "at": "2026-12-16T01:42:03.067Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
