/**
 * La última corrida terminada en `GET /api/corrida/resumen` (FEATURE-SERVER-ULTIMA-CORRIDA-20261129,
 * R-ULT-001, R-ULT-002 y R-ULT-005): sin nada en curso, el resumen añade `ultima` con la jornada de
 * `journey-closed` más reciente.
 *
 * Todo corre sobre un registro temporal, transcripts sintéticos y un reloj inyectado.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cerrarJornada, createJourney } from "../packages/engine/src/index.js";
import { leerResumenDeCorrida } from "../packages/server/src/resumen-corrida.js";
import { handleApi, type ServerContext } from "../packages/server/src/server.js";
import { escribirSesionDeClaude } from "./helpers/claude.js";
import { crearEntornoOla, enJornada, ticketEn, type EntornoOla } from "./helpers/ola.js";

const T0 = Date.parse("2026-11-29T12:00:00.000Z");
const AHORA = T0 + 600_000;
const iso = (segundos: number): string => new Date(T0 + segundos * 1000).toISOString();
const idDe = (n: number): string => `FEATURE-ULT-N${String(n).padStart(3, "0")}-20261129`;

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => {
  vi.useRealTimers();
  entorno.limpiar();
});

function escribirFeature(slug: string, ids: string[]): void {
  const base = join(entorno.root, ".valmen", "features", slug);
  mkdirSync(join(base, "spec", "x"), { recursive: true });
  const lineas = [`feature: ${slug}`, "sprints:", "  - id: S1", "    goal: Meta", "    tickets:"];
  for (const id of ids) lineas.push(`      - id: ${id}`, "        title: Ticket", "        depends_on: []");
  lineas.push("coverage:", "  - requirement: R-ULT-X", "    covered_by:", `      - ${ids[0]}`, "gaps: []", "");
  writeFileSync(join(base, "tickets.yaml"), lineas.join("\n"), "utf8");
  writeFileSync(
    join(base, "feature.md"),
    `---\nschema_version: 2\nid: ${slug}\ntitle: ${slug}\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# ${slug}\n`,
    "utf8",
  );
  writeFileSync(join(base, "spec", "x", "spec.md"), "### Requirement: R-ULT-X — El sistema DEBE resumir\n\nTexto.\n", "utf8");
}

/** Una jornada de tickets ya cerrados, creada en `alta` y cerrada en `cierre` (segundos desde T0). */
function jornadaCerrada(
  journeyId: string,
  ids: string[],
  alta: number,
  cierre: number | null,
  estado = "closed",
): void {
  ids.forEach((id) => ticketEn(entorno.root, id, estado));
  const project = entorno.project();
  createJourney(project, {
    revisionId: `rev-${journeyId}`,
    journeyId,
    occurredAt: iso(alta),
    tickets: ids.map((id, i) => enJornada(id, i + 1)),
  });
  if (cierre !== null) cerrarJornada(project, { journeyId, occurredAt: iso(cierre) });
}

const SUELTO = (n: number): string => `BUGFIX-SUELTO-${n}-20261129`;

/**
 * La jornada vigente es la última del día; la de una feature se queda «en curso» siempre. Una
 * jornada abierta de tickets sueltos ya cerrados es la vigente que no cuenta como en curso.
 */
function vigenteQuieta(journeyId: string, alta: number, ticket = SUELTO(90)): void {
  jornadaCerrada(journeyId, [ticket], alta, null);
}

const opciones = () => ({
  project: entorno.project(),
  paths: entorno.project().paths,
  home: entorno.home,
  ahora: AHORA,
  concurrencia: 3,
});
const leer = () => leerResumenDeCorrida(entorno.root, opciones());

/** Una sesión orquestadora (con un subagente, que es lo que la hace descubrible) en reposo. */
function sesionOrquestadora(modificado: Date): void {
  escribirSesionDeClaude(entorno.home, {
    root: entorno.root,
    id: "orquestadora-1",
    lineas: [
      JSON.stringify({ type: "user", timestamp: iso(0), message: { role: "user", content: "orquesta" } }),
      JSON.stringify({
        type: "assistant",
        timestamp: iso(1),
        message: { id: "p-1", role: "assistant", model: "claude-opus-5-5", content: [{ type: "text", text: "ok" }], stop_reason: "end_turn" },
      }),
    ],
    subagentes: [
      [
        JSON.stringify({ type: "user", timestamp: iso(2), message: { role: "user", content: `Trabaja ${idDe(1)}` } }),
        JSON.stringify({
          type: "assistant",
          timestamp: iso(3),
          message: { id: "s-1", role: "assistant", model: "claude-sonnet-5-5", content: [{ type: "text", text: "listo" }], stop_reason: "end_turn" },
        }),
      ],
    ],
    modificado,
  });
}

describe("R-ULT-001: la última corrida terminada", () => {
  it("C1: sin features en curso, `ultima` es la jornada de journey-closed más reciente", async () => {
    escribirFeature("uno", [idDe(1), idDe(2)]);
    escribirFeature("dos", [idDe(3), idDe(4)]);
    // «uno» se creó primero pero cerró más tarde: manda la fecha de cierre, no el orden de alta.
    jornadaCerrada("JOR-20261129-1", [idDe(1), idDe(2)], 0, 300);
    jornadaCerrada("JOR-20261129-2", [idDe(3), idDe(4)], 10, 100);
    vigenteQuieta("JOR-20261129-3", 20);
    const r = leer();
    expect(r.features).toEqual([]);
    expect(r.ultima?.terminada.jornada).toBe("JOR-20261129-1");
    expect(r.ultima?.tickets.cerrados).toBe(2);

    vi.useFakeTimers({ toFake: ["Date"], now: AHORA });
    const project = entorno.project();
    const api = await handleApi(
      "GET",
      "/api/corrida/resumen",
      {},
      {
        root: entorno.root,
        paths: project.paths,
        authorizedProject: project,
        credentialsFile: join(entorno.home, "credentials"),
        bindingsFile: join(entorno.home, ".valmen", "bindings.local.yaml"),
        env: {},
        home: entorno.home,
      } satisfies ServerContext,
    );
    expect((api.body as { ultima?: { terminada: { jornada: string } } }).ultima?.terminada.jornada).toBe("JOR-20261129-1");
  });

  it("C2: con algo en curso, el resumen no trae `ultima`", () => {
    escribirFeature("uno", [idDe(1), idDe(2)]);
    escribirFeature("dos", [idDe(3), idDe(4)]);
    jornadaCerrada("JOR-20261129-1", [idDe(1), idDe(2)], 0, 100);
    jornadaCerrada("JOR-20261129-2", [idDe(3), idDe(4)], 10, null, "approved");
    const r = leer();
    expect(r.features.length).toBeGreaterThan(0);
    expect(r.ultima).toBeUndefined();
    expect("ultima" in r).toBe(false);
  });
});

describe("R-ULT-002: lo que trae `ultima`", () => {
  it("C3: trae su feature (o null en tickets sueltos) con la fecha de cierre", () => {
    escribirFeature("uno", [idDe(1), idDe(2)]);
    jornadaCerrada("JOR-20261129-1", [idDe(1), idDe(2)], 0, 100);
    vigenteQuieta("JOR-20261129-9", 5);
    const conFeature = leer().ultima;
    expect(conFeature?.feature).toBe("uno");
    expect(conFeature?.terminada).toEqual({ jornada: "JOR-20261129-1", cerradaEn: iso(100) });
    expect(conFeature?.jornada).toBe("JOR-20261129-1");

    // Otra jornada, de tickets que ninguna feature tiene, cerrada después: el grupo suelto.
    jornadaCerrada("JOR-20261129-2", [SUELTO(1)], 20, 200);
    const suelta = leer().ultima;
    expect(suelta?.feature).toBeNull();
    expect(suelta?.terminada).toEqual({ jornada: "JOR-20261129-2", cerradaEn: iso(200) });
    expect(suelta?.tickets.cerrados).toBe(1);
  });

  it("C4: si la jornada es la vigente, trae el orquestador en reposo dentro de la ventana de 24 h", () => {
    // Una jornada de tickets sueltos, cerrada y vigente (la de una feature seguiría «en curso»).
    jornadaCerrada("JOR-20261129-1", [SUELTO(1), SUELTO(2)], 0, 100);
    sesionOrquestadora(new Date(AHORA - 60_000));
    const r = leer();
    expect(r.ultima?.terminada.jornada).toBe("JOR-20261129-1");
    expect((r.ultima?.sesiones ?? []).filter((s) => s.principal)).toHaveLength(1);

    // Con otra jornada vigente, la última ya no es la de esta sesión: no lleva orquestador.
    vigenteQuieta("JOR-20261129-2", 10);
    const otra = leer();
    expect(otra.ultima?.terminada.jornada).toBe("JOR-20261129-1");
    expect((otra.ultima?.sesiones ?? []).filter((s) => s.principal)).toHaveLength(0);
  });
});

describe("R-ULT-005: bordes", () => {
  it("C5: sin sesión en la ventana de 24 h, `ultima.sesiones` queda vacío", () => {
    jornadaCerrada("JOR-20261129-1", [SUELTO(1), SUELTO(2)], 0, 100);
    sesionOrquestadora(new Date(AHORA - 25 * 3_600_000));
    const r = leer();
    expect(r.ultima?.terminada.jornada).toBe("JOR-20261129-1");
    expect(r.ultima?.sesiones).toEqual([]);
  });

  it("C6: sin jornada cerrada, la respuesta es `{ features: [] }` sin `ultima`", () => {
    expect(leer()).toEqual({ features: [] });
    // Una jornada abierta de tickets sueltos ya cerrados tampoco es una jornada cerrada.
    jornadaCerrada("JOR-20261129-1", [SUELTO(1)], 0, null);
    const r = leer();
    expect(r.features).toEqual([]);
    expect("ultima" in r).toBe(false);
  });
});
