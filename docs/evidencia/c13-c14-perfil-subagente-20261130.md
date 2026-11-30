# Prueba C13/C14 del perfil valmen-subagente (2026-11-30)

Comando: claude -p --model sonnet --allowedTools Agent ToolSearch mcp__valmen__buscar_memoria Read, en el checkout principal, tras valmen sync con el arreglo.
Antes del arreglo la misma prueba respondió que valmen-subagente no existe (frontmatter en la línea 35).

El subagente `valmen-subagente` existe y respondió. No tiene ninguna herramienta vetada, y `mcp__valmen__buscar_memoria` cargó y respondió.

**Respuesta del subagente**
- (a) Cargadas: `Read`, `Write`, `Edit`, `Bash`, `Skill` y `ToolSearch`. Diferidas por nombre: `mcp__valmen__buscar_memoria`, `guardar_aprendizaje`, `mover_ticket`, `reanudar_ticket`, `revisar_presentacion`, `revisar_secretos`, `validar_ticket`, `ver_estandares` y `ver_ticket`.
- (c) `ToolSearch` con `select:mcp__valmen__buscar_memoria` cargó la herramienta. La primera línea del resultado de «perfil subagente» fue: `Sin resultados para «perfil subagente» en la memoria del proyecto.` Después vino un bloque «Tickets parecidos», que empieza por FEATURE-ENGINE-ORQUESTACION-INTERACTIVA-20261007.
- No editó ni escribió nada.

No me dijiste qué miden C13 y C14. Asumí que C13 es «sin herramientas vetadas» (punto b) y C14 es «`buscar_memoria` carga y responde» (punto c).

C13: sí
C14: sí
