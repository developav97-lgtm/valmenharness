/**
 * La suite completa del sprint como evidencia de cada ticket abierto del sprint (R-SPR-003).
 *
 * `valmen add-evidence --feature <slug> --sprint <S> --kind x-suite --result <verde|rojo>
 * --reference commit:<sha40>` anexa una `x-suite` con la descripción canónica a cada ticket abierto
 * del sprint cerrado. Con un rojo, el ticket causante recibe además un punto abierto y su evidencia
 * queda enlazada a él. Todo se valida antes de escribir; repetir la llamada no duplica nada.
 */
import { EXIT_INVARIANT, EXIT_REFERENCE, EXIT_SCHEMA, fail } from "@valmen/core";

import { addEvidence, addPoint } from "./append.js";
import { type RegistryPaths, findTicket } from "./discovery.js";
import { allDocuments, readAndValidate } from "./mutate.js";
import { ramaBaseDelProyecto } from "./rama-base.js";
import { KIND_SUITE, lecturaDelRegistro, sprintsDeFeature } from "./sprint-cierre.js";
import { suiteCompletaDelProyecto } from "./suite-completa.js";

export const RESULTADOS_DE_SUITE = ["verde", "rojo"] as const;
export type ResultadoDeSuite = (typeof RESULTADOS_DE_SUITE)[number];

const REFERENCIA_DE_COMMIT = /^commit:[0-9a-f]{40}$/;
const ROJO_CANONICO = /^Suite del sprint \S+ de \S+ en rojo:/;

/** La descripción canónica de la `x-suite` de un sprint. */
export function descripcionDeSuite(datos: {
  readonly sprint: string;
  readonly slug: string;
  readonly comandos: readonly string[];
  readonly resultado: ResultadoDeSuite;
  readonly detalle?: string | undefined;
}): string {
  const comandos = datos.comandos.map((comando) => `\`${comando}\``).join(" · ");
  const base = `Suite del sprint ${datos.sprint} de ${datos.slug} en ${datos.resultado}: ${comandos}`;
  return datos.detalle === undefined || datos.detalle === "" ? base : `${base} — ${datos.detalle}`;
}

/** `rojo` solo con la forma canónica; cualquier otra descripción, la libre incluida, es `verde`. */
export function resultadoDeSuite(descripcion: string): ResultadoDeSuite {
  return ROJO_CANONICO.test(descripcion) ? "rojo" : "verde";
}

export interface AnexarSuiteDelSprintRequest {
  readonly paths: RegistryPaths;
  readonly slug: string;
  readonly sprint: string;
  readonly resultado: string;
  readonly reference: string;
  readonly comandos?: readonly string[] | undefined;
  readonly detalle?: string | undefined;
  readonly causadoPor?: string | undefined;
  readonly now?: (() => Date) | undefined;
}

/** Anexa la suite del sprint a sus tickets abiertos; devuelve una línea por ticket. */
export function anexarSuiteDelSprint(request: AnexarSuiteDelSprintRequest): string {
  const { paths, slug, sprint: sprintId, reference } = request;
  if (!REFERENCIA_DE_COMMIT.test(reference)) {
    fail("La referencia de la suite debe ser commit:<sha40> en minúsculas.", EXIT_REFERENCE);
  }
  if (!(RESULTADOS_DE_SUITE as readonly string[]).includes(request.resultado)) {
    fail(`--result debe ser ${RESULTADOS_DE_SUITE.join(" o ")}.`, EXIT_SCHEMA);
  }
  const resultado = request.resultado as ResultadoDeSuite;
  if (resultado === "rojo" && request.causadoPor === undefined) {
    fail("Una suite en rojo exige --caused-by <ID> del ticket causante.", EXIT_SCHEMA);
  }
  if (resultado === "verde" && request.causadoPor !== undefined) {
    fail("--caused-by solo va con --result rojo.", EXIT_SCHEMA);
  }

  const estados = new Map(
    allDocuments(paths).map(({ ticket, document }) => [
      ticket.id,
      document.fields.workflow_status as string,
    ]),
  );
  const sprint = sprintsDeFeature(
    paths.root,
    slug,
    lecturaDelRegistro(paths, estados, () => ramaBaseDelProyecto(paths.root)),
  ).find((candidato) => candidato.id === sprintId);
  if (sprint === undefined) {
    fail(`El sprint ${sprintId} no está en el grafo de la feature ${slug}.`, EXIT_REFERENCE);
  }
  if (!sprint.cerrado) {
    fail(
      `El sprint ${sprintId} de ${slug} no está cerrado: todos sus tickets deben estar entregados e integrados.`,
      EXIT_INVARIANT,
    );
  }
  if (request.causadoPor !== undefined && !sprint.abiertos.includes(request.causadoPor)) {
    fail(
      `${request.causadoPor} no es un ticket abierto del sprint ${sprintId}.`,
      EXIT_INVARIANT,
    );
  }

  const comandos =
    request.comandos !== undefined && request.comandos.length > 0
      ? request.comandos
      : suiteCompletaDelProyecto(paths.root).comandos;
  const descripcion = descripcionDeSuite({
    sprint: sprintId,
    slug,
    comandos,
    resultado,
    detalle: request.detalle,
  });

  // Antes de escribir, cada abierto se localiza y se valida: un fallo detiene todo.
  const yaAnexada = new Map<string, boolean>();
  for (const id of sprint.abiertos) {
    const ubicado = findTicket(paths, id);
    if (ubicado === undefined) fail(`El ticket ${id} del sprint no existe.`, EXIT_REFERENCE);
    const documento = readAndValidate(paths, ubicado);
    const ultima = (documento.blocks.Evidencia ?? [])
      .filter((entrada) => entrada["kind"] === KIND_SUITE)
      .at(-1);
    yaAnexada.set(
      id,
      ultima !== undefined &&
        ultima["description"] === descripcion &&
        ultima["reference"] === reference,
    );
  }

  const lineas: string[] = [];
  for (const id of sprint.abiertos) {
    if (yaAnexada.get(id) === true) {
      lineas.push(`${id}: ya tenía esta suite, sin cambios.`);
      continue;
    }
    let pointId: string | undefined;
    let punto = "";
    if (resultado === "rojo" && id === request.causadoPor) {
      const salida = addPoint({
        paths,
        ticketId: id,
        title: `La suite del sprint ${sprintId} quedó en rojo`,
        severity: "normal",
        actual:
          request.detalle ?? `La suite completa del sprint ${sprintId} falló sobre ${reference}`,
        expected: `La suite completa del sprint ${sprintId} en verde`,
        now: request.now,
      });
      pointId = /POINT-\d{3}/.exec(salida)?.[0];
      punto = pointId === undefined ? "" : ` y ${pointId}`;
    }
    const salida = addEvidence({
      paths,
      ticketId: id,
      kind: KIND_SUITE,
      description: descripcion,
      reference,
      pointId,
      now: request.now,
    });
    lineas.push(`${id}: ${/EVIDENCE-\d{3}/.exec(salida)?.[0] ?? salida}${punto}`);
  }
  const cerrados = sprint.tickets.filter((id) => !sprint.abiertos.includes(id));
  for (const id of cerrados) lineas.push(`${id}: cerrado, no recibió la evidencia.`);
  return lineas.join("\n");
}
