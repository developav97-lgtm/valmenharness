/**
 * `journey relevo` escribe el estado del tramo y lee el brief del siguiente
 * (FEATURE-ENGINE-RELEVO-TRAMO-20261129, R-RELEVO-001, R-RELEVO-002 y R-RELEVO-003).
 *
 * Se ejercita el comando sobre un proyecto de prueba: una jornada, una feature de 4 tramos de dos
 * tickets, tickets reales en varios estados, una delegación, una decisión del agente, una lección
 * y un git falso. La salida se lee de `tramo-<N>.json` y `tramo-<N>.md`.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyRelevoCommand } from "../packages/cli/src/commands.js";
import { EXIT_AMBIGUOUS, EXIT_SCHEMA } from "../packages/core/src/index.js";
import {
  appendDelegationEvent,
  createJourney,
  grantDelegation,
  registrarDecisionDelAgente,
  resolveAuthorizedProject,
  worktreeDelTicket,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "relevo-lab";
const SLUG = "grande";
const OTRA = "otra";
const JOR = "JOR-20261129";
const JOR_MIXTA = "JOR-20261130";
const idDe = (n: number): string => `FEATURE-RELEVO-N${String(n).padStart(3, "0")}-20261129`;
const IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(idDe);
const AJENO = "FEATURE-RELEVO-OTRA-20261129";
const FRASE_DEL_PO = "Ejecuta la feature grande de corrido y para en lo que decida una persona";
const FRASE_DE_DECISION = "Sí, deja el relevo sin tocar el plan de tramos";
const TOPES = { tickets: 2, olas: 3, tokens: 350000 };

let home: string;
let root: string;
let delegacion = "";

const ruta = (...partes: string[]): string => join(root, ...partes);
const carpeta = (jornada = JOR): string => ruta(".valmen", "journeys", jornada);

function escribirFeature(slug: string, ids: string[], porSprint: number): void {
  mkdirSync(ruta(".valmen", "features", slug, "spec", "x"), { recursive: true });
  const lineas = [`feature: ${slug}`, "sprints:"];
  for (let i = 0; i < ids.length; i += porSprint) {
    lineas.push(`  - id: S${i / porSprint + 1}`, "    goal: Meta", "    tickets:");
    for (const id of ids.slice(i, i + porSprint)) {
      lineas.push(`      - id: ${id}`, "        title: Ticket", "        depends_on: []");
    }
  }
  lineas.push("coverage:", "  - requirement: R-RELEVO-X", "    covered_by:", `      - ${ids[0]}`);
  lineas.push("gaps: []", "");
  writeFileSync(ruta(".valmen", "features", slug, "tickets.yaml"), lineas.join("\n"), "utf8");
  writeFileSync(
    ruta(".valmen", "features", slug, "feature.md"),
    `---\nschema_version: 2\nid: ${slug}\ntitle: ${slug}\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# ${slug}\n`,
    "utf8",
  );
  writeFileSync(
    ruta(".valmen", "features", slug, "spec", "x", "spec.md"),
    "### Requirement: R-RELEVO-X — El sistema DEBE relevar\n\nTexto.\n",
    "utf8",
  );
}

function escribirTicket(id: string, estado: string): void {
  writeFixtureTicket(root, { id, workflowStatus: "approved", type: "FEATURE", module: "RELEVO" });
  const archivo = ruta("tickets", "2026", id, "ticket.md");
  writeFileSync(
    archivo,
    readFileSync(archivo, "utf8").replace(/^workflow_status: .*$/m, `workflow_status: ${estado}`),
    "utf8",
  );
}

const entradaDeJornada = (ticketId: string, order: number) => ({
  ticketId,
  order,
  priority: order,
  dependsOn: [] as string[],
  start: { condition: "dependencies" as const },
  authorizationIds: [] as string[],
});

const proyecto = () => resolveAuthorizedProject({ projectId, home });

function relevo(
  flags: Record<string, string | true>,
  git: Parameters<typeof journeyRelevoCommand>[1] = {},
) {
  const antes = process.env["HOME"];
  process.env["HOME"] = home;
  try {
    return journeyRelevoCommand(
      { project: projectId, journey: JOR, ...flags },
      { topes: TOPES, concurrencia: 3, ...git },
    );
  } finally {
    if (antes === undefined) delete process.env["HOME"];
    else process.env["HOME"] = antes;
  }
}

const escribir = (flags: Record<string, string | true> = {}, deps = {}) =>
  relevo({ escribir: true, ...flags }, deps);
const leer = (flags: Record<string, string | true> = {}, deps = {}) =>
  relevo({ leer: true, ...flags }, deps);

const worktreeDeT2 = () => worktreeDelTicket(root, idDe(2));
const gitFalso = {
  git: () => ({
    worktrees: [
      { path: root, branch: "main" },
      { path: worktreeDeT2().ruta, branch: worktreeDeT2().rama },
      { path: ruta(".claude", "worktrees", "ticket-de-otro"), branch: "valmen/ticket-de-otro" },
    ],
    aviso: null,
  }),
};

const json = (n: number, jornada = JOR) =>
  JSON.parse(readFileSync(join(carpeta(jornada), `tramo-${n}.json`), "utf8")) as Record<string, any>;
const md = (n: number) => readFileSync(join(carpeta(), `tramo-${n}.md`), "utf8");
/** El texto de un apartado `## <nombre>` del md, hasta el siguiente. */
const apartado = (texto: string, nombre: string): string => {
  const desde = texto.indexOf(`## ${nombre}\n`);
  expect(desde, nombre).toBeGreaterThanOrEqual(0);
  const resto = texto.slice(desde + 3);
  const hasta = resto.indexOf("\n## ");
  return hasta < 0 ? resto : resto.slice(0, hasta);
};
const tramosEscritos = (jornada = JOR): string[] =>
  existsSync(carpeta(jornada))
    ? readdirSync(carpeta(jornada)).filter((n) => /^tramo-\d+\.(json|md)$/.test(n))
    : [];

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "valmen-relevo-"));
  root = join(home, "proyecto");
  mkdirSync(join(home, ".valmen"), { recursive: true });
  mkdirSync(ruta(".valmen", "memory"), { recursive: true });
  writeFileSync(
    join(home, ".valmen", "bindings.local.yaml"),
    `schema-version: 1\nmachine-id: qa\nprojects:\n  ${projectId}:\n    root: ${root}\n`,
  );
  writeFileSync(ruta(".valmen", "config.yaml"), `project-id: ${projectId}\n`, "utf8");

  escribirFeature(SLUG, IDS, 2);
  escribirFeature(OTRA, [AJENO], 1);
  // Se crean válidos; el estado de cada uno se fija después de registrar la decisión del agente,
  // que revalida el registro entero.
  for (const id of [...IDS, AJENO]) escribirTicket(id, "approved");
  writeFixtureTicket(root, { id: idDe(4), workflowStatus: "planned", type: "FEATURE", module: "RELEVO" });

  const aprobado = "2026-11-29T10:00:00.000Z";
  createJourney(proyecto(), {
    revisionId: "rev-1",
    journeyId: JOR,
    occurredAt: aprobado,
    tickets: IDS.slice(0, 4).map((id, i) => entradaDeJornada(id, i + 1)),
  });
  createJourney(proyecto(), {
    revisionId: "rev-2",
    journeyId: JOR_MIXTA,
    occurredAt: aprobado,
    tickets: [entradaDeJornada(idDe(1), 1), entradaDeJornada(AJENO, 2)],
  });

  const paths = { root, ticketsDir: "tickets" };
  const d = grantDelegation({ paths, feature: SLUG, quote: FRASE_DEL_PO, actor: "Juan" });
  delegacion = d.id;
  appendDelegationEvent(root, d.id, {
    kind: "decision",
    ticketId: idDe(2),
    detail: FRASE_DE_DECISION,
  });
  appendDelegationEvent(root, d.id, {
    kind: "stop",
    ticketId: idDe(3),
    detail: "El plan toca despliegue",
  });
  registrarDecisionDelAgente({
    paths,
    ticketId: idDe(4),
    pregunta: "¿Qué formato lleva el relevo?",
    eleccion: "JSON más md",
    alternativas: ["solo md"],
    criterio: "el siguiente tramo lo lee una máquina",
    fuente: "tickets/x:1",
    reversion: "quitar el JSON",
    now: () => new Date("2026-11-29T11:00:00.000Z"),
  });
  const estados = ["closed", "awaiting_user_tests", "blocked", "planned"];
  IDS.slice(0, 3).forEach((id, i) => escribirTicket(id, estados[i] as string));
  escribirTicket(AJENO, "planned");
  writeFileSync(
    ruta(".valmen", "memory", "aprendizajes.md"),
    [
      "# Aprendizajes",
      "",
      "### [AP-900] Una lección del tramo",
      "",
      "- **Fecha:** 2026-11-29",
      "- **Estado:** pendiente",
      `- **Tickets:** ${idDe(2)}`,
      "",
      "El cuerpo.",
      "",
      "### [AP-901] Una lección vieja",
      "",
      "- **Fecha:** 2026-11-01",
      "- **Estado:** pendiente",
      "",
      "Otra.",
      "",
    ].join("\n"),
    "utf8",
  );
});

afterEach(() => rmSync(home, { recursive: true, force: true }));

describe("--escribir deja el estado del tramo (R-RELEVO-001)", () => {
  it("C1: el JSON agrupa cada ticket en cerrados, entregados, bloqueados y pendientes", () => {
    const r = escribir({}, gitFalso);
    expect(r.exitCode, r.stderr).toBe(0);
    const estado = json(1);
    expect(estado.tramo).toBe(1);
    expect(estado.feature).toBe(SLUG);
    expect(estado.tickets.cerrados).toEqual([idDe(1)]);
    expect(estado.tickets.entregados).toEqual([{ id: idDe(2), estado: "awaiting_user_tests" }]);
    expect(estado.tickets.bloqueados).toEqual([idDe(3)]);
    expect(estado.tickets.pendientes).toEqual([{ id: idDe(4), estado: "planned" }]);
  });

  it("C2: el md lista los mismos grupos que el JSON", () => {
    escribir({}, gitFalso);
    const texto = md(1);
    for (const [nombre, id] of [
      ["Cerrados", idDe(1)],
      ["Entregados", idDe(2)],
      ["Bloqueados", idDe(3)],
      ["Pendientes", idDe(4)],
    ] as const) {
      expect(apartado(texto, nombre)).toContain(id);
    }
  });

  it("C3: el JSON trae cada worktree vivo de un ticket de la jornada con su ruta y su rama", () => {
    escribir({}, gitFalso);
    expect(json(1).worktrees).toEqual([
      { ticketId: idDe(2), ruta: worktreeDeT2().ruta, rama: worktreeDeT2().rama },
    ]);
  });

  it("C4: el JSON trae las decisiones del PO con su frase literal", () => {
    escribir({}, gitFalso);
    const frases = (json(1).decisionesDelPo as { frase: string }[]).map((d) => d.frase);
    expect(frases).toContain(FRASE_DEL_PO);
    expect(frases).toContain(FRASE_DE_DECISION);
  });

  it("C5 y C6: decisiones del agente y lecciones solo las de la ventana del tramo (D-003)", () => {
    escribir({}, gitFalso);
    const estado = json(1);
    expect(estado.decisionesDelAgente.map((d: { id: string }) => d.id)).toEqual(["D-001"]);
    expect(estado.decisionesDelAgente[0].ticketId).toBe(idDe(4));
    expect(estado.lecciones.map((l: { id: string }) => l.id)).toEqual(["AP-900"]);
    // Tramo 2: la ventana arranca en el escritoEn del tramo 1, posterior a todo lo anterior.
    escribir({ tramo: "1" }, { ...gitFalso, ahora: () => new Date("2026-11-30T00:00:00.000Z") });
    escribir({ tramo: "2" }, gitFalso);
    expect(json(2).decisionesDelAgente).toEqual([]);
    expect(json(2).lecciones.map((l: { id: string }) => l.id)).toEqual([]);
  });

  it("C7: los pendientes del PO son planned sin aprobar, paradas y lo del agente sin ratificar (D-004)", () => {
    escribir({}, gitFalso);
    const pendientes = json(1).pendientesDelPo as { tipo: string; ticketId: string }[];
    expect(pendientes).toContainEqual(expect.objectContaining({ tipo: "plan-sin-aprobar", ticketId: idDe(4) }));
    expect(pendientes).toContainEqual(expect.objectContaining({ tipo: "parada", ticketId: idDe(3) }));
    expect(pendientes).toContainEqual(expect.objectContaining({ tipo: "sin-ratificar", ticketId: idDe(4) }));
  });

  it("un fallo de git no falla el relevo: lista vacía y el aviso en el JSON", () => {
    const r = escribir({}, { git: () => ({ worktrees: [], aviso: "git no responde" }) });
    expect(r.exitCode, r.stderr).toBe(0);
    expect(json(1).worktrees).toEqual([]);
    expect(json(1).avisoWorktrees).toBe("git no responde");
  });
});

describe("--escribir reescribe el mismo tramo (R-RELEVO-002)", () => {
  it("C8: la segunda escritura deja solo el estado nuevo, sin apéndices por fecha", () => {
    escribir({}, gitFalso);
    escribirTicket(idDe(4), "closed");
    const r = escribir({}, gitFalso);
    expect(r.exitCode, r.stderr).toBe(0);
    const texto = md(1);
    expect(json(1).tickets.pendientes).toEqual([]);
    expect(json(1).tickets.cerrados).toEqual([idDe(1), idDe(4)]);
    expect(apartado(texto, "Cerrados")).toContain(idDe(4));
    expect(apartado(texto, "Pendientes")).not.toContain(idDe(4));
    expect(texto.match(/^# /gm)?.length).toBe(1);
    expect(texto).not.toMatch(/Actualización|Anexado/);
    expect(tramosEscritos().sort()).toEqual(["tramo-1.json", "tramo-1.md"]);
  });

  it("C9: sin --tramo escribe el último tramo escrito o el 1; con --tramo, ese", () => {
    escribir({}, gitFalso);
    escribir({ tramo: "3" }, gitFalso);
    expect(tramosEscritos().sort()).toEqual(["tramo-1.json", "tramo-1.md", "tramo-3.json", "tramo-3.md"]);
    const antes = json(3).escritoEn;
    const r = escribir({}, { ...gitFalso, ahora: () => new Date("2030-01-01T00:00:00.000Z") });
    expect(r.exitCode, r.stderr).toBe(0);
    expect(json(3).escritoEn).not.toBe(antes);
    expect(json(3).escritoEn).toBe("2030-01-01T00:00:00.000Z");
    expect(tramosEscritos().length).toBe(4);
  });

  it.each(["abc", "0", "-1", "1.5"])("--tramo %s sale con el código de esquema", (valor) => {
    expect(escribir({ tramo: valor }, gitFalso).exitCode).toBe(EXIT_SCHEMA);
  });

  it("exige exactamente una de --escribir y --leer", () => {
    expect(relevo({}).exitCode).toBe(EXIT_SCHEMA);
    expect(relevo({ escribir: true, leer: true }).exitCode).toBe(EXIT_SCHEMA);
  });
});

describe("--leer arma el brief del tramo siguiente (R-RELEVO-003)", () => {
  it("C10: con el tramo 1 escrito y un plan de 4 tramos, el brief es el del tramo 2 con sus tickets", () => {
    escribir({}, gitFalso);
    const r = leer({}, gitFalso);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(json(1).plan.tramos).toHaveLength(4);
    expect(r.stdout).toMatch(/Tramo 2/);
    expect(r.stdout).toContain(idDe(3));
    expect(r.stdout).toContain(idDe(4));
    expect(r.stdout).not.toContain(idDe(5));
  });

  it("C10: el número del tramo no se corre cuando cierran tickets del tramo 1 (D-001)", () => {
    escribir({}, gitFalso);
    escribirTicket(idDe(2), "closed");
    const r = leer({}, gitFalso);
    expect(r.stdout).toMatch(/Tramo 2/);
    expect(r.stdout).toContain(idDe(3));
  });

  it("C10: el brief deja fuera los tickets del tramo siguiente que ya cerraron", () => {
    escribir({}, gitFalso);
    escribirTicket(idDe(3), "closed");
    const r = leer({}, gitFalso);
    expect(r.stdout).not.toContain(`- ${idDe(3)}`);
    expect(r.stdout).toContain(idDe(4));
  });

  it("C11: trae lo heredado: pendientes del PO, worktrees vivos y lecciones", () => {
    escribir({}, gitFalso);
    const { stdout } = leer({}, gitFalso);
    expect(stdout).toMatch(/Pendientes del PO/);
    expect(stdout).toContain("El plan toca despliegue");
    expect(stdout).toMatch(/Worktrees vivos/);
    expect(stdout).toContain(worktreeDeT2().rama);
    expect(stdout).toMatch(/Lecciones/);
    expect(stdout).toContain("AP-900");
  });

  it("C12: trae los comandos con que arranca el tramo siguiente", () => {
    escribir({}, gitFalso);
    const { stdout } = leer({}, gitFalso);
    expect(stdout).toContain(`valmen delegation status --delegation ${delegacion}`);
    expect(stdout).toContain(`valmen resume --id ${idDe(2)}`);
    expect(stdout).toContain(`valmen journey next --journey ${JOR} --wave`);
    expect(stdout).toContain(`valmen journey brief --id ${idDe(3)}`);
  });

  it("C13: sin tramo siguiente sale con 0 diciendo que no hay tramo siguiente", () => {
    escribir({ tramo: "4" }, gitFalso);
    const r = leer({}, gitFalso);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/no hay tramo siguiente/i);
  });

  it("C15: sin ningún tramo escrito falla pidiendo correr antes --escribir", () => {
    const r = leer({}, gitFalso);
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toContain("--escribir");
    expect(tramosEscritos()).toEqual([]);
  });
});

describe("una jornada con tickets de dos features (D-005, D-006)", () => {
  it.each([
    ["--escribir", { escribir: true } as const],
    ["--leer", { leer: true } as const],
  ])("C14: %s sale con 6 nombrando las dos features y sus tickets, sin escribir tramos", (_b, flags) => {
    const r = relevo({ journey: JOR_MIXTA, ...flags }, gitFalso);
    expect(r.exitCode).toBe(EXIT_AMBIGUOUS);
    expect(r.exitCode).toBe(6);
    expect(r.stderr).toContain(`${OTRA} (${AJENO})`);
    expect(r.stderr).toContain(`${SLUG} (${idDe(1)})`);
    expect(tramosEscritos(JOR_MIXTA)).toEqual([]);
  });

  it("C14: --leer también falla si la jornada cambió de feature después de escribir el tramo", () => {
    escribir({}, gitFalso);
    // Se guarda un tramo de otra feature en una jornada que hoy es de `grande`.
    const guardado = json(1);
    writeFileSync(
      join(carpeta(), "tramo-1.json"),
      JSON.stringify({ ...guardado, feature: OTRA }),
      "utf8",
    );
    const r = leer({}, gitFalso);
    expect(r.exitCode).toBe(6);
    expect(r.stderr).toContain(SLUG);
    expect(r.stderr).toContain(OTRA);
  });
});
