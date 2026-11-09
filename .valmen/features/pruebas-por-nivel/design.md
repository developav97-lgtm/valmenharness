# Diseño — pruebas por nivel

## D1 — Huella para reutilizar un qa-mechanical (R-QAG-003)

- **A) `stateHash` del ticket.** Cambia con cada línea del ticket, así que no sirve, y además no
  ve el código.
- **B) Árbol de git del código** (`git write-tree` del índice del worktree sin `tickets/` ni
  `.valmen/`), más el conjunto ordenado de comandos y el `cwd`. Ve justo lo que los comandos
  prueban, y lo comparten los tickets que integran el mismo árbol.
- **C) Hash de archivos tocados por el ticket.** Es más fino, pero no ve un cambio en una
  dependencia que el ticket no tocó.

**Elegida: B.** Es la que se puede comprobar y la conservadora. Un recibo en `review` no se
reutiliza, así que un fallo de ambiente se sigue reintentando.

## D2 — Dónde vive la cadencia de la suite (R-SPR-002)

La suite la pide el «Siguiente paso de la jornada», que ya sabe qué tickets están entregados e
integrados. El sprint sale de `tickets.yaml`. La skill deja de decir «tras integrar la ola» y dice
«al cerrar el sprint».

## D3 — El E2E por ticket (R-E2N-002)

Se marca en el criterio con `verify: e2e-ambiente`, porque es quien sabe que necesita el agente
real. No se infiere del tipo SYNC: hay SYNC que se prueban completos con pruebas del backend.
