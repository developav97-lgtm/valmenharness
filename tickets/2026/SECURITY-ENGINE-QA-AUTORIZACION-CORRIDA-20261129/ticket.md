---
schema_version: 2
id: SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129
title: delegation grant crea la autorización de QA acotada a la corrida y vence con ella
type: SECURITY
module: ENGINE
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

# SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129

## Solicitud original

Parte del sprint: La delegación crea, acota y vence sola la autorización de QA por agente de la corrida, con la regla del proyecto reescrita, y el drift deja de bloquear por miembros exportados de un objeto.
- R-QAC-001: `delegation grant` DEBE crear la autorización de QA por agente de la corrida
- R-QAC-002: La autorización de la corrida NO DEBE cubrir lo que es de una persona
- R-QAC-003: La autorización de la corrida DEBE vencer con la delegación
- R-QAC-007: La regla del proyecto DEBE reflejar la nueva autoridad
Viene de una feature descompuesta en sprints; su plan completo está en el tickets.yaml de la feature.

Comportamiento esperado: `delegation grant` DEBE crear la autorización de QA por agente de la corrida La autorización de la corrida NO DEBE cubrir lo que es de una persona La autorización de la corrida DEBE vencer con la delegación La regla del proyecto DEBE reflejar la nueva autoridad
Comportamiento actual: la spec no lo declara; se establece en el análisis, leyendo el código.

### Supuestos y decisiones pendientes

<!-- Si el pedido nombra algo que el código no tiene —parámetro, permiso,
campo, bandera, columna, migración— y no lo especifica, listá cada elemento
con su pregunta antes de avanzar a análisis; el análisis no planifica sobre
la adivinanza. Si no hay ninguno, escribí «Ninguno» y seguí. -->
El pedido nombra una «autorización de QA de la corrida» que el código no tiene. Se traduce a campos reales en el Diagnóstico; lo que es de seguridad y no se puede validar en código queda aquí, con la opción conservadora propuesta, para que lo decida la persona al aprobar el plan (el ticket es SECURITY):

1. **Canal MCP.** `delegar_corrida` (`packages/mcp/src/tools.ts:3528`) también llama a `grantDelegation`. Si la creación se pone dentro de `grantDelegation`, una herramienta MCP crearía una autorización de QA, y hoy eso está prohibido (`packages/engine/src/qa-authorization.ts:6-7`, `tests/autorizacion-qa-canales.test.ts:364`). Pregunta: ¿la autorización de la corrida la crea solo `valmen delegation grant` por el CLI, y `delegar_corrida` registra la delegación sin autorización y lo dice? Propuesta conservadora: sí, solo el CLI.
2. **Sesión desatendida.** `exigirCanalHumano` (`qa-authorization.ts:108`) rechaza crear con `VALMEN_UNATTENDED`, pero `grantDelegation` (`packages/engine/src/delegation.ts:99`) no mira esa marca. Pregunta: ¿un `delegation grant` desatendido registra la delegación sin autorización de QA, o falla entero? Propuesta conservadora: registra la delegación y no crea la autorización, avisándolo en la salida.
3. **Fuente.** La autorización necesita un `source`. Pregunta: ¿se usa una fuente propia (`delegacion`) que el motor acepta sin estar en `qa-authorization-sources`, porque no la crea `qa-authorize create`, o se exige declararla en `.valmen/config.yaml`? Propuesta conservadora: fuente `delegacion`, aceptada solo por la función de la corrida y nunca por `crearAutorizacion`, para que `qa-authorize create --source delegacion` siga fallando.
4. **Tope de vigencia.** La spec dice que vence con la delegación (R-QAC-003). Pregunta: ¿lleva además un `validUntil` de respaldo para una delegación que nunca se termina? Propuesta conservadora: sí, 30 días, el valor por defecto de `qa-authorize create` (`packages/cli/src/commands.ts:3466`).

**Decididas por el PO el 2026-11-29** (AskUserQuestion «Apruebo análisis y las 4 (Recomendado)», recibo del gate analysis): las cuatro propuestas conservadoras, tal como están escritas arriba (1 solo el CLI, 2 desatendido registra y avisa, 3 fuente `delegacion`, 4 respaldo a 30 días). No queda ningún supuesto sin decidir.

## Descripción funcional

- Alcance: el motor de autorizaciones de QA por agente (`packages/engine/src/qa-authorization.ts`), la delegación (`packages/engine/src/delegation.ts` y `packages/cli/src/delegation.ts`), la elegibilidad (`packages/engine/src/qa-eligibility.ts`), el listado de `qa-authorize list` y la regla de «Acciones que nunca se automatizan» (`packages/adapter/src/templates.ts:111`, que `valmen sync` proyecta en `AGENTS.md:244`). Cubre R-QAC-001, R-QAC-002, R-QAC-003 y R-QAC-007. El cierre sin sombra (R-QAC-004) y la ratificación (R-QAC-005) son de FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129, que depende de este.
- Usuario o rol afectado: el PO que delega una corrida, y el orquestador que corre la QA por agente de esos tickets.
- Comportamiento actual: `valmen delegation grant` solo escribe el renglón `grant` en `.valmen/delegations/DEL-….jsonl`. Para que la QA por agente cubra un ticket de la corrida, el PO tiene que correr a mano `valmen qa-authorize create` con tipos, módulos, cupo y días. Esa autorización no queda atada a la delegación: cubre cualquier ticket de esos tipos y módulos, esté o no en la corrida, y sigue vigente hasta su `validUntil` aunque la delegación termine.
- Comportamiento esperado: `delegation grant --quote "<frase>"` crea además una autorización de QA por agente ligada a esa `DEL-…`, con la frase del PO como cita. Cubre solo los tickets de la delegación que son de un tipo autorizable (FEATURE, BUGFIX, IMPROVEMENT, CHORE), de riesgo normal o menor y sin `sync_impact`, `migration_impact` ni `docker_impact`. Vence en cuanto termina la delegación (`delegation finish`) o cuando se revoca con `qa-authorize revoke`. `qa-authorize list` la muestra con su delegación. La regla del proyecto dice que esa autorización es la excepción y cita su origen. Las autorizaciones permanentes siguen siendo de una persona.

## Diagnóstico

- Causa comprobada (con `ruta:línea`): es una capacidad que falta, no un defecto. Se comprobó en el código:
  - `grantDelegation` (`packages/engine/src/delegation.ts:99-150`) valida la frase (`:103`) y el alcance (`:119-128`) y solo anexa el renglón `grant` (`:144`). No hay ninguna llamada al registro de autorizaciones. Lo mismo vale para sus dos entradas: el CLI (`packages/cli/src/delegation.ts:812`) y el MCP (`packages/mcp/src/tools.ts:3528`).
  - La autorización de QA (`QaAuthorization`, `packages/engine/src/qa-authorization.ts:26-43`) no tiene campos de delegación ni de tickets: su alcance es solo `types` + `modules` + `maxRisk`. `crearAutorizacion` (`:146`) exige módulos concretos y rechaza el comodín (`:181`), y pasa por `exigirCanalHumano` (`:108`), que pide una fuente de `qa-authorization-sources` y una sesión atendida.
  - `autorizacionQueCubre` (`:313-326`) busca por tipo, módulo y riesgo, nunca por id de ticket. Además, sus dos llamadores le pasan `riskLevel: "low"` fijo (`packages/engine/src/qa-eligibility.ts:113-117`, `packages/engine/src/qa-policy-close.ts:110-114`), así que el riesgo y los impactos los decide aparte la regla 3 (`qa-eligibility.ts:146-156`). Por eso no hay forma de acotar una autorización a los tickets de una corrida.
  - El estado de una autorización (`leerAutorizaciones`, `:273-300`) solo mira hash, revocación, `validUntil` y `validFrom`. Nada lo une a `delegationFinish` (`delegation.ts:211`), así que terminar una delegación (`finishDelegation`, `delegation.ts:246`) no invalida nada.
  - El hash (`hashDeAutorizacion`, `:67-82`) cubre una lista fija de campos. Un campo nuevo (`delegation`, `tickets`) que no entre en el hash se podría editar a mano sin que el registro lo detecte. Si en cambio entra cambiando la fórmula, rompe el hash de los renglones v1 existentes (que pasarían a «revocada», `:290-292`).
  - La regla «Crear o ampliar una autorización permanente de QA por agente… (sin herramienta MCP)» está en `packages/adapter/src/templates.ts:111` y se proyecta en `AGENTS.md:244`. `.valmen/rules/` no la contiene (`estandares-proceso.md`, `proyecto.md`, `stack.md`). La spec dice «en `.valmen/rules/`», pero la fuente real es la plantilla.
  - Precedente en la memoria (`buscar_memoria`): SECURITY-MC-AUTORIZACION-QA-20261005 (`tickets/2026/SECURITY-MC-AUTORIZACION-QA-20261005/ticket.md:46`) fijó el canal humano y la prohibición MCP, y SECURITY-ENGINE-CIERRE-AUTORIZADO-20260926 creó el registro permanente. Ningún aprendizaje cubre la autorización por delegación.
- Hipótesis pendientes:
  - H1 (diseño, para el plan): conviene una función propia, `crearAutorizacionDeCorrida`, en vez de relajar `crearAutorizacion`. Escribiría un renglón `version: 2` con `delegation: "DEL-…"` y `tickets: [...]` dentro del hash (una fórmula v2 que deja intacta la de v1). Así las barreras de `crearAutorizacion` siguen iguales para `qa-authorize create` y los renglones v1 conservan su hash. Hay que comprobar con pruebas que un renglón v1 existente sigue «vigente».
  - H2: el alcance de una delegación por feature sale de `delegatedTickets` (`delegation.ts:230`). Al hacer `grant`, los tickets pueden estar sin materializar (el grafo `tickets.yaml` existe antes que los `ticket.md`). Por eso la cobertura por tipo, riesgo e impactos tiene que evaluarse contra el frontmatter del ticket en el momento de la elegibilidad, no solo como foto al crear. Si no, un ticket que después declara `migration_impact` quedaría cubierto. Falta confirmar cómo se resuelve el tipo de un ticket sin materializar (el id lleva el tipo como prefijo, pero eso no se comprobó contra `readDecomposition`).
  - H3: que el estado «vencida por delegación terminada» se calcule leyendo `delegationFinish` dentro de `leerAutorizaciones` no crea un ciclo de imports: `delegation.ts` no importa `qa-authorization.ts`, se comprobó con grep. Falta comprobarlo con el build.
  - H4: el escenario de R-QAC-002 con `migration_impact` pide que el ticket «no es elegible por la autorización de la corrida». Hoy el impacto lo rechaza la regla `riesgo-e-impactos`, no la regla `autorizacion`. Para que la autorización de la corrida no cubra lo que es de una persona, tiene que excluirlo ella también, lo que pide pasar a `autorizacionQueCubre` los impactos y el id del ticket.
  - Las decisiones de canal MCP, sesión desatendida, fuente y tope de vigencia están en «Supuestos y decisiones pendientes».
- Consumidores afectados:
  - `elegibilidadQa` (`packages/engine/src/qa-eligibility.ts:100`) y `cerrarQaPorPolitica` (`packages/engine/src/qa-policy-close.ts:34`, llamada en `:110`): llaman a `autorizacionQueCubre` y tienen que pasar el id y los impactos del ticket.
  - `motivoDeConfirmacion` (`packages/engine/src/qa-policy-verify.ts:20`): busca la autorización por id y hash, y tiene que aceptar renglones v2.
  - `qaAuthorizeCommand list` (`packages/cli/src/commands.ts:3492-3502`): tiene que mostrar la `DEL-…`. `revoke` (`:3475`) sirve sin cambios.
  - Lecturas de la autorización: `ver_autorizaciones_qa` (`packages/mcp/src/tools.ts:2783`) y Mission Control (`packages/server/src/qa-autorizaciones.ts:31`, más la pantalla de autorizaciones). Los campos nuevos son aditivos.
  - La entrada `delegation grant` (`packages/cli/src/delegation.ts:812`), con su mensaje de salida; `delegation finish` (`:718`) no necesita escribir nada si el vencimiento se calcula al leer.
  - `delegar_corrida` (`packages/mcp/src/tools.ts:3528`), según la decisión 1.
  - La plantilla `packages/adapter/src/templates.ts:111` y su prueba `tests/plantillas-compactas.test.ts:212`, que exige la frase «autorización permanente de QA por agente».
  - Pruebas existentes que fijan el comportamiento de hoy y no deben ponerse en rojo: `tests/autorizacion-qa.test.ts`, `tests/autorizacion-qa-canales.test.ts` (sobre todo `:364`, ninguna herramienta MCP crea autorizaciones), `tests/delegation.test.ts`, `tests/delegation-mcp.test.ts`, `tests/qa-por-politica.test.ts` y `tests/qa-sombra.test.ts`.
- Archivos y flujo investigados: `packages/engine/src/delegation.ts` (grant `:99`, finish `:246`, `delegatedTickets` `:230`, `hardGateStop` `:345`); `packages/engine/src/qa-authorization.ts` (tipos `:21-24`, modelo `:26-53`, hash `:67`, canal `:108`, crear `:146`, revocar `:242`, estado `:273`, cobertura `:313`); `packages/engine/src/qa-eligibility.ts` (reglas `:113-247`); `packages/engine/src/qa-policy-close.ts:98-126`; `packages/engine/src/qa-policy-verify.ts:16-40`; `packages/cli/src/delegation.ts:712-748` y `:806-821`; `packages/cli/src/commands.ts:3433-3503`; `packages/mcp/src/tools.ts:3528-3538`; `packages/adapter/src/config.ts:1368` (fuentes); `packages/engine/src/approval-authorization.ts:380-440`, el precedente de una autorización versionada con su frase literal; `packages/adapter/src/templates.ts:103-113`; `AGENTS.md:236-246`. El flujo hoy es `delegation grant` → renglón `grant`; luego, `qa-authorize create` a mano → `authorizations.jsonl`; luego, `qa-eligibility` y el cierre por política → `autorizacionQueCubre` por tipo y módulo.
- Riesgos y compatibilidad:
  - Ampliación de autoridad (el riesgo principal del ticket): crear una autorización sin la frase literal, por un canal que el agente controla (MCP) o con un alcance mayor que la delegación habilitaría cierres sin una persona. Mitigación: la frase es obligatoria (ya lo es en `grantDelegation:103`), los tickets se fijan dentro del hash, los tipos nunca elegibles (`TIPOS_NUNCA_ELEGIBLES`, `qa-eligibility.ts:25`) quedan excluidos y la decisión 1 queda en manos de la persona.
  - Integridad del registro: el registro es append-only. Un campo fuera del hash es editable sin rastro, y cambiar la fórmula de v1 invalida las autorizaciones existentes. Por eso se propone versionar (H1).
  - Compatibilidad: los renglones v1 y `qa-authorize create|revoke|link|redeem` deben comportarse igual. Las lecturas (MCP, Mission Control) reciben campos aditivos.
  - Vencimiento: si se calcula al leer, una delegación terminada invalida la autorización en el acto, sin escribir nada en `authorizations.jsonl`. Si se borrara el archivo de la delegación, la autorización v2 tiene que tratarse como no vigente (cerrada por defecto).
  - La regla de `AGENTS.md` es una plantilla compartida con los proyectos que usan el harness: el cambio llega a todos con `valmen sync`.
- Impactos de sync, migración, Docker o despliegue: ninguno. Es lógica del motor y del CLI sobre archivos locales (`.valmen/qa/authorizations.jsonl`, `.valmen/delegations/`), sin sincronización entre clientes, sin migración de esquema (los renglones v1 se leen igual), sin contenedores y sin despliegue.

## Plan

- Gate de plan y aprobación: **aprobado explícitamente por el PO** (gate de plan), con su respuesta «Apruebo el plan (Recomendado)» del 2026-11-29 por AskUserQuestion; es SECURITY y lo aprueba una persona. El REVIEW del recibo plan-1 (criterio_08, criterio_15, criterio_17) lo decidió el PO.
- Decisiones del PO (2026-11-29, AskUserQuestion «Apruebo análisis y las 4 (Recomendado)», recibo `GR-20261129-SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129-analysis-1`) sobre las que se construye el plan: D1 solo `valmen delegation grant` (CLI) crea la autorización y `delegar_corrida` (MCP) no; D2 un grant desatendido registra la delegación sin autorización y lo avisa; D3 fuente propia `delegacion`, que `qa-authorize create` sigue rechazando; D4 `validUntil` de respaldo a 30 días.
- Alcance: el motor de autorizaciones (`packages/engine/src/qa-authorization.ts`), la elegibilidad y el cierre por política (`qa-eligibility.ts`, `qa-policy-close.ts`), la entrada CLI `delegation grant` (`packages/cli/src/delegation.ts`), el listado de `qa-authorize list` (`packages/cli/src/commands.ts`), el aviso de `delegar_corrida` (`packages/mcp/src/tools.ts`) y la regla de la plantilla (`packages/adapter/src/templates.ts`, proyectada a `AGENTS.md`).
- Exclusiones: el cierre sin sombra (R-QAC-004) y la ratificación (R-QAC-005) son del ticket FEATURE-GATE-QA-CORRIDA-CIERRE-RATIFICA-20261129; no se toca la fórmula del hash v1, ni `qa-authorize create|revoke|link|redeem`, ni el cupo diario; ninguna herramienta MCP crea autorizaciones.
- Pasos ordenados:
  1. Pruebas primero, en rojo (una por regla pedida y una de regresión por comando tocado): nuevo `tests/autorizacion-qa-corrida.test.ts` con los casos de C1 a C14 (más el renglón v1 que sigue vigente y la delegación inexistente, dentro de C7 y C15); se corre y se observa en rojo antes de implementar (C1–C14).
  2. `packages/engine/src/qa-authorization.ts`, tipos: `QaAuthorization.version` pasa a `1 | 2` y gana los campos opcionales `delegation?: string` y `tickets?: readonly string[]`; el renglón v2 lleva `modules: []`, `types` = `TIPOS_AUTORIZABLES`, `maxRisk: "normal"`, `source: "delegacion"` (D3) (C1, C2, C4).
  3. `hashDeAutorizacion`: para `version === 2` el arreglo canónico añade `delegation` y `tickets` al final; para `version === 1` queda byte a byte igual, de modo que los renglones existentes siguen «vigentes» (C4, C15).
  4. Nueva `crearAutorizacionDeCorrida({root, delegation, tickets, actor, quote, ahora, env})` en `qa-authorization.ts`: rechaza sesión desatendida (misma marca `UNATTENDED_ENV`), frase vacía y lista de tickets vacía; fija `validUntil` a 30 días (D4) y el cupo diario al número de tickets (mínimo 1); no pasa por `exigirCanalHumano` porque su fuente no está en `qa-authorization-sources`, y a cambio solo la llama el CLI (D1) (C1, C3, C13).
  5. `crearAutorizacion`: rechaza explícitamente `source === "delegacion"` antes de `exigirCanalHumano`, aunque la configuración la liste (D3) (C6).
  6. `leerAutorizaciones`: para un renglón v2 calcula el estado leyendo la delegación (`delegationFinish` y la existencia del archivo, exportando un helper de `packages/engine/src/delegation.ts`): terminada con `at <= ahora` es `vencida`, delegación inexistente es `vencida` (cerrada por defecto), y la revocación y el hash siguen mandando. No hay ciclo de imports: `delegation.ts` no importa `qa-authorization.ts` (se confirma con el build) (C7).
  7. `autorizacionQueCubre`: el parámetro `ticket` gana `id?`, `riesgoReal?` y `impactos?`; una autorización v2 cubre solo si `tickets` contiene el id, el tipo es autorizable, el riesgo real es normal o menor y no hay impacto de sync, migración ni contenedores; una v1 se evalúa igual que hoy (C9, C10, C11, C12).
  8. `packages/engine/src/qa-eligibility.ts:113` y `packages/engine/src/qa-policy-close.ts:110`: pasan `id`, riesgo real e impactos del ticket a `autorizacionQueCubre`; `qa-policy-verify.ts` ya acepta v2 al buscar por id y hash, sin cambio de código, y una prueba lo fija (C9, C12, C15).
  9. `packages/cli/src/delegation.ts:812`, rama `grant`: tras `grantDelegation`, si `UNATTENDED_ENV` está puesta no crea nada y la salida lo avisa (D2); si no, calcula los tickets con `delegatedTickets`, llama a `crearAutorizacionDeCorrida` y la salida cita la autorización creada y la `DEL-…` (C1, C13).
  10. `packages/mcp/src/tools.ts:3528` (`delegar_corrida`): no crea la autorización (D1); el texto de la respuesta dice que la QA por agente de la corrida se habilita con `valmen delegation grant` en el CLI (C14).
  11. `packages/cli/src/commands.ts:3492` (`qa-authorize list`): añade ` · corrida DEL-…` cuando el renglón es v2; `revoke` queda igual (C5, C8).
  12. `packages/adapter/src/templates.ts:111`: reescribe la regla conservando la frase «autorización permanente de QA por agente» y añadiendo la excepción: la de una corrida, que `delegation grant` crea ligada a su `DEL-…`, solo cubre los tickets de esa delegación y vence con ella; luego `node packages/cli/dist/main.js sync` regenera `AGENTS.md` (C16, C17).
  13. Cambio de comportamiento declarado de una prueba existente: `tests/plantillas-compactas.test.ts:212-214` describe la regla «Acciones que nunca se automatizan», y este pedido cambia a propósito esa regla (R-QAC-007). Solo en ese archivo y en esa prueba se permite AÑADIR una aserción de la excepción de la corrida; no se borra ni se relaja ninguna aserción existente (la frase «autorización permanente de QA por agente» y «sin herramienta MCP» se mantienen). Cualquier otra prueba existente que se ponga en rojo se detiene y se reporta en el ticket, sin editarla (C16).
  14. Se corren solo los archivos de prueba del ticket y `valmen secrets`; la entrega documenta en `## Pruebas` los comandos, el directorio (raíz del repositorio) y el resultado esperado (C1–C17).
- Impactos declarados: sin sincronización (no hay datos sincronizados ni clientes que actualizar), sin migración (los renglones v1 se leen igual y el hash v1 no cambia; no hay orden de aplicación ni reversión de esquema) y sin contenedores (no hay imagen ni publicación). Sí cambia la plantilla compartida: los proyectos que usan el harness reciben la regla nueva con `valmen sync`.
- Tamaño previsto: unas 480 líneas (170 de producción, 310 de pruebas), 17 criterios.
- Si excede el tope: no excede el tope (`delivery-budget` 900).
- Rollback (obligatorio): revertir el commit del ticket en la rama (`git revert`) y correr `valmen sync` para restaurar `AGENTS.md`. Datos: las autorizaciones v2 ya escritas son renglones append-only en `.valmen/qa/authorizations.jsonl` y quedan inertes sin el código que las honra (un lector viejo calcula otro hash y las trata como «revocada», cerrado por defecto); si hace falta apagarlas antes, `valmen qa-authorize revoke --id <QAA-…>`. Nada se borra ni se reescribe.

### Enmienda E-001 (2026-11-29)

- Motivo: La regla reescrita (R-QAC-007) mide 11 659 B y pone en rojo «suman 11 500 B o menos» de tests/plantillas-compactas.test.ts; el PO decidió subir el tope (AskUserQuestion 2026-11-29: «Subir el tope a 11 700 B (Recomendado)»).

Cambio de comportamiento declarado de una prueba existente (segunda): en `tests/plantillas-compactas.test.ts`, `TOPE_BYTES` pasa de 11 500 a 11 700 B y el título de la prueba «suman 11 500 B o menos» pasa a «suman 11 700 B o menos», con una línea en el comentario del tope que cita R-QAC-007, los 11 659 B medidos y la frase del PO «Subir el tope a 11 700 B (Recomendado)» (2026-11-29). No se cambia ninguna otra aserción. (C16)

### Enmienda E-002 (2026-11-29)

- Motivo: Revisión final de la corrida: POINT-001 a POINT-004. El PO eligió «Opt-in en config.yaml (Recomendado)» para POINT-001 y aprobó la enmienda con «Apruebo las enmiendas (Recomendado)» (AskUserQuestion 2026-11-29).

Corrección de los puntos de la revisión final, cada uno con una prueba en rojo primero en `tests/autorizacion-qa-corrida.test.ts`:
1. POINT-001: `valmen delegation grant` crea la autorización v2 solo si `.valmen/config.yaml` declara `qa-run-authorization: true` (lectura nueva en `packages/adapter/src/config.ts`, por defecto false). Sin la clave, registra la delegación sin autorización y la salida lo avisa y nombra la clave, igual que la sesión desatendida (D2). El agente no escribe esa clave: la declara la persona. Cambio de comportamiento declarado de las pruebas nuevas de este ticket y de los arreglos de `tests/qa-corrida-cierre.test.ts` que crean la v2 por `grant`: su armado declara la clave; ninguna aserción se relaja.
2. POINT-002: `autorizacionQueCubre` (`packages/engine/src/qa-authorization.ts`) da prioridad a una v2 vigente cuyo `tickets` contiene el id sobre cualquier v1 que también cubra.
3. POINT-003: el estado de una v2 es `vencida` también cuando su delegación tiene un evento `stop` con `at <= ahora`.
4. POINT-004: la lectura de la delegación para el estado de la v2 tolera líneas corruptas: esa v2 queda `vencida` (cerrada por defecto) y las demás autorizaciones, v1 incluidas, se leen igual.
Se corren solo los archivos de prueba del ticket y los de `tests/qa-corrida-cierre.test.ts`. (C1–C17)

<!-- Los criterios de la sección siguiente se numeran C1…Cn, con una afirmación verificable por criterio
     —una frase con «y» son dos criterios—, y cada uno lleva debajo su anotación de
     verificación: un comentario HTML que dice «test:» y el comando, o «verify: manual». La
     sección no lleva comentarios dentro: un comentario con anotación se leería como la de un
     criterio. Ejemplo en la skill planificacion. -->
## Criterios de aceptación

- [x] C1 (R-QAC-001): `valmen delegation grant --quote` en una sesión atendida anexa una autorización v2 ligada a la `DEL-…` de la delegación
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "grant crea la autorización de la corrida" -->
- [x] C2 (R-QAC-001): la autorización v2 lista como tickets los de `delegatedTickets` de la delegación
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "alcance de la autorización de la corrida" -->
- [x] C3 (R-QAC-001): la autorización de la corrida lleva un `validUntil` de respaldo a 30 días
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "vigencia de respaldo" -->
- [x] C4 (R-QAC-001): editar a mano `tickets` en el renglón v2 deja la autorización «revocada»
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "hash v2" -->
- [x] C5 (R-QAC-001): `qa-authorize list` muestra la `DEL-…` de la autorización de una corrida
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "list muestra la delegación" -->
- [x] C6 (R-QAC-002): `qa-authorize create --source delegacion` falla aunque la configuración la liste como fuente
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "create rechaza la fuente delegacion" -->
- [x] C7 (R-QAC-003): terminar la delegación con `delegation finish` deja la autorización de la corrida «vencida»
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "vence al terminar la delegación" -->
- [x] C8 (R-QAC-003): `qa-authorize revoke` revoca la autorización de la corrida antes de que la delegación termine
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "revoke sobre la autorización de la corrida" -->
- [x] C9 (R-QAC-002): la autorización de la corrida no cubre un ticket de la delegación con impactos de sync, migración o contenedores
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "no cubre un ticket con impactos" -->
- [x] C10 (R-QAC-002): la autorización de la corrida no cubre un ticket de riesgo alto
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "no cubre riesgo alto" -->
- [x] C11 (R-QAC-002): la autorización de la corrida no cubre un ticket de tipo SECURITY
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "no cubre SECURITY" -->
- [x] C12 (R-QAC-002): la autorización de la corrida no cubre un ticket ajeno a la delegación del mismo tipo
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "no cubre un ticket ajeno a la delegación" -->
- [x] C13 (R-QAC-002): un `delegation grant` desatendido registra la delegación sin crear autorización
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "grant desatendido" -->
- [x] C14 (R-QAC-002): `delegar_corrida` por MCP registra la delegación sin crear autorización
      <!-- test: npx vitest run tests/autorizacion-qa-corrida.test.ts -t "delegar_corrida no crea autorización" -->
- [x] C15 (R-QAC-001): las pruebas existentes de autorización de QA, delegación y cierre por política siguen en verde
      <!-- test: npx vitest run tests/autorizacion-qa.test.ts tests/autorizacion-qa-canales.test.ts tests/delegation.test.ts tests/delegation-mcp.test.ts tests/qa-por-politica.test.ts tests/qa-sombra.test.ts -->
- [x] C16 (R-QAC-007): la regla de la plantilla cita la excepción de la corrida con su `DEL-…`
      <!-- test: npx vitest run tests/plantillas-compactas.test.ts -->
- [x] C17 (R-QAC-007): `AGENTS.md` refleja la plantilla reescrita sin deriva
      <!-- test: node packages/cli/dist/main.js sync --check -->

## Puntos

```json
[
  {
    "id": "POINT-001",
    "title": "La v2 solo se frena con VALMEN_UNATTENDED vacía",
    "status": "closed",
    "severity": "high",
    "actual": "packages/cli/src/delegation.ts:822-835 y qa-authorization.ts:269: un agente que corre delegation grant --quote por Bash crea la autorización v2 sin otra barrera; no pasa por ninguna fuente declarada por la persona",
    "expected": "La creación de la v2 exige además una condición que el agente no controle en la misma corrida (p. ej. una opción declarada por la persona en .valmen/config.yaml o confirmación interactiva), con el diseño aprobado por el PO",
    "evidence": [],
    "affected_files": [
      "packages/cli/src/delegation.ts",
      "packages/engine/src/qa-authorization.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-002",
    "title": "Una v1 anterior tapa a la v2 al buscar cobertura",
    "status": "closed",
    "severity": "normal",
    "actual": "qa-authorization.ts:415 y qa-policy-close.ts:69: find toma la primera vigente; una v1 del mismo módulo antes en el archivo gana, el recibo la cita, porCorrida es false y el cierre falla por sombra",
    "expected": "Cuando el ticket está en tickets de una v2 vigente, esa v2 tiene prioridad",
    "evidence": [],
    "affected_files": [
      "packages/engine/src/qa-authorization.ts",
      "packages/engine/src/qa-policy-close.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-003",
    "title": "La v2 no vence cuando la delegación se detiene",
    "status": "closed",
    "severity": "normal",
    "actual": "qa-authorization.ts:370: solo el evento finish vence la v2; tras un stop sigue vigente hasta 30 días",
    "expected": "Un stop de la delegación también deja la v2 vencida",
    "evidence": [],
    "affected_files": [
      "packages/engine/src/qa-authorization.ts"
    ],
    "diagnosis": null,
    "solution": null,
    "tests": [],
    "qa_cycles": [
      "QA-003"
    ],
    "terminal_reason": null,
    "related_ticket": null
  },
  {
    "id": "POINT-004",
    "title": "Un DEL-….jsonl corrupto rompe la lectura de todas las autorizaciones",
    "status": "closed",
    "severity": "normal",
    "actual": "delegation.ts:159: JSON.parse lanza dentro de leerAutorizaciones y cae también la lectura de las v1",
    "expected": "Una línea corrupta deja la v2 de esa delegación como vencida (cerrada por defecto) sin afectar a las demás",
    "evidence": [],
    "affected_files": [
      "packages/engine/src/delegation.ts",
      "packages/engine/src/qa-authorization.ts"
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

Hecho (pasos 1 a 13 del plan): pruebas primero (16 en rojo en `tests/autorizacion-qa-corrida.test.ts`, luego en verde); autorización v2 con `delegation` y `tickets` y hash v2 en `packages/engine/src/qa-authorization.ts`; estado «vencida» al terminar o faltar la delegación (`delegationExists` en `delegation.ts`); `autorizacionQueCubre` con id, riesgo real e impactos, pasados desde `qa-eligibility.ts` y `qa-policy-close.ts`; `grant` del CLI crea la autorización (desatendido solo avisa); `delegar_corrida` avisa que no la crea; `qa-authorize list` muestra `corrida DEL-…`; regla de la plantilla con la excepción y `AGENTS.md` regenerado con `valmen sync`; aserción añadida en `tests/plantillas-compactas.test.ts` (paso 13).

**BLOQUEO (alto): prueba existente en rojo.** `tests/plantillas-compactas.test.ts` > «el tope de las plantillas fijas» > «suman 11 500 B o menos»: «las plantillas pesan 11659 B y el tope es 11500 B». Hipótesis: la excepción de la regla (paso 12) suma unos 170 B y el tope de 11 500 B es una decisión del PO del 2026-10-10 que el plan no previó. No se editó ni se omitió; el paso 13 solo permite añadir la aserción de la excepción. Decide una persona: subir el tope, o acortar otro texto de las plantillas. Mientras tanto C16 queda sin verificar y el ticket sigue en `in_progress`.

**Resuelto (2026-11-29).** El PO eligió «Subir el tope a 11 700 B (Recomendado)» por AskUserQuestion; quedó como Enmienda E-001 del plan (`plan-amend`). `TOPE_BYTES` pasa a 11 700 B con su motivo en el comentario; ninguna otra aserción cambia. `npx vitest run tests/plantillas-compactas.test.ts tests/autorizacion-qa-corrida.test.ts`: 2 archivos, 47 pruebas en verde. C16 verificado.

**Corrección del orquestador (2026-11-29).** `npx tsc --noEmit` fallaba en `tests/autorizacion-qa-corrida.test.ts:239` (TS2339: `extra.id` en una unión sin `id`); vitest no tipa y no lo veía. Se cambió a `"id" in extra ? extra.id : A`, sin cambiar el comportamiento: `npx tsc --noEmit` limpio y `npx vitest run tests/autorizacion-qa-corrida.test.ts` 16/16.

**Enmienda E-002 (2026-11-29): puntos de la revisión final.** Cada uno con su prueba en rojo primero (5 en rojo, luego verde) en `tests/autorizacion-qa-corrida.test.ts`; el armado de las pruebas de C1 a C14 declara `qa-run-authorization: true`, sin relajar ninguna aserción.
- POINT-001: nueva lectura `readQaRunAuthorization` (`packages/adapter/src/config.ts`, por defecto false) y `qaRunAuthorizationDeclarada` (`packages/engine/src/discovery.ts`); `delegation grant` (`packages/cli/src/delegation.ts`) crea la v2 solo con la clave declarada por la persona; sin ella registra la delegación, avisa y nombra la clave. El agente no la escribe (no está en el `config.yaml` del repositorio).
- POINT-002: `autorizacionQueCubre` busca primero una v2 vigente que cubra el id y solo después cualquier otra; cubre también `qa-policy-close.ts` y `qa-eligibility.ts`, que la llaman.
- POINT-003: nuevo `delegationCierre` (`packages/engine/src/delegation.ts`): un evento `stop` o `finish` con `at <= ahora` deja la v2 vencida. Nota: cualquier `stop` de la delegación (también el de un solo ticket, `packages/cli/src/delegation.ts:136`) vence la autorización de la corrida; cerrado por defecto, tal como pide el punto.
- POINT-004: `delegationCierre` captura la línea corrupta y devuelve «ilegible»: esa v2 queda vencida y las demás autorizaciones se leen igual.
`tests/qa-corrida-cierre.test.ts` crea la v2 con `crearAutorizacionDeCorrida`, no por `grant`: no necesitó cambios. 32 de 32 en verde en ambos archivos; `npx tsc --noEmit` limpio.

## Pruebas

Directorio: raíz del repositorio. Requisito: `npm run build` hecho.

- `npx vitest run tests/autorizacion-qa-corrida.test.ts`: 21 de 21 en verde (C1 a C14 y E-002).
- `npx vitest run tests/autorizacion-qa.test.ts tests/autorizacion-qa-canales.test.ts tests/delegation.test.ts tests/delegation-mcp.test.ts tests/qa-por-politica.test.ts tests/qa-sombra.test.ts`: 81 de 81 en verde (C15).
- `npx vitest run tests/plantillas-compactas.test.ts`: 31 de 31 (tope subido a 11 700 B por E-001). C16 verificado.
- `node packages/cli/dist/main.js sync --check`: sin deriva tras `sync` (C17).
- `node packages/cli/dist/main.js secrets`: sin secretos.

Validación manual: ninguna.
- Resultado del PO: cambios solicitados antes de su QA — «Puntos en los tickets ahora (Recomendado)» (2026-11-29, AskUserQuestion), por la revisión final de la corrida: POINT-001 a POINT-004. Las enmiendas las aprobó con «Apruebo las enmiendas (Recomendado)».
- Resultado del PO: aprobado — «si dale la A porfa» (2026-11-29, en la sesión de la corrida), que autorizó la opción A: el orquestador corre por CLI los comandos de los criterios y cierra el ticket. Los 35 comandos `test:` de los tres tickets dieron rc=0 en el checkout principal (scratchpad/qa-cli.log).

## QA

```json
[
  {
    "id": "QA-001",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:bb3cad38cbbed2634b7ad2bb5ac4c85e3c7f0dacd378ea5928ed739c3da8a913",
    "environment": "revisión final de código (Opus) en el checkout principal",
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
      "La QA funcional del PO no se hizo: el ciclo devuelve el ticket por POINT-001 a POINT-004 de la revisión final, por decisión del PO"
    ]
  },
  {
    "id": "QA-003",
    "date": "2026-11-29",
    "build_reference": "worktree:sha256:389ee08413aa56ae75fdb5959e6e2ff7839d26d4ced30ecf5e9739feb18a1f2e",
    "environment": "checkout principal, Node 24, CLI compilado",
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
    "po_confirmation": "si dale la A porfa",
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
    "kind": "x-suite",
    "description": "Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`",
    "reference": "commit:18a88f142965c728adb1ee8da94dfdf4c34921d3",
    "point_id": null
  },
  {
    "id": "EVIDENCE-002",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI de la feature (mismo método que aceptó el PO en orquestacion-tramos) en un repositorio temporal con HOME aislado. 7 flujos pasan: 1) grant crea la autorización v2 ligada a la DEL, qa-authorize list la muestra y create --source delegacion sale con 3; 2) la cobertura solo alcanza al ticket de la corrida (no al ajeno, SECURITY, sync_impact ni riesgo alto), por script porque no hay comando CLI; 3) un grant con VALMEN_UNATTENDED=1 no crea la autorización y avisa; 4) qa-agent más qa-policy-close cierran en sombra citando la autorización de la corrida, ratify lo lista y el ticket ajeno no cierra; 5) delegation finish la vence y deja de cerrar; 6) revoke la revoca; 7) drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada. Log: scratchpad/e2e-qac/e2e.log",
    "reference": "commit:6462fa9a37edd6a956dc77241bfb468e4d4500f6",
    "point_id": null
  },
  {
    "id": "EVIDENCE-003",
    "date": "2026-11-29",
    "kind": "x-suite",
    "description": "Suite del sprint S1 de qa-autorizada-por-corrida en verde: `npx vitest run`",
    "reference": "commit:a106fb45dd3f6111401041ff571f1d34f9ce7d9a",
    "point_id": null
  },
  {
    "id": "EVIDENCE-004",
    "date": "2026-11-29",
    "kind": "x-e2e",
    "description": "E2E por CLI repetido tras corregir los puntos de la revisión final, en un repositorio temporal con HOME aislado. Pasan los 7 flujos y las 5 comprobaciones nuevas: 0) sin qa-run-authorization el grant no crea la v2 y avisa; 1 y 6) con la clave el grant crea la v2, list la muestra, create --source delegacion falla y revoke la revoca; 2) solo cubre el ticket de la corrida y gana sobre una v1 anterior; 3) un grant desatendido no la crea; 4) el cierre por política cita la v2 y entra en ratify, y el ajeno no cierra; 5) vence con finish, con stop y con un DEL corrupto, y list no se rompe; 7) el drift no marca MutationLock.run ni Cfg.load y sí marca Cfg.nada y Cfg.missing. Log: scratchpad/e2e-qac-2/e2e.log",
    "reference": "commit:0342416abc9ebcb24b001d36e222551c9f8aca22",
    "point_id": null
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
    "po_confirmation": "si dale la A porfa"
  },
  {
    "id": "RETEST-002",
    "date": "2026-11-29",
    "point_id": "POINT-002",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "si dale la A porfa"
  },
  {
    "id": "RETEST-003",
    "date": "2026-11-29",
    "point_id": "POINT-003",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "si dale la A porfa"
  },
  {
    "id": "RETEST-004",
    "date": "2026-11-29",
    "point_id": "POINT-004",
    "result": "approved",
    "evidence": [],
    "po_confirmation": "si dale la A porfa"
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
    "technical_summary": "Autorización de QA v2 ligada a la delegación (delegation y tickets en el hash, v1 intacta); la crea solo delegation grant por CLI, en sesión atendida y con qa-run-authorization: true; vence con finish, stop, DEL ilegible o a 30 días; regla de AGENTS.md con la excepción",
    "functional_summary": "Una corrida delegada con la frase del PO tiene su propia autorización de QA acotada a sus tickets, que vence con la delegación",
    "qa_status": "approved",
    "qa_waiver_reason": null,
    "po_confirmation": "si dale la A porfa",
    "release_impact": "ninguno: motor y CLI locales, sin despliegue; los proyectos reciben la regla nueva con valmen sync"
  }
]
```

## Consumo de IA

```json
[
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a9a5692d199e7fa04",
    "model": "anthropic/claude-opus-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a9a5692d199e7fa04, leído de su transcripción. claude-opus-5-5: entrada 72, escritura de caché 147469, lectura de caché 3773105, salida 18253. El total incluye la caché leída.",
    "input_tokens": 147541,
    "output_tokens": 18253,
    "total_tokens": 3938899,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a9a5692d199e7fa04",
    "confidence": "high",
    "id": "CONSUMO-001"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a378e941ef3a30419",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a378e941ef3a30419, leído de su transcripción. claude-sonnet-5-5: entrada 30, escritura de caché 116276, lectura de caché 1300600, salida 15004. El total incluye la caché leída.",
    "input_tokens": 116306,
    "output_tokens": 15004,
    "total_tokens": 1431910,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a378e941ef3a30419",
    "confidence": "high",
    "id": "CONSUMO-002"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a0ae8b7c3b39125fa",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a0ae8b7c3b39125fa, leído de su transcripción. claude-sonnet-5-5: entrada 52, escritura de caché 100819, lectura de caché 2852796, salida 19473. El total incluye la caché leída.",
    "input_tokens": 100871,
    "output_tokens": 19473,
    "total_tokens": 2973140,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a0ae8b7c3b39125fa",
    "confidence": "high",
    "id": "CONSUMO-003"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a99574e96cf1d2b8a",
    "model": "anthropic/claude-sonnet-5-5",
    "reasoning_effort": null,
    "notes": "Subagente 8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a99574e96cf1d2b8a, leído de su transcripción. claude-sonnet-5-5: entrada 54, escritura de caché 123853, lectura de caché 2810840, salida 12736. El total incluye la caché leída.",
    "input_tokens": 123907,
    "output_tokens": 12736,
    "total_tokens": 2947483,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2/agent-a99574e96cf1d2b8a",
    "confidence": "high",
    "id": "CONSUMO-004"
  },
  {
    "kind": "ai-usage",
    "date": "2026-11-29",
    "session_reference": "8d08ce85-918b-4c97-9de0-0f3d7d7da3d2",
    "model": null,
    "reasoning_effort": null,
    "notes": "Agente claude-code. Sesión **compartida**: trabajó 2 tickets (SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129 ×105, BUGFIX-GATE-DRIFT-MIEMBRO-EXPORTADO-20261129 ×86), así que su costo no se reparte y acá no se registran números. Costo completo de la sesión: no declarado por el proveedor, 48925586 tokens (sin los subagentes con ticket propio). Registralo en el ticket cuya sesión sea propia, o declaralo compartido donde corresponda. Sesión \"Corrida orquestada: qa-autorizada-por-corrida\".",
    "input_tokens": null,
    "output_tokens": null,
    "total_tokens": null,
    "estimated_cost_usd": null,
    "source": "claude:8d08ce85-918b-4c97-9de0-0f3d7d7da3d2",
    "confidence": "high",
    "id": "CONSUMO-005"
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
    "at": "2026-11-29T18:34:37.507Z",
    "action": "created",
    "actor": "cli",
    "details": "Ticket creado sin sobrescribir historial."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-002",
    "date": "2026-11-29",
    "at": "2026-11-29T19:30:02.281Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: intake -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-003",
    "date": "2026-11-29",
    "at": "2026-11-29T19:38:26.918Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate analysis aprobado por Juan David Andrade (recibo GR-20261129-SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129-analysis-1, canal cli, decidida 2026-11-29T19:38:26.914Z): PO (AskUserQuestion, 2026-11-29): «Apruebo análisis y las 4 (Recomendado)». Proposiciones en banda: diagnostico_explica_el_sintoma y causa_especifica (0.895). Decisiones de Supuestos aceptadas: 1) solo el CLI delegation grant crea la autorización, no el MCP delegar_corrida; 2) grant desatendido registra la delegación sin autorización y avisa; 3) fuente propia delegacion, rechazada por qa-authorize create; 4) validUntil de respaldo a 30 días."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-004",
    "date": "2026-11-29",
    "at": "2026-11-29T19:41:25.868Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: analyzed -> planned."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-005",
    "date": "2026-11-29",
    "at": "2026-11-29T19:46:45.081Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129-plan-1, canal cli, decidida 2026-11-29T19:46:45.077Z): PO (AskUserQuestion, 2026-11-29): «Apruebo el plan (Recomendado)». Proposiciones en banda: criterio_08 (0.82), criterio_15 (0.80), criterio_17 (0.895)."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-006",
    "date": "2026-11-29",
    "at": "2026-11-29T19:46:49.636Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:5f6b834860d147e3ebb7c40939aeb834037a6cf34fc5166c8c60070072e33864\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-007",
    "date": "2026-11-29",
    "at": "2026-11-29T19:47:00.592Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo el plan (Recomendado)\",\"planHash\":\"sha256:5f6b834860d147e3ebb7c40939aeb834037a6cf34fc5166c8c60070072e33864\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-008",
    "date": "2026-11-29",
    "at": "2026-11-29T19:47:01.122Z",
    "action": "plan-approval-verified",
    "actor": "cli",
    "details": "Aprobación del plan vigente: Juan David Andrade (fuente cli), plan sha256:5f6b834860d147e3ebb7c40939aeb834037a6cf34fc5166c8c60070072e33864."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-009",
    "date": "2026-11-29",
    "at": "2026-11-29T19:47:01.122Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: planned -> approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-010",
    "date": "2026-11-29",
    "at": "2026-11-29T19:51:40.274Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: approved -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-011",
    "date": "2026-11-29",
    "at": "2026-11-29T19:54:46.544Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-001\",\"motivo\":\"La regla reescrita (R-QAC-007) mide 11 659 B y pone en rojo «suman 11 500 B o menos» de tests/plantillas-compactas.test.ts; el PO decidió subir el tope (AskUserQuestion 2026-11-29: «Subir el tope a 11 700 B (Recomendado)»).\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:5f6b834860d147e3ebb7c40939aeb834037a6cf34fc5166c8c60070072e33864\",\"planHash\":\"sha256:dbf079423a5be98897f82b3738ec82b25098db8a3de272f2fcd167d0aeb2d258\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-012",
    "date": "2026-11-29",
    "at": "2026-11-29T19:59:19.994Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Subir el tope a 11 700 B (Recomendado)\",\"planHash\":\"sha256:dbf079423a5be98897f82b3738ec82b25098db8a3de272f2fcd167d0aeb2d258\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-013",
    "date": "2026-11-29",
    "at": "2026-11-29T19:59:20.789Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-014",
    "date": "2026-11-29",
    "at": "2026-11-29T19:59:26.104Z",
    "action": "gate-approved",
    "actor": "cli",
    "details": "Gate plan aprobado por Juan David Andrade (recibo GR-20261129-SECURITY-ENGINE-QA-AUTORIZACION-CORRIDA-20261129-plan-2, canal cli, decidida 2026-11-29T19:59:26.100Z): PO (AskUserQuestion, 2026-11-29) aprobó la enmienda E-001: «Subir el tope a 11 700 B (Recomendado)». Proposiciones en banda: criterio_08 (0.86), criterio_15 (0.79), criterio_17 (0.895), las mismas que decidió en plan-1."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-015",
    "date": "2026-11-29",
    "at": "2026-11-29T19:59:33.646Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":417,\"borradas\":19,\"total\":436,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/templates.ts\",\"packages/cli/src/commands.ts\",\"packages/cli/src/delegation.ts\",\"packages/engine/src/delegation.ts\",\"packages/engine/src/qa-authorization.ts\",\"packages/engine/src/qa-eligibility.ts\",\"packages/engine/src/qa-policy-close.ts\",\"packages/mcp/src/tools.ts\",\"tests/autorizacion-qa-corrida.test.ts\",\"tests/plantillas-compactas.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-016",
    "date": "2026-11-29",
    "at": "2026-11-29T20:02:28.721Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-017",
    "date": "2026-11-29",
    "at": "2026-11-29T20:24:01.589Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-018",
    "date": "2026-11-29",
    "at": "2026-11-29T20:28:07.024Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-019",
    "date": "2026-11-29",
    "at": "2026-11-29T20:28:20.960Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-020",
    "date": "2026-11-29",
    "at": "2026-11-29T20:28:21.549Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-021",
    "date": "2026-11-29",
    "at": "2026-11-29T20:28:22.180Z",
    "action": "point-added",
    "actor": "cli",
    "details": "Se agregó POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-022",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:00.424Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-023",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:07.931Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-024",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:13.064Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-002 con resultado changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-025",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:18.474Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> changes_requested."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-026",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:32.770Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo las enmiendas (Recomendado)\",\"planHash\":\"sha256:dbf079423a5be98897f82b3738ec82b25098db8a3de272f2fcd167d0aeb2d258\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-027",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:45.068Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: changes_requested -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-028",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:46.214Z",
    "action": "plan-amended",
    "actor": "cli",
    "details": "{\"id\":\"E-002\",\"motivo\":\"Revisión final de la corrida: POINT-001 a POINT-004. El PO eligió «Opt-in en config.yaml (Recomendado)» para POINT-001 y aprobó la enmienda con «Apruebo las enmiendas (Recomendado)» (AskUserQuestion 2026-11-29).\",\"fecha\":\"2026-11-29\",\"planHashAnterior\":\"sha256:dbf079423a5be98897f82b3738ec82b25098db8a3de272f2fcd167d0aeb2d258\",\"planHash\":\"sha256:e6b03f33a63565b403dba4fd7b1bbfa73ab35be371b2a3f0d4fa4505b395c218\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-029",
    "date": "2026-11-29",
    "at": "2026-11-29T20:43:47.173Z",
    "action": "plan-approved",
    "actor": "cli",
    "details": "{\"actor\":\"Juan David Andrade\",\"source\":\"cli\",\"quote\":\"Apruebo las enmiendas (Recomendado)\",\"planHash\":\"sha256:e6b03f33a63565b403dba4fd7b1bbfa73ab35be371b2a3f0d4fa4505b395c218\"}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-030",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:11.002Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-031",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:11.526Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-032",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:12.015Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-033",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:12.492Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-034",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:12.950Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-035",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:13.399Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-036",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:13.865Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-037",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:14.357Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-038",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:14.841Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-039",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:15.308Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: open -> analyzed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-040",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:15.777Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: analyzed -> in_progress."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-041",
    "date": "2026-11-29",
    "at": "2026-11-29T20:47:16.221Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: in_progress -> awaiting_retest."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-042",
    "date": "2026-11-29",
    "at": "2026-11-29T20:49:04.591Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_progress -> awaiting_user_tests."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-043",
    "date": "2026-11-29",
    "at": "2026-11-29T20:49:17.869Z",
    "action": "delivery-size",
    "actor": "cli",
    "details": "{\"añadidas\":162,\"borradas\":29,\"total\":191,\"tope\":900,\"pasaElTope\":false,\"via\":\"worktree\",\"rutas\":[\"packages/adapter/src/config.ts\",\"packages/cli/src/delegation.ts\",\"packages/engine/src/delegation.ts\",\"packages/engine/src/discovery.ts\",\"packages/engine/src/qa-authorization.ts\",\"tests/autorizacion-qa-corrida.test.ts\"]}"
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-044",
    "date": "2026-11-29",
    "at": "2026-11-29T20:52:15.253Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-045",
    "date": "2026-11-29",
    "at": "2026-11-29T20:54:56.557Z",
    "action": "evidence-added",
    "actor": "cli",
    "details": "Se agregó EVIDENCE-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-046",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:39.108Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: awaiting_user_tests -> in_qa."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-047",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:39.789Z",
    "action": "qa-started",
    "actor": "cli",
    "details": "Se inició QA-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-048",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:42.000Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-001 para POINT-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-049",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:42.470Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-002 para POINT-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-050",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:42.952Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-003 para POINT-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-051",
    "date": "2026-11-29",
    "at": "2026-11-29T21:18:43.459Z",
    "action": "retest-added",
    "actor": "cli",
    "details": "Se agregó RETEST-004 para POINT-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-052",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:26.190Z",
    "action": "qa-closed",
    "actor": "cli",
    "details": "Se registró QA-004 con resultado approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-053",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:26.664Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: in_qa -> qa_approved."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-054",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:27.284Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-055",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:27.603Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-002."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-056",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:27.882Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-003."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-057",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:28.158Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-004."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-058",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:29.817Z",
    "action": "ai-usage-added",
    "actor": "cli",
    "details": "Se agregó CONSUMO-005."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-059",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:30.056Z",
    "action": "close-attempted",
    "actor": "cli",
    "details": "Se agregó CLOSE-001."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-060",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:34.568Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-001: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-061",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:35.036Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-002: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-062",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:35.538Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-003: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-063",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:36.032Z",
    "action": "point-transition",
    "actor": "cli",
    "details": "POINT-004: verified -> closed."
  },
  {
    "kind": "ticket-event",
    "id": "EVENT-064",
    "date": "2026-11-29",
    "at": "2026-11-29T21:19:37.034Z",
    "action": "ticket-transition",
    "actor": "cli",
    "details": "Workflow: qa_approved -> closed."
  }
]
```
