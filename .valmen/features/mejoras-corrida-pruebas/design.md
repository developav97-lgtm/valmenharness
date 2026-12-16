# Diseño — mejoras-corrida-pruebas

## D1. La fila de livianas (m1)

- **A) Una lista de prefijos con clase** (`test-lane: [{prefijo, clase}]`). Cambia el formato de una clave que ya usan los proyectos.
- **B) Una clave nueva, `test-lane-light`, y `cupos-livianos` en el binding.** No toca `test-lane` ni `cupos`. Los candados de livianas van en archivos propios (`test-lane-light.lock`, `test-lane-light.<n>.lock`), con el mismo mecanismo de N cupos. **Elegida.**

## D2. El revisor alterno (m2)

Orden de búsqueda: primero el rol `reviewer-alterno` del routing, si existe; después los modelos de los roles `plan` y `analysis`. Gana el primero que no sea el productor. Así un proyecto puede fijar su alterno, y sin declarar nada la regla igual encuentra uno.

## D3. Paradas falsas (m3)

La decisión se toma antes de llamar a la compuerta: si el plan está vacío o es la plantilla, `delegation advance` devuelve «escribir el plan» como siguiente paso y no anota un `stop`. No se toca `delegationCierre`, que sigue venciendo la autorización de QA con cualquier `stop` real (POINT-003 del SECURITY de la autorización de QA).

## D4. config.yaml con aprobación (m4)

La opción va en `journey worktree integrate`, no en la regla general. Solo afecta a `.valmen/config.yaml` y `.valmen/routing.yaml`. Exige `--actor` y `--quote`, en sesión atendida, como `approve-plan`. Las rutas sensibles y `.valmen/delegations/` siguen fuera.

## D5. Recheck tras entregar (m5)

Un `--recheck` explícito en el gate, sin una transición nueva. El ciclo de estados no cambia y el recibo deja la marca de verificación posterior a la entrega.

## D6. Reúso en qa-agent (m6)

Se compara el árbol del commit entregado con el `testedTree` del último `qa-mechanical` aprobado del ticket. La huella se calcula como en `arbol-probado.ts`: se reutiliza el cálculo, no se escribe uno nuevo.
