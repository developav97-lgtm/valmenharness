/**
 * El dueño de features y tickets (FEATURE-ENGINE-OWNER-FEATURE-TICKET-20261129).
 *
 * `owner` es la 19.ª clave del ticket y la 7.ª de la feature, opcional y al final. Se toma del
 * mapa `modules:` de config y, sin él, de `whoami`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseConfig, readModules } from "../packages/adapter/src/index.js";
import { run } from "../packages/cli/src/main.js";
import {
  parseFeatureFrontmatter,
  parseTicket,
  validateDocument,
} from "../packages/core/src/index.js";
import { findTicket, readFeature } from "../packages/engine/src/index.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-OWNERPRUEBA-DUENO-20261210";
let lab: string;

function ticketCon(owner: string | null, posicion: "final" | "medio" = "final"): string {
  const texto = renderFixtureTicket({
    id: ID,
    workflowStatus: "intake",
    type: "FEATURE",
    module: "OWNERPRUEBA",
  });
  if (owner === null) return texto;
  if (posicion === "medio")
    return texto.replace("\ncreated:", `\nowner: ${owner}\ncreated:`);
  return texto.replace(/(\nreleased_in: [^\n]*)\n---/, `$1\nowner: ${owner}\n---`);
}

function gitGlobal(email?: string): void {
  const archivo = join(lab, "gitconfig-global");
  writeFileSync(
    archivo,
    `[user]\n${email === undefined ? "" : `\temail = ${email}\n`}`,
    "utf8",
  );
  vi.stubEnv("GIT_CONFIG_GLOBAL", archivo);
  vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
}

function config(texto: string): void {
  mkdirSync(join(lab, ".valmen"), { recursive: true });
  writeFileSync(join(lab, ".valmen", "config.yaml"), texto, "utf8");
}

async function correr(...argv: string[]): Promise<{ codigo: number; stdout: string }> {
  let stdout = "";
  const out = vi.spyOn(process.stdout, "write").mockImplementation((c: unknown) => {
    stdout += String(c);
    return true;
  });
  const err = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  try {
    const codigo = await run([...argv, "--root", lab, "--tickets-dir", "tickets"]);
    return { codigo, stdout };
  } finally {
    out.mockRestore();
    err.mockRestore();
  }
}

const crear = (modulo: string, id: string) =>
  correr(
    "create",
    "--id",
    id,
    "--title",
    "Prueba de dueño",
    "--type",
    "FEATURE",
    "--module",
    modulo,
    "--request",
    "Probar el dueño del ticket",
  );

const textoTicket = (id: string): string =>
  findTicket({ root: lab, ticketsDir: "tickets" }, id)!.text;

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-owner-"));
  vi.stubEnv("VALMEN_UNATTENDED", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(lab, { recursive: true, force: true });
});

describe("el dueño en el ticket", () => {
  it("C1 ticket sin owner se lee y valida igual y su dueño figura vacío", () => {
    const t = parseTicket(ticketCon(null));
    expect(() => validateDocument(t, { expectedId: ID })).not.toThrow();
    expect(t.fields.owner).toBeUndefined();
  });

  it("C2 ticket con owner como 19.ª clave se lee y expone el dueño", () => {
    const t = parseTicket(ticketCon("luis"));
    expect(() => validateDocument(t, { expectedId: ID })).not.toThrow();
    expect(t.fields.owner).toBe("luis");
  });

  it("C3 owner fuera de orden se rechaza", () => {
    expect(() => parseTicket(ticketCon("luis", "medio"))).toThrow(/claves exactas/);
  });

  it("C4 owner inválido se rechaza al validar", () => {
    for (const malo of ["Luis", "_luis", "lu is", "luis/x"]) {
      const t = parseTicket(ticketCon(malo));
      expect(() => validateDocument(t, { expectedId: ID }), malo).toThrow(/owner/);
    }
  });
});

describe("el dueño al crear", () => {
  it("C5 dueño del módulo: gana el mapa modules aunque whoami sea otra persona", async () => {
    gitGlobal("ana@empresa.com");
    config("modules:\n  pos: luis\n");
    const r = await crear("POS", "FEATURE-POS-DUENO-20261210");
    expect(r.codigo).toBe(0);
    const t = parseTicket(textoTicket("FEATURE-POS-DUENO-20261210"));
    expect(t.fields.owner).toBe("luis");
  });

  it("C6 dueño por whoami: sin dueño de módulo escribe whoami; sin identidad no escribe la línea", async () => {
    gitGlobal("ana@empresa.com");
    config("modules:\n  pos: luis\n");
    await crear("INVENTARIO", "FEATURE-INVENTARIO-DUENO-20261210");
    expect(parseTicket(textoTicket("FEATURE-INVENTARIO-DUENO-20261210")).fields.owner).toBe(
      "ana",
    );

    gitGlobal();
    vi.stubEnv("GIT_AUTHOR_NAME", "");
    const r = await crear("INVENTARIO", "FEATURE-INVENTARIO-SINID-20261210");
    expect(r.codigo).toBe(0);
    expect(textoTicket("FEATURE-INVENTARIO-SINID-20261210")).not.toContain("\nowner:");
  });

  it("C7 feature con owner: acepta, expone y escribe con feature new", async () => {
    const dir = join(lab, ".valmen", "features", "con-dueno");
    mkdirSync(dir, { recursive: true });
    const base =
      "---\nschema_version: 2\nid: con-dueno\ntitle: Con dueño\nstate: draft\ncreated: 2026-12-10\nupdated: 2026-12-10\n";
    expect(parseFeatureFrontmatter(`${base}owner: luis\n---\n`)["owner"]).toBe("luis");
    expect(() => parseFeatureFrontmatter(`${base}owner: Luis\n---\n`)).toThrow(/owner/);
    writeFileSync(
      join(dir, "feature.md"),
      `${base}owner: luis\n---\n\n# Con dueño\n`,
      "utf8",
    );
    expect(readFeature(lab, "con-dueno")!.row.owner).toBe("luis");

    gitGlobal("ana@empresa.com");
    const r = await correr("feature", "new", "otra", "--title", "Otra");
    expect(r.codigo).toBe(0);
    const leida = readFeature(lab, "otra")!;
    expect(leida.row.invalid).toBeNull();
    expect(leida.row.owner).toBe("ana");
  });

  it("C8 modules inválido: un valor vacío o que no es texto falla nombrando el módulo", () => {
    expect(readModules(parseConfig("modules:\n  pos: luis\n  inv: Ana\n"))).toEqual({
      POS: "luis",
      INV: "Ana",
    });
    expect(() => readModules(parseConfig('modules:\n  pos: ""\n'))).toThrow(/pos/);
    expect(() => readModules(parseConfig("modules:\n  pos:\n    - a\n"))).toThrow(/pos/);
  });
});

describe("regresión sin dueño", () => {
  it("C9 create sin dueño de módulo ni identidad produce el mismo texto de antes", async () => {
    gitGlobal();
    vi.stubEnv("GIT_AUTHOR_NAME", "");
    const r = await crear("REGRE", "FEATURE-REGRE-SINDUENO-20261210");
    expect(r.stdout.trim()).toBe("Ticket creado: FEATURE-REGRE-SINDUENO-20261210");
    const t = parseTicket(textoTicket("FEATURE-REGRE-SINDUENO-20261210"));
    expect(Object.keys(t.fields)).toHaveLength(18);
  });

  it("C9 feature new sin identidad produce el mismo texto de antes", async () => {
    gitGlobal();
    vi.stubEnv("GIT_AUTHOR_NAME", "");
    const r = await correr("feature", "new", "sin-id", "--title", "Sin identidad");
    expect(r.stdout.trim()).toBe(
      "Feature creada: sin-id (draft) → .valmen/features/sin-id/feature.md",
    );
    expect(
      readFileSync(join(lab, ".valmen/features/sin-id/feature.md"), "utf8"),
    ).not.toContain("owner:");
  });

  it("C9 materialize sin dueño crea tickets de 18 claves", async () => {
    gitGlobal();
    vi.stubEnv("GIT_AUTHOR_NAME", "");
    const dir = join(lab, ".valmen", "features", "mat");
    mkdirSync(join(dir, "spec", "inv"), { recursive: true });
    writeFileSync(
      join(dir, "feature.md"),
      "---\nschema_version: 2\nid: mat\ntitle: Mat\nstate: decomposed\ncreated: 2026-12-10\nupdated: 2026-12-10\n---\n\n# Mat\n",
      "utf8",
    );
    writeFileSync(
      join(dir, "spec", "inv", "spec.md"),
      "### Requirement: R-INV-001 — El sistema DEBE registrar\n\nTexto.\n",
      "utf8",
    );
    writeFileSync(
      join(dir, "tickets.yaml"),
      [
        "feature: mat",
        "sprints:",
        "  - id: S1",
        "    goal: Modelo",
        "    tickets:",
        "      - id: FEATURE-MAT-UNO-20261210",
        "        title: Uno",
        "        depends_on: []",
        "coverage:",
        "  - requirement: R-INV-001",
        "    covered_by:",
        "      - FEATURE-MAT-UNO-20261210",
        "gaps: []",
        "",
      ].join("\n"),
      "utf8",
    );
    const r = await correr("feature", "materializar", "mat");
    expect(r.codigo).toBe(0);
    const t = parseTicket(textoTicket("FEATURE-MAT-UNO-20261210"));
    expect(Object.keys(t.fields)).toHaveLength(18);
  });
});
