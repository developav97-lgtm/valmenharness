---
schema_version: 2
id: FEATURE-WEB-MAPA-CORRIDA-V2-20261129
title: Mapa animado de la corrida v2 con orquestador, catálogo de agentes, agentes en ejecución y registro
type: FEATURE
module: WEB
workflow_status: closed
qa_status: approved
release_status: unreleased
user_visible: false
sync_impact: false
migration_impact: false
docker_impact: false
risk_level: normal
created: 2026-11-29
updated: 2026-11-29
related_ticket: null
target_release: null
released_in: null
---

# FEATURE-WEB-MAPA-CORRIDA-V2-20261129

## Solicitud original

Pedido del PO del 2026-11-29: el mapa de la vista Corrida (FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129) quedó mínimo frente a su referencia. El PO aprobó el prototipo docs/disenos/mission-control/corrida-mapa-v2.html con estas frases: «Me gusta, quisiera quizá un poquito más de animación o el muñequito ... como cuando un ticket pasa de un lado a otro como llevando la tarea» y «Si apruebo». Se pide llevar ese prototipo a la vista Corrida (#/resumen) con datos reales. Bloques: encabezado (modelo del orquestador · N subagentes · feature) con leyenda, caja del orquestador (rol, ahora, esfuerzo, jornada y tramo) con notas «antes de un plan / antes de terminar», panel de herramientas con barras, cuenta y %, catálogo de agentes disponibles por categoría con invocaciones, tarjetas de agentes en ejecución (tipo, modelo, tarea, barra de avance, estado), «de vuelta al orquestador» y registro de la sesión. Animación con el personaje pixel de packages/server/web/agentes/mundos/sprites.js (no la mascota de la marca): un mensajero lleva la tarjeta del ticket del orquestador al subagente y la devuelve al entregar, botón «Pausar animación» y respeto de prefers-reduced-motion. En la vista real la animación sigue los cambios reales de estado, no un bucle simulado. Los campos que GET /api/corrida/resumen no trae hoy están marcados «NUEVO» en el prototipo (avance, tipo, ahora y rol de cada sesión; catálogo de agentes; registro de eventos; notas; todas las herramientas): el análisis decide cuáles se pueden calcular con datos reales y cuáles no, y lo que no tenga fuente real no se inventa. Celular primero, tema claro y oscuro, solo variables del tema, sin cambiar la forma pública de /api/corrida/agentes.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: llevar a la vista Corrida (#/resumen) el prototipo aprobado `docs/disenos/mission-control/corrida-mapa-v2.html` con datos reales: orquestador con «ahora», panel de herramientas, catálogo de agentes por origen con invocaciones, tarjetas de subagentes con tipo, modelo, tarea y avance, retorno de entregas, registro de eventos y un mensajero pixel animado. Lo que no tiene fuente real no se inventa: se omite o dice «sin dato».
- Usuario o rol afectado: el PO que mira la corrida, primero en el celular (375x812), en tema claro y oscuro.
- Comportamiento actual: `mapaDeFlujo` (`packages/server/web/index.html:11873`) pinta un orquestador con barras de herramientas, subagentes con modelo, estado, tarea y barras, y un texto «N entregas»; sin tipo, avance, catálogo, registro ni animación.
- Comportamiento esperado: el mapa v2 con los bloques del prototipo, alimentado por `GET /api/corrida/resumen` ampliado de forma aditiva; el mensajero lleva la tarjeta del ticket del orquestador al subagente cuando un subagente aparece o pasa a trabajando, y la devuelve cuando entrega, solo ante cambios reales entre dos refrescos de 5 s; botón «Pausar animación» y sin movimiento con `prefers-reduced-motion`. `GET /api/corrida/agentes` no cambia de forma.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): el mapa v2 no se puede pintar con datos reales porque el servidor descarta datos que sí tiene. En `packages/server/src/resumen-corrida.ts:258-272` el `.map` de sesiones copia solo agente, principal, ticket, modelo, esfuerzo, estado, herramientas, descripcion y llamadas, y la interfaz `FeatureEnCurso.sesiones` (`:55-72`) no tiene más; `AgenteConHerramientas` ya trae `ticketEstado` y `ultimaHerramienta` (`agentes.ts:80-99, 688-740`) y no se pasan; `descripcionDe` (`agentes.ts:456-465`) lee del `meta.json` solo `description` y deja `agentType`, que una sesión real sí trae. Verificado leyendo un `.meta.json` real: `{"agentType":"general-purpose","description":…,"model":…}`. Además `FeatureEnCurso` no tiene `catalogo` ni `registro`. Detalle: el resumen solo expone por sesión agente, ticket, modelo, esfuerzo, estado, herramientas, descripcion y llamadas (`packages/server/src/resumen-corrida.ts:55-72, 258-272`); el lector ya tiene ticketEstado y ultimaHerramienta (`packages/server/src/agentes.ts:80-99, 688-740`) pero no los pasa, y no lee `agentType` del `meta.json` (`agentes.ts:456`, que solo toma `description`). Una sesión real trae `agentType`, `description` y `model` en el `.meta.json` del subagente. No hay fuente para notas ni iconos.
- Decisión por campo «NUEVO» (cada una con `valmen agent-decision`, D-001 a D-009): avance = escala del estado real del ticket (null sin ticket, «sin dato»); tipo = `agentType` de `meta.json`; ahora = `ultimaHerramienta` del orquestador; rol = rótulo fijo de la vista, sin campo; catálogo = `.claude/agents` del proyecto y `~/.claude/agents` más los tipos vistos en la sesión, agrupado por origen, con cuenta de invocaciones; registro = eventos de la delegación y fines de subagentes (`delegation.ts:59`, `agentes.ts:375`), los últimos 12; notas = fuera de alcance (sin fuente); llamadas completas = no se cambia; nSubagentes = derivado en el cliente.
- Hipótesis pendientes: que los `meta.json` de sesiones antiguas no traigan `agentType` (se trata como null, «sin dato»); que `~/.claude/agents` sea de un usuario distinto al del servidor remoto (el catálogo solo lleva nombres, nunca descripciones ni prompts).
- Consumidores afectados: `GET /api/corrida/resumen` (`server.ts:1201`; sus consumidores son la vista y `tests/resumen-corrida.test.ts`, `tests/mapa-flujo-corrida.test.ts`, `tests/vista-resumen-corrida.test.ts`); `leerAgentesConHerramientas` alimenta también `leerAgentesDeCorrida`, que descarta herramientas y llamadas por desestructuración (`agentes.ts:654`): los campos nuevos deben descartarse igual para que `GET /api/corrida/agentes` quede idéntico.
- Archivos y flujo investigados: `docs/disenos/mission-control/corrida-mapa-v2.html` (comentarios «NUEVO» líneas 198-209), `packages/server/src/resumen-corrida.ts`, `packages/server/src/agentes.ts`, `packages/server/web/index.html` (mapaDeFlujo 11873, tarjetaDeResumen, vistaResumenCorrida con refresco de 5 s, patrón reduced-motion en 11544), `packages/server/web/agentes/mundos/sprites.js` (dibujarPersonaje, ya listado en ARCHIVOS_WEB `server.ts:2696`), `packages/engine/src/delegation.ts`.
- Riesgos y compatibilidad: privacidad, porque el endpoint se sirve fuera de la máquina: solo nombres de agente, tipos y horas, nunca prompts ni descripciones de agentes; campos aditivos que un cliente viejo ignora; el canvas debe leer colores del tema (el sprite ya trae sus colores con `valmen:allow-color`); la animación no puede ser un bucle: solo se dispara con diferencias entre dos resúmenes consecutivos; tamaño cercano al tope de 900 líneas.
- Impactos de sync, migración, Docker o despliegue: ninguno (solo lectura y vista; sin sincronización, sin migraciones, sin contenedores ni despliegue)

## Plan

- Gate de plan y aprobación: política por defecto (APPROVE con `valmen approve-by-authorization`; REVIEW con `valmen review-agent --record`); evaluador cascade, porque el plan toca código. Modo de trabajo: flujo completo (varios módulos: servidor y vista), declarado por el orquestador. No hay SECURITY, migración ni despliegue.
- Pasos ordenados:
  1. Pruebas en rojo primero (C1 a C15): crear `tests/mapa-corrida-v2.test.ts` con transcripts y `meta.json` sintéticos en un registro temporal (helpers de `tests/helpers/claude.ts` y `tests/helpers/ola.ts`, como `tests/mapa-flujo-corrida.test.ts`), observarlas fallar y registrar el rojo en `## Implementación`. Una por regla pedida (tipo, avance, ahora, catálogo, registro, vista, sin dato, sin notas, disparo del mensajero, pausa y reduced-motion, variables del tema) y una de regresión por cada superficie tocada: `GET /api/corrida/agentes` idéntico (C6) y campos anteriores del resumen (C7). Las pruebas existentes en rojo no se editan: si una falla se detiene y se reporta.
  2. Lector (`packages/server/src/agentes.ts`, C1, C3, C6): `descripcionDe` pasa a `metaDe` que devuelve `{description, agentType}`; `AgenteConHerramientas` suma `tipo` y `ultimaHerramienta` ya existe en la fila; `leerAgentesDeCorrida` descarta `tipo` por desestructuración como hoy hace con herramientas y llamadas, para que `/api/corrida/agentes` quede igual.
  3. Resumen (`packages/server/src/resumen-corrida.ts`, C1 a C5, C7): sesiones suman `tipo`, `avance` (función pura `avanceDeTicket(estado)`: intake 0, analyzed 20, planned 40, approved 50, in_progress 60, awaiting_user_tests 80, in_qa 90, qa_approved y closed 100, termino 100; null sin ticket) y `ultimaHerramienta`; `FeatureEnCurso` suma `catalogo` (agentes de `.claude/agents` del proyecto y `~/.claude/agents` por origen más los tipos vistos, con `invocaciones`) y `registro` (eventos de `delegationEvents` y fines de subagentes, últimos 12, nuevo primero, sin texto de prompts). Todo aditivo y de solo lectura.
  4. Vista, bloques (`packages/server/web/index.html`, `mapaDeFlujo` desde la línea 11873 y su CSS `.mapa*` desde 2729, C8 a C11, C15): rehacer `mapaDeFlujo` con encabezado y leyenda, orquestador con «ahora» y rol fijo, panel de herramientas, catálogo, tarjetas con tipo, modelo, tarea y barra de avance, «de vuelta al orquestador» y registro; «sin dato» donde el campo es null; sin notas; solo variables del tema.
  5. Vista, animación (`index.html`, import diferido de `/agentes/mundos/sprites.js` con `dibujarPersonaje`, C12 a C14): al repintar, comparar con la foto anterior por agente (estado y entregas); encolar ida (aparece o pasa a trabajando) y vuelta (pasa a termino o sube entregas); sin diferencias no hay movimiento; botón «Pausar animación» y `matchMedia("(prefers-reduced-motion: reduce)")` dejan el mensajero quieto con el estado visible; el canvas se detiene al ocultarse la pestaña.
  6. Verificación automática (C15): `npx vitest run tests/mapa-corrida-v2.test.ts` en verde, más `tests/resumen-corrida.test.ts`, `tests/mapa-flujo-corrida.test.ts` y `tests/vista-resumen-corrida.test.ts` sin editarlos; `revisar_presentacion` sobre `index.html`.
  7. Verificación manual a 375x812 en ambos temas (C16): abrir `#/resumen` en el navegador con una corrida real, comprobar que el mapa no desborda y citar la captura en `## Evidencia`.
  8. Verificación manual en escritorio en ambos temas (C17): lo mismo a ancho de escritorio, con el mensajero visible; captura en `## Evidencia`.
- Impactos declarados: sincronización, migración y contenedores: ninguno; el cambio es de solo lectura y aditivo en `GET /api/corrida/resumen` (un cliente que todavía no se actualizó ignora los campos nuevos y la vista nueva tolera su ausencia con «sin dato»).
- Tamaño previsto: unas 780 líneas (480 de producción: 90 del lector y el resumen, 390 de la vista y su CSS; 300 de pruebas), 17 criterios.
- Si excede el tope: no excede el tope de 900; si al implementar lo supera, se parte en dos tickets dependientes, el endpoint primero (pasos 2 y 3 con sus pruebas) y la vista después (pasos 4 y 5).
- Rollback (obligatorio): revertir el commit del ticket; el mapa v1 y el resumen anterior vuelven sin pérdida porque no hay datos persistidos ni migraciones.

### Enmienda E-001 (2026-11-29)

- Motivo: La entrega real supera el tope por las pruebas; se decide seguir (D-010)

- Si excede el tope: sigue: la entrega suma unas 1.170 líneas, 551 de pruebas (previstas 300) y unas 617 de producción, bajo el tope; partirla después de implementar duplicaría análisis, plan y revisión del mismo código ya separado por archivo (decisión D-010, a ratificar por el PO).

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1. El resumen entrega el `tipo` de cada subagente leído de `agentType`, null si falta
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C2. El resumen entrega el `avance` de cada subagente según el estado real de su ticket, null sin ticket
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C3. El resumen entrega la `ultimaHerramienta` de cada sesión sin texto de prompts
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C4. El resumen entrega el `catalogo` de agentes agrupado por origen con sus invocaciones
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C5. El resumen entrega un `registro` de hasta 12 hechos con hora, del más reciente al más antiguo
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C6. Las filas de `GET /api/corrida/agentes` no traen ningún campo nuevo
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C7. Los campos anteriores del resumen siguen con el mismo valor
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C8. La vista pinta la caja del orquestador con «ahora» a partir de la última herramienta
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C9. La vista pinta cada tarjeta de subagente con su barra de avance
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C10. La vista escribe «sin dato» donde el campo del resumen es null
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C11. La vista no pinta las notas del prototipo
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C12. El mensajero se mueve solo cuando cambia el estado de un subagente entre dos resúmenes
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C13. El botón «Pausar animación» detiene el mensajero
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C14. Con `prefers-reduced-motion: reduce` el mensajero queda sin movimiento
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C15. `revisar_presentacion` no avisa de colores a mano nuevos
      <!-- test: npx vitest run tests/mapa-corrida-v2.test.ts -->
- [x] C16. A 375x812 el mapa no desborda horizontalmente en ambos temas
      <!-- verify: manual -->
- [x] C17. En escritorio el mapa muestra el mensajero en ambos temas
      <!-- verify: manual -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "El personaje pixel solo se ve mientras viaja una tarea",
    "status": "closed",
    "severity": "normal",
    "actual": "Con datos reales y sin cambios de estado, data-mensajero=quieto y no hay canvas: el mapa no muestra ningún personaje",
    "expected": "El orquestador y cada subagente en ejecución muestran siempre su personaje (en reposo o trabajando, con rebote leve) y el mensajero sale en cada cambio real de estado; con prefers-reduced-motion, personajes quietos",
    "evidence": [
      "EVIDENCE-006"
    ],
    "affected_files": [
      "packages/server/web/index.html"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
    "title": "Los tickets sueltos de la jornada vigente no salen en el mapa",
    "status": "closed",
    "severity": "normal",
    "actual": "Con una jornada vigente de tickets sin feature (JOR-20261129-5), GET /api/corrida/resumen da features vacías y la vista dice «No hay features en curso»",
    "expected": "La jornada vigente con tickets sueltos sale como un grupo propio en el resumen y en el mapa, con su orquestador, sus subagentes y sus contadores",
    "evidence": [],
    "affected_files": [
      "packages/server/src/resumen-corrida.ts",
      "packages/server/web/index.html"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-003",
    "title": "El consumo restante muestra decimales de tokens",
    "status": "closed",
    "severity": "low",
    "actual": "El pie dice «restan ~12.464.259,036 de subagentes»",
    "expected": "Los tokens se muestran redondeados a entero («restan ~12.464.259»)",
    "evidence": [],
    "affected_files": [
      "packages/server/web/index.html"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-004",
    "title": "Sin sesiones vivas el mapa queda vacío",
    "status": "closed",
    "severity": "normal",
    "actual": "Al terminar el turno del orquestador (end_turn) su sesión pasa a termino, el resumen la filtra (resumen-corrida.ts, filtro estado !== termino) y la vista pinta solo «Sin sesiones vivas» y el registro (index.html mapaDeFlujo): sin personaje, herramientas ni catálogo. El PO lo vio en Safari y en el celular tras reiniciar el servicio",
    "expected": "El mapa muestra siempre la última sesión principal de la jornada o feature en estado «en reposo», con su personaje quieto, sus herramientas, el catálogo y el registro; los subagentes terminados cuentan en entregas; «Sin sesiones vivas» solo si nunca hubo sesión",
    "evidence": [],
    "affected_files": [
      "packages/server/src/resumen-corrida.ts",
      "packages/server/web/index.html"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-005"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

Estado: **detenida por tamaño** (pasos 1 a 5 y 6 hechos; pasos 7 y 8 sin hacer). El cambio suma unas 1.170 líneas
(14 en `agentes.ts`, 91 en `resumen-corrida.ts`, 512 en `index.html`, 551 de pruebas) contra las 780 previstas y el tope de 900.
El plan dice qué hacer: partir en dos tickets, el endpoint (pasos 2 y 3 con sus pruebas C1 a C7) y la vista (pasos 4 y 5, C8 a C15).
Decide una persona; no se avanzó a `awaiting_user_tests` ni se cerró nada.

- Rojo observado antes de implementar: `npx vitest run tests/mapa-corrida-v2.test.ts` dio 12 fallos y 3 verdes (C6 y C11, regresión y ausencia; C15, sobre el mapa v1 sin colores a mano).
- Lector: `metaDe` devuelve `{description, agentType}`; `AgenteConHerramientas.tipo`; `leerAgentesDeCorrida` lo descarta, así que `/api/corrida/agentes` queda igual (C6).
- Resumen: `avanceDeTicket`, `tipo`, `avance`, `ultimaHerramienta`, `catalogo` y `registro`, aditivos y de solo lectura.
- Vista: `mapaDeFlujo` rehecho conservando las clases y textos del mapa v1 (las pruebas existentes pasan sin editarse); mensajero con estado fuera del DOM, pausa, `prefers-reduced-motion` y canvas detenido con la pestaña oculta.
- Verde: `tests/mapa-corrida-v2.test.ts` (15), `tests/resumen-corrida.test.ts`, `tests/mapa-flujo-corrida.test.ts`, `tests/vista-resumen-corrida.test.ts` (58 en total); `node scripts/verificar-interfaz.mjs` y `valmen ux review` (0 colores fijos) sin avisos; `valmen secrets` limpio.

## Pruebas

- Directorio: raíz del repositorio (worktree del ticket).
- Comando: `npx vitest run tests/mapa-corrida-v2.test.ts` — esperado: 15 pruebas en verde.
- Regresión: `npx vitest run tests/resumen-corrida.test.ts tests/mapa-flujo-corrida.test.ts tests/vista-resumen-corrida.test.ts` — esperado: verde, sin editar.
- Manual C16 (375x812, tema claro y oscuro): `npm run build`, levantar el servidor, abrir `#/resumen` con una corrida real; el mapa no desborda en horizontal. Citar captura en `## Evidencia`.
- Manual C17 (escritorio, ambos temas): lo mismo a ancho de escritorio; al cambiar el estado de un subagente (aparece o entrega) el mensajero sale del orquestador y llega a la tarjeta o al bloque de retorno; «Pausar animación» lo deja quieto.
- Ambiente: Node 24, `npm run build` previo para que `packages/cli/dist/web` coincida con la fuente.

- Resultado del PO: falló — «Sí, corrige los 3 (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

- Resultado del PO: falló — «ya recargue y sigo viendo igual, en el celuar se ve igual tambien. yo ya reinicie el servicio desde la app pero sigue igual en ambos» (Juan David Andrade, Mission Control, 2026-11-29)

- Resultado del PO: pasaron — «Se ve bien, cierra» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:af2a90d3ce0dc7c4edd64a76164cdc408d0db98bd054b7570943356b92a3508c",
    "environment": "local: Mission Control 127.0.0.1:4186, 375x812 y escritorio, claro y oscuro",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-002",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "POINT-001 personaje solo en viaje; POINT-002 tickets sueltos fuera del mapa; POINT-003 decimales del consumo"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:6a513fb412ecbe1bf73c1516c3424a1066fc7d64ef730d61d79cf4f6c5801b12",
    "environment": "Safari del PO y su celular por Tailscale, servicio reiniciado desde ValmenServices",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-004",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "changes_requested",
    "findings": [],
    "correction": null,
    "po_confirmation": null,
    "not_covered": [
      "POINT-004: sin sesiones vivas el mapa queda vacío"
    ]
  },
  {
    "id": "QA-005",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:7255078024e2c8510816b0f3994a7d5d4ab727b25cb37e4c6f5e7eca28db407f",
    "environment": "Safari y celular del PO por Tailscale, servicio sobre 6d909db5",
    "result": "pending",
    "findings": [],
    "correction": null,
    "po_confirmation": null
  },
  {
    "id": "QA-006",
    "date": "2026-11-29",
    "build_reference": null,
    "environment": null,
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Se ve bien, cierra",
    "not_covered": []
  }
]
```

## Evidencia

```json
[
  {
    "id": "EVIDENCE-001",
    "date": "2026-11-29",
    "kind": "ux-review",
    "description": "Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "ux-review",
    "description": "Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "Sobre main ce048f48, servido por Tailscale en 100.87.144.45:4175 (reiniciado con el mismo token): a 375x812 en oscuro, la jornada JOR-20261129-5 sale como grupo propio («Jornada JOR-20261129-5», POINT-002), el orquestador muestra su personaje pixel en canvas y «ahora: browser_batch» con datos reales (POINT-001), las herramientas suman 337 llamadas y el consumo sale sin decimales (POINT-003); scrollWidth 375. Un subagente de prueba sin ticket no aparece en ejecución porque el mapa atribuye los subagentes por ticket; el viaje del mensajero lo cubren las pruebas de tests/mapa-corrida-v2.test.ts. Verificación anterior: contraste mínimo de 4.73 en claro y 6.40 en oscuro, y pausa que funciona.",
    "reference": "commit:ce048f4818e874eb5ec75dda54b84c8080dc8c75",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "ux-review",
    "description": "Revisión de UX de 1 archivo(s) de interfaz (packages/server/web/index.html); 0 color(es) fijo(s). Skills: ui-ux-pro-max no declarada (el proyecto no la declara en external-skills); impeccable no declarada (el proyecto no la declara en external-skills). Sin informe de Impeccable.",
    "reference": null,
    "point_id": null
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite completa sobre fec70af5 tras POINT-004: 377 archivos y 6492 pruebas en verde. El servicio por Tailscale se reinició con el mismo token sobre este commit y GET /api/corrida/resumen devuelve la jornada JOR-20261129-5 con su sesión principal.",
    "reference": "commit:fec70af59b5f2e47ee8e31d871aee51605887817",
    "point_id": null
  },
  {
    "id": "EVIDENCE-006",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "pruebas del ticket y regresión en verde; suite 6492 en verde; navegador a 375 px; 4 puntos con retest aprobado; prueba del PO",
    "reference": "worktree:sha256:7255078024e2c8510816b0f3994a7d5d4ab727b25cb37e4c6f5e7eca28db407f",
    "point_id": "POINT-001"
  }
]
```

## Retests

```json
[
  {
    "id": "RETEST-001",
    "date": "2026-11-29",
    "point_id": "POINT-001",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Se ve bien, cierra"
  },
  {
    "id": "RETEST-002",
    "date": "2026-11-29",
    "point_id": "POINT-002",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Se ve bien, cierra"
  },
  {
    "id": "RETEST-003",
    "date": "2026-11-29",
    "point_id": "POINT-003",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Se ve bien, cierra"
  },
  {
    "id": "RETEST-004",
    "date": "2026-11-29",
    "point_id": "POINT-004",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "Se ve bien, cierra"
  }
]
```

## Cierre

```json
[
  {
    "kind": "ticket-close",
    "id": "CLOSE-001",
    "date": "2026-11-29",
    "technical_summary": "Mapa animado v2 en #/resumen: orquestador (en reposo si terminó), herramientas, catálogo de .claude/agents, subagentes con avance por estado del ticket, mensajeros con el sprite pixel en cada cambio real, registro; jornadas de tickets sueltos como grupo propio",
    "functional_summary": "El PO ve la corrida como un mapa animado con el orquestador, sus herramientas, los subagentes y las tareas que van y vuelven, en el celular y en el escritorio",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: endpoint aditivo e interfaz"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": null,
    "model": null,
    "reasoning_effort": null,
    "notes": null,
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "manual: sesión orquestadora (Opus 5.5) con subagentes Sonnet 5.5; sirvió varios tickets, así que no se reparten números",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a3fd3d6185447ac3a",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 4 intervención(es) sobre el registro, 0 con fallo. 4 de 33 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 7 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 5055140 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 171466,
    "output_tokens": 48361,
    "total_tokens": 5274967,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a3fd3d6185447ac3a",
    "confidence": "high",
    "id": "CONSUMO-002"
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
    "date": "2026-11-29",
    "at": "2026-11-30T02:41:25.181Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:52.583Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-001\",\"pregunta\":\"¿De dónde sale el avance (NUEVO 1) de un subagente?\",\"eleccion\":\"Se calcula en el servidor desde el estado real de su ticket (escalera intake 0 … closed 100; termino fuerza 100); sin ticket, null y la vista dice «sin dato»\",\"alternativas\":[\"porcentaje por herramientas llamadas\",\"barra indeterminada\",\"omitir la barra\"],\"criterio\":\"Un porcentaje por herramientas sería inventado; el estado del ticket existe y ya lo lee agentes.ts\",\"fuente\":\"packages/server/src/agentes.ts:434 (estadoDelTicket), :715 (ticketEstado)\",\"reversion\":\"Quitar el campo avance de sesiones y la barra de la tarjeta\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:53.137Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-002\",\"pregunta\":\"¿De dónde sale el tipo (NUEVO 2) de un subagente?\",\"eleccion\":\"Del campo agentType del meta.json del subagente (ya existe junto al description), leído como descripcionDe; null si falta\",\"alternativas\":[\"inferirlo del texto del prompt\",\"subagent_type del tool_use del transcript del orquestador\"],\"criterio\":\"meta.json es un archivo real por subagente, ya leído por descripcionDe y sin tocar prompts\",\"fuente\":\"packages/server/src/agentes.ts:456 (descripcionDe); meta.json de una sesión real trae agentType\",\"reversion\":\"Quitar tipo y su lectura\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:53.626Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-003\",\"pregunta\":\"¿Qué se muestra como «ahora» (NUEVO 3) y como «rol» (NUEVO 4) del orquestador?\",\"eleccion\":\"ahora = la última herramienta y el estado reales del orquestador (campo ultimaHerramienta en la sesión); rol = rótulo fijo del cliente 'dirige · reparte · revisa', sin campo en el endpoint\",\"alternativas\":[\"texto libre de lo que hace el orquestador (no existe fuente)\",\"campo rol en el servidor\"],\"criterio\":\"La acción en curso en palabras no existe en los datos; la herramienta sí, y el rol es una etiqueta de la vista, no un dato\",\"fuente\":\"packages/server/src/agentes.ts:94,688 (ultimaHerramienta)\",\"reversion\":\"Quitar ultimaHerramienta de sesiones y la línea ahora\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:54.102Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-004\",\"pregunta\":\"¿Cómo se arma el catálogo de agentes (NUEVO 5)?\",\"eleccion\":\"Unión de .claude/agents del proyecto y ~/.claude/agents (nombre del frontmatter, agrupado por origen: proyecto / usuario) más los tipos vistos en meta.json de la sesión (grupo 'Integrados usados'); la cuenta es el número de subagentes de ese tipo en la sesión. Sin iconos ni categorías temáticas\",\"alternativas\":[\"lista fija de integrados y categorías del prototipo (Exploración, Calidad…)\",\"omitir el catálogo\"],\"criterio\":\"Los integrados (Explore, Plan…) no viven en archivos y las categorías temáticas no existen en ninguna fuente; agrupar por origen es honesto\",\"fuente\":\"~/.claude/agents/saicloud/*.md (frontmatter name); meta.json agentType\",\"reversion\":\"Quitar catalogo del resumen y el bloque de la vista\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:54.575Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-005\",\"pregunta\":\"¿Qué es el registro (NUEVO 6)?\",\"eleccion\":\"Los hechos con hora que ya existen: eventos de la delegación (decision, stop, close, note, finish) y la hora de fin de cada subagente (finesDeSubagentes); los últimos 12, sin texto de prompts, con el detalle de la delegación recortado\",\"alternativas\":[\"registro de cada herramienta de cada transcript\",\"omitir\"],\"criterio\":\"Los eventos de delegación y los fines ya se leen; las herramientas por transcript expondrían mucho volumen y contenido\",\"fuente\":\"packages/engine/src/delegation.ts:59-68; packages/server/src/agentes.ts:375\",\"reversion\":\"Quitar registro del resumen y el bloque\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:55.051Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-006\",\"pregunta\":\"¿Las notas «antes de un plan / antes de terminar» (NUEVO 7) entran?\",\"eleccion\":\"No: se dejan fuera del alcance. Son políticas del orquestador sin fuente en los datos; mostrarlas fijas las haría pasar por datos de la corrida\",\"alternativas\":[\"texto fijo en el cliente\",\"leerlas de .valmen/rules\"],\"criterio\":\"Regla del PO: lo que no tiene fuente real no se inventa\",\"fuente\":\"docs/disenos/mission-control/corrida-mapa-v2.html:241\",\"reversion\":\"No aplica: no se implementa\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:55.535Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-007\",\"pregunta\":\"¿Se agranda llamadas para mostrar todas las herramientas (NUEVO 8)?\",\"eleccion\":\"No: se mantienen las 5 mayores y «otras»; el total ya es herramientas\",\"alternativas\":[\"devolver todas las llamadas\"],\"criterio\":\"Evita cambiar la forma ya probada y el peso del endpoint; la barra «otras» ya informa el resto\",\"fuente\":\"packages/server/src/resumen-corrida.ts:98-108\",\"reversion\":\"No aplica\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:56.015Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-008\",\"pregunta\":\"¿Cómo se anima el mensajero y qué lo dispara?\",\"eleccion\":\"Un canvas con dibujarPersonaje de sprites.js importado en diferido; un mensajero lleva la tarjeta del orquestador a un subagente cuando aparece o su estado cambia a trabajando entre dos refrescos, y la devuelve cuando pasa a termino o sube entregas. Sin cambios, el personaje queda quieto. Botón Pausar y prefers-reduced-motion (sin movimiento, solo estado)\",\"alternativas\":[\"bucle continuo simulado como el prototipo\",\"solo CSS\"],\"criterio\":\"El PO pidió que siga cambios reales de estado, no un bucle\",\"fuente\":\"packages/server/web/agentes/mundos/sprites.js:67 (dibujarPersonaje); index.html:11544 (patrón reduced-motion)\",\"reversion\":\"Quitar el canvas y el botón; el mapa v1 queda\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-30T02:42:56.488Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-009\",\"pregunta\":\"¿Se parte el ticket por el tope de 900 líneas?\",\"eleccion\":\"No se parte: se estiman unas 780 líneas entre producción y pruebas; si la implementación las pasa se parte en endpoint primero y vista después\",\"alternativas\":[\"partir ya\"],\"criterio\":\"Debajo del tope delivery-budget; un corte serían dos tickets con su código y pruebas cada uno\",\"fuente\":\".valmen/config.yaml:33\",\"reversion\":\"Dividir el ticket\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-30T02:43:14.906Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-30T02:45:58.075Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:427a8846fa19ac9cd212aced044ceb82b91286f266997afe1ada4a979c414aa8\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261129-FEATURE-WEB-MAPA-CORRIDA-V2-20261129-analysis-2\",\"receiptStateHash\":\"sha256:5df25c3157ce6c2c9f5a034d53d7f1089130a572b2b8444351e3130383a06839\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-30T02:46:13.941Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-30T02:53:01.310Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:4786e09f75240f28e50d5053bb68801fd0230307dbca186acf9270272b13078a\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-WEB-MAPA-CORRIDA-V2-20261129-plan-3\",\"receiptStateHash\":\"sha256:e9e49a6f1835fbdc6e92897d4909c960ff8ece4bed9144114e2463a6d9a73836\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-30T02:53:02.136Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:4786e09f75240f28e50d5053bb68801fd0230307dbca186acf9270272b13078a."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-30T02:53:02.136Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-30T02:53:18.036Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-30T02:59:25.209Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-30T03:00:16.516Z",
    "action": "agent-decision",
    "actor": "cli",
    "details": "{\"id\":\"D-010\",\"pregunta\":\"La entrega suma unas 1.170 líneas contra el tope de 900: ¿se parte en dos tickets o sigue?\",\"eleccion\":\"Sigue en un solo ticket: el exceso son pruebas (551 líneas contra 300 previstas); el código de producción suma unas 617, bajo el tope, y ya está separado por archivo (endpoint en resumen-corrida.ts y agentes.ts, vista en index.html)\",\"alternativas\":[\"Partir en endpoint y vista, dos tickets dependientes con análisis y plan propios\",\"Recortar pruebas para entrar en el tope\"],\"criterio\":\"El tope protege la revisabilidad del cambio. Partir después de implementar duplica análisis, plan y revisión del mismo código sin reducir lo que se revisa, y recortar pruebas baja la cobertura. revision-previa acepta «sigue: <motivo>»\",\"fuente\":\"packages/engine/src/revision-previa.ts:169-171; .valmen/config.yaml:33\",\"reversion\":\"Abrir el ticket de la vista y mover index.html a su rama; el endpoint queda en este\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-30T03:00:17.335Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"La entrega real supera el tope por las pruebas; se decide seguir (D-010)\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:4786e09f75240f28e50d5053bb68801fd0230307dbca186acf9270272b13078a\",\"planHash\":\"sha256:cf42795ed94a3540e764c0db7b97bc054a521b8cc373e88fd5146b8adc9906f7\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-30T03:03:27.880Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:cf42795ed94a3540e764c0db7b97bc054a521b8cc373e88fd5146b8adc9906f7\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-WEB-MAPA-CORRIDA-V2-20261129-plan-4\",\"receiptStateHash\":\"sha256:f08429e30626650d18ebe0ece8987fca89f98dd17123ff75164edc37443665df\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-30T03:03:33.169Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-30T03:03:37.416Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":1168,\"borradas\":33,\"total\":1201,\"tope\":900,\"pasaElTope\":true,\"via\":\"worktree\",\"rutas\":[\"packages/server/src/agentes.ts\",\"packages/server/src/resumen-corrida.ts\",\"packages/server/web/index.html\",\"tests/mapa-corrida-v2.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:28.377Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:29.252Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:30.483Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:33.970Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:34.291Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:35.298Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:36.102Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:36.931Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-30T03:08:37.685Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:29.722Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:47.118Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:47.852Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:48.505Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:49.202Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:49.886Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:50.560Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:51.227Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:51.910Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:52.582Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-29",
    "at": "2026-11-30T03:11:59.412Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-29",
    "at": "2026-11-30T03:12:17.301Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":322,\"borradas\":24,\"total\":346,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/src/resumen-corrida.ts\",\"packages/server/web/index.html\",\"tests/mapa-corrida-v2.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-29",
    "at": "2026-11-30T03:14:12.250Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-29",
    "at": "2026-11-30T03:20:29.399Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-29",
    "at": "2026-11-30T03:20:32.905Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-048",
    "date": "2026-11-29",
    "at": "2026-11-30T03:20:33.225Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-049",
    "date": "2026-11-29",
    "at": "2026-11-30T03:20:34.301Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-050",
    "date": "2026-11-29",
    "at": "2026-11-30T03:20:35.183Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-051",
    "date": "2026-11-29",
    "at": "2026-11-30T03:20:36.036Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-052",
    "date": "2026-11-29",
    "at": "2026-11-30T03:20:36.945Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-053",
    "date": "2026-11-29",
    "at": "2026-11-30T03:22:09.172Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-054",
    "date": "2026-11-29",
    "at": "2026-11-30T03:22:22.565Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-055",
    "date": "2026-11-29",
    "at": "2026-11-30T03:22:23.131Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-056",
    "date": "2026-11-29",
    "at": "2026-11-30T03:22:23.612Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-057",
    "date": "2026-11-29",
    "at": "2026-11-30T03:22:27.942Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-058",
    "date": "2026-11-29",
    "at": "2026-11-30T03:22:46.196Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":105,\"borradas\":3,\"total\":108,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/src/resumen-corrida.ts\",\"packages/server/web/index.html\",\"tests/mapa-corrida-v2.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-059",
    "date": "2026-11-29",
    "at": "2026-11-30T03:25:55.685Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-060",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:14.129Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-061",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:15.156Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-062",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:16.925Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-063",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:17.876Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-064",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:19.120Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-065",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:20.422Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-003 para POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-066",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:21.614Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-004 para POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-067",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:22.746Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-006 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-068",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:23.728Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-069",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:24.664Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-070",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:25.617Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-071",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:26.620Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-072",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:27.606Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-073",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:28.525Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Se ve bien, cierra\",\"source\":\"cli\",\"ratifica\":[\"D-001\",\"D-002\",\"D-003\",\"D-004\",\"D-005\",\"D-006\",\"D-007\",\"D-008\",\"D-009\",\"EVENT-012\",\"EVENT-014\",\"D-010\",\"EVENT-021\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-074",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:29.596Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-075",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:32.319Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-076",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:32.693Z",
    "action": "criteria-marked",
    "actor": "cli",
    "details": "Criterio(s) manual(es) marcado(s) por la confirmación de quien los probó (2): «C16. A 375x812 el mapa no desborda horizontalmente en ambos », «C17. En escritorio el mapa muestra el mensajero en ambos tem». Palabras: «Se ve bien, cierra»"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-077",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:33.053Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-006."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-078",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:33.391Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-079",
    "date": "2026-11-29",
    "at": "2026-11-30T03:28:33.668Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
