# Diseño — corrida-autonoma

## D1. Dónde vive el recorrido por defecto: skill o motor

- **A) Solo en la skill.** Barato, pero es lo que hoy falla: la skill se interpreta y el
  comportamiento depende del prompt del día.
- **B) En el siguiente paso del motor (`valmen resume` / `journey next`).** El motor ya calcula el
  siguiente paso por ticket (`packages/engine/src/next-step.ts`); se le agrega el de la jornada:
  E2E pendiente, feature por cerrar, reporte por entregar.
- **Elegida: B para los pasos verificables (E2E con evidencia, feature `complete`, reporte) y A
  para el tono** (no preguntar commit, una sola pregunta en lote). Lo que el motor pide, el
  orquestador no lo puede saltar sin que se vea.

## D2. El REVIEW estructural de `nombra_archivos_reales`

- **A) Pasarle a la proposición el resultado de `archivos_existen` como evidencia** y dejar que el
  evaluador lo pondere.
- **B) Volverla mecánica:** si `archivos_existen` da `pass`, la proposición no se le pregunta al
  modelo. Invariante 1: lo decidible en código se decide en código.
- **C) Bajar el umbral.** Esconde el ruido sin quitar la causa.
- **Elegida: B**, con la prueba determinista del vector real de la semana (debe dar `approve`) y el
  control con `archivos_existen` en `fail` (debe seguir como hoy). Se valida en el análisis del
  ticket que la proposición no tiene otro uso.

## D3. El reporte final

- **A) Que lo escriba el orquestador.** Es lo que hizo llaves, y dejó fuera las 29 decisiones y
  los 11 REVIEW.
- **B) Que lo arme el motor** desde `agent-decision`, los recibos y la evidencia, con forma fija
  (como ya hace `packages/engine/src/report.ts` con el reporte de tickets cerrados).
- **Elegida: B.** El orquestador lo entrega tal cual y solo añade lo que el registro no tiene.

## D4. La vista: filtrar en la API o en el cliente

- **Elegida: en la API**, con `?todas=1` para el histórico, y el cliente deja de hacer `flatMap`.
  Así el CLI y cualquier otro cliente ven lo mismo.

## Nota sobre las repeticiones con el mismo `stateHash`

La guarda ya existe (`packages/engine/src/gate.ts:600-618`): sin `--force-reason` no se repite. Los
25 casos de la semana hay que mirarlos en el análisis de s3 (forzados o con otro evaluador) antes
de proponer un cambio; esta feature no lo incluye.
