/**
 * `journey relevo --escribir --transcript/--session-id` registra el consumo del orquestador del
 * tramo y `journey report` lo muestra (FEATURE-ENGINE-CONSUMO-ORQUESTADOR-TRAMO-20261129,
 * R-CONS-001 y R-CONS-002). Mismo proyecto de prueba que `journey-relevo.test.ts`, con un `home`
 * que trae la transcripción de la sesión madre.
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
import { EXIT_SCHEMA } from "../packages/core/src/index.js";
import {
  appendDelegationEvent,
  armarReporteDeJornada,
  consumoDeOrquestador,
  createJourney,
  grantDelegation,
  registrarDecisionDelAgente,
  renderReporteDeJornada,
  resolveAuthorizedProject,
  worktreeDelTicket,
} from "../packages/engine/src/index.js";
import { mensajeDelAsistente } from "./helpers/claude.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const projectId = "relevo-lab";
const SLUG = "grande";
const OTRA = "otra";
const JOR = "JOR-20261129";
const JOR_MIXTA = "JOR-20261130";
const idDe = (n: number): string =>
  `FEATURE-RELEVO-N${String(n).padStart(3, "0")}-20261129`;
const IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(idDe);
const AJENO = "FEATURE-RELEVO-OTRA-20261129";
const FRASE_DEL_PO =
  "Ejecuta la feature grande de corrido y para en lo que decida una persona";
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
  lineas.push(
    "coverage:",
    "  - requirement: R-RELEVO-X",
    "    covered_by:",
    `      - ${ids[0]}`,
  );
  lineas.push("gaps: []", "");
  writeFileSync(
    ruta(".valmen", "features", slug, "tickets.yaml"),
    lineas.join("\n"),
    "utf8",
  );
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
  writeFixtureTicket(root, {
    id,
    workflowStatus: "approved",
    type: "FEATURE",
    module: "RELEVO",
  });
  const archivo = ruta("tickets", "2026", id, "ticket.md");
  writeFileSync(
    archivo,
    readFileSync(archivo, "utf8").replace(
      /^workflow_status: .*$/m,
      `workflow_status: ${estado}`,
    ),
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
      {
        path: ruta(".claude", "worktrees", "ticket-de-otro"),
        branch: "valmen/ticket-de-otro",
      },
    ],
    aviso: null,
  }),
};

const json = (n: number, jornada = JOR) =>
  JSON.parse(readFileSync(join(carpeta(jornada), `tramo-${n}.json`), "utf8")) as Record<
    string,
    any
  >;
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
  writeFixtureTicket(root, {
    id: idDe(4),
    workflowStatus: "planned",
    type: "FEATURE",
    module: "RELEVO",
  });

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

const MADRE = "madre-0001";
const MADRE_2 = "madre-0002";
/** Lo que suman las dos transcripciones de prueba: un mensaje repetido por `message.id` cuenta una vez. */
const NUMEROS = { input: 110, output: 120, cacheRead: 700, cacheWrite: 20 };

function transcripcion(id: string, extra = false): string {
  const lineas = [
    ...mensajeDelAsistente({
      id: "m1",
      modelo: "claude-sonnet-5-5",
      uso: { input: 100, creacion: 20, lectura: 300, salida: 50 },
      bloques: [
        { tipo: "texto", texto: "a" },
        { tipo: "texto", texto: "b" },
      ],
    }),
    ...mensajeDelAsistente({
      id: "m2",
      modelo: "claude-opus-5-5",
      uso: { input: 10, creacion: 0, lectura: 400, salida: 70 },
      bloques: [{ tipo: "texto", texto: "c" }],
    }),
    ...(extra
      ? mensajeDelAsistente({
          id: "m3",
          modelo: "claude-opus-5-5",
          uso: { input: 5, creacion: 0, lectura: 0, salida: 5 },
          bloques: [{ tipo: "texto", texto: "d" }],
        })
      : []),
  ];
  const archivo = join(home, ".claude", "projects", "proyecto-x", `${id}.jsonl`);
  mkdirSync(join(home, ".claude", "projects", "proyecto-x"), { recursive: true });
  writeFileSync(archivo, `${lineas.join("\n")}\n`, "utf8");
  return archivo;
}

const consumoJsonl = (): string => join(root, ".valmen", "journeys", "consumo.jsonl");
const eventos = () => consumoDeOrquestador(proyecto(), JOR);
/** Escribe a mano una entrada con números en el `## Consumo de IA` del ticket. */
function cargarConsumo(id: string, total: string): void {
  const archivo = ruta("tickets", "2026", id, "ticket.md");
  const entrada = {
    kind: "ai-usage",
    date: "2026-11-29",
    session_reference: `sesion-${id}`,
    model: "anthropic/claude-sonnet-5-5",
    reasoning_effort: null,
    notes: "x",
    input_tokens: 10,
    output_tokens: 5,
    total_tokens: Number(total),
    estimated_cost_usd: 0.1,
    source: `claude:sesion-${id}`,
    confidence: "high",
    id: "CONSUMO-001",
  };
  writeFileSync(
    archivo,
    readFileSync(archivo, "utf8").replace(
      /(## Consumo de IA\n\n```json\n)([\s\S]*?)(\n```)/,
      (_t, abre: string, _c: string, cierra: string) =>
        `${abre}${JSON.stringify([entrada], null, 2)}${cierra}`,
    ),
    "utf8",
  );
}

const hashDeTickets = (): string =>
  IDS.slice(0, 4)
    .map((id) => readFileSync(ruta("tickets", "2026", id, "ticket.md"), "utf8"))
    .join("\u0000");

describe("el consumo del orquestador al cerrar el tramo (R-CONS-001)", () => {
  it("C1/C2/C3: --transcript anexa contadores, modelo principal y la ruta como fuente", () => {
    const archivo = transcripcion(MADRE);
    const r = escribir({ transcript: archivo }, gitFalso);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(r.stdout).toContain("Consumo del orquestador del tramo 1");
    const [e, ...resto] = eventos();
    expect(resto).toHaveLength(0);
    expect(e).toMatchObject({ tramo: 1, journeyId: JOR, ...NUMEROS });
    expect(e?.model).toBe("claude-opus-5-5");
    expect(e?.source).toBe(archivo);
    expect(e?.sessionReference).toBe(MADRE);
  });

  it("C4: --session-id busca <home>/.claude/projects/<proyecto>/<id>.jsonl", () => {
    transcripcion(MADRE);
    const r = escribir({ "session-id": MADRE }, { ...gitFalso, home });
    expect(r.exitCode, r.stderr).toBe(0);
    expect(eventos()[0]).toMatchObject({ sessionReference: MADRE, ...NUMEROS });
  });

  it("C5: --session-id sin transcripción deja el evento sin contadores y con fuente manual", () => {
    const r = escribir({ "session-id": "madre-sin-archivo" }, { ...gitFalso, home });
    expect(r.exitCode, r.stderr).toBe(0);
    const e = eventos()[0];
    expect(e?.input).toBeNull();
    expect(e?.source.startsWith("manual:")).toBe(true);
    expect(e?.sessionReference).toBe("madre-sin-archivo");
  });

  it("C6: --transcript con la forma de un subagente falla sin escribir el tramo", () => {
    const sub = join(
      home,
      ".claude",
      "projects",
      "p",
      MADRE,
      "subagents",
      "agent-abc.jsonl",
    );
    mkdirSync(join(sub, ".."), { recursive: true });
    writeFileSync(sub, "", "utf8");
    const r = escribir({ transcript: sub }, gitFalso);
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toContain("subagente");
    expect(tramosEscritos()).toEqual([]);
    expect(existsSync(consumoJsonl())).toBe(false);
  });

  it("C7: --transcript con una ruta inexistente falla sin escribir el tramo", () => {
    const r = escribir({ transcript: join(home, "no-existe", `${MADRE}.jsonl`) }, gitFalso);
    expect(r.exitCode).not.toBe(0);
    expect(tramosEscritos()).toEqual([]);
    expect(existsSync(consumoJsonl())).toBe(false);
  });

  it("C8: --transcript junto con --session-id sale con el código de esquema", () => {
    const archivo = transcripcion(MADRE);
    const r = escribir({ transcript: archivo, "session-id": MADRE }, gitFalso);
    expect(r.exitCode).toBe(EXIT_SCHEMA);
    expect(tramosEscritos()).toEqual([]);
    expect(leer({ "session-id": MADRE }, gitFalso).exitCode).toBe(EXIT_SCHEMA);
  });

  it("C9: escribir dos veces el mismo tramo con la misma transcripción deja una línea", () => {
    const archivo = transcripcion(MADRE);
    expect(escribir({ transcript: archivo }, gitFalso).exitCode).toBe(0);
    const segunda = escribir({ transcript: archivo }, gitFalso);
    expect(segunda.exitCode, segunda.stderr).toBe(0);
    expect(readFileSync(consumoJsonl(), "utf8").trim().split("\n")).toHaveLength(1);
  });

  it("C10: con la transcripción crecida sale con 0 avisando que el tramo ya tiene su medición", () => {
    expect(escribir({ transcript: transcripcion(MADRE) }, gitFalso).exitCode).toBe(0);
    const r = escribir({ transcript: transcripcion(MADRE, true) }, gitFalso);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(r.stdout).toContain("ya tiene su medición");
    expect(readFileSync(consumoJsonl(), "utf8").trim().split("\n")).toHaveLength(1);
    expect(eventos()[0]).toMatchObject(NUMEROS);
  });

  it("C11: los ticket.md de la jornada conservan sus bytes", () => {
    const antes = hashDeTickets();
    expect(escribir({ transcript: transcripcion(MADRE) }, gitFalso).exitCode).toBe(0);
    expect(hashDeTickets()).toBe(antes);
  });

  it("C14: sin las banderas nuevas no se crea el archivo de consumo", () => {
    const r = escribir({}, gitFalso);
    expect(r.exitCode, r.stderr).toBe(0);
    expect(r.stdout).not.toContain("Consumo del orquestador");
    expect(existsSync(consumoJsonl())).toBe(false);
    expect(readdirSync(carpeta())).toContain("tramo-1.json");
  });
});

describe("journey report: «7. Consumo del orquestador» (R-CONS-002)", () => {
  const texto = (): string =>
    renderReporteDeJornada(armarReporteDeJornada({ project: proyecto(), journeyId: JOR }));
  const seccion7 = (): string => {
    const t = texto();
    const i = t.indexOf("7. Consumo del orquestador");
    expect(i).toBeGreaterThan(-1);
    return t.slice(i);
  };

  it("C12: una línea de consumo por tramo medido", () => {
    expect(
      escribir({ transcript: transcripcion(MADRE), tramo: "1" }, gitFalso).exitCode,
    ).toBe(0);
    expect(
      escribir({ transcript: transcripcion(MADRE_2, true), tramo: "2" }, gitFalso).exitCode,
    ).toBe(0);
    const s = seccion7();
    expect(s).toMatch(
      /- tramo 1 · claude-opus-5-5: entrada 110, salida 120, lectura de caché 700, escritura de caché 20/,
    );
    expect(s).toMatch(/- tramo 2 · claude-opus-5-5: entrada 115, salida 125/);
    expect(s.match(/^- tramo \d/gm)).toHaveLength(2);
  });

  it("C13: los tickets van en una línea aparte que no suma al orquestador", () => {
    for (const [id, total] of [
      [idDe(3), "1000"],
      [idDe(4), "2000"],
    ] as const) {
      cargarConsumo(id, total);
    }
    expect(escribir({ transcript: transcripcion(MADRE) }, gitFalso).exitCode).toBe(0);
    const s = seccion7();
    expect(s).toContain(
      "- tickets de la jornada (aparte, sin el orquestador): 3000 tokens en 2 entradas",
    );
    expect(s).toContain("entrada 110");
    expect(s).not.toContain("3950");
  });

  it("sin eventos la sección dice «sin dato»", () => {
    expect(seccion7()).toContain("- sin dato");
  });
});
