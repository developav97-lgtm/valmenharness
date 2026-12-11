/**
 * El PR de la rama de la feature a `dev`, preparado y nunca ejecutado (R-RAMA-002).
 *
 * Función pura: arma el comando de `git push`, el de `gh pr create` y la descripción; no lanza
 * ningún proceso ni toca el remoto. Quien lo ejecuta es una persona, copiando lo que se imprime.
 */
import { EXIT_INVARIANT, EXIT_SCHEMA, fail } from "@valmen/core";

/** La base del PR de una feature: el literal `dev` de la spec m2-ramas R-RAMA-002. */
export const BASE_PR = "dev";

export interface TicketDelPr {
  readonly id: string;
  readonly title: string;
  /** El estado del ticket o «sin dato» si aún no se materializó. */
  readonly estado: string;
}

export interface PrDeFeature {
  readonly rama: string;
  readonly titulo: string;
  readonly cuerpo: string;
  /** El cuerpo entre comillas simples, listo para pegarse en un shell. */
  readonly cuerpoCitado: string;
  readonly comandoPush: string;
  readonly comandoPr: string;
}

/** Cita una cadena para un shell POSIX: comillas simples, y cada `'` como `'\''`. */
export function citarParaShell(texto: string): string {
  return `'${texto.replace(/'/g, `'\\''`)}'`;
}

/** Una línea por ticket: lo que el título lleve de saltos de línea no rompe la lista. */
const enUnaLinea = (texto: string): string => texto.replace(/\s+/g, " ").trim();

export function prepararPrDeFeature(
  slug: string,
  feature: { readonly slug: string; readonly branch?: string | undefined } | null,
  tickets: readonly TicketDelPr[],
): PrDeFeature {
  if (feature === null) fail(`la feature ${slug} no existe.`, EXIT_SCHEMA);
  const rama = feature.branch;
  if (rama === undefined || rama === "") {
    fail(
      `La feature ${slug} no declara rama: créala primero con \`valmen feature branch ${slug}\`.`,
      EXIT_INVARIANT,
    );
  }
  const titulo = `feature ${slug}: integrar a ${BASE_PR}`;
  const lineas = [
    `Feature ${slug}: integra la rama ${rama} a ${BASE_PR}.`,
    "",
    `## Tickets (${tickets.length})`,
    "",
    ...(tickets.length === 0
      ? ["- ninguno"]
      : tickets.map((t) => `- ${t.id} — ${enUnaLinea(t.title)} — ${t.estado}`)),
  ];
  const cuerpo = lineas.join("\n");
  const cuerpoCitado = citarParaShell(cuerpo);
  return {
    rama,
    titulo,
    cuerpo,
    cuerpoCitado,
    comandoPush: `git push -u origin ${rama}`,
    comandoPr:
      `gh pr create --base ${BASE_PR} --head ${rama} ` +
      `--title ${citarParaShell(titulo)} --body ${cuerpoCitado}`,
  };
}
