# Revisión de pruebas para el ERP multi-desarrollador (2026-12-15)

Pedido del PO: revisar cada cuánto, cuáles y cómo se corren las pruebas en tickets y
features, buscar corridas dobles o innecesarias y ver qué cambia cuando varios
desarrolladores prueban en la misma TORRE-LAB, antes de llevar el harness a SaiopenERP.

Datos: recibos de SaiOpenCloud del 2026-11-15 al 2026-12-15 (después de `pruebas-livianas`).
Scripts de medición en el scratchpad de la sesión; se reproducen leyendo
`.valmen/receipts/*.jsonl` (gate `qa-mechanical`) y `.valmen/qa/agent-receipts.jsonl`.

## Dónde corren hoy las pruebas

| Momento | Qué corre | Dónde | Regla |
|---|---|---|---|
| Implementación (subagente) | Solo los comandos de los criterios del ticket | Worktree → TORRE-LAB | `skills/pruebas-unitarias/SKILL.md` («Qué se corre») |
| Gate `qa-mechanical` | Los comandos `<!-- test: -->` de los criterios | Worktree → TORRE-LAB | Reúsa un recibo aprobado con el mismo árbol y comandos (`packages/engine/src/reuso-arbol.ts`) |
| `qa-agent` | Los mismos criterios + regresión, en un worktree limpio del commit entregado | `/tmp` → TORRE-LAB | `packages/engine/src/qa-agent.ts:282-293` |
| Cierre de sprint | `full-suite-commands` una vez, en el principal | TORRE-LAB | `skills/corrida-orquestada/SKILL.md:49`; la `x-suite` se anexa a cada ticket sin volver a correr (`suite-sprint.ts`) |
| Ticket con `verify: e2e-ambiente` | E2E propio, no se repite sobre el mismo código | Ambiente | `packages/engine/src/e2e-ticket.ts` |
| Cierre de feature | `x-e2e` | Ambiente | feature `pruebas-por-nivel` |

Todo lo pesado de SaiOpenCloud sale del Mac por `pruebas-torre.sh` (SSH a TORRE-LAB, con
`PRUEBAS_PARALELO=6` y base de datos por corrida).

## Lo medido (30 días, SaiOpenCloud)

- `qa-mechanical`: 719 corridas, 16,7 h de comandos; 70 se reutilizaron por árbol sin correr.
- Repeticiones reales (mismo ticket, mismo árbol, mismos comandos): 39 corridas extra, **0,8 h**.
  Solo 5 grupos se repitieron después de un `approve` (0,3 h). Poco desperdicio.
- Un mismo comando citado por varios criterios: 6.499 apariciones, **0 s**; el gate ya lo
  ejecuta una vez (`packages/gate-command/src/command.ts:533`).
- Espera del carril: **13,3 h**, casi tanto como correr las pruebas (16,7 h).
- `qa-agent`: 18 recibos, 262 comandos, 0,9 h volviendo a correr criterios que
  `qa-mechanical` ya aprobó.
- Suite por sprint: una por sprint; las 228 menciones de `x-suite` son registro, no corridas.

## Hallazgos

1. **El carril se coordina en el equipo equivocado.** El candado vive en
   `<home>/.valmen/test-lane.lock` del Mac (`packages/engine/src/test-lane.ts:4-8`), pero las
   pruebas corren en TORRE-LAB.
   - En tu Mac pone en fila a tus propios subagentes aunque la torre tenga cupo: de ahí las 13,3 h.
   - No ve a los compañeros: dos desarrolladores lanzan suites a la vez y la torre solo serializa
     la construcción de imágenes y de `node_modules` (`pruebas-torre-remoto.sh:36-69`), no la
     ejecución. Es el riesgo que el carril quería evitar («dos suites a la vez se pisan»).
2. **`qa-agent` repite el `qa-mechanical`.** Corre los mismos criterios sobre el commit entregado
   aunque su árbol sea el mismo que ya se probó. Se justifica cuando el árbol difiere (archivos
   sin versionar, cambios posteriores); cuando coincide, la segunda corrida no prueba nada nuevo.
3. **Cada comando sube el árbol a la torre.** `pruebas-torre.sh:59-62` empaqueta y envía el
   worktree por SSH en cada invocación distinta de un gate. Sin medir; candidato a un solo envío
   por corrida.
4. **El reúso entre desarrolladores ya funciona.** Los recibos se versionan (`.valmen/receipts`,
   339 archivos en git) y la huella es árbol + comandos + preparación: quien hace pull del mismo
   código reutiliza el `qa-mechanical` aprobado de otro.
5. **SaiopenERP todavía no tiene `.valmen/`.** Es el momento de declarar `test-lane`,
   `full-suite-commands` y `qa-agent.env-passthrough` ya pensados para varios equipos.

## Optimizaciones propuestas (sin registrar)

1. Candado del carril **en la torre**, con N cupos (por ejemplo `flock` sobre
   `$BASE/carril.<n>.lock` alrededor de la ejecución en `pruebas-torre-remoto.sh`), y que el
   motor no tome el candado local para comandos que van a la torre. Efecto: tus subagentes usan
   el paralelo de la torre y los compañeros quedan en la misma fila.
2. `qa-agent` reutiliza el recibo `qa-mechanical` aprobado cuando el árbol del commit entregado
   es igual a su `testedTree`; solo corre la regresión y la prueba contra la base del BUGFIX.
3. Un solo envío del árbol a la torre por corrida del gate, reutilizado por todos sus comandos.
4. Plantilla de `.valmen/config.yaml` para SaiopenERP con lo anterior.

Decisión del PO del 2026-12-15: dejar este diagnóstico como documento, sin abrir ticket.
