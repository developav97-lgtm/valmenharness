/**
 * La autorización de QA acotada a la corrida (R-QAC-001, R-QAC-002, R-QAC-003).
 *
 * `valmen delegation grant` anexa una autorización v2 ligada a la `DEL-…`: cubre solo los tickets
 * de esa delegación y vence con ella. Se afirma lo observable: el renglón, su estado, lo que cubre
 * y lo que no, y que ni el MCP ni `qa-authorize create` puedan crearla.
 */
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { qaAuthorizeCommand } from "../packages/cli/src/commands.js";
import { type DelegationDeps, runDelegation } from "../packages/cli/src/delegation.js";
import {
  appendDelegationEvent,
  autorizacionQueCubre,
  crearAutorizacion,
  finishDelegation,
  readDelegation,
  leerAutorizaciones,
  qaAuthorizationsPath,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { callTool } from "../packages/mcp/src/tools.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const A = "BUGFIX-POS-UNO-20261129";
const B = "BUGFIX-POS-DOS-20261129";
const AJENO = "BUGFIX-POS-AJENO-20261129";
const PALABRAS = "Corre estos dos tickets y cierra su QA por agente";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const DEPS = {} as DelegationDeps;

function registro(): Record<string, unknown>[] {
  try {
    return readFileSync(qaAuthorizationsPath(lab), "utf8")
      .split("\n")
      .filter((l) => l.trim() !== "")
      .map((l) => JSON.parse(l) as Record<string, unknown>);
  } catch {
    return [];
  }
}

async function grant(): Promise<string> {
  const r = await runDelegation(
    PATHS(),
    ["grant"],
    { tickets: `${A},${B}`, quote: PALABRAS, actor: "Juan Andrade" },
    DEPS,
  );
  expect(r.exitCode).toBe(0);
  return /DEL-\d{8}-\d{3}/.exec(r.stdout)?.[0] as string;
}

const cubre = (
  id: string,
  extra: Partial<Parameters<typeof autorizacionQueCubre>[1]> = {},
) =>
  autorizacionQueCubre(
    lab,
    {
      type: "BUGFIX",
      module: "pos",
      riskLevel: "low",
      id,
      riesgoReal: "normal",
      impactos: [],
      ...extra,
    },
    new Date(Date.now() + 1000),
  );

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-qacorrida-"));
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  // La persona declara el opt-in de la autorización de corrida (POINT-001).
  writeFileSync(
    join(lab, ".valmen", "config.yaml"),
    "name: Demo\nqa-run-authorization: true\n",
    "utf8",
  );
  for (const id of [A, B, AJENO])
    writeFixtureTicket(lab, { id, workflowStatus: "approved", type: "BUGFIX", module: "POS" });
  delete process.env["VALMEN_UNATTENDED"];
});

afterEach(() => {
  delete process.env["VALMEN_UNATTENDED"];
  rmSync(lab, { recursive: true, force: true });
});

describe("grant crea la autorización de la corrida", () => {
  it("grant crea la autorización de la corrida (R-QAC-001)", async () => {
    const del = await grant();
    const [a] = registro();
    expect(a).toMatchObject({
      kind: "qa-authorization-created",
      version: 2,
      delegation: del,
      source: "delegacion",
      actor: "Juan Andrade",
      quote: PALABRAS,
      modules: [],
      maxRisk: "normal",
    });
    expect(leerAutorizaciones(lab)[0]?.estado).toBe("vigente");
  });

  it("alcance de la autorización de la corrida (R-QAC-001)", async () => {
    await grant();
    expect(registro()[0]?.["tickets"]).toEqual([A, B]);
  });

  it("vigencia de respaldo a 30 días (R-QAC-001)", async () => {
    await grant();
    const a = registro()[0] as { validFrom: string; validUntil: string };
    expect(Date.parse(a.validUntil) - Date.parse(a.validFrom)).toBe(30 * 86_400_000);
  });

  it("hash v2: editar tickets a mano la deja revocada (R-QAC-001)", async () => {
    await grant();
    const ruta = qaAuthorizationsPath(lab);
    const editado = readFileSync(ruta, "utf8").replace(`"${B}"`, `"${AJENO}"`);
    writeFileSync(ruta, editado, "utf8");
    expect(leerAutorizaciones(lab)[0]?.estado).toBe("revocada");
  });

  it("list muestra la delegación de la autorización (R-QAC-001)", async () => {
    const del = await grant();
    const r = qaAuthorizeCommand(lab, "list", {}, { ahora: new Date() });
    expect(r.stdout).toContain(`corrida ${del}`);
  });
});

describe("la autorización de la corrida no se crea por otro canal", () => {
  it("create rechaza la fuente delegacion aunque la configuración la liste (R-QAC-002)", () => {
    writeFileSync(
      join(lab, ".valmen", "config.yaml"),
      "name: Demo\nqa-run-authorization: true\nqa-authorization-sources:\n  - cli\n  - delegacion\n",
      "utf8",
    );
    expect(() =>
      crearAutorizacion({
        root: lab,
        actor: "Juan",
        quote: "frase",
        types: ["BUGFIX"],
        modules: ["pos"],
        maxRisk: "normal",
        dailyQuota: 1,
        validDays: 30,
        source: "delegacion",
        env: {},
      }),
    ).toThrow(/delegacion/);
    expect(registro()).toEqual([]);
  });

  it("grant desatendido registra la delegación sin crear autorización (R-QAC-002)", async () => {
    process.env["VALMEN_UNATTENDED"] = "1";
    const r = await runDelegation(
      PATHS(),
      ["grant"],
      { tickets: `${A},${B}`, quote: PALABRAS },
      DEPS,
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/DEL-\d{8}-001/);
    expect(r.stdout).toMatch(/desatendida/);
    expect(registro()).toEqual([]);
  });

  it("delegar_corrida no crea autorización y dice cómo habilitarla (R-QAC-002)", async () => {
    const r = await callTool({ paths: PATHS() }, "delegar_corrida", {
      tickets: [A, B],
      palabras: PALABRAS,
    });
    expect(r.isError).toBe(false);
    expect(r.text).toMatch(/DEL-\d{8}-001/);
    expect(r.text).toContain("valmen delegation grant");
    expect(registro()).toEqual([]);
  });
});

describe("la autorización de la corrida vence con ella", () => {
  it("vence al terminar la delegación (R-QAC-003)", async () => {
    const del = await grant();
    expect(leerAutorizaciones(lab, new Date())[0]?.estado).toBe("vigente");
    finishDelegation(PATHS(), readDelegation(lab, del)!, new Date());
    expect(leerAutorizaciones(lab, new Date(Date.now() + 1000))[0]?.estado).toBe("vencida");
  });

  it("una delegación inexistente deja la autorización vencida; un renglón v1 sigue vigente (R-QAC-003)", async () => {
    const del = await grant();
    rmSync(join(lab, ".valmen", "delegations", `${del}.jsonl`));
    crearAutorizacion({
      root: lab,
      actor: "Juan",
      quote: "frase",
      types: ["BUGFIX"],
      modules: ["pos"],
      maxRisk: "normal",
      dailyQuota: 1,
      validDays: 30,
      source: "cli",
      env: {},
    });
    const estados = leerAutorizaciones(lab).map((a) => `${a.version}:${a.estado}`);
    expect(estados).toEqual(["2:vencida", "1:vigente"]);
  });

  it("revoke sobre la autorización de la corrida la revoca antes de terminar (R-QAC-003)", async () => {
    await grant();
    const id = leerAutorizaciones(lab)[0]?.id as string;
    const r = qaAuthorizeCommand(
      lab,
      "revoke",
      { id, actor: "Juan", reason: "ya no" },
      { env: {}, ahora: new Date() },
    );
    expect(r.exitCode).toBe(0);
    expect(leerAutorizaciones(lab, new Date(Date.now() + 1000))[0]?.estado).toBe("revocada");
  });
});

describe("lo que cubre la autorización de la corrida", () => {
  it("cubre un ticket de la delegación normal y sin impactos (R-QAC-002)", async () => {
    await grant();
    expect(cubre(A)?.version).toBe(2);
  });

  it.each([
    ["no cubre un ticket con impactos", { impactos: ["sync_impact"] }],
    ["no cubre riesgo alto", { riesgoReal: "high" }],
    ["no cubre SECURITY", { type: "SECURITY" }],
    ["no cubre un ticket ajeno a la delegación", { id: AJENO }],
  ] as const)("%s (R-QAC-002)", async (_nombre, extra) => {
    await grant();
    expect(cubre(A)).not.toBeNull();
    expect(cubre("id" in extra ? extra.id : A, extra)).toBeNull();
  });
});


describe("los puntos de la revisión final (E-002)", () => {
  it("grant sin qa-run-authorization registra la delegación sin autorización y nombra la clave (POINT-001)", async () => {
    writeFileSync(join(lab, ".valmen", "config.yaml"), "name: Demo\n", "utf8");
    const r = await runDelegation(
      PATHS(),
      ["grant"],
      { tickets: `${A},${B}`, quote: PALABRAS, actor: "Juan Andrade" },
      DEPS,
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/DEL-\d{8}-001/);
    expect(r.stdout).toContain("qa-run-authorization");
    expect(registro()).toEqual([]);
  });

  it("grant con qa-run-authorization en false no crea autorización (POINT-001)", async () => {
    writeFileSync(
      join(lab, ".valmen", "config.yaml"),
      "name: Demo\nqa-run-authorization: false\n",
      "utf8",
    );
    await runDelegation(PATHS(), ["grant"], { tickets: A, quote: PALABRAS }, DEPS);
    expect(registro()).toEqual([]);
  });

  it("una v2 vigente tiene prioridad sobre una v1 anterior que también cubre (POINT-002)", async () => {
    crearAutorizacion({
      root: lab,
      actor: "Juan",
      quote: "frase",
      types: ["BUGFIX"],
      modules: ["pos"],
      maxRisk: "normal",
      dailyQuota: 1,
      validDays: 30,
      source: "cli",
      env: {},
    });
    await grant();
    expect(leerAutorizaciones(lab)[0]?.version).toBe(1);
    expect(cubre(A)?.version).toBe(2);
    expect(cubre(AJENO)?.version).toBe(1);
  });

  it("un stop de la delegación deja la v2 vencida (POINT-003)", async () => {
    const del = await grant();
    expect(leerAutorizaciones(lab)[0]?.estado).toBe("vigente");
    appendDelegationEvent(lab, del, { kind: "stop", ticketId: A, detail: "alto" });
    expect(leerAutorizaciones(lab, new Date(Date.now() + 1000))[0]?.estado).toBe("vencida");
  });

  it("una línea corrupta de la delegación deja vencida solo esa v2 (POINT-004)", async () => {
    crearAutorizacion({
      root: lab,
      actor: "Juan",
      quote: "frase",
      types: ["BUGFIX"],
      modules: ["pos"],
      maxRisk: "normal",
      dailyQuota: 1,
      validDays: 30,
      source: "cli",
      env: {},
    });
    const del = await grant();
    appendFileSync(join(lab, ".valmen", "delegations", `${del}.jsonl`), "{no es json\n", "utf8");
    const estados = leerAutorizaciones(lab).map((a) => `${a.version}:${a.estado}`);
    expect(estados).toEqual(["1:vigente", "2:vencida"]);
  });
});
