/**
 * El guion único de pruebas del PO por sprint y el registro de sus resultados en lote (C1–C17).
 *
 * Todo corre sobre un registro temporal: nada sale a la red.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { journeyTestsGuideCommand, journeyTestsResultCommand } from "../packages/cli/src/journey-guion.js";
import { EXIT_INVARIANT, EXIT_OK, EXIT_SCHEMA, parseTicket } from "../packages/core/src/index.js";
import {
  armarGuionDePruebas,
  defaultPaths,
  registrarResultadosEnLote,
  renderGuionDePruebas,
  ticketsDeLaDelegacion,
  ticketsDelSprint,
} from "../packages/engine/src/index.js";
import { pathsFor } from "../packages/mcp/src/main.js";
import { TOOLS, callTool } from "../packages/mcp/src/tools.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = (m: string, n: string) => `FEATURE-${m}-GUION-${n}-20261113`;
const T1 = ID("POS", "UNO");
const T2 = ID("POS", "DOS");
const T3 = ID("POS", "TRES");
const T4 = ID("WEB", "CUATRO");
const T5 = ID("API", "CINCO");
const SLUG = "demo";
const PASO = "`npx vitest run tests/comun.test.ts`: todas pasan.";

const contrato = (extra: string[] = []): string =>
  [
    "- Directorio: raíz del worktree.",
    `- ${PASO}`,
    "- Validación manual: abrir la pantalla y comprobar el total.",
    ...extra,
  ].join("\n");

let root: string;
const paths = () => defaultPaths(root);

function ruta(id: string): string {
  return join(root, "tickets", id.slice(-8, -4), id, "ticket.md");
}

function ticket(id: string, module: string, estado: string, pruebas: string): void {
  writeFixtureTicket(root, { id, module, workflowStatus: estado, pruebas, type: "FEATURE" });
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-guion-"));
  mkdirSync(join(root, ".valmen", "features", SLUG), { recursive: true });
  mkdirSync(join(root, ".valmen", "delegations"), { recursive: true });
  writeFileSync(join(root, ".valmen", "config.yaml"), "name: Lab\n", "utf8");
  const t = (id: string) => [`      - id: ${id}`, `        title: ${id}`, "        depends_on: []"];
  writeFileSync(
    join(root, ".valmen", "features", SLUG, "tickets.yaml"),
    [
      `feature: ${SLUG}`,
      "sprints:",
      "  - id: S1",
      "    goal: Base",
      "    tickets:",
      ...t(T1),
      ...t(T2),
      ...t(T3),
      ...t(T4),
      "  - id: S2",
      "    goal: Resto",
      "    tickets:",
      ...t(T5),
      "coverage: []",
      "gaps: []",
      "",
    ].join("\n"),
    "utf8",
  );
  // Tres tickets del mismo módulo con el mismo paso; uno de otro módulo; uno en S2.
  ticket(T1, "POS", "awaiting_user_tests", contrato());
  ticket(T2, "POS", "awaiting_user_tests", contrato());
  ticket(T3, "POS", "awaiting_user_tests", contrato());
  ticket(T4, "WEB", "in_progress", contrato());
  ticket(T5, "API", "awaiting_user_tests", contrato(["- `npx vitest run tests/api.test.ts`: pasa."]));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function guion(sprint = "S1"): string {
  const ids = ticketsDelSprint(root, SLUG, sprint);
  return renderGuionDePruebas(armarGuionDePruebas({ paths: paths(), ticketIds: ids }));
}

function delegacion(tickets: string[]): string {
  const id = "DEL-20261113-001";
  writeFileSync(
    join(root, ".valmen", "delegations", `${id}.jsonl`),
    `${JSON.stringify({ kind: "grant", id, at: "2026-11-13T10:00:00.000Z", actor: "PO", quote: "adelante", scope: { feature: null, tickets } })}\n`,
    "utf8",
  );
  return id;
}

describe("el guion de pruebas del PO", () => {
  it("C1: incluye solo los tickets del sprint que están en awaiting_user_tests", () => {
    const texto = guion("S1");
    for (const id of [T1, T2, T3]) expect(texto).toContain(id);
    expect(texto).not.toContain(T4); // del sprint, pero en in_progress
    expect(texto).not.toContain(T5); // de otro sprint
  });

  it("C2: con una delegación incluye los tickets del alcance en awaiting_user_tests", () => {
    const id = delegacion([T1, T4]);
    const ids = ticketsDeLaDelegacion(paths(), id);
    const texto = renderGuionDePruebas(armarGuionDePruebas({ paths: paths(), ticketIds: ids }));
    expect(texto).toContain(T1);
    expect(texto).not.toContain(T4);
    expect(texto).not.toContain(T2);
    expect(() => ticketsDeLaDelegacion(paths(), "DEL-20000101-999")).toThrow(/No existe la delegación/);
  });

  it("C3: agrupa los pasos bajo el module de cada ticket", () => {
    const g = armarGuionDePruebas({ paths: paths(), ticketIds: [T1, T2, T3, T5] });
    expect(g.modulos.map((m) => m.modulo).sort()).toEqual(["API", "POS"]);
    const texto = renderGuionDePruebas(g);
    expect(texto.indexOf("POS")).toBeGreaterThanOrEqual(0);
    expect(texto.indexOf("API")).toBeGreaterThanOrEqual(0);
  });

  it("C4: un paso repetido en tres tickets del mismo módulo aparece una sola vez", () => {
    const texto = guion("S1");
    expect(texto.split("npx vitest run tests/comun.test.ts").length - 1).toBe(1);
  });

  it("C5: cada paso nombra los identificadores de los tickets que lo cubren", () => {
    const g = armarGuionDePruebas({ paths: paths(), ticketIds: [T1, T2, T3] });
    const paso = g.modulos[0]?.pasos.find((p) => p.texto.includes("tests/comun.test.ts"));
    expect(paso?.tickets).toEqual([T1, T2, T3]);
    const linea = guion("S1")
      .split("\n")
      .find((l) => l.includes("tests/comun.test.ts"));
    for (const id of [T1, T2, T3]) expect(linea ?? "").toContain(id);
  });

  it("C6: un sprint sin tickets en awaiting_user_tests dice que no hay nada y sale con 0", () => {
    writeFileSync(
      ruta(T5),
      readFileSync(ruta(T5), "utf8").replace("workflow_status: awaiting_user_tests", "workflow_status: in_progress"),
      "utf8",
    );
    expect(guion("S2")).toContain("No hay nada que probar");
    const r = journeyTestsGuideCommand({ feature: SLUG, sprint: "S2" }, { paths: paths() });
    expect(r.exitCode).toBe(EXIT_OK);
    expect(r.stdout).toContain("No hay nada que probar");
    const sinArgs = journeyTestsGuideCommand({}, { paths: paths() });
    expect(sinArgs.exitCode).toBe(EXIT_SCHEMA);
  });

  it("C7: armar el guion deja los archivos de los tickets idénticos byte a byte", () => {
    const antes = [T1, T2, T3, T4, T5].map((id) => readFileSync(ruta(id), "utf8"));
    guion("S1");
    guion("S2");
    const despues = [T1, T2, T3, T4, T5].map((id) => readFileSync(ruta(id), "utf8"));
    expect(despues).toEqual(antes);
  });

  it("C8: un contrato con un secreto se omite y nombra el tipo de hallazgo, sin el valor", () => {
    // valmen:allow-secret — clave de ejemplo de la documentación pública, no un secreto.
    const secreto = "AKIAIOSFODNN7EXAMPLE";
    ticket(T3, "POS", "awaiting_user_tests", contrato([`- Clave de acceso: ${secreto}`]));
    const texto = guion("S1");
    expect(texto).not.toContain(secreto);
    expect(texto).toMatch(new RegExp(`${T3}: contrato omitido: se encontró .+; léelo en el ticket`));
    // los demás siguen en el guion
    expect(texto).toContain(T1);
  });

  it("C9: la herramienta MCP devuelve el mismo texto que el CLI para el mismo sprint", async () => {
    const cli = journeyTestsGuideCommand({ feature: SLUG, sprint: "S1" }, { paths: paths() });
    const mcp = await callTool({ paths: pathsFor(root), credentialsFile: undefined }, "guion_pruebas_po", {
      feature: SLUG,
      sprint: "S1",
    });
    expect(mcp.isError).toBe(false);
    expect(mcp.text.trim()).toBe(cli.stdout.trim());
  });

  it("C10: la herramienta guion_pruebas_po se declara de solo lectura", () => {
    const def = TOOLS.find((t) => t.name === "guion_pruebas_po");
    expect(def?.annotations?.readOnlyHint).toBe(true);
    expect(def?.annotations?.destructiveHint).toBe(false);
  });
});

describe("el registro en lote de los resultados del PO", () => {
  const lote = (entradas: unknown[], env: Record<string, string | undefined> = {}) =>
    registrarResultadosEnLote({ paths: paths(), actor: "Juan", entradas, env });
  const doc = (id: string) => parseTicket(readFileSync(ruta(id), "utf8"));

  it("C11: anota «Resultado del PO: pasaron» con la frase literal en cada ticket que pasó", () => {
    const r = lote([
      { id: T1, resultado: "pasaron", frase: "Todo bien en uno" },
      { id: T2, resultado: "pasaron", frase: "Todo bien en dos" },
    ]);
    expect(r.map((x) => x.estado)).toEqual(["registrado", "registrado"]);
    const texto = readFileSync(ruta(T1), "utf8");
    expect(texto).toContain("Resultado del PO: pasaron");
    expect(texto).toContain("«Todo bien en uno»");
  });

  it("C12: cada ticket con resultado declarado pasa a in_qa", () => {
    lote([
      { id: T1, resultado: "pasaron", frase: "ok" },
      { id: T2, resultado: "omitir", frase: "no aplica hoy" },
    ]);
    expect(doc(T1).fields.workflow_status).toBe("in_qa");
    expect(doc(T2).fields.workflow_status).toBe("in_qa");
  });

  it("C13: el ticket con fallo queda con un punto open cuyo actual es la frase del PO", () => {
    lote([{ id: T1, resultado: "fallo", frase: "El total sale en cero" }]);
    const puntos = doc(T1).blocks.Puntos ?? [];
    expect(puntos).toHaveLength(1);
    expect(puntos[0]?.["status"]).toBe("open");
    expect(puntos[0]?.["actual"]).toBe("El total sale en cero");
    expect(readFileSync(ruta(T1), "utf8")).toContain("Resultado del PO: falló");
  });

  it("C14: un ticket en awaiting_user_tests sin entrada queda sin cambios", () => {
    const antes = readFileSync(ruta(T3), "utf8");
    lote([{ id: T1, resultado: "pasaron", frase: "ok" }]);
    expect(readFileSync(ruta(T3), "utf8")).toBe(antes);
    expect(doc(T3).fields.workflow_status).toBe("awaiting_user_tests");
  });

  it("C15: una entrada sin frase sale con error sin escribir en ningún ticket", () => {
    const antes = [T1, T2].map((id) => readFileSync(ruta(id), "utf8"));
    expect(() =>
      lote([
        { id: T1, resultado: "pasaron", frase: "ok" },
        { id: T2, resultado: "pasaron", frase: "  " },
      ]),
    ).toThrow(/frase/);
    expect(() => lote([{ id: T1, resultado: "quizás", frase: "ok" }])).toThrow(/resultado/);
    expect([T1, T2].map((id) => readFileSync(ruta(id), "utf8"))).toEqual(antes);
    const cli = journeyTestsResultCommand(
      { actor: "Juan", from: join(root, "no-existe.json") },
      { paths: paths() },
    );
    expect(cli.exitCode).not.toBe(EXIT_OK);
  });

  it("C16: con VALMEN_UNATTENDED el registro en lote se niega sin escribir", () => {
    const antes = readFileSync(ruta(T1), "utf8");
    let codigo: number | undefined;
    try {
      lote([{ id: T1, resultado: "pasaron", frase: "ok" }], { VALMEN_UNATTENDED: "1" });
    } catch (e) {
      codigo = (e as { exitCode?: number }).exitCode;
    }
    expect(codigo).toBe(EXIT_INVARIANT);
    expect(readFileSync(ruta(T1), "utf8")).toBe(antes);
  });
});
