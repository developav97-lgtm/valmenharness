# Piloto RAG sobre el registro de SaiOpenCloud (2026-11-10)

Prototipo desechable (modo directo). No se tocó el registro de SaiOpenCloud ni el
código del harness: todo corrió en el scratchpad de la sesión, en un entorno
aislado, con un modelo local.

## Pregunta

¿Cuánto mejora encontrar un precedente —un ticket anterior que ya resolvió o
explicó lo mismo— si la búsqueda cubre los tickets, y si además es semántica?

## Conjunto de evaluación

- 530 tickets. Se extrajeron las referencias de cada `## Diagnóstico` (y
  `related_ticket`) a tickets **anteriores** que no aparecen en la solicitud.
- Salieron 111 referencias candidatas; se revisaron a mano y quedaron 41 que son
  precedente real («mismo hallazgo», «arreglo anterior», «antecedente», «ticket
  modelo», «aprendido en», «Memoria consultada», `related_ticket`), en 37
  consultas. Se descartaron dependencias, consumidores, listas de release y las
  hermanas de etapa 1 (triviales por nombre).
- Consulta: título + «Solicitud original», sin identificadores (lo que la persona
  pide, antes del diagnóstico).
- Acierto: un precedente citado aparece en el top-k. Solo compiten los tickets
  creados antes de la consulta (promedio: 223).

## Resultados

| Búsqueda | @1 | @5 | @10 | MRR |
|---|---|---|---|---|
| `buscar_memoria` actual (decisions.md, errors.md, aprendizajes.md; 322 entradas) | — | 3 | 4 | — |
| BM25 sobre tickets | 14 | **24** | 25 | **0,49** |
| Semántica (paraphrase-multilingual-MiniLM-L12-v2) | 7 | 15 | 19 | 0,29 |
| Mixta (RRF de las dos) | 12 | 20 | 21 | 0,44 |

De 37 consultas. Para la memoria, un acierto es una entrada del top-k que nombra el
precedente.

- La semántica no encontró **ninguno** que BM25 no encontrara en el top 5; BM25
  encontró 9 que la semántica no.
- 10 consultas no se resuelven con ninguna de las dos en el top 10.
- Costo: el índice semántico tardó 1003 s en CPU (21.405 trozos de 90 palabras, 1,5 M
  de palabras) y 197 ms por consulta. BM25 se arma y responde en milisegundos, sin
  dependencias.

## Lectura

1. **La ganancia grande es cubrir los tickets, no vectorizar.** Hoy
   `buscar_memoria` solo mira la memoria y encuentra 3 de 37; la misma idea léxica
   aplicada a los tickets encuentra 24.
2. **Con este modelo, la semántica empeora.** El vocabulario del registro es muy
   técnico y propio (`SyncQueue`, `ID_SC`, Firebird, nombres de modelos) y el modelo
   chico corta a 128 tokens. BM25 premia exactamente ese vocabulario.
3. **La mezcla no ayuda** si una de las dos es claramente peor: diluye el ranking.

## Sesgos que hay que tener en cuenta

- Los precedentes citados los encontraron agentes que buscaban con `grep` y
  `buscar_memoria`, así que el conjunto favorece lo que se encuentra por palabras.
  Un precedente que nadie encontró porque estaba escrito distinto no está en la
  muestra, y ahí es donde la semántica podría ganar.
- 37 consultas es una muestra chica: diferencias de 2–3 aciertos no son
  concluyentes; la de 24 contra 15 sí orienta.
- El texto de un ticket anterior puede incluir lo que se le escribió después; se
  quitaron los identificadores de consultas y documentos para que no coincidan por
  el ID.
- Se probó un solo modelo semántico, pequeño. `multilingual-e5-small` no está en
  fastembed; `multilingual-e5-large` (2,2 GB) o un proveedor por API no se probaron.

## Recomendación

1. Extender la búsqueda léxica actual a los tickets (diagnóstico, plan,
   implementación y resúmenes de cierre), con el corpus que ya publica
   `corpus.ts`. Es funcionalidad nueva del harness: va por ticket.
2. No montar vectores todavía. Si se quiere insistir, probar un modelo grande
   (e5-large local o API) **solo sobre las 10 consultas fallidas** antes de decidir.

## Reproducir

Scripts y conjunto curado (`extraer.py`, `evaluar.py`, `memoria-actual.mjs`,
`evaluacion.json`, `res-detalle.json`) en la carpeta compartida de sesiones,
`piloto-rag/`. Se corren con un entorno con `fastembed` y `numpy`.
