---
schema_version: 2
id: FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129
title: Mapa visual del flujo de la corrida con orquestador, herramientas y subagentes en ejecución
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

# FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129

## Solicitud original

Pedido del PO del 2026-11-29 al ver la vista Corrida (#/resumen): «no veo como algo visual, mira por ejemplo ese pantallazo que se vea algo así sesión y agentes de que se pueda ver el flujo de la corrida, más visual». Su decisión de registro por AskUserQuestion: «Ticket en vista-corrida (Recomendado)». El pantallazo de referencia está en .valmen/features/vista-corrida/assets/ (referencia-mapa-agentes.jpg). Es un «mapa de agentes» que muestra: el orquestador arriba, con modelo y esfuerzo; sus herramientas, con barras de llamadas por herramienta; los agentes disponibles; los subagentes en ejecución, con modelo, tarea y estado; y el retorno de cada entrega al orquestador, con flechas de flujo. Se pide que la vista Corrida muestre ese flujo de forma visual, por feature en curso y con los datos que ya entregan GET /api/corrida/resumen (sesiones, herramientas, tramo) y /api/corrida/agentes. El tema debe ser claro y oscuro, con solo variables del tema, y pensado primero para el celular. No se copia el diseño ni los recursos del pantallazo: es una referencia de qué información mostrar.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
Ninguno.

## Descripción funcional

- Alcance: la vista Corrida (`#/resumen`) pinta, dentro de la tarjeta de cada feature en curso, un mapa visual del flujo: el orquestador arriba (modelo, esfuerzo, estado), sus herramientas con barras de llamadas, los subagentes en ejecución (modelo, tarea, ticket, estado, herramienta actual) y una línea de retorno al orquestador con las entregas ya hechas. El endpoint `GET /api/corrida/resumen` crece de forma aditiva para entregar lo que falta.
- Usuario o rol afectado: el PO que sigue la corrida desde el celular (375x812) o el escritorio, por la vista `#/resumen` y por el acceso remoto.
- Comportamiento actual: `tarjetaDeResumen` (`packages/server/web/index.html:11575`) lista cada sesión como una fila de texto (agente, ticket, modelo, estado) sin tarea, sin desglose de herramientas y sin relación visual entre orquestador y subagentes; el PO la ve como texto plano, no como flujo.
- Comportamiento esperado: por feature, un mapa vertical (una columna en el celular) con nodos y conectores hechos con CSS y variables del tema: orquestador -> herramientas (barras proporcionales de llamadas por herramienta) -> subagentes en ejecución -> retorno al orquestador. Claro y oscuro, solo variables del tema, sin colores a mano y sin copiar el estilo del pantallazo de referencia (`.valmen/features/vista-corrida/assets/referencia-mapa-agentes.jpg`, que solo dice qué información mostrar).

### Supuestos y decisiones pendientes

Ninguno. Decisiones del agente (a registrar con `valmen agent-decision` al implementar): la tarea del subagente sale de `descripcion` (meta.json), ya pública en `/api/corrida/agentes`; el desglose son nombres de herramienta y conteos, nunca entradas ni resultados.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): no es un defecto sino un dato que falta y una presentación plana, comprobados leyendo el código (sin hipótesis): (1) en `packages/server/src/agentes.ts:274` el lector solo hace `lectura.herramientas += 1` por cada bloque `tool_use`; el nombre ya está leído en `agentes.ts:275` pero solo se guarda el último (`agentes.ts:277`), así que ningún endpoint puede dar llamadas por herramienta: de ahí que no se puedan dibujar barras. (2) La fila de sesión del resumen (`packages/server/src/resumen-corrida.ts:58-67`, armada en `resumen-corrida.ts:256-269`) copia agente, ticket, modelo, esfuerzo, estado y `herramientas`, pero no `descripcion` (la tarea; `agentes.ts:448-458` la lee del meta.json y `AgenteDeCorrida` la trae) ni `ultimaHerramienta`. (3) Los subagentes terminados se descartan en `resumen-corrida.ts:150`, así que no hay forma de contar entregas. (4) `tarjetaDeResumen` pinta cada sesión como una fila de texto (`packages/server/web/index.html:11604-11618`, estilos `.res-sesion` en `:2531-2550`): sin nodos, sin conectores, sin barras. Esas cuatro piezas son la causa de que el PO vea texto y no un flujo.
- Hipótesis pendientes: (H1) el desglose por herramienta de un subagente largo puede tener muchas herramientas distintas; se limita a las 5 de más llamadas y un «otras». (H2) el esfuerzo del orquestador puede venir `null` si el transcript no lo trae; el nodo dice «esfuerzo sin declarar». Se confirman con datos reales al implementar.
- Consumidores afectados: `GET /api/corrida/resumen` (`packages/server/src/server.ts:1201`; pruebas `tests/resumen-corrida.test.ts`, `tests/vista-resumen-corrida.test.ts`); `leerAgentesDeCorrida`/`GET /api/corrida/agentes` (`agentes.ts:641-648`, `server.ts:1167`; pruebas `tests/vista-corrida.test.ts`, `tests/actividad-agentes.test.ts`, `tests/agentes-obsoletos.test.ts`) que NO deben cambiar de forma; la vista Agentes con su escena animada no se toca.
- Archivos y flujo investigados: `packages/server/src/agentes.ts` (lectura de transcripts, caché por firma, lista blanca), `packages/server/src/resumen-corrida.ts` (`leerResumenDeCorrida`), `packages/server/src/server.ts:1159-1215`, `packages/server/web/index.html` (`tarjetaDeResumen` :11575, `vistaResumenCorrida` :11632, estilos :2457+, tokens de tema :76 y :118 con `prefers-color-scheme`), reglas `.valmen/rules/estandares-proceso.md` y el pantallazo de referencia.
- Riesgos y compatibilidad: privacidad, porque el resumen se sirve fuera de la máquina: solo se agregan nombres de herramienta, conteos, `descripcion` recortada con `recortar` (`agentes.ts:73`) y estado, jamás texto de prompts ni de resultados. Compatibilidad: campos nuevos opcionales; `leerAgentesDeCorrida` descarta los campos nuevos como ya hace con `herramientas` (`agentes.ts:646`), así la forma pública de `/api/corrida/agentes` queda idéntica. Un cliente viejo ignora los campos. El mapa debe degradar con `sesiones` vacías y con campos ausentes. Colores: solo `var(--...)`; `revisar_presentacion` lo comprueba.
- Impactos de sync, migración, Docker o despliegue: ninguno (solo lectura de transcripts y presentación web; sin datos sincronizados, sin migración, sin imagen ni despliegue).

## Plan

- Gate de plan y aprobación: política por defecto (APPROVE: `valmen approve-by-authorization`; REVIEW: `valmen review-agent --record`); evaluador cascade, porque el plan toca código.
- Pasos ordenados:
  1. Pruebas primero, en rojo: crear `tests/mapa-flujo-corrida.test.ts` con una prueba por criterio automatizable y confirmar que fallan sin el código (C1-C9, C11).
  2. `packages/server/src/agentes.ts`: en `Lectura` agregar `llamadas: Record<string, number>`, contado junto a `herramientas += 1` (:274); exponerlo solo en `AgenteConHerramientas` y en `leerAgentesConHerramientas`; `leerAgentesDeCorrida` lo descarta como ya descarta `herramientas` (:646); `AgenteDeCorrida` no cambia (C1, C2).
  3. `packages/server/src/resumen-corrida.ts`: ampliar la fila de `sesiones` con `descripcion` recortada y `llamadas` (lista `{nombre, cuenta}` de las 5 mayores más «otras»), y agregar `entregas` por feature (subagentes terminados de sus tickets), sin quitar campos (C1, C3, C4).
  4. `packages/server/web/index.html`: función `mapaDeFlujo(f)` que `tarjetaDeResumen` (:11575) llama en lugar de la lista de filas: nodo del orquestador, barras de herramientas, nodos de subagentes y conector de retorno; estilos `.mapa-*` solo con `var(--...)`, una columna en el celular y dos desde 720 px, `aria-label` por nodo; con sesiones vacías muestra «Sin sesiones vivas» y tolera campos ausentes (C5, C6, C7, C8, C9, C11).
  5. Regresión: correr `tests/resumen-corrida.test.ts`, `tests/vista-resumen-corrida.test.ts` y `tests/vista-corrida.test.ts` sin editarlos (C10).
  6. Verificación en el navegador con el servidor local: a 375x812 y en escritorio, en tema claro y en tema oscuro (C12, C13, C14); y `revisar_presentacion` sobre `packages/server/web/index.html` (C15).
  7. `valmen secrets`, contrato de pruebas en `## Pruebas` y paso a `awaiting_user_tests` (sin commit hasta confirmar).
- Impactos declarados: sincronización: ninguno (no hay datos sincronizados ni clientes por actualizar; campos aditivos que un cliente viejo ignora). Migración: ninguna. Contenedores: ninguno (sin imagen ni publicación).
- Tamaño previsto: unas 450 líneas (140 de producción, 310 de pruebas), 15 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit de la entrega con `git revert`; no hay datos persistidos ni migración, y los campos nuevos solo se calculan al leer.

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1: `GET /api/corrida/resumen` trae por sesión `llamadas` con el conteo de llamadas por nombre de herramienta
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C1:" -->
- [x] C2: la forma pública de `GET /api/corrida/agentes` no cambia: sus filas no traen `llamadas` ni `herramientas`
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C2:" -->
- [x] C3: cada subagente del resumen trae su tarea, la `descripcion` recortada
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C3:" -->
- [x] C4: el resumen cuenta las `entregas` de la feature, los subagentes terminados
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C4:" -->
- [x] C5: la vista pinta por feature el nodo del orquestador con su modelo
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C5:" -->
- [x] C6: la vista pinta las barras de herramientas con ancho proporcional a las llamadas
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C6:" -->
- [x] C7: la vista pinta cada subagente en ejecución con su tarea
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C7:" -->
- [x] C8: la vista pinta el retorno al orquestador con el número de entregas
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C8:" -->
- [x] C9: la vista sin sesiones vivas muestra «Sin sesiones vivas»
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C9:" -->
- [x] C10: las pruebas existentes del resumen, de su vista y de la vista Corrida siguen en verde sin editarse
      <!-- test: npx vitest run tests/resumen-corrida.test.ts tests/vista-resumen-corrida.test.ts tests/vista-corrida.test.ts -->
- [x] C11: los estilos `.mapa-*` usan solo variables del tema, sin colores a mano
      <!-- test: npx vitest run tests/mapa-flujo-corrida.test.ts -t "C11:" -->
- [x] C12: a 375x812 el mapa no desborda en horizontal
      <!-- verify: manual -->
- [x] C13: el mapa se lee bien en tema claro
      <!-- verify: manual -->
- [x] C14: el mapa se lee bien en tema oscuro
      <!-- verify: manual -->
- [x] C15: `revisar_presentacion` no reporta colores a mano nuevos en `packages/server/web/index.html`
      <!-- verify: manual -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "Las barras de herramientas cortan el nombre",
    "status": "closed",
    "severity": "low",
    "actual": "En escritorio y a 375 px, en ambos temas, .mapa-barra tiene ancho proporcional a su cuenta y overflow hidden con ellipsis: las barras de pocas llamadas muestran «mc…» o «mcp__…», y tres herramientas mcp__* distintas no se distinguen",
    "expected": "El nombre (corto: sin el prefijo mcp__<servidor>__) y la cuenta se leen completos en cada barra, y la barra conserva su ancho proporcional",
    "evidence": [
      "EVIDENCE-005"
    ],
    "affected_files": [
      "packages/server/web/index.html"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  }
]
```

## Implementación

- Pruebas primero: `tests/mapa-flujo-corrida.test.ts` (11 pruebas; 10 en rojo antes del código, la de C2 era de resguardo).
- `packages/server/src/agentes.ts`: `llamadas` por nombre de herramienta en `Lectura`, expuesto solo en `AgenteConHerramientas`; `leerAgentesDeCorrida` lo descarta (C1, C2).
- `packages/server/src/resumen-corrida.ts`: por sesión `descripcion` (recortada) y `llamadas` (5 mayores + «otras»); por feature `entregas` (subagentes terminados de sus tickets) (C1, C3, C4).
- `packages/server/web/index.html`: `mapaDeFlujo` y `barrasDeHerramientas` reemplazan la lista de filas; estilos `.mapa-*` con variables del tema; el nodo de subagente conserva la clase `res-sesion` para no editar las pruebas existentes.
- `valmen ux review`: 0 colores fijos. `valmen secrets`: limpio.

## Pruebas

Directorio: raíz del repositorio (o del worktree). Requisitos: Node 24, `npm install` hecho.

Automáticas (resultado esperado: todas en verde):
- `npx vitest run tests/mapa-flujo-corrida.test.ts` (C1-C9, C11)
- `npx vitest run tests/resumen-corrida.test.ts tests/vista-resumen-corrida.test.ts tests/vista-corrida.test.ts` (C10, sin editarlas)

Manuales (C12-C15), servidor local con una corrida en curso, vista `#/resumen`:
1. 375x812: abrir `#/resumen`; el mapa (orquestador, barras, subagentes, retorno) está en una columna y la página no se desplaza en horizontal (C12).
2. Escritorio: los subagentes van en dos columnas desde 720 px.
3. Tema claro: textos y barras legibles, el nodo del orquestador resalta con el acento (C13).
4. Tema oscuro: igual (C14).
5. Sin sesiones vivas: la tarjeta dice «Sin sesiones vivas».
6. `revisar_presentacion` sobre `packages/server/web/index.html`: sin colores a mano nuevos (C15).

- Resultado del PO: falló — «Sí, corrige (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

- Resultado del PO: pasaron — «Apruebo y cierra (Recomendado)» (Juan David Andrade, Mission Control, 2026-11-29)

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:61699168e7ea6bbe2f007e60f68b06ee86424eb542b81dd4457ed04c52b2b430",
    "environment": "local: Mission Control en 127.0.0.1:4183, escritorio y 375x812, claro y oscuro",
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
      "Las barras de herramientas cortan el nombre (POINT-001)"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:99ed1ce5ac6f1347e64b66b07b10892864ba13d1f1012203f1d890164d1f5e63",
    "environment": "local: Mission Control, escritorio y 375x812, claro y oscuro, main b344f4f7",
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
    "result": "approved",
    "findings": [],
    "correction": null,
    "po_confirmation": "Apruebo y cierra (Recomendado)",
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
    "kind": "x-suite",
    "description": "Suite del sprint S3 de vista-corrida en verde: `npx vitest run`",
    "reference": "commit:b344f4f7f4186b9c5d5ad922003eeb912fa99ea0",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E del mapa sobre main b344f4f7: en el navegador, en escritorio y a 375x812, en claro y oscuro, #/resumen muestra el orquestador, las barras de herramientas con nombres cortos y la cuenta completa, el subagente en ejecución y el retorno «N entregas de vuelta al orquestador». scrollWidth 375, .mapa 309/309, contraste de 5.01:1 o más. GET /api/corrida/resumen con llamadas, descripcion y entregas",
    "reference": "commit:b344f4f7f4186b9c5d5ad922003eeb912fa99ea0",
    "point_id": null,
    "affected_files": [
      "packages/server/web/index.html",
      "packages/server/src/resumen-corrida.ts",
      "packages/server/src/agentes.ts",
      "tests/mapa-flujo-corrida.test.ts"
    ]
  },
  {
    "id": "EVIDENCE-005",
    "date": "2026-11-29",
    "kind": "automated-test",
    "description": "pruebas del ticket y su regresión en verde; suite S3 6446 en verde; navegador: C12-C14 y POINT-001 pasan",
    "reference": "worktree:sha256:99ed1ce5ac6f1347e64b66b07b10892864ba13d1f1012203f1d890164d1f5e63",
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
    "po_confirmation": "Apruebo y cierra (Recomendado)"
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
    "technical_summary": "Mapa del flujo en #/resumen (orquestador, barras de herramientas, subagentes y retorno) con variables del tema; GET /api/corrida/resumen suma llamadas, descripcion y entregas de forma aditiva",
    "functional_summary": "El PO ve en la vista Corrida el flujo de la corrida: el orquestador, qué herramientas usa, los subagentes en ejecución y lo que vuelve",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": null,
    "release_impact": "ninguno: interfaz y endpoint aditivo"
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
    "source": "manual: sesión orquestadora de la corrida vista-corrida (Opus 5.5) con subagentes Sonnet 5.5; sirvió varios tickets, así que no se reparten números",
    "confidence": "low",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 5 tickets (SECURITY-SERVICES-TOKEN-ACCESO-REMOTO-20261129 ×46, FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129 ×36, FEATURE-WEB-VISTA-CORRIDA-CELULAR-20261129 ×33, FEATURE-SERVER-RESUMEN-CORRIDA-20261129 ×30, SECURITY-WEB-TOKEN-SOLO-MEMORIA-PESTANA-20261129 ×5), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 58271837 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: vista-corrida\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a9f034e3e6fc37712",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 15 intervención(es) sobre el registro, 0 con fallo. 15 de 28 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 7 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 3080255 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 135942,
    "output_tokens": 20506,
    "total_tokens": 3236703,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-a9f034e3e6fc37712",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-aeb6d022bdb5c7498",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Agente claude-code. 5 intervención(es) sobre el registro, 0 con fallo. 5 de 22 mensajes tocaron el registro. Subagente de la sesión 4fe2d339-24e4-4664-a163-3ff4bbadad17; su gasto no está en la madre. Duró 3 min. La entrada incluye la creación de caché y la salida incluye el razonamiento. El total incluye la caché leída. Caché leída 2396146 tokens. Sesión \"Sesión de Claude Code\". Costo: suscripción; no es cero, el origen no declara un costo por token. Se registran los tokens.",
    "input_tokens": 96174,
    "output_tokens": 19625,
    "total_tokens": 2511945,
    "estimated_cost_usd": null,
    "source": "claude:4fe2d339-24e4-4664-a163-3ff4bbadad17/agent-aeb6d022bdb5c7498",
    "confidence": "high",
    "id": "CONSUMO-004"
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
    "at": "2026-11-29T23:03:05.749Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T23:04:39.113Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T23:06:19.657Z",
    "action": "analysis-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:e13949a58ea58fdc3310244be313c53fd062bec751db6bab054da5ba498470bd\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"analysis\",\"receiptId\":\"GR-20261129-FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129-analysis-2\",\"receiptStateHash\":\"sha256:60faa25fd34b083dfd3dc481c3150ef0f026e0fef1156f8acd688ef6007bb517\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T23:06:20.551Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T23:10:13.769Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"autorización POLITICA-POR-DEFECTO\",\"source\":\"autorizacion\",\"quote\":\"Y podemos corregir esos hallazgos por ejemplo en el primero la politica por defecto debería cubrir todos\",\"planHash\":\"sha256:ba71e22584ae5291c3318a2c7e7cd96aa8cc1b7a6e19487ecdac66b964695103\",\"authorizationId\":\"POLITICA-POR-DEFECTO\",\"authorizationHash\":\"sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9\",\"stage\":\"plan\",\"receiptId\":\"GR-20261129-FEATURE-WEB-MAPA-FLUJO-CORRIDA-20261129-plan-3\",\"receiptStateHash\":\"sha256:7ed1f98672c58f7d1edae4a134dec88b166b8a38f7479fadac676c1428a46aaf\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T23:10:34.472Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: autorización POLITICA-POR-DEFECTO (fuente autorizacion, hash sha256:4d0ec2c19749bb90702cb7df2e9a4981ebc4a2d96739e8f945d5c9a98a863bc9), plan sha256:ba71e22584ae5291c3318a2c7e7cd96aa8cc1b7a6e19487ecdac66b964695103."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T23:10:34.472Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T23:12:03.324Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T23:12:44.703Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T23:13:18.664Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T23:13:33.652Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":561,\"borradas\":18,\"total\":579,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/src/agentes.ts\",\"packages/server/src/resumen-corrida.ts\",\"packages/server/web/index.html\",\"tests/mapa-flujo-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T23:15:49.525Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T23:16:28.845Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: fallo."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T23:16:29.212Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T23:16:30.166Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T23:16:30.864Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T23:16:31.539Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T23:16:32.222Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T23:18:37.974Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T23:18:38.458Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T23:18:38.913Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T23:19:06.780Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T23:19:07.387Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T23:19:19.871Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":28,\"borradas\":3,\"total\":31,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/server/web/index.html\",\"tests/mapa-flujo-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:25.448Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:26.172Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:54.093Z",
    "action": "user-tests-result",
    "actor": "cli",
    "details": "Juan David Andrade anotó el resultado de sus pruebas: pasaron."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:54.489Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:55.528Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:56.273Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:56.948Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:57.632Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:58.313Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:58.980Z",
    "action": "agent-decisions-ratified",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"quote\":\"Apruebo y cierra (Recomendado)\",\"source\":\"cli\",\"ratifica\":[\"EVENT-003\",\"EVENT-005\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-29T23:23:59.675Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-29T23:24:01.800Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-29T23:24:02.122Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-29T23:24:02.435Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-29T23:24:02.770Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-29T23:24:03.047Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-29T23:24:03.300Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
