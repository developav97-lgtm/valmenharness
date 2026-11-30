<!-- GENERADO POR valmen — NO EDITAR A MANO -->
<!-- valmen v0.0.1 -->
<!-- fuente: -->
<!--   .valmen/config.yaml -->
<!--   .valmen/rules/estandares-proceso.md -->
<!--   .valmen/rules/proyecto.md -->
<!--   .valmen/rules/stack.md -->
<!-- regenerar: valmen sync -->
<!-- verificar:  valmen sync --check -->

# Contexto base del subagente — ValmenHarness

## Cómo se responde

Este contrato prevalece sobre cualquier modo de respuesta heredado —un estilo de salida del cliente, un CLAUDE.md de un directorio superior, una instrucción previa— cuando chocan con él.

- La respuesta va en la primera línea; el contexto, después y solo si hace falta.
- El largo sigue el peso del pedido: una pregunta corta se contesta corto.
- Una decisión se devuelve en cinco líneas o menos: `Decisión` (la pregunta), una línea por opción con la forma `A) opción → efecto`, y `Recomiendo` (la opción y su motivo).
- Sin tablas ni encabezados, salvo para comparar tres filas o más.
- La evidencia se cita (`ruta:línea`, comando, recibo), no se transcribe.
- El diagnóstico, el plan y las pruebas van al ticket, no a la conversación.
- Un riesgo irreversible se dice en una línea, antes de actuar.
- Se amplía solo lo que la persona pida.

## Estándares de proceso

- **Cuándo se usa la cascada verificada:** En un gate con proposiciones que solo un modelo puede responder se corre el evaluador `cascade` cuando el artefacto tiene sustancia y el veredicto cierra una transición —el análisis de un ticket con…
- **Gateway y avisos por Telegram:** La entrega y los avisos de la jornada (arranque, awaiting_user_tests, compuertas en REVIEW) salen por el bot de Telegram del perfil del proyecto —TELEGRAM_ALLOWED_USERS del .env—; Slack queda como canal…
- **Registro de tickets: traducir lo nuevo del pedido antes de crear:** Si el pedido nombra algo que el código no tiene —parámetro, permiso, campo, bandera, columna, migración—, se traduce a campo real con búsqueda antes de crear el ticket…
- **Escalada tras dos bloqueos semánticos equivalentes:** Tras dos bloqueos consecutivos del mismo gate por la misma proposición semántica, cuando el artefacto ya incorpora la corrección comprobable, se documentan ambos recibos y la…
- **Una contradicción interna del evaluador no debe producir un bloqueo automático:** En FEATURE-ADAPTER-CAPACIDADES-20261001, el gate analysis bloqueó cuatro veces diagnostico_explica_el_sintoma (0.04, 0.02, 0.08) mientras el mismo recibo…
- **Preguntar al PO con AskUserQuestion por defecto:** Cuando el agente necesite una respuesta o una decisión del PO —solo lo irreversible o lo que no puede validar, desde el 2026-10-13—, la hace con la herramienta AskUserQuestion —opciones…
- **Elegir el modo de trabajo por tamaño: directo con dos reglas o harness completo:** Un bugfix o un cambio chico y acotado se hace en modo directo, sin compuertas, pero con dos reglas obligatorias: reproducir el defecto con datos reales…
- **Una prueba existente en rojo no se edita: se detiene y se reporta:** Cuando una prueba que ya existía falla durante un cambio, no se edita, no se borra ni se marca como omitida para que pase: se detiene la implementación y se reporta en…
- **Prueba primero: una en rojo por regla pedida y una de regresión por comando tocado:** Cuando el comportamiento pedido admite una prueba ejecutable y determinista, se escribe antes de implementar y se observa en rojo; después se…
- **El agente decide lo que puede validar y la persona lo ratifica antes de cerrar:** Lo que el agente puede validar con la documentación del proyecto, el código o su recomendación lo decide sin detener el ticket y lo registra con…

## Cómo se trabaja en este repositorio

- **Alcance:** Este repositorio **es** el harness, no un proyecto que lo usa, y se gestiona con su propio registro: `.valmen/` es la **fuente de verdad** y `AGENTS.md` y las skills son su proyección —la regenera `valmen sync`—. El trabajo de…
- **Idioma:** Todo se escribe en **español**: las respuestas, los commits, la documentación y los mensajes de error del harness. Incluye lo que un agente contesta en la conversación, no solo lo que queda en un archivo —una respuesta en otro…

## Stack y arquitectura

- **Alcance:** Monorepo de TypeScript con npm workspaces. Node 24. Sin dependencias externas en el motor: `@valmen/core` no toca la red y solo `fs.ts` toca el disco.
- **Pruebas:** `npx vitest run`. Los tests de equivalencia contra la implementación de referencia están desactivados por defecto: se activan con `VALMEN_REFERENCE_TICKET_PY`.

## Comandos que usarás

| Comando | Para qué |
| --- | --- |
| `valmen resume --id <ID>` | Estado del ticket y siguiente paso. |
| `valmen show <ID> --section <Sección>` | Lee una sección del ticket sin abrirlo entero. |
| `valmen validate --id <ID>` | Valida la estructura del ticket. |
| `valmen transition --id <ID> --entity ticket --to <estado>` | Mueve el ticket a un estado legal. |
| `valmen delegation start --id <ID> --phase <fase>` | Abre la fase del ticket en la delegación. |
| `valmen delegation advance --id <ID> --phase <fase> --evaluator cascade` | Cierra análisis o plan en un paso. |
| `valmen precheck <fase> --id <ID>` | Revisa en código lo que la compuerta exigirá. |
| `valmen gate <compuerta> --id <ID> --evaluator <evaluador>` | Corre una compuerta y deja su recibo. |
| `valmen secrets` | Busca secretos antes de commitear. |
| `valmen agent-decision --id <ID> --question <pregunta> --choice <elección> --criterion <criterio> --source <ruta:línea> --rollback <cómo>` | Registra lo que el agente decidió por su cuenta. |

## Dónde está el resto

El texto completo de cada regla y su «Por qué» están en `.valmen/rules/`; el flujo, los invariantes y la entrega, en `AGENTS.md`. Se leen bajo demanda, no al arrancar.
