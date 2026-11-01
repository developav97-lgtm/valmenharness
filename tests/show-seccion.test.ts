/**
 * `valmen show <ID> --section <S>` imprime solo el cuerpo de una sección del ticket (C1–C6).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { showTicket } from "../packages/cli/src/commands.js";
import { dispatch, parseArgs } from "../packages/cli/src/main.js";
import { EXIT_SCHEMA, SECTIONS } from "../packages/core/src/index.js";

const ROOT = join(import.meta.dirname, "fixtures", "saicloud");
const PATHS = { root: ROOT, ticketsDir: "tickets" };
const ID = "BUGFIX-POS-REPORTE-Z-SUCURSAL-20260907";
const TEXTO = readFileSync(join(ROOT, "tickets", "2026", ID, "ticket.md"), "utf8");

/** El cuerpo de una sección tal como está en el archivo, sin su encabezado. */
function cuerpoEsperado(seccion: string): string {
  const inicio = TEXTO.indexOf(`\n## ${seccion}\n`) + `\n## ${seccion}\n`.length;
  const fin = TEXTO.indexOf("\n## ", inicio);
  return TEXTO.slice(inicio, fin).trim() + "\n";
}

function show(seccion: string) {
  return dispatch(parseArgs(["show", ID, "--section", seccion, "--root", ROOT]));
}

describe("show --section", () => {
  // C1, C2 y C5: el cuerpo de la sección pedida, sin encabezado, sin distinguir mayúsculas.
  it.each([
    ["Plan", "Plan"],
    ["Criterios de aceptación", "Criterios de aceptación"],
    ["plan", "Plan"],
    ["criterios de aceptación", "Criterios de aceptación"],
  ])("--section %s imprime solo el cuerpo de «%s»", (pedida, canonica) => {
    const result = show(pedida);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toBe(cuerpoEsperado(canonica));
    expect(result.stdout).not.toContain(`## ${canonica}`);
  });

  // C3 y C4: una sección inexistente sale con código 2 y nombra las 15 disponibles.
  it("una sección inexistente sale con código 2 y nombra las 15 secciones", () => {
    const result = show("Inventada");
    expect(result.exitCode).toBe(EXIT_SCHEMA);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Inventada");
    expect(SECTIONS).toHaveLength(15);
    for (const seccion of SECTIONS) expect(result.stderr).toContain(seccion);
  });

  // C6: sin --section, el resumen de diez líneas de siempre.
  it("sin --section imprime exactamente el resumen de diez líneas", () => {
    const result = dispatch(parseArgs(["show", ID, "--root", ROOT]));
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(showTicket(PATHS, ID).stdout);
    const lineas = result.stdout.trimEnd().split("\n");
    expect(lineas).toHaveLength(10);
    expect(lineas[0]).toBe(`Ticket:   ${ID}`);
    expect(lineas[3]).toBe("Workflow: closed");
    expect(lineas[9]).toBe(`Ruta:     tickets/2026/${ID}/ticket.md`);
  });
});
