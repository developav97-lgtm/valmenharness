/**
 * El cierre de QA de la corrida: una autorización v2 cierra sin promoción y entra en la ratificación.
 *
 * Usa repositorios git de verdad y `qa-agent` de verdad, como `qa-por-politica.test.ts`.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { qaPolicyCloseCommand } from "../packages/cli/src/commands.js";
import { parsePolicyConfirmation, parseTicket } from "../packages/core/src/index.js";
import {
  appendDelegationEvent,
  appendEvent,
  armarReporteDeJornada,
  cerrarQaPorPolitica,
  correrQaAgent,
  crearAutorizacion,
  crearAutorizacionDeCorrida,
  decisionesPorRatificar,
  grantDelegation,
  ratificarDecisiones,
  renderReporteDeJornada,
  transition,
} from "../packages/engine/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";
import {
  PROYECTO_OLA,
  crearEntornoOla,
  crearJornada,
  enJornada,
  ticketEn,
} from "./helpers/ola.js";

const AHORA = new Date("2026-10-06T08:00:00.000Z");
const ID = "BUGFIX-POS-QAAGENT-20261005";
const OTRO = "BUGFIX-POS-OTRO-20261005";
const RUN = "qa-approved-by-run-authorization";
const POLITICA = "qa-approved-by-policy";
const CRITERIO =
  "- [ ] El valor corregido es el esperado.\n      <!-- test: node tests/bug.test.mjs -->";
const CONFIG = [
  "name: Demo",
  "test-commands:",
  "  - node",
  "test-timeout: 20",
  "qa-agent:",
  "  mode: close",
  "  regression-commands:",
  "    - node scripts/regresion.mjs",
  "",
].join("\n");

let root: string;
const paths = () => ({ root, ticketsDir: "tickets" });
const git = (...args: string[]): string =>
  execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], {
    cwd: root,
    encoding: "utf8",
  }).trim();
function escribir(ruta: string, contenido: string): void {
  mkdirSync(dirname(join(root, ruta)), { recursive: true });
  writeFileSync(join(root, ruta), contenido, "utf8");
}

function repo(): { base: string; delivered: string } {
  mkdirSync(root, { recursive: true });
  git("init", "-q", "-b", "main");
  escribir(".valmen/config.yaml", CONFIG);
  escribir("src/valor.txt", "viejo\n");
  escribir("scripts/regresion.mjs", "process.exit(0);\n");
  escribir("BackEnd/pos/filters.py", "class OrderFilter:\n    number = None\n");
  escribir("BackEnd/pos/tests/test_filters.py", "x = 1\n");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  const base = git("rev-parse", "HEAD");
  escribir("src/valor.txt", "nuevo\n");
  escribir(
    "tests/bug.test.mjs",
    'import { readFileSync } from "node:fs";\nprocess.exit(readFileSync("src/valor.txt", "utf8").trim() === "nuevo" ? 0 : 1);\n',
  );
  git("add", "-A");
  git("commit", "-q", "-m", "entrega");
  return { base, delivered: git("rev-parse", "HEAD") };
}

const ticket = (criterios = CRITERIO): string =>
  writeFixtureTicket(root, {
    id: ID,
    workflowStatus: "awaiting_user_tests",
    type: "BUGFIX",
    module: "POS",
    criterios,
  });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-qacorrida-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const ticketMd = () => join(root, "tickets", "2026", ID, "ticket.md");
const doc = () => parseTicket(readFileSync(ticketMd(), "utf8"));
const estado = (): string => doc().fields.workflow_status;
const cerrar = () => cerrarQaPorPolitica({ paths: paths(), ticketId: ID, ahora: AHORA });
const eventos = () =>
  ((doc().blocks.Eventos ?? []) as unknown as Record<string, unknown>[]).map((e) =>
    String(e["action"]),
  );
const sinCiclo = (): void => {
  expect(doc().blocks.QA ?? []).toHaveLength(0);
  expect(estado()).toBe("awaiting_user_tests");
  expect(eventos()).not.toContain(RUN);
  expect(eventos()).not.toContain(POLITICA);
};

/** Una corrida con su delegación, su autorización v2 y el recibo aprobado de qa-agent, sin promoción. */
function corrida(tickets: string[] = [ID]) {
  const { base, delivered } = repo();
  ticket();
  const delegacion = grantDelegation({
    paths: paths(),
    tickets,
    quote: "Delego la corrida",
    now: () => AHORA,
  });
  const a = crearAutorizacionDeCorrida({
    root,
    delegation: delegacion.id,
    tickets,
    actor: "Juan Andrade",
    quote: "Autorizo la QA de la corrida",
    ahora: AHORA,
    env: {},
  });
  const r = correrQaAgent({ paths: paths(), ticketId: ID, base, delivered, ahora: AHORA });
  expect(r.verdict, r.reasons.join("; ")).toBe("approve");
  return { a, delegacion, base, delivered };
}

describe("el cierre de la corrida", () => {
  it("cierra sin sombra ni promoción", () => {
    const { a } = corrida();
    const r = cerrar();
    expect(estado()).toBe("qa_approved");
    expect(r.porCorrida).toBe(true);
    expect(r.authorization).toEqual({ id: a.id, hash: a.hash });
  });

  it("ciclo atribuido a la autorización de la corrida", () => {
    const { a } = corrida();
    cerrar();
    const qa = doc().blocks.QA!;
    expect(qa).toHaveLength(2);
    expect(qa[1]!["result"]).toBe("approved");
    expect(parsePolicyConfirmation(qa[1]!["po_confirmation"] as string)).toEqual({
      authorizationId: a.id,
      authorizationHash: a.hash,
      receipt: ".valmen/qa/agent-receipts.jsonl:1",
    });
  });

  it("evento con autorización delegación y frase", () => {
    const { a, delegacion } = corrida();
    cerrar();
    const evs = (doc().blocks.Eventos ?? []) as unknown as Record<string, unknown>[];
    const e = evs.find((x) => x["action"] === RUN);
    expect(e).toBeDefined();
    expect(JSON.parse(String(e!["details"]))).toMatchObject({
      authorizationId: a.id,
      authorizationHash: a.hash,
      delegation: delegacion.id,
      quote: "Autorizo la QA de la corrida",
      receipt: ".valmen/qa/agent-receipts.jsonl:1",
    });
    expect(eventos()).not.toContain(POLITICA);
  });

  it("fuera de la corrida sigue en sombra", () => {
    const { base, delivered } = repo();
    ticket();
    writeFixtureTicket(root, { id: OTRO, workflowStatus: "approved", type: "BUGFIX", module: "POS" });
    const delegacion = grantDelegation({
      paths: paths(),
      tickets: [OTRO],
      quote: "Delego otra",
      now: () => AHORA,
    });
    crearAutorizacionDeCorrida({
      root,
      delegation: delegacion.id,
      tickets: [OTRO],
      actor: "Juan Andrade",
      quote: "Autorizo otra corrida",
      ahora: AHORA,
      env: {},
    });
    crearAutorizacion({
      root,
      actor: "Juan Andrade",
      quote: "Autorizo el cierre por agente",
      types: ["BUGFIX"],
      modules: ["pos"],
      maxRisk: "normal",
      dailyQuota: 5,
      validDays: 30,
      source: "cli",
      ahora: AHORA,
      env: {},
    });
    const r = correrQaAgent({ paths: paths(), ticketId: ID, base, delivered, ahora: AHORA });
    expect(r.verdict, r.reasons.join("; ")).toBe("approve");
    expect(() => cerrar()).toThrow(/en sombra/);
    sinCiclo();
  });

  it("delegación terminada vuelve a sombra", () => {
    const { delegacion } = corrida();
    appendDelegationEvent(root, delegacion.id, {
      kind: "finish",
      ticketId: delegacion.id,
      detail: "terminada",
      at: AHORA.toISOString(),
    });
    expect(() => cerrar()).toThrow(/en sombra|ya no está vigente/);
    sinCiclo();
  });

  it("no elegible no cierra", () => {
    corrida();
    ticket(
      `${CRITERIO}\n- [ ] La pantalla muestra el valor corregido al operador.\n      <!-- verify: manual -->`,
    );
    expect(() => cerrar()).toThrow(/ya no es elegible/);
    sinCiclo();
  });
});

describe("la ratificación del cierre de la corrida", () => {
  it("lista el cierre de la corrida por ratificar", () => {
    const { a, delegacion } = corrida();
    cerrar();
    const pendientes = decisionesPorRatificar(doc());
    expect(pendientes).toHaveLength(1);
    expect(pendientes[0]!.tipo).toBe("aprobacion");
    const r = pendientes[0]!.resumen;
    expect(r).toContain(a.id);
    expect(r).toContain(delegacion.id);
    expect(r).toContain(".valmen/qa/agent-receipts.jsonl:1");
    expect(r).toContain("changes_requested");
  });

  it("closed exige ratificar el cierre de la corrida", () => {
    const { a } = corrida();
    cerrar();
    // Lo demás que `closed` exige, listo: criterio marcado y un intento de cierre coherente.
    const texto = readFileSync(ticketMd(), "utf8");
    const entrada = JSON.stringify([
      {
        kind: "ticket-close",
        id: "CLOSE-001",
        date: "2026-10-06",
        technical_summary: "x",
        functional_summary: "y",
        qa_status: "approved",
        qa_waiver_reason: null,
        po_confirmation: null,
        release_impact: "unreleased: sin impacto",
      },
    ]);
    expect(texto).toContain("## Cierre\n\n```json\n[]\n```");
    writeFileSync(
      ticketMd(),
      texto
        .replace("- [ ] El valor", "- [x] El valor")
        .replace("## Cierre\n\n```json\n[]\n```", `## Cierre\n\n\`\`\`json\n${entrada}\n\`\`\``),
      "utf8",
    );
    const cerrarTicket = () =>
      transition({ paths: paths(), ticketId: ID, entity: "ticket", to: "closed", now: () => AHORA });
    expect(cerrarTicket).toThrow(/ratifique/);
    expect(cerrarTicket).toThrow(a.id);
    ratificarDecisiones({
      paths: paths(),
      ticketId: ID,
      actor: "Juan Andrade",
      quote: "Ratifico el cierre",
      source: "cli",
      env: {},
      now: () => AHORA,
    });
    expect(decisionesPorRatificar(doc())).toHaveLength(0);
    try {
      cerrarTicket();
    } catch (e) {
      expect(String((e as Error).message)).not.toMatch(/ratifique/);
    }
  });

  it("reporte de la jornada nombra los cierres", () => {
    const entorno = crearEntornoOla();
    try {
      const A = "FEATURE-JOURNEY-ALFA-20261023";
      const B = "FEATURE-JOURNEY-BETA-20261023";
      ticketEn(entorno.root, A, "qa_approved");
      ticketEn(entorno.root, B, "qa_approved");
      crearJornada(entorno, [enJornada(A, 1), enJornada(B, 2)], { journeyId: "JOR-20261023" });
      const detalle = (n: number) =>
        JSON.stringify({
          authorizationId: `QAA-20261023-00000${n}`,
          authorizationHash: `sha256:${"a".repeat(64)}`,
          delegation: "DEL-20261023-001",
          quote: "Autorizo la QA de la corrida",
          receipt: `.valmen/qa/agent-receipts.jsonl:${n}`,
        });
      appendEvent(entorno.project().paths, A, RUN, detalle(1));
      appendEvent(entorno.project().paths, B, RUN, detalle(2));
      const t = renderReporteDeJornada(
        armarReporteDeJornada({ project: entorno.project(), journeyId: "JOR-20261023" }),
      );
      expect(t).toContain(A);
      expect(t).toContain("QAA-20261023-000001");
      expect(t).toContain(B);
      expect(t).toContain("QAA-20261023-000002");
      expect(PROYECTO_OLA).toBeTruthy();
    } finally {
      entorno.limpiar();
    }
  });

  it("autorización permanente no entra en la ratificación", () => {
    const { base, delivered } = repo();
    ticket();
    mkdirSync(join(root, ".valmen", "qa"), { recursive: true });
    writeFileSync(
      join(root, ".valmen", "qa", "promotions.jsonl"),
      `${JSON.stringify({ kind: "qa-agent-promotion", actor: "Juan Andrade", quote: "Promuevo", at: AHORA.toISOString(), evidence: { total: 20, tickets: [] } })}\n`,
      "utf8",
    );
    crearAutorizacion({
      root,
      actor: "Juan Andrade",
      quote: "Autorizo el cierre por agente",
      types: ["BUGFIX"],
      modules: ["pos"],
      maxRisk: "normal",
      dailyQuota: 5,
      validDays: 30,
      source: "cli",
      ahora: AHORA,
      env: {},
    });
    const r = correrQaAgent({ paths: paths(), ticketId: ID, base, delivered, ahora: AHORA });
    expect(r.verdict, r.reasons.join("; ")).toBe("approve");
    const c = cerrar();
    expect(c.porCorrida).toBe(false);
    expect(estado()).toBe("qa_approved");
    expect(eventos()).toContain(POLITICA);
    expect(eventos()).not.toContain(RUN);
    expect(decisionesPorRatificar(doc())).toHaveLength(0);
  });

  it("aviso de ratificar en qa-policy-close", () => {
    corrida();
    // La autorización de la corrida vence a los días: el cierre corre con el reloj de la prueba.
    vi.useFakeTimers({ toFake: ["Date"], now: AHORA });
    let r: ReturnType<typeof qaPolicyCloseCommand>;
    try {
      r = qaPolicyCloseCommand(paths(), { id: ID });
    } finally {
      vi.useRealTimers();
    }
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`valmen ratify --id ${ID}`);
  });
});
