/**
 * El brief de subagente contiene el contexto: subagente nuevo con modelo y plan (C1), la línea de la
 * sección única (C3), el presupuesto con su relevo (C4–C9), la referencia del relevo por presupuesto
 * (C10) y `ver_ticket` con `seccion` (C13–C16).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { armarBriefDeSubagente, renderBriefDeSubagente } from "../packages/engine/src/index.js";
import { callTool, type ToolContext } from "../packages/mcp/src/tools.js";
import { pathsFor } from "../packages/mcp/src/main.js";
import { crearEntornoOla, type EntornoOla } from "./helpers/ola.js";
import { writeFixtureTicket } from "./helpers/fixtures.js";

const ID = "FEATURE-JOURNEY-ALFA-20261008";

let entorno: EntornoOla;

beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => entorno.limpiar());

function brief(estado: string): string {
  writeFixtureTicket(entorno.root, {
    id: ID,
    workflowStatus: estado,
    type: "FEATURE",
    module: "JOURNEY",
    plan: "- MARCADOR-DEL-PLAN: paso 1.",
    criterios: "- [ ] MARCADOR-CRITERIO\n      <!-- verify: manual -->",
  });
  return renderBriefDeSubagente(armarBriefDeSubagente({ project: entorno.project(), ticketId: ID }));
}

function enOrden(texto: string, fragmentos: readonly string[]): void {
  let desde = 0;
  for (const fragmento of fragmentos) {
    const indice = texto.indexOf(fragmento, desde);
    expect(indice, `«${fragmento}» después de la posición ${desde}`).toBeGreaterThanOrEqual(0);
    desde = indice + fragmento.length;
  }
}

describe("brief: subagente nuevo, modelo y plan", () => {
  it("C1: en approved muestra en orden subagente nuevo, modelo de la fase y plan aprobado", () => {
    enOrden(brief("approved"), [
      "Eres un subagente nuevo de la fase implementación",
      "Modelo de tu fase (implementation)",
      "Plan aprobado:",
    ]);
  });
});

describe("brief: sección única y presupuesto", () => {
  it("C3: nombra `valmen show <ID> --section <Sección>` con el id puesto", () => {
    expect(brief("approved")).toContain(`valmen show ${ID} --section <Sección>`);
  });

  it("C4: declara un tope de unos 150 k de contexto", () => {
    const texto = brief("approved");
    expect(texto).toContain("Presupuesto de contexto:");
    expect(texto).toContain("Tope: unos 150 k de contexto en esta fase.");
  });

  it.each([
    ["C5", "intake", "## Diagnóstico"],
    ["C6", "analyzed", "## Plan"],
    ["C7", "approved", "## Implementación"],
  ])("%s: en %s manda dejar el relevo en %s", (_c, estado, seccion) => {
    expect(brief(estado)).toContain(`deja en \`${seccion}\` lo hecho`);
  });

  it("C8: manda terminar con el informe «relevo por presupuesto» tras el commit WIP", () => {
    enOrden(brief("approved"), ["commit WIP", "relevo por presupuesto"]);
  });

  it("C9: un ticket planned no trae el bloque de presupuesto", () => {
    expect(brief("planned")).not.toContain("Presupuesto de contexto:");
  });
});

describe("referencia del relevo", () => {
  it("C10: releva al subagente que vuelve por presupuesto con uno nuevo de `valmen journey brief`", () => {
    const texto = readFileSync(
      join(__dirname, "..", "skills", "corrida-orquestada", "referencias", "relevo-y-retomar.md"),
      "utf8",
    );
    expect(texto).toContain("relevo por presupuesto");
    expect(texto).toContain("valmen journey brief --id <ID>");
    expect(texto).toContain("sin `SendMessage`");
  });
});

describe("ver_ticket con seccion", () => {
  const TID = "BUGFIX-POS-FILTRO-PARCIAL-20260922";
  let lab: string;
  let contexto: ToolContext;

  beforeEach(async () => {
    lab = mkdtempSync(join(tmpdir(), "valmen-mcp-sec-"));
    contexto = { paths: pathsFor(lab), credentialsFile: undefined };
    mkdirSync(join(lab, ".valmen"), { recursive: true });
    writeFileSync(join(lab, ".valmen", "config.yaml"), "name: Lab\n", "utf8");
    const r = await callTool(contexto, "crear_ticket", {
      id: TID,
      title: "El filtro ignora la coincidencia parcial",
      type: "BUGFIX",
      module: "POS",
      request: "Busco 999 y no aparece nada.",
    });
    expect(r.isError).toBe(false);
  });
  afterEach(() => rmSync(lab, { recursive: true, force: true }));

  it("C13: con seccion Plan devuelve solo el cuerpo de ## Plan", async () => {
    const r = await callTool(contexto, "ver_ticket", { id: TID, seccion: "Plan" });
    expect(r.isError).toBe(false);
    expect(r.text).not.toContain("## Diagnóstico");
    expect(r.text).not.toContain("workflow_status");
  });

  it("C14: una sección inexistente vuelve con isError", async () => {
    const r = await callTool(contexto, "ver_ticket", { id: TID, seccion: "Inexistente" });
    expect(r.isError).toBe(true);
  });

  it("C15: el error nombra las 15 secciones disponibles", async () => {
    const r = await callTool(contexto, "ver_ticket", { id: TID, seccion: "Inexistente" });
    const lista = /Secciones disponibles: (.*)\./.exec(r.text);
    expect(lista).not.toBeNull();
    expect((lista as RegExpExecArray)[1]!.split(", ")).toHaveLength(15);
  });

  it("C16: devuelve el mismo contenido estructurado que sin seccion", async () => {
    const con = await callTool(contexto, "ver_ticket", { id: TID, seccion: "Plan" });
    const sin = await callTool(contexto, "ver_ticket", { id: TID });
    expect(con.data).toBeDefined();
    expect(con.data).toEqual(sin.data);
  });
});
