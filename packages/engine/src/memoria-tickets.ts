/**
 * Los tickets cerrados como precedentes buscables.
 *
 * Un ticket cerrado guarda el diagnóstico, la causa raíz y el plan de algo que ya se
 * resolvió, y `buscar_memoria` solo leía los documentos de decisiones y errores. Esto
 * convierte cada ticket cerrado en una `MemoryEntry` para que el mismo buscador léxico
 * (`searchMemory`) los ordene; el corpus, `loadMemory` y `renderHits` no se tocan: los
 * tickets se piden aparte y se muestran en su propio bloque.
 *
 * Lo que se indexa es el texto de las secciones, no los bloques JSON: eventos, QA y
 * consumo repiten palabras de plantilla en todos los tickets y los harían parecidos entre
 * sí sin serlo. Un ticket que no parsea se salta: la búsqueda no puede caerse por un
 * renglón roto del registro.
 */
import { type MemoryEntry, type MemoryHit, tokenize } from "./memory.js";
import { type RegistryPaths } from "./discovery.js";
import { documentsForReport } from "./mutate.js";

/** Las secciones cuyo texto cuenta como conocimiento del ticket. */
const SECCIONES = [
  "Solicitud original",
  "Descripción funcional",
  "Diagnóstico",
  "Plan",
  "Implementación",
] as const;

/**
 * Quita los bloques JSON y los comentarios HTML. Los demás bloques de código se quedan:
 * un fragmento de `ts` o de `go` en un diagnóstico trae los identificadores del dominio,
 * que es justo por lo que se busca (D-003).
 */
function soloProsa(texto: string): string {
  return texto.replace(/```json[\s\S]*?```/g, " ").replace(/<!--[\s\S]*?-->/g, " ");
}

/** La fecha del último cierre, o la de actualización. */
function fechaDelTicket(
  cierres: readonly { readonly [clave: string]: unknown }[],
  actualizado: string,
): string {
  const ultimo = cierres[cierres.length - 1];
  const fecha = ultimo?.["date"];
  return typeof fecha === "string" && fecha.trim() !== "" ? fecha.trim() : actualizado;
}

/**
 * Los tickets cerrados del registro, como entradas de memoria.
 *
 * `excluir` deja afuera un identificador: el ticket que se está diagnosticando no es su
 * propio precedente.
 */
export function loadTicketMemory(
  paths: RegistryPaths,
  opciones: { readonly excluir?: string } = {},
): MemoryEntry[] {
  const entradas: MemoryEntry[] = [];
  for (const registro of documentsForReport(paths)) {
    const documento = registro.document;
    if (documento === null) continue;
    if (documento.fields.workflow_status !== "closed") continue;
    const id = documento.fields.id;
    if (opciones.excluir !== undefined && id === opciones.excluir) continue;

    const titulo = documento.fields.title;
    const cuerpo = SECCIONES.map((seccion) =>
      soloProsa(documento.sections[seccion] ?? "").trim(),
    )
      .filter((texto) => texto !== "")
      .join("\n");
    const linea = registro.ticket.text.split("\n").indexOf("## Diagnóstico") + 1;

    entradas.push({
      kind: "ticket",
      id,
      title: titulo,
      date: fechaDelTicket(documento.blocks.Cierre, documento.fields.updated),
      status: "closed",
      body: `${soloProsa(documento.sections["Diagnóstico"] ?? "").trim()}\n${cuerpo}`,
      source: { path: registro.ticket.relativePath, line: Math.max(1, linea) },
      strong: tokenize(`${id} ${titulo}`),
      terms: tokenize(`${titulo}\n${cuerpo}`),
    });
  }
  return entradas;
}

/** El bloque «Tickets parecidos», en texto. */
export function renderTicketHits(hits: readonly MemoryHit[]): string {
  if (hits.length === 0) return "Tickets parecidos — sin resultados.\n";
  const lineas = [`Tickets parecidos — ${hits.length} resultado(s)`, ""];
  for (const { entry } of hits) {
    lineas.push(
      `  [ticket] ${entry.id ?? ""} · ${entry.status ?? ""} · ${entry.date ?? "sin fecha"}`,
    );
    lineas.push(`  ${entry.title}`);
    const extracto = entry.body
      .split("\n")
      .map((linea) => linea.trim())
      .filter((linea) => linea !== "")
      .slice(0, 2)
      .join(" ")
      .slice(0, 240);
    if (extracto !== "") lineas.push(`  ${extracto}`);
    lineas.push(`  → ${entry.source.path}:${entry.source.line}`);
    lineas.push("");
  }
  return `${lineas.join("\n").trimEnd()}\n`;
}
