/**
 * La corrida cierra su delegación al terminar (R-CRT-002, FEATURE-ENGINE-CIERRE-DELEGACION-FIN-CORRIDA-20261101).
 *
 * Hasta ahora una delegación abría con `grant` y no tenía forma de decir que la corrida terminó:
 * `delegation status` mostraba lo mismo con la corrida a medias y con todo cerrado. Lo que se
 * afirma acá:
 *
 * 1. `valmen delegation finish` anexa al `.jsonl` un evento `finish` con los tickets cerrados y
 *    los que quedan, y dice la cuenta.
 * 2. `delegation status` (y `ver_delegacion`, que lo hereda) muestra `Estado: terminada` o
 *    `Estado: abierta`.
 * 3. Terminar dos veces la misma delegación se rechaza sin escribir.
 * 4. Las skills de la corrida mandan el paso.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type DelegationDeps,
  REAL_GIT,
  runDelegation,
} from "../packages/cli/src/delegation.js";
import { run } from "../packages/cli/src/main.js";
import { EXIT_INVARIANT, EXIT_SCHEMA } from "../packages/core/src/errors.js";
import { grantDelegation, type RegistryPaths } from "../packages/engine/src/index.js";
import { materializeFeature } from "../packages/engine/src/materialize.js";
import { callTool } from "../packages/mcp/src/tools.js";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const FEATURE = join(".valmen", "features", "kardex");
const A = "FEATURE-INVENTARIO-MODELO-20260924";
const B = "FEATURE-INVENTARIO-API-20260924";
const PALABRAS = "Corre la feature completa y decide tú según tu recomendación";
const RAIZ_REPO = join(import.meta.dirname, "..");

const GRAFO = [
  "feature: kardex",
  "sprints:",
  "  - id: S1",
  "    goal: Modelo y API",
  "    tickets:",
  `      - id: ${B}`,
  "        title: API de consulta",
  "        depends_on:",
  `          - ${A}`,
  `      - id: ${A}`,
  "        title: Modelo de datos",
  "        depends_on: []",
  "coverage:",
  "  - requirement: R-INV-001",
  "    covered_by:",
  `      - ${A}`,
  `      - ${B}`,
  "gaps: []",
  "",
].join("\n");

function ponerEstado(id: string, estado: string): void {
  const ruta = join(lab, "tickets", "2026", id, "ticket.md");
  writeFileSync(
    ruta,
    readFileSync(ruta, "utf8").replace(
      /^workflow_status: .*$/m,
      `workflow_status: ${estado}`,
    ),
    "utf8",
  );
}

/** Unas `deps` cuya compuerta no debe llamarse nunca: `finish` no corre compuertas. */
function deps(): DelegationDeps {
  return {
    runGate: async () => {
      throw new Error("delegation finish no debe correr compuertas");
    },
    decide: () => {
      throw new Error("delegation finish no debe registrar decisiones humanas");
    },
    ...REAL_GIT,
  };
}

function terminar(flags: Record<string, string | true> = {}) {
  return runDelegation(PATHS(), ["finish"], flags, deps());
}

function estado(flags: Record<string, string | true> = {}) {
  return runDelegation(PATHS(), ["status"], flags, deps());
}

function lineasDe(id: string): Record<string, unknown>[] {
  return readFileSync(join(lab, ".valmen", "delegations", `${id}.jsonl`), "utf8")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l) as Record<string, unknown>);
}

function delegar(): string {
  return grantDelegation({
    paths: PATHS(),
    feature: "kardex",
    quote: PALABRAS,
    actor: "Juan",
  }).id;
}

/** Corre el CLI con la salida capturada, sobre el laboratorio. */
async function correr(
  argv: readonly string[],
): Promise<{ codigo: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const espiaOut = vi.spyOn(process.stdout, "write").mockImplementation((c: unknown) => {
    stdout += String(c);
    return true;
  });
  const espiaErr = vi.spyOn(process.stderr, "write").mockImplementation((c: unknown) => {
    stderr += String(c);
    return true;
  });
  try {
    const codigo = await run(argv);
    return { codigo, stdout, stderr };
  } finally {
    espiaOut.mockRestore();
    espiaErr.mockRestore();
  }
}

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-deleg-fin-"));
  mkdirSync(join(lab, FEATURE, "spec", "inventario"), { recursive: true });
  writeFileSync(
    join(lab, FEATURE, "feature.md"),
    [
      "---",
      "schema_version: 2",
      "id: kardex",
      "title: Kardex de inventario",
      "state: decomposed",
      "created: 2026-09-24",
      "updated: 2026-09-24",
      "---",
      "",
      "# Kardex de inventario",
      "",
    ].join("\n"),
    "utf8",
  );
  writeFileSync(
    join(lab, FEATURE, "spec", "inventario", "spec.md"),
    "### Requirement: R-INV-001 — El sistema DEBE registrar cada movimiento\n\nEl kardex lista entradas y salidas.\n",
    "utf8",
  );
  writeFileSync(join(lab, FEATURE, "tickets.yaml"), GRAFO, "utf8");
  materializeFeature(PATHS(), "kardex");
});

afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("delegation finish: el evento de cierre", () => {
  it("C1: anexa al .jsonl una línea con kind finish", async () => {
    const id = delegar();
    ponerEstado(A, "closed");
    const antes = lineasDe(id).length;
    const r = await terminar();
    expect(r.exitCode).toBe(0);
    const despues = lineasDe(id);
    expect(despues).toHaveLength(antes + 1);
    const ultima = despues[despues.length - 1] as Record<string, unknown>;
    expect(ultima["kind"]).toBe("finish");
    expect(ultima["ticketId"]).toBe(id);
  });

  it("C2: closed lista los tickets del alcance que están cerrados", async () => {
    const id = delegar();
    ponerEstado(A, "closed");
    await terminar();
    const evento = lineasDe(id).find((l) => l["kind"] === "finish");
    expect(evento?.["closed"]).toEqual([A]);
  });

  it("C3: remaining lista cada ticket sin cerrar con su estado", async () => {
    const id = delegar();
    ponerEstado(A, "closed");
    ponerEstado(B, "awaiting_user_tests");
    await terminar();
    const evento = lineasDe(id).find((l) => l["kind"] === "finish");
    expect(evento?.["remaining"]).toEqual([{ id: B, state: "awaiting_user_tests" }]);
  });

  it("C4: la salida dice cuántos tickets se cerraron de cuántos", async () => {
    const id = delegar();
    ponerEstado(A, "closed");
    const r = await terminar();
    expect(r.stdout).toContain(`${id} terminada: 1 de 2 tickets cerrados.`);
  });

  it("C5: la salida nombra cada ticket que queda", async () => {
    delegar();
    ponerEstado(A, "in_progress");
    ponerEstado(B, "awaiting_user_tests");
    const r = await terminar();
    expect(r.stdout).toContain("Quedan (2):");
    expect(r.stdout).toContain(`${A} (in_progress)`);
    expect(r.stdout).toContain(`${B} (awaiting_user_tests)`);
  });
});

describe("delegation status: el estado de la delegación", () => {
  it("C6: con todo cerrado y tras finish muestra «Estado: terminada»", async () => {
    delegar();
    ponerEstado(A, "closed");
    ponerEstado(B, "closed");
    await terminar();
    const r = await estado();
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain("Estado: terminada");
  });

  it("C7: una delegación terminada muestra la cuenta que guardó su evento", async () => {
    delegar();
    ponerEstado(A, "closed");
    await terminar();
    // El estado cambia después de terminar: lo que se muestra es lo que se guardó al cierre.
    ponerEstado(B, "closed");
    const r = await estado();
    expect(r.stdout).toContain("1 de 2 tickets cerrados");
    expect(r.stdout).toContain(`quedan: ${B} (intake)`);
  });

  it("C8: sin evento de cierre muestra «Estado: abierta»", async () => {
    delegar();
    ponerEstado(A, "closed");
    ponerEstado(B, "closed");
    const r = await estado();
    expect(r.stdout).toContain("Estado: abierta");
    expect(r.stdout).not.toContain("Estado: terminada");
  });

  it("C12: ver_delegacion muestra «Estado: terminada» para una delegación terminada", async () => {
    delegar();
    ponerEstado(A, "closed");
    ponerEstado(B, "closed");
    await terminar();
    const r = await callTool({ paths: PATHS() }, "ver_delegacion", {});
    expect(r.isError).toBe(false);
    expect(r.text).toContain("Estado: terminada");
  });

  it("C16: delegation status conserva cerrados, esperan al PO, sigue y eventos", async () => {
    const id = delegar();
    ponerEstado(A, "closed");
    ponerEstado(B, "awaiting_user_tests");
    const r = await estado();
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`${id} — feature kardex`);
    expect(r.stdout).toContain(`Cerrados (1): ${A}`);
    expect(r.stdout).toContain(`Esperan al PO (1): ${B}`);
    expect(r.stdout).toContain("Sigue: —");
    expect(r.stdout).toContain("Eventos registrados: 0");
    // `next` no cambia: solo dice el ticket que sigue.
    const siguiente = await runDelegation(PATHS(), ["next"], {}, deps());
    expect(siguiente.stdout).not.toContain("Estado:");
  });
});

describe("delegation finish: no se termina dos veces", () => {
  it("C9: un segundo finish sobre la misma delegación sale con EXIT_INVARIANT", async () => {
    const id = delegar();
    ponerEstado(A, "closed");
    expect((await terminar()).exitCode).toBe(0);
    const segundo = await terminar();
    expect(segundo.exitCode).toBe(EXIT_INVARIANT);
    expect(segundo.stderr).toContain(`La delegación ${id} ya terminó el`);
  });

  it("C10: el segundo finish rechazado no anexa líneas al .jsonl", async () => {
    const id = delegar();
    ponerEstado(A, "closed");
    expect((await terminar()).exitCode).toBe(0);
    const antes = readFileSync(join(lab, ".valmen", "delegations", `${id}.jsonl`), "utf8");
    await terminar();
    const despues = readFileSync(
      join(lab, ".valmen", "delegations", `${id}.jsonl`),
      "utf8",
    );
    expect(despues).toBe(antes);
  });

  it("C11: --delegation deja el evento solo en la delegación indicada", async () => {
    const primera = delegar();
    // Un id de otro día para que no choque con el consecutivo de la primera.
    const segunda = grantDelegation({
      paths: PATHS(),
      feature: "kardex",
      quote: PALABRAS,
      actor: "Juan",
    }).id;
    expect(segunda).not.toBe(primera);
    ponerEstado(A, "closed");
    const r = await terminar({ delegation: primera });
    expect(r.exitCode).toBe(0);
    expect(lineasDe(primera).some((l) => l["kind"] === "finish")).toBe(true);
    expect(lineasDe(segunda).some((l) => l["kind"] === "finish")).toBe(false);
  });
});

describe("delegation finish: la tabla de comandos", () => {
  it("C13: delegation finish --inventada sale con código 2 nombrando --inventada", async () => {
    const id = delegar();
    const { codigo, stdout, stderr } = await correr([
      "--root",
      lab,
      "delegation",
      "finish",
      "--inventada",
    ]);
    expect(codigo).toBe(EXIT_SCHEMA);
    expect(stdout).toBe("");
    expect(stderr).toContain("--inventada");
    // Rechazada en el parser: no llegó a escribir el cierre.
    expect(lineasDe(id).some((l) => l["kind"] === "finish")).toBe(false);
  });
});

describe("las skills de la corrida mandan el paso", () => {
  it("C14: cierre.md de corrida-orquestada manda delegation finish después de journey handoff", () => {
    const texto = readFileSync(
      join(RAIZ_REPO, "skills", "corrida-orquestada", "referencias", "cierre.md"),
      "utf8",
    );
    const handoff = texto.indexOf("valmen journey handoff --id <JORNADA>");
    const finish = texto.indexOf("valmen delegation finish --delegation <DEL-…>");
    expect(handoff).toBeGreaterThanOrEqual(0);
    expect(finish).toBeGreaterThan(handoff);
    // Y antes de la limpieza.
    expect(finish).toBeLessThan(texto.indexOf("valmen cleanup", handoff));
  });

  it("C15: «Cerrar la feature» de corrida-delegada manda delegation finish", () => {
    const texto = readFileSync(
      join(RAIZ_REPO, "skills", "corrida-delegada", "SKILL.md"),
      "utf8",
    );
    const seccion = texto.slice(texto.indexOf("## Cerrar la feature"));
    expect(seccion).toContain("`valmen delegation finish`");
    expect(existsSync(join(RAIZ_REPO, "skills", "corrida-delegada", "SKILL.md"))).toBe(
      true,
    );
  });
});
