/**
 * El E2E visual por ticket de pantalla (R-E2V-001 a R-E2V-003): C1–C15.
 *
 * Registro temporal para el paso de la jornada y laboratorios git para la medición de la entrega;
 * nada toca el repositorio real ni la red.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyNextCommand } from "../packages/cli/src/commands.js";
import { journeyWorktreeCommand } from "../packages/cli/src/worktree.js";
import { EXIT_OK, parseTicket } from "../packages/core/src/index.js";
import {
  appendEvent,
  calcularOlaDeJornada,
  coincideConGlob,
  crearWorktree,
  defaultPaths,
  findAllTickets,
  indexPath,
  medirEntrega,
  nombresDeWorktree,
  readJourneys,
  renderIndex,
  siguientePasoDeJornada,
  type PasoDeJornada,
} from "../packages/engine/src/index.js";
import {
  crearEntornoOla,
  crearJornada,
  enJornada,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";
import { TICKET_A, crearLaboratorio, procesoSimulado } from "./helpers/worktree-lab.js";

const JORNADA = "dia";
const A = "FEATURE-JOURNEY-ALFA-20261101";
const B = "FEATURE-JOURNEY-BETA-20261101";
const AHORA = () => new Date("2026-10-08T13:00:00.000Z");
const CLARO_OSCURO_390 = "claro: a/claro.png; oscuro: a/oscuro.png; 390 px: a/movil.png";
const PANTALLA = "FrontEnd/src/app/caja/caja.component.html";

let entorno: EntornoOla;
const limpiezas: (() => void)[] = [];
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => {
  entorno.limpiar();
  while (limpiezas.length > 0) limpiezas.pop()?.();
});

const rutaDe = (id: string): string =>
  join(entorno.root, "tickets", id.slice(-8, -4), id, "ticket.md");

/** Declara `e2e-visual-paths` en el `config.yaml` del entorno. */
function declararRutas(patrones: readonly string[] = ["FrontEnd/src/**"]): void {
  writeFileSync(
    join(entorno.root, ".valmen", "config.yaml"),
    `project-id: ola-lab\ne2e-visual-paths:\n${patrones.map((p) => `  - "${p}"`).join("\n")}\n`,
  );
}

/** Registra un `delivery-size` con las rutas que la rama cambió. */
function conRutas(id: string, rutas: readonly string[]): void {
  appendEvent(
    defaultPaths(entorno.root),
    id,
    "delivery-size",
    JSON.stringify({
      añadidas: 10,
      borradas: 0,
      total: 10,
      tope: 900,
      pasaElTope: false,
      via: "worktree",
      rutas,
    }),
    () => new Date("2026-10-08T12:30:00.000Z"),
  );
}

/** Anexa entradas al `## Evidencia` del ticket. */
function conEvidencias(
  id: string,
  entradas: readonly { kind: string; description: string }[],
): void {
  const texto = readFileSync(rutaDe(id), "utf8");
  const antes = /## Evidencia\n\n```json\n[\s\S]*?\n```/;
  expect(texto).toMatch(antes);
  const json = entradas.map((e, i) => ({
    id: `EVIDENCE-00${i + 1}`,
    date: "2026-10-23",
    kind: e.kind,
    description: e.description,
    reference: `commit:${"b".repeat(40)}`,
    point_id: null,
  }));
  writeFileSync(
    rutaDe(id),
    texto.replace(
      antes,
      () => `## Evidencia\n\n\`\`\`json\n${JSON.stringify(json, null, 2)}\n\`\`\``,
    ),
    "utf8",
  );
}

/** Una feature `kardex` cuyo grafo trae A y B. */
function conFeature(): void {
  const carpeta = join(entorno.root, ".valmen", "features", "kardex");
  mkdirSync(join(carpeta, "spec", "inventario"), { recursive: true });
  writeFileSync(
    join(carpeta, "feature.md"),
    "---\nschema_version: 2\nid: kardex\ntitle: Kardex\nstate: decomposed\ncreated: 2026-10-05\nupdated: 2026-10-05\n---\n\n# Kardex\n",
    "utf8",
  );
  writeFileSync(
    join(carpeta, "spec", "inventario", "spec.md"),
    "### Requirement: R-INV-001 — El sistema DEBE hacer 1\n\nTexto.\n",
    "utf8",
  );
  writeFileSync(
    join(carpeta, "tickets.yaml"),
    [
      "feature: kardex",
      "sprints:",
      "  - id: S1",
      "    goal: Kardex",
      "    tickets:",
      ...[A, B].flatMap((id) => [
        `      - id: ${id}`,
        `        title: ${id}`,
        "        depends_on: []",
      ]),
      "coverage:",
      "  - requirement: R-INV-001",
      "    covered_by:",
      `      - ${A}`,
      "gaps: []",
      "",
    ].join("\n"),
    "utf8",
  );
}

/** A y B entregados en la jornada `dia`, ambos con el E2E de la feature ya anexado. */
function armar(
  estados: readonly [string, string] = ["awaiting_user_tests", "awaiting_user_tests"],
): void {
  conFeature();
  ticketEn(entorno.root, A, estados[0]);
  ticketEn(entorno.root, B, estados[1]);
  crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)]);
}

function pasos(): { pasos: readonly PasoDeJornada[]; avisos: readonly string[] } {
  const project = entorno.project();
  const ola = calcularOlaDeJornada({
    project,
    journeyId: JORNADA,
    worktrees: [],
    ahora: AHORA,
  });
  const journey = readJourneys(project).find((j) => j.journeyId === JORNADA);
  if (journey === undefined) throw new Error("la jornada de la prueba no existe");
  return siguientePasoDeJornada({ project, journey, ola });
}
const tipos = (): string[] => pasos().pasos.map((p) => p.tipo);
const visual = (): PasoDeJornada[] => pasos().pasos.filter((p) => p.tipo === "e2e-visual");

describe("el paso e2e-visual de la jornada", () => {
  it("C1 pide el E2E visual del ticket que tocó FrontEnd/src", () => {
    declararRutas();
    armar();
    conRutas(A, [PANTALLA, "BackEnd/caja/views.py"]);
    const pedidos = visual();
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]?.tickets).toEqual([A]);
    expect(pedidos[0]?.feature).toBe("kardex");
    expect(pedidos[0]?.texto).toContain(A);
    expect(pedidos[0]?.texto).toContain(PANTALLA);
  });

  it("C2 el paso pide x-e2e-visual con capturas en claro, oscuro y 390 px", () => {
    declararRutas();
    armar();
    conRutas(A, [PANTALLA]);
    const texto = visual()[0]?.texto ?? "";
    expect(texto).toContain(`valmen add-evidence --id ${A} --kind x-e2e-visual`);
    expect(texto).toContain("tema claro");
    expect(texto).toContain("tema oscuro");
    expect(texto).toContain("390 px");
    expect(texto).toContain(
      '--description "claro: <ruta>; oscuro: <ruta>; 390 px: <ruta>"',
    );
  });

  it("C3 un ticket sin rutas de interfaz no recibe el paso", () => {
    declararRutas();
    armar();
    conRutas(A, ["BackEnd/caja/views.py", "docs/caja.md"]);
    expect(tipos()).not.toContain("e2e-visual");

    // Control: el delivery-size más reciente con una ruta de interfaz sí lo pide.
    conRutas(A, [PANTALLA]);
    expect(visual().map((p) => p.tickets)).toEqual([[A]]);
  });

  it("C4 sin delivery-size con rutas usa las rutas citadas en el Plan", () => {
    declararRutas();
    armar();
    const texto = readFileSync(rutaDe(A), "utf8");
    expect(texto).toContain("`BackEnd/pos/filters.py`");
    writeFileSync(
      rutaDe(A),
      texto.replaceAll("`BackEnd/pos/filters.py`", `\`${PANTALLA}:12-30\``),
      "utf8",
    );
    const pedidos = visual();
    expect(pedidos.map((p) => p.tickets)).toEqual([[A]]);
    expect(pedidos[0]?.texto).toContain(PANTALLA);
    expect(pedidos[0]?.texto).not.toContain(`${PANTALLA}:12`);
  });

  it("C5 sin e2e-visual-paths los pasos son los de hoy", () => {
    armar();
    for (const id of [A, B]) conEvidencias(id, [{ kind: "x-suite", description: "Suite completa" }]);
    conRutas(A, [PANTALLA]);
    expect(tipos()).toEqual(["e2e"]);
    expect(pasos().avisos).toEqual([]);
  });

  it("C6 una evidencia con claro, oscuro y 390 quita el paso", () => {
    declararRutas();
    armar();
    conRutas(A, [PANTALLA]);
    expect(visual().map((p) => p.tickets)).toEqual([[A]]);
    conEvidencias(A, [{ kind: "x-e2e-visual", description: CLARO_OSCURO_390 }]);
    expect(visual()).toEqual([]);
    expect(pasos().avisos).toEqual([]);
  });

  it("C7 una evidencia sin oscuro no quita el paso", () => {
    declararRutas();
    armar();
    conRutas(A, [PANTALLA]);
    conEvidencias(A, [
      { kind: "x-e2e-visual", description: "claro: a/claro.png; 390 px: a/movil.png" },
    ]);
    expect(visual().map((p) => p.tickets)).toEqual([[A]]);
  });

  it("C8 el aviso nombra la captura que falta", () => {
    declararRutas();
    armar();
    conRutas(A, [PANTALLA]);
    conEvidencias(A, [
      { kind: "x-e2e-visual", description: "claro: a/claro.png; 390 px: a/movil.png" },
    ]);
    expect(pasos().avisos).toContain(
      `La evidencia x-e2e-visual de ${A} no cita la captura de oscuro.`,
    );
  });

  it("C9 dos tickets con la misma descripción siguen pidiendo su E2E visual", () => {
    declararRutas();
    armar();
    for (const id of [A, B]) {
      conRutas(id, [PANTALLA]);
      conEvidencias(id, [{ kind: "x-e2e-visual", description: CLARO_OSCURO_390 }]);
    }
    expect(visual().map((p) => p.tickets)).toEqual([[A], [B]]);
    expect(pasos().avisos).toContain(
      `La evidencia x-e2e-visual de ${A} repite la de ${B}: cada ticket cita sus propias capturas.`,
    );
  });

  it("C10 un ticket cerrado no recibe el paso", () => {
    declararRutas();
    armar(["closed", "awaiting_user_tests"]);
    conRutas(A, [PANTALLA]);
    conRutas(B, [PANTALLA]);
    // Solo B, que sigue abierto, recibe el paso.
    expect(visual().map((p) => p.tickets)).toEqual([[B]]);
  });

  it("C11 con el E2E visual pendiente no hay paso de reporte", () => {
    declararRutas();
    armar();
    for (const id of [A, B])
      conEvidencias(id, [
        { kind: "x-e2e", description: "Recorrido de punta a punta" },
        { kind: "x-suite", description: "Suite completa" },
      ]);
    conRutas(A, [PANTALLA]);
    expect(tipos()).toEqual(["e2e-visual"]);

    // Control: con las capturas anexadas el paso se va y vuelve el reporte.
    conEvidencias(A, [
      { kind: "x-e2e", description: "Recorrido de punta a punta" },
      { kind: "x-suite", description: "Suite completa" },
      { kind: "x-e2e-visual", description: CLARO_OSCURO_390 },
    ]);
    expect(tipos()).toEqual(["reporte"]);
  });

  it("C12 journey next --wave imprime el E2E visual antes que el E2E de la feature", () => {
    declararRutas();
    armar();
    conRutas(A, [PANTALLA]);
    const resultado = journeyNextCommand(
      { project: "ola-lab", wave: true, journey: JORNADA },
      { home: entorno.home, ahora: AHORA },
    );
    expect(resultado.exitCode).toBe(EXIT_OK);
    const visualEn = resultado.stdout.indexOf("Corre el E2E visual de");
    const e2eEn = resultado.stdout.indexOf("Corre el E2E de la feature");
    expect(visualEn).toBeGreaterThanOrEqual(0);
    expect(e2eEn).toBeGreaterThan(visualEn);
  });
});

describe("coincideConGlob y medirEntrega", () => {
  // `**` cruza segmentos; `*` no cruza una barra.
  const casos: readonly (readonly [string, string, boolean])[] = [
    [PANTALLA, "FrontEnd/src/**", true],
    ["FrontEnd/src/app.ts", "FrontEnd/src/*.ts", true],
    ["FrontEnd/src/app/app.ts", "FrontEnd/src/*.ts", false],
    ["FrontEnd/src/app/app.ts", "FrontEnd/**/*.ts", true],
    ["FrontEnd/src/app/caja.html", "**/*.html", true],
    ["BackEnd/caja/views.py", "FrontEnd/src/**", false],
    ["FrontEnd/srcx/a.ts", "FrontEnd/src/**", false],
  ];
  it.each(casos)("C13 coincideConGlob(%s, %s) es %s", (ruta, patron, esperado) => {
    expect(coincideConGlob(ruta, patron)).toBe(esperado);
  });

  it("C14 medirEntrega devuelve las rutas contadas sin registro ni generados", () => {
    const numstat = (...filas: string[]): string => filas.map((f) => `${f}\0`).join("");
    const salida =
      numstat(
        "10\t0\tsrc/z.ts",
        "5\t1\tFrontEnd/src/app.html",
        "3\t0\tFrontEnd/src/app.html",
        "-\t-\timg/x.png",
        "500\t5\ttickets/2026/X/ticket.md",
        "40\t0\t.valmen/journeys/events.jsonl",
        "80\t0\tAGENTS.md",
        "900\t800\tpackage-lock.json",
      ) + "5\t2\t\0src/viejo.ts\0src/nuevo.ts\0";
    const r = medirEntrega(salida);
    expect(r.rutas).toEqual([
      "FrontEnd/src/app.html",
      "img/x.png",
      "src/nuevo.ts",
      "src/z.ts",
    ]);
    expect(r.total).toBe(10 + 6 + 3 + 7);
  });

  it("C15 integrar un worktree deja las rutas de la rama en delivery-size", () => {
    const lab = crearLaboratorio();
    limpiezas.push(() => lab.limpiar());
    const paths = defaultPaths(lab.root);
    writeFileSync(indexPath(paths), renderIndex(paths, findAllTickets(paths)));
    lab.git("add", "-A");
    lab.git("commit", "-q", "-m", "registro e índice");
    crearWorktree({
      paths,
      ticketId: TICKET_A,
      home: lab.home,
      proceso: procesoSimulado().ejecutor,
    });
    const wt = join(lab.root, nombresDeWorktree(TICKET_A).carpeta);
    mkdirSync(join(wt, "FrontEnd", "src", "app"), { recursive: true });
    writeFileSync(join(wt, "FrontEnd", "src", "app", "caja.html"), "<p>caja</p>\n");
    writeFileSync(join(wt, "notas.txt"), "nota\n");
    lab.gitEn(wt, "add", "-A");
    lab.gitEn(wt, "commit", "-q", "-m", "rama: pantalla");

    const r = journeyWorktreeCommand(
      paths,
      ["integrate"],
      { id: TICKET_A },
      {
        home: lab.home,
        proceso: procesoSimulado().ejecutor,
      },
    );
    expect(r.exitCode).toBe(0);
    const eventos = (
      parseTicket(
        readFileSync(
          join(lab.root, "tickets", TICKET_A.slice(-8, -4), TICKET_A, "ticket.md"),
          "utf8",
        ),
      ).blocks.Eventos as { action: string; details: string }[]
    ).filter((e) => e.action === "delivery-size");
    expect(eventos).toHaveLength(1);
    expect(JSON.parse(eventos[0]!.details).rutas).toEqual([
      "FrontEnd/src/app/caja.html",
      "notas.txt",
    ]);
  });
});
