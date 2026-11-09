/**
 * `verify: e2e-ambiente`: un criterio puede declarar que necesita el ambiente real
 * sin dejar de ser manual, y los criterios de siempre conservan su forma exacta.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/parser.js";
import { runGate } from "../packages/engine/src/gate.js";
import { criterioDeclarado, extractCriteriaSpecs } from "../packages/gate/src/index.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const E2E = "- [ ] El flujo completo funciona en el ambiente real.\n      <!-- verify: e2e-ambiente -->";

describe("verify: e2e-ambiente", () => {
  it("C1: se lee como manual con la marca e2eAmbiente", () => {
    const [criterio] = extractCriteriaSpecs(E2E);
    expect(criterio).toEqual({
      text: "El flujo completo funciona en el ambiente real.",
      command: null,
      manual: true,
      dev: false,
      e2eAmbiente: true,
    });
  });

  it("C2: criterioDeclarado lo da por declarado", () => {
    const [criterio] = extractCriteriaSpecs(E2E);
    expect(criterioDeclarado(criterio as never)).toBe(true);
  });

  it("C4: los demás criterios no llevan la clave e2eAmbiente", () => {
    const seccion = [
      "- [ ] Corre el comando del criterio.\n      <!-- test: node -e \"1\" -->",
      "- [ ] Responde la petición declarada.\n      <!-- http: GET /api/x expect: 200 -->",
      "- [ ] Se valida a mano la pantalla.\n      <!-- verify: manual -->",
      "- [ ] Se valida en el ambiente dev.\n      <!-- verify: dev -->",
    ].join("\n");
    const criterios = extractCriteriaSpecs(seccion);
    expect(criterios).toHaveLength(4);
    for (const c of criterios) expect(Object.keys(c)).not.toContain("e2eAmbiente");
  });

  it("C5: los tickets anteriores a 20261109 se leen solo con las claves de siempre", () => {
    const permitidas = new Set(["text", "command", "manual", "dev", "http"]);
    const base = join(__dirname, "..", "tickets", "2026");
    let leidos = 0;
    for (const id of readdirSync(base)) {
      const fecha = /-(\d{8})$/.exec(id)?.[1];
      if (fecha === undefined || fecha >= "20261109") continue;
      let texto: string;
      try {
        texto = readFileSync(join(base, id, "ticket.md"), "utf8");
      } catch {
        continue;
      }
      const seccion = parseTicket(texto).sections["Criterios de aceptación"] ?? "";
      for (const c of extractCriteriaSpecs(seccion)) {
        leidos++;
        for (const clave of Object.keys(c)) expect(permitidas.has(clave), `${id}: ${clave}`).toBe(true);
      }
    }
    expect(leidos).toBeGreaterThan(0);
  });
});

describe("qa-mechanical con verify: e2e-ambiente", () => {
  let lab: string;
  beforeEach(() => {
    lab = mkdtempSync(join(tmpdir(), "valmen-e2e-amb-"));
    mkdirSync(join(lab, "tickets"), { recursive: true });
    mkdirSync(join(lab, ".valmen"), { recursive: true });
    writeFileSync(join(lab, ".valmen", "config.yaml"), "name: Lab\ntest-commands:\n  - node\n", "utf8");
  });
  afterEach(() => rmSync(lab, { recursive: true, force: true }));

  it("C3: corre solo el comando del criterio test:", async () => {
    const marca = join(lab, "corrio.txt");
    const cmd = `node -e "require('fs').appendFileSync('${marca}','x')"`;
    writeFixtureTicket(lab, {
      id: "BUGFIX-POS-FILTRO-ORDENES-20260921",
      workflowStatus: "in_progress",
      criterios: `- [ ] Corre el comando del criterio.\n      <!-- test: ${cmd} -->\n${E2E}`,
    });
    const r = await runGate(
      { root: lab, ticketsDir: "tickets" },
      { gateId: "qa-mechanical", ticketId: "BUGFIX-POS-FILTRO-ORDENES-20260921" },
    );
    expect(r.stdout).toContain("APPROVE");
    expect(readFileSync(marca, "utf8")).toBe("x");
  });
});
