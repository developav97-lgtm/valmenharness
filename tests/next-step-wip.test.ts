/**
 * El «No hagas» del siguiente paso exceptúa el commit WIP del ticket y sus recibos
 * (FEATURE-CLI-PASO-COMPUESTO-FASE-CON-WIP-20261101).
 *
 * Antes de la aprobación el código de la aplicación no se toca y no se commitea; el WIP del
 * ticket y de su recibo en la rama del worktree es lo único que se permite, y el texto lo dice.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseTicket } from "../packages/core/src/index.js";
import { computeNextStep, renderNextStep } from "../packages/engine/src/next-step.js";
import { renderFixtureTicket } from "./helpers/fixtures.js";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "valmen-next-wip-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("siguiente paso de un ticket en intake", () => {
  it("C17: el «No hagas» exceptúa el commit WIP en la rama del worktree", () => {
    const ticket = parseTicket(
      renderFixtureTicket({ id: "BUGFIX-POS-WIP-20261101", workflowStatus: "intake" }),
    );
    const paso = computeNextStep({ root, ticketsDir: "tickets" }, ticket, []);
    const texto = renderNextStep(paso).join("\n");
    expect(texto).toContain("hacer commit —salvo el WIP del ticket y sus recibos");
    expect(texto).toContain("en la rama del worktree");
    expect(texto).toContain("o push");
  });
});
