/**
 * El cierre honesto (BUGFIX-ENGINE-CIERRE-SIN-VERIFIED-NI-DIFERIDOS-20261023).
 *
 * 1. **R-CIE-001**: `closed` se rechaza mientras un punto siga en `verified`, y el error lo nombra.
 * 2. **R-CIE-002**: un criterio «no aplica» que difiere el trabajo cita el ticket que lo retoma, y
 *    ese ticket existe en el registro; sin él, `closed` se rechaza y pide el seguimiento.
 * 3. **R-CIE-003**: el cierre delegado de un ticket sin puntos no inventa uno: el bloque `Puntos`
 *    queda vacío y los archivos de `--files` viajan en la evidencia.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { closeCommand } from "../packages/cli/src/ceremony.js";
import { REAL_GIT, closeDelegated } from "../packages/cli/src/delegation.js";
import { parseTicket } from "../packages/core/src/index.js";
import {
  grantDelegation,
  resolveDelegation,
  type RegistryPaths,
} from "../packages/engine/src/index.js";
import { materializeFeature } from "../packages/engine/src/materialize.js";
import { transition } from "../packages/engine/src/transition.js";
import { renderFixtureTicket, writeFixtureTicket } from "./helpers/fixtures.js";

const BASE = readFileSync(
  new URL("./fixtures/ticket-cerrado-con-criterios.md", import.meta.url),
  "utf8",
);
const ID = "BUGFIX-GATE-CONTRADICCION-DESCRIPTIVA-20261005";
const SEGUIMIENTO = "BUGFIX-ENGINE-SEGUIMIENTO-20261023";
const CRITERIO = "- [x] Una proposición requerida";

let lab: string;
const PATHS = (): RegistryPaths => ({ root: lab, ticketsDir: "tickets" });
const RUTA = (id: string): string => join(lab, "tickets", "2026", id, "ticket.md");
const leer = (id: string): string => readFileSync(RUTA(id), "utf8");

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: lab, encoding: "utf8" }).trim();
}

/** El ticket base en `qa_approved`, con su texto transformado. */
function preparar(transformar: (texto: string) => string): void {
  const texto = transformar(
    BASE.replace(/^workflow_status: closed/m, "workflow_status: qa_approved"),
  );
  mkdirSync(join(lab, "tickets", "2026", ID), { recursive: true });
  writeFileSync(RUTA(ID), texto, "utf8");
}

const cerrar = () =>
  transition({ paths: PATHS(), ticketId: ID, entity: "ticket", to: "closed" });

beforeEach(() => {
  lab = mkdtempSync(join(tmpdir(), "valmen-cierre-honesto-"));
});
afterEach(() => {
  rmSync(lab, { recursive: true, force: true });
});

describe("R-CIE-001: ningún punto en verified al cerrar", () => {
  it("C1: la transición a closed con POINT-001 en verified falla y nombra POINT-001", () => {
    preparar((t) =>
      t.replace(
        /("id": "POINT-001",[\s\S]*?"status": )"closed"/,
        (_todo, previo: string) => `${previo}"verified"`,
      ),
    );
    expect(leer(ID)).toMatch(/"status": "verified"/);
    expect(cerrar).toThrow(/POINT-001/);
    expect(cerrar).toThrow(/verified/);
    expect(leer(ID)).toMatch(/^workflow_status: qa_approved$/m);
  });
});

describe("R-CIE-002: ningún criterio diferido sin ticket de seguimiento", () => {
  const casos: readonly {
    readonly nombre: string;
    readonly motivo: string;
    readonly seguimientoExiste: boolean;
    readonly cierra: boolean;
  }[] = [
    {
      nombre: "C2: «queda para la próxima release» sin id pide el ticket de seguimiento",
      motivo: "queda para la próxima release",
      seguimientoExiste: false,
      cierra: false,
    },
    {
      nombre: "C3: un diferido que cita un ticket inexistente no cierra",
      motivo: "queda para la próxima release, sigue en BUGFIX-ENGINE-NO-EXISTE-20261023",
      seguimientoExiste: false,
      cierra: false,
    },
    {
      nombre: "C4: un diferido que cita un ticket existente cierra",
      motivo: `queda para la próxima release, sigue en ${SEGUIMIENTO}`,
      seguimientoExiste: true,
      cierra: true,
    },
    {
      nombre: "C5: «endurecerlo es otro ticket» sin id no cierra",
      motivo: "endurecerlo es otro ticket",
      seguimientoExiste: false,
      cierra: false,
    },
    {
      nombre: "C6: «el PO lo difirió» sin id no cierra",
      motivo: "el PO lo difirió el 2026-10-16",
      seguimientoExiste: false,
      cierra: false,
    },
    {
      nombre: "C7: «queda como verificación de QA posterior» sin id no cierra",
      motivo: "queda como verificación de QA posterior",
      seguimientoExiste: false,
      cierra: false,
    },
  ];

  it.each(casos)("$nombre", ({ motivo, seguimientoExiste, cierra }) => {
    preparar((t) => t.replace(CRITERIO, `${CRITERIO} — no aplica: ${motivo}`));
    if (seguimientoExiste) writeFixtureTicket(lab, { id: SEGUIMIENTO, module: "ENGINE" });
    if (cierra) {
      expect(() => cerrar()).not.toThrow();
      expect(leer(ID)).toMatch(/^workflow_status: closed$/m);
    } else {
      expect(cerrar).toThrow(/ticket de seguimiento/);
      expect(cerrar).toThrow(/Una proposición requerida/);
      expect(leer(ID)).toMatch(/^workflow_status: qa_approved$/m);
    }
  });

  it("Hallazgo del cierre (D-004): un criterio que cita entre «» un ejemplo de diferido no es un diferido y cierra", () => {
    preparar((t) =>
      t.replace(
        CRITERIO,
        `${CRITERIO}: con un criterio «no aplica: queda para la próxima release» sin id el cierre falla`,
      ),
    );
    expect(() => cerrar()).not.toThrow();
    expect(leer(ID)).toMatch(/^workflow_status: closed$/m);
  });
});

describe("R-CIE-003: el cierre delegado no crea un punto sintético", () => {
  const PALABRAS_PO = "«Lo probé en la terminal y funciona» — Juan, 2026-10-23";

  /** Una raíz con git y `src/a.ts` versionado: el hash de la evidencia lo lee del commit. */
  function repositorio(): void {
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "T");
    mkdirSync(join(lab, "src"), { recursive: true });
    writeFileSync(join(lab, "src", "a.ts"), "export const a = 1;\n", "utf8");
    git("add", "src/a.ts");
    git("commit", "-q", "-m", "implementación");
  }

  function ticketSinPuntos(id: string, estado: string, type: string, module: string): void {
    const texto = renderFixtureTicket({
      id,
      workflowStatus: estado,
      type,
      module,
      aprobacionRegistrada: true,
      ...(estado === "awaiting_user_tests" ? { qaStatus: "pending" } : {}),
      criterios: "- [x] El cierre no inventa un punto\n      <!-- test: npx vitest run -->",
    })
      .replace(
        "## Implementación\n\nPendiente.",
        "## Implementación\n\nSe agregó `src/a.ts` con el cambio.",
      )
      .replace(
        "## Pruebas\n\nPendiente de ejecución.",
        "## Pruebas\n\nComando: `npx vitest run` en la raíz; resultado esperado: todo en verde.",
      );
    mkdirSync(join(lab, "tickets", "2026", id), { recursive: true });
    writeFileSync(RUTA(id), texto, "utf8");
  }

  const CIERRE = (id: string) =>
    ({
      id,
      "po-confirmation": PALABRAS_PO,
      environment: "local",
      tests: "npx vitest run: 3 de 3 en verde",
      "technical-summary": "Se agregó el cambio.",
      "functional-summary": "El cierre queda sin punto inventado.",
      "release-impact": "unreleased: sin migración.",
      files: "src/a.ts",
      source: "manual:sesión de Claude Code",
    }) as const;

  const CLI = "IMPROVEMENT-CLI-CIERRE-SIN-PUNTO-20261023";
  const HEAD = { head: () => git("rev-parse", "HEAD") };

  it("C8: valmen close sobre un ticket sin puntos lo deja closed con el bloque Puntos vacío", () => {
    repositorio();
    ticketSinPuntos(CLI, "awaiting_user_tests", "IMPROVEMENT", "CLI");
    const r = closeCommand(PATHS(), CIERRE(CLI), HEAD);
    expect(r.exitCode, r.stderr).toBe(0);
    const ticket = parseTicket(leer(CLI));
    expect(ticket.fields.workflow_status).toBe("closed");
    expect(ticket.blocks.Puntos).toEqual([]);
    expect(leer(CLI)).not.toContain("Verificación delegada");
  });

  it("C9: valmen delegation close sobre un ticket sin puntos lo deja closed con el bloque Puntos vacío", async () => {
    const feature = join(lab, ".valmen", "features", "cierre");
    mkdirSync(join(feature, "spec", "cierre"), { recursive: true });
    writeFileSync(
      join(feature, "feature.md"),
      [
        "---",
        "schema_version: 2",
        "id: cierre",
        "title: Cierre honesto",
        "state: decomposed",
        "created: 2026-10-23",
        "updated: 2026-10-23",
        "---",
        "",
        "# Cierre honesto",
        "",
      ].join("\n"),
      "utf8",
    );
    writeFileSync(
      join(feature, "spec", "cierre", "spec.md"),
      "### Requirement: R-CIE-003 — El cierre delegado NO DEBE crear un punto sintético\n\nSin punto.\n",
      "utf8",
    );
    const DELEGADO = "FEATURE-CIERRE-SIN-PUNTO-20261023";
    writeFileSync(
      join(feature, "tickets.yaml"),
      [
        "feature: cierre",
        "sprints:",
        "  - id: S1",
        "    goal: Cierre",
        "    tickets:",
        `      - id: ${DELEGADO}`,
        "        title: Cierre sin punto",
        "        depends_on: []",
        "coverage:",
        "  - requirement: R-CIE-003",
        "    covered_by:",
        `      - ${DELEGADO}`,
        "gaps: []",
        "",
      ].join("\n"),
      "utf8",
    );
    materializeFeature(PATHS(), "cierre");
    grantDelegation({
      paths: PATHS(),
      feature: "cierre",
      quote: "Cierra la feature y decide tú",
      actor: "Juan",
    });
    repositorio();
    ticketSinPuntos(DELEGADO, "awaiting_user_tests", "FEATURE", "CIERRE");

    const r = await closeDelegated(
      PATHS(),
      resolveDelegation(lab, undefined),
      DELEGADO,
      {
        environment: "local",
        tests: "npx vitest run: 3 de 3 en verde",
        testsPassed: true,
        technicalSummary: "Se agregó el cambio.",
        functionalSummary: "El cierre queda sin punto inventado.",
        releaseImpact: "unreleased: sin migración.",
        visual: false,
        poConfirmation: PALABRAS_PO,
        usageSource: undefined,
        confidence: undefined,
        model: undefined,
        notes: undefined,
        files: ["src/a.ts"],
      },
      {
        runGate: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
        decide: () => {
          throw new Error("el cierre no decide compuertas");
        },
        ...REAL_GIT,
      },
    );
    expect(r.exitCode, r.stderr).toBe(0);
    const ticket = parseTicket(leer(DELEGADO));
    expect(ticket.fields.workflow_status).toBe("closed");
    expect(ticket.blocks.Puntos).toEqual([]);
  });

  it("C10: la evidencia del cierre sin puntos guarda en affected_files los archivos de --files", () => {
    repositorio();
    ticketSinPuntos(CLI, "awaiting_user_tests", "IMPROVEMENT", "CLI");
    const r = closeCommand(PATHS(), CIERRE(CLI), HEAD);
    expect(r.exitCode, r.stderr).toBe(0);
    const evidencia = parseTicket(leer(CLI)).blocks.Evidencia;
    expect(evidencia).toHaveLength(1);
    expect(evidencia[0]).toMatchObject({
      point_id: null,
      affected_files: ["src/a.ts"],
    });
    expect(String(evidencia[0]?.reference)).toMatch(/^worktree:sha256:[0-9a-f]{64}$/);
  });
});
