/**
 * El PR de la rama de la feature a dev, preparado y no ejecutado (FEATURE-CLI-PREPARAR-PR-DEV-20261129,
 * R-RAMA-002): el comando imprime `git push` y `gh pr create`, y nunca los corre.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { featurePr, runFeature } from "../packages/cli/src/features.js";
import {
  anotarRamaDeFeature,
  createFeature,
  prepararPrDeFeature,
} from "../packages/engine/src/index.js";
import {
  type Laboratorio,
  TICKET_A,
  TICKET_B,
  crearLaboratorio,
} from "./helpers/worktree-lab.js";

const RAMA = "feature/ana/ventas-pos";
const SLUG = "ventas-pos";

let lab: Laboratorio | undefined;
afterEach(() => {
  lab?.limpiar();
  lab = undefined;
});

interface Ticket {
  id: string;
  title: string;
  dependsOn?: string[];
}

function grafo(tickets: readonly Ticket[]): string {
  return [
    `feature: ${SLUG}`,
    "sprints:",
    "  - id: S1",
    "    goal: Ventas",
    "    tickets:",
    ...tickets.flatMap((t) => [
      `      - id: ${t.id}`,
      `        title: ${JSON.stringify(t.title)}`,
      `        depends_on: [${(t.dependsOn ?? []).join(", ")}]`,
    ]),
    "coverage: []",
    "",
  ].join("\n");
}

function laboratorio(
  opciones: { rama?: string | null; tickets?: Ticket[]; base?: string } = {},
): Laboratorio {
  const l = crearLaboratorio();
  if (opciones.base !== undefined) {
    writeFileSync(
      join(l.root, ".valmen", "config.yaml"),
      `project-id: wt-lab\nexecution:\n  base-branch: ${opciones.base}\n`,
    );
  }
  createFeature({ root: l.root, id: SLUG, title: "Ventas POS", owner: "ana" });
  const tickets = opciones.tickets ?? [
    { id: TICKET_A, title: "Primero" },
    { id: TICKET_B, title: "Segundo", dependsOn: [TICKET_A] },
  ];
  writeFileSync(join(l.root, ".valmen", "features", SLUG, "tickets.yaml"), grafo(tickets));
  if (opciones.rama !== null) anotarRamaDeFeature(l.root, SLUG, opciones.rama ?? RAMA);
  l.git("add", "-A");
  l.git("commit", "-q", "-m", "feature");
  return l;
}

describe("valmen feature pr", () => {
  it("C1: imprime git push -u origin con la rama de la feature", () => {
    lab = laboratorio();
    const r = featurePr(lab.root, SLUG);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`git push -u origin ${RAMA}`);
  });

  it("C2: imprime gh pr create --base dev --head <rama> con --title y --body", () => {
    lab = laboratorio();
    const r = featurePr(lab.root, SLUG);
    expect(r.stdout).toContain(`gh pr create --base dev --head ${RAMA}`);
    expect(r.stdout).toMatch(/--title '[^']+'/);
    expect(r.stdout).toContain("--body '");
  });

  it("C3: la base es dev aunque execution.base-branch declare otra", () => {
    lab = laboratorio({ base: "release" });
    const r = featurePr(lab.root, SLUG);
    expect(r.stdout).toContain("--base dev ");
    expect(r.stdout).not.toContain("--base release");
  });

  it("C4: la descripción lista cada ticket con id, título y estado", () => {
    lab = laboratorio();
    const r = featurePr(lab.root, SLUG);
    // Un ticket materializado aporta su título de verdad; el grafo solo lo da si falta.
    expect(r.stdout).toMatch(new RegExp(`- ${TICKET_A} — .+ — approved`));
    expect(r.stdout).toMatch(new RegExp(`- ${TICKET_B} — .+ — approved`));
  });

  it("C5: la descripción ordena los tickets por dependencias", () => {
    lab = laboratorio({
      tickets: [
        { id: TICKET_B, title: "Segundo", dependsOn: [TICKET_A] },
        { id: TICKET_A, title: "Primero" },
      ],
    });
    const r = featurePr(lab.root, SLUG);
    expect(r.stdout.indexOf(TICKET_A)).toBeLessThan(r.stdout.indexOf(TICKET_B));
  });

  it("C6: un ticket del grafo sin materializar se lista con «sin dato»", () => {
    lab = laboratorio({
      tickets: [
        { id: TICKET_A, title: "Primero" },
        { id: "FEATURE-WT-TRES-20261008", title: "Tercero" },
      ],
    });
    const r = featurePr(lab.root, SLUG);
    expect(r.stdout).toContain("FEATURE-WT-TRES-20261008 — Tercero — sin dato");
  });

  it("C7 y C8: una feature sin rama falla y nombra valmen feature branch <slug>", () => {
    lab = laboratorio({ rama: null });
    const r = featurePr(lab.root, SLUG);
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toContain(`valmen feature branch ${SLUG}`);
  });

  it("C9 y C10: un slug sin feature falla y dice que no existe", () => {
    lab = laboratorio();
    const r = featurePr(lab.root, "no-hay");
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toContain("la feature no-hay no existe");
  });

  it("C11: no hace push ni crea el PR: el remoto simulado queda sin la rama", () => {
    lab = laboratorio();
    const remoto = join(lab.home, "remoto.git");
    mkdirSync(remoto);
    execFileSync("git", ["init", "-q", "--bare", remoto]);
    lab.git("remote", "add", "origin", remoto);
    lab.git("branch", RAMA);
    const r = featurePr(lab.root, SLUG);
    expect(r.exitCode).toBe(0);
    expect(
      execFileSync("git", ["ls-remote", "--heads", remoto], { encoding: "utf8" }),
    ).toBe("");
  });

  it("C12: un título con comillas simples y $() queda citado sin inyectar", () => {
    const titulo = "Cobro 'rápido' $(touch /tmp/pwn) `id`";
    const pr = prepararPrDeFeature(SLUG, { slug: SLUG, branch: RAMA }, [
      { id: TICKET_A, title: titulo, estado: "approved" },
    ]);
    // Dentro de comillas simples escapadas, el shell no expande nada: el cuerpo se reconstruye exacto.
    const salida = execFileSync("sh", ["-c", `printf %s ${pr.cuerpoCitado}`], {
      encoding: "utf8",
    });
    expect(salida).toBe(pr.cuerpo);
    expect(salida).toContain(titulo);
    expect(pr.comandoPr).toContain("'\\''");
  });

  it("C14: el subcomando desconocido de feature incluye pr", async () => {
    lab = laboratorio();
    const r = await runFeature(lab.root, ["nada"], {});
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toMatch(/branch, pr,/);
  });
});
