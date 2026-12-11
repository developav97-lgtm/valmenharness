/**
 * El slug de una persona dentro de un id (R-REG-001, R-REG-002).
 *
 * Es la única fórmula: la usan las lecciones (`AP-<persona>-NNN`) y las jornadas
 * (`JOR-AAAAMMDD-<persona>`), para que la misma persona quede escrita igual en las dos.
 */

/**
 * `ana.perez` → `ana-perez`: minúsculas, todo lo que no sea `[a-z0-9]` pasa a guion y los guiones de
 * los extremos se quitan. Vacío si no queda nada: sin slug no hay persona en el id.
 */
export function slugDePersona(persona: string | undefined): string {
  return (persona ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
