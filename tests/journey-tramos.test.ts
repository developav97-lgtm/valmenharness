/**
 * `journey plan --tramos` parte la feature en tramos dentro del presupuesto
 * (FEATURE-ENGINE-PLAN-TRAMOS-PARTICION-20261129, R-TRAMO-001 y R-TRAMO-002).
 *
 * La partición es una función pura (grafos sintéticos) y el comando se ejercita sobre un proyecto
 * de prueba con su `tickets.yaml` y sus tickets reales. `--tramos` es una vista previa: no escribe.
 */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyPlanCommand } from "../packages/cli/src/commands.js";
import {
  TOKENS_POR_TICKET_POR_DEFECTO,
  TOPES_DE_TRAMO_POR_DEFECTO,
  partirEnTramos,
  readJourneys,
  resolveAuthorizedProject,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "tramos-lab";
const SLUG = "grande";
const AHORA_ID = "20261129";

interface Entrada {
  id: string;
  dependsOn?: string[];
  sprint: string;
  archivos?: string[];
  cerrado?: boolean;
}

const idDe = (n: number): string => `FEATURE-TRAMO-N${String(n).padStart(3, "0")}-${AHORA_ID}`;

const nodo = (id: string, sprint: string, dependsOn: string[] = [], archivos: string[] = []) => ({
  id,
  sprint,
  dependsOn,
  archivos,
});

const particion = (
  tickets: ReturnType<typeof nodo>[],
  topes: Partial<typeof TOPES_DE_TRAMO_POR_DEFECTO> = {},
  concurrencia = 3,
) =>
  partirEnTramos({
    tickets,
    topes: { ...TOPES_DE_TRAMO_POR_DEFECTO, ...topes },
    concurrencia,
    tokensPorTicket: TOKENS_POR_TICKET_POR_DEFECTO,
  });

/** 53 tickets en 5 sprints con cadenas de dependencia de largo 4 dentro de cada sprint. */
function cincuentaYTres(): ReturnType<typeof nodo>[] {
  const lista: ReturnType<typeof nodo>[] = [];
  for (let n = 0; n < 53; n += 1) {
    const sprint = `S${Math.floor(n / 11) + 1}`;
    const dependsOn = n % 4 === 0 ? [] : [idDe(n - 1)];
    lista.push(nodo(idDe(n), sprint, dependsOn));
  }
  return lista;
}

const indiceDeTramo = (r: ReturnType<typeof partirEnTramos>, id: string): number =>
  r.tramos.findIndex((t) => t.tickets.includes(id));

let home: string;
let root: string;

function escribirPolitica(): void {
  writeFileSync(
    join(root, ".valmen", "config.yaml"),
    [
      `project-id: ${projectId}`,
      "execution:",
      "  dispatch-executors:",
      "    - codex",
      "autonomous:",
      "  enabled: true",
      "  executor:",
      "    id: codex",
      "    model: gpt-6-sol",
      "    effort: high",
      "  eligible:",
      "    types:",
      "      - FEATURE",
      "    max-risk: normal",
      "    require:",
      "      - plan-approved",
      "    excluded-modules:",
      "      - auth",
      "  limits:",
      "    max-concurrent: 3",
      "    collision-policy: serialize",
      "    max-per-day: 3",
      "    budget-per-ticket: 1",
      "    stop-on:",
      "      - test-failure",
      "",
    ].join("\n"),
    "utf8",
  );
}

function puntoConArchivos(archivos: string[]): string {
  return JSON.stringify(
    [
      {
        id: "POINT-001",
        title: "Rutas declaradas",
        status: "analyzed",
        severity: "normal",
        actual: "x",
        expected: "y",
        evidence: [],
        affected_files: archivos,
        diagnosis: null,
        solution: null,
        tests: [],
        qa_cycles: [],
        terminal_reason: null,
        related_ticket: null,
      },
    ],
    null,
    2,
  );
}

/** Escribe el grafo de la feature y un ticket real por entrada. */
function armarFeature(entradas: Entrada[]): void {
  const porSprint = new Map<string, Entrada[]>();
  for (const e of entradas) porSprint.set(e.sprint, [...(porSprint.get(e.sprint) ?? []), e]);
  const lineas = [`feature: ${SLUG}`, "sprints:"];
  for (const [sprint, lista] of porSprint) {
    lineas.push(`  - id: ${sprint}`, "    goal: Meta", "    tickets:");
    for (const e of lista) {
      lineas.push(`      - id: ${e.id}`, "        title: Ticket");
      if ((e.dependsOn ?? []).length === 0) lineas.push("        depends_on: []");
      else {
        lineas.push("        depends_on:");
        for (const d of e.dependsOn ?? []) lineas.push(`          - ${d}`);
      }
    }
  }
  lineas.push("coverage:", "  - requirement: R-TRAMO-X", "    covered_by:", `      - ${entradas[0]?.id}`);
  lineas.push("gaps: []", "");
  writeFileSync(join(root, ".valmen", "features", SLUG, "tickets.yaml"), lineas.join("\n"), "utf8");

  for (const e of entradas) {
    writeFixtureTicket(root, {
      id: e.id,
      workflowStatus: "approved",
      type: "FEATURE",
      module: "TRAMOS",
    });
    const ruta = join(root, "tickets", "2026", e.id, "ticket.md");
    let texto = readFileSync(ruta, "utf8");
    if (e.cerrado === true) texto = texto.replace(/^workflow_status: .*$/m, "workflow_status: closed");
    if ((e.archivos ?? []).length > 0) {
      texto = texto.replace(
        "```json\n[]\n```\n\n## Implementación",
        `\`\`\`json\n${puntoConArchivos(e.archivos ?? [])}\n\`\`\`\n\n## Implementación`,
      );
    }
    writeFileSync(ruta, texto, "utf8");
  }
}

function tramos(flags: Record<string, string | true> = {}) {
  const antes = process.env["HOME"];
  process.env["HOME"] = home;
  try {
    return journeyPlanCommand({ project: projectId, feature: SLUG, tramos: true, ...flags });
  } finally {
    if (antes === undefined) delete process.env["HOME"];
    else process.env["HOME"] = antes;
  }
}

/** Las líneas «Tramo N: a tickets, b olas, c tokens» de la salida. */
function lineasDeTramo(salida: string) {
  return salida
    .split("\n")
    .map((l) => /^Tramo (\d+): (\d+) tickets, (\d+) olas, (\d+) tokens/.exec(l))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ n: Number(m[1]), tickets: Number(m[2]), olas: Number(m[3]), tokens: Number(m[4]) }));
}

/** El contenido de todos los archivos del proyecto, para comparar antes y después. */
function foto(dir: string, base = dir, salida: Record<string, string> = {}): Record<string, string> {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) foto(ruta, base, salida);
    else salida[ruta.slice(base.length)] = readFileSync(ruta, "utf8");
  }
  return salida;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "valmen-tramos-"));
  root = join(home, "proyecto");
  mkdirSync(join(home, ".valmen"), { recursive: true });
  mkdirSync(join(root, ".valmen", "features", SLUG, "spec", "x"), { recursive: true });
  writeFileSync(
    join(home, ".valmen", "bindings.local.yaml"),
    `schema-version: 1\nmachine-id: qa\nprojects:\n  ${projectId}:\n    root: ${root}\n`,
  );
  escribirPolitica();
  writeFileSync(
    join(root, ".valmen", "features", SLUG, "feature.md"),
    "---\nschema_version: 2\nid: grande\ntitle: Grande\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# Grande\n",
    "utf8",
  );
  writeFileSync(
    join(root, ".valmen", "features", SLUG, "spec", "x", "spec.md"),
    "### Requirement: R-TRAMO-X — El sistema DEBE partir\n\nTexto.\n",
    "utf8",
  );
});

afterEach(() => rmSync(home, { recursive: true, force: true }));

describe("la salida del comando (R-TRAMO-001)", () => {
  it("C1: con 53 tickets pendientes la primera línea dice «<slug>: 53 tickets → N tramos»", () => {
    armarFeature(
      cincuentaYTres().map((t) => ({ id: t.id, sprint: t.sprint, dependsOn: t.dependsOn })),
    );
    const r = tramos();
    expect(r.exitCode).toBe(0);
    expect(r.stdout.split("\n")[0]).toMatch(/^grande: 53 tickets → \d+ tramos$/);
  });

  it.each([
    ["C5", { "max-tickets": "5" }, (l: ReturnType<typeof lineasDeTramo>[number]) => l.tickets <= 5],
    ["C6", { "max-olas": "1" }, (l: ReturnType<typeof lineasDeTramo>[number]) => l.olas <= 1],
    ["C7", { "max-tokens": "100000" }, (l: ReturnType<typeof lineasDeTramo>[number]) => l.tokens <= 100000],
  ])("%s: el tope pedido por bandera lo respeta cada tramo", (_c, flags, cumple) => {
    armarFeature(
      cincuentaYTres().map((t) => ({ id: t.id, sprint: t.sprint, dependsOn: t.dependsOn })),
    );
    const lineas = lineasDeTramo(tramos(flags).stdout);
    expect(lineas.length).toBeGreaterThan(1);
    expect(lineas.reduce((s, l) => s + l.tickets, 0)).toBe(53);
    expect(lineas.every(cumple)).toBe(true);
  });

  it.each(["abc", "0", "-3", "1.5"])("C8: un tope «%s» sale con el código de esquema", (valor) => {
    armarFeature([{ id: idDe(1), sprint: "S1" }]);
    for (const bandera of ["max-tickets", "max-olas", "max-tokens"]) {
      expect(tramos({ [bandera]: valor }).exitCode).toBe(2);
    }
  });

  it("C14: la vista previa deja el registro de jornadas y el proyecto sin cambios", () => {
    armarFeature(
      cincuentaYTres().map((t) => ({ id: t.id, sprint: t.sprint, dependsOn: t.dependsOn })),
    );
    const antes = foto(root);
    expect(tramos().exitCode).toBe(0);
    expect(foto(root)).toEqual(antes);
    expect(readJourneys(resolveAuthorizedProject({ projectId, home }))).toHaveLength(0);
  });

  it("C15: journey plan sin --tramos sigue escribiendo la jornada del día", () => {
    armarFeature([{ id: idDe(1), sprint: "S1" }, { id: idDe(2), sprint: "S1" }]);
    const antes = process.env["HOME"];
    process.env["HOME"] = home;
    try {
      const r = journeyPlanCommand({ project: projectId, feature: SLUG });
      expect(r.exitCode).toBe(0);
      expect(r.stdout).toContain("Plan del día JOR-");
      expect(readJourneys(resolveAuthorizedProject({ projectId, home }))).toHaveLength(1);
    } finally {
      if (antes === undefined) delete process.env["HOME"];
      else process.env["HOME"] = antes;
    }
  });

  it("C16: los tickets cerrados de la feature no entran en ningún tramo", () => {
    armarFeature([
      { id: idDe(1), sprint: "S1" },
      { id: idDe(2), sprint: "S1", cerrado: true },
      { id: idDe(3), sprint: "S1", dependsOn: [idDe(2)] },
    ]);
    const r = tramos();
    expect(r.stdout.split("\n")[0]).toBe("grande: 2 tickets → 1 tramos");
    expect(r.stdout).not.toContain(idDe(2));
    expect(r.stdout).toContain(idDe(3));
  });

  it("C10 (por el comando): los archivos salen de affected_files de los puntos", () => {
    armarFeature([
      { id: idDe(1), sprint: "S1", archivos: ["src/a.ts"] },
      { id: idDe(2), sprint: "S1" },
      { id: idDe(3), sprint: "S2" },
      { id: idDe(4), sprint: "S3", archivos: ["src/a.ts"] },
    ]);
    const salida = tramos({ "max-tickets": "2" }).stdout;
    const con = salida.split("\n").find((l) => l.includes(idDe(1))) ?? "";
    expect(con).toContain(idDe(4));
  });
});

describe("la partición pura (R-TRAMO-001 y R-TRAMO-002)", () => {
  it("C2, C3 y C4: con los topes por defecto ningún tramo pasa de 12 tickets, 3 olas ni 350 000 tokens", () => {
    const r = particion(cincuentaYTres());
    expect(r.tramos.length).toBeGreaterThan(1);
    for (const t of r.tramos) {
      expect(t.tickets.length).toBeLessThanOrEqual(12);
      expect(t.olas).toBeLessThanOrEqual(3);
      expect(t.tokens).toBeLessThanOrEqual(350000);
    }
    expect(r.tramos.flatMap((t) => t.tickets)).toHaveLength(53);
  });

  it("C9: ningún ticket queda en un tramo anterior al de una de sus dependencias", () => {
    // Las dependencias apuntan hacia atrás y hacia adelante en el orden de entrada.
    const lista = cincuentaYTres().reverse();
    const r = particion(lista, { tickets: 5 });
    for (const t of lista) {
      for (const d of t.dependsOn) {
        expect(indiceDeTramo(r, t.id)).toBeGreaterThanOrEqual(indiceDeTramo(r, d));
      }
    }
  });

  it("C10: dos tickets sin dependencia que comparten un archivo quedan en el mismo tramo", () => {
    const lista = [
      nodo("a", "S1", [], ["src/x.ts"]),
      nodo("b", "S1"),
      nodo("c", "S2"),
      nodo("d", "S3", [], ["src/x.ts"]),
    ];
    const r = particion(lista, { tickets: 2 });
    expect(indiceDeTramo(r, "a")).toBe(indiceDeTramo(r, "d"));
  });

  it("C10: un ciclo entre grupos de archivos se funde en un solo tramo", () => {
    const lista = [
      nodo("a", "S1", ["d"], ["f1"]),
      nodo("b", "S1", [], ["f1"]),
      nodo("c", "S1", ["b"], ["f2"]),
      nodo("d", "S1", [], ["f2"]),
    ];
    const r = particion(lista, { tickets: 2 });
    expect(r.tramos).toHaveLength(1);
    expect(r.avisos.join("\n")).toContain("pasa el tope");
  });

  it("C11 y C12: un sprint de 15 con tope de 12 se reparte en dos tramos consecutivos y avisa del corte", () => {
    const lista = Array.from({ length: 15 }, (_, n) => nodo(`t${n}`, "S1"));
    const r = particion(lista, { tickets: 12, olas: 99, tokens: 10_000_000 });
    expect(r.tramos.map((t) => t.tickets.length)).toEqual([12, 3]);
    expect(r.avisos).toContain("el sprint S1 se corta entre los tramos 1 y 2");
  });

  it("C13: un sprint que cabe en un tramo vacío pero no en el resto abre tramo nuevo sin cortarse", () => {
    const lista = [
      ...Array.from({ length: 8 }, (_, n) => nodo(`a${n}`, "S1")),
      ...Array.from({ length: 8 }, (_, n) => nodo(`b${n}`, "S2")),
    ];
    const r = particion(lista, { tickets: 12, olas: 99, tokens: 10_000_000 });
    expect(r.tramos.map((t) => t.tickets.length)).toEqual([8, 8]);
    expect(r.tramos.map((t) => t.sprints)).toEqual([["S1"], ["S2"]]);
    expect(r.avisos).toEqual([]);
  });
});
